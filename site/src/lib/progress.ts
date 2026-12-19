import type { LocalProgress } from "@cq/schemas";

/**
 * Visitor progress in localStorage (conception.md 4.5, ADR 0021). Hand-validated here so the
 * browser bundle does not carry Zod; a test keeps this in step with the `LocalProgress` schema.
 */

export const PROGRESS_KEY = "changelog-quest:progress";
export const THEMES = ["system", "light", "dark"] as const;
export const MAX_READ = 2000;
export const MAX_WEEKS = 52;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const WEEK = /^\d{4}-W\d{2}$/;

export const emptyProgress = (): LocalProgress => ({
  v: 2,
  tried: [],
  read: [],
  weeks: [],
  theme: "system",
});

const isReadId = (s: string) => SLUG.test(s) || VERSION.test(s);

/** Valid, unique strings of a stored array, the newest `max` kept. */
function strings(value: unknown, valid: (s: string) => boolean, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const kept = value.filter((t): t is string => typeof t === "string" && valid(t));
  return [...new Set(kept)].slice(-max);
}

/**
 * Parses stored text. Version 1 (tried, quiz, theme) is migrated: its quiz answers are dropped,
 * since the site no longer shows quizzes. Anything unreadable or of another shape starts fresh.
 */
export function parseProgress(text: string | null): LocalProgress {
  if (!text) return emptyProgress();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return emptyProgress();
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return emptyProgress();
  const d = data as Record<string, unknown>;
  if ((d.v !== 1 && d.v !== 2) || !Array.isArray(d.tried)) return emptyProgress();
  const theme = THEMES.find((t) => t === d.theme) ?? "system";
  const tried = strings(d.tried, (t) => SLUG.test(t), MAX_READ);
  if (d.v === 1) return { ...emptyProgress(), tried, theme };
  const read = strings(d.read, isReadId, MAX_READ);
  const weeks = strings(d.weeks, (w) => WEEK.test(w), Number.POSITIVE_INFINITY)
    .sort()
    .slice(-MAX_WEEKS);
  return { v: 2, tried, read, weeks, theme };
}

export const markTried = (p: LocalProgress, featureId: string): LocalProgress =>
  p.tried.includes(featureId) ? p : { ...p, tried: [...p.tried, featureId] };

/** Clears everything the game counts; the theme choice is kept. */
export const resetProgress = (p: LocalProgress): LocalProgress => ({
  ...emptyProgress(),
  theme: p.theme,
});

export const nextTheme = (theme: LocalProgress["theme"]): LocalProgress["theme"] =>
  THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length] ?? "system";

/**
 * Save codes (ADR 0021): progress copied as text, to carry it to another browser or keep a
 * backup, with no account and no server. A code is "CQ1-" and base64url JSON of the facts.
 */
const CODE_PREFIX = "CQ1-";
export const MAX_CODE_LENGTH = 100_000;

export function encodeProgress(p: LocalProgress): string {
  const json = JSON.stringify({ t: p.tried, r: p.read, w: p.weeks });
  return CODE_PREFIX + btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Reads a save code; null when it isn't one. The content is validated like stored progress. */
export function decodeProgress(code: string): LocalProgress | null {
  const text = code.replace(/\s+/g, "");
  if (!text.startsWith(CODE_PREFIX) || text.length > MAX_CODE_LENGTH) return null;
  const body = text.slice(CODE_PREFIX.length);
  if (!/^[A-Za-z0-9_-]+$/.test(body)) return null;
  let data: unknown;
  try {
    data = JSON.parse(atob(body.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const d = data as Record<string, unknown>;
  if (!Array.isArray(d.t)) return null;
  return parseProgress(JSON.stringify({ v: 2, tried: d.t, read: d.r, weeks: d.w }));
}

/** Combines two progress records without losing anything; `into`'s theme is kept. */
export function mergeProgress(into: LocalProgress, from: LocalProgress): LocalProgress {
  const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];
  return parseProgress(
    JSON.stringify({
      ...into,
      tried: union(into.tried, from.tried),
      read: union(into.read, from.read),
      weeks: union(into.weeks, from.weeks),
    }),
  );
}
