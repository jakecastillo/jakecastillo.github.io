// Is scrolling even? The same movement of the wheel has to do the same everywhere: turn the stage by the same amount, leave it there, and bring something new after about the same way.
import { launch, url } from "./page.mjs";
const b = await launch(),
  bad = [],
  NOTCH = 100;
const visit = async (screen, options) => {
  const p = await b.newPage(options);
  p.on("pageerror", (e) => bad.push(`${screen}: ${e.message}`));
  await p.goto(url);
  await p.waitForFunction(() => window.ready);
  await p.waitForTimeout(1800);
  const state = () =>
      p.evaluate(() => ({
        y: test.hand.y,
        u: test.hand.u,
        id: test.id(),
        chapter: test.goal.s.chapter.from,
        beat: test.goal.b.n,
      })),
    roll = async (n) => {
      await p.evaluate((d) => scrollBy(0, d), n);
      await p.waitForTimeout(620);
      // On a busy computer the camera needs longer to come to rest.
      let was = await state();
      for (let i = 0; i < 20; i++) {
        await p.waitForTimeout(60);
        const now = await state();
        if (Math.abs(now.y - was.y) < 2e-5) return now;
        was = now;
      }
      return was;
    };
  // Inside a chapter: every notch turns the stage by the same amount, and it stays.
  for (const id of ["history", "delivery", "architecture"]) {
    await p.evaluate((id) => test.go(id), id);
    await p.waitForFunction(() => test.settled(), null, { timeout: 9000 });
    // The camera has come to rest, too.
    await p.waitForTimeout(1500);
    const first = await state(),
      turns = [];
    let was = first;
    for (let k = 0; k < 5; k++) {
      const now = await roll(NOTCH);
      turns.push(now.y - was.y);
      was = now;
    }
    const mean = turns.reduce((s, v) => s + v) / turns.length;
    if (!(mean > 0.012))
      bad.push(
        `${screen} ${id}: a notch turns the stage by ${mean.toFixed(4)}`,
      );
    if (turns.some((v) => Math.abs(v - mean) > mean * 0.05))
      bad.push(
        `${screen} ${id}: uneven turns ${turns.map((v) => v.toFixed(4)).join(" ")}`,
      );
    await p.waitForTimeout(1200);
    if (Math.abs((await state()).y - was.y) > 0.001)
      bad.push(`${screen} ${id}: the stage turns back by itself`);
    for (let k = 0; k < 5; k++) was = await roll(-NOTCH);
    if (Math.abs(was.y - first.y) > 0.001 || was.beat !== first.beat)
      bad.push(`${screen} ${id}: scrolling back shows another picture`);
  }
  // Through the whole page: how far to the next new thing, and does a new thing always show?
  const beats = await p.evaluate(() =>
      test.beats().map(({ s, k, from, to }) => ({
        id: s.el.id,
        k,
        share: (to - from) / innerHeight,
        shows: s.lay.flow[k].length,
        new: k
          ? // Either new words, or the light moves on to another fact.
            s.boards.some((b) => b.turn === k) ||
            s.lay.flow[k].some(
              (a) => !s.lay.flow[k - 1].some((c) => c.of === a.of),
            )
          : true,
      })),
    ),
    // The first step is a little shorter on purpose.
    ways = [...new Set(beats.slice(1).map((x) => x.share.toFixed(2)))];
  for (const x of beats)
    if (!x.new || !x.shows) bad.push(`${screen} ${x.id} ${x.k}: nothing new`);
  if (ways.length > 2 || beats.some((x) => x.share > 1.05))
    bad.push(`${screen}: steps of ${ways.join(", ")} screens`);
  console.log(
    `${screen}: ${beats.length} steps, the first of ${beats[0].share.toFixed(2)} and the others of ${ways.join(" or ")} screens, ${beats.reduce((s, x) => s + x.share, 0).toFixed(1)} screens in all`,
  );
  // Resting on a border must not flip the page to and fro.
  await p.evaluate(() =>
    scrollTo(
      0,
      Math.ceil(test.beats().find((x) => x.s.el.id === "delivery").from),
    ),
  );
  await p.waitForTimeout(300);
  const on = (await state()).beat;
  for (const d of [-20, 20, -30, 30]) {
    await p.evaluate((d) => scrollBy(0, d), d);
    await p.waitForTimeout(120);
    if ((await state()).beat !== on)
      bad.push(`${screen}: a trembling hand flips the page`);
  }
  await p.close();
};
await Promise.all([
  visit("desktop", { viewport: { width: 1440, height: 860 } }),
  visit("phone", {
    viewport: { width: 393, height: 760 },
    isMobile: true,
    hasTouch: true,
  }),
]);
await b.close();
console.log(bad.length ? [...new Set(bad)].join("\n") : "even: all good");
process.exitCode = bad.length ? 1 : 0;
