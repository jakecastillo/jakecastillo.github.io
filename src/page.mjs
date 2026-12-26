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
$("copy").hidden = false;
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText("jakecast@hawaii.edu");
    $("say").textContent = "Email copied.";
  } catch {
    $("say").textContent = "Copy unavailable. Use the email link.";
  }
  $("say").classList.add("on");
  setTimeout(() => $("say").classList.remove("on"), 2600);
};

// Dates that would go stale if they were typed in.
{
  const now = new Date(),
    months = (y, m) => (now.getFullYear() - y) * 12 + now.getMonth() - m,
    held = months(2025, 9),
    say = (n, unit) => `${n}\u00a0${unit}${n === 1 ? "" : "s"}`,
    years = Math.floor(held / 12);
  $("years").textContent =
    `${Math.floor(months(2020, 0) / 12)}+ years in engineering, since January 2020`;
  if (held > 0)
    $("tenure").textContent =
      ` (${[years && say(years, "year"), held % 12 && say(held % 12, "month")].filter(Boolean).join(", ")})`;
}
