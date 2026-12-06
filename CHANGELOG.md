# Changelog

The version is the Git tag (`vX.Y.Z`) that projects pin and that `copier update` follows (Copier reads Git tags and compares them as PEP 440 versions). Update the version in `template/tools/pipeline-checks/package.json`, the tag in `template/.github/workflows/ci.yml.jinja` and this file together; `bun run check:factory` checks that they agree.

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
