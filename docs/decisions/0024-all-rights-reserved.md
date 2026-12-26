# 0024. All rights reserved

Status: Accepted
Date: 2026-12-26

## Context

The repository was public under the MIT License, which lets anyone copy, change and sell the
code and content. The owner wants to prevent reuse. A private repository would hide the code,
but on GitHub's free plan it would lose branch protection and get limited Actions minutes,
which the daily bots and the required check rely on.

## Decision

The repository stays public, and `LICENSE` becomes an "All rights reserved" notice. The site
and README no longer call the project open source.

## Consequences

- People can read the code but may not reuse it. This is a legal limit, not a technical one:
  GitHub still allows viewing and forking on GitHub.
- Copies obtained under the MIT License keep the rights it granted.
- Third-party packages and fonts keep their own licences, and Anthropic's material stays
  Anthropic's.
- Bug reports and ideas stay welcome. Code from others needs an agreement on rights first.
