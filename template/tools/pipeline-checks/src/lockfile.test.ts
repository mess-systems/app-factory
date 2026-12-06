import { describe, expect, it } from 'bun:test';
import { checkLockfile, checkPackages, expectedTarball, fillEmptyTarballUrls, parseLockfile, stripTrailingCommas } from './lockfile.ts';

const integrityA = 'sha512-' + 'A'.repeat(86) + '==';
const integrityB = 'sha512-' + 'B'.repeat(86) + '==';

function lock(entries: Record<string, string>): string {
  const body = Object.entries(entries)
    .map(([k, v]) => `    "${k}": ${v},`)
    .join('\n');
  return `{\n  "lockfileVersion": 2,\n  "workspaces": { "": { "name": "x" }, },\n  "packages": {\n${body}\n  },\n}\n`;
}

const pkg = (name: string, version: string, integrity = integrityA, url = expectedTarball(name, version)) =>
  `["${name}@${version}", "${url}", { "dependencies": {} }, "${integrity}"]`;

describe('lockfile', () => {
  it('parses trailing commas without touching strings', () => {
    expect(JSON.parse(stripTrailingCommas('{"a": "x,}", "b": [1, 2,],}'))).toEqual({ a: 'x,}', b: [1, 2] });
  });

  it('accepts public registry packages and workspace members', () => {
    const text = lock({
      zod: pkg('zod', '3.24.3'),
      '@scope/tool': pkg('@scope/tool', '1.0.0'),
      '@app/core': '["@app/core@workspace:packages/core"]',
    });
    expect(parseLockfile(text)).toHaveLength(3);
    expect(checkLockfile(text).problems).toEqual([]);
  });

  it('rejects a package resolved from another host', () => {
    const text = lock({ zod: pkg('zod', '3.24.3', integrityA, 'https://registry.example.com/zod/-/zod-3.24.3.tgz') });
    const { problems } = checkLockfile(text);
    expect(problems.some((p) => p.includes('host not allowed'))).toBe(true);
    expect(problems.some((p) => p.includes('tarball is'))).toBe(true);
  });

  it('rejects a tarball path that does not match the package', () => {
    const text = lock({ zod: pkg('zod', '3.24.3', integrityA, expectedTarball('zod', '9.9.9')) });
    expect(checkLockfile(text).problems.some((p) => p.includes('expected'))).toBe(true);
  });

  it('rejects missing or malformed integrity', () => {
    const text = lock({ zod: pkg('zod', '3.24.3', 'sha1-abc') });
    expect(checkLockfile(text).problems.some((p) => p.includes('integrity'))).toBe(true);
  });

  it('reports added and removed packages against a base', () => {
    const base = lock({ zod: pkg('zod', '3.24.3') });
    const head = lock({ zod: pkg('zod', '3.24.3'), ws: pkg('ws', '8.18.1') });
    const { problems, diff } = checkLockfile(head, base);
    expect(problems).toEqual([]);
    expect(diff?.added).toEqual(['ws@8.18.1']);
    expect(diff?.removed).toEqual([]);
  });

  it('accepts a configured registry and rejects the public one then', () => {
    const reg = 'https://registry.example.com/';
    const text = lock({ zod: pkg('zod', '3.24.3', integrityA, expectedTarball('zod', '3.24.3', reg)) });
    expect(checkLockfile(text, undefined, reg).problems).toEqual([]);
    expect(checkLockfile(text).problems.length).toBeGreaterThan(0);
  });

  it('accepts the empty tarball URL that Bun writes for the default registry', () => {
    const text = lock({ ms: `["ms@2.1.3", "", {}, "${integrityA}"]` });
    expect(checkLockfile(text).problems).toEqual([]);
  });

  it('can require explicit tarball URLs', () => {
    const text = lock({ ms: `["ms@2.1.3", "", {}, "${integrityA}"]` });
    expect(checkPackages(parseLockfile(text), undefined, true).join()).toContain('no tarball URL');
  });

  it('fails when the same version changes its integrity', () => {
    const base = lock({ zod: pkg('zod', '3.24.3', integrityA) });
    const head = lock({ zod: pkg('zod', '3.24.3', integrityB) });
    const { problems, diff } = checkLockfile(head, base);
    expect(diff?.drifted).toEqual(['zod@3.24.3']);
    expect(problems.some((p) => p.includes('same version'))).toBe(true);
  });

});

describe('fillEmptyTarballUrls', () => {
  it('fills empty URLs, including a scoped package and several keys for one ident', () => {
    const empty = (name: string, version: string) =>
      `["${name}@${version}", "", { "dependencies": {} }, "${integrityA}"]`;
    const text = lock({
      zod: empty('zod', '3.24.3'),
      '@scope/client/zod': empty('zod', '3.24.3'),
      '@scope/tool': empty('@scope/tool', '1.0.0'),
      '@app/core': '["@app/core@workspace:packages/core"]',
    });
    const result = fillEmptyTarballUrls(text);
    expect(result.problems).toEqual([]);
    expect(result.filled).toEqual(['zod@3.24.3', '@scope/tool@1.0.0']);
    expect(result.text.split(expectedTarball('zod', '3.24.3')).length - 1).toBe(2);
    expect(result.text).not.toContain('["zod@3.24.3", ""');
    expect(checkPackages(parseLockfile(result.text), undefined, true)).toEqual([]);
  });

  it('does not change a URL that is already present', () => {
    const text = lock({ zod: pkg('zod', '3.24.3') });
    const result = fillEmptyTarballUrls(text);
    expect(result.filled).toEqual([]);
    expect(result.text).toBe(text);
  });

  it('restores URLs after a Bun-style rewrite that emptied every slot and added a package', () => {
    const base = lock({ zod: pkg('zod', '3.24.3') });
    const emptied = lock({
      zod: `["zod@3.24.3", "", { "dependencies": {} }, "${integrityA}"]`,
      ws: `["ws@8.18.1", "", { "dependencies": {} }, "${integrityB}"]`,
    });
    const result = fillEmptyTarballUrls(emptied);
    expect(result.problems).toEqual([]);
    expect(result.filled).toEqual(['zod@3.24.3', 'ws@8.18.1']);
    expect(checkLockfile(result.text, base).diff?.added).toEqual(['ws@8.18.1']);
    expect(checkLockfile(result.text, base).diff?.drifted).toEqual([]);
  });
});
