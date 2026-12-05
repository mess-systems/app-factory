import { expect, test } from 'bun:test';
import { checkReport } from './report.ts';

const base = `## Change

- Issue: Refs #1

## How to verify

### Acceptance scenarios

- [ ] **chg-001-demo/AC-1** Something works
  - Steps: click

## Checks run

- [x] \`bun run verify\`

## Deviations from the spec

None.

## Known limitations and follow-ups

None.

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
