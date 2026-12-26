import type { LocalProgress } from "@cq/schemas";
import { type Catalog, levelOf, xpOf } from "../lib/game.ts";

/**
 * Shared by the quest scripts (ADR 0021). The catalog comes from the header pill's
 * `data-catalog`, written at build time. Everything is shown with textContent.
 */

const pill = document.querySelector<HTMLAnchorElement>("[data-quest-pill]");

export function readCatalog(): Catalog {
  try {
    const data = JSON.parse(pill?.dataset.catalog ?? "null") as Catalog | null;
    if (data && Array.isArray(data.sections) && typeof data.newest === "string") return data;
  } catch {
    // Fall through to an empty catalog.
  }
  return { sections: [], newest: "" };
}

export function showPill(progress: LocalProgress, catalog: Catalog): void {
  if (!pill) return;
  const xp = xpOf(progress, catalog);
  const level = levelOf(xp);
  const levelText = pill.querySelector<HTMLElement>("[data-quest-pill-level]");
  const xpText = pill.querySelector<HTMLElement>("[data-quest-pill-xp]");
  if (levelText) levelText.textContent = `Lv ${level.number}`;
  if (xpText) xpText.textContent = ` · ${xp} XP`;
  pill.setAttribute("aria-label", `Your quest: level ${level.number}, ${level.name}, ${xp} XP`);
  pill.hidden = false;
}

let timer: ReturnType<typeof setTimeout> | undefined;

/** Announces XP gained, e.g. "+25 XP", and a new level. */
export function showGain(before: LocalProgress, after: LocalProgress, catalog: Catalog): void {
  const gained = xpOf(after, catalog) - xpOf(before, catalog);
  const toast = document.querySelector<HTMLElement>("[data-xp-toast]");
  if (gained <= 0 || !toast) return;
  const from = levelOf(xpOf(before, catalog));
  const to = levelOf(xpOf(after, catalog));
  toast.textContent =
    to.number > from.number ? `+${gained} XP · Level ${to.number}: ${to.name}!` : `+${gained} XP`;
  toast.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => {
    toast.hidden = true;
  }, 3500);
}
