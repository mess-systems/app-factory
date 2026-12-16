#!/usr/bin/env bun
/**
 * Checks of the factory repository itself:
 *  - LESSONS.md: every entry has the required fields, valid values, existing `Promoted to` paths,
 *    and a "Why not higher" for levels 2 and 3; the index matches the entries.
 *  - Version: package.json of the checks, the first heading of CHANGELOG.md and the tag in the template's
 *    ci.yml.jinja agree.
 *  - Workflows: a step that unpacks an archive must say where (tar -C, unzip -d), so a tool never lands in the checkout (L-025).
 *  - Template rules: the stacked-PR rule (L-026) and the issue-reference rule (L-027) stay in the skill, the pull request template and AGENTS.md.jinja.
 * Prints the burndown of open lessons (by priority and age).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Lesson {
  id: string;
  title: string;
  fields: Record<string, string>;
}

export const STALE_DAYS = 30; // a choice of this repository, not taken from a source

export function parseLessons(md: string): Lesson[] {
  const body = md.split(/^## Entries\s*$/m)[1] ?? '';
  const out: Lesson[] = [];
  for (const block of body.split(/^## (?=L-\d{3} )/m).slice(1)) {
    const [head, ...rest] = block.split('\n');
    const m = /^(L-\d{3}) (.+)$/.exec(head!);
    if (!m) continue;
    const fields: Record<string, string> = {};
    for (const line of rest) {
      const f = /^- ([A-Za-z ]+): (.*)$/.exec(line);
      if (f) fields[f[1]!.toLowerCase()] = f[2]!.trim();
    }
    out.push({ id: m[1]!, title: m[2]!, fields });
  }
  return out;
}

const REQUIRED = ['origin', 'problem', 'cost', 'action', 'scope', 'done when', 'priority', 'owner', 'level', 'status'];

export function checkLessons(md: string, exists: (path: string) => boolean): string[] {
  const problems: string[] = [];
  const lessons = parseLessons(md);
  if (lessons.length === 0) problems.push('LESSONS.md has no entries');
  const seen = new Set<string>();
  for (const l of lessons) {
    const where = `${l.id}`;
    if (seen.has(l.id)) problems.push(`${where}: duplicate id`);
    seen.add(l.id);
    for (const key of REQUIRED) if (!l.fields[key]) problems.push(`${where}: missing field "${key}"`);
    const origin = l.fields.origin ?? '';
    if (!/^project=[^;]+; batch=[^;]+; date=\d{4}-\d{2}-\d{2}$/.test(origin)) problems.push(`${where}: Origin must read "project=...; batch=...; date=YYYY-MM-DD"`);
    if (!/^P[0-2]$/.test(l.fields.priority ?? '')) problems.push(`${where}: Priority must be P0, P1 or P2`);
    if (!/^(promoted|open|obsolete)$/.test(l.fields.status ?? '')) problems.push(`${where}: Status must be promoted, open or obsolete`);
    const level = l.fields.level ?? '';
    if (!/^(1|2|3|none)$/.test(level)) problems.push(`${where}: Level must be 1, 2, 3 or none`);
    if ((level === '2' || level === '3') && !l.fields['why not higher']) problems.push(`${where}: level ${level} needs "Why not higher"`);
    if (l.fields.status === 'promoted') {
      const paths = (l.fields['promoted to'] ?? '').split(';').map((p) => p.trim()).filter(Boolean);
      if (paths.length === 0) problems.push(`${where}: promoted lesson needs "Promoted to"`);
      for (const p of paths) if (!exists(p)) problems.push(`${where}: "Promoted to" path does not exist: ${p}`);
      if (!l.fields.proof) problems.push(`${where}: promoted lesson needs "Proof"`);
    }
  }
  const indexRows = [...md.matchAll(/^\| (L-\d{3}) \| (.+?) \| (1|2|3|none) \| (\w+) \|$/gm)];
  for (const l of lessons) {
    const row = indexRows.find((r) => r[1] === l.id);
    if (!row) problems.push(`${l.id}: missing from the index`);
    else if (row[3] !== l.fields.level || row[4] !== l.fields.status) problems.push(`${l.id}: index row disagrees with the entry (level or status)`);
  }
  for (const r of indexRows) if (!seen.has(r[1]!)) problems.push(`${r[1]}: in the index but has no entry`);
  return problems;
}

export function burndown(md: string, today: Date): string[] {
  const open = parseLessons(md).filter((l) => l.fields.status === 'open');
  if (open.length === 0) return ['burndown: no open lessons'];
  const lines = [`burndown: ${open.length} open lesson(s)`];
  for (const l of open.sort((a, b) => (a.fields.priority ?? '').localeCompare(b.fields.priority ?? ''))) {
    const date = /date=(\d{4}-\d{2}-\d{2})/.exec(l.fields.origin ?? '')?.[1];
    const age = date ? Math.floor((today.getTime() - new Date(`${date}T00:00:00Z`).getTime()) / 86_400_000) : NaN;
    lines.push(`  ${l.fields.priority} ${l.id} ${l.title} (${Number.isNaN(age) ? 'age unknown' : `${age} days`}${age > STALE_DAYS ? `, older than ${STALE_DAYS} days: promote or close as obsolete` : ''})`);
  }
  return lines;
}

export function checkVersions(pkg: string, changelog: string, ciTemplate: string): string[] {
  const problems: string[] = [];
  const v = (JSON.parse(pkg) as { version: string }).version;
  const top = /^## (\d+\.\d+\.\d+)\b/m.exec(changelog)?.[1];
  const tag = /factory_version = '(\d+\.\d+\.\d+)'/.exec(ciTemplate)?.[1];
  if (top !== v) problems.push(`CHANGELOG.md top version ${top ?? 'none'} differs from the checks package version ${v}`);
  if (tag !== v) problems.push(`template ci.yml.jinja sets factory_version ${tag ?? '?'}, but the version is ${v}`);
  if (!ciTemplate.includes('reusable-ci.yml@v{{ factory_version }}')) problems.push('template ci.yml.jinja must pin reusable-ci.yml through the factory_version variable');
  return problems;
}

/** A tool unpacked into the working directory ends up in the checkout and fails clean-tree (L-025). */
export function checkWorkflowUnpack(name: string, yaml: string): string[] {
  const problems: string[] = [];
  yaml.split('\n').forEach((line, i) => {
    const code = line.replace(/#.*$/, '');
    const tarExtract = /\btar\b[^|;&]*\s-?[A-Za-z]*x[A-Za-z]*\b/.test(code) && !/\s(-C|--directory)[ =]/.test(code);
    const unzipNoDir = /\bunzip\b/.test(code) && !/\s-d\s/.test(code);
    if (tarExtract || unzipNoDir) problems.push(`${name}:${i + 1}: unpacks an archive into the working directory; use tar -C or unzip -d with $RUNNER_TEMP (L-025)`);
  });
  return problems;
}

/** The stacked-PR rule (L-026) and the issue-reference rule (L-027) must stay in the template. */
export function checkTemplateRules(skill: string, prTemplate: string, agents: string): string[] {
  const problems: string[] = [];
  if (!skill.includes('its base must be `main`') || !skill.includes('do not rely on GitHub retargeting automatically')) {
    problems.push('implement-change SKILL.md lost the stacked-PR rule: before a stacked pull request is merged its base must be `main`; do not rely on GitHub retargeting automatically (L-026)');
  }
  if (!prTemplate.includes('- Stacked on:')) problems.push('pull_request_template.md lost the "- Stacked on:" field (L-026)');
  if (!prTemplate.includes('- Issue: Closes #')) problems.push('pull_request_template.md lost the "- Issue: Closes #" line (L-027)');
  if (!agents.includes('`Closes #N`') || !agents.includes('default branch')) {
    problems.push('AGENTS.md.jinja lost the issue-reference rule: Closes #N, and a closing keyword acts only on the default branch (L-027)');
  }
  return problems;
}

if (import.meta.main) {
  const root = join(import.meta.dir, '..');
  const md = readFileSync(join(root, 'LESSONS.md'), 'utf8');
  const problems = [
    ...checkLessons(md, (p) => existsSync(join(root, p))),
    ...checkVersions(
      readFileSync(join(root, 'template/tools/pipeline-checks/package.json'), 'utf8'),
      readFileSync(join(root, 'CHANGELOG.md'), 'utf8'),
      readFileSync(join(root, 'template/.github/workflows/ci.yml.jinja'), 'utf8'),
    ),
    ...['.github/workflows/reusable-ci.yml', '.github/workflows/ci.yml', 'template/.github/workflows/ci.yml.jinja', 'template/.github/workflows/release.yml', 'template/.github/workflows/factory-update-check.yml'].flatMap((f) =>
      checkWorkflowUnpack(f, readFileSync(join(root, f), 'utf8')),
    ),
    ...checkTemplateRules(
      readFileSync(join(root, 'template/.agents/skills/implement-change/SKILL.md'), 'utf8'),
      readFileSync(join(root, 'template/.github/pull_request_template.md'), 'utf8'),
      readFileSync(join(root, 'template/AGENTS.md.jinja'), 'utf8'),
    ),
  ];
  for (const line of burndown(md, new Date())) console.log(line);
  if (problems.length > 0) {
    console.error('check-factory: FAILED');
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log('check-factory: ok');
}
