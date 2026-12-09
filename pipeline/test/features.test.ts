import type { Demo, Feature, Release, ReleaseSummary } from "@cq/schemas";
import { describe, expect, it } from "vitest";
import {
  type Content,
  checkFeatureRun,
  DOCS_PREFIX,
  describeFeature,
  docPages,
  uncoveredPages,
  unlinkedAdditions,
} from "../src/features.ts";

const release: Release = {
  version: "1.0.0",
  publishedAt: "2026-01-01T00:00:00.000Z",
  dateSource: "npm",
  sourceUrl: "https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md",
  sourceCommit: "b".repeat(40),
  sourceHash: "a".repeat(64),
  fetchedAt: "2026-01-02T00:00:00.000Z",
  items: [
    { id: "1.0.0#11111111", position: 0 },
    { id: "1.0.0#22222222", position: 1 },
    { id: "1.0.0#33333333", position: 2 },
  ],
};

const summary: ReleaseSummary = {
  version: "1.0.0",
  sourceHash: "a".repeat(64),
  title: "Sample",
  headline: "A sample release.",
  lines: [{ kind: "added", text: "A sample addition.", covers: ["1.0.0#11111111"] }],
  classifications: {
    "1.0.0#11111111": { kind: "added", featureIds: [] },
    "1.0.0#22222222": { kind: "added", featureIds: ["old"] },
    "1.0.0#33333333": { kind: "added", featureIds: [], noFeature: true },
  },
  status: "approved",
  model: "test-model",
  promptVersion: "draft-summary-v3",
  generatedAt: "2026-01-02T00:00:00.000Z",
  approvedAt: "2026-01-03T00:00:00.000Z",
};

const feature = (id: string, docUrls = [`${DOCS_PREFIX}${id}`]): Feature => ({
  id,
  name: `Sample ${id}`,
  area: "core",
  summary: "One sentence.",
  what: "A paragraph.",
  impact: [{ title: "Faster", detail: "Less waiting." }],
  howItWorks: ["Do this.", "Then that."],
  docUrls,
  status: "active",
  events: [{ version: "1.0.0", type: "introduced", note: "Added it." }],
});

const demo = (featureId: string, status: Demo["status"] = "draft"): Demo => ({
  featureId,
  title: "Try it",
  intro: "Pick one.",
  kind: "choose",
  inputs: [{ id: "c", label: "Choice", options: ["a", "b"] }],
  rules: [
    {
      when: [{ input: "c", equals: "a" }],
      show: { title: "A", detail: "Picked a.", outcome: "success", trace: [] },
    },
  ],
  fallback: { title: "Pick", detail: "Pick an option." },
  quiz: { question: "Which?", options: ["a", "b"], answerIndex: 0, explanation: "Because." },
  status,
});

const base: Content = {
  releases: [release],
  summaries: [summary],
  features: [feature("old")],
  demos: [demo("old", "approved")],
  sections: [{ id: "core", label: "Core", blurb: "b", featureIds: ["old"] }],
  notFeatures: ["guide"],
};

const withLink = (id: string, featureIds: string[], extra = {}): ReleaseSummary => ({
  ...summary,
  classifications: {
    ...summary.classifications,
    [id]: { ...summary.classifications[id], featureIds, ...extra } as never,
  },
});

describe("unlinkedAdditions", () => {
  it("lists added items with no feature and no noFeature mark", () => {
    expect(unlinkedAdditions([release], [summary])).toEqual([
      { version: "1.0.0", itemId: "1.0.0#11111111" },
    ]);
  });

  it("skips drafts and stale summaries", () => {
    expect(unlinkedAdditions([release], [{ ...summary, status: "draft" }])).toEqual([]);
    expect(unlinkedAdditions([release], [{ ...summary, sourceHash: "c".repeat(64) }])).toEqual([]);
  });
});

describe("docPages and uncoveredPages", () => {
  const index = [
    "# Docs",
    `- [Old](${DOCS_PREFIX}old.md): covered`,
    `- [New thing](${DOCS_PREFIX}new-thing.md): not covered`,
    `- [Guide](${DOCS_PREFIX}guide.md): skipped`,
    `- [Changelog](${DOCS_PREFIX}changelog.md): releases`,
    `- [Nested](${DOCS_PREFIX}a/b.md): nested`,
    "- [Elsewhere](https://example.com/x.md): other site",
  ].join("\n");

  it("keeps top-level English doc pages, without .md", () => {
    expect(docPages(index).map((p) => p.url)).toEqual([
      `${DOCS_PREFIX}old`,
      `${DOCS_PREFIX}new-thing`,
      `${DOCS_PREFIX}guide`,
    ]);
  });

  it("leaves out pages a feature cites and skipped pages", () => {
    expect(uncoveredPages(docPages(index), [feature("old")], ["guide"])).toEqual([
      { title: "New thing", url: `${DOCS_PREFIX}new-thing` },
    ]);
  });
});

describe("checkFeatureRun", () => {
  it("accepts new features, draft demos, links to them and extra doc pages", () => {
    const after: Content = {
      ...base,
      summaries: [withLink("1.0.0#33333333", ["new"])],
      features: [feature("old", [`${DOCS_PREFIX}old`, `${DOCS_PREFIX}old-setup`]), feature("new")],
      demos: [...base.demos, demo("new")],
      sections: [{ id: "core", label: "Core", blurb: "b", featureIds: ["new", "old"] }],
      notFeatures: ["guide", "reference"],
    };
    expect(checkFeatureRun(base, after, 3)).toEqual({ errors: [], newFeatures: ["new"] });
  });

  it("rejects edits to existing content", () => {
    const changed = { ...feature("old"), summary: "Rewritten." };
    const after: Content = {
      ...base,
      summaries: [{ ...summary, title: "Changed" }],
      features: [changed],
      demos: [],
      sections: [{ id: "core", label: "Renamed", blurb: "b", featureIds: ["old"] }],
      notFeatures: [],
    };
    expect(checkFeatureRun(base, after, 3).errors).toEqual([
      "feature old was changed",
      "demo old was removed",
      "summary 1.0.0: only feature links may change",
      "not-features.json may only gain entries at its end",
      "sections may only gain new features",
    ]);
  });

  it("rejects links to existing features, new noFeature marks and kind changes", () => {
    const after = (s: ReleaseSummary): Content => ({ ...base, summaries: [s] });
    const id = "1.0.0#11111111";
    for (const s of [
      withLink(id, ["old"]),
      withLink(id, [], { noFeature: true }),
      withLink(id, [], { kind: "fixed" }),
      // Dropping noFeature without linking a new feature.
      {
        ...summary,
        classifications: {
          ...summary.classifications,
          "1.0.0#33333333": { kind: "added" as const, featureIds: [] },
        },
      },
    ]) {
      expect(checkFeatureRun(base, after(s), 3).errors).toHaveLength(1);
    }
  });

  it("rejects approved demos, outside sources and too many features", () => {
    const after: Content = {
      ...base,
      features: [
        ...base.features,
        feature("a"),
        feature("b", ["https://example.com/b"]),
        feature("c"),
      ],
      demos: [...base.demos, demo("a", "approved"), demo("old2")],
    };
    expect(checkFeatureRun(base, after, 2).errors).toEqual([
      "3 new features; at most 2 per run",
      "feature b cites https://example.com/b",
      "demo a must stay draft",
      "demo old2 is not for a new feature",
    ]);
  });
});

describe("describeFeature", () => {
  it("lists the published text and the demo", () => {
    const md = describeFeature(feature("new"), demo("new"));
    expect(md).toContain("### Sample new (`new`, core)");
    expect(md).toContain("- **Faster:** Less waiting.");
    expect(md).toContain("1. Do this.");
    expect(md).toContain("- 1.0.0 introduced: Added it.");
    expect(md).toContain("**Demo:** Try it (choose): Pick one.");
    expect(md).toContain("- a → **A** (success): Picked a.");
    expect(md).toContain("- Quiz: Which? → a");
  });
});
