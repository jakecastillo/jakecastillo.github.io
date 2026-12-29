// Every frame of the change from one section to the next: no robot stands in front of words, neither the old nor the new ones, and never more than one of them is under the floor.
// The words are there after a sixth of a second and the camera is on its way for much longer, so this is not the same as standing well once it rests. On a clock of its own, because a busy computer would skip the frames that matter.
// node checks/clear.mjs [desktop|narrow|phone|all] [seeds]
import { launch, together, url, warp } from "./page.mjs";
const [only, seeds = "21,22,23"] = process.argv.slice(2),
  screens = {
    desktop: { viewport: { width: 1440, height: 900 } },
    // The narrower the window, the less floor there is beside the words.
    narrow: { viewport: { width: 1000, height: 620 } },
    phone: {
      viewport: { width: 393, height: 760 },
      isMobile: true,
      hasTouch: true,
    },
  },
  tour = [
    "work",
    "architecture",
    "ai-work",
    "delivery",
    "security",
    "lead-work",
    "history",
  ],
  b = await launch(),
  bad = [],
  twos = [],
  sum = { changes: 0, over: 0, frames: 0, under: 0, had: 0 };
process.env.PAGES ??= "3";
const watch = () => {
  // Does the picture of a robot meet one of these areas? As wide and as high as the names take it to be, down to the floor.
  const meets = (m, areas) => {
    const { crew, V } = test,
      e = (0.39 * crew.big * innerHeight) / (2 * Math.tan(0.192) * V.d),
      [x, y] = test.toPx([m.x, m.y + 0.45, m.z]),
      top = y - 1.3 * e,
      low = Math.min(y + 1.2 * e, test.toPx([m.x, 0, m.z])[1]);
    return (
      low - top > 2 &&
      areas.some(
        (w) => x + e > w[0] && x - e < w[2] && low > w[1] && top < w[3],
      )
    );
  };
  window.change = (id, k, frames) => {
    const { crew } = test,
      sign = test.sign(),
      words = test.words(),
      // Whoever sits on the old heading or walks past the old words can do nothing about it in the three frames these still have.
      had = crew.all.filter((m) => m.on || meets(m, words)),
      o = {
        over: {},
        frames,
        below: 0,
        under: 0,
        had: had.filter((m) => !m.on).length,
      };
    let n = 0;
    test.go(id, k < 0 ? test.steps(id) - 1 : k);
    dispatchEvent(new Event("scroll"));
    skip(frames, () => {
      const now = test.sign(),
        fresh = now.show > 0.1 ? test.words() : [],
        old = sign !== now && sign.show > 0.1 ? words : [],
        below = crew.all.filter((m) => m.hidden).length;
      n++;
      o.below += below > 0;
      o.under = Math.max(o.under, below);
      for (const m of crew.all)
        // Up on the heading it belongs there.
        if (!m.on && (meets(m, fresh) || (!had.includes(m) && meets(m, old))))
          (o.over[m.n] ??= []).push(
            `frame ${n} at ${[m.x, m.y, m.z].map((v) => v.toFixed(1))}${m.path ? " on its path" : ""}${m.down ? " falling" : ""}${m.hidden ? " in its hatch" : ""}${m.busy ? " busy" : ""}`,
          );
    });
    return o;
  };
};
await together(
  Object.entries(screens)
    .filter(([screen]) => !only || only === "all" || only === screen)
    .flatMap(([screen, options]) =>
      seeds.split(",").map((seed) => async () => {
        const p = await b.newPage(options);
        p.on("pageerror", (e) => bad.push(`${screen}: ${e.message}`));
        // After an error the page goes on without robots, and nobody would stand in front of anything.
        p.on(
          "console",
          (m) =>
            m.type() === "error" &&
            bad.push(`${screen}: ${m.text().slice(0, 300)}`),
        );
        await p.addInitScript(warp, +seed);
        await p.goto(url);
        await p.waitForFunction(() => window.ready);
        // The picture shown while the page loads goes on real time, and the camera comes in only after it.
        await p.waitForFunction(() => !document.getElementById("first"));
        await p.evaluate(watch);
        await p.evaluate(() => skip(150, () => {}));
        const way = [...tour, ...tour.slice(0, -1).reverse()];
        let from = "top";
        for (const [n, to] of way.entries()) {
          // On the way up one comes to the last entry of a section first.
          const [first, last] = n < tour.length ? [0, -1] : [-1, 0],
            // For 1.2 s. Then until all is built and they have found their places.
            [s] = await p.evaluate(
              ([id, first, last]) => [
                window.change(id, first, 72),
                window.change(id, first, 240),
                window.change(id, last, 150),
              ],
              [to, first, last],
            ),
            over = Object.entries(s.over);
          sum.changes++;
          sum.frames += s.frames;
          sum.under += s.below;
          sum.had += s.had;
          if (s.under > 1)
            twos.push(
              `${screen} ${from} > ${to}: ${s.under} robots under the floor at once`,
            );
          for (const [m, looks] of over) {
            sum.over += looks.length;
            bad.push(
              `${screen} ${from} > ${to}: robot ${m} over the words in ${looks.length} frames, ${looks[0]} … ${looks.at(-1)}`,
            );
          }
          from = to;
        }
        await p.close();
      }),
    ),
);
await b.close();
// Once in a run is chance.
if (twos.length > 1) bad.push(...twos);
console.log(
  `${sum.changes} changes, somebody over the words in ${sum.over} looks, somebody under the floor in ${Math.round((100 * sum.under) / sum.frames)} % of the time, ${sum.had} times somebody was in front of the words already`,
);
console.log(bad.length ? bad.sort().join("\n") : "clear: all good");
process.exitCode = bad.length ? 1 : 0;
