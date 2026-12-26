import type { LocalProgress } from "@cq/schemas";
import { MAX_READ, MAX_WEEKS } from "./progress.ts";

/**
 * The quest (ADR 0021): XP, levels, badges and a weekly streak, all derived in the browser from
 * the facts in `LocalProgress`. Nothing here is stored, so the rules can change freely.
 */

/** What the rules need to know about the site, built once per page at build time. */
export interface Catalog {
  /** Sections in sidebar order with the features that have a published demo. */
  sections: { id: string; label: string; demoIds: string[] }[];
  /** Newest release version. */
  newest: string;
}

export const XP = { release: 5, feature: 10, demo: 25, section: 50 } as const;

export const LEVELS = [
  { name: "Newcomer", min: 0 },
  { name: "Explorer", min: 100 },
  { name: "Regular", min: 300 },
  { name: "Power user", min: 700 },
  { name: "Expert", min: 1400 },
] as const;

const VERSION = /^\d+\.\d+\.\d+/;
export const isRelease = (readId: string) => VERSION.test(readId);

const demoIds = (catalog: Catalog) => new Set(catalog.sections.flatMap((s) => s.demoIds));
const sectionDone = (s: Catalog["sections"][number], tried: ReadonlySet<string>) =>
  s.demoIds.length > 0 && s.demoIds.every((id) => tried.has(id));

export function xpOf(p: LocalProgress, catalog: Catalog): number {
  const tried = new Set(p.tried);
  const reads = p.read.reduce((n, id) => n + (isRelease(id) ? XP.release : XP.feature), 0);
  const demos = [...demoIds(catalog)].filter((id) => tried.has(id)).length * XP.demo;
  const sections = catalog.sections.filter((s) => sectionDone(s, tried)).length * XP.section;
  return reads + demos + sections;
}

export interface Level {
  /** 1-based. */
  number: number;
  name: string;
  min: number;
  /** XP needed for the next level; undefined at the top. */
  next?: number;
}

export function levelOf(xp: number): Level {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= (LEVELS[i + 1]?.min ?? Number.POSITIVE_INFINITY)) i++;
  const level = LEVELS[i] ?? LEVELS[0];
  return { number: i + 1, name: level.name, min: level.min, next: LEVELS[i + 1]?.min };
}

/** ISO 8601 week of a date in UTC, e.g. "2026-W51". */
export function isoWeek(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day); // Thursday decides the year
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

const WEEK_MS = 7 * 86_400_000;

/** Consecutive weeks with a visit, ending this week or last week; 0 otherwise. */
export function streakOf(weeks: readonly string[], now: Date): number {
  const seen = new Set(weeks);
  let t = now.getTime();
  if (!seen.has(isoWeek(now))) t -= WEEK_MS;
  let n = 0;
  while (seen.has(isoWeek(new Date(t)))) {
    n++;
    t -= WEEK_MS;
  }
  return n;
}

/** Longest run of consecutive weeks ever recorded (of the 52 kept). */
export function bestStreakOf(weeks: readonly string[]): number {
  const seen = new Set(weeks);
  let best = 0;
  for (const week of seen) {
    const start = weekStart(week);
    if (start === undefined || seen.has(isoWeek(new Date(start - WEEK_MS)))) continue;
    let n = 0;
    while (seen.has(isoWeek(new Date(start + n * WEEK_MS)))) n++;
    best = Math.max(best, n);
  }
  return best;
}

/** Monday of an ISO week, in ms since the epoch. */
function weekStart(week: string): number | undefined {
  const m = /^(\d{4})-W(\d{2})$/.exec(week);
  if (!m) return undefined;
  const jan4 = Date.UTC(Number(m[1]), 0, 4);
  const jan4Day = new Date(jan4).getUTCDay() || 7;
  return jan4 - (jan4Day - 1) * 86_400_000 + (Number(m[2]) - 1) * WEEK_MS;
}

/** The next example to try: finish a started section first, then follow the sidebar order. */
export function nextDemoOf(p: LocalProgress, catalog: Catalog): string | undefined {
  const tried = new Set(p.tried);
  const open = catalog.sections.filter((s) => s.demoIds.some((id) => !tried.has(id)));
  const section = open.find((s) => s.demoIds.some((id) => tried.has(id))) ?? open[0];
  return section?.demoIds.find((id) => !tried.has(id));
}

export interface Badge {
  id: string;
  name: string;
  description: string;
}

export const STREAKS = [4, 12] as const;

/** Every badge there is, in display order. */
export function badgeList(catalog: Catalog): Badge[] {
  return [
    { id: "first-demo", name: "First steps", description: "Run your first hands-on example." },
    ...catalog.sections
      .filter((s) => s.demoIds.length > 0)
      .map((s) => ({
        id: `section-${s.id}`,
        name: `${s.label} complete`,
        description: `Try every example in ${s.label}.`,
      })),
    { id: "all-demos", name: "Completionist", description: "Try every hands-on example." },
    { id: "up-to-date", name: "Up to date", description: "Read the newest release." },
    ...STREAKS.map((n) => ({
      id: `streak-${n}`,
      name: `${n}-week streak`,
      description: `Visit ${n} weeks in a row.`,
    })),
  ];
}

/** Ids of the badges earned. */
export function badgesOf(p: LocalProgress, catalog: Catalog): Set<string> {
  const tried = new Set(p.tried);
  const all = [...demoIds(catalog)];
  const earned = new Set<string>();
  if (all.some((id) => tried.has(id))) earned.add("first-demo");
  for (const s of catalog.sections) if (sectionDone(s, tried)) earned.add(`section-${s.id}`);
  if (all.length > 0 && all.every((id) => tried.has(id))) earned.add("all-demos");
  if (p.read.includes(catalog.newest)) earned.add("up-to-date");
  const best = bestStreakOf(p.weeks);
  for (const n of STREAKS) if (best >= n) earned.add(`streak-${n}`);
  return earned;
}

/** Records this week's visit and, when given, the page read. Returns `p` if nothing changed. */
export function recordVisit(
  p: LocalProgress,
  { readId, now }: { readId?: string; now: Date },
): LocalProgress {
  const week = isoWeek(now);
  const newWeek = !p.weeks.includes(week);
  const newRead = readId !== undefined && readId !== "" && !p.read.includes(readId);
  if (!newWeek && !newRead) return p;
  return {
    ...p,
    weeks: newWeek ? [...p.weeks, week].sort().slice(-MAX_WEEKS) : p.weeks,
    read: newRead ? [...p.read, readId].slice(-MAX_READ) : p.read,
  };
}
