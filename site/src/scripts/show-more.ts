/**
 * Opens and closes the rest of a feature section. The stylesheet hides the extra cards only when
 * scripts run (`.js`, set by theme.js), so without JavaScript every card shows.
 */
for (const button of document.querySelectorAll<HTMLButtonElement>("[data-show-more]")) {
  button.addEventListener("click", () => {
    const section = button.closest<HTMLElement>("section.area");
    if (!section) return;
    const open = section.toggleAttribute("data-expanded");
    button.setAttribute("aria-expanded", String(open));
    button.textContent = open ? "Show fewer" : (button.dataset.moreLabel ?? "Show more");
    // Closing pulls the button up the page: keep it in view.
    if (!open) button.scrollIntoView({ block: "nearest" });
  });
}
