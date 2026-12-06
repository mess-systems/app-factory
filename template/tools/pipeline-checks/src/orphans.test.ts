import { expect, test } from 'bun:test';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findMarked, killAll, RUN_ID_VAR, waitForExit } from './orphans.ts';

function fakeProc(entries: Record<string, { env: string[]; cmd: string[] }>): string {
  const root = mkdtempSync(join(tmpdir(), 'proc-'));
  for (const [pid, e] of Object.entries(entries)) {
    mkdirSync(join(root, pid));
    writeFileSync(join(root, pid, 'environ'), e.env.join('\0') + '\0');
    writeFileSync(join(root, pid, 'cmdline'), e.cmd.join('\0') + '\0');
  }
  mkdirSync(join(root, 'self')); // not a pid
  return root;
}

test('finds the processes of one run and no others', () => {
  const root = fakeProc({
    '101': { env: ['A=b', `${RUN_ID_VAR}=run-1`], cmd: ['bun', 'server.ts'] },
    '102': { env: [`${RUN_ID_VAR}=run-2`], cmd: ['bun', 'other.ts'] },
    '103': { env: ['PATH=/bin'], cmd: ['sh'] },
  });
  try {
    expect(findMarked('run-1', root, -1)).toEqual([{ pid: 101, cmd: 'bun server.ts' }]);
    expect(findMarked('run-1', root, 101)).toEqual([]); // the caller itself is never reported
    expect(findMarked('run-3', root, -1)).toEqual([]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a missing /proc finds nothing', () => {
  expect(findMarked('run-1', '/nonexistent-proc', -1)).toEqual([]);
});

test.skipIf(!existsSync('/proc'))('sees a real process that carries the id, and killAll removes it', () => {
  const id = `real-${process.pid}-${Date.now()}`;
  const child = spawn('sleep', ['60'], { env: { ...process.env, [RUN_ID_VAR]: id }, stdio: 'ignore', detached: true });
  child.unref();
  try {
    const seen = findMarked(id);
    expect(seen.map((s) => s.pid)).toContain(child.pid!);
    killAll(seen);
    expect(waitForExit(id, 2000)).toEqual([]);
  } finally {
    try {
      process.kill(child.pid!, 'SIGKILL');
    } catch {
      // already gone
    }
  }
});
