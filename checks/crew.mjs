// Watches the robots while they work: all four stay in view, nobody covers words, carried blocks touch nothing, and every section shows two of them working together.
import { launch, together, url } from "./page.mjs";
const touch = { isMobile: true, hasTouch: true },
  screens = {
    desktop: { viewport: { width: 1440, height: 900 } },
    // The narrower the window, the less floor there is beside the words.
    narrow: { viewport: { width: 1000, height: 620 } },
    phone: { viewport: { width: 393, height: 760 }, ...touch },
  },
  lanes = [
    ["top", "work", "ai-work", "security"],
    ["delivery", "lead-work", "history", "skills"],
    ["skills-ai", "skills-cloud", "approach"],
    ["away", "games", "cars", "contact"],
    ["toolkit"],
  ];
const b = await launch(),
  bad = [],
  // Who does what is left to chance, so in one view nobody may have got to work yet.
  sum = { hatch: 0, jobs: 0, carried: 0 };
const watch = () => {
  const box = (p, q, h) => {
      const [x, y, z, w] = q;
      return {
        p,
        h,
        a: [
          [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
          [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
          [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
        ],
      };
    },
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross = (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ],
    // How deep two boxes sit in one another (separating axes).
    depth = (A, B) => {
      const d = A.p.map((v, i) => v - B.p[i]);
      if (Math.hypot(...d) > 1.75) return -1;
      let least = 9;
      const axes = [...A.a, ...B.a];
      for (const a of A.a) for (const c of B.a) axes.push(cross(a, c));
      for (const n of axes) {
        const l = Math.hypot(...n);
        if (l < 0.01) continue;
        let s = -Math.abs(dot(d, n));
        for (let i = 0; i < 3; i++)
          s +=
            Math.abs(dot(A.a[i], n)) * A.h[i] +
            Math.abs(dot(B.a[i], n)) * B.h[i];
        least = Math.min(least, s / l);
      }
      return least;
    };
  const o = (window.seen = {
    n: 0,
    out: {},
    words: {},
    names: {},
    load: 0,
    body: 0,
    deep: 0,
    open: [0, 0, 0, 0],
    hole: 0,
    jobs: new Set(),
    close: 0,
  });
  const step = () => {
    if (window.seen !== o) return;
    requestAnimationFrame(step);
    if (++o.n % 5) return;
    const { data, crew } = test,
      block = (i) =>
        box(
          [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]],
          [...data.slice(256 + i * 4, 260 + i * 4)],
          Array(3).fill(data[i * 4 + 3] * 0.49),
        ),
      all = Array.from({ length: 64 }, (_, i) => block(i)),
      words = test.shown() ? test.words() : [];
    for (const l of crew.loads.values()) {
      if (l.crew || l.by) o.jobs.add(l.id + "");
      for (let i = 0; i < 64; i++) {
        if (i === l.id) continue;
        const d = depth(all[l.id], all[i]);
        if (d > 0.04) {
          o.load++;
          o.note = `${l.crew ? "service" : "haul"} up ${!!l.up} by ${l.by ? l.by.n : "-"}, block ${l.id} at ${l.p.map((v) => v.toFixed(2))}, home ${l.home.map((v) => v.toFixed(2))}, other ${i} at ${all[i].p.map((v) => v.toFixed(2))}${[...crew.loads.values()].some((q) => q.id === i) ? " (also carried)" : ""}`;
        }
        o.deep = Math.max(o.deep, d);
      }
    }
    // Two robots in one place are one lump.
    if (
      crew.all.some((m) =>
        crew.all.some(
          (q) =>
            q.n > m.n &&
            ![m, q].some((r) => r.hidden || r.on || r.fly) &&
            Math.abs(m.y - q.y) < 0.4 &&
            Math.hypot(m.x - q.x, m.z - q.z) < 0.6 * crew.big,
        ),
      )
    )
      o.close++;
    for (const m of crew.all) {
      // A hatch closes behind its robot, whether that is above or below, and never opens in the middle of the words.
      const gap = m.hatch.visible && m.hatch.scale.x > 0.05;
      o.open[m.n] = gap ? o.open[m.n] + 1 : 0;
      if (gap && words.length) {
        const [x, y] = test.toPx([m.hatch.position.x, 0, m.hatch.position.z]);
        if (words.some((w) => x > w[0] && x < w[2] && y > w[1] && y < w[3]))
          o.ink = (o.ink ?? 0) + 1;
      }
      o.hole = Math.max(o.hole, o.open[m.n]);
      if (m.hidden) continue;
      const k = crew.big,
        me = box(
          [m.x, m.y + 0.5 * k, m.z],
          [0, Math.sin(m.yaw / 2), 0, Math.cos(m.yaw / 2)],
          [0.36 * k, 0.4 * k, 0.3 * k],
        );
      if (
        all.some(
          (c, i) =>
            ![...crew.loads.values()].some((l) => l.id === i) &&
            // Brushing an edge while turning round (a tenth of a block at most) cannot be seen.
            depth(me, c) > 0.15 &&
            ((o.which = `${i} at ${c.p.map((v) => v.toFixed(2))}`), true),
        )
      ) {
        o.body++;
        o.stuck = `robot ${m.n} at ${m.x.toFixed(1)},${m.z.toFixed(1)} busy ${m.busy} job ${!!m.job} solid ${crew.solid[crew.cell(m.x, m.z)]}, block ${o.which}`;
      }
      const [x, y] = test.toPx([m.x, m.y + 0.5, m.z]);
      // Nor in front of the names beside the stacks of the toolkit.
      if (test.leaf().there) {
        const foot = test.toPx([m.x, m.y, m.z])[1],
          head = test.toPx([m.x, m.y + 0.8 * k, m.z])[1],
          half = 0.45 * (foot - head);
        if (
          test
            .leaf()
            .boxes.some(
              (w) =>
                x + half > w[0] &&
                x - half < w[2] &&
                foot > w[1] &&
                head < w[3],
            )
        ) {
          o.names[m.n] = (o.names[m.n] || 0) + 1;
          o.whose = `at ${m.x.toFixed(1)},${m.y.toFixed(1)},${m.z.toFixed(1)} veil ${crew.veil[crew.cell(m.x, m.z)]} busy ${m.busy} job ${!!m.job} gait ${m.gait}`;
        }
      }
      // Walking back into view is fine; standing out there is not.
      if (!m.job && (x < 0 || x > innerWidth || y < 40 || y > innerHeight)) {
        o.out[m.n] = (o.out[m.n] || 0) + 1;
        o.where = `at ${m.x.toFixed(1)},${m.z.toFixed(1)} screen ${x | 0},${y | 0} veil ${crew.veil[crew.cell(m.x, m.z)].toFixed(1)} going to ${m.dest?.map((v) => v.toFixed(1))} busy ${m.busy} job ${!!m.job}`;
      }
      if (
        words.some((w) => x > w[0] && x < w[2] && y > w[1] && y < w[3]) &&
        !crew.behind(m.x, m.z)
      ) {
        o.words[m.n] = (o.words[m.n] || 0) + 1;
        o.why = `at ${m.x.toFixed(1)},${m.y.toFixed(1)},${m.z.toFixed(1)} screen ${x | 0},${y | 0} veil ${crew.veil[crew.cell(m.x, m.z)]} busy ${m.busy} job ${!!m.job} fly ${!!m.fly} down ${!!m.down}`;
      }
    }
  };
  step();
};
await together(
  Object.entries(screens).flatMap(([screen, options]) =>
    lanes.map((list) => async () => {
      const p = await b.newPage(options);
      p.on("pageerror", (e) => bad.push(`${screen}: ${e.message}`));
      p.on(
        "console",
        (m) =>
          m.type() === "error" &&
          bad.push(`${screen}: ${m.text().slice(0, 200)}`),
      );
      await p.goto(url);
      await p.waitForFunction(() => window.ready);
      for (const i of list) {
        await p.evaluate((i) => test.go(i), i);
        await p.waitForTimeout(120);
        await p.waitForFunction(() => test.settled(), null, { timeout: 15000 });
        await p.waitForTimeout(500);
        await p.evaluate(watch);
        // On a wide screen the scroll goes through all groups of the toolkit meanwhile, and the stacks move.
        for (let g = 0; g < 7; g++) {
          if (i === "toolkit")
            await p.evaluate((g) => {
              const q = test.beats().find((o) => o.s.el.id === "toolkit");
              scrollTo(0, q.from + ((q.to - q.from) * (g + 0.5)) / 7);
            }, g);
          await p.waitForTimeout(1215);
        }
        const s = await p.evaluate(() => {
          const s = window.seen;
          window.seen = null;
          return {
            ...s,
            jobs: s.jobs.size,
            n: Math.floor(s.n / 5),
            all: test.crew.all
              .map(
                (m) =>
                  `${m.n}:${m.hidden ? "under" : m.on ? "up" : "floor"}${m.busy ? " busy" : ""}${m.job ? " job" : ""}`,
              )
              .join(" "),
          };
        });
        const pc = (v) => Math.round((100 * v) / s.n),
          says = [];
        sum.jobs += s.jobs ? 1 : 0;
        // While the cube is pulled apart, its blocks stay where they are.
        // The first picture stays whole as well, and nobody takes a block out of a car that drives.
        if (s.jobs && i === "top")
          says.push("a robot took a block out of the first picture");
        // Whether they work soon enough, and keep apart, takes more than one look: work.mjs counts that.
        if (s.load)
          says.push(
            `carried block inside another in ${s.load} looks (up to ${s.deep.toFixed(2)}): ${s.note}`,
          );
        if (pc(s.close) > 25)
          says.push(`robots inside each other ${pc(s.close)}%`);
        if (pc(s.body) > 5)
          says.push(`robot inside a block ${pc(s.body)}%: ${s.stuck}`);
        for (const [k, v] of Object.entries(s.out))
          if (pc(v) > 8)
            says.push(`robot ${k} out of view ${pc(v)}% ${s.where}`);
        for (const [k, v] of Object.entries(s.words))
          if (pc(v) > 0)
            says.push(`robot ${k} over the words ${pc(v)}% ${s.why}`);
        for (const [k, v] of Object.entries(s.names))
          if (pc(v) > 0)
            says.push(`robot ${k} in front of a name ${pc(v)}% ${s.whose}`);
        if (s.hole > 12) says.push("a hatch stays open behind its robot");
        if (s.ink) says.push(`a hatch opens in the words (${s.ink} looks)`);
        if (says.length) bad.push(`${screen} ${i}: ${says.join("; ")}`);
      }
      const c = await p.evaluate(() => test.crew.stats);
      for (const k of ["hatch", "carried"]) sum[k] += c[k];
      await p.close();
    }),
  ),
);
await b.close();
console.log(
  `sections with a shared job ${sum.jobs}/${Object.keys(screens).length * lanes.flat().length}, blocks placed ${sum.carried}, trips under the floor ${sum.hatch}`,
);
console.log(bad.length ? bad.sort().join("\n") : "crew: all good");
process.exitCode = bad.length ? 1 : 0;
