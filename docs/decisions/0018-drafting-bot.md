# 0018. A drafting bot in the daily workflow; merging its pull request is the approval

Status: Accepted
Date: 2026-11-28

## Context

Every new release needed a person to open a Claude Code session, draft, then approve on a
second pull request. Releases arrive almost daily, so the site lagged and the routine took
two merges per release. ADR 0010 keeps drafting on the Claude Code subscription instead of
the API; that still holds.

## Decision

- After `pnpm ingest`, `.github/workflows/ingest.yml` runs Claude Code (`claude -p`, pinned
  version and model) with the `draft-summary` skill and the instructions in
  `.github/draft-bot/prompt.md`, authenticated with the subscription token in the
  `CLAUDE_CODE_OAUTH_TOKEN` secret. No API key is used.
- The bot may only read files, write drafts in a temporary folder and run the drafting
  commands (`pnpm -s summaries pending|write`, `pnpm -s source show|wording`,
  `pnpm -s validate`). It runs before any GitHub token exists.
- The workflow then checks that only content files changed, runs `pnpm validate` and
  `pnpm source wording`, and marks the drafts approved with `pnpm summaries approve`. If any
  step fails, the drafts are dropped and the pull request carries release records only.
- The bot's summaries go into the same `bot/ingest` pull request, whose description lists every
  line (`pnpm summaries describe`), our words only (ADR 0008). **Merging that pull request is
  the human approval** (rule 5.1.3). The reviewer edits the branch, or closes the pull
  request, to stop a summary.
- Sessions with the `draft-summary` and `review-summary` skills remain the way to redraft or
  fix a summary.

## Consequences

- One merge per day publishes new releases with their summaries.
- `approvedAt` records when the workflow prepared the approval; the merge commit records who
  approved and when.
- The approval is only as good as the review: the description puts every line in front of the
  reviewer, and CI re-runs every check without access to the token.
- Each run starts from `main`, so an unmerged pull request is redrafted the next day and edits
  made on its branch are lost: merge or close it before the next run (06:17 UTC).
- A second secret exists. Rotating it means running `claude setup-token` again.
