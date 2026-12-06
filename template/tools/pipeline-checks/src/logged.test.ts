import { expect, test } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runLogged } from './logged.ts';
import { findMarked } from './orphans.ts';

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

test.skipIf(!existsSync('/proc'))('a process that outlives the command fails the run and is killed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'log-'));
  try {
    const r = runLogged(dir, 'leak', ['sh', '-c', 'sleep 61 & echo started'], 5);
    expect(r.leaked.length).toBe(1);
    expect(r.leaked[0]!.cmd).toContain('sleep 61');
    expect(r.status).toBe(1); // the command itself exited 0
    expect(readFileSync(r.logPath, 'utf8')).toContain('LEAKED');
    expect(findMarked(r.runId)).toEqual([]); // killed
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a command that leaves nothing behind keeps its own exit code', () => {
  const dir = mkdtempSync(join(tmpdir(), 'log-'));
  try {
    const r = runLogged(dir, 'clean', ['sh', '-c', 'sleep 0.1 & wait; exit 4'], 5);
    expect(r.leaked).toEqual([]);
    expect(r.status).toBe(4);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
