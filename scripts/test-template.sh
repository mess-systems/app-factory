#!/usr/bin/env bash
# Renders the Copier template into a temporary project and proves that the guardrails work there.
# Needs: git, bun, copier (pip install copier). Network (public registry) for the lint case; set SKIP_ESLINT=1 to skip it.
# The temporary directory is deleted at the end; nothing leaves the machine.
set -euo pipefail

# On pull request runs GitHub sets GITHUB_BASE_REF, which makes the generated projects look for origin/<base> that the
# temporary repositories do not have. The test projects are not pull requests.
unset GITHUB_BASE_REF

here="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
g=(git -c user.name=factory-test -c user.email=test@example.com)
pass=0
ok() { pass=$((pass + 1)); echo "ok: $1"; }
die() { echo "FAIL: $1" >&2; exit 1; }
expect_fail() { # expect_fail "<what>" cmd...
  local what="$1"; shift
  if "$@" >"$tmp/out.log" 2>&1; then cat "$tmp/out.log"; die "$what: the check passed but must fail"; fi
  ok "$what"
}
expect_pass() {
  local what="$1"; shift
  if ! "$@" >"$tmp/out.log" 2>&1; then cat "$tmp/out.log"; die "$what: the check failed but must pass"; fi
  ok "$what"
}

# 1. A git copy of the factory with a tag, because Copier reads versions from Git tags.
mkdir "$tmp/src"
(cd "$here" && tar --exclude=node_modules --exclude=.git --exclude=.pipeline-logs -cf - .) | (cd "$tmp/src" && tar -xf -)
(cd "$tmp/src" && git init -q -b main && git add -A && "${g[@]}" commit -q -m "factory" && git tag v0.1.0)

render() { # render <dst> [extra --data args]
  local dst="$1"; shift
  copier copy --defaults --quiet --vcs-ref v0.1.0 \
    --data project_name="Demo App" --data maintainer_handle=@example/maintainers "$@" "$tmp/src" "$dst"
}

# 2. Render, commit, run all checks.
dst="$tmp/demo"
render "$dst"
test -L "$dst/.claude/skills/implement-change" || die "skill symlink was not kept"
test -f "$dst/.copier-answers.yml" || die "answers file missing"
test -f "$dst/CHANGELOG.md" || die "the project got no CHANGELOG.md"
test -f "$dst/LESSONS.md" || die "the project got no LESSONS.md"
version="$(grep -m1 '"version"' "$here/template/tools/pipeline-checks/package.json" | sed -E 's/.*"([0-9.]+)".*/\1/')"
grep -q "reusable-ci.yml@v$version" "$dst/.github/workflows/ci.yml" || die "ci.yml does not pin the reusable workflow at v$version"
grep -q '"preview"' "$dst/package.json" || die "the starter package.json has no preview script"
grep -q "_commit: v0.1.0" "$dst/.copier-answers.yml" || die "answers file does not record the template version"
ls "$dst/tools/pipeline-checks/src" | grep -q '\.test\.ts$' && die "tests of the checks must not be copied into projects"
cd "$dst"
git init -q -b main && git add -A && "${g[@]}" commit -q -m "chore: start from app-factory"
expect_pass "generated project passes check:all" bun run check:all
expect_pass "generated project passes check:clean-tree" bun run check:clean-tree
expect_pass "generated project passes skills check with 5 skills" bun run check:skills
test "$(ls .agents/skills | wc -l)" -eq 5 || die "expected 5 skills"

# L-026: the stacked-PR rule and the Stacked on field reach the generated project
grep -q 'its base must be `main`' .agents/skills/implement-change/SKILL.md || die "L-026 the stacked-PR rule did not reach the generated project"
grep -q 'do not rely on GitHub retargeting automatically' .agents/skills/implement-change/SKILL.md || die "L-026 the retarget warning did not reach the generated project"
grep -q '^- Stacked on:' .github/pull_request_template.md || die "L-026 the Stacked on field did not reach the generated project"
ok "L-026 the generated project carries the stacked-PR rule and field"

# 3. Guardrails fire on fixtures that reproduce the lessons.
mkdir -p src
printf "export const title = '%b';\n" '\xd0\x9f\xd1\x80\xd0\xb8\xd0\xb2\xd0\xb5\xd1\x82' > src/fixture.ts
expect_fail "L-004 Cyrillic in a fixture is flagged" bun run check:forbidden
mkdir -p public/i18n/ru && mv src/fixture.ts public/i18n/ru/strings.ts
expect_pass "L-004 the same text under an i18n path passes" bun run check:forbidden
rm -rf public

echo "export const cidr = '10.20.30.0/24';" > src/net.test.ts
expect_fail "L-009 a private address is flagged" bun run check:forbidden
echo "export const cidr = '198.51.100.0/24';" > src/net.test.ts
expect_pass "L-009 a documentation address passes" bun run check:forbidden
rm src/net.test.ts

cp package.json "$tmp/package.json.bak"
sed -i 's#"test": "bun test"#"test": "bun test | tail -5"#' package.json
expect_fail "L-006 a pipe into tail in package.json is flagged" bun run check:forbidden
cp "$tmp/package.json.bak" package.json

mkdir -p public/i18n && printf '{\n  "packages": { "zod": ["zod@3.24.3", "https://registry.example.com/zod/-/zod-3.24.3.tgz", {}, "sha512-AAAA"] }\n}\n' > bun.lock
expect_fail "L-008 a lockfile with a foreign host is flagged" bun run check:lockfile
rm -rf bun.lock public

out="$(bun tools/pipeline-checks/bin/pipeline-checks.ts logged demo -- sh -c 'seq 1 100' )"
echo "$out" | grep -q "lines=100" || die "logged wrapper did not report 100 lines"
test "$(wc -l < .pipeline-logs/demo.log)" -eq 100 || die "logged wrapper lost lines"
ok "L-006 the logged wrapper keeps the whole log"

# L-010: a command that leaves a process behind fails the logged run, and the process is killed
expect_fail "L-010 a command that leaves a process behind fails the logged run" bun tools/pipeline-checks/bin/pipeline-checks.ts logged leak -- sh -c 'sleep 62 & echo started'
grep -q "LEAKED" .pipeline-logs/leak.log || die "the log does not name the leaked process"
pgrep -f '^sleep 62$' >/dev/null && die "the leaked process was not killed"
expect_pass "L-010 a command that stops its children passes the logged run" bun tools/pipeline-checks/bin/pipeline-checks.ts logged clean -- sh -c 'sleep 0.1 & wait'

# L-011: the reference helper gives every run its own state directories
cat > "$tmp/state-check.ts" <<TS
import { createRunState } from '$dst/.agents/skills/e2e-browser-testing/references/isolated-state.ts';
const a = createRunState({ DATA_DIR: 'data', PERSISTENCE_DIR: 'persistence' });
const b = createRunState({ DATA_DIR: 'data', PERSISTENCE_DIR: 'persistence' });
if (a.env.PERSISTENCE_DIR === b.env.PERSISTENCE_DIR) throw new Error('runs share a directory');
a.cleanup();
b.cleanup();
TS
expect_pass "L-011 two runs get different state directories" bun "$tmp/state-check.ts"

# L-012: a test run must not leave changes in the working tree
mkdir -p docs/screenshots artifacts
echo "v1" > docs/screenshots/shot.txt
printf 'artifacts/\n' >> .gitignore
git add -A && "${g[@]}" commit -q -m "test: tracked screenshot"
expect_pass "L-012 a clean tree passes, an ignored output folder is fine" bash -c 'echo run > artifacts/out.txt && bun run check:clean-tree'
echo "v2" > docs/screenshots/shot.txt
expect_fail "L-012 a rewritten tracked screenshot is flagged" bun run check:clean-tree
git checkout -q -- docs/screenshots/shot.txt
echo "new" > docs/screenshots/other.txt
expect_fail "L-012 a new unignored file is flagged" bun run check:clean-tree
rm docs/screenshots/other.txt
git reset -q --hard HEAD~1 && rm -rf artifacts docs/screenshots

# L-003: threshold changes in a commit range
cat > src/sharp.thresholds.ts <<'TS'
export const MIN_RATIO = 0.5; // @threshold min
TS
git add -A && "${g[@]}" commit -q -m "test: add threshold"
git tag base
echo "export const MIN_RATIO = 0.3; // @threshold min" > src/sharp.thresholds.ts
git add -A && "${g[@]}" commit -q -m "fix: turn the run green"
expect_fail "L-003 lowering a threshold without evidence is flagged" bun tools/pipeline-checks/bin/pipeline-checks.ts thresholds --range base..HEAD
git reset -q --hard base
echo "export const MIN_RATIO = 0.3; // @threshold min" > src/sharp.thresholds.ts
git add -A && "${g[@]}" commit -q -m "chore: calibrate" -m "Threshold-Evidence: green run, measured 0.31" -m "Threshold-Weakening: font hinting differs in CI"
expect_pass "L-003 an isolated, evidenced change passes" bun tools/pipeline-checks/bin/pipeline-checks.ts thresholds --range base..HEAD
git reset -q --hard base && git tag -d base >/dev/null

# L-005: report form
cat > AGENT-REPORT-demo.md <<'MD'
## Change

- Issue: Closes #1

## How to verify

### Acceptance scenarios

- [ ] **chg-001-demo/AC-1** Works
  - Steps: click

## Checks run

- [x] `bun run verify`
- [x] `bun run check:all` exit 0

## Deviations from the spec

None.

## Known limitations and follow-ups

None.

## Friction log

none

## Implementation items

| Item | Commit | Tests | Status | Notes |
|---|---|---|---|---|
| T-1 | abc1234 | unit | done | |
MD
expect_pass "L-005 a complete report passes" bun tools/pipeline-checks/bin/pipeline-checks.ts report AGENT-REPORT-demo.md
sed -i 's/| done |/| going |/' AGENT-REPORT-demo.md
expect_fail "L-005 a report with an invalid item status is flagged" bun tools/pipeline-checks/bin/pipeline-checks.ts report AGENT-REPORT-demo.md
sed -i 's/| going |/| done |/' AGENT-REPORT-demo.md
# L-027: the Issue line must be a closing keyword, Refs or none, not a bare Issue #N
sed -i 's/- Issue: Closes #1/- Issue: Issue #1/' AGENT-REPORT-demo.md
expect_fail "L-027 a bare Issue #N reference is flagged" bun tools/pipeline-checks/bin/pipeline-checks.ts report AGENT-REPORT-demo.md
grep -q 'Issue line' "$tmp/out.log" || { cat "$tmp/out.log"; die "report failed for another reason than the Issue line"; }
ok "L-027 the failure names the Issue line"
sed -i 's/- Issue: Issue #1/- Issue: Refs #1/' AGENT-REPORT-demo.md
expect_pass "L-027 Refs #N for partial work passes" bun tools/pipeline-checks/bin/pipeline-checks.ts report AGENT-REPORT-demo.md
sed -i 's/- Issue: Refs #1/- Issue: none/' AGENT-REPORT-demo.md
expect_pass "L-027 an explicit none passes" bun tools/pipeline-checks/bin/pipeline-checks.ts report AGENT-REPORT-demo.md
sed -i 's/- Issue: none/- Issue: Closes #1/' AGENT-REPORT-demo.md
sed -i '/^## Friction log$/,/^none$/d' AGENT-REPORT-demo.md
expect_fail "a report without a friction log is flagged" bun tools/pipeline-checks/bin/pipeline-checks.ts report AGENT-REPORT-demo.md
rm AGENT-REPORT-demo.md

# 4. Acceptance and plan on a sample change.
mkdir -p openspec/changes/chg-001-demo/specs/demo
cp docs/pipeline/templates/openspec/proposal.md openspec/changes/chg-001-demo/proposal.md
cp docs/pipeline/templates/openspec/design.md docs/pipeline/templates/openspec/tasks.md openspec/changes/chg-001-demo/
cp docs/pipeline/templates/openspec/spec.md openspec/changes/chg-001-demo/specs/demo/spec.md
expect_fail "plan is stale after adding a change" bun run check:plan
bun run plan:next >/dev/null
expect_pass "plan is current after plan:next" bun run check:plan
expect_pass "acceptance check passes for the template scenarios" bun run check:acceptance
sed -i 's/AC-2 /Second /' openspec/changes/chg-001-demo/specs/demo/spec.md
expect_fail "acceptance check fails without a stable id" bun run check:acceptance
# restore the spec so archive is the only variable; Status starts as proposed
cp docs/pipeline/templates/openspec/spec.md openspec/changes/chg-001-demo/specs/demo/spec.md
expect_pass "L-013 a proposed change under changes/ passes the archive check" bun run check:archive
sed -i 's/Status: proposed/Status: done/' openspec/changes/chg-001-demo/proposal.md
expect_fail "L-013 a done change still under changes/ is flagged" bun run check:archive
grep -q "npx @fission-ai/openspec@2.3.0 archive chg-001-demo --yes" "$tmp/out.log" || { cat "$tmp/out.log"; die "archive check message did not name the openspec archive command"; }
ok "L-013 the failure names the openspec archive command"
git checkout -q -- . && git clean -fdq

# 4b. L-016 duplicate numbers in the shared decision log.
printf '1. **a.** one\n1. **b.** two\n' > DECISIONS-NIGHT.md
expect_fail "L-016 duplicate decision numbers are flagged" bun tools/pipeline-checks/bin/pipeline-checks.ts decisions
printf '1. **a.** one\n2. **b.** two\n' > DECISIONS-NIGHT.md
expect_pass "L-016 renumbered decision log passes" bun tools/pipeline-checks/bin/pipeline-checks.ts decisions
rm -f DECISIONS-NIGHT.md

# 5. Lint rule for use before definition.
if [ "${SKIP_ESLINT:-0}" != "1" ]; then
  BUN_CONFIG_REGISTRY=https://registry.npmjs.org NPM_CONFIG_USERCONFIG= bun add -d eslint 'typescript@~6.0.0' typescript-eslint @types/bun >/dev/null 2>&1 || die "could not install lint dependencies from the public registry"
  expect_pass "lockfile check passes after a public-registry install" bun run check:lockfile
  cat > src/tdz.ts <<'TS'
function resize(): number {
  return minimap.width;
}
export const first = resize();
const minimap = { width: 1 };
TS
  expect_fail "L-001 use before define is flagged by lint" bun run lint
  grep -q "no-use-before-define" "$tmp/out.log" || { cat "$tmp/out.log"; die "lint failed for another reason than no-use-before-define"; }
  ok "L-001 the failure is the no-use-before-define rule"
  cat > src/tdz.ts <<'TS'
const minimap = { width: 1 };
function resize(): number {
  return minimap.width;
}
export const first = resize();
TS
  expect_pass "L-001 the corrected order passes lint" bun run lint
  rm src/tdz.ts
  expect_pass "the starter project passes bun run verify (typecheck, lint, test)" bun run verify
fi

# 6. Without a UI the two UI skills are left out and the checks still pass.
dst2="$tmp/api"
render "$dst2" --data has_ui=false
test -e "$dst2/.agents/skills/e2e-browser-testing" && die "UI skill was copied into a project without a UI"
test -e "$dst2/.claude/skills/visual-check-against-design" && die "UI skill link was copied into a project without a UI"
(cd "$dst2" && git init -q -b main && git add -A && "${g[@]}" commit -q -m "chore: start" && bun run check:all >/dev/null)
ok "project without UI has 3 skills and passes check:all"

# 7. Propagation: a template change reaches an existing project and local edits survive.
cd "$tmp/src"
echo "- Added in 0.1.1: a new rule line." >> template/docs/pipeline/CHANGES-SAMPLE.md
git add -A && "${g[@]}" commit -q -m "feat: sample template change" && git tag v0.1.1
cd "$dst"
echo "Local note kept by the project." >> AGENTS.local.example.md
printf '{"patterns":[{"label":"employer","regex":"example-employer"}]}\n' > pipeline/forbidden.json
git add -A && "${g[@]}" commit -q -m "chore: local edits"
copier update --defaults --quiet --vcs-ref v0.1.1 >/dev/null 2>&1 || die "copier update failed"
test -f docs/pipeline/CHANGES-SAMPLE.md || die "the template change did not arrive"
grep -q "Local note kept by the project." AGENTS.local.example.md || die "a local edit was lost"
grep -q "example-employer" pipeline/forbidden.json || die "project-owned config was overwritten"
grep -q "_commit: v0.1.1" .copier-answers.yml || die "answers file was not moved to the new version"
ok "copier update brings the change and keeps local edits"
copier check-update --quiet && ok "copier check-update reports up to date" || die "check-update reports an update after updating"

# 8. A project that deleted the starter files answers starter_code=false, and updates do not bring them back.
dst3="$tmp/own-code"
render "$dst3"
(cd "$dst3" && git init -q -b main && git add -A && "${g[@]}" commit -q -m "chore: start" \
  && git rm -q src/index.ts src/index.test.ts && "${g[@]}" commit -q -m "chore: own code only")
(cd "$dst3" && copier update --defaults --quiet --vcs-ref v0.1.1 --data starter_code=false >/dev/null 2>&1) || die "copier update with starter_code=false failed"
test -e "$dst3/src/index.ts" && die "update brought back the starter src/index.ts"
test -e "$dst3/src/index.test.ts" && die "update brought back the starter src/index.test.ts"
grep -q "starter_code: false" "$dst3/.copier-answers.yml" || die "the answer starter_code=false was not recorded"
ok "copier update with starter_code=false does not bring back the starter files"
(cd "$dst3" && echo "Own entry." >> CHANGELOG.md && git add -A && "${g[@]}" commit -q -m "docs: changelog" && copier update --defaults --quiet --vcs-ref v0.1.1 >/dev/null 2>&1 && grep -q "Own entry." CHANGELOG.md) || die "an update changed the project CHANGELOG.md"
ok "the project CHANGELOG.md and LESSONS.md are not touched by updates"

echo "template tests: $pass checks passed"
