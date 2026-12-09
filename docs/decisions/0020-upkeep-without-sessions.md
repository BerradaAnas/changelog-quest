# 0020. Upkeep without sessions: merging bot pull requests is the only routine step

Status: Accepted
Date: 2026-12-09

## Context

After ADRs 0018 and 0019, routine upkeep still needed a Claude Code session for three things:
approving the feature bot's demos, merging Dependabot updates, and adding doc pages that aren't
features to the skip list in `pipeline/src/config.ts`. The maintainer wants to keep the site
current by merging bot pull requests only.

## Decision

- **Demos.** The feature bot still writes demos as `draft`, and `pnpm features check` still
  requires that. After its checks pass, the workflow approves them
  (`pnpm features approve-demos`). The pull request description lists every demo outcome and
  quiz answer, and **merging it is the approval**, as for summaries (ADR 0018). This replaces
  the "demos stay drafts" part of ADR 0019.
- **Skip list.** The pages reviewed as not being features move from `config.ts` to
  `content/not-features.json` (schema `NotFeaturePages`). The feature bot appends to it, at
  most 40 pages per run; `pnpm features check` allows nothing else there.
- **Dependencies.** `.github/workflows/dependabot-automerge.yml` turns on auto-merge for
  Dependabot patch and minor updates; they merge once the required `check` job passes. Major
  updates wait for a person.
- **Failures.** A failed drafting or feature run changes nothing and is retried by the next
  daily run. Sessions remain for redrafts, fixes and major updates, not for routine upkeep.

## Consequences

- The routine is: read and merge the "Ingest new and changed releases" and "Add feature pages"
  pull requests. Nothing else needs a session.
- Demos go live with a single review (the merge) instead of two. Their outcomes must match the
  docs, so the reviewer reads the outcomes listed in the description.
- A bad minor or patch dependency update can reach `main` without a person, but only after
  lint, typecheck, tests, validation, the build and the accessibility checks pass.
- "Allow auto-merge" is on in the repository settings.
