import { expect, test } from 'bun:test';
import { checkDecisionNumbers } from './decisions.ts';

const clean = `# Decisions

41. **a.** one
42. **b.** two
43. **c.** three
`;

test('sequential unique numbers pass', () => {
  expect(checkDecisionNumbers(clean)).toEqual([]);
});

test('duplicate entry numbers are reported with both lines', () => {
  const collided = clean.replace('43. **c.** three', '42. **c.** three');
  const problems = checkDecisionNumbers(collided);
  expect(problems.length).toBe(1);
  expect(problems[0]).toContain('duplicate entry number 42');
  expect(problems[0]).toContain('renumber at merge');
});

test('non-entry lines are ignored', () => {
  expect(checkDecisionNumbers('intro\n  42. indented is not a top-level entry\n')).toEqual([]);
});
