# Sources and checks

All links in the first table opened on 2026-12-05; later sections state their own day. The links below were opened by the author of this repository, with these results.

| Claim used here | Source | Result |
|---|---|---|
| `copier update` needs an answers file, a Git-versioned template with tags and a Git project; compares tags with PEP 440; conflict modes inline and rej; `copier check-update` with `--quiet` exit code 2 and `--output-format json`; `copier recopy` | https://copier.readthedocs.io/en/stable/updating/ | confirmed |
| `_subdirectory`, `_exclude` (defaults and Jinja), `_skip_if_exists`, `_preserve_symlinks`, `_migrations`, `_templates_suffix`, `_min_copier_version` | https://copier.readthedocs.io/en/stable/configuring/ | confirmed |
| Copier can be applied over a preexisting project | https://copier.readthedocs.io/en/stable/faq/ | confirmed |
| cruft: `cruft create`, `cruft update`, `cruft check`, `.cruft.json`, Cookiecutter engine | https://cruft.github.io/cruft/ | confirmed |
| Template repositories: branches from a template have unrelated histories, no merge between them | https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template | confirmed |
| Backstage Software Templates create components; the page describes no update flow | https://backstage.io/docs/features/software-templates/ | confirmed for the page; issue https://github.com/backstage/backstage/issues/31361 is closed as not planned (state read through the GitHub API on 2026-12-05) |
| Renovate `copier` manager reads `.copier-answers.yml`, datasource `git-tags`, versioning `pep440`; unsafe templates need `--trust` and `allowScripts` | https://docs.renovatebot.com/modules/manager/copier/ | confirmed |
| Renovate preset naming: `github>owner/repo` is `default.json`; `github>owner/repo//path/name` is `path/name.json`; tags with `#1.2.3` | https://docs.renovatebot.com/config-presets/ | confirmed |
| Reusable workflows: `on: workflow_call`, inputs, `uses: {owner}/{repo}/.github/workflows/{filename}@{ref}` | https://docs.github.com/en/actions/using-workflows/reusing-workflows | confirmed |
| `no-use-before-define` with `variables: true` also checks references to variables of an upper scope | https://eslint.org/docs/latest/rules/no-use-before-define | confirmed |
| Documentation address blocks 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24 | https://www.rfc-editor.org/rfc/rfc5737 | confirmed |
| MADR 4.0 template | https://adr.github.io/madr/ | confirmed |
| OpenSpec scenarios use `#### Scenario:` with WHEN and THEN | https://raw.githubusercontent.com/Fission-AI/OpenSpec/main/README.md | confirmed |

Facts found by running the template, not taken from a document:

- Bun 1.4.4 writes an empty tarball URL in `bun.lock` for packages from the default registry, so the lockfile check accepts an empty URL.
- typescript-eslint 8.74.0 declares `typescript: >=4.8.4 <6.1.0` and stops with an error under TypeScript 7.0, which is the `latest` tag today. The starter install pins `typescript@~6.0.0`.

## Opened on 2026-12-16

| Claim used here | Source | Result |
|---|---|---|
| Closing keywords (close/closes/closed, fix/fixes/fixed, resolve/resolves/resolved) link a pull request to an issue; the keywords are interpreted only when the pull request targets the default branch, and the issue closes when the pull request is merged into the default branch (L-026, L-027) | https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue | confirmed |
| The base branch of an open pull request is changed manually; the page describes no automatic retargeting of stacked pull requests (L-026) | https://docs.github.com/en/pull-requests/how-tos/create-pull-requests/changing-the-base-branch-of-a-pull-request | confirmed |
