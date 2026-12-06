import { expect, test } from 'bun:test';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { startServer, withServer } from '../template/.agents/skills/e2e-browser-testing/references/server-harness.ts';

const launcher = join(import.meta.dir, 'fixtures', 'launcher.ts');
const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const until = async (cond: () => boolean, ms = 3000) => {
  const end = Date.now() + ms;
  while (Date.now() < end && !cond()) await new Promise((r) => setTimeout(r, 25));
  return cond();
};

test('control: killing the launcher pid leaves the server running (the lesson)', async () => {
  const child = spawn('bun', [launcher], { stdio: ['ignore', 'pipe', 'ignore'] });
  let text = '';
  child.stdout!.on('data', (c: Buffer) => (text += c.toString()));
  expect(await until(() => /server-pid \d+/.test(text))).toBe(true);
  const serverPid = Number(/server-pid (\d+)/.exec(text)![1]);
  try {
    child.kill('SIGTERM');
    await new Promise((r) => child.once('exit', r));
    expect(alive(serverPid)).toBe(true); // orphaned
  } finally {
    process.kill(serverPid, 'SIGKILL');
  }
});

test('the harness stops the launcher and the server behind it', async () => {
  const srv = startServer({ command: 'bun', args: [launcher] });
  const m = await srv.waitForOutput(/server-pid (\d+)/);
  const serverPid = Number(m[1]);
  expect(alive(serverPid)).toBe(true);
  await srv.stop();
  expect(await until(() => !alive(serverPid))).toBe(true);
  await srv.stop(); // twice is fine
});

test('withServer stops the group when the test body throws', async () => {
  let serverPid = 0;
  await expect(
    withServer({ command: 'bun', args: [launcher] }, async (srv) => {
      serverPid = Number((await srv.waitForOutput(/server-pid (\d+)/))[1]);
      throw new Error('test failed');
    }),
  ).rejects.toThrow('test failed');
  expect(await until(() => !alive(serverPid))).toBe(true);
});

test('waitForOutput reports what the server printed when the pattern never comes', async () => {
  await withServer({ command: 'sh', args: ['-c', 'echo hello; sleep 5'] }, async (srv) => {
    await expect(srv.waitForOutput(/never/, 300)).rejects.toThrow('hello');
  });
});
