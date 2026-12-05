---
status: "accepted"
date: 2026-12-05
decision-makers: maintainer
consulted: techstack (research note on practices)
informed: contributors
---

# ADR-001. Each lesson is promoted to the strongest guardrail possible

## Context and Problem Statement

A batch of work with a coding agent produces lessons: errors that cost time and are likely to come back. A lesson kept only as text in a log or in a long instruction file is read late or not at all, and the agent that must follow it may change the very line that restrains it. The first batch used to seed this repository (lw-chg-003) produced nine lessons within one day. Which form should a lesson take so that it keeps working after the batch is forgotten?

## Decision Drivers

* A red check works without anyone remembering the lesson.
* An instruction file that grows into a list of special cases loses its effect.
* A threshold that an agent can lower to turn a run green needs a guard outside the agent's control.
* Every lesson must lead to an action that someone can finish and verify.

## Considered Options

* Keep a log of lessons as prose only
* Put every lesson into AGENTS.md
* Promote each lesson to the strongest guardrail that fits, and record where it went

## Decision Outcome

Chosen option: "promote each lesson to the strongest guardrail that fits", because it moves the lesson from memory into the pipeline.

The ladder, strongest first:

1. **Automated check**: a lint rule, a script in `pipeline-checks`, a CI step. The lesson becomes a red build.
2. **Template or skill rule**: a rule in a `SKILL.md`, in the pull request template, in the prompt template or the OpenSpec templates. Used when a check is too early or cannot cover the agent's reasoning.
3. **AGENTS.md line**: a short permanent rule or a pointer that every agent sees without activating a skill.
4. **Log note only**: allowed as a draft and as context. It protects nothing by itself and never closes a lesson.

Rules of the log (`LESSONS.md`):

* An entry has its origin (project, batch, date), the problem, the cost, an action item (verb, scope, done criterion, priority, owner), the level of promotion, the place where it was promoted, and proof: a test or fixture that fails without the guardrail.
* An entry on level 2 or 3 says why a higher level was not possible.
* Promotion is a pull request to this repository, to the package, the skill, the template or AGENTS.md, that links the lesson.
* Open entries are reviewed regularly (burndown). The cadence is our choice: entries older than 30 days without movement are listed by `bun run check:factory`. An entry that nobody will do is closed as obsolete with a reason.
* A repeat of a class of error that a guardrail should have stopped is a defect of the pipeline and gets a new entry that strengthens the guardrail.
* Thresholds of calibrated checks are protected twice: CODEOWNERS on the files that hold them, and a check on the commit range that fails when a threshold is lowered without evidence, or in a commit that also changes other code.

### Consequences

* Good, because each lesson ends as a red build or a rule at the place where the work happens.
* Good, because the log shows what was promoted, where, and with what proof.
* Bad, because writing a check and its fixture costs more than writing a paragraph. The ladder allows level 2 and 3 with a stated reason.
* Bad, because a strict check can block legitimate work. Checks carry an explicit exception path (a reason in the pull request, a project entry in `pipeline/forbidden.json`) that is visible in review.

## More Information

Background and sources: [docs/sources.md](../sources.md). The ladder and the cadence are our construction on top of the Google practice of action items and burndown, as noted by techstack.
