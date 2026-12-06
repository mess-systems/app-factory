import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runArchive } from './archive.ts';

function proposal(status: string): string {
  return `# Proposal

## Why

A short why so the proposal parses.

## Traceability

- Status: ${status}
- Requirements: none
- Design: none
- Milestone: v0.1.0
- Issues: #1
- Blocked by: none
`;
}

function project(): string {
  const dir = mkdtempSync(join(tmpdir(), 'arch-'));
  mkdirSync(join(dir, 'openspec', 'changes', 'archive'), { recursive: true });
  mkdirSync(join(dir, 'openspec', 'specs'), { recursive: true });
  return dir;
}

test('an active change whose status is done fails and names the archive command', () => {
  const dir = project();
  try {
    mkdirSync(join(dir, 'openspec', 'changes', 'chg-001-demo'));
    writeFileSync(join(dir, 'openspec', 'changes', 'chg-001-demo', 'proposal.md'), proposal('done'));
    const problems = runArchive(dir);
    expect(problems.join('\n')).toContain('chg-001-demo');
    expect(problems.join('\n')).toMatch(/npx @fission-ai\/openspec@2\.3\.0 archive chg-001-demo --yes/);
    expect(problems.join('\n')).toContain('plan:next');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('proposed, approved and in-progress changes under changes/ pass', () => {
  const dir = project();
  try {
    for (const status of ['proposed', 'approved', 'in-progress'] as const) {
      mkdirSync(join(dir, 'openspec', 'changes', `chg-${status}`));
      writeFileSync(join(dir, 'openspec', 'changes', `chg-${status}`, 'proposal.md'), proposal(status));
    }
    expect(runArchive(dir)).toEqual([]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a done change already in archive/ is ignored', () => {
  const dir = project();
  try {
    mkdirSync(join(dir, 'openspec', 'changes', 'archive', '2026-12-06-chg-001-demo'));
    writeFileSync(
      join(dir, 'openspec', 'changes', 'archive', '2026-12-06-chg-001-demo', 'proposal.md'),
      proposal('done'),
    );
    expect(runArchive(dir)).toEqual([]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a project with no openspec/changes directory passes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'arch-empty-'));
  try {
    expect(runArchive(dir)).toEqual([]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
