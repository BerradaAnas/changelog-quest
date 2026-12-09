import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  Demo,
  Feature,
  NotFeaturePages,
  Release,
  ReleaseSummary,
  type Section,
  Sections,
} from "@cq/schemas";
import type { z } from "zod";
import { config } from "./config.ts";
import { readCollection } from "./content.ts";

/**
 * Support for the feature bot (ADR 0019). It finds candidates for new feature pages, checks
 * that a bot run only added new features and draft demos (plus links to them), and describes
 * the result for the pull request. Nothing here calls the Claude API.
 */

export interface Content {
  releases: Release[];
  summaries: ReleaseSummary[];
  features: Feature[];
  demos: Demo[];
  sections: Section[];
  notFeatures: string[];
}

export interface Addition {
  version: string;
  itemId: string;
}

/**
 * Added items of current, approved summaries that link no feature and aren't marked
 * noFeature: the "possible new feature" warnings of ADR 0017.
 */
export function unlinkedAdditions(
  releases: readonly Release[],
  summaries: readonly ReleaseSummary[],
): Addition[] {
  const hashes = new Map(releases.map((r) => [r.version, r.sourceHash]));
  const out: Addition[] = [];
  for (const s of summaries) {
    if (s.status !== "approved" || hashes.get(s.version) !== s.sourceHash) continue;
    for (const [itemId, c] of Object.entries(s.classifications)) {
      if (c.kind === "added" && c.featureIds.length === 0 && !c.noFeature) {
        out.push({ version: s.version, itemId });
      }
    }
  }
  return out;
}

export interface DocPage {
  title: string;
  url: string;
}

/** Pages under this prefix are the only allowed sources for bot-written features. */
export const DOCS_PREFIX = "https://code.claude.com/docs/en/";

/** Pages that are about releases, not features. */
const NOT_FEATURES = new Set(["changelog", "whats-new"]);

/** Doc URL without `.md`, fragment, query or trailing slash. */
export function normalizeDocUrl(url: string): string {
  return url
    .replace(/[#?].*$/, "")
    .replace(/\/$/, "")
    .replace(/\.md$/, "");
}

/** The English pages listed in the docs' llms.txt index (`- [Title](url): description`). */
export function docPages(llmsTxt: string): DocPage[] {
  const pages = new Map<string, DocPage>();
  for (const m of llmsTxt.matchAll(/^- \[([^\]]+)\]\((https:\/\/[^)\s]+)\)/gm)) {
    const [, title = "", raw = ""] = m;
    const url = normalizeDocUrl(raw);
    if (!url.startsWith(DOCS_PREFIX)) continue;
    const slug = url.slice(DOCS_PREFIX.length);
    if (slug.includes("/") || NOT_FEATURES.has(slug)) continue;
    pages.set(url, { title, url });
  }
  return [...pages.values()];
}

/**
 * Doc pages that no feature lists in its docUrls, leaving out `skip`: slugs of pages reviewed
 * as not being a feature (guides, references, troubleshooting).
 */
export function uncoveredPages(
  pages: readonly DocPage[],
  features: readonly Feature[],
  skip: readonly string[] = [],
): DocPage[] {
  const covered = new Set(features.flatMap((f) => f.docUrls.map(normalizeDocUrl)));
  const skipped = new Set(skip.map((slug) => `${DOCS_PREFIX}${slug}`));
  return pages.filter((p) => !covered.has(p.url) && !skipped.has(p.url));
}

/** JSON with sorted keys, so key order never counts as a change. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

/** Most doc pages a run may add to content/not-features.json. */
export const NOT_FEATURES_PER_RUN = 40;

export interface RunCheck {
  errors: string[];
  newFeatures: string[];
}

/**
 * Compares content before and after a feature bot run. The bot may only add features (at most
 * `limit`, documented on code.claude.com), add draft demos for them, link summary items to
 * them, place them in a section, add doc pages to existing features, and list pages that
 * aren't features. Anything else is an
 * error, and the workflow then drops the run.
 */
export function checkFeatureRun(before: Content, after: Content, limit: number): RunCheck {
  const errors: string[] = [];
  const unchanged = <T>(
    name: string,
    a: readonly T[],
    b: readonly T[],
    key: (x: T) => string,
    allowed: (prev: T, next: T) => boolean = (prev, next) => canonical(prev) === canonical(next),
  ) => {
    const old = new Map(a.map((x) => [key(x), x]));
    const added: T[] = [];
    const seen = new Set<string>();
    for (const x of b) {
      const k = key(x);
      seen.add(k);
      const prev = old.get(k);
      if (prev === undefined) added.push(x);
      else if (!allowed(prev, x)) errors.push(`${name} ${k} was changed`);
    }
    for (const k of old.keys()) if (!seen.has(k)) errors.push(`${name} ${k} was removed`);
    return added;
  };

  unchanged("release", before.releases, after.releases, (r) => r.version);
  // An existing feature may only gain doc pages (more pages about the same feature).
  const onlyNewDocs = (prev: Feature, next: Feature) => {
    const { docUrls: a, ...restA } = prev;
    const { docUrls: b, ...restB } = next;
    return (
      canonical(restA) === canonical(restB) &&
      a.every((u, n) => b[n] === u) &&
      b.slice(a.length).every((u) => u.startsWith(DOCS_PREFIX))
    );
  };
  const added = unchanged("feature", before.features, after.features, (f) => f.id, onlyNewDocs);
  const newFeatures = added.map((f) => f.id);
  const fresh = new Set(newFeatures);
  if (added.length > limit) errors.push(`${added.length} new features; at most ${limit} per run`);
  for (const f of added) {
    for (const url of f.docUrls) {
      if (!url.startsWith(DOCS_PREFIX)) errors.push(`feature ${f.id} cites ${url}`);
    }
  }

  for (const d of unchanged("demo", before.demos, after.demos, (d) => d.featureId)) {
    if (!fresh.has(d.featureId)) errors.push(`demo ${d.featureId} is not for a new feature`);
    if (d.status !== "draft") errors.push(`demo ${d.featureId} must stay draft`);
  }

  const oldSummaries = new Map(before.summaries.map((s) => [s.version, s]));
  const versions = new Set<string>();
  for (const s of after.summaries) {
    versions.add(s.version);
    const old = oldSummaries.get(s.version);
    if (!old) {
      errors.push(`summary ${s.version} was added`);
      continue;
    }
    const { classifications: oldC, ...oldRest } = old;
    const { classifications: newC, ...newRest } = s;
    if (canonical(oldRest) !== canonical(newRest)) {
      errors.push(`summary ${s.version}: only feature links may change`);
    }
    const ids = new Set([...Object.keys(oldC), ...Object.keys(newC)]);
    for (const id of ids) {
      const a = oldC[id];
      const b = newC[id];
      if (!a || !b) {
        errors.push(`summary ${s.version}: classification ${id} was added or removed`);
        continue;
      }
      const gained = b.featureIds.filter((f) => !a.featureIds.includes(f));
      const kept = a.featureIds.every((f) => b.featureIds.includes(f));
      const { featureIds: _a, noFeature: aNo, ...aRest } = a;
      const { featureIds: _b, noFeature: bNo, ...bRest } = b;
      if (
        !kept ||
        gained.some((f) => !fresh.has(f)) ||
        canonical(aRest) !== canonical(bRest) ||
        (bNo && !aNo) ||
        (aNo && !bNo && gained.length === 0)
      ) {
        errors.push(`summary ${s.version}: ${id} may only gain links to new features`);
      }
    }
  }
  for (const v of oldSummaries.keys()) {
    if (!versions.has(v)) errors.push(`summary ${v} was removed`);
  }

  // The list of pages that aren't features may only grow, a little at a time.
  const grown = after.notFeatures.slice(before.notFeatures.length);
  if (before.notFeatures.some((slug, n) => after.notFeatures[n] !== slug)) {
    errors.push("not-features.json may only gain entries at its end");
  } else if (grown.length > NOT_FEATURES_PER_RUN) {
    errors.push(
      `${grown.length} pages added to not-features.json; at most ${NOT_FEATURES_PER_RUN}`,
    );
  }

  // Sections may only gain the new features.
  const withoutNew = after.sections.map((s) => ({
    ...s,
    featureIds: s.featureIds.filter((id) => !fresh.has(id)),
  }));
  if (canonical(withoutNew) !== canonical(before.sections)) {
    errors.push("sections may only gain new features");
  }

  return { errors, newFeatures };
}

/** Markdown for the pull request description: our own words, as published. */
export function describeFeature(feature: Feature, demo?: Demo): string {
  const lines = [
    `### ${feature.name} (\`${feature.id}\`, ${feature.area})`,
    "",
    feature.summary,
    "",
    feature.what,
    "",
    "**Impact**",
    ...feature.impact.map((i) => `- **${i.title}:** ${i.detail}`),
    "",
    "**How it works**",
    ...feature.howItWorks.map((s, n) => `${n + 1}. ${s}`),
    "",
    "**History**",
    ...feature.events.map((e) => `- ${e.version} ${e.type}: ${e.note}`),
    "",
    `**Docs:** ${feature.docUrls.join(", ")}`,
  ];
  if (demo) {
    lines.push(
      "",
      `**Demo:** ${demo.title} (${demo.kind}): ${demo.intro}`,
      ...demo.rules.map(
        (r) =>
          `- ${r.when.map((w) => w.equals ?? `/${w.matches}/`).join(" + ")} → **${r.show.title}** (${r.show.outcome}): ${r.show.detail}`,
      ),
      `- Quiz: ${demo.quiz.question} → ${demo.quiz.options[demo.quiz.answerIndex] ?? "?"}`,
    );
  }
  return lines.join("\n");
}

async function loadContent(root: string): Promise<Content> {
  const parse = async <S extends z.ZodType>(
    collection: "releases" | "summaries" | "features" | "demos",
    schema: S,
  ): Promise<z.infer<S>[]> =>
    (await readCollection(root, collection)).map((f) => {
      const r = schema.safeParse(f.data);
      if (!r.success) throw new Error(`${f.path} does not match its schema`);
      return r.data;
    });
  return {
    releases: await parse("releases", Release),
    summaries: await parse("summaries", ReleaseSummary),
    features: await parse("features", Feature),
    demos: await parse("demos", Demo),
    sections: Sections.parse(JSON.parse(await readFile(join(root, "sections.json"), "utf8"))),
    notFeatures: NotFeaturePages.parse(
      JSON.parse(await readFile(join(root, "not-features.json"), "utf8")),
    ),
  };
}

async function fetchDocPages(): Promise<DocPage[]> {
  const res = await fetch(config.docsIndexUrl);
  if (!res.ok) throw new Error(`${config.docsIndexUrl}: ${res.status} ${res.statusText}`);
  return docPages(await res.text());
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { content: { type: "string", default: "../content" } },
  });
  const [command, ...args] = positionals;
  const root = values.content;
  if (command === "pending") {
    const { releases, summaries } = await loadContent(root);
    const list = unlinkedAdditions(releases, summaries);
    for (const a of list) console.log(`${a.version}  ${a.itemId}`);
    console.log(`${list.length} added item(s) link no feature`);
  } else if (command === "uncovered") {
    const { features, notFeatures } = await loadContent(root);
    const list = uncoveredPages(await fetchDocPages(), features, notFeatures);
    for (const p of list) console.log(`${p.url}  ${p.title}`);
    console.log(`${list.length} doc page(s) no feature cites`);
  } else if (command === "check" && (args[0] ?? process.env.BASE_CONTENT)) {
    // pnpm runs this from pipeline/; INIT_CWD is where the command was typed. The feature bot
    // runs it without an argument: the workflow sets BASE_CONTENT.
    const dir = args[0] ?? process.env.BASE_CONTENT ?? "";
    const base = await loadContent(resolve(process.env.INIT_CWD ?? process.cwd(), dir));
    if (base.releases.length === 0) throw new Error(`${dir} holds no content`);
    const result = checkFeatureRun(base, await loadContent(root), config.featureBatchSize);
    for (const e of result.errors) console.log(`✗ ${e}`);
    console.log(`new features: ${result.newFeatures.join(" ") || "none"}`);
    if (result.errors.length > 0) process.exitCode = 1;
  } else if (command === "approve-demos" && args.length > 0) {
    // The workflow's step after its checks: merging the pull request is the approval (ADR 0020).
    for (const id of args) {
      const path = join(root, "demos", `${id}.json`);
      const demo = Demo.parse(JSON.parse(await readFile(path, "utf8")));
      await writeFile(path, `${JSON.stringify({ ...demo, status: "approved" }, null, 2)}\n`);
      console.log(`${id}: demo approved`);
    }
  } else if (command === "describe" && args.length > 0) {
    const { features, demos } = await loadContent(root);
    const parts = args.map((id) => {
      const feature = features.find((f) => f.id === id);
      if (!feature) throw new Error(`no feature ${id}`);
      return describeFeature(
        feature,
        demos.find((d) => d.featureId === id),
      );
    });
    console.log(parts.join("\n\n"));
  } else {
    console.error(
      "usage: pnpm features pending | uncovered | check [base content dir] | approve-demos <feature id...> | describe <feature id...>",
    );
    process.exitCode = 2;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
