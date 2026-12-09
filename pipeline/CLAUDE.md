# pipeline/ (@cq/pipeline)

Node scripts that write and check `content/`. Run with `tsx`, no build.

- `pnpm validate` (from the root) runs `src/validate.ts` on `content/`. Every new content rule
  goes there with a test in `test/validate.test.ts`; pure per-entity rules go in `@cq/schemas`.
- `src/config.ts` holds the drafting prompt version, the summary cut-off (ADR 0013), batch limits and bot branch. Changing it is
  a reviewed change.
- Item ids come only from `changeItemIds()` in `src/ids.ts` (ADR 0001). Never derive ids
  elsewhere.
- Releases are written by the pipeline only. Re-ingesting must never touch summaries,
  features or demos (ADR 0002).
- Changelog text and model output are untrusted: parse them as data, validate with the schema,
  and reject (never patch) output that fails.
- `pnpm summaries` (`src/summaries.ts`): `pending` lists the next batch; `write` builds a
  `draft` summary file from a session's compact draft (ADR 0010); `approve` and `describe` serve
  the drafting bot (ADR 0018). Nothing here calls an API.
- `pnpm features` (`src/features.ts`) serves the feature bot (ADR 0019): `pending` and
  `uncovered` list candidates, `check <base>` limits what a run may change, `approve-demos` runs
  after the workflow's checks (ADR 0020), `describe` writes the pull request text.
  `content/not-features.json` lists doc pages reviewed as not being features.
- Upstream wording is read at run time (`src/source.ts`) and must never be written to
  `content/`, logs committed to the repo, or fixtures (ADR 0008). `toRelease()` keeps only the
  hash and item ids.
- `src/parse-changelog.ts` is strict: any unrecognised line fails the whole parse. Upstream
  is flat `## X.Y.Z` sections of `- ` bullets. If it changes format, extend the parser with a
  test; never skip lines. `test/fixtures/` holds invented text in the upstream format.
- `pnpm ingest` (`src/ingest.ts`) fetches the changelog and npm dates, writes new or changed
  `content/releases/*.json`, and a run record only when something was written. Dates follow
  ADR 0009. The decision logic (`releaseDates`, `planIngest`) is pure and tested; keep I/O in
  `main()`.
