// Flings through the page and proves: whatever starts lifting always finishes, frames never skip, the sign always shows the section you are on, and the page settles once the scrolling stops.
import { launch, url } from "./page.mjs";
const touch = { isMobile: true, hasTouch: true },
  b = await launch(),
  bad = [];
const record = () => {
  window.log = [];
  let q = null;
  const f = () => {
    const l = test.S.leg;
    if (l && !l.kick) {
      if (!q || q.l !== l)
        log.push((q = { l, A: l.A, B: l.B, f: test.S.f, step: 0 }));
      if (q.f > 0.421 && q.B !== l.B) q.changed = 1;
      q.B = l.B;
      if (test.S.f > 0.42) q.step = Math.max(q.step, test.S.f - q.f);
      q.f = test.S.f;
    }
    requestAnimationFrame(f);
  };
  f();
};
const visit = async (screen, options, flings) => {
  const p = await b.newPage(options);
  p.on("pageerror", (e) => bad.push(`${screen}: ${e.message}`));
  await p.goto(url);
  await p.waitForFunction(() => window.ready);
  await p.waitForTimeout(1200);
  await p.evaluate(record);
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (const [name, dy, gap, n] of flings(H)) {
    const at = await p.evaluate(() => log.length);
    for (let i = 0; i < n; i++) {
      await p.evaluate((d) => scrollBy(0, d), dy);
      await p.waitForTimeout(gap);
    }
    const t = Date.now();
    // The words have to be there long before the build is.
    await p
      .waitForFunction(
        () =>
          test.sign()?.show > 0.95 &&
          document.querySelector(".on .copy") &&
          +getComputedStyle(document.querySelector(".on .copy")).opacity > 0.95,
        null,
        { timeout: 5000 },
      )
      .catch(() => bad.push(`${screen} ${name}: no words`));
    const words = Date.now() - t;
    await p
      .waitForFunction(
        () =>
          test.here() === test.goal.s &&
          test.S.T === test.goal.T &&
          !test.busy(),
        null,
        {
          timeout: 15000,
        },
      )
      .catch(() => bad.push(`${screen} ${name}: never settled`));
    const built = Date.now() - t,
      [L, here] = await p.evaluate((a) => {
        const stuck = test.here();
        return [
          log.slice(a).map(({ A, B, f, step, changed }) => ({
            r: `${A}>${B}`,
            f,
            step,
            changed,
          })),
          stuck.el.classList.contains("on") && test.goal.s === stuck,
        ];
      }, at),
      cut = L.filter((x) => (x.f < 0.95 && x.f > 0.42) || x.changed).length,
      step = Math.max(0, ...L.map((x) => x.step));
    console.log(
      `${screen}, ${name}: ${L.length} builds, words after ${words} ms, built after ${built} ms, biggest step ${step.toFixed(3)}`,
    );
    if (cut) bad.push(`${screen} ${name}: ${cut} builds cut short`);
    if (step > 0.09)
      bad.push(
        `${screen} ${name}: a build skipped ahead by ${step.toFixed(3)}`,
      );
    if (!here) bad.push(`${screen} ${name}: the sign shows another section`);
    if (words > 1500) bad.push(`${screen} ${name}: words took ${words} ms`);
  }
  await p.close();
};
await Promise.all([
  visit("desktop", { viewport: { width: 1440, height: 900 } }, (H) => [
    ["very fast down", 1500, 30, Math.ceil(H / 1500) + 2],
    ["very fast up", -1500, 30, Math.ceil(H / 1500) + 2],
    ["back and forth", 900, 120, 6],
    ["and back", -900, 120, 5],
  ]),
  visit("desktop", { viewport: { width: 1280, height: 720 } }, () => [
    ["steady", 420, 60, 40],
    ["on", 900, 90, 14],
  ]),
  visit("phone", { viewport: { width: 393, height: 760 }, ...touch }, (H) => [
    ["flick down", 1100, 40, Math.ceil(H / 2200)],
    ["flick on", 1100, 40, Math.ceil(H / 2200) + 2],
    ["flick up", -1100, 40, Math.ceil(H / 2200)],
  ]),
]);
await b.close();
console.log(bad.length ? bad.join("\n") : "fast: all good");
process.exitCode = bad.length ? 1 : 0;
