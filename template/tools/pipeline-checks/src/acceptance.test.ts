import { describe, expect, it } from 'bun:test';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkChange, checkCoverage, coveredAcsFromTestText, manualOnlyAcs, parseScenarios, runAcceptance, runCoverage } from './acceptance.ts';

const good = `# Spec

### Requirement: X

#### Scenario: AC-1 First thing

- **WHEN** a user does a thing
- **THEN** something happens
- **AND** something else happens

#### Scenario: AC-2 Second thing

- **WHEN** a user does another thing
- **THEN** it is visible
`;

describe('acceptance', () => {
  it('parses ids and bullets', () => {
    const s = parseScenarios(good);
    expect(s.map((x) => x.id)).toEqual([1, 2]);
    expect(s.every((x) => x.hasWhen && x.hasThen)).toBe(true);
  });

  it('accepts a well formed change', () => {
    expect(checkChange('chg-900-example', { 'a/spec.md': good })).toEqual([]);
  });

  it('requires an id in the heading', () => {
    const text = good.replace('AC-1 First thing', 'First thing');
    const problems = checkChange('chg-900-example', { 'a/spec.md': text });
    expect(problems.some((p) => p.includes('AC-<n>'))).toBe(true);
  });

  it('rejects a duplicate id, also across capabilities', () => {
    const problems = checkChange('chg-900-example', { 'a/spec.md': good, 'b/spec.md': good });
    expect(problems.some((p) => p.includes('already used'))).toBe(true);
  });

  it('requires WHEN and THEN', () => {
    const text = '#### Scenario: AC-1 Only when\n\n- **WHEN** a user acts\n';
    const problems = checkChange('chg-900-example', { 'a/spec.md': text });
    expect(problems.some((p) => p.includes('THEN'))).toBe(true);
  });

  it('requires at least one scenario', () => {
    expect(checkChange('chg-900-example', { 'a/spec.md': '# nothing\n' })).toEqual(['chg-900-example: no scenarios']);
  });
});

describe('acceptance coverage', () => {
  it('reads literal and templated AC titles', () => {
    const text = `const CHANGE = 'chg-900-example';\nit(\`[\${CHANGE}/AC-1] a\`, () => {});\ntest('[chg-900-example/AC-2] b', () => {});\nconst notATitle = '[chg-900-example/AC-3]';\n`;
    const map = coveredAcsFromTestText(text);
    expect([...(map.get('chg-900-example') ?? [])].sort()).toEqual([1, 2]);
  });

  it('flags an uncovered AC and accepts covered or manual-only', () => {
    expect(checkCoverage('chg-900-example', [1, 2], new Set([1]), new Set())).toEqual([
      'chg-900-example: AC-2 has no test titled [chg-900-example/AC-2] and no manual-only declaration in tasks.md',
    ]);
    expect(checkCoverage('chg-900-example', [1, 2], new Set([1]), new Set([2]))).toEqual([]);
    expect(checkCoverage('chg-900-example', [1, 2], new Set([1, 2]), new Set())).toEqual([]);
  });

  it('parses manual-only declarations from tasks', () => {
    expect([...manualOnlyAcs('- [ ] AC-2 manual-only: maintainer clicks\n- [x] AC-1 done\n')]).toEqual([2]);
  });

  it('counts titles wrapped by an e2e helper, not only it/test', () => {
    const text = `forEachViewport('[chg-900-example/AC-8] summary', async ({ page }) => {});\n// [chg-900-example/AC-9] a comment is not a title\n`;
    expect([...(coveredAcsFromTestText(text).get('chg-900-example') ?? [])]).toEqual([8]);
  });

  it('runCoverage fails an approved change with no AC tests, passes with them', () => {
    const root = mkdtempSync(join(tmpdir(), 'acc-'));
    const ch = join(root, 'openspec', 'changes', 'chg-900-example');
    mkdirSync(join(ch, 'specs', 'a'), { recursive: true });
    writeFileSync(join(ch, 'specs', 'a', 'spec.md'), good);
    writeFileSync(join(ch, 'proposal.md'), 'Status: approved\n');
    writeFileSync(join(ch, 'tasks.md'), '- [ ] 1.1 do\n');
    expect(runCoverage(root).some((p) => p.includes('AC-1 has no test'))).toBe(true);
    mkdirSync(join(root, 'apps'), { recursive: true });
    writeFileSync(join(root, 'apps', 'x.test.ts'), `const CHANGE = 'chg-900-example';\nit(\`[\${CHANGE}/AC-1] a\`, () => {});\nit(\`[\${CHANGE}/AC-2] b\`, () => {});\n`);
    expect(runCoverage(root)).toEqual([]);
  });

  it('runCoverage scoped to one change ignores the others', () => {
    const root = mkdtempSync(join(tmpdir(), 'acc-'));
    for (const name of ['chg-900-example', 'chg-901-other']) {
      const ch = join(root, 'openspec', 'changes', name);
      mkdirSync(join(ch, 'specs', 'a'), { recursive: true });
      writeFileSync(join(ch, 'specs', 'a', 'spec.md'), good);
      writeFileSync(join(ch, 'proposal.md'), 'Status: approved\n');
    }
    mkdirSync(join(root, 'apps'), { recursive: true });
    writeFileSync(join(root, 'apps', 'x.test.ts'), `const CHANGE = 'chg-900-example';\nit(\`[\${CHANGE}/AC-1] a\`, () => {});\nit(\`[\${CHANGE}/AC-2] b\`, () => {});\n`);
    expect(runCoverage(root, 'chg-900-example')).toEqual([]);
    expect(runCoverage(root).some((p) => p.startsWith('chg-901-other'))).toBe(true);
  });

  it('runCoverage skips a proposed change; runAcceptance stays format-only', () => {
    const root = mkdtempSync(join(tmpdir(), 'acc-'));
    const ch = join(root, 'openspec', 'changes', 'chg-900-example');
    mkdirSync(join(ch, 'specs', 'a'), { recursive: true });
    writeFileSync(join(ch, 'specs', 'a', 'spec.md'), good);
    writeFileSync(join(ch, 'proposal.md'), 'Status: proposed\n');
    expect(runCoverage(root)).toEqual([]);
    writeFileSync(join(ch, 'proposal.md'), 'Status: approved\n');
    expect(runAcceptance(root)).toEqual([]);
    expect(runCoverage(root).length).toBeGreaterThan(0);
  });
});
