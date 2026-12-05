# AGENTS.md (app-factory)

Rules for anyone, human or agent, who changes this repository. The repository is the pipeline that builds applications; a change here reaches every project.

## Language

All repository text is English: code, comments, documentation, commit messages, log entries. No Cyrillic, which `check:forbidden` enforces in the generated projects and `scripts/test-template.sh` proves.

## Commands

* `bun install` once.
* `bun run check`: unit tests of the checks package, tests of the factory scripts, `check:factory` (the lesson log and versions), and the template test.
* The template test needs Copier on PATH (`pipx install copier`) and network access to the public npm registry for the lint case.

## Where things live

* `template/` is what a project receives. Files ending in `.jinja` are rendered. Paths are relative to the generated project.
* `template/tools/pipeline-checks/` is the checks package with its tests. Tests are not copied into projects.
* `.github/workflows/reusable-ci.yml` is the reusable workflow; the tag in `template/.github/workflows/ci.yml.jinja` must equal the version (checked by `check:factory`).
* `LESSONS.md` is the lesson log; see ADR-001.

## Rules

1. **A lesson enters through a pull request** that adds the entry to `LESSONS.md` and the guardrail with a test or fixture that fails without it. Prefer an automated check; justify a lower level in "Why not higher".
2. **Test the rendered project.** Extend `scripts/test-template.sh` for every guardrail, so the proof runs against a generated project, not only against the source.
3. **Project files are created once.** A file the project is expected to edit goes into `_skip_if_exists` in `copier.yml`. A file that the factory owns and updates is not listed there.
4. **Version together.** `package.json`, `CHANGELOG.md` and the tag in `ci.yml.jinja` carry the same version. Bump all three and tag after the change merges.
5. **Generic content only.** Entries and examples carry no project internals: no host names, addresses other than RFC 5737 blocks, paths of private systems, credentials or personal data.
6. **Sources are linked and opened.** A claim about a tool carries the official documentation link, opened on the day it was written.
7. **Guarded files.** `.github/CODEOWNERS`, workflows, the checks package and thresholds need the maintainer's review.

## Out of scope

Features of any application, deployment of projects, and project-specific checks. Those stay in the projects.
