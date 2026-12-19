import { z } from "zod";
import { Slug, Version } from "./common.ts";

export const LOCAL_PROGRESS_KEY = "changelog-quest:progress";

/** ISO week of a visit, e.g. "2026-W51". */
export const IsoWeek = z.string().regex(/^\d{4}-W\d{2}$/, "not an ISO week");

/**
 * Visitor progress, stored only in localStorage (ADR 0021). Only facts are stored; XP, levels
 * and badges are derived from them. Bump `v` and migrate on shape changes.
 */
export const LocalProgress = z.strictObject({
  v: z.literal(2),
  /** Features whose demo the visitor ran. */
  tried: z.array(Slug),
  /** Feature ids and release versions whose page the visitor opened. */
  read: z.array(z.union([Slug, Version])),
  /** Weeks with a visit, oldest first, at most 52. */
  weeks: z.array(IsoWeek),
  theme: z.enum(["system", "light", "dark"]),
});
export type LocalProgress = z.infer<typeof LocalProgress>;

export const emptyProgress = (): LocalProgress => ({
  v: 2,
  tried: [],
  read: [],
  weeks: [],
  theme: "system",
});
