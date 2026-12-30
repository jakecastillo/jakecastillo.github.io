// Flings through the page and proves: whatever starts lifting always finishes, the sign always shows the section you are on, and the page settles once the scrolling stops. A flick leaves out no group of the toolkit, and a trembling hand does not flip the page.
import { comes, finish, launch, screens, visit } from "./page.mjs";
import { FALL } from "../src/motion.mjs";
const b = await launch(),
  bad = [];
// Looks at every rise in every picture. It has to end on the build it began with, whatever is scrolled to meanwhile.
const record = (FALL) => {
  window.cut = [];
  let leg = null,
    to;
  (function look() {
    const { leg: l, f, T } = test.S;
    if (leg && (l !== leg || l.B !== to)) {
      if (T !== to) window.cut.push(`the build of ${to} was cut short`);
      leg = null;
    }
    if (l && !l.kick && f > FALL + 0.001) [leg, to] = [l, l.B];
    requestAnimationFrame(look);
  })();
};
const fling = async (screen, flings) => {
  const p = await visit(b, screens[screen], (e) => bad.push(`${screen}: ${e}`));
  await p.waitForTimeout(1200);
  await p.evaluate(record, FALL);
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (const [name, dy, gap, n] of flings(H)) {
    const say = (t) => bad.push(`${screen} ${name}: ${t}`);
    for (let i = 0; i < n; i++) {
      await p.evaluate((d) => scrollBy(0, d), dy);
      await p.waitForTimeout(gap);
    }
    // The words have to be there long before the build is.
    if (!(await comes(p, () => test.shown(), null, 1500)))
      say("no words after 1.5 s");
    // Asked between two frames, the page may not have noticed the last scroll yet.
    if (
      !(await comes(
        p,
        () => {
          const s = test.here();
          return (
            test.settled() && test.goal.s === s && s.el.classList.contains("on")
          );
        },
        null,
        15000,
      ))
    )
      say("never settled on the section it shows");
    // One more picture, so that the last one has been looked at.
    await p.waitForTimeout(100);
    for (const t of await p.evaluate(() => window.cut.splice(0))) say(t);
  }
};
await Promise.all([
  fling("desktop", (H) => [
    ["very fast down", 1500, 30, Math.ceil(H / 1500) + 2],
    ["very fast up", -1500, 30, Math.ceil(H / 1500) + 2],
    ["back and forth", 900, 120, 6],
    ["and back", -900, 120, 5],
  ]),
  fling("phone", (H) => [
    ["flick down", 1100, 40, Math.ceil(H / 2200)],
    ["flick on", 1100, 40, Math.ceil(H / 2200) + 2],
    ["flick up", -1100, 40, Math.ceil(H / 2200)],
  ]),
]);
const p = await visit(b, screens.desktop, (e) => bad.push(e)),
  // To the first pixels of a section.
  edge = (id) =>
    p.evaluate((id) => {
      const q = test.beats().find((x) => x.s.el.id === id);
      scrollTo(0, Math.ceil(q.from));
    }, id),
  beat = () => p.evaluate(() => test.goal.b.n);
// Resting on a border must not flip the page to and fro.
await edge("delivery");
await p.waitForTimeout(300);
const on = await beat();
for (const d of [-20, 20, -30, 30]) {
  await p.evaluate((d) => scrollBy(0, d), d);
  await p.waitForTimeout(120);
  if ((await beat()) !== on) bad.push("a trembling hand flips the page");
}
// One flick through the toolkit opens every group in order, down and back.
await edge("toolkit");
await p.waitForFunction(() => test.leaf().there === 1, null, {
  timeout: 15000,
});
for (const [notch, want] of [
  [300, "0123456"],
  [-300, "6543210"],
]) {
  const got = await p.evaluate(async (notch) => {
    const { from, to } = test.beats().find((o) => o.s.el.id === "toolkit"),
      seen = [test.leaf().open],
      wait = (ms) => new Promise((done) => setTimeout(done, ms));
    let on = true;
    (function look() {
      const { open } = test.leaf();
      if (open !== seen.at(-1)) seen.push(open);
      if (on) requestAnimationFrame(look);
    })();
    for (let y = scrollY + notch; y > from && y < to; y += notch) {
      scrollTo(0, y);
      await wait(30);
    }
    scrollTo(0, notch > 0 ? to - 3 : from + 3);
    await wait(3500);
    on = false;
    return seen.join("");
  }, notch);
  if (got !== want)
    bad.push(`toolkit: a flick of ${notch} px a notch shows the groups ${got}`);
}
await b.close();
finish("fast", bad);
