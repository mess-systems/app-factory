import { expect, test } from 'bun:test';
import { burndown, checkLessons, checkTemplateRules, checkVersions, checkWorkflowUnpack, parseLessons } from './check-factory.ts';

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

const ci = (v: string) => `{%- set factory_version = '${v}' -%}\nuses: x/y/.github/workflows/reusable-ci.yml@v{{ factory_version }}\n`;

test('versions must agree', () => {
  expect(checkVersions('{"version":"0.1.0"}', '# Changelog\n\n## 0.1.0 (2026-12-05)\n', ci('0.1.0'))).toEqual([]);
  expect(checkVersions('{"version":"0.2.0"}', '## 0.1.0\n', ci('0.1.0')).length).toBe(2);
});

test('the pin must go through the factory_version variable', () => {
  expect(checkVersions('{"version":"0.1.0"}', '## 0.1.0\n', "{%- set factory_version = '0.1.0' -%}\nuses: x/y/.github/workflows/reusable-ci.yml@v0.1.0\n").length).toBe(1);
});

test('L-025: an archive unpacked into the working directory is flagged', () => {
  const bad = 'run: curl -sSfL https://example.com/tool.tar.gz | tar -xz tool';
  expect(checkWorkflowUnpack('w.yml', bad).length).toBe(1);
  expect(checkWorkflowUnpack('w.yml', 'run: unzip tool.zip').length).toBe(1);
  expect(checkWorkflowUnpack('w.yml', 'run: curl -sSfL https://example.com/tool.tar.gz | tar -xz -C "$RUNNER_TEMP/tool" tool')).toEqual([]);
  expect(checkWorkflowUnpack('w.yml', 'run: unzip tool.zip -d "$RUNNER_TEMP/tool"')).toEqual([]);
  expect(checkWorkflowUnpack('w.yml', '# tar -xz tool in a comment')).toEqual([]);
  expect(checkWorkflowUnpack('w.yml', 'run: tar -czf out.tar.gz dir')).toEqual([]);
});

test('L-026/L-027: the template keeps the stacked-PR and issue-reference rules', () => {
  const skill = 'before a stacked pull request is merged, its base must be `main`; do not rely on GitHub retargeting automatically';
  const pr = '- Issue: Closes #\n- Stacked on: none';
  const agents = 'names it with `Closes #N`; a closing keyword acts only on the default branch';
  expect(checkTemplateRules(skill, pr, agents)).toEqual([]);
  expect(checkTemplateRules('no rules here', pr, agents).join()).toContain('L-026');
  expect(checkTemplateRules(skill, '- Issue: Closes #', agents).join()).toContain('Stacked on');
  expect(checkTemplateRules(skill, '- Stacked on: none', agents).join()).toContain('L-027');
  expect(checkTemplateRules(skill, pr, 'no rules here').join()).toContain('L-027');
});
