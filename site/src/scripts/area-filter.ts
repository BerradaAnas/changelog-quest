/**
 * Filters feature cards by area (the card colours). Without JavaScript every card shows and a
 * static colour key explains the colours instead.
 */
const filter = document.querySelector<HTMLElement>("[data-area-filter]");
if (filter) {
  const buttons = [...filter.querySelectorAll<HTMLButtonElement>("[data-area-choice]")];
  const status = filter.querySelector<HTMLElement>("[data-area-status]");
  const scope = filter.parentElement ?? document;

  const apply = (choice: string) => {
    const hint = buttons.find((b) => b.dataset.areaChoice === choice)?.dataset.hint;
    for (const b of buttons)
      b.setAttribute("aria-pressed", String(b.dataset.areaChoice === choice));
    let shown = 0;
    for (const card of scope.querySelectorAll<HTMLElement>(".feature-card")) {
      const match = choice === "all" || card.dataset.area === choice;
      card.hidden = !match;
      if (match) shown++;
    }
    for (const section of scope.querySelectorAll<HTMLElement>("section.area")) {
      section.hidden = !section.querySelector(".feature-card:not([hidden])");
    }
    if (status) {
      status.textContent =
        choice === "all"
          ? ""
          : `Showing ${shown} ${shown === 1 ? "feature" : "features"}${hint ? `: ${hint}` : ""}`;
    }
  };

  for (const b of buttons) b.addEventListener("click", () => apply(b.dataset.areaChoice ?? "all"));
  filter.hidden = false;
  document.querySelector<HTMLElement>("[data-area-legend]")?.setAttribute("hidden", "");
}
