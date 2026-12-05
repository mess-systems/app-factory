---
status: "accepted"
date: 2026-12-05
decision-makers: maintainer
consulted: public sources listed in docs/sources.md
informed: contributors
---

# ADR-002. Three layers: checks package, reusable workflows, Copier skeleton, updated by Renovate

## Context and Problem Statement

A pipeline for building applications consists of parts that change at different speeds: check scripts change often, CI steps less often, the project skeleton (AGENTS.md, skills, templates) rarely but with wide effect. New projects need all of it at once. Living projects need later improvements without copying files by hand. Which delivery mechanism is simple enough to keep working and strong enough to carry updates?

## Decision Drivers

* A new project must start with the whole pipeline in one command.
* Existing projects must be able to take later changes as a pull request that shows a diff.
* Local edits of a project must survive updates.
* Open source, self-hostable tools, official documentation, few moving parts.

## Considered Options

* GitHub template repository
* Copier for the skeleton, a reusable workflow for CI, a versioned package for checks, Renovate to raise the updates
* cruft (Cookiecutter based)
* Backstage Software Templates
* git-subtree of a skills repository

## Decision Outcome

Chosen option: "Copier, a reusable workflow, a checks package and Renovate", because only Copier both creates a project and brings later template changes to it, with Git tags as versions.

* Layer 1, checks: Bun package `pipeline-checks`. In the first iteration it is vendored by the template; afterwards it is a published package that Renovate updates.
* Layer 2, CI: reusable workflow with `workflow_call`; projects keep a thin caller pinned to a tag.
* Layer 3, skeleton: Copier template (`copier copy`, `copier update`, `copier check-update`).
* Renovate: self-hosted open source, with an organisation preset; its `copier` manager reads `.copier-answers.yml` and proposes new template tags.

The comparison and the checked facts are in [docs/propagation.md](../propagation.md).

### Consequences

* Good, because a lesson promoted here reaches every project as a pull request.
* Good, because a project's own configuration (`pipeline/forbidden.json` and others) is created once and never overwritten.
* Bad, because Copier is a Python tool in a Bun ecosystem; it is needed only to create and update projects, not to build them.
* Bad, because a project that edits generated files heavily gets conflicts at update time. Conflict markers are resolved in the update pull request and `check:forbidden` blocks leftovers.
* Neutral: `.copier-answers.yml` is maintained by Copier and must not be edited by hand.

## Pros and Cons of the Options

### GitHub template repository

* Good, because it is the simplest start.
* Bad, because later changes cannot be merged: histories are unrelated.

### cruft

* Good, because it offers update and check commands.
* Bad, because it is built around Cookiecutter; a new template gains little from that.

### Backstage Software Templates

* Good, because it gives a portal for creation.
* Bad, because the documentation describes creation only, and it needs a running Backstage.

### git-subtree

* Bad, because it copies the history of the skills into every project, makes pulls manual and cannot carry the skeleton.
