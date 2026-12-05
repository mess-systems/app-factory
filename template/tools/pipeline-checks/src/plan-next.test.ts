import { expect, test } from 'bun:test';
import { assess, parseProposal, renderNext } from './plan-next.ts';

const proposal = (status: string, extra = '') => `# Proposal

## Why

Because users need it.

## Traceability

- Status: ${status}
- Requirements: APP-FR-EDT-006, APP-NFR-TST-001
- Design: none
- Milestone: v0.2.0
- Issues: #12
${extra}`;

test('parses the traceability section', () => {
  const c = parseProposal('chg-001-a', proposal('approved'));
  expect(c.status).toBe('approved');
  expect(c.requirements).toEqual(['APP-FR-EDT-006', 'APP-NFR-TST-001']);
  expect(c.issues).toEqual(['#12']);
  expect(c.title).toBe('Because users need it.');
});

test('rejects an unknown status and a missing section', () => {
  expect(() => parseProposal('x', proposal('maybe'))).toThrow('Status must be one of');
  expect(() => parseProposal('x', '# Proposal\n')).toThrow('Traceability');
});

test('gate: approved with an issue is ready; proposed and unissued are blocked', () => {
  const ok = parseProposal('chg-001-a', proposal('approved'));
  const prop = parseProposal('chg-002-b', proposal('proposed'));
  const noIssue = parseProposal('chg-003-c', proposal('approved').replace('#12', ''));
  expect(assess(ok, [ok]).blockers).toEqual([]);
  expect(assess(prop, [prop]).blockers).toContain('change not approved');
  expect(assess(noIssue, [noIssue]).blockers).toContain('no issue yet');
});

test('gate: blocked by another change until it is done', () => {
  const a = parseProposal('chg-001-a', proposal('approved'));
  const b = parseProposal('chg-002-b', proposal('approved', '- Blocked by: chg-001-a\n'));
  expect(assess(b, [a, b]).blockers).toEqual(['blocked by chg-001-a (approved)']);
  const done = { ...a, status: 'done' as const };
  expect(assess(b, [done, b]).blockers).toEqual([]);
});

test('render is deterministic and lists sections', () => {
  const a = parseProposal('chg-001-a', proposal('approved'));
  const b = parseProposal('chg-002-b', proposal('proposed'));
  const text = renderNext([b, a]);
  expect(text).toBe(renderNext([a, b]));
  expect(text).toContain('## Ready to implement');
  expect(text.indexOf('chg-001-a')).toBeLessThan(text.indexOf('chg-002-b'));
  expect(text).toContain('change not approved');
});

test('the committed starter NEXT.md matches an empty project', async () => {
  const { readFileSync } = await import('node:fs');
  const { join, dirname } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const file = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'docs', 'plan', 'NEXT.md');
  expect(readFileSync(file, 'utf8')).toBe(renderNext([]));
});
