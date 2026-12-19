import { loadProgress } from "./store.ts";

/** Marks feature cards the visitor has tried or read, and releases they have read. */
const progress = loadProgress();
const show = (badge: HTMLElement, label: string) => {
  if (!label) return;
  badge.textContent = label;
  badge.hidden = false;
};
for (const badge of document.querySelectorAll<HTMLElement>("[data-progress-for]")) {
  const id = badge.dataset.progressFor ?? "";
  show(badge, progress.tried.includes(id) ? "Tried" : progress.read.includes(id) ? "Read" : "");
}
for (const badge of document.querySelectorAll<HTMLElement>("[data-read-for]")) {
  show(badge, progress.read.includes(badge.dataset.readFor ?? "") ? "Read" : "");
}
