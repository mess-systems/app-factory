---
status: "accepted"
date: 2026-12-05
decision-makers: maintainer
consulted: public sources listed in docs/sources.md
informed: contributors
---

# ADR-003. One repository for the first iteration, split later

## Context and Problem Statement

[ADR-002](ADR-002-three-layers-copier-renovate.md) names three layers. Each can live in its own repository (checks package, reusable workflows, template, Renovate preset, skills). Copier's own guidance is one Git repository per template. Starting with five repositories means five tags, five test runs and version skew before the first project exists.

## Decision Drivers

* One tag and one test run per change while the design is still moving.
* The tests must prove the layers work together (render, check, update).
* The split must stay cheap.

## Considered Options

* All layers in one repository, as a Bun workspace with a Copier template inside
* Separate repositories from the start

## Decision Outcome

Chosen option: "one repository", because the layers are tested together by `scripts/test-template.sh` and released with one tag.

The split is the next step, in this order: publish the checks package and let the template depend on an exact version; move the Renovate preset to its own repository (`renovate-config`); move the skills to `agent-skills` if more than one template needs them. Each move is a change of paths and one new tag.

### Consequences

* Good, because a lesson, its check, its skill rule and its test arrive in one pull request.
* Bad, because the checks package is vendored into projects until it is published, so a project sees its code in its tree. `copier update` keeps it current; CODEOWNERS marks it as guarded.
