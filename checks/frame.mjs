// Every finished build should sit inside the part of the screen the layout gives it: below the header, off the edges and clear of the words.
import { finish, go, hand, launch, screens as usual, visit } from "./page.mjs";
const screens = {
    desktop: usual.desktop,
    laptop: { viewport: { width: 1280, height: 640 } },
    "small window": { viewport: { width: 1180, height: 690 } },
    "large screen": { viewport: { width: 1920, height: 1080 } },
    tablet: { viewport: { width: 820, height: 1180 }, ...hand },
    phone: usual.phone,
    "small phone": { viewport: { width: 360, height: 640 }, ...hand },
  },
  one = [
    "top",
    "work",
    "architecture",
    "ai-work",
    "security",
    "delivery",
    "lead-work",
    "history",
    "approach",
    "away",
    "games",
    "cars",
  ],
  b = await launch(),
  bad = [];
// All headings start at the same height, clear of the row of topics.
const headings = async (p, screen) => {
  const all = await p.evaluate(async () => {
      const out = [];
      for (const s of test.secs.slice(1)) {
        test.go(s.el.id);
        await new Promise((r) => setTimeout(r, 700));
        const [l, t, r] = test.words()[0],
          m = document.getElementById("marks").getBoundingClientRect();
        out.push([
          s.el.id,
          t,
          m.width && m.top < innerHeight / 2 && l < m.right && r > m.left
            ? m.bottom
            : 0,
        ]);
      }
      return out;
    }),
    line = all[0][1];
  for (const [id, top, marks] of all) {
    if (Math.abs(top - line) > 1)
      bad.push(
        `${screen}: the heading of ${id} starts at ${top}, the others at ${line}`,
      );
    if (!screens[screen].hasTouch && top < marks + 4)
      bad.push(`${screen}: the heading of ${id} touches the row of topics`);
  }
};
await Promise.all(
  Object.entries(screens).map(async ([screen, options]) => {
    const p = await visit(b, options, (e) => bad.push(`${screen}: ${e}`));
    // Every step brings something new: other words, or the light moves on to another fact.
    for (const step of await p.evaluate(() =>
      test
        .beats()
        .filter(({ s, k }) => {
          const { flow } = s.lay;
          return (
            !flow[k].length ||
            (k &&
              !s.boards.some((b) => b.turn === k) &&
              flow[k].every((a) => flow[k - 1].some((c) => c.of === a.of)))
          );
        })
        .map(({ s, k }) => `${s.el.id}, step ${k}`),
    ))
      bad.push(`${screen} ${step}: nothing new`);
    // No title or text is clearly wider than the room it was given. Measured twice, as after turning a phone.
    for (const again of [false, true]) {
      if (again) {
        await p.evaluate(() => dispatchEvent(new Event("resize")));
        await p.waitForTimeout(600);
      }
      for (const text of await p.evaluate(() =>
        [...document.querySelectorAll("section :is(h3, p)")]
          .filter((e) => e.offsetWidth && e.scrollWidth > e.offsetWidth * 1.1)
          .map((e) => e.textContent.trim().slice(0, 30)),
      ))
        bad.push(`${screen}: "${text}" is wider than its place`);
    }
    // The stage turns with the scroll, so both ends of a section have to fit.
    const ends = await p.evaluate(
      (one) =>
        one.flatMap((i) => {
          const n = test.steps(i);
          return n > 1
            ? [
                [i, 0],
                [i, n - 1],
              ]
            : [[i, 0]];
        }),
      one,
    );
    for (const [i, n] of ends) {
      await go(p, i, n);
      await p.waitForTimeout(n ? 700 : 1300);
      const [l, t, r, u, words, near] = await p.evaluate((id) => {
        let a = [1e9, 1e9, -1e9, -1e9];
        const each = [];
        // Blocks in the hands of a robot are on their way and do not count.
        const held = new Set([...test.crew.loads.values()].map((l) => l.id));
        for (let i = 0; i < 64; i++)
          for (let k = 0; k < 8 && !held.has(i); k++) {
            if (!k) each.push([1e9, 1e9, -1e9, -1e9]);
            const [x, y] = test.toPx(
              [0, 1, 2].map(
                (n) => test.data[i * 4 + n] + (k & (1 << n) ? 0.48 : -0.48),
              ),
            );
            const add = (a) => [
              Math.min(a[0], x),
              Math.min(a[1], y),
              Math.max(a[2], x),
              Math.max(a[3], y),
            ];
            a = add(a);
            each[each.length - 1] = add(each.at(-1));
          }
        // Close views run off the screen on purpose: beside the words on the side away from them, below the words a little on both.
        const { c, lay } = test.secs.find((s) => s.el.id === id),
          stack = test.mode().stack;
        return [
          ...a,
          // A build across the whole screen may pass below the words, and entries may stand around a build. There every block counts for itself, against every card. On a large screen the boats of the lighthouse reach a few pixels under the cards, far below them.
          test
            .words()
            .some((w) =>
              (c.wide || lay.slots || innerWidth > 1500 ? each : [a]).some(
                ([l, t, r, u]) =>
                  r > w[0] + 6 && l < w[2] - 6 && u > w[1] + 6 && t < w[3] - 12,
              ),
            ),
          stack
            ? c.close
              ? [0.05, 0.05]
              : [0, 0]
            : c.near
              ? c.right
                ? [0.3, 0]
                : [0, 0.3]
              : [0, 0],
        ];
      }, i);
      const { width: W, height: H } = options.viewport,
        says = [];
      if (l < -2 - near[0] * (r - l) || r > W + 2 + near[1] * (r - l))
        says.push(
          `past the side (${Math.round(l)} to ${Math.round(r)} of ${W})`,
        );
      if (t < (W < 800 ? 40 : 60))
        says.push(`under the header (top ${Math.round(t)})`);
      if (u > H) says.push(`past the bottom (${Math.round(u)} of ${H})`);
      const share = Math.max((r - l) / W, (u - t) / H);
      if (share < 0.19) says.push(`tiny (${share.toFixed(2)})`);
      if (words) says.push("behind or across the words");
      if (says.length)
        bad.push(`${screen} ${i}, step ${n}: ${says.join("; ")}`);
    }
    await headings(p, screen);
    await p.close();
  }),
);
// Where the words change sides, the old build is still there, whole, until its blocks fall. No screenshot shows that.
{
  const p = await visit(b, screens.desktop, (e) => bad.push(`old build: ${e}`));
  for (const [from, to] of [
    ["architecture", "ai-work"],
    ["ai-work", "architecture"],
    ["approach", "away"],
    ["ai-work", "delivery"],
  ]) {
    await go(p, from);
    await p.waitForTimeout(500);
    const least = await p.evaluate(
      ([from, to]) =>
        new Promise((done) => {
          const old = document.getElementById(from).dataset.b;
          let least = 1;
          // What is under the shaped pieces of a build is not seen before either.
          const own = [...Array(64).keys()].filter(
              (i) => test.data[i * 4 + 3] > 0.5,
            ),
            start = performance.now(),
            look = () => {
              let all = 0;
              // A block under a shaped piece is not gone: the piece is there instead.
              for (const i of own)
                all +=
                  Math.min(1, test.data[i * 4 + 3] + test.under(old, i)) /
                  own.length;
              least = Math.min(least, all);
              if (performance.now() - start < 130) requestAnimationFrame(look);
              else done(least);
            };
          test.go(to, 0);
          requestAnimationFrame(look);
        }),
      [from, to],
    );
    if (least < 0.9)
      bad.push(
        `${from} to ${to}: only ${Math.round(least * 100)}% of the old build is left at once`,
      );
  }
  await p.close();
}
await b.close();
finish("frame", bad);
