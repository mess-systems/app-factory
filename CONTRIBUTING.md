# Contributing

app-factory is the pipeline that builds applications at mess.systems, so a change here reaches every project made from it. The most useful contributions are lessons (a problem and the guardrail that prevents it), questions and carefully scoped pull requests.

## How

| You have | Use |
|---|---|
| A question or an idea | an issue |
| A problem you hit while building with the pipeline | an issue, then a pull request that adds an entry to [LESSONS.md](LESSONS.md) with a guardrail and a failing test first (see [ADR-001](docs/adr/ADR-001-promote-lessons-to-strongest-guardrail.md)) |
| A typo or a broken link | a pull request directly |
| A security problem | not an issue: follow [SECURITY.md](SECURITY.md) |

Read [AGENTS.md](AGENTS.md) first: it lists the commands and the rules for changes. `bun run check` must pass.

## Developer Certificate of Origin

Every commit must be signed off under the [Developer Certificate of Origin 1.1](https://developercertificate.org/). Add the sign-off with `git commit -s`. Pull requests with unsigned commits cannot be merged. To fix the last commit run `git commit --amend -s`; for several commits run `git rebase --signoff main`.

## Language

The repository language is English: code, comments, documentation, commit messages and pull requests.

## Publication checklist

Before you post an issue, a comment or a pull request, confirm that it contains none of:

- real internal hostnames, domains or zones;
- IP addresses of real networks (use the [RFC 5737](https://www.rfc-editor.org/rfc/rfc5737) ranges);
- secrets or anything that looks like one: tokens, keys, passwords, connection strings, real secret paths;
- real usernames, group names or email addresses of people or systems;
- details of an employer, clients or vendor contracts that are not already public.

## Licence of contributions

Code contributions are licensed under [AGPL-3.0-only](LICENSE). Documentation contributions are licensed under [CC BY 4.0](LICENSE-docs).
