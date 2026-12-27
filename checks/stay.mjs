// Long stays, on a clock that runs many times faster: whatever the robots start they also finish, nobody is left under the floor or inside somebody else, and no block jumps.
// node checks/stay.mjs [seconds per page] [desktop|phone] [sections]
import { launch, url, together } from "./page.mjs";
const [secs = 45, only, list] = process.argv.slice(2),
  b = await launch(),
  bad = [],
  sum = { minutes: 0, pairs: 0, trips: 0, close: 0 };
const kinds = {
  desktop: { viewport: { width: 1440, height: 900 } },
  phone: {
    viewport: { width: 393, height: 760 },
    isMobile: true,
    hasTouch: true,
  },
};
// Runs before the page: frames come from here, and most of them are not drawn.
const warp = (seed) => {
  let t = 0,
    fast = false,
    mute = false,
    id = 0,
    q = new Map();
  const real = requestAnimationFrame.bind(window),
    now = performance.now.bind(performance),
    tick = (n) => {
      const all = [...q.values()];
      q.clear();
      for (const f of all) f(n);
    };
  performance.now = () => (fast ? t : now());
  window.requestAnimationFrame = (f) => (q.set(++id, f), id);
  window.cancelAnimationFrame = (i) => q.delete(i);
  (function loop() {
    if (!fast) tick(now());
    real(loop);
  })();
  window.skip = (n, each) => {
    if (!fast) t = now();
    fast = mute = true;
    while (n--) {
      tick((t += 1000 / 60));
      each();
    }
    mute = false;
  };
  for (const k of ["drawElements", "drawArrays", "drawElementsInstanced"]) {
    const draw = WebGL2RenderingContext.prototype[k];
    WebGL2RenderingContext.prototype[k] = function (...a) {
      if (!mute) draw.apply(this, a);
    };
  }
  Math.random = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
};
const lane = (kind, stops, seed) => async () => {
  const p = await b.newPage(kinds[kind]);
  p.on("pageerror", (e) => bad.push(`${kind}: ${e.message}`));
  p.on(
    "console",
    (m) =>
      m.type() === "error" && bad.push(`${kind}: ${m.text().slice(0, 160)}`),
  );
  await p.addInitScript(warp, seed);
  await p.goto(url);
  await p.waitForFunction(() => window.ready);
  await p.evaluate(() => {
    const c = test.crew,
      o = (window.seen = { bad: [], pairs: 0, close: 0, frames: 0 }),
      long = {},
      // Something that lasts longer than it should is reported once.
      lasts = (key, is, s, what) => {
        long[key] = is ? (long[key] || 0) + 1 : 0;
        if (long[key] === Math.round(s * 60))
          o.bad.push(`section ${test.id()}: ${what}`);
      },
      receive = c.receive;
    c.receive = function (...a) {
      o.pairs++;
      return receive.apply(this, a);
    };
    let was = null,
      calm = 0;
    window.each = () => {
      o.frames++;
      const still =
        !test.busy() && test.S.T === test.goal.T && test.here() === test.goal.s;
      calm = still ? calm + 1 : 0;
      const at = test.data.slice(0, 256);
      if (calm > 60)
        for (let i = 0; i < 64; i++) {
          if (c.fixed?.[i]) continue;
          const d = Math.hypot(
            ...[0, 1, 2].map((k) => at[i * 4 + k] - was[i * 4 + k]),
          );
          // On its way with a robot under the floor nobody can see it move.
          const below = [at, was].every((v) => v[i * 4 + 1] < -0.6);
          if (d > 0.8 && !below)
            o.bad.push(
              `section ${test.id()}: block ${i} jumps ${d.toFixed(1)}`,
            );
        }
      was = at;
      const held = [...c.loads.values()];
      for (const l of held)
        if (l.up && l.by && l.by.hidden && l.by.y < -1.6 && l.p[1] > 0.3)
          o.bad.push(
            `section ${test.id()}: a block stays above while its robot goes down`,
          );
      lasts("loads", still && held.length, 30, "a block is out for 30 s");
      for (const m of c.all) {
        lasts(
          "under" + m.n,
          still && m.hidden,
          6,
          `robot ${m.n} is under the floor for 6 s`,
        );
        const busy = held.some((l) => l.by === m || l.crew?.includes(m));
        lasts(
          "arms" + m.n,
          still && m.reach > 0.5 && !busy && !m.letter && !m.on && !m.fly,
          1,
          `robot ${m.n} holds up empty hands for 1 s`,
        );
        for (const n of c.all) {
          if (n.n <= m.n || !still) continue;
          const into =
            ![m, n].some((r) => r.hidden || r.on || r.fly) &&
            Math.abs(m.y - n.y) < 0.5 &&
            Math.hypot(m.x - n.x, m.z - n.z) < 0.45 * c.big;
          if (into) o.close++;
          lasts(
            m.n + "in" + n.n,
            into,
            1.5,
            `robots ${m.n} and ${n.n} stand inside each other for 1.5 s`,
          );
        }
      }
    };
  });
  const share = (secs * 1000) / stops.length;
  for (const i of stops) {
    const end = Date.now() + share;
    await p.evaluate((i) => test.go(i), i);
    while (Date.now() < end) await p.evaluate(() => skip(240, each));
  }
  const o = await p.evaluate(() => ({ ...seen, hatch: test.crew.stats.hatch }));
  bad.push(...o.bad.map((s) => `${kind} ${s}`));
  sum.minutes += o.frames / 3600;
  sum.pairs += o.pairs;
  sum.trips += o.hatch;
  sum.close += o.close / 60;
  await p.close();
};
const jobs = list
  ? list.split(",").map((s, k) => lane(only, [s], k + 5))
  : [
      lane("desktop", ["skills-cloud", "ai-work", "history", "away"], 5),
      lane("desktop", ["security", "engineer", "architecture", "cars"], 6),
      lane("phone", ["history", "skills-cloud", "ai-work", "contact"], 7),
      lane("phone", ["away", "security", "lead-work", "architecture"], 8),
    ];
await together(jobs);
await b.close();
console.log(
  `${sum.minutes.toFixed(0)} minutes watched, ${sum.pairs} shared jobs, ${sum.trips} trips under the floor, robots inside each other for ${sum.close.toFixed(1)} s in all`,
);
const count = {};
for (const s of bad) count[s] = (count[s] || 0) + 1;
console.log(
  bad.length
    ? Object.entries(count)
        .map(([s, n]) => (n > 1 ? `${s} (${n}x)` : s))
        .join("\n")
    : "stay: all good",
);
process.exitCode = bad.length ? 1 : 0;
