// How soon robots begin to work on a build together, twenty times in each of ten sections: with fewer, chance alone went over the limits now and then. On a fast clock of its own, so the load of the computer does not matter.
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
// Twenty pages at once only slow each other down.
process.env.PAGES ??= "5";
let close = 0,
  rows = 0,
  holes = 0;
const shown = [];
await together(
  Object.keys(kinds).flatMap((kind) =>
    [11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map((seed) => async () => {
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
          // Either a block is out, or somebody is on the way to the part the open entry is about.
          if (
            w.got === null &&
            ([...c.loads.values()].some((l) => l.crew) ||
              (c.topic?.size && c.tended === c.zone))
          )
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
          // Standing side by side, as if lined up. At the end they do so on purpose.
          const still = c.all
            .filter((m) => !m.hidden && !m.on && !m.fly && m.gait < 0.1)
            .map((m) => [
              ...test.toPx([m.x, 0.5, m.z]),
              test.toPx([m.x, 0, m.z])[1] - test.toPx([m.x, 1, m.z])[1],
            ])
            .sort((p, q) => p[0] - q[0]);
          if (
            w.n <= 510 &&
            w.id !== "contact" &&
            still.some((p, i) => {
              const [q, r] = [still[i + 1], still[i + 2]];
              return (
                r &&
                Math.max(p[1], q[1], r[1]) - Math.min(p[1], q[1], r[1]) <
                  p[2] * 0.3 &&
                Math.max(q[0] - p[0], r[0] - q[0]) < p[2] * 2.2
              );
            })
          )
            w.row++;
          // Does somebody go to the part the open entry is about?
          if (c.topic?.size) w.topic = true;
          if (w.topic && c.tended === c.zone) w.shown ??= w.n / 60;
          w.hatch ??= c.stats?.hatch ?? 0;
          if (w.n === 480) w.holes = (c.stats?.hatch ?? 0) - w.hatch;
        };
      });
      for (const id of stops) {
        await p.evaluate((id) => {
          window.now = { id, n: 0, got: null, close: 0, row: 0 };
          test.go(id, 0);
        }, id);
        let w;
        for (let i = 0; i < 60; i++) {
          w = await p.evaluate(() => (skip(60, each), window.now));
          if ((w.got !== null && w.n > 510) || w.n > 1200) break;
        }
        (starts[`${kind} ${id}`] ??= []).push(w.got ?? 20);
        if (w.close > 51) close++;
        if (w.row > 60) rows++;
        holes += w.holes ?? 0;
        if (w.topic) shown.push(w.shown ?? 20);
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
  `robots begin after ${all[all.length >> 1].toFixed(1)} s, later than 8.5 s in ${late} of ${all.length}, two in one place for a while in ${close}, three lined up in ${rows}, trips under the floor ${holes}`,
);
if (all[all.length >> 1] > 3) bad.push("robots begin too late");
const slow = shown.filter((v) => v > 4).length;
console.log(
  `the part in question gets a visit in ${shown.length - slow} of ${shown.length} within 4 s`,
);
if (slow > shown.length * 0.05)
  bad.push(`nobody goes to the part in question in ${slow}`);
// At most one in twenty.
const most = all.length / 20;
if (late > most) bad.push(`robots begin late in ${late} of ${all.length}`);
if (close > most) bad.push(`robots stand in one place in ${close}`);
if (rows > most) bad.push(`three robots stand lined up in ${rows}`);
for (const [k, v] of Object.entries(starts))
  if (v.every((t) => t > 8.5)) bad.push(`${k}: nobody works on the build`);
console.log(bad.length ? bad.join("\n") : "work: all good");
process.exitCode = bad.length ? 1 : 0;
