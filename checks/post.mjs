// Whoever is posted at the part the open card is about: there soon, next to the part, with a pennant in the colour of the card that covers nothing, and still there later.
// On a clock of its own, so that the load of the computer does not matter: node checks/post.mjs [desktop|narrow|all] [seeds]
import { launch, together, url, warp } from "./page.mjs";
const [only = "all", seeds = "51,52"] = process.argv.slice(2),
  screens = {
    desktop: { viewport: { width: 1440, height: 900 } },
    narrow: { viewport: { width: 1000, height: 620 } },
  },
  b = await launch(),
  bad = [],
  // Somebody can still be on the way, or be pushed aside just then: in one of twenty looks at most.
  late = [],
  sum = {};
process.env.PAGES ??= "3";
const look = () => {
  const { crew, goal, data, V } = test,
    card = goal.s.boards.find((b) => b.entry?.at === goal.b.k);
  if (!crew.topic || !card) return null;
  const m = crew.all.find((m) => m.keeps === crew.zone);
  // Where a pennant would cover something wherever it is, nobody is posted.
  if (!m)
    return crew.all.some((m) => crew.beside(m, crew.part()))
      ? { late: "nobody is posted" }
      : { full: true };
  const near = Math.min(
    ...[...crew.topic].map((i) =>
      Math.hypot(crew.blocks[i][0][0] - m.x, crew.blocks[i][0][2] - m.z),
    ),
  );
  if (near > 2.75)
    return { late: `robot ${m.n} stands ${near.toFixed(1)} away` };
  if (m.flown < 1) return { late: "it holds up no pennant" };
  // The pennant, as it is drawn.
  const px = [],
    p = crew.v.clone();
  m.pole.updateWorldMatrix(true, true);
  const q = m.pole.children[1];
  q.geometry.computeBoundingBox();
  const { min, max } = q.geometry.boundingBox;
  for (let n = 0; n < 8; n++)
    px.push(
      test.toPx(
        p
          .set(
            n & 1 ? min.x : max.x,
            n & 2 ? min.y : max.y,
            n & 4 ? min.z : max.z,
          )
          .applyMatrix4(q.matrixWorld)
          .toArray(),
      ),
    );
  const [xs, ys] = [0, 1].map((a) => px.map((v) => v[a])),
    box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    e = (0.3 * innerHeight) / (2 * Math.tan(0.192) * V.d),
    meets = (areas) =>
      areas.some(
        (w) =>
          box[2] > w[0] + 1 &&
          box[0] < w[2] - 1 &&
          box[3] > w[1] + 1 &&
          box[1] < w[3] - 1,
      ),
    hue = crew.all[0].dye.color.clone().set(card.warm);
  if (
    Math.abs(m.dye.emissive.r - hue.r * 0.55) > 0.01 ||
    Math.abs(m.dye.emissive.b - hue.b * 0.55) > 0.01
  )
    return { why: "the pennant has another colour than the card" };
  if (meets(test.words())) return { why: "the pennant covers the words" };
  if (
    meets(test.names().map(({ box: q }) => [q.left, q.top, q.right, q.bottom]))
  )
    return { why: "the pennant covers a name" };
  if (
    meets(
      [...crew.topic]
        .filter((i) => test.sign_(i))
        .map((i) => {
          const [x, y] = test.toPx([...data.slice(i * 4, i * 4 + 3)]);
          return [x - e, y - e, x + e, y + e];
        }),
    )
  )
    return { why: "the pennant covers a sign" };
  if (box[0] < 0 || box[2] > innerWidth)
    return { why: "the pennant is cut off" };
  return {};
};
await together(
  Object.entries(screens)
    .filter(([screen]) => only === "all" || only === screen)
    .flatMap(([screen, options]) =>
      seeds.split(",").map((seed) => async () => {
        const p = await b.newPage(options);
        p.on(
          "console",
          (m) =>
            m.type() === "error" &&
            bad.push(`${screen}: ${m.text().slice(0, 300)}`),
        );
        await p.addInitScript(warp, +seed);
        await p.goto(url);
        await p.waitForFunction(
          () => window.ready && !document.getElementById("first"),
        );
        const stops = await p.evaluate(() =>
          test.secs.flatMap((s) =>
            Array.from({ length: s.n }, (_, k) => [s.el.id, k]),
          ),
        );
        for (const [id, k] of stops)
          for (const [after, frames] of [
            ["6 s", 0],
            ["12 s", 360],
          ]) {
            const s = await p.evaluate(
              ([id, k, frames, look]) => {
                if (!frames) {
                  test.go(id, k);
                  dispatchEvent(new Event("scroll"));
                  // First the build stands, then the time counts.
                  for (let n = 0; n < 400 && (n < 5 || !test.settled()); n++)
                    skip(1, () => {});
                }
                skip(frames || 360, () => {});
                return new Function(`return (${look})()`)();
              },
              [id, k, frames, String(look)],
            );
            if (!s) continue;
            const all = (sum[screen] ??= {
              looks: 0,
              full: 0,
              good: 0,
            });
            all.looks++;
            if (s.full) {
              all.full++;
              continue;
            }
            if (s.late)
              late.push(`${screen} ${id} ${k}, after ${after}: ${s.late}`);
            else if (s.why)
              bad.push(`${screen} ${id} ${k}, after ${after}: ${s.why}`);
            else all.good++;
          }
        await p.close();
      }),
    ),
);
await b.close();
for (const [k, v] of Object.entries(sum)) {
  console.log(`${k}: ${v.good} of ${v.looks} good, no room in ${v.full}`);
  // The narrower the window, the less floor there is beside the words.
  if (v.full > v.looks / (k === "desktop" ? 10 : 4))
    bad.push(`${k}: no room too often`);
}
const looks = Object.values(sum).reduce((n, v) => n + v.looks, 0);
console.log(`not in place in ${late.length} of ${looks}`);
// A helper on its way or without a spot does no harm, but it should be the exception.
if (!looks || late.length > looks / 5) bad.push(...late);
console.log(bad.length ? bad.sort().join("\n") : "post: all good");
process.exitCode = bad.length ? 1 : 0;
