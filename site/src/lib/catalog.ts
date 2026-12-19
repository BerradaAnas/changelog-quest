import { compareVersions } from "@cq/schemas";
import { demos, featureById, includeDrafts, releases } from "./content";
import type { Catalog } from "./game";
import { SECTIONS } from "./sections";

/** The site as the quest sees it (ADR 0021): sections with published demos, newest release. */
export const catalog: Catalog = {
  sections: SECTIONS.map((s) => ({
    id: s.id,
    label: s.label,
    demoIds: s.featureIds.filter((id) => {
      const demo = demos.get(id);
      return featureById.has(id) && demo && (demo.status === "approved" || includeDrafts);
    }),
  })),
  newest:
    [...releases]
      .map((r) => r.version)
      .sort(compareVersions)
      .at(-1) ?? "0.0.0",
};
