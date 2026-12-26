// Every finished build should sit inside the part of the screen the layout gives it: below the header, off the edges and clear of the words.
import { launch, url } from "./page.mjs";
const touch = { isMobile: true, hasTouch: true },
  screens = {
    desktop: { viewport: { width: 1440, height: 900 } },
    laptop: { viewport: { width: 1280, height: 640 } },
    tablet: { viewport: { width: 820, height: 1180 }, ...touch },
    phone: { viewport: { width: 393, height: 760 }, ...touch },
    "small phone": { viewport: { width: 360, height: 640 }, ...touch },
  },
  one = [0, 2, 4, 7, 9, 10, 11, 13, 26, 28, 29, 30],
  b = await launch(),
  bad = [];
await Promise.all(
  Object.entries(screens).map(async ([screen, options]) => {
    const p = await b.newPage(options);
    p.on("pageerror", (e) => bad.push(`${screen}: ${e.message}`));
    await p.goto(url);
    await p
      .waitForFunction(() => window.ready, null, { timeout: 6000 })
      .catch(() => {});
    if (
      !(await p.evaluate(() =>
        document.documentElement.classList.contains("live"),
      ))
    ) {
      console.log(`${screen}: plain page`);
      return p.close();
    }
    for (const i of one) {
      await p.evaluate((i) => test.go(i), i);
      await p.waitForTimeout(120);
      await p.waitForFunction(
        () =>
          test.here() === test.goal.s &&
          test.S.T === test.goal.T &&
          !test.busy(),
        null,
        { timeout: 15000 },
      );
      await p.waitForTimeout(1300);
      const [l, t, r, u, sign] = await p.evaluate(() => {
        let a = [1e9, 1e9, -1e9, -1e9];
        const copy = document
          .querySelector(".on .copy")
          .getBoundingClientRect();
        // Blocks in the hands of a robot are on their way and do not count.
        const held = new Set([...test.crew.loads.values()].map((l) => l.id));
        for (let i = 0; i < 64; i++)
          for (let k = 0; k < 8 && !held.has(i); k++) {
            const [x, y] = test.toPx(
              [0, 1, 2].map(
                (n) => test.data[i * 4 + n] + (k & (1 << n) ? 0.48 : -0.48),
              ),
            );
            a = [
              Math.min(a[0], x),
              Math.min(a[1], y),
              Math.max(a[2], x),
              Math.max(a[3], y),
            ];
          }
        return [...a, [copy.left, copy.top, copy.right, copy.bottom]];
      });
      const { width: W, height: H } = options.viewport,
        says = [];
      if (l < -2 || r > W + 2)
        says.push(
          `past the side (${Math.round(l)} to ${Math.round(r)} of ${W})`,
        );
      if (t < (W < 800 ? 40 : 60))
        says.push(`under the header (top ${Math.round(t)})`);
      if (u > H) says.push(`past the bottom (${Math.round(u)} of ${H})`);
      const share = Math.max((r - l) / W, (u - t) / H);
      if (share < 0.19) says.push(`tiny (${share.toFixed(2)})`);
      if (
        r > sign[0] + 6 &&
        l < sign[2] - 6 &&
        u > sign[1] + 6 &&
        t < sign[3] - 12
      )
        says.push("behind or across the words");
      if (says.length) bad.push(`${screen} ${i}: ${says.join("; ")}`);
    }
    await p.close();
  }),
);
await b.close();
console.log(bad.length ? bad.sort().join("\n") : "frame: all good");
process.exitCode = bad.length ? 1 : 0;
