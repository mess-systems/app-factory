import { expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { createRunState } from '../template/.agents/skills/e2e-browser-testing/references/isolated-state.ts';

test('control: two runs that share a directory see each other (the lesson)', () => {
  const shared = mkdtempSync(join(tmpdir(), 'shared-'));
  try {
    writeFileSync(join(shared, 'leftover.json'), '{}'); // run 1 writes state and ends
    expect(readdirSync(shared)).toEqual(['leftover.json']); // run 2 starts with run 1's state
  } finally {
    rmSync(shared, { recursive: true, force: true });
  }
});

test('each run gets its own empty directories', () => {
  const a = createRunState({ DATA_DIR: 'data', PERSISTENCE_DIR: 'persistence' });
  const b = createRunState({ DATA_DIR: 'data', PERSISTENCE_DIR: 'persistence' });
  try {
    expect(a.root).not.toBe(b.root);
    expect(a.env.DATA_DIR).not.toBe(b.env.DATA_DIR);
    expect(a.env.PERSISTENCE_DIR).not.toBe(b.env.PERSISTENCE_DIR);
    for (const dir of Object.values(a.env)) {
      expect(existsSync(dir)).toBe(true);
      expect(readdirSync(dir)).toEqual([]);
    }
    writeFileSync(join(a.env.DATA_DIR!, 'leftover.json'), '{}');
    expect(readdirSync(b.env.DATA_DIR!)).toEqual([]); // run b does not see run a
  } finally {
    a.cleanup();
    b.cleanup();
  }
});

test('the directories are outside the repository and cleanup removes them', () => {
  const s = createRunState({ DATA_DIR: 'data' });
  const repo = join(import.meta.dir, '..');
  expect(relative(repo, s.root).startsWith('..')).toBe(true);
  mkdirSync(join(s.env.DATA_DIR!, 'sub'), { recursive: true });
  s.cleanup();
  expect(existsSync(s.root)).toBe(false);
  s.cleanup(); // twice is fine
});
