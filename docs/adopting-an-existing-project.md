# Adopting the factory in an existing project

Tested on a scratch copy of linked-workspace on 2026-12-05: `copier copy` onto an existing Git project works, writes `.copier-answers.yml`, and leaves the result as an ordinary diff to review (Copier documents this use: "Can Copier be applied over a preexisting project? Yes").

1. Work on a new branch off fresh main: `git switch -c chore/adopt-factory origin/main`. The working tree must be clean.
2. Run Copier with the project's real answers. Keep what the project has with `--skip`:

   ```bash
   copier copy --vcs-ref v0.4.1 --overwrite \
     --skip AGENTS.md --skip .github/workflows/ci.yml --skip .github/pull_request_template.md \
     gh:mess-systems/app-factory .
   ```

   Without `--skip` the template's version of each file replaces the project's. Answer `id_prefix` with the project's existing prefix and `requirements_repo` with its requirements repository.
3. Read `git status` and `git diff`. Expect these kinds of change:
   - New files: `tools/pipeline-checks/`, `pipeline/forbidden.json`, `docs/pipeline/`, `renovate.json`, `.github/CODEOWNERS`, `.github/workflows/release.yml`, `factory-update-check.yml`, `.copier-answers.yml`, the two extra skills and their links.
   - Changed files: skills and the pull request template that the project already had in an earlier form. Keep the project-specific parts (for example a design tool section) by merging by hand, and move generic improvements to the factory.
   - Starter files the project does not need (`src/index.ts`, `src/index.test.ts`, `tsconfig.json`, `eslint.config.mjs` when it has its own): delete them. For the two `src/` files, answer `starter_code=false` (`--data starter_code=false` on the copy and on the first `copier update`, which records it in `.copier-answers.yml`); otherwise every update brings them back.
4. Add the scripts from the generated `package.json` (`check:*`, `plan:next`) to the project's own `package.json`, and import `tools/pipeline-checks/eslint/pipeline-rules.mjs` in its lint config.
5. Run `bun run check:all`. Expect findings on the first run: the forbidden-content rules are strict by design. Fix them or add project patterns and exceptions to `pipeline/forbidden.json` with a reason in the pull request.
6. Commit, open a pull request. From then on use `copier update`. Files that were kept with `--skip` and later differ from the template produce conflict markers at update time; resolve them, and `check:forbidden` blocks leftovers.

Project-specific checks that exist today in linked-workspace and are not generic (for example brand token sync, boundary checks between packages) stay in the project.
