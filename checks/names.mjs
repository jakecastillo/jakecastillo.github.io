// The names on the builds: each line has to end on a side of its part that can be seen, no name may cover another one, the words or the edge, and no two lines may cross.
import { launch, together, url } from "./page.mjs";
const touch = { isMobile: true, hasTouch: true },
  screens = {
    desktop: { viewport: { width: 1440, height: 900 } },
    laptop: { viewport: { width: 1280, height: 640 } },
    tablet: { viewport: { width: 820, height: 1180 }, ...touch },
    phone: { viewport: { width: 393, height: 760 }, ...touch },
  },
  b = await launch(),
  bad = new Set();
let looks = 0,
  moved = 0;
const none = {};
const meet = (a, c) =>
  Math.min(a[2], c[2]) - Math.max(a[0], c[0]) > 2 &&
  Math.min(a[3], c[3]) - Math.max(a[1], c[1]) > 2;
await together(
  Object.entries(screens).map(([screen, options]) => async () => {
    const p = await b.newPage(options);
    p.on("pageerror", (e) => bad.add(`${screen}: ${e.message}`));
    await p.goto(url);
    await p.waitForFunction(() => window.ready);
    const stops = await p.evaluate(() =>
      [...document.querySelectorAll("section[data-notes]")].flatMap((s) =>
        Array.from({ length: test.steps(s.id) }, (_, n) => [s.id, n]),
      ),
    );
    for (const [id, n] of stops) {
      await p.evaluate(([id, n]) => test.go(id, n), [id, n]);
      await p.waitForTimeout(120);
      await p.waitForFunction(() => test.settled(), null, { timeout: 15000 });
      // On narrow screens a name that repeats the open entry is left out, and then there may be none.
      await p
        .waitForFunction(() => test.names().length, null, { timeout: 1500 })
        .catch(() => {
          none[screen] = (none[screen] ?? 0) + 1;
          if (screen === "desktop" || screen === "laptop" || none[screen] > 2)
            bad.add(`${screen} ${id}, step ${n}: no names at all`);
        });
      // The belt runs and the stage turns, so once is not enough.
      const wrong = {},
        spots = {};
      for (let i = 0; i < 6; i++) {
        await p.waitForTimeout(200);
        const { names, words, W, H } = await p.evaluate(() => ({
            names: test.names().map((m, k, all) => ({
              ...m,
              mixed: all.some(
                (o, j) =>
                  j > k && m.line && o.line && test.mixed(m.line, o.line),
              ),
            })),
            words: test.words(),
            W: innerWidth,
            H: innerHeight,
          })),
          at = names.map(({ box: q }) => [q.left, q.top, q.right, q.bottom]);
        looks++;
        names.forEach((m, k) => {
          const say = (what) =>
            (wrong[`"${m.text}" ${what}`] =
              (wrong[`"${m.text}" ${what}`] ?? 0) + 1);
          // Its place among those it can choose from: it may follow its part, but not hop about.
          (spots[m.text] ??= []).push(m.spot);
          if (!m.right) say("has no line to its part");
          if (at.some((o, j) => j > k && meet(at[k], o)))
            say("covers another name");
          if (words.some((w) => meet(at[k], w))) say("covers the words");
          if (m.mixed) say("has a line that crosses that of another name");
          const [l, t, r, u] = at[k];
          if (l < 0 || t < 0 || r > W || u > H) say("is past the edge");
        });
      }
      for (const [text, all] of Object.entries(spots)) {
        const hops = all.filter((k, i) => i && k !== all[i - 1]).length;
        moved += hops;
        if (hops > 1)
          bad.add(`${screen} ${id}, step ${n}: "${text}" hops about (${hops})`);
      }
      for (const [what, times] of Object.entries(wrong))
        if (times > 1)
          bad.add(`${screen} ${id}, step ${n}: ${what} (${times} of 6)`);
    }
    await p.close();
  }),
);
await b.close();
console.log(`${looks} looks, ${moved} names changed their place`);
console.log(bad.size ? [...bad].sort().join("\n") : "names: all good");
process.exitCode = bad.size ? 1 : 0;
