// Every finished build should sit inside the part of the screen the layout gives it: below the header, off the edges and clear of the words.
import { finish, launch, listen, url } from "./page.mjs";
const touch = { isMobile: true, hasTouch: true },
  screens = {
    desktop: { viewport: { width: 1440, height: 900 } },
    laptop: { viewport: { width: 1280, height: 640 } },
    "small window": { viewport: { width: 1180, height: 690 } },
    "large screen": { viewport: { width: 1920, height: 1080 } },
    tablet: { viewport: { width: 820, height: 1180 }, ...touch },
    phone: { viewport: { width: 393, height: 760 }, ...touch },
    "small phone": { viewport: { width: 360, height: 640 }, ...touch },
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
await Promise.all(
  Object.entries(screens).map(async ([screen, options]) => {
    const p = await b.newPage(options);
    listen(p, (e) => bad.push(`${screen}: ${e}`));
    await p.goto(url);
    await p
      .waitForFunction(() => window.ready, null, { timeout: 6000 })
      .catch(() => {});
    if (
      !(await p.evaluate(() =>
        document.documentElement.classList.contains("live"),
      ))
    ) {
      bad.push(`${screen}: the plain page instead of the scene`);
      return p.close();
    }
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
      await p.evaluate(([i, n]) => test.go(i, n), [i, n]);
      await p.waitForTimeout(120);
      await p.waitForFunction(() => test.settled(), null, { timeout: 15000 });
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
    await p.close();
  }),
);
// Where the words change sides, the old build is still there, whole, until its blocks fall. No screenshot shows that.
{
  const p = await b.newPage(screens.desktop);
  listen(p, (e) => bad.push(`old build: ${e}`));
  await p.goto(url);
  await p.waitForFunction(() => window.ready);
  for (const [from, to] of [
    ["architecture", "ai-work"],
    ["ai-work", "architecture"],
    ["approach", "away"],
    ["ai-work", "delivery"],
  ]) {
    await p.evaluate((i) => test.go(i, 0), from);
    await p.waitForTimeout(150);
    await p.waitForFunction(() => test.settled(), null, { timeout: 15000 });
    await p.waitForTimeout(500);
    const least = await p.evaluate(
      (to) =>
        new Promise((done) => {
          let least = 1;
          const start = performance.now(),
            look = () => {
              let all = 0;
              for (let i = 0; i < 64; i++)
                all += Math.min(1, test.data[i * 4 + 3]) / 64;
              least = Math.min(least, all);
              if (performance.now() - start < 130) requestAnimationFrame(look);
              else done(least);
            };
          test.go(to, 0);
          requestAnimationFrame(look);
        }),
      to,
    );
    if (least < 0.9)
      bad.push(
        `${from} to ${to}: only ${Math.round(least * 100)}% of the old build is left at once`,
      );
  }
  await p.close();
}
// All headings start at the same height, clear of the marks of the chapter, and the largest builds fill the screen.
await Promise.all(
  [
    [1440, 900],
    [1280, 720],
    [1024, 600],
    [393, 760, true],
  ].map(async ([width, height, isMobile]) => {
    const p = await b.newPage({
        viewport: { width, height },
        isMobile,
        hasTouch: isMobile,
      }),
      say = (t) => bad.push(`${width}x${height}: ${t}`);
    await p.goto(url);
    await p.waitForFunction(() => window.ready, null, { timeout: 9000 });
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
    });
    const line = all[0][1];
    for (const [id, top, marks] of all) {
      if (Math.abs(top - line) > 1)
        say(`the heading of ${id} starts at ${top}, the others at ${line}`);
      if (!isMobile && top < marks + 4)
        say(`the heading of ${id} touches the marks`);
    }
    if (width === 1440 || isMobile)
      for (const [id, least] of isMobile
        ? [["cars", 0.21]]
        : [
            ["architecture", 0.63],
            ["cars", 0.65],
          ]) {
        await p.evaluate((id) => test.go(id), id);
        await p.waitForTimeout(5000);
        const [w, h] = await p.evaluate(() => {
          const v = Array.from({ length: 64 }, (_, i) =>
            test.toPx([...test.data.slice(i * 4, i * 4 + 3)]),
          );
          return [0, 1].map(
            (k) =>
              Math.max(...v.map((q) => q[k])) - Math.min(...v.map((q) => q[k])),
          );
        });
        const share = isMobile ? h / height : w / width;
        if (share < least)
          say(
            `${id} fills only ${Math.round(share * 100)}% of the ${isMobile ? "height" : "width"}`,
          );
      }
    await p.close();
  }),
);
// On a wide screen the words are one column: heading, plank and cards begin on one edge, plank and cards end on one, and every plank with a topic is equally high.
await Promise.all(
  [
    [1440, 860],
    [1280, 640],
    [1920, 1080],
  ].map(async ([width, height]) => {
    const p = await b.newPage({ viewport: { width, height } });
    listen(p, (e) => bad.push(`${width}x${height}: ${e}`));
    await p.goto(url);
    await p.waitForFunction(() => window.ready, null, { timeout: 9000 });
    const all = [];
    for (const id of [
      "work",
      "architecture",
      "ai-work",
      "delivery",
      "security",
      "lead-work",
      "credentials",
      "approach",
      "away",
      "games",
    ]) {
      await p.evaluate((id) => test.go(id), id);
      await p.waitForFunction(() => test.shown(), null, { timeout: 9000 });
      all.push(
        await p.evaluate((id) => {
          // As drawn, not as planned: the plank, the boards of the cards and the first letter, seen from the front.
          const sign = test.sign(),
            left = sign.lay.x,
            edge = (m) => [
              left + m.position.x - m.scale.x / 2,
              left + m.position.x + m.scale.x / 2,
            ],
            own = sign.lay.slots ? sign.lay.boards.slice(0, 1) : null;
          return {
            id,
            topic: !!document.querySelector(`#${id} .label`),
            high: sign.strip.scale.y,
            plank: edge(sign.strip).map((x, k) => x + (k ? -4 : 4)),
            head: left + sign.letters[0].x,
            // Where every card has a place of its own, only the first one stands under the plank.
            cards: (own ?? sign.lay.boards).flatMap((b) => {
              const { g, m } = sign.slabs[sign.lay.boards.indexOf(b)],
                [l, r] = edge(m);
              return b.on && !b.quiet
                ? [[l + g.position.x, r + g.position.x]]
                : [];
            }),
            // Words without a card begin there, too.
            words: [...document.querySelectorAll(`#${id} .bit.now`)]
              .filter((e) => !e.closest(".fact") && !e.matches("h2, .label"))
              .map((e) => e.getBoundingClientRect().left),
          };
        }, id),
      );
    }
    const say = (t) => bad.push(`${width}x${height}: ${t}`),
      off = (a, b) => Math.abs(a - b) > 1,
      high = all.find((s) => s.topic).high;
    for (const s of all) {
      const [l, r] = s.plank;
      if (off(s.head, l))
        say(`the heading of ${s.id} does not begin at the plank`);
      if (s.cards.some((c) => off(c[0], l)) || s.words.some((x) => off(x, l)))
        say(`the words of ${s.id} do not begin where the plank does`);
      if (s.cards.some((c) => off(c[1], r)))
        say(`the cards of ${s.id} do not end where the plank does`);
      if (s.topic && off(s.high, high))
        say(`the plank of ${s.id} is ${s.high} high, the first one ${high}`);
    }
    await p.close();
  }),
);
await b.close();
finish("frame", bad);
