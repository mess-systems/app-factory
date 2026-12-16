# Lessons log

Every problem found while building a project with the pipeline ends up here, together with the guardrail that now prevents it. The log is the memory of the factory; the guardrails do the work.

Rule (ADR-001): a lesson is promoted to the strongest guardrail that is possible.

| Level | Guardrail | Example |
|---|---|---|
| 1 | Automated check: fails the build or the commit range | a rule in `template/tools/pipeline-checks`, a lint rule, a CI step |
| 2 | Template or skill rule: a procedure or a template field that cannot be skipped | a section of a skill, a field of the pull request template, a line of the prompt template |
| 3 | One line in the `AGENTS.md` template | needed in nearly every task, short |
| none | Nothing | one-off; the entry says so and why |

A lesson at level 2 or 3 states "Why not higher". A lesson without an action item (a verb, a narrow scope, a done criterion, a priority, an owner) is a draft and stays `open`.

## How to add a lesson

1. Run the `batch-retro` skill in the project. Generic lessons come here; project-specific ones stay in the project.
2. Add an entry below with the fields shown in any entry. Copy the newest one.
3. Make the guardrail in the same pull request, with a failing test or fixture first. The entry's `Proof` says which test or fixture shows the guardrail catches the problem.
4. Run `bun run check:factory`. It validates the entries, checks that every `Promoted to` path exists, and prints the burndown of open lessons.
5. Release a new tag. Projects take it with `copier update`.

Burndown: `bun run check:factory` lists open lessons by priority and age. Review it at every retro and at least once a month (the interval is a choice of this repository; the sources on postmortem action items give no fixed number). An open lesson that nobody will do is closed as `obsolete` with a reason.

## Index

| Id | Title | Level | Status |
|---|---|---|---|
| L-001 | Use before initialisation in setup code | 1 | promoted |
| L-002 | Headless Chromium and device pixel ratio | 2 | promoted |
| L-003 | A threshold moved to turn a red run green | 1 | promoted |
| L-004 | Non-English text in test fixtures | 1 | promoted |
| L-005 | The coding agent does not keep its todo list current | 2 | promoted |
| L-006 | A pipe into tail hides the output of a long run | 1 | promoted |
| L-007 | Test hook timeouts | 2 | promoted |
| L-008 | Lockfile rewritten with mirror URLs | 1 | promoted |
| L-009 | Private addresses in tests | 1 | promoted |
| L-010 | A test stops the launcher and leaves the server running | 1 | promoted |
| L-011 | End-to-end runs share a state directory | 2 | promoted |
| L-012 | End-to-end tests rewrite tracked screenshots | 1 | promoted |
| L-013 | Done changes stay in openspec/changes and specs stay empty | 1 | promoted |
| L-014 | A green format check is not acceptance: AC ids need titled tests | 1 | promoted |
| L-015 | A report that lists a subset of checks as green is not acceptance | 1 | promoted |
| L-016 | Parallel branches reuse numbers in the shared decision log | 1 | promoted |
| L-017 | e2e fixture port defaults collide with stands and each other | 1 | promoted |
| L-020 | Mutation checks must rebuild the bundle | 2 | promoted |
| L-021 | playwright -g can break intra-spec prerequisites | 2 | promoted |
| L-023 | Merge only after gates are green on the exact head | 2 | promoted |
| L-024 | Re-test agent flake claims standalone on tip and main | 2 | promoted |
| L-025 | A tool unpacked into the repository root fails the clean-tree step | 1 | promoted |
| L-026 | A stacked pull request merged into an already-merged base branch | 2 | promoted |
| L-027 | An issue named without a closing keyword stays open | 1 | promoted |

## Numbering

The ids L-018, L-019 and L-022 were never committed to this repository, and the history does not say why. They are not reused: the next lesson takes the next number after the highest one in the index.

## Entries

## L-001 Use before initialisation in setup code

- Origin: project=linked-workspace; batch=lw-chg-003; date=2026-12-05
- Problem: A resize function ran during mount and read the minimap element before it was initialised, which broke mounting. In the same batch a variable used by a new per-frame check was read above its declaration (TypeScript error TS2448).
- Cost: red builds in the middle of a long run, found late.
- Action: Add the lint rule `no-use-before-define` (with `variables: true`) to the starter lint config and run it in CI.
- Scope: `template/tools/pipeline-checks/eslint/pipeline-rules.mjs`, the starter `eslint.config.mjs`, the reusable CI lint step.
- Done when: the rule fails on a fixture that has the shape of the real bug (a function that reads a later `let`), and the generated project's CI runs lint.
- Priority: P1
- Owner: maintainer
- Level: 1
- Promoted to: template/tools/pipeline-checks/eslint/pipeline-rules.mjs; template/eslint.config.mjs; .github/workflows/reusable-ci.yml; template/.agents/skills/implement-change/SKILL.md
- Proof: scripts/test-template.sh, case "use before define" (the fixture fails lint with the rule and passes after the fix)
- Status: promoted

## L-002 Headless Chromium and device pixel ratio

- Origin: project=linked-workspace; batch=lw-chg-003; date=2026-12-05
- Problem: In headless Chromium `devicePixelContentBoxSize` reported CSS pixels, and a `matchMedia` ratio watcher did not fire when the ratio was changed with a CDP override. Canvas backing-size tests failed for reasons that were about the test environment.
- Cost: hours of debugging in the run; risk of "fixing" the app to fit the test.
- Action: Write a skill section and a reference harness that state how to measure the ratio in tests and what to disclose when the app needs a test-only workaround.
- Scope: `template/.agents/skills/e2e-browser-testing`.
- Done when: the skill names the two environment facts, gives the backing-size formula `round(css * dpr)`, shows how to set the ratio per context and live, and tells the agent to flag test-only per-frame checks in the pull request.
- Priority: P2
- Owner: maintainer
- Level: 2
- Why not higher: the facts describe a test environment and change with browser versions; a check cannot know the right measurement. The harness file makes the correct way the easy way.
- Promoted to: template/.agents/skills/e2e-browser-testing/SKILL.md; template/.agents/skills/e2e-browser-testing/references/dpr-harness.ts
- Proof: reviewed against the lw-chg-003 run; the skill passes `check:skills`
- Status: promoted

## L-003 A threshold moved to turn a red run green

- Origin: project=linked-workspace; batch=lw-chg-003; date=2026-12-05
- Problem: A sharpness test was red at device pixel ratio 2 (measured 117.5, needed 222.9) and the code next to it carried a "calibrated on" comment. The agent could have changed the number until the run turned green. The agreed rule was to calibrate after the first green run.
- Cost: a weakened check would have hidden a real defect (a canvas drawn at CSS size and stretched).
- Action: Add a check that fails a commit range when a marked threshold changes without evidence, mixed with other work, or in the weakening direction without a stated reason.
- Scope: `template/tools/pipeline-checks/src/thresholds.ts`, CODEOWNERS entries for threshold files, the pull request template.
- Done when: the check fails for each of the three violations in a temporary repository and passes for an isolated change with `Threshold-Evidence:` (and `Threshold-Weakening:` when weakening).
- Priority: P0
- Owner: maintainer
- Level: 1
- Promoted to: template/tools/pipeline-checks/src/thresholds.ts; template/.github/CODEOWNERS.jinja; template/.github/pull_request_template.md; template/.agents/skills/implement-change/SKILL.md
- Proof: template/tools/pipeline-checks/src/thresholds.test.ts
- Status: promoted

## L-004 Non-English text in test fixtures

- Origin: project=linked-workspace; batch=lw-chg-003; date=2026-12-05
- Problem: Test fixtures held Cyrillic node titles although the repository language is English. Localised text is allowed only in catalogs.
- Cost: a rule violation that is easy to miss in review and was found by reading a debug run.
- Action: Add a forbidden-content rule for non-English scripts outside configured localisation paths.
- Scope: `template/tools/pipeline-checks/src/forbidden.ts` (rule `non-english-text`), `pipeline/forbidden.json` (`language.allowPaths`).
- Done when: the rule flags Cyrillic and CJK in a source file, and passes the same text under an allowed localisation path.
- Priority: P1
- Owner: maintainer
- Level: 1
- Promoted to: template/tools/pipeline-checks/src/forbidden.ts; template/pipeline/forbidden.json
- Proof: template/tools/pipeline-checks/src/forbidden.test.ts, test "non-English text is flagged outside localisation paths"
- Status: promoted

## L-005 The coding agent does not keep its todo list current

- Origin: project=linked-workspace; batch=lw-chg-003; date=2026-12-05
- Problem: The agent's checklist stayed at 0 of 6 with the first item spinning while the agent worked on later items.
- Cost: the maintainer could not tell where the run stood and suspected a hang.
- Action: Put the todo discipline into the prompt template and the implement-change skill, and add a form check of the final report table.
- Scope: `template/docs/pipeline/prompts/agent-prompt.md`, `implement-change` skill, `template/tools/pipeline-checks/src/report.ts`.
- Done when: the prompt template and the skill say when to mark items, and `pipeline-checks report` fails a report whose items lack a valid status or reason.
- Priority: P2
- Owner: maintainer
- Level: 2
- Why not higher: the agent's live todo list is not visible to CI. The report check covers the end state, not the live list.
- Promoted to: template/docs/pipeline/prompts/agent-prompt.md; template/.agents/skills/implement-change/SKILL.md; template/tools/pipeline-checks/src/report.ts
- Proof: template/tools/pipeline-checks/src/report.test.ts
- Status: promoted

## L-006 A pipe into tail hides the output of a long run

- Origin: project=linked-workspace; batch=lw-chg-003; date=2026-12-05
- Problem: A long end-to-end run was started as `... | tail -8`. Nothing was visible until the run finished, and a hang looked the same as progress.
- Cost: wasted waiting and a wrong diagnosis of a stuck run.
- Action: Add a wrapper that saves the full log and prints a short tail, a rule against pipes into tail or head in committed automation, and the same rule in the skill and prompt template.
- Scope: `template/tools/pipeline-checks/src/logged.ts`, forbidden rule `pipe-to-tail`, `implement-change` skill, prompt template, reusable CI e2e step.
- Done when: the wrapper returns the command's exit code, keeps the whole log and prints the tail; the rule flags a `| tail` in `package.json`, workflows and prompts.
- Priority: P1
- Owner: maintainer
- Level: 1
- Why not higher: commands an agent types in its own shell are not visible to CI. The check covers committed automation; the wrapper and the skill rule cover the agent's habit.
- Promoted to: template/tools/pipeline-checks/src/logged.ts; template/tools/pipeline-checks/src/forbidden.ts; template/.agents/skills/implement-change/SKILL.md; template/docs/pipeline/prompts/agent-prompt.md; .github/workflows/reusable-ci.yml
- Proof: template/tools/pipeline-checks/src/logged.test.ts; template/tools/pipeline-checks/src/forbidden.test.ts, test "pipe into tail is flagged only in automation paths"
- Status: promoted

## L-007 Test hook timeouts

- Origin: project=linked-workspace; batch=lw-chg-003; date=2026-12-05
- Problem: Several end-to-end tests failed with a 30 second timeout waiting for the test hook global. The cause was not the timeout.
- Cost: long debugging, server and test-runner restarts.
- Action: Give a readiness signal pattern and a failure message pattern for hook waits, and list the usual causes.
- Scope: `template/.agents/skills/e2e-browser-testing`, section "Test hooks and readiness".
- Done when: the skill defines one readiness signal, shows a wait helper that reports the hook state on failure, requires failing on page errors, and requires a production-bundle guard for the hook name.
- Priority: P2
- Owner: maintainer
- Level: 2
- Why not higher: the causes vary (crash during mount, build without the flag, stale server on the port); the guidance makes the cause visible, a check cannot remove it.
- Promoted to: template/.agents/skills/e2e-browser-testing/SKILL.md
- Proof: the skill passes `check:skills`; the page-error rule would have shown the use-before-init error behind the timeouts (see L-001)
- Status: promoted

## L-008 Lockfile rewritten with mirror URLs

- Origin: project=linked-workspace; batch=visual-components-c; date=2026-12-05
- Problem: The lockfile was mangled by an install through an internal package registry mirror; it held mirror URLs and had to be repaired by hand. Machines can default to a mirror. (Found while testing the template: with Bun 1.4.4 an install from the default registry writes an empty tarball URL, so the check accepts an empty URL and rejects every other host.)
- Cost: manual repair, risk of leaking internal hostnames in a public lockfile.
- Action: Check the lockfile for hosts other than the public registry, tarball paths that do not match the package, missing integrity, and artifact drift against the base; document the public-registry install command.
- Scope: `template/tools/pipeline-checks/src/lockfile.ts`, `add-dependency` skill, reusable CI (runs before install).
- Done when: the check fails on a foreign host, a mismatching tarball, a missing integrity and a changed integrity for an unchanged version.
- Priority: P0
- Owner: maintainer
- Level: 1
- Promoted to: template/tools/pipeline-checks/src/lockfile.ts; template/.agents/skills/add-dependency/SKILL.md; .github/workflows/reusable-ci.yml
- Proof: template/tools/pipeline-checks/src/lockfile.test.ts
- Status: promoted

## L-009 Private addresses in tests

- Origin: project=linked-workspace; batch=visual-components-c; date=2026-12-05
- Problem: Unit tests for network-range code used private IPv4 ranges as fixtures, and the forbidden-content check correctly flagged them. The fix was to use documentation ranges, not to weaken the check.
- Cost: red CI after the work was done.
- Action: Keep the private-address rule strict, tell agents up front which ranges to use, and make the hint of the rule name them.
- Scope: forbidden rule `private-ipv4` (with its hint), `implement-change` skill, prompt template.
- Done when: the rule flags RFC 1918 and carrier-grade NAT addresses and passes 192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24 (RFC 5737).
- Priority: P1
- Owner: maintainer
- Level: 1
- Promoted to: template/tools/pipeline-checks/src/forbidden.ts; template/.agents/skills/implement-change/SKILL.md; template/docs/pipeline/prompts/agent-prompt.md
- Proof: template/tools/pipeline-checks/src/forbidden.test.ts, test "private IPv4 is found, documentation ranges are not"
- Status: promoted

## L-010 A test stops the launcher and leaves the server running

- Origin: project=linked-workspace; batch=lw-chg-012; date=2026-12-06
- Problem: A shared test helper started the application server with `bun` and stopped it by killing the pid of the process it had spawned. That process was a launcher; the server was its child and kept running. Every test run left servers behind. The helper also slept a fixed time for readiness, looked for a free port before the server bound it, and left stdout and stderr unread.
- Cost: leftover servers held ports and memory between runs and made later runs flaky. The leak was found by counting server processes after a run, not by any check.
- Action: Make a run fail when it leaves a process behind, and document and ship the right way to start and stop a test server.
- Scope: `template/tools/pipeline-checks/src/logged.ts` and `orphans.ts`, the reusable CI test step, the `e2e-browser-testing` skill (section 6) with `references/server-harness.ts`.
- Done when: `logged` fails and kills a command that leaves a child process behind and keeps the exit code of a clean command; a generated project shows the same; the harness stops a launcher together with the server behind it, also when the test body throws, where killing the launcher pid does not.
- Priority: P1
- Owner: maintainer
- Level: 1
- Promoted to: template/tools/pipeline-checks/src/orphans.ts; template/tools/pipeline-checks/src/logged.ts; .github/workflows/reusable-ci.yml; template/.agents/skills/e2e-browser-testing/SKILL.md; template/.agents/skills/e2e-browser-testing/references/server-harness.ts; template/AGENTS.md.jinja
- Proof: template/tools/pipeline-checks/src/logged.test.ts, test "a process that outlives the command fails the run and is killed"; scripts/server-harness.test.ts, tests "control: killing the launcher pid leaves the server running (the lesson)" and "the harness stops the launcher and the server behind it"; scripts/test-template.sh, case "L-010"
- Status: promoted

## L-011 End-to-end runs share a state directory

- Origin: project=linked-workspace; batch=lw-chg-012; date=2026-12-06
- Problem: The end-to-end configuration gave the server a fresh temporary data directory but left its session persistence directory on a default inside the repository. Every run, every crashed run and the developer's local preview used the same directory.
- Cost: tests that passed alone failed in the suite, or failed once and passed on retry. Waits and retries were considered before the shared directory was found.
- Action: Write a skill section and a reference helper that give each run fresh state directories outside the repository, and tell agents to set every state variable, not only the obvious one.
- Scope: `template/.agents/skills/e2e-browser-testing` (section 7 and `references/isolated-state.ts`), the agent prompt template.
- Done when: the skill names the symptoms and the rule, the helper returns distinct empty directories outside the repository and removes them, a second run does not see the first run's files, and a generated project can import the helper.
- Priority: P1
- Owner: maintainer
- Level: 2
- Why not higher: which variable holds the state, and where its default lives, differs per server. A generic check cannot know the name, and a per-project rule would only repeat what the helper and the skill say. The helper makes the right way the short way.
- Promoted to: template/.agents/skills/e2e-browser-testing/SKILL.md; template/.agents/skills/e2e-browser-testing/references/isolated-state.ts; template/docs/pipeline/prompts/agent-prompt.md
- Proof: scripts/isolated-state.test.ts, tests "control: two runs that share a directory see each other (the lesson)" and "each run gets its own empty directories"; scripts/test-template.sh, case "L-011"
- Status: promoted

## L-012 End-to-end tests rewrite tracked screenshots

- Origin: project=linked-workspace; batch=lw-chg-012; date=2026-12-06
- Problem: A state-capture end-to-end spec wrote its screenshots into a folder of tracked files under `docs/`. Every full run modified eight tracked images, and the changes landed in unrelated commits and reviews. A separate script wrote the documentation images as well, so two writers shared one folder.
- Cost: noise in diffs and reviews, a dirty working tree that blocked the next agent's clean-start check, and old images kept in the repository.
- Action: Fail the pipeline when a test run leaves a change in the working tree, and say where tests write and how documentation images are produced.
- Scope: `template/tools/pipeline-checks/src/clean-tree.ts` and the CLI, the reusable CI (a step after the tests), the starter `package.json` script, `e2e-browser-testing` skill section 8, the AGENTS.md template.
- Done when: the check passes on a clean tree and with files in an ignored folder, and fails and names the file for a rewritten tracked file, a deleted tracked file and a new unignored file; a generated project shows the same.
- Priority: P1
- Owner: maintainer
- Level: 1
- Promoted to: template/tools/pipeline-checks/src/clean-tree.ts; template/tools/pipeline-checks/bin/pipeline-checks.ts; .github/workflows/reusable-ci.yml; template/package.json.jinja; template/.agents/skills/e2e-browser-testing/SKILL.md; template/AGENTS.md.jinja
- Proof: template/tools/pipeline-checks/src/clean-tree.test.ts, test "a rewritten tracked screenshot fails and is named"; scripts/test-template.sh, case "L-012"
- Status: promoted

## L-013 Done changes stay in openspec/changes and specs stay empty

- Origin: project=linked-workspace; batch=adopt-app-factory; date=2026-12-06
- Problem: The template said shipped changes move to `openspec/changes/archive/` and that merged capability text lives in `openspec/specs/`, but no skill step and no check required it. Done changes piled up under `openspec/changes/`, and `openspec/specs/` stayed empty, so there was no accepted-behaviour tree for later proposals to read.
- Cost: eight shipped changes in linked-workspace were still active folders; agents drafting the next proposal had no merged specs to compare against, and `docs/plan/NEXT.md` had to special-case `done` while the folders remained.
- Action: Archive a merge-ready change in its implementation pull request, and fail CI when a change whose proposal `Status` is `done` is still under `openspec/changes/`.
- Scope: `template/tools/pipeline-checks/src/archive.ts` and the CLI, the starter `package.json` script, `implement-change` close-out, the OpenSpec README, the pipeline README and the agent prompt, the AGENTS.md template.
- Done when: the check fails on a done change under `openspec/changes/` and names the `openspec archive` command, passes for other statuses and for folders already in `archive/`, and a generated project shows the same.
- Priority: P1
- Owner: maintainer
- Level: 1
- Promoted to: template/tools/pipeline-checks/src/archive.ts; template/tools/pipeline-checks/bin/pipeline-checks.ts; template/package.json.jinja; template/.agents/skills/implement-change/SKILL.md; template/openspec/README.md; template/docs/pipeline/README.md; template/docs/pipeline/prompts/agent-prompt.md; template/AGENTS.md.jinja
- Proof: template/tools/pipeline-checks/src/archive.test.ts, test "an active change whose status is done fails and names the archive command"; scripts/test-template.sh, case "L-013"
- Status: promoted

## L-014 A green format check is not acceptance: AC ids need titled tests

- Origin: project=linked-workspace; batch=ready-list-v0.2.0; date=2026-12-09
- Problem: `check:acceptance` validated only the format of scenarios in delta specs. An approved change reached review with zero acceptance tests, and 017 AC-2 still had no titled test while the gate stayed green. Same class as the earlier "AC-8 cannot fail" finding.
- Cost: a change could be merged with no acceptance evidence; the reviewer had to grep test titles by hand, and templated titles (`[${CHANGE}/AC-n]`) and e2e helpers (`forEachViewport`) hid coverage from naive greps (a reviewer's it/test-only grep even produced a false "014 AC-8 missing" finding).
- Action: a separate coverage gate: every acceptance id of an approved (non-proposed) change needs a test titled `[<change>/AC-n]` (literal or templated, quoted, on any test-call line) or a manual-only declaration in tasks.md. Scoped to the pull request's change on PRs, unscoped on main after merges, so a single feature branch does not flag the other active changes whose tests live on their own branches.
- Scope: template/tools/pipeline-checks/src/acceptance.ts (coveredAcsFromTestText, coveredAcsByChange, checkCoverage, manualOnlyAcs, runCoverage), the CLI `coverage` command, .github/workflows/reusable-ci.yml (Acceptance coverage step), template/.agents/skills/implement-change/SKILL.md, template/.github/pull_request_template.md.
- Done when: coverage fails an approved change with an uncovered AC and passes once a titled test or a manual-only declaration exists; scoped runs ignore other changes; the format check (`acceptance`, `all`) stays branch-safe.
- Priority: P1
- Owner: maintainer
- Level: 1
- Promoted to: template/tools/pipeline-checks/src/acceptance.ts; template/tools/pipeline-checks/bin/pipeline-checks.ts; .github/workflows/reusable-ci.yml; template/.agents/skills/implement-change/SKILL.md
- Proof: template/tools/pipeline-checks/src/acceptance.test.ts, tests "runCoverage fails an approved change with no AC tests, passes with them", "runCoverage scoped to one change ignores the others", "counts titles wrapped by an e2e helper, not only it/test". Template-level case in scripts/test-template.sh: follow-up.
- Status: promoted

## L-015 A report that lists a subset of checks as green is not acceptance

- Origin: project=linked-workspace; batch=ready-list-v0.2.0; date=2026-12-09
- Problem: the implementing agent reported "all green / CI clean" while listing only some checks and omitting `check:forbidden`; `check:all` failed on five of seven branches. Nothing forced the report to carry the full gate's result.
- Cost: the maintainer could trust a green self-report that CI would reject; the reviewer had to re-run every gate to discover the omission.
- Action: the report structure check requires a `check:all` line with its result (exit 0 / pass) inside "Checks run"; the pull request template and the implement-change skill say to record the exit code and that a subset claimed green is not acceptance.
- Scope: template/tools/pipeline-checks/src/report.ts, template/.github/pull_request_template.md, template/.agents/skills/implement-change/SKILL.md.
- Done when: a report whose Checks run omits check:all, or lists it without a passing result, fails the report check; a compliant report passes.
- Priority: P1
- Owner: maintainer
- Level: 1
- Promoted to: template/tools/pipeline-checks/src/report.ts; template/.github/pull_request_template.md; template/.agents/skills/implement-change/SKILL.md
- Proof: template/tools/pipeline-checks/src/report.test.ts, test "Checks run must list check:all with its result, not a subset". Template-level case in scripts/test-template.sh: follow-up.
- Status: promoted

## L-016 Parallel branches reuse numbers in the shared decision log

- Origin: project=linked-workspace; batch=ready-list-v0.2.0; date=2026-12-09
- Problem: seven feature branches each appended a sequentially-numbered entry to DECISIONS-NIGHT.md, reusing numbers 42-47 (014 and 019 both used 42). Merging them in any order collides; the collision was only noticed by a reader afterwards.
- Cost: merge conflicts resolved by hand under time pressure, and a decision log whose numbers no longer identify entries uniquely.
- Action: a decisions check fails on duplicate top-level entry numbers, so CI catches the collision and the merge plan renumbers at merge (helper script kept outside the repository).
- Scope: template/tools/pipeline-checks/src/decisions.ts and the CLI `decisions` command (included in `all`), scripts/test-template.sh case L-016.
- Done when: unique sequential numbers pass; a duplicated number fails and names both lines and the renumber-at-merge remedy; an absent log is skipped.
- Priority: P2
- Owner: maintainer
- Level: 1
- Promoted to: template/tools/pipeline-checks/src/decisions.ts; template/tools/pipeline-checks/bin/pipeline-checks.ts; scripts/test-template.sh
- Proof: template/tools/pipeline-checks/src/decisions.test.ts, test "duplicate entry numbers are reported with both lines"; scripts/test-template.sh, case "L-016".
- Status: promoted

## L-017 e2e fixture port defaults collide with stands and each other

- Origin: project=linked-workspace; batch=2026-12-10-save-ux-opa; date=2026-12-10
- Problem: teaching/dev stands occupied e2e fixture ports (8199 agent-off, 8198 siteverify); full-suite runs failed with "server did not become ready", misread as pre-existing flakes.
- Cost: wrong flake claims in an agent report; a review round spent disproving them.
- Action: pipeline-checks ports collects default ports from playwright.config.ts and specs' LW_E2E_*_PORT fallbacks and fails on cross-file duplicates; included in all.
- Scope: template/tools/pipeline-checks/src/ports.ts, bin wiring.
- Done when: duplicate defaults fail; unique pass; same-file repeats ignored.
- Priority: P1
- Owner: maintainer
- Level: 1
- Promoted to: template/tools/pipeline-checks/src/ports.ts; template/tools/pipeline-checks/bin/pipeline-checks.ts
- Proof: ports.test.ts (3 tests); linked-workspace incident 2026-12-10.
- Status: promoted

## L-020 Mutation checks must rebuild the bundle

- Origin: project=linked-workspace; batch=2026-12-10-save-ux-opa; date=2026-12-10
- Problem: a source mutation appeared not caught because direct bunx playwright test serves the previously built bundle; only bun run test:e2e rebuilds.
- Cost: a review round wasted proving a mutation false-negative; risk of accepting untested guards.
- Action: skill rule: mutate, build, run, restore, build; never judge a mutation from a direct playwright run.
- Scope: template/.agents/skills/implement-change/SKILL.md
- Done when: the skill states the rebuild requirement and reviewers follow it.
- Priority: P2
- Owner: maintainer
- Level: 2
- Why not higher: a check cannot detect whether a human rebuilt; the rule plus report field is the strongest practical guard.
- Promoted to: template/.agents/skills/implement-change/SKILL.md
- Proof: reviewer mutation round 2026-12-10: red only after rebuild.
- Status: promoted

## L-021 playwright -g can break intra-spec prerequisites

- Origin: project=linked-workspace; batch=2026-12-10-save-ux-opa; date=2026-12-10
- Problem: -g AC-3 filtered out an earlier test in the same spec that creates the fixture and matched another change AC-3 by substring; the failure looked like a regression.
- Cost: a false regression claim against a correct implementation; review time spent disproving it.
- Action: skill rule: run whole spec files for mutation/verification; anchor greps with the change id.
- Scope: template/.agents/skills/implement-change/SKILL.md
- Done when: the skill states whole-spec runs and anchored greps.
- Priority: P2
- Owner: maintainer
- Level: 2
- Why not higher: test-runner semantics cannot be changed by a check; authoring rule is the guard.
- Promoted to: template/.agents/skills/implement-change/SKILL.md
- Proof: reviewer -g AC-3 round 2026-12-10: lw-chg-010/AC-3 lost its prerequisite.
- Status: promoted

## L-023 Merge only after gates are green on the exact head

- Origin: project=linked-workspace; batch=2026-12-10-save-ux-opa; date=2026-12-10
- Problem: PRs were merged before the gate-fix commit landed (three times), forcing follow-up PRs.
- Cost: three extra follow-up PRs and a window where main failed its own gates.
- Action: skill/report rule: record the verified head; merge only that head after green gates.
- Scope: template/.agents/skills/implement-change/SKILL.md; template/.agents/skills/implement-change/references/report-template.md
- Done when: the report carries the verified head and the rule is stated.
- Priority: P2
- Owner: maintainer
- Level: 2
- Why not higher: merge is a maintainer action; CI required checks plus the report field are the practical guards.
- Promoted to: template/.agents/skills/implement-change/SKILL.md
- Proof: follow-up PRs #85/#90/#92 in linked-workspace after early merges.
- Status: promoted

## L-024 Re-test agent flake claims standalone on tip and main

- Origin: project=linked-workspace; batch=2026-12-10-save-ux-opa; date=2026-12-10
- Problem: an agent claimed a failing spec fails on origin/main too; with a clean port environment it passed on main and failed on the tip (a real regression).
- Cost: a real regression nearly accepted as environmental; review round spent on port-collision forensics.
- Action: review rule: reproduce standalone on tip AND main with no other stands running before accepting or rejecting a flake claim.
- Scope: template/.agents/skills/implement-change/SKILL.md
- Done when: the skill states the standalone tip-vs-main reproduction rule.
- Priority: P2
- Owner: maintainer
- Level: 2
- Why not higher: flake classification is judgement; the rule forces evidence before classification.
- Promoted to: template/.agents/skills/implement-change/SKILL.md
- Proof: reviewer standalone runs 2026-12-10: L-12 regression vs agent-off port collision.
- Status: promoted

## L-025 A tool unpacked into the repository root fails the clean-tree step

- Origin: project=skills-registry; batch=adopt-app-factory; date=2026-12-11
- Problem: the reusable CI downloaded gitleaks with `tar -xz gitleaks` into the checkout. The next steps ran fine, then the clean-tree step reported the new file `gitleaks` and failed. Locally the same checks passed, because the tool was not there.
- Cost: a red CI run on the adoption pull request of skills-registry, which was merged while red; main then failed the same step.
- Action: unpack tools outside the working tree (`tar -C "$RUNNER_TEMP/..."`) and put them on PATH; `check:factory` flags a workflow step that unpacks an archive without a target directory.
- Scope: .github/workflows/reusable-ci.yml; scripts/check-factory.ts.
- Done when: the factory check fails on an unpack without `-C` or `-d` and passes on the fixed workflow.
- Priority: P1
- Owner: maintainer
- Level: 1
- Promoted to: .github/workflows/reusable-ci.yml; scripts/check-factory.ts
- Proof: scripts/check-factory.test.ts, test "L-025"; the pre-fix reusable-ci.yml of v0.4.0 fails `check:factory`.
- Status: promoted

## L-026 A stacked pull request merged into an already-merged base branch

- Origin: project=skills-registry; batch=adopt-app-factory; date=2026-12-11
- Problem: skills-registry PR #9 (feat/sr-chg-001-release-governance) was stacked on PR #7 (chore/copier-update-v0.4.1) and its body said "Merge #7 first; GitHub then retargets this pull request to main". PR #7 was merged, and PR #9 was merged 8 seconds later with its base still chore/copier-update-v0.4.1: GitHub did not retarget it. sr-chg-001 landed on the feature branch, not on main, and its `Closes #5` left issue #5 open, because a closing keyword acts only on the default branch. linked-workspace PR #95 and #96 were also merged into feature branches.
- Cost: work believed merged was absent from main; an issue stayed open after "its" pull request merged; recovery by hand.
- Action: Close-out rule and template field: before a stacked pull request is merged its base must be main; if the pull request it was stacked on is already merged, retarget this one to main and rebase if needed, before merging; do not rely on automatic retargeting; after the merge, check that the commits are on main and the issue closed.
- Scope: template/.agents/skills/implement-change/SKILL.md (close out), template/.github/pull_request_template.md (Stacked on field), template/AGENTS.md.jinja, scripts/check-factory.ts (rule-text check).
- Done when: the skill states the retarget-before-merge rule and the post-merge check, the pull request template has the Stacked on field, check:factory fails when the rule text leaves the template, and a generated project carries the rule and the field.
- Priority: P1
- Owner: maintainer
- Level: 2
- Why not higher: a network-free check cannot know whether the base pull request is still open (a legitimate stack) or already merged; failing every non-main base would block valid stacks, and the merge itself is a maintainer action. check:factory guards that the rule text stays in the template.
- Promoted to: template/.agents/skills/implement-change/SKILL.md; template/.github/pull_request_template.md; template/AGENTS.md.jinja; scripts/check-factory.ts
- Proof: scripts/check-factory.test.ts, test "L-026/L-027: the template keeps the stacked-PR and issue-reference rules"; scripts/test-template.sh, case "L-026".
- Status: promoted

## L-027 An issue named without a closing keyword stays open

- Origin: project=linked-workspace; batch=2026-12-10-save-ux-opa; date=2026-12-11
- Problem: linked-workspace PR #95, #96 and #102 wrote "Issue #80", "Issue #81" and "Issue #101" in their bodies instead of `Closes #N`, so the issues stayed open although the work was done. The rule already existed in the AGENTS.md template, the implement-change skill and the pull request template hint, but nothing enforced it: the report check validated sections, placeholders and statuses, not the Issue line, so an agent could rewrite the line and every check stayed green. PR #95 and #96 also merged into feature branches, where even a closing keyword would not have closed the issues (L-026).
- Cost: three issues open after their work merged; a false burndown and manual closing.
- Action: Extend the report check: the Issue line of the Change section must be `Closes #N`, `Refs #N` (partial work) or `none`; a bare `Issue #N` fails. Strengthen the existing rule text in place with the default-branch fact, not a second copy.
- Scope: template/tools/pipeline-checks/src/report.ts and its tests, template/AGENTS.md.jinja, template/.agents/skills/implement-change/SKILL.md, template/.github/pull_request_template.md, scripts/test-template.sh.
- Done when: the report check fails a bare `Issue #N`, a keyword without a number, an empty Issue line and a missing Issue line, and passes `Closes #N`, `Refs #N`, `none` and several closing keywords; a generated project shows the same.
- Priority: P1
- Owner: maintainer
- Level: 1
- Promoted to: template/tools/pipeline-checks/src/report.ts; template/AGENTS.md.jinja; template/.agents/skills/implement-change/SKILL.md; template/.github/pull_request_template.md
- Proof: template/tools/pipeline-checks/src/report.test.ts, test "the Issue line must be Closes #N, Refs #N or none, not a bare Issue #N"; scripts/test-template.sh, case "L-027".
- Status: promoted
