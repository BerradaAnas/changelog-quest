# 0021. Gamification in the browser, no accounts

Status: Accepted
Date: 2026-12-19

## Context

The maintainer wants the site to feel like a game, and first asked for logins with passwords.
Accounts would need a server, a database, password storage, sessions, email for resets and a
privacy policy: a new attack surface and ongoing work for a one-person side project whose
design promises "no public write paths" and "no personal data" (conception.md 7). Visitor
progress already lives in `localStorage` and powers the "Tried" badges.

## Decision

- No accounts or passwords. The game runs entirely in the visitor's browser.
- `LocalProgress` becomes version 2: `tried`, `read` (feature ids and release versions whose
  page was opened), `weeks` (ISO weeks with a visit, last 52) and `theme`. Version 1 is
  migrated; its quiz answers are dropped, since quizzes are no longer shown.
- Only facts are stored. XP, levels, badges and the weekly streak are derived on every read by
  pure, tested rules in `site/src/lib/game.ts`, so the rules can change without migrating data.
- The rules know the site through a small catalog (sections with their published demos, newest
  release) written at build time into the header pill's `data-catalog` attribute.
- A header pill shows level and XP and links to `/quest/`, which shows the level bar, streak,
  badges, examples per section and a reset button. A `role="status"` toast announces XP gained.

## Consequences

- Still a static site: no server, no secrets, no personal data, nothing sent anywhere.
- Progress is per browser: clearing storage or switching device starts over. If cross-device
  sync is ever wanted, it needs its own decision (a sign-in provider rather than passwords).
- Progress can be edited by the visitor; that is fine for a personal learning tracker with no
  leaderboard.
