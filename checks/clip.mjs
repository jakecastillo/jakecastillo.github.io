// No block stands inside another one: in every finished build, and all the way through the movements that follow the scroll. The ways between the builds are checked when they are planned.
// node checks/clip.mjs [sections]
import { launch, url, together, warp } from "./page.mjs";
import { readFileSync } from "node:fs";
import { rowAt, seats } from "../src/motion.mjs";
const only = process.argv[2]?.split(","),
  b = await launch(),
  bad = [],
  sum = { moments: 0 };
// The way from the cube of tools to its seven stacks can stop and turn round anywhere, so all of it is measured.
{
  const { grid, home } = JSON.parse(
      readFileSync(new URL("../src/data/motion.json", import.meta.url)),
    ),
    seat = seats(grid, [2, 3, 4, 0, 5, 6, 1]);
  let least = 9;
  for (let n = 0; n <= 1000; n++) {
    const all = grid.map((_, i) => rowAt(i, n / 1000, seat[i]));
    for (let i = 0; i < 64; i++) {
      if (all[i][1] < all[i][3] / 2 - 1e-6)
        bad.push(`toolkit: block ${i} is in the floor at ${n / 10} %`);
      for (let j = i + 1; j < 64; j++)
        least = Math.min(
          least,
          Math.max(...[0, 1, 2].map((a) => Math.abs(all[i][a] - all[j][a]))) -
            (all[i][3] + all[j][3]) / 2,
        );
    }
    if (
      !n &&
      all.some((p, i) => home[i].some((v, a) => Math.abs(v - p[a]) > 0.01))
    )
      bad.push("toolkit: the way to the stacks does not begin at the cube");
  }
  if (least < -1e-6)
    bad.push(`toolkit: blocks touch on their way to the stacks (${least})`);
}
const kinds = {
  desktop: { viewport: { width: 1440, height: 860 } },
  phone: {
    viewport: { width: 393, height: 760 },
    isMobile: true,
    hasTouch: true,
  },
};
const lane = (kind, part, of) => async () => {
  const p = await b.newPage(kinds[kind]);
  p.on("pageerror", (e) => bad.push(`${kind}: ${e.message}`));
  await p.addInitScript(warp, 11 + part);
  await p.goto(url);
  await p.waitForFunction(() => window.ready);
  await p.evaluate(() => {
    // How deep two blocks are in each other, from their places and turns.
    const axes = (i) => {
        const [x, y, z, w] = test.data.slice(256 + i * 4, 260 + i * 4);
        return [
          [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
          [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
          [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
        ];
      },
      dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2],
      cross = (a, c) => [
        a[1] * c[2] - a[2] * c[1],
        a[2] * c[0] - a[0] * c[2],
        a[0] * c[1] - a[1] * c[0],
      ];
    window.deep = () => {
      const { data } = test,
        held = new Set([...test.crew.loads.values()].map((c) => c.id)),
        all = Array.from({ length: 64 }, (_, i) => i).filter(
          (i) => data[i * 4 + 3] > 0.5 && !held.has(i),
        ),
        turns = all.map(axes),
        found = [];
      all.forEach((i, m) => {
        for (let n = m + 1; n < all.length; n++) {
          const j = all[n],
            d = [0, 1, 2].map((a) => data[j * 4 + a] - data[i * 4 + a]);
          if (dot(d, d) > 2.9) continue;
          const ei = 0.49 * data[i * 4 + 3],
            ej = 0.49 * data[j * 4 + 3],
            A = turns[m],
            B = turns[n];
          let least = 9;
          for (const v of [
            ...A,
            ...B,
            ...A.flatMap((a) => B.map((c) => cross(a, c))),
          ]) {
            const l = Math.hypot(...v);
            if (l < 0.01) continue;
            const reach =
              ei * A.reduce((s, a) => s + Math.abs(dot(a, v)), 0) +
              ej * B.reduce((s, a) => s + Math.abs(dot(a, v)), 0);
            least = Math.min(least, (reach - Math.abs(dot(d, v))) / l);
            if (least <= 0) break;
          }
          if (least > 0.05) found.push([i, j, least]);
        }
      });
      return found;
    };
  });
  const ids = (await p.evaluate(() => test.ids())).filter(
    (id, i) => (!only || only.includes(id)) && i % of === part,
  );
  for (const id of ids) {
    const got = await p.evaluate((id) => {
      const out = [],
        n = test.steps(id);
      let moments = 0;
      for (let k = 0; k < n; k++) {
        test.go(id, k);
        dispatchEvent(new Event("scroll"));
        // The build is put up, and its parts come to rest.
        skip(420, () => {});
        const q = test.beats().find((o) => scrollY >= o.from && scrollY < o.to);
        for (let f = 0; f <= 1; f += 0.1) {
          if (q) scrollTo(0, q.from + (q.to - q.from) * (0.01 + 0.97 * f));
          dispatchEvent(new Event("scroll"));
          skip(40, () => {});
          if (!test.settled() || test.id() !== id) continue;
          moments++;
          for (const [i, j, e] of window.deep()) out.push({ k, f, i, j, e });
        }
      }
      // Where a story has moved the blocks far from their places, they go back before the build falls. Looked at in every picture.
      if (["lead-work", "approach"].includes(id)) {
        const f = "on leaving";
        test.go(test.ids()[test.ids().indexOf(id) - 1]);
        let was = null,
          fell = false;
        skip(30, () => {
          const { S, data } = test;
          // They have to be there when it begins to fall.
          if (S.f && !fell)
            for (let i = 0; i < 64; i++)
              if (
                [0, 1, 2].some(
                  (a) => Math.abs(data[i * 4 + a] - was[i * 4 + a]) > 0.5,
                )
              )
                out.push({ k: n - 1, f, i, j: -1, e: 1 });
          fell ||= S.f > 0;
          was = data.slice(0, 256);
          if (fell) return;
          moments++;
          for (const [i, j, e] of window.deep())
            out.push({ k: n - 1, f, i, j, e });
        });
      }
      return { out, moments };
    }, id);
    sum.moments += got.moments;
    if (!got.moments) bad.push(`${kind}, ${id}: never came to rest`);
    const pairs = new Map();
    for (const o of got.out) {
      const key = `${o.i} and ${o.j}`,
        was = pairs.get(key);
      if (!was || was.e < o.e) pairs.set(key, o);
    }
    for (const [key, o] of pairs)
      bad.push(
        o.j < 0
          ? `${kind}, ${id}: block ${o.i} is not in its place when the build falls`
          : `${kind}, ${id}, step ${o.k + 1} ${o.f >= 0 ? `at ${Math.round(o.f * 100)} %` : o.f}: blocks ${key} are ${o.e.toFixed(2)} deep in each other`,
      );
  }
  await p.close();
};
await together([
  lane("desktop", 0, 2),
  lane("phone", 0, 2),
  lane("desktop", 1, 2),
  lane("phone", 1, 2),
]);
await b.close();
console.log(
  bad.length
    ? bad.join("\n")
    : `clip: no block inside another one at ${sum.moments} moments`,
);
process.exitCode = bad.length ? 1 : 0;
