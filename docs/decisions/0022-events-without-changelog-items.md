# 0022. Feature events without a changelog item

Status: Accepted
Date: 2026-12-19

## Context

`pnpm validate` warns when a feature event's release has no item linking the feature (ADR
0017's companion check). Some features never get a changelog item: cloud services such as PR
Steward and Claude Approvals, and commands like /ship that only the docs announce. Their
`introduced` version is the oldest one the docs require, so the warning can never be fixed and
hides real ones.

## Decision

`FeatureEvent` gains an optional `noChangelogItem: true`. It silences the warning for that
event, and the validator warns instead if an item of that release does link the feature. The
event's `note` should say why there is no item.

## Consequences

- `pnpm validate` stays free of permanent warnings, so new ones stand out.
- The feature bot can't set it on existing features (it may only add doc pages to them); a
  person reviews each use.
