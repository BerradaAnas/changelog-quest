import { readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkSummary,
  configPreviewPlaceholders,
  Demo,
  Feature,
  IngestRun,
  type Issue,
  NotFeaturePages,
  outcomePlaceholders,
  Release,
  ReleaseSummary,
  Sections,
} from "@cq/schemas";
import type { z } from "zod";
import { readCollection } from "./content.ts";

export interface FileIssue extends Issue {
  file: string;
}

/**
 * Validates everything under content/: schemas, file names, ids, cross references,
 * and the "nothing lost" coverage rules. Any error fails CI.
 */
export async function validateContent(root: string): Promise<FileIssue[]> {
  const issues: FileIssue[] = [];
  const at = (file: string) => ({
    error: (message: string) => issues.push({ level: "error", file, message }),
    warn: (message: string) => issues.push({ level: "warning", file, message }),
  });

  async function load<S extends z.ZodType>(
    collection: Parameters<typeof readCollection>[1],
    schema: S,
  ) {
    const out: { file: string; key: string; value: z.infer<S> }[] = [];
    for (const f of await readCollection(root, collection)) {
      const file = relative(root, f.path);
      if (f.data instanceof SyntaxError) {
        at(file).error(`invalid JSON: ${f.data.message}`);
        continue;
      }
      const parsed = schema.safeParse(f.data);
      if (!parsed.success) {
        for (const i of parsed.error.issues)
          at(file).error(`${i.path.join(".") || "(root)"}: ${i.message}`);
        continue;
      }
      out.push({ file, key: f.key, value: parsed.data });
    }
    return out;
  }

  const releases = await load("releases", Release);
  const summaries = await load("summaries", ReleaseSummary);
  const features = await load("features", Feature);
  const demos = await load("demos", Demo);
  await load("runs", IngestRun);

  const releaseByVersion = new Map(releases.map((r) => [r.value.version, r.value]));
  const featureIds = new Set(features.map((f) => f.value.id));
  const linkedFeatures = new Map<string, Set<string>>(); // version -> feature ids

  for (const { file, key, value: r } of releases) {
    const { error } = at(file);
    if (key !== r.version) error(`file name must be ${r.version}.json`);
    // Ids and sourceHash are checked against upstream by `pnpm source verify`.
    const ids = new Set<string>();
    r.items.forEach((item, n) => {
      if (item.position !== n)
        error(`item ${item.id} has position ${item.position}, expected ${n}`);
      if (!item.id.startsWith(`${r.version}#`)) error(`item ${item.id} is not from ${r.version}`);
      if (ids.has(item.id)) error(`item ${item.id} appears twice`);
      ids.add(item.id);
    });
  }

  for (const { file, key, value: s } of summaries) {
    const { error, warn } = at(file);
    if (key !== s.version) error(`file name must be ${s.version}.json`);
    const release = releaseByVersion.get(s.version);
    if (!release) {
      error(`no release ${s.version}`);
      continue;
    }
    for (const i of checkSummary(release, s)) (i.level === "error" ? error : warn)(i.message);
    const linked = new Set<string>();
    for (const [id, c] of Object.entries(s.classifications)) {
      for (const f of c.featureIds) {
        if (!featureIds.has(f)) error(`${id} links unknown feature ${f}`);
        linked.add(f);
      }
    }
    linkedFeatures.set(s.version, linked);
  }

  for (const { file, key, value: f } of features) {
    const { error, warn } = at(file);
    if (key !== f.id) error(`file name must be ${f.id}.json`);
    for (const e of f.events) {
      if (!releaseByVersion.has(e.version))
        error(`event ${e.type} references unknown release ${e.version}`);
      const linked = linkedFeatures.get(e.version);
      if (linked && e.noChangelogItem && linked.has(f.id)) {
        warn(
          `${e.type} event in ${e.version} is marked noChangelogItem, but an item links ${f.id}`,
        );
      } else if (linked && !linked.has(f.id) && !e.noChangelogItem) {
        warn(`${e.type} event in ${e.version}, but no item of that release links to ${f.id}`);
      }
    }
  }

  for (const { file, key, value: d } of demos) {
    const { error } = at(file);
    if (key !== d.featureId) error(`file name must be ${d.featureId}.json`);
    if (!featureIds.has(d.featureId)) error(`unknown feature ${d.featureId}`);
    const inputs = new Map(d.inputs.map((i) => [i.id, i]));
    if (d.kind === "choose" && d.inputs.some((i) => !i.options))
      error("choose demos need options on every input");
    d.rules.forEach((rule, n) => {
      for (const c of rule.when) {
        const input = inputs.get(c.input);
        if (!input) {
          error(`rule ${n + 1} uses unknown input ${c.input}`);
          continue;
        }
        if (c.matches !== undefined) {
          try {
            new RegExp(c.matches, "i");
          } catch {
            error(`rule ${n + 1} has an invalid regular expression`);
          }
        }
        if (c.equals !== undefined && input.options && !input.options.includes(c.equals)) {
          error(`rule ${n + 1} expects "${c.equals}", which is not an option of ${c.input}`);
        }
      }
    });
    d.rules.forEach((rule, n) => {
      for (const p of outcomePlaceholders(rule.show)) {
        if (!inputs.has(p)) error(`rule ${n + 1} outcome uses unknown input ${p}`);
      }
    });
    if (d.inputs.some((i) => i.options && i.suggestions)) {
      error("suggestions are for free-text inputs; inputs with options can't have them");
    }
    for (const p of configPreviewPlaceholders(d.configPreview ?? "")) {
      if (!inputs.has(p)) error(`configPreview uses unknown input ${p}`);
    }
  }

  // Feature navigation: every feature in exactly one section (content/sections.json).
  const sections = at("sections.json");
  let sectionData: unknown;
  try {
    sectionData = JSON.parse(await readFile(join(root, "sections.json"), "utf8"));
  } catch (e) {
    sectionData = undefined;
    if (features.length > 0) sections.error(`can't read: ${(e as Error).message}`);
  }
  if (sectionData !== undefined) {
    const parsed = Sections.safeParse(sectionData);
    if (!parsed.success) {
      for (const i of parsed.error.issues)
        sections.error(`${i.path.join(".") || "(root)"}: ${i.message}`);
    } else {
      const placed = new Map<string, number>();
      const sectionIds = new Set<string>();
      for (const s of parsed.data) {
        if (sectionIds.has(s.id)) sections.error(`section ${s.id} appears twice`);
        sectionIds.add(s.id);
        for (const id of s.featureIds) {
          placed.set(id, (placed.get(id) ?? 0) + 1);
          if (!featureIds.has(id)) sections.error(`section ${s.id} lists unknown feature ${id}`);
        }
      }
      for (const id of featureIds) {
        const n = placed.get(id) ?? 0;
        if (n !== 1) sections.error(`feature ${id} is in ${n} sections; it needs exactly one`);
      }
    }
  }

  // Doc pages reviewed as not being features (ADR 0020). Optional file.
  const notFeatures = at("not-features.json");
  let notFeatureData: unknown;
  try {
    notFeatureData = JSON.parse(await readFile(join(root, "not-features.json"), "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") notFeatures.error(`can't read: ${e}`);
  }
  if (notFeatureData !== undefined) {
    const parsed = NotFeaturePages.safeParse(notFeatureData);
    if (!parsed.success) {
      for (const i of parsed.error.issues)
        notFeatures.error(`${i.path.join(".") || "(root)"}: ${i.message}`);
    } else if (new Set(parsed.data).size !== parsed.data.length) {
      notFeatures.error("a page is listed twice");
    }
  }

  return issues;
}

async function main() {
  const root = process.argv[2] ?? "content";
  const issues = await validateContent(root);
  for (const i of issues) console.log(`${i.level === "error" ? "✗" : "!"} ${i.file}: ${i.message}`);
  const errors = issues.filter((i) => i.level === "error").length;
  console.log(`${errors} error(s), ${issues.length - errors} warning(s)`);
  if (errors > 0) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
