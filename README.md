# app-factory

The pipeline that produces applications, kept as a repository. Every new project starts from it, every existing project can pull its updates, and every problem found on the way flows back into it as a guardrail.

Status: first release, v0.1.0. The pipeline of [linked-workspace](https://github.com/mess-systems/linked-workspace) (its ADR-016), generalised, with the lessons of one real batch of that project built in.

## The flow

```mermaid
flowchart LR
  R[Requirement] --> C[OpenSpec change]
  C --> A[Acceptance scenarios AC-n: WHEN, THEN]
  A --> P[Approval pull request: status approved]
  P --> N[docs/plan/NEXT.md from plan:next]
  N --> X[Prompt for the coding agent]
  X --> B[New branch off fresh main: work, AGENT-REPORT]
  B --> S[Scrub: check:all]
  S --> PR[Pull request from the template, one label]
  PR --> V[Acceptance: bun run preview, merge]
  V --> Rel[Release: milestone, tag, notes]
  Rel --> T[batch-retro]
  T -->|every lesson| L[(LESSONS.md in this repository)]
  L -->|strongest guardrail| G[check, skill or template rule, AGENTS.md line]
  G -->|copier update| P2[All projects]
```

The steps, their artifacts and owners are in [template/docs/pipeline/README.md](template/docs/pipeline/README.md). Every generated project carries that page.

## What is in it: three layers

The layers change at different speeds, so each has its own delivery path. For this first iteration all three live in this one repository; the split is the next step.

| Layer | What | Where it lives now | Reaches projects by |
|---|---|---|---|
| 1. Checks | `pipeline-checks`: forbidden content (configurable), lockfile, acceptance scenarios, plan, thresholds, skills, agent report, release notes, logged runs; lint rules | `template/tools/pipeline-checks/` (a Bun workspace package, with tests) | `copier update` now. A versioned package updated by Renovate once the package is published (next step) |
| 2. CI | One reusable GitHub Actions workflow (`workflow_call`); each project has a thin caller pinned to a tag | `.github/workflows/reusable-ci.yml`; caller in `template/.github/workflows/ci.yml.jinja` | the pinned tag, raised by Renovate and by `copier update` |
| 3. Skeleton | AGENTS.md, skills, OpenSpec skeleton and templates, requirement template, agent prompt template, pull request template, CODEOWNERS, release draft workflow, Renovate config | `template/` (a Copier template) | `copier copy` for a new project, `copier update` for living ones |

Why this shape, and why one repository first: [ADR-002](docs/adr/ADR-002-three-layers-copier-renovate.md) and [ADR-003](docs/adr/ADR-003-one-repository-first.md). Delivery details: [docs/propagation.md](docs/propagation.md).

## Lessons

[LESSONS.md](LESSONS.md) is the log. The rule ([ADR-001](docs/adr/ADR-001-promote-lessons-to-strongest-guardrail.md)): a lesson is promoted to the strongest guardrail possible, in this order: an automated check, a template or skill rule, a line in the AGENTS.md template. Each entry records its origin (project, batch, date), the action item (verb, scope, done criterion, priority, owner), where it was promoted, and the proof that the guardrail catches the problem. `bun run check:factory` validates the log and prints the burndown of open lessons.

## Start a new project

Needs git, [Copier](https://copier.readthedocs.io/en/stable/) 9.3 or newer (`pipx install copier` or `uv tool install copier`) and Bun.

```bash
copier copy gh:mess-systems/app-factory ./my-app     # answers the questions, writes .copier-answers.yml
cd my-app
git init && git add -A && git commit -s -m "chore: start from app-factory"
bun add -d eslint typescript@~6.0.0 typescript-eslint @types/bun
bun run check:all
```

`copier copy` takes the latest Git tag of the template. Then turn on "Require review from Code Owners" for the default branch and create the labels listed in the generated `docs/pipeline/README.md`. The `gh:` shortcut reads the public repository.

## Pull updates into a project

In a clean working tree:

```bash
copier check-update      # is there a newer tag?
copier update            # regenerates the old version, compares, applies the new one, re-applies your diff
```

Conflicts are written as inline markers (the default). `check:forbidden` fails on leftover `<<<<<<<` markers and `.rej` files, so an unresolved conflict cannot reach the default branch. Review the result, run `bun run check:all`, commit, open a pull request. Files that belong to the project (`pipeline/forbidden.json`, `package.json`, `eslint.config.mjs`, `.gitignore`, `.bun-version`, the generated plan, starter source) are created once and never overwritten.

Updates can be automated: the generated `renovate.json` extends the preset in `renovate/default.json`, and Renovate's `copier` manager raises a pull request when a newer template tag exists. Renovate is self-hosted open source; the pull request runs `copier update`. Without Renovate, the generated workflow `factory-update-check.yml` warns every Monday when an update exists.

Adopting the factory in a project that already exists (for example linked-workspace): [docs/adopting-an-existing-project.md](docs/adopting-an-existing-project.md).

## Bring a lesson back

1. Run the `batch-retro` skill in the project at the end of a batch.
2. A generic lesson becomes a pull request to this repository: an entry in `LESSONS.md`, the guardrail, and a failing test or fixture first.
3. `bun run check` here runs the unit tests, the log check and the template test (renders a project, proves each guardrail on a fixture, runs `copier update`).
4. Bump the version, tag, and every project takes it with `copier update`.

## Repository layout

```
app-factory/
  README.md  LESSONS.md  CHANGELOG.md  AGENTS.md  copier.yml  package.json
  .github/
    CODEOWNERS
    workflows/reusable-ci.yml      layer 2: the reusable workflow
    workflows/ci.yml               CI of this repository
  renovate/default.json            org preset for Renovate
  docs/
    propagation.md  adopting-an-existing-project.md  sources.md
    adr/ ADR-001 ... ADR-003
  scripts/
    check-factory.ts               validates LESSONS.md and versions, prints the burndown
    test-template.sh               renders the template and proves the guardrails
  template/                        layer 3: what a project receives
    AGENTS.md.jinja  CLAUDE.md  AGENTS.local.example.md  renovate.json.jinja  ...
    .agents/skills/                implement-change, add-dependency, batch-retro,
                                   visual-check-against-design, e2e-browser-testing
    .github/                       pull request template, CODEOWNERS, release workflow, thin CI caller
    docs/pipeline/                 flow, requirement template, OpenSpec templates, agent prompt template
    openspec/  pipeline/forbidden.json
    tools/pipeline-checks/         layer 1: the checks, with their tests
```

## Credits and sources

Practices and tools this repository builds on. Each link was opened on 2026-12-05 (Moscow time).

- Blameless postmortems and action items: Google SRE book, "Postmortem Culture: Learning from Failure" https://sre.google/sre-book/postmortem-culture/ ; Beyer, Lunney, Lueder, "Postmortem Action Items: Plan the Work and Work the Plan" https://research.google/pubs/postmortem-action-items-plan-the-work-and-work-the-plan/ . The ladder of guardrails and the burndown cadence of this repository are our own construction on top of these practices; the sources fix no cadence.
- Golden path: Spotify Engineering, "How We Use Golden Paths to Solve Fragmentation in Our Software Ecosystem" https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem/ ; CNCF Platforms White Paper https://tag-app-delivery.cncf.io/whitepapers/platforms/
- Copier (template and update): https://copier.readthedocs.io/en/stable/updating/ and https://copier.readthedocs.io/en/stable/configuring/ ; cruft (update for Cookiecutter templates) https://cruft.github.io/cruft/ ; GitHub template repositories https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template ; Backstage Software Templates https://backstage.io/docs/features/software-templates/ . Comparison: [docs/propagation.md](docs/propagation.md).
- Renovate: self-hosting https://docs.renovatebot.com/getting-started/running/ , shareable presets https://docs.renovatebot.com/config-presets/ , the Copier manager https://docs.renovatebot.com/modules/manager/copier/
- Reusable workflows: https://docs.github.com/en/actions/using-workflows/reusing-workflows
- CODEOWNERS: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
- AGENTS.md https://agents.md/ , Agent Skills https://agentskills.io/specification , OpenSpec https://github.com/Fission-AI/OpenSpec (MIT), MADR https://adr.github.io/madr/
- ESLint rule `no-use-before-define` https://eslint.org/docs/latest/rules/no-use-before-define ; RFC 5737, IPv4 address blocks reserved for documentation https://www.rfc-editor.org/rfc/rfc5737
- The pipeline itself: linked-workspace, ADR-016 "Requirements, design and feature specification workflow", https://github.com/mess-systems/linked-workspace

## Licence

The software (the checks package, the reusable workflow, the scripts and every file of `template/` that Copier copies into a project) is under [AGPL-3.0-only](LICENSE). Documentation, ADRs and the lessons log are under [CC BY 4.0](LICENSE-docs). See [NOTICE](NOTICE). Contributions need a [Developer Certificate of Origin](CONTRIBUTING.md) sign-off.
