import { type Feature, type Section, Sections } from "@cq/schemas";

import sectionsFile from "../../../content/sections.json";

/**
 * Feature navigation from content/sections.json, grouped like the sections of the official
 * Claude Code docs. `pnpm validate` checks that every feature appears in exactly one section;
 * the order is the sidebar order and the previous/next order on feature pages.
 */
export const SECTIONS: Section[] = Sections.parse(sectionsFile);

/** Sections with their features in sidebar order; unknown ids and empty sections dropped. */
export function featuresBySection<T extends { feature: Feature }>(views: readonly T[]) {
  const byId = new Map(views.map((v) => [v.feature.id, v]));
  return SECTIONS.map((s) => ({
    ...s,
    features: s.featureIds.flatMap((id) => {
      const v = byId.get(id);
      return v ? [v] : [];
    }),
  })).filter((s) => s.features.length > 0);
}

/** The section a feature sits in, and its neighbours in sidebar order. */
export function placeOf(id: string, known: ReadonlySet<string>) {
  const order = SECTIONS.flatMap((s) => s.featureIds).filter((f) => known.has(f));
  const i = order.indexOf(id);
  return {
    section: SECTIONS.find((s) => s.featureIds.includes(id)),
    prev: i > 0 ? order[i - 1] : undefined,
    next: i >= 0 && i < order.length - 1 ? order[i + 1] : undefined,
  };
}
