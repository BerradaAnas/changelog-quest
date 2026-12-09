# 0019. A feature bot drafts missing feature pages from the docs

Status: Accepted (demo approval and skip list changed by 0020)
Date: 2026-12-08

## Context

The drafting bot (ADR 0018) keeps release summaries current, but the feature catalog was only
extended in sessions. New features slipped through: features shipped before the summary
cut-off (ADR 0013) only show up in our summaries as fixes or changes, never as additions, so
the "possible new feature" warning (ADR 0017) never fires for them. On 2026-12-08 about a third
of the top-level pages of the Claude Code docs were cited by no feature, among them plugin
evals, Claude Approvals and PR Steward.

## Decision

- A second workflow, `.github/workflows/features.yml`, runs daily and on demand (with optional
  requests typed by a maintainer). It skips while its pull request is open.
- Candidates come from `pnpm features pending` (added items that link no feature, ADR 0017)
  and `pnpm features uncovered`: top-level pages of the docs index
  (`code.claude.com/docs/llms.txt`) that no feature lists in `docUrls`, minus the pages
  reviewed as not being features (`notFeaturePages` in `pipeline/src/config.ts`, moved to
  `content/not-features.json` by ADR 0020).
- Claude Code (same pinned version, model and subscription token as ADR 0018) follows the
  `add-feature` and `write-demo` skills with `.github/feature-bot/prompt.md`. It may fetch
  pages on `code.claude.com` only, write only in `content/features`, `content/demos` and
  `content/summaries`, and run `pnpm -s validate`, `pnpm -s source show` and
  `pnpm -s features check`. No GitHub token exists while it runs.
- Feature navigation moves from site code to `content/sections.json` (schema `Sections`), so
  the bot can place a new feature in a section. `pnpm validate` checks that every feature is in
  exactly one section.
- `pnpm features check <base>` compares the result with a copy taken before the run. The bot
  may add at most 3 features (`featureBatchSize`) citing only `code.claude.com/docs/en/`, add
  draft demos for them, link summary items to them, place them in a section, and append doc
  pages to existing features.
  Any other change, or a failed `pnpm validate`, drops the whole run.
- The workflow opens a pull request on `bot/features` whose description holds every new
  page's text (`pnpm features describe`). **Merging it publishes the feature pages.** Demos
  stay `draft` until approved in a session (`write-demo` skill), so they never go live
  unreviewed.

## Consequences

- Missing features arrive as pull requests, three at a time, at the pace the maintainer merges.
- The docs become untrusted input to a bot. The tool limits, the content check and the human
  merge contain it, as with the changelog in ADR 0018.
- Feature pages are only as accurate as the review: a page has no mechanical check against the
  docs, unlike summary coverage. The description puts the whole text and its doc links in front
  of the reviewer.
- Pages that keep being proposed but aren't features are added to `notFeaturePages` by hand.
