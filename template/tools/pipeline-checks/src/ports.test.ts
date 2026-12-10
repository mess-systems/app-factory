import { expect, test } from 'bun:test';
import { checkPorts } from './ports.ts';

test('unique port defaults pass', () => {
  expect(
    checkPorts({
      'playwright.config.ts': "const A = process.env.X ?? '8196'; const B = process.env.Y ?? '8197';",
      'a.spec.ts': "const P = Number(process.env.LW_E2E_OFF_PORT ?? '8199');",
    }),
  ).toEqual([]);
});

test('duplicate port defaults across config and specs are reported', () => {
  const problems = checkPorts({
    'playwright.config.ts': "const S = process.env.LW_E2E_DEMO_SITEVERIFY_PORT ?? '8199';",
    'a.spec.ts': "const P = Number(process.env.LW_E2E_OFF_PORT ?? '8199');",
  });
  expect(problems.length).toBe(1);
  expect(problems[0]).toContain('port 8199');
  expect(problems[0]).toContain('collide');
});

test('same file declaring a port twice is not a cross-file collision', () => {
  expect(checkPorts({ 'a.spec.ts': "const P = process.env.P ?? '8199'; const Q = process.env.Q ?? '8199';" })).toEqual([]);
});
