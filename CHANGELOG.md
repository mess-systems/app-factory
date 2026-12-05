# Changelog

The version is the Git tag (`vX.Y.Z`) that projects pin and that `copier update` follows (Copier reads Git tags and compares them as PEP 440 versions). Update the version in `template/tools/pipeline-checks/package.json`, the tag in `template/.github/workflows/ci.yml.jinja` and this file together; `bun run check:factory` checks that they agree.

## 0.1.0 (draft, not tagged)

First draft of the factory, from the linked-workspace pipeline (ADR-016 of that project) and the lessons of the lw-chg-003 batch.

- Copier template for the project skeleton: AGENTS.md, OpenSpec skeleton and templates, requirement template, coding agent prompt template, pull request template, CODEOWNERS, release draft workflow, thin CI caller, Renovate config, skills (implement-change, add-dependency, batch-retro, visual-check-against-design, e2e-browser-testing).
- `pipeline-checks`: forbidden content (configurable), lockfile, acceptance scenarios, plan, thresholds, skills, agent report, release notes, logged runs.
- Reusable CI workflow, Renovate preset.
- LESSONS.md with nine seeded lessons.
