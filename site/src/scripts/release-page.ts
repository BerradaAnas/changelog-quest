/** Release pages: a jump link also opens its list when it is closed. */
const openTarget = () => {
  const target = document.getElementById(location.hash.slice(1));
  if (target instanceof HTMLDetailsElement) target.open = true;
};
openTarget();
window.addEventListener("hashchange", openTarget);
// A second click on the same link changes no hash, so it is handled here.
for (const link of document.querySelectorAll(".jump a")) {
  link.addEventListener("click", () => setTimeout(openTarget));
}
