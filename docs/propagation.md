# How the factory reaches projects

Decision record: [ADR-002](adr/ADR-002-three-layers-copier-renovate.md). This page gives the comparison and the mechanics. All tool names are as in their official documentation. Checked on 2026-12-05.

## Options compared

| Option | Creates a project | Brings later template changes to an existing project | Notes |
|---|---|---|---|
| **GitHub template repository** ("Use this template") | yes, single commit | no: "Branches created from a template have unrelated histories, which means you cannot create pull requests or merge between the branches" ([docs](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template)) | simplest start; no update path |
| **Copier**: `copier copy`, `copier update`, `copier check-update` | yes, asks questions, writes `.copier-answers.yml` | yes: needs the answers file, a template versioned in Git with tags, and a project in Git. It regenerates the project from the old template version, compares it with your tree, applies the new template version and re-applies your diff; conflicts become inline markers or `.rej` files ([docs](https://copier.readthedocs.io/en/stable/updating/)) | can be applied over a preexisting project ([FAQ](https://copier.readthedocs.io/en/stable/faq/)); Python tool, installed with pipx or uv |
| **cruft**: `cruft create`, `cruft update`, `cruft check` | yes, uses Cookiecutter as the engine, writes `.cruft.json` with the template commit | yes: `cruft update` shows the changes for review; `cruft check` exits 1 when a project is behind, usable in CI ([docs](https://cruft.github.io/cruft/)) | for existing Cookiecutter templates; Copier is the more direct fit for a new template |
| **Backstage Software Templates** | yes, from a portal, "load skeletons of code, template in some variables, and then publish" ([docs](https://backstage.io/docs/features/software-templates/)) | the documentation page describes creation only; the request to propagate template updates to existing projects was closed as not planned (backstage/backstage issue 31361, https://github.com/backstage/backstage/issues/31361) | needs a running Backstage; too heavy for this use |

## Choice

Copier for the skeleton, a reusable GitHub Actions workflow for CI, and (next step) a versioned Bun package for the checks, with self-hosted Renovate raising the update pull requests. Copier is chosen because it is the one option that both creates a project and brings later template changes to it, with Git tags as versions and a clear conflict path. It is simple to run: three commands (`copy`, `check-update`, `update`) and a template that is a folder of files.

Not chosen: git-subtree as the main channel for skills (heavy vendoring with manual pulls), and Renovate's hosted app or the closed-source editions (self-hosted open source covers the need).

## Mechanics

### New project

`copier copy gh:mess-systems/app-factory ./my-app`. Copier picks the latest tag (compared as PEP 440 versions); `--vcs-ref HEAD` takes the latest commit. The answers are stored in `.copier-answers.yml`, including `_commit` (the tag) and `_src_path`. Never edit that file by hand; the Copier documentation calls it unsupported and says it breaks the update algorithm.

### Update

In a clean working tree: `copier check-update` (exit code 2 with `--quiet` when an update exists; `--output-format json` for scripts), then `copier update`. Add `--defaults` to reuse earlier answers without questions. To recover from a broken update Copier offers `copier recopy`, which discards the smart update and applies the template again with the stored answers, so review the diff.

Files that belong to the project are listed in `_skip_if_exists` in `copier.yml`: Copier creates them on the first copy and never changes them afterwards. Project configuration of the checks lives in `pipeline/forbidden.json` for this reason: the built-in rules arrive with the template, the project's additions stay.

The template version is also visible to Renovate: the `copier` manager reads `.copier-answers.yml` and looks up newer Git tags of `_src_path`. Running `copier update` inside Renovate needs the `--trust` flag only when a template uses tasks or other unsafe features; this template uses none, so no `allowScripts` setting is needed. Renovate itself runs self-hosted ([docs](https://docs.renovatebot.com/getting-started/running/)).

### Reusable workflow and its pin

Projects call `uses: mess-systems/app-factory/.github/workflows/reusable-ci.yml@v0.4.1` ([docs](https://docs.github.com/en/actions/using-workflows/reusing-workflows)). The tag comes from one variable, `factory_version`, at the top of the template's `ci.yml.jinja`, so `copier update` moves it with the template, and Renovate's `github-actions` manager can raise it too. The preset groups both into one pull request. For stricter supply chain control a project can pin the commit SHA of the tag instead; then Renovate keeps the SHA.

The `uses` syntax `{owner}/{repo}/.github/workflows/{filename}@{ref}` works for public and private repositories according to the GitHub documentation. For a private factory repository, check the Actions access setting of the repository before the first call from another repository (not verified here).

### Guard files

`CODEOWNERS` lists the files that guard quality: AGENTS.md, skills, workflows, `pipeline/`, `tools/pipeline-checks/`, accepted ADRs, proposals and threshold files. With "Require review from Code Owners" on the default branch, a change to them needs the owner's review. The CODEOWNERS file owns itself ([docs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)).

## Next step: split into separate repositories

When the checks package is published (public npm under an organisation scope; a private registry would break the public-lockfile rule), move `template/tools/pipeline-checks` to its own repository `pipeline-checks`, depend on it from the template with an exact version, and let Renovate raise it. Move `renovate/default.json` to a repository named `renovate-config` (`github>mess-systems/renovate-config`), and the skills to `agent-skills` if several templates need them. Each move is a mechanical change of paths plus one new tag. Until then one repository means one tag, one test run and no cross-repository version skew.
