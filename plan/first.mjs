// The picture shown while the page loads: the first moment of the scene as flat shapes, taken from the scene itself, so that one can turn into the other.
// Run it on a finished build whenever the first cube, its colours or the camera change: node build.mjs && node plan/first.mjs && node build.mjs
import { writeFileSync } from "node:fs";
import { launch, url } from "../checks/page.mjs";
const b = await launch(),
  p = await b.newPage({ viewport: { width: 1440, height: 860 } });
await p.goto(url);
await p.waitForFunction(() => window.ready);
await p.waitForTimeout(2000);
// Hold the first moment, without the robots, the names and the words.
await p.evaluate(() => {
  const hold = () => {
    Object.assign(test.intro, test.intro.from);
    test.apart.all = test.intro.open;
    requestAnimationFrame(hold);
  };
  hold();
});
await p.waitForTimeout(500);
const blocks = await p.evaluate(() =>
  Array.from({ length: 64 }, (_, i) => {
    const c = [...test.data.slice(i * 4, i * 4 + 3)],
      e = test.data[i * 4 + 3] * 0.485;
    return {
      c,
      // Its left, top and front side. The others look away.
      sides: [
        [0, -1],
        [1, 1],
        [2, 1],
      ].map(([n, s]) => {
        const [u, v] = [0, 1, 2].filter((k) => k !== n);
        return [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([a, d]) => {
          const t = [...c];
          t[n] += s * e;
          t[u] += a * e;
          t[v] += d * e;
          return test.toPx(t);
        });
      }),
    };
  }),
);
// The colour is taken near a corner, where no logo is.
const shot = (await p.screenshot()).toString("base64"),
  spots = blocks.map(({ sides }) =>
    sides.map((q) =>
      [0, 1].map((k) => (q[0][k] * 8 + q[1][k] + q[2][k] + q[3][k]) / 11),
    ),
  ),
  seen = await p.evaluate(
    async ([shot, spots]) => {
      const im = new Image();
      im.src = `data:image/png;base64,${shot}`;
      await im.decode();
      const c = new OffscreenCanvas(im.width, im.height).getContext("2d");
      c.drawImage(im, 0, 0);
      return spots.map((s) =>
        s.map(([x, y]) => [
          ...c
            .getImageData(Math.round(x), Math.round(y), 1, 1)
            .data.slice(0, 3),
        ]),
      );
    },
    [shot, spots],
  ),
  grid = await p.evaluate(() => [...test.grid]),
  // Every address that leads somewhere, and the ground there.
  grounds = await p.evaluate(() => ({
    ids: Object.fromEntries(
      test.secs.flatMap((s, i) =>
        [s.el, ...s.el.querySelectorAll("[id]")]
          .filter((e) => e.id)
          .map((e) => [e.id, i]),
      ),
    ),
    all: test.secs.map((s) => [s.c.g, s.lay.ink]),
  }));
await b.close();
// From the back to the front.
const order = blocks
    .map((_, i) => i)
    .sort((i, j) => {
      const [a, b] = [blocks[i].c, blocks[j].c];
      return b[0] - a[0] || a[1] - b[1] || a[2] - b[2];
    }),
  cross = ([a, b], [c, d], [x, y]) => (c - a) * (y - b) - (d - b) * (x - a),
  inside = (v, q) => {
    const t = q.map((a, k) => cross(a, q[(k + 1) % 4], v));
    return t.every((n) => n > 0) || t.every((n) => n < 0);
  },
  // A spot behind another block shows the colour of that block instead.
  open = (i, side) =>
    order
      .slice(order.indexOf(i) + 1)
      .every((j) => !blocks[j].sides.some((q) => inside(spots[i][side], q))),
  middle = (v) => v.sort((a, b) => a - b)[v.length >> 1],
  fills = [...new Set(grid)].sort().map((g) =>
    [0, 1, 2].map((side) => {
      const good = seen.filter((_, i) => grid[i] === g && open(i, side));
      if (!good.length) return null;
      return [0, 1, 2].map((k) => middle(good.map((s) => s[side][k])));
    }),
  );
// A group that hides one kind of side everywhere gets it from its other sides, as much lighter or darker as in the other groups.
for (const f of fills)
  for (const side of [0, 1, 2])
    if (!f[side]) {
      const from = [0, 1, 2].find((n) => f[n]),
        full = fills.filter((o) => o[side] && o[from]);
      if (from === undefined || !full.length)
        throw new Error("a group is hidden");
      const part = middle(
        full.map(
          (o) =>
            o[side].reduce((a, b) => a + b) / o[from].reduce((a, b) => a + b),
        ),
      );
      f[side] = f[from].map((v) => Math.min(255, Math.round(v * part)));
    }
const hex = (c) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join(""),
  all = blocks.flatMap((b) => b.sides.flat()),
  [x0, y0] = [0, 1].map((k) => Math.min(...all.map((v) => v[k]))),
  [x1, y1] = [0, 1].map((k) => Math.max(...all.map((v) => v[k])));
writeFileSync(
  new URL("../src/data/first.json", import.meta.url),
  JSON.stringify({
    grounds,
    size: [Math.round(x1 - x0), Math.round(y1 - y0)],
    fills: fills.map((f) => f.map(hex)),
    blocks: order
      .map((i) => ({ ...blocks[i], g: grid[i] }))
      .map(({ g, c, sides }) => ({
        g,
        level: Math.round(c[1]),
        sides: sides.map((q) =>
          q.map(([x, y]) => [Math.round(x - x0), Math.round(y - y0)]),
        ),
      })),
  }),
);
console.log(
  `first.json: ${Math.round(x1 - x0)} x ${Math.round(y1 - y0)}`,
  fills.map((f) => f.map(hex)).join(" | "),
);
