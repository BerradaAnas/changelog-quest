import { z } from "zod";
import { Slug } from "./common.ts";

/**
 * content/sections.json — feature navigation, grouped like the sections of the official
 * Claude Code docs. Every feature appears in exactly one section (checked by `pnpm validate`);
 * the order is the sidebar order and the previous/next order on feature pages.
 */
export const Section = z.strictObject({
  id: Slug,
  label: z.string().min(1),
  blurb: z.string().min(1),
  featureIds: z.array(Slug),
});
export type Section = z.infer<typeof Section>;

export const Sections = z.array(Section).min(1);
export type Sections = z.infer<typeof Sections>;
