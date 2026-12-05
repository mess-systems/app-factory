import { expect, test } from 'bun:test';
import { burndown, checkLessons, checkVersions, parseLessons } from './check-factory.ts';

const entry = (over: Record<string, string | null> = {}) => {
  const f: Record<string, string | null> = {
    Origin: 'project=demo; batch=b1; date=2026-12-05',
    Problem: 'p',
    Cost: 'c',
    Action: 'Add a check',
    Scope: 'one file',
    'Done when': 'fails on the fixture',
    Priority: 'P1',
    Owner: 'maintainer',
    Level: '1',
    'Promoted to': 'a/b.ts',
    Proof: 'a test',
    Status: 'promoted',
    ...over,
  };
  return Object.entries(f).filter(([, v]) => v !== null).map(([k, v]) => `- ${k}: ${v}`).join('\n');
};
const doc = (e: string, level = '1', status = 'promoted') => `# Lessons\n\n## Index\n\n| Id | Title | Level | Status |\n|---|---|---|---|\n| L-001 | Demo | ${level} | ${status} |\n\n## Entries\n\n## L-001 Demo\n\n${e}\n`;
const yes = () => true;

test('a complete entry passes', () => {
  expect(checkLessons(doc(entry()), yes)).toEqual([]);
  expect(parseLessons(doc(entry()))[0]!.fields.priority).toBe('P1');
});

test('missing fields, bad origin, bad priority', () => {
  expect(checkLessons(doc(entry({ Owner: null })), yes).join()).toContain('missing field "owner"');
  expect(checkLessons(doc(entry({ Origin: 'somewhere' })), yes).join()).toContain('Origin must read');
  expect(checkLessons(doc(entry({ Priority: 'high' })), yes).join()).toContain('Priority');
});

test('level 2 needs a reason, promoted paths must exist', () => {
  expect(checkLessons(doc(entry({ Level: '2' }), '2'), yes).join()).toContain('Why not higher');
  expect(checkLessons(doc(entry()), () => false).join()).toContain('does not exist');
});

test('index must agree with the entries', () => {
  expect(checkLessons(doc(entry(), '2'), yes).join()).toContain('index row disagrees');
});

test('burndown lists open lessons with age', () => {
  const lines = burndown(doc(entry({ Status: 'open' }), '1', 'open'), new Date('2027-02-01T00:00:00Z'));
  expect(lines.join('\n')).toContain('older than 30 days');
});

test('versions must agree', () => {
  expect(checkVersions('{"version":"0.1.0"}', '# Changelog\n\n## 0.1.0 (2026-12-05)\n', 'uses: x/y/.github/workflows/reusable-ci.yml@v0.1.0')).toEqual([]);
  expect(checkVersions('{"version":"0.2.0"}', '## 0.1.0\n', '...reusable-ci.yml@v0.1.0').length).toBe(2);
});
