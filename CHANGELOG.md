# Changelog

The version is the Git tag (`vX.Y.Z`) that projects pin and that `copier update` follows (Copier reads Git tags and compares them as PEP 440 versions). Update the version in `template/tools/pipeline-checks/package.json`, the tag in `template/.github/workflows/ci.yml.jinja` and this file together; `bun run check:factory` checks that they agree.

## 0.4.1

Fixes found when skills-registry adopted the factory, and a pass over the template.

- The reusable CI unpacks gitleaks into $RUNNER_TEMP and puts it on PATH. Before, it landed in the repository root and the clean-tree step failed every project run on a pull request that had passed locally (L-025). `check:factory` now fails a workflow step that unpacks an archive without `tar -C` or `unzip -d`.
- `check:ports` groups port defaults by environment variable: the same variable in several files is one declaration (this fix was on `main` after v0.4.0 and is released here). The comment in `ports.ts` now names L-017.
- The pin of the reusable workflow in the template `ci.yml.jinja` is one variable, `factory_version`, and it moved from v0.2.0 to v0.4.1. `check:factory` checks that the variable, the CHANGELOG and the package version agree.
- New answer `starter_code` (default true). With `false`, `copier update` no longer brings back the starter `src/index.ts` and `src/index.test.ts` that a project deleted.
- Projects get a `CHANGELOG.md` and a `LESSONS.md` (project-owned after the first copy). The batch-retro skill points project-specific lessons to the project `LESSONS.md`.
- The starter `package.json` has a `preview` script that fails with a message until the project defines its review stand, so `bun run preview` in AGENTS.md and the pull request template always exists.
- LESSONS.md says that L-018, L-019 and L-022 were never committed here and are not reused.
- The version of the checks package, README and the docs moved to 0.4.1.

## 0.4.0

Guardrails and review rules from the linked-workspace batch of 2026-12-10.

- L-017: `pipeline-checks ports` (`check:ports`, part of `check:all`) fails when end-to-end fixture port defaults collide across the Playwright config and specs.
- L-020, L-021, L-023, L-024: implement-change skill rules (rebuild the bundle before judging a mutation, run whole spec files and anchor greps with the change id, merge only the verified green head, re-test agent flake claims standalone on the tip and on main).
- L-017, L-020, L-021, L-023 and L-024 are recorded in LESSONS.md in the full format.

## 0.3.0

Guardrails from the linked-workspace batch of 2026-12-09.

- L-014: `pipeline-checks coverage [--change <name>]` requires a titled test (or a manual-only declaration) for every acceptance id of an approved change. Wired into the reusable CI (scoped to the change on pull requests, unscoped on main) and into implement-change. `acceptance` and `all` stay branch-safe.
- L-015: `pipeline-checks report` requires a `check:all` line with its result under Checks run. The pull request template and the skill say that a subset reported green is not acceptance.
- L-016: `pipeline-checks decisions` fails on duplicate entry numbers in the shared decision log; it is part of `all`.

## 0.2.0

Lessons and pipeline rules from the linked-workspace adoption of the factory, now on `main`.

- L-010: a pipeline run that leaves a process behind fails; `logged` kills survivors. The e2e skill ships a server harness (detached spawn, process-group kill).
- L-011: end-to-end runs get a fresh state directory (skill and prompt rule; not an automated check, the state variable differs per server).
- L-012: `pipeline-checks clean-tree` fails when a test run changes tracked files (for example screenshots written into `docs/`).
- L-013: a merge-ready OpenSpec change is archived in the same pull request (`Status: done`, `openspec archive`, `plan:next`). `pipeline-checks archive` (`check:archive`, part of `check:all`) fails when a done change is still under `openspec/changes/`.
- Agent reports and pull request templates require a Friction log (one row per detour, or "none"). Raw agent logs are not stored or published. `pipeline-checks report` checks the section.
- `pipeline-checks fill-lockfile` (`lockfile:fill-urls`) fills empty tarball URLs after `bun add`. Bun 1.4.4 writes "" for the default registry and clears existing URLs on the next add. The add-dependency skill runs this command.
- Every pull request that implements a GitHub issue names it with `Closes #N` (pull request template, implement-change, AGENTS.md).

## 0.1.0

First draft of the factory, from the linked-workspace pipeline (ADR-016 of that project) and the lessons of the lw-chg-003 batch.

- Copier template for the project skeleton: AGENTS.md, OpenSpec skeleton and templates, requirement template, coding agent prompt template, pull request template, CODEOWNERS, release draft workflow, thin CI caller, Renovate config, skills (implement-change, add-dependency, batch-retro, visual-check-against-design, e2e-browser-testing).
- `pipeline-checks`: forbidden content (configurable), lockfile, acceptance scenarios, plan, thresholds, skills, agent report, release notes, logged runs.
- Reusable CI workflow, Renovate preset.
- LESSONS.md with nine seeded lessons.
