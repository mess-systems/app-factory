import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { markedChanges, parseTrailers, runThresholds } from './thresholds.ts';

let dir = '';
const git = (...args: string[]) => {
  const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout.trim();
};
const write = (name: string, text: string) => writeFileSync(join(dir, name), text);
const commit = (msg: string) => {
  git('add', '-A');
  git('-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '-m', msg);
};

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'thr-'));
  git('init', '-q', '-b', 'main');
  write('sharp.test.ts', 'export const MIN_RATIO = 0.5; // @threshold min\n');
  write('feature.ts', 'export const a = 1;\n');
  commit('feat: start');
  git('tag', 'base');
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

test('trailers are parsed case-insensitively', () => {
  expect(parseTrailers('subject\n\nThreshold-Evidence: run 42\n')).toEqual({ 'threshold-evidence': 'run 42' });
});

test('marked line changes are paired and judged by direction', () => {
  const diff = ['+++ b/a.ts', '-const X = 0.5; // @threshold min', '+const X = 0.4; // @threshold min', '+++ b/b.ts', '-const Y = 10; // @threshold max', '+const Y = 8; // @threshold max'].join('\n');
  const c = markedChanges(diff);
  expect(c.map((x) => x.weakens)).toEqual([true, false]);
});

test('a commit that does not touch markers passes', () => {
  write('feature.ts', 'export const a = 2;\n');
  commit('feat: change feature');
  expect(runThresholds(dir, 'base..HEAD')).toEqual([]);
});

test('lowering a minimum without trailers fails twice, and mixing files fails', () => {
  write('sharp.test.ts', 'export const MIN_RATIO = 0.3; // @threshold min\n');
  write('feature.ts', 'export const a = 3;\n');
  commit('fix: make the run green');
  const problems = runThresholds(dir, 'base..HEAD');
  expect(problems.some((p) => p.includes('Threshold-Evidence'))).toBe(true);
  expect(problems.some((p) => p.includes('separate commit'))).toBe(true);
  expect(problems.some((p) => p.includes('Threshold-Weakening'))).toBe(true);
});

test('an isolated change with both trailers passes', () => {
  git('tag', '-f', 'mid');
  write('sharp.test.ts', 'export const MIN_RATIO = 0.2; // @threshold min\n');
  commit('chore: calibrate\n\nThreshold-Evidence: green run 2026-12-05, value 0.31\nThreshold-Weakening: font hinting differs in CI');
  expect(runThresholds(dir, 'mid..HEAD')).toEqual([]);
});

test('raising a minimum needs evidence but not the weakening trailer', () => {
  git('tag', '-f', 'mid2');
  write('sharp.test.ts', 'export const MIN_RATIO = 0.4; // @threshold min\n');
  commit('chore: tighten\n\nThreshold-Evidence: three green runs');
  expect(runThresholds(dir, 'mid2..HEAD')).toEqual([]);
});

test('removing the marker counts as weakening', () => {
  git('tag', '-f', 'mid3');
  write('sharp.test.ts', 'export const MIN_RATIO = 0.4;\n');
  commit('chore: drop marker');
  const problems = runThresholds(dir, 'mid3..HEAD');
  expect(problems.some((p) => p.includes('weakens'))).toBe(true);
});
