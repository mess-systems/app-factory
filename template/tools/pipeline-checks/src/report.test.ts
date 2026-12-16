import { expect, test } from 'bun:test';
import { checkReport } from './report.ts';

const base = `## Change

- Issue: Closes #1

## How to verify

### Acceptance scenarios

- [ ] **chg-001-demo/AC-1** Something works
  - Steps: click

## Checks run

- [x] \`bun run verify\`
- [x] \`bun run check:all\` exit 0

## Deviations from the spec

None.

## Known limitations and follow-ups

None.

## Friction log

none

## Implementation items

| Item | Commit | Tests | Status | Notes |
|---|---|---|---|---|
| T-1 | abc1234 | unit | done | |
`;

test('a complete report passes', () => {
  expect(checkReport(base)).toEqual([]);
});

test('ticked scenario boxes, comments and bad statuses are reported', () => {
  expect(checkReport(base.replace('- [ ] **chg', '- [x] **chg')).join()).toContain('unticked');
  expect(checkReport(`<!-- hint -->\n${base}`).join()).toContain('comments');
  expect(checkReport(base.replace('| done |', '| in progress |')).join()).toContain('status must be');
  expect(checkReport(base.replace('| done | |', '| partial | |')).join()).toContain('needs a reason');
});

test('missing sections are reported', () => {
  expect(checkReport(base.replace('## Checks run', '## Other')).join()).toContain('Checks run');
});

test('the friction log is required and must say something', () => {
  const without = base.replace('## Friction log\n\nnone\n\n', '');
  expect(checkReport(without).join()).toContain('Friction log');
  expect(checkReport(base.replace('none\n\n## Impl', '\n\n## Impl')).join()).toContain('Friction log is empty');
  const rows = `| Detour | Time lost | Cause | Guardrail |
|---|---|---|---|
| test helper killed the launcher | 40 min | wrong pid | process group kill |
`;
  expect(checkReport(base.replace('none\n\n## Impl', `${rows}\n## Impl`))).toEqual([]);
  const headerOnly = `| Detour | Time lost | Cause | Guardrail |
|---|---|---|---|
`;
  expect(checkReport(base.replace('none\n\n## Impl', `${headerOnly}\n## Impl`)).join()).toContain('Friction log is empty');
});

test('Checks run must list check:all with its result, not a subset', () => {
  const subset = base.replace('- [x] `bun run check:all` exit 0\n', '');
  expect(checkReport(subset).join()).toContain('check:all');
  const noResult = base.replace('`bun run check:all` exit 0', '`bun run check:all`');
  expect(checkReport(noResult).join()).toContain('needs its result');
  const failed = base.replace('`bun run check:all` exit 0', '`bun run check:all` exit 1');
  expect(checkReport(failed).join()).toContain('needs its result');
});

test('the Issue line must be Closes #N, Refs #N or none, not a bare Issue #N', () => {
  expect(checkReport(base.replace('- Issue: Closes #1', '- Issue: Issue #1')).join()).toContain('Issue line');
  expect(checkReport(base.replace('- Issue: Closes #1', '- Issue: #1')).join()).toContain('Issue line');
  expect(checkReport(base.replace('- Issue: Closes #1', '- Issue: Closes #')).join()).toContain('Issue line');
  expect(checkReport(base.replace('- Issue: Closes #1', '- Issue:')).join()).toContain('Issue line');
  expect(checkReport(base.replace('- Issue: Closes #1\n', '')).join()).toContain('Issue line');
  expect(checkReport(base.replace('- Issue: Closes #1', '- Issue: Refs #1'))).toEqual([]);
  expect(checkReport(base.replace('- Issue: Closes #1', '- Issue: none'))).toEqual([]);
  expect(checkReport(base.replace('- Issue: Closes #1', '- Issue: Closes #1, Closes #2'))).toEqual([]);
});

test('a friction log row needs all four cells', () => {
  const row = `| Detour | Time lost | Cause | Guardrail |
|---|---|---|---|
| test helper killed the launcher | 40 min | | |
`;
  expect(checkReport(base.replace('none\n\n## Impl', `${row}\n## Impl`)).join()).toContain('Friction log row');
});
