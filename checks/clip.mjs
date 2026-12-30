// No block stands inside another one: in every finished build, and all the way through the movements that follow the scroll. The ways between the builds are checked when they are planned.
// node checks/clip.mjs [sections]
import { finish, launch, rulers, screens, together, visit } from "./page.mjs";
import { readFileSync } from "node:fs";
import { SHELVES } from "../src/builds.mjs";
import { rowAt, seats } from "../src/motion.mjs";
const only = process.argv[2]?.split(","),
  b = await launch(),
  bad = [];
// The way from the cube of tools to its seven stacks can stop and turn round anywhere, so all of it is measured.
{
  const { grid, home } = JSON.parse(
      readFileSync(new URL("../src/data/motion.json", import.meta.url)),
    ),
    seat = seats(grid, SHELVES);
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
const lane = (part, of) => async () => {
  const p = await visit(b, screens.desktop, (e) => bad.push(e), {
    seed: 11 + part,
  });
  await p.evaluate(rulers);
  const ids = (await p.evaluate(() => test.ids())).filter(
    (id, i) => (!only || only.includes(id)) && i % of === part,
  );
  for (const id of ids) {
    const { worst, moments } = await p.evaluate((id) => {
      // The deepest moment of every two blocks.
      const worst = {};
      let moments = 0;
      for (let k = 0; k < test.steps(id); k++) {
        test.go(id, k);
        dispatchEvent(new Event("scroll"));
        // The build is put up, and its parts come to rest.
        skip(420, () => {});
        const q = test.beats().find((o) => scrollY >= o.from && scrollY < o.to);
        for (let f = 0; f <= 10; f++) {
          if (q) scrollTo(0, q.from + (q.to - q.from) * (0.01 + 0.097 * f));
          dispatchEvent(new Event("scroll"));
          skip(40, () => {});
          if (!test.settled() || test.id() !== id) continue;
          moments++;
          const has = held(),
            all = [...Array(64).keys()]
              .filter((i) => test.data[i * 4 + 3] > 0.5 && !has.has(i))
              .map((i) => [i, window.blockBox(i)]);
          all.forEach(([i, A], n) => {
            for (const [j, B] of all.slice(n + 1)) {
              const deep = window.depth(A, B),
                pair = `${i} and ${j}`;
              if (deep > 0.05 && !(worst[pair]?.deep >= deep))
                worst[pair] = { deep, at: `step ${k + 1} at ${f * 10} %` };
            }
          });
        }
      }
      return { worst, moments };
    }, id);
    if (!moments) bad.push(`${id}: never came to rest`);
    for (const [pair, { deep, at }] of Object.entries(worst))
      bad.push(
        `${id}, ${at}: blocks ${pair} are ${deep.toFixed(2)} deep in each other`,
      );
  }
};
await together([lane(0, 2), lane(1, 2)]);
await b.close();
finish("clip", bad);
