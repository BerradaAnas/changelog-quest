/** Feature pages: opens the example from "#try" links and keeps the side lists in step. */

const openExample = () => {
  if (location.hash !== "#try") return;
  const demo = document.querySelector<HTMLDetailsElement>("#try details.demo");
  if (demo) demo.open = true;
};
openExample();
window.addEventListener("hashchange", openExample);
// A second click on the same link changes no hash, so it is handled here.
for (const link of document.querySelectorAll('a[href="#try"]')) {
  link.addEventListener("click", () => setTimeout(openExample));
}

// The sidebar is long: start it at the current feature.
const sidebar = document.querySelector<HTMLElement>(".doc-nav");
const current = sidebar?.querySelector<HTMLElement>('.doc-nav-desktop [aria-current="page"]');
if (sidebar && current) {
  const offset = current.getBoundingClientRect().top - sidebar.getBoundingClientRect().top;
  sidebar.scrollTop = offset - sidebar.clientHeight / 3;
}

// "On this page" marks the section being read.
const links = [...document.querySelectorAll<HTMLAnchorElement>(".doc-toc a")];
const targets = links.map((a) => document.getElementById(a.hash.slice(1)));
const mark = () => {
  let active = 0;
  targets.forEach((t, i) => {
    if (t && t.getBoundingClientRect().top < 160) active = i;
  });
  const end = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
  if (end && window.scrollY > 0) active = links.length - 1;
  links.forEach((a, i) => {
    if (i === active) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  });
};
if (links.length > 0) {
  let queued = false;
  window.addEventListener(
    "scroll",
    () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        mark();
      });
    },
    { passive: true },
  );
  mark();
}
