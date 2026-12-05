import { expect, test } from 'bun:test';
import { hostAllowed, scanText } from './forbidden.ts';

const labels = (file: string, text: string, cfg = {}) => scanText(file, text, cfg).map((f) => f.label);

test('private IPv4 is found, documentation ranges are not', () => {
  expect(labels('a.ts', "const a = '10.1.2.3';")).toContain('private-ipv4');
  expect(labels('a.ts', "const a = '192.168.0.9';")).toContain('private-ipv4');
  expect(labels('a.ts', "const a = '172.20.1.1';")).toContain('private-ipv4');
  expect(labels('a.ts', "const a = '100.64.0.1';")).toContain('private-ipv4');
  expect(labels('a.ts', "const a = '192.0.2.10'; const b = '198.51.100.7'; const c = '203.0.113.5';")).toEqual([]);
});

test('home paths and private DNS suffixes', () => {
  expect(labels('a.ts', 'x = "/home/someone/app"')).toContain('home-path');
  expect(labels('a.ts', 'x = "db.team.lab"')).toContain('private-dns-suffix');
  expect(labels('a.ts', 'x = "db.example.com"')).toEqual([]);
});

test('pipe into tail is flagged only in automation paths', () => {
  expect(labels('package.json', '"test": "bun test | tail -5"')).toContain('pipe-to-tail');
  expect(labels('prompts/run.md', 'run it | head -20')).toContain('pipe-to-tail');
  expect(labels('src/a.ts', "const re = /a|tail/;")).toEqual([]);
  expect(labels('.agents/skills/x/SKILL.md', 'never use | tail')).toEqual([]);
});

test('non-English text is flagged outside localisation paths', () => {
  expect(labels('src/fixture.ts', "const name = '\u041f\u0440\u0438\u0432\u0435\u0442';")).toContain('non-english-text');
  expect(labels('src/fixture.ts', "const name = '\u4f60\u597d';")).toContain('non-english-text');
  expect(labels('public/i18n/ru/strings.json', '{"a": "\u041f\u0440\u0438\u0432\u0435\u0442"}', { language: { allowPaths: ['**/i18n/**'] } })).toEqual([]);
  expect(labels('src/a.ts', "const name = 'Hello';")).toEqual([]);
});

test('long dash only in markdown', () => {
  expect(labels('README.md', 'a \u2014 b')).toContain('long-dash');
  expect(labels('src/a.ts', '// a \u2014 b')).toEqual([]);
});

test('URL host allowlist', () => {
  expect(hostAllowed('github.com', ['github.com'], true)).toBe(true);
  expect(hostAllowed('api.github.com', ['github.com'], true)).toBe(true);
  expect(hostAllowed('evilgithub.com', ['github.com'], true)).toBe(false);
  expect(hostAllowed('db', [], true)).toBe(true);
  expect(hostAllowed('203.0.113.9', [], true)).toBe(true);
  expect(labels('a.md', 'see https://intranet.corp.test/wiki')).toContain('url-host-not-allowlisted');
  expect(labels('a.md', 'see https://example.com/x')).toEqual([]);
});

test('inline exception and config', () => {
  expect(labels('a.ts', "x = '10.0.0.1' // pipeline-allow:private-ipv4")).toEqual([]);
  expect(labels('a.ts', "x = '10.0.0.1' // pipeline-allow:home-path")).toContain('private-ipv4');
  expect(labels('a.ts', "x = '10.0.0.1'", { disable: ['private-ipv4'] })).toEqual([]);
  expect(labels('a.ts', 'employer-name', { patterns: [{ label: 'employer', regex: 'employer-name' }] })).toContain('employer');
});

test('conflict markers', () => {
  expect(labels('a.ts', '<<<<<<< before updating')).toContain('merge-conflict-marker');
  expect(labels('a.ts', '>>>>>>> after updating')).toContain('merge-conflict-marker');
  expect(labels('a.md', 'Title\n=======')).toEqual([]);
});
