# 0023. Shorter pages, same look

Status: Accepted
Date: 2026-12-26

## Context

The catalog grew to 64 features, so the home page put 66 cards before the release timeline and
ran to about 20,000 px on a phone. Weekly digests joined every title into one long line, and
examples needed a "Run" click after a choice was already made. A new visual identity was tried
and rejected: the look of ADR 0014 stays.

## Decision

- **Home:** features first, releases last. Each section shows 3 cards and a "Show more" button.
  The timeline shows the last 4 weeks and a toggle for the earlier ones; month headings are gone.
- **Digests** list their 3 newest releases by version and title, then count the rest.
- **`/features/`** lists every card and adds a text filter that combines with the colour filter.
  Only phones shorten its sections.
- **Feature pages** link to the example at the top, and `#try` links open it.
- **Release pages** link to each kind of change. A list of more than 12 fixes starts closed.
- **Examples** have no run button: a choice or suggestion answers at once, typed text after a
  short pause or Enter.
- **`/quest/`** suggests the next example, finishing a started section first.
- Shortened lists depend on scripts (the `js` class set by `theme.js`); without JavaScript
  every card shows.

## Consequences

- The home page is about half as long, and no content is removed from the built pages.
- A new feature is still listed twice (under "New features" and in its section), but the filter
  counts it once.
