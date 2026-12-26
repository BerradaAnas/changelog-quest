import { badgesOf, bestStreakOf, levelOf, nextDemoOf, streakOf, xpOf } from "../lib/game.ts";
import { decodeProgress, encodeProgress, mergeProgress, resetProgress } from "../lib/progress.ts";
import { readCatalog, showPill } from "./quest-state.ts";
import { keepStorage, loadProgress, saveProgress, storageAvailable } from "./store.ts";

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

  const cards = root.querySelectorAll("[data-badge]").length;
  setText("[data-badge-count]", `${earned.size} of ${cards} earned`);

  const next = nextDemoOf(progress, catalog);
  const nextRow = root.querySelector<HTMLElement>("[data-quest-next]");
  const nextLink = root.querySelector<HTMLAnchorElement>("[data-quest-next-link]");
  const example = root.querySelector<HTMLAnchorElement>(`[data-example="${next ?? ""}"]`);
  if (nextRow && nextLink) {
    nextRow.hidden = !example;
    if (example) {
      nextLink.href = example.href;
      nextLink.textContent = `Try next: ${example.textContent}`;
    }
  }

  const tried = new Set(progress.tried);
  for (const s of catalog.sections) {
    const done = s.demoIds.filter((id) => tried.has(id)).length;
    const sectionBar = root.querySelector<HTMLProgressElement>(`[data-section-bar="${s.id}"]`);
    if (sectionBar) sectionBar.value = done;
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
  setUpSaveCodes(root);
} else if (blocked) {
  blocked.hidden = false;
}

function setUpSaveCodes(root: HTMLElement) {
  const input = root.querySelector<HTMLTextAreaElement>("[data-save-input]");
  const output = root.querySelector<HTMLTextAreaElement>("[data-save-output]");
  const copyStatus = root.querySelector<HTMLElement>("[data-save-copy-status]");
  const restoreStatus = root.querySelector<HTMLElement>("[data-save-restore-status]");
  const say = (node: HTMLElement | null, text: string) => {
    if (node) node.textContent = text;
  };

  root.querySelector("[data-save-copy]")?.addEventListener("click", async () => {
    const code = encodeProgress(loadProgress());
    keepStorage();
    try {
      await navigator.clipboard.writeText(code);
      say(copyStatus, "Save code copied. Paste it on the quest page of another browser.");
    } catch {
      // Clipboard blocked: show the code so it can be copied by hand.
      if (output) {
        output.value = code;
        output.hidden = false;
        output.select();
      }
      say(copyStatus, "Your browser blocked copying. Copy the code from the box below.");
    }
  });

  root.querySelector("[data-save-restore]")?.addEventListener("click", () => {
    const restored = decodeProgress(input?.value ?? "");
    if (!restored) {
      say(restoreStatus, "That isn't a valid save code. Check that you copied all of it.");
      return;
    }
    const before = loadProgress();
    const after = mergeProgress(before, restored);
    saveProgress(after);
    keepStorage();
    render();
    if (input) input.value = "";
    const gained = xpOf(after, catalog) - xpOf(before, catalog);
    say(
      restoreStatus,
      gained > 0
        ? `Progress restored: +${gained} XP.`
        : "Progress restored. You already had all of it.",
    );
  });
}
