import { badgesOf, bestStreakOf, levelOf, streakOf, xpOf } from "../lib/game.ts";
import { resetProgress } from "../lib/progress.ts";
import { readCatalog, showPill } from "./quest-state.ts";
import { loadProgress, saveProgress, storageAvailable } from "./store.ts";

/** Fills the /quest/ page from local progress (ADR 0021). Text only, via textContent. */
const root = document.querySelector<HTMLElement>("[data-quest]");
const blocked = document.querySelector<HTMLElement>("[data-quest-blocked]");
const catalog = readCatalog();

const setText = (selector: string, text: string) => {
  const node = root?.querySelector<HTMLElement>(selector);
  if (node) node.textContent = text;
};
const weeks = (n: number) => (n === 1 ? "1 week" : `${n} weeks`);

function render() {
  if (!root) return;
  const progress = loadProgress();
  const xp = xpOf(progress, catalog);
  const level = levelOf(xp);
  setText("[data-quest-level-number]", String(level.number));
  setText("[data-quest-level-name]", level.name);
  setText(
    "[data-quest-xp-text]",
    level.next === undefined
      ? `${xp} XP · top level reached`
      : `${xp} XP · ${level.next - xp} XP to level ${level.number + 1}`,
  );
  const bar = root.querySelector<HTMLProgressElement>("[data-quest-xp]");
  if (bar) {
    const span = (level.next ?? xp) - level.min;
    bar.max = Math.max(span, 1);
    bar.value = level.next === undefined ? bar.max : xp - level.min;
  }
  const streak = streakOf(progress.weeks, new Date());
  const best = bestStreakOf(progress.weeks);
  setText(
    "[data-quest-streak]",
    `Weekly streak: ${weeks(streak)}${best > streak ? ` · best ${weeks(best)}` : ""}`,
  );

  const earned = badgesOf(progress, catalog);
  for (const card of root.querySelectorAll<HTMLElement>("[data-badge]")) {
    const has = earned.has(card.dataset.badge ?? "");
    card.classList.toggle("earned", has);
    const state = card.querySelector<HTMLElement>("[data-badge-state]");
    if (state) state.textContent = has ? "Earned" : "Locked";
  }

  const tried = new Set(progress.tried);
  for (const s of catalog.sections) {
    const done = s.demoIds.filter((id) => tried.has(id)).length;
    setText(`[data-section-count="${s.id}"]`, `${done} of ${s.demoIds.length} tried`);
  }
  for (const badge of root.querySelectorAll<HTMLElement>("[data-progress-for]")) {
    const has = tried.has(badge.dataset.progressFor ?? "");
    badge.textContent = has ? "Tried" : "";
    badge.hidden = !has;
  }
  showPill(progress, catalog);
}

if (root && storageAvailable()) {
  render();
  root.hidden = false;
  root.querySelector("[data-quest-reset]")?.addEventListener("click", () => {
    if (!window.confirm("Reset your quest progress in this browser?")) return;
    saveProgress(resetProgress(loadProgress()));
    render();
  });
} else if (blocked) {
  blocked.hidden = false;
}
