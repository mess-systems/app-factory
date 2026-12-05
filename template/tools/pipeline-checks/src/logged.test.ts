import { expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runLogged } from './logged.ts';

test('saves the whole output, returns the command exit code and a short tail', () => {
  const dir = mkdtempSync(join(tmpdir(), 'log-'));
  try {
    const r = runLogged(dir, 'demo', ['sh', '-c', 'for i in 1 2 3 4 5 6; do echo line$i; done; echo oops >&2; exit 3'], 2);
    expect(r.status).toBe(3);
    expect(r.lines).toBe(7);
    expect(r.tail).toBe('line6\noops');
    expect(readFileSync(r.logPath, 'utf8')).toContain('line1');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('rejects an unsafe log name', () => {
  expect(() => runLogged('/tmp', '../x', ['true'])).toThrow('may use');
});
