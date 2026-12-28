// How soon robots begin to work on a build together, ten times in each of ten sections. On a fast clock of its own, so the load of the computer does not matter.
import { launch, url, together, warp } from "./page.mjs";
const stops = [
    "architecture",
    "ai-work",
    "delivery",
    "security",
    "lead-work",
    "history",
    "approach",
    "away",
    "games",
    "contact",
  ],
  kinds = {
    desktop: { viewport: { width: 1440, height: 900 } },
    phone: {
      viewport: { width: 393, height: 760 },
      isMobile: true,
      hasTouch: true,
    },
  },
  b = await launch(),
  starts = {},
  bad = [];
let close = 0;
await together(
  Object.keys(kinds).flatMap((kind) =>
    [11, 12, 13, 14, 15].map((seed) => async () => {
      const p = await b.newPage(kinds[kind]);
      p.on("pageerror", (e) => bad.push(`${kind}: ${e.message}`));
      await p.addInitScript(warp, seed);
      await p.goto(url);
      await p.waitForFunction(() => window.ready);
      await p.evaluate(() => {
        window.each = () => {
          const c = test.crew,
            w = window.now;
          if (
            test.busy() ||
            test.S.T !== test.goal.T ||
            test.here() !== test.goal.s ||
            test.id() !== w.id
          )
            return;
          w.n++;
          if (w.got === null && [...c.loads.values()].some((l) => l.crew))
            w.got = w.n / 60;
          if (
            w.n <= 510 &&
            c.all.some((m) =>
              c.all.some(
                (q) =>
                  q.n > m.n &&
                  ![m, q].some((r) => r.hidden || r.on || r.fly) &&
                  Math.hypot(m.x - q.x, m.z - q.z) < 0.6 * c.big,
              ),
            )
          )
            w.close++;
        };
      });
      for (const id of stops) {
        await p.evaluate((id) => {
          window.now = { id, n: 0, got: null, close: 0 };
          test.go(id, 0);
        }, id);
        let w;
        for (let i = 0; i < 60; i++) {
          w = await p.evaluate(() => (skip(60, each), window.now));
          if ((w.got !== null && w.n > 510) || w.n > 1200) break;
        }
        (starts[`${kind} ${id}`] ??= []).push(w.got ?? 20);
        if (w.close > 51) close++;
      }
      await p.close();
    }),
  ),
);
await b.close();
const all = Object.values(starts)
    .flat()
    .sort((a, b) => a - b),
  late = all.filter((v) => v > 8.5).length;
console.log(
  `robots begin after ${all[all.length >> 1].toFixed(1)} s, later than 8.5 s in ${late} of ${all.length}, two in one place for a while in ${close}`,
);
if (all[all.length >> 1] > 6) bad.push("robots begin too late");
if (late > 15) bad.push(`robots begin late in ${late} of ${all.length}`);
if (close > 5) bad.push(`robots stand in one place in ${close}`);
for (const [k, v] of Object.entries(starts))
  if (v.every((t) => t > 8.5)) bad.push(`${k}: nobody works on the build`);
console.log(bad.length ? bad.join("\n") : "work: all good");
process.exitCode = bad.length ? 1 : 0;
