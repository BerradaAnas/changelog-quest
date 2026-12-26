/**
 * Filters feature cards by area (the card colours) and, where the page has the box, by text.
 * Without JavaScript every card shows and a static colour key explains the colours instead.
 */
const filter = document.querySelector<HTMLElement>("[data-area-filter]");
if (filter) {
  const buttons = [...filter.querySelectorAll<HTMLButtonElement>("[data-area-choice]")];
  const status = filter.querySelector<HTMLElement>("[data-area-status]");
  const find = filter.querySelector<HTMLInputElement>("[data-find]");
  const scope = filter.parentElement ?? document.body;
  let choice = "all";

  const apply = () => {
    const query = find?.value.trim() ?? "";
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    // A filtered list shows every match, including cards behind "Show more".
    scope.toggleAttribute("data-filtered", choice !== "all" || words.length > 0);
    // A new feature is listed twice (under "New features" and in its section): count it once.
    const shown = new Set<string>();
    for (const card of scope.querySelectorAll<HTMLElement>("[data-area-item]")) {
      const text = card.textContent?.toLowerCase() ?? "";
      const match =
        (choice === "all" || card.dataset.area === choice) && words.every((w) => text.includes(w));
      card.hidden = !match;
      if (match) shown.add(card.dataset.areaItem ?? "");
    }
    for (const section of scope.querySelectorAll<HTMLElement>("section.area")) {
      const repeats = words.length > 0 && section.classList.contains("new-features");
      section.hidden = repeats || !section.querySelector("[data-area-item]:not([hidden])");
    }
    if (!status) return;
    const count = `${shown.size} ${shown.size === 1 ? "feature" : "features"}`;
    const hint = buttons.find((b) => b.dataset.areaChoice === choice)?.dataset.hint;
    if (words.length > 0) {
      status.textContent =
        shown.size === 0
          ? `No feature matches "${query}". Try another word, or All.`
          : `${count} for "${query}"`;
    } else {
      status.textContent = choice === "all" ? "" : `Showing ${count}${hint ? `: ${hint}` : ""}`;
    }
  };

  for (const b of buttons) {
    b.addEventListener("click", () => {
      choice = b.dataset.areaChoice ?? "all";
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === b));
      apply();
    });
  }
  find?.addEventListener("input", apply);
  filter.hidden = false;
  document.querySelector<HTMLElement>("[data-area-legend]")?.setAttribute("hidden", "");
}
