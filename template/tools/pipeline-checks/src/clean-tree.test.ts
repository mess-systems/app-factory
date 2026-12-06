import { expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCleanTree } from './clean-tree.ts';

function repo(): string {
  const dir = mkdtempSync(join(tmpdir(), 'tree-'));
  const git = (...a: string[]) => spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  mkdirSync(join(dir, 'docs'));
  writeFileSync(join(dir, 'docs', 'shot.png'), 'v1');
  writeFileSync(join(dir, '.gitignore'), 'artifacts/\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'init');
  return dir;
}

test('a clean tree passes, also with files in an ignored folder', () => {
  const dir = repo();
  try {
    mkdirSync(join(dir, 'artifacts'));
    writeFileSync(join(dir, 'artifacts', 'shot.png'), 'run output');
    expect(runCleanTree(dir)).toEqual([]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a rewritten tracked screenshot fails and is named', () => {
  const dir = repo();
  try {
    writeFileSync(join(dir, 'docs', 'shot.png'), 'v2');
    const problems = runCleanTree(dir);
    expect(problems.length).toBeGreaterThan(1);
    expect(problems.join('\n')).toContain('modified: docs/shot.png');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a new file that is not ignored fails, a deleted tracked file fails', () => {
  const dir = repo();
  try {
    writeFileSync(join(dir, 'docs', 'new.png'), 'x');
    expect(runCleanTree(dir).join('\n')).toContain('new, not ignored: docs/new.png');
    rmSync(join(dir, 'docs', 'new.png'));
    rmSync(join(dir, 'docs', 'shot.png'));
    expect(runCleanTree(dir).join('\n')).toContain('deleted: docs/shot.png');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('outside a git repository the check reports the git error', () => {
  const dir = mkdtempSync(join(tmpdir(), 'nogit-'));
  try {
    expect(runCleanTree(dir)[0]).toContain('git status failed');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
