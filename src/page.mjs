// The parts of the page that have to work even when the scene cannot start: the menu, copying the address and the dates.
const $ = (i) => document.getElementById(i),
  root = document.documentElement;
// If anything goes wrong while the scene runs, whoever notices calls trouble.then() and the plain page takes over.
export const trouble = { then: null };
// If it never starts at all, the page at least gets its normal colours. Errors of other scripts change nothing else.
addEventListener("error", () => root.classList.remove("boot"));
let from = 0,
  eat = false;
const open_ = () => $("menu").getAttribute("aria-expanded") === "true",
  outside = (e) => open_() && !e.target.closest?.("header");
export const menu = (open) => {
  $("menu").setAttribute("aria-expanded", open);
  $("panel").classList.toggle("open", open);
  from = scrollY;
};
$("menu").onclick = () => menu(!open_());
// Scrolling on, tabbing on or tapping next to it closes the menu, and such a tap does nothing else.
addEventListener(
  "pointerdown",
  (e) => {
    eat = outside(e);
    if (!eat) return;
    menu(false);
    e.stopPropagation();
  },
  true,
);
addEventListener(
  "click",
  (e) => {
    if (eat && e.detail) {
      e.preventDefault();
      e.stopPropagation();
    }
    eat = false;
  },
  true,
);
addEventListener("focusin", (e) => outside(e) && menu(false));
addEventListener(
  "scroll",
  () => open_() && Math.abs(scrollY - from) > 30 && menu(false),
  { passive: true },
);
$("panel").onclick = (e) => e.target.tagName === "A" && menu(false);
addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !open_()) return;
  menu(false);
  $("menu").focus();
});
let gone = 0;
// Whoever goes on has read it.
const hush = () => $("say").classList.remove("on");
addEventListener("hashchange", hush);
$("plain").addEventListener("click", hush);
$("copy").hidden = false;
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText("jakecast@hawaii.edu");
    $("say").textContent = "Email copied.";
    document.dispatchEvent(new Event("copied"));
  } catch {
    $("say").textContent = "Copy unavailable. Use the email link.";
  }
  $("say").classList.add("on");
  clearTimeout(gone);
  gone = setTimeout(hush, 2600);
};

// The text page: the menu marks the chapter on screen. The scene does this itself.
const chapters = [...$("panel").querySelectorAll('nav a[href^="#"]')].map(
  (a) => [a, $(a.hash.slice(1))],
);
export const whereabouts = () => {
  if (root.classList.contains("live")) return;
  const end = scrollY + innerHeight >= root.scrollHeight - 4,
    here = chapters
      .filter(
        ([, s]) => end || s.getBoundingClientRect().top < innerHeight * 0.4,
      )
      .at(-1);
  for (const c of chapters)
    if (c === here) c[0].setAttribute("aria-current", "true");
    else c[0].removeAttribute("aria-current");
};
let due = 0;
for (const e of ["scroll", "resize"])
  addEventListener(
    e,
    () => {
      cancelAnimationFrame(due);
      due = requestAnimationFrame(whereabouts);
    },
    { passive: true },
  );
whereabouts();

// Dates that would go stale if they were typed in.
{
  const now = new Date(),
    months = (y, m) => (now.getFullYear() - y) * 12 + now.getMonth() - m,
    held = months(2025, 9),
    say = (n, unit) => `${n}\u00a0${unit}${n === 1 ? "" : "s"}`,
    years = Math.floor(held / 12);
  if (held > 0)
    $("tenure").textContent =
      ` (${[years && say(years, "year"), held % 12 && say(held % 12, "month")].filter(Boolean).join(", ")})`;
}
