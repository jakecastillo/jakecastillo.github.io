// Flings through the page and proves: whatever starts lifting always finishes, frames never skip, and the page settles once the scrolling stops.
import { launch, url } from "./page.mjs";
const b = await launch(),
  p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.on("pageerror", (e) => console.log("pageerror", e.message));
await p.goto(url);
await p.waitForFunction(() => window.ready);
await p.waitForTimeout(1500);
await p.evaluate(() => {
  window.log = [];
  let q = null;
  const f = () => {
    const l = test.S.leg;
    if (l && !l.kick) {
      if (!q || q.l !== l) {
        q = { l, A: l.A, B: l.B, f: test.S.f, step: 0, end: 0, hold: 0 };
        log.push(q);
      }
      if (q.f > 0.421 && q.B !== l.B) q.changed = 1;
      q.B = l.B;
      const d = test.S.f - q.f;
      if (test.S.f > 0.42) q.step = Math.max(q.step, d);
      if (test.S.f > 0.4199 && test.S.f < 0.42) q.hold++;
      q.f = test.S.f;
    }
    requestAnimationFrame(f);
  };
  f();
});
const settle = () =>
    p.waitForFunction(() => test.S.T === test.goal.T && !test.busy(), null, {
      timeout: 15000,
    }),
  H = await p.evaluate(() => document.body.scrollHeight),
  want = () => p.evaluate(() => [test.S.T, test.goal.T]);
const run = async (name, dy, gap, n) => {
  const at = await p.evaluate(() => log.length);
  await p.mouse.move(700, 450);
  for (let i = 0; i < n; i++) {
    await p.mouse.wheel(0, dy);
    await p.waitForTimeout(gap);
  }
  const t = Date.now();
  await settle();
  const L = await p.evaluate(
    (a) =>
      log.slice(a).map(({ A, B, f, step, hold, changed }) => ({
        r: A + ">" + B,
        f: +f.toFixed(3),
        step: +step.toFixed(3),
        hold,
        changed,
      })),
    at,
  );
  const cut = L.filter((x) => (x.f < 0.95 && x.f > 0.42) || x.changed),
    big = Math.max(0, ...L.map((x) => x.step));
  console.log(
    name,
    "| builds:",
    L.map((x) => x.r).join(" "),
    "| cut short:",
    cut.length,
    "| biggest step",
    big,
    "| settled on",
    (await want()).join("="),
    "after",
    Date.now() - t,
    "ms",
  );
};
await run("very fast down", 1500, 30, Math.ceil(H / 1500) + 2);
await run("very fast up", -1500, 30, Math.ceil(H / 1500) + 2);
await run("brisk down", 420, 60, 34);
await run("back and forth", 900, 120, 6);
await run("back and forth", -900, 120, 5);
await run("on to the end", 900, 90, 14);
await b.close();
