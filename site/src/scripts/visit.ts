import { recordVisit } from "../lib/game.ts";
import { readCatalog, showGain, showPill } from "./quest-state.ts";
import { loadProgress, saveProgress, storageAvailable } from "./store.ts";

/**
 * Runs on every page: records this week's visit and the page read (`data-read-id` on <main>),
 * then shows the header pill. Nothing leaves the browser (ADR 0021).
 */
if (storageAvailable()) {
  const catalog = readCatalog();
  const before = loadProgress();
  const readId = document.querySelector<HTMLElement>("main[data-read-id]")?.dataset.readId;
  const after = recordVisit(before, { readId, now: new Date() });
  if (after !== before) saveProgress(after);
  // Ask the browser not to clear site storage on its own (some clear it after weeks unused).
  navigator.storage?.persist?.().catch(() => undefined);
  showPill(after, catalog);
  showGain(before, after, catalog);
}
