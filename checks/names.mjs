// The names on the builds: each line has to end on a side of its part that can be seen, no name may cover another one, the words or the edge, and no two lines may cross.
import {
  comes,
  finish,
  go,
  hand,
  launch,
  rulers,
  screens as usual,
  together,
  visit,
} from "./page.mjs";
const screens = {
    desktop: usual.desktop,
    laptop: { viewport: { width: 1280, height: 640 } },
    tablet: { viewport: { width: 820, height: 1180 }, ...hand },
    phone: usual.phone,
  },
  b = await launch(),
  bad = [];
// Runs in the page: a block on the screen, from its corners.
const corners = () => {
  window.block = (i) => {
    const all = [...Array(8).keys()].map((k) =>
        test.toPx(
          [0, 1, 2].map(
            (n) => test.data[i * 4 + n] + (k & (1 << n) ? 0.5 : -0.5),
          ),
        ),
      ),
      [x, y] = [0, 1].map((n) => all.map((q) => q[n]));
    return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
  };
};
const open = async (options, say) => {
  const p = await visit(b, options, say);
  await p.evaluate(rulers);
  await p.evaluate(corners);
  return p;
};
const none = {};
const meet = (a, c) =>
  Math.min(a[2], c[2]) - Math.max(a[0], c[0]) > 2 &&
  Math.min(a[3], c[3]) - Math.max(a[1], c[1]) > 2;
await together(
  Object.entries(screens).map(([screen, options]) => async () => {
    const p = await open(options, (e) => bad.push(`${screen}: ${e}`));
    const stops = await p.evaluate(() =>
      [...document.querySelectorAll("section[data-notes]")].flatMap((s) =>
        Array.from({ length: test.steps(s.id) }, (_, n) => [s.id, n]),
      ),
    );
    for (const [id, n] of stops) {
      await go(p, id, n);
      // On narrow screens a name that repeats the open entry is left out, and then there may be none.
      const named = () => comes(p, () => test.names().length, null, 1500);
      let there = await named();
      // In a story a part may get its name only once something has happened to it.
      if (!there && options.hasTouch) {
        await p.evaluate(
          ([id, n]) => {
            const b = test.secs.find((s) => s.el.id === id).steps[n];
            scrollTo(0, b.from + (b.to - b.from) * 0.9);
          },
          [id, n],
        );
        await comes(p, () => test.settled());
        there = await named();
      }
      if (!there) {
        none[screen] = (none[screen] ?? 0) + 1;
        if (!options.hasTouch || none[screen] > 2)
          bad.push(`${screen} ${id}, step ${n}: no names at all`);
      }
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
        if (hops > 1)
          bad.push(
            `${screen} ${id}, step ${n}: "${text}" hops about (${hops})`,
          );
      }
      for (const [what, times] of Object.entries(wrong))
        if (times > 1)
          bad.push(`${screen} ${id}, step ${n}: ${what} (${times} of 6)`);
    }
    await p.close();
  }),
);
// The topics of the toolkit: with the scroll a flag goes to every tool in the list. It says that tool, and never covers the block it points at, which can still be pointed at itself.
await together(
  Object.entries({
    desktop: screens.desktop,
    low: { viewport: { width: 1440, height: 760 } },
    phone: screens.phone,
  }).map(([screen, options]) => async () => {
    const p = await open(options, (e) => bad.push(`${screen}: ${e}`));
    for (const [id, rows] of await p.evaluate(() => test.kits())) {
      await go(p, id);
      await p.waitForTimeout(1200);
      // Nothing moves on while nobody scrolls.
      if (screen === "desktop") {
        const now = () => p.evaluate(() => test.row().flag),
          was = await now();
        await p.waitForTimeout(2500);
        if ((await now()) !== was) bad.push(`${id}: the flag moves by itself`);
      }
      const flags = new Set();
      for (const [r, row] of rows.entries())
        for (const k of row.keys()) {
          await p.evaluate(
            ([id, u]) => {
              const { from, to } = test.beats().find((o) => o.s.el.id === id);
              scrollTo(0, from + (to - from) * u * 0.97);
            },
            [id, (r + (k + 0.5) / row.length) / rows.length],
          );
          await p.waitForTimeout(900);
          // On a busy computer the row may take longer to step out.
          if (!(await comes(p, () => test.row().out === 1, null, 6000)))
            bad.push(`${screen} ${id}: row ${r + 1} never steps out`);
          const [flag, says, over, hits] = await p.evaluate(() => {
            const { flag, ways, out } = test.row(),
              e = document.getElementById("tag"),
              a = e.getBoundingClientRect(),
              i = test.name(flag),
              [l, t, r, d] = window.block(i),
              has = held();
            return [
              flag,
              e.querySelector("b").textContent,
              (Math.max(0, Math.min(r, a.right) - Math.max(l, a.left)) *
                Math.max(0, Math.min(d, a.bottom) - Math.max(t, a.top))) /
                ((r - l) * (d - t)),
              // The middle of the side each block has turned to the visitor or up.
              out === 1 &&
                ways
                  .filter(([, way]) => way && !way[0])
                  .every(([i, way]) => {
                    const [x, y] = test.toPx(
                        way.map((v, n) => test.data[i * 4 + n] + v * 0.49),
                      ),
                      found = test.pick(x, y);
                    // A block in the hands of a robot may pass in front.
                    return found === i || has.has(found);
                  }),
            ];
          });
          flags.add(flag);
          if (says !== flag)
            bad.push(`${screen} ${id}: the flag says "${says}" at "${flag}"`);
          if (over > 0.2)
            bad.push(
              `${screen} ${id}: the flag covers ${Math.round(over * 100)} % of the block of "${flag}"`,
            );
          if (!hits)
            bad.push(
              `${screen} ${id}: a block of the row of "${flag}" cannot be pointed at`,
            );
        }
      const { length } = rows.flat();
      if (flags.size !== length)
        bad.push(`${screen} ${id}: ${flags.size} flags for ${length} tools`);
    }
    await p.close();
  }),
);
// The whole toolkit on wide screens: every name of the open group stands right beside its own block, and covers nothing.
await together(
  [
    [1180, 690],
    [1280, 720],
    [1440, 860],
    [1920, 1080],
  ].map(([width, height]) => async () => {
    const say = (t) => bad.push(`${width}x${height} toolkit: ${t}`),
      p = await open({ viewport: { width, height } }, say);
    await go(p, "toolkit");
    for (let g = 0; g < 7; g++) {
      await p.evaluate(
        (g) => document.querySelectorAll("[data-shelf]")[g].click(),
        g,
      );
      if (
        !(await comes(
          p,
          (g) => test.leaf().open === g && test.leaf().there,
          g,
          4000,
        ))
      )
        say(`no names beside group ${g + 1}`);
      // The last bit of the way.
      await p.waitForTimeout(500);
      const wrong = await p.evaluate((g) => {
        const box = (e) => {
            const { left, top, right, bottom } = e.getBoundingClientRect();
            return [left, top, right, bottom];
          },
          meet = (a, c) =>
            Math.min(a[2], c[2]) - Math.max(a[0], c[0]) > 1 &&
            Math.min(a[3], c[3]) - Math.max(a[1], c[1]) > 1,
          caps = [...document.querySelectorAll("[data-shelf]")],
          kind = +caps[g].dataset.shelf,
          names = [...document.querySelectorAll("#flank .on")].map((e) => ({
            t: e.textContent.replace("\n", " "),
            b: box(e),
          })),
          own = [...test.grid.keys()].filter((i) => test.grid[i] === kind),
          rest = [...test.grid.keys()].filter((i) => test.grid[i] !== kind),
          out = [];
        if (names.length !== own.length)
          out.push(`${names.length} names for ${own.length} blocks`);
        for (const [k, { t, b }] of names.entries()) {
          const say = (what) => out.push(`"${t}" ${what}`),
            i = test.name(t),
            [l, u, r, d] = window.block(i),
            // The nearer side of the name.
            gap = Math.max(l - b[2], b[0] - r),
            off = Math.abs((b[1] + b[3]) / 2 - (u + d) / 2);
          if (gap < -1 || gap > 10)
            say(`is ${gap.toFixed(0)} px from its block`);
          if (off > (d - u) / 2) say(`is ${off.toFixed(0)} px too high or low`);
          if (names.some((o, j) => j > k && meet(b, o.b)))
            say("covers another name");
          if (caps.some((c) => meet(b, box(c)))) say("covers a button");
          const under = [...own, ...rest].find((o) => meet(b, window.block(o)));
          if (under !== undefined)
            say(
              `covers block ${under} (${b.map(Math.round)} on ${window.block(under).map(Math.round)})`,
            );
          if (test.words().some((w) => meet(b, w))) say("covers the words");
          if (b[0] < 24 || b[2] > innerWidth - 24) say("is past the margin");
        }
        return out;
      }, g);
      for (const w of wrong) say(w);
    }
    await p.close();
  }),
);
await b.close();
finish("names", bad);
