// Plans every recorded move: the toolkit slides, the physics collapses and the rebuilds, then checks the whole journey for overlapping blocks.
//   node plan/plan.mjs   Writes src/data/motion.json.
import RAPIER from "@dimforge/rapier3d-compat";
import { readFileSync, writeFileSync } from "node:fs";
import { aa, qm, rot, poseAt, legAt, fallAt, working } from "../src/motion.mjs";
await RAPIER.init();
const P = JSON.parse(readFileSync(new URL("puzzle.json", import.meta.url))),
  DIR = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ],
  I = [0, 0, 0, 1],
  PI = Math.PI;
const home = [...Array(64).keys()].map((i) => [
  (i % 4) - 1.5,
  (Math.floor(i / 4) % 4) + 0.5,
  Math.floor(i / 16) - 1.5,
]);
const row = (n, f) => [...Array(n).keys()].map(f),
  box = (x, y, z, w, h, d, t) =>
    row(w * h * d, (n) => ({
      p: [
        x + (n % w),
        y + 0.5 + (Math.floor(n / w) % h),
        z + Math.floor(n / w / h),
      ],
      q: I,
      t,
    }));
// The underside of every block is a plain cover. Turning it outwards gives a build calm, solid surfaces.
const FRONT = aa(1, 0, 0, -PI / 2),
  TOP = aa(1, 0, 0, PI);
export const FIG = {
  // Existing servers on the ground, the cloud above, and traffic between them.
  cloud: [
    ...[-3.6, -1.2, 1.2, 3.6].flatMap((x) => box(x, 0, -0.5, 1, 3, 2, "rack")),
    ...[
      [7, -3, 7.3, -0.5],
      [8, -3.5, 8.3, -0.5],
      [3, -2.5, 9.3, -0.5],
      [1, 1.5, 9.3, -0.5],
      [5, -2, 7.3, 0.5],
      [6, -2.5, 8.3, 0.5],
      [2, -2, 9.3, 0.5],
    ].flatMap(([n, x, y, z]) =>
      row(n, (i) => ({ p: [x + i, y, z], q: FRONT, t: "cloud" })),
    ),
    ...[-3.6, -1.2, 1.2, 3.6].flatMap((x, c) =>
      [0, 1].map((k) => {
        const m = { x, k, up: c % 2 === 0 };
        return {
          p: working("cloud", m, 0).p,
          q: I,
          t: c % 2 ? "down" : "up",
          m,
        };
      }),
    ),
  ],
  robot: [
    ...box(-1.5, 0, -0.5, 1, 2, 2, "leg"),
    ...box(1.5, 0, -0.5, 1, 2, 2, "leg"),
    ...box(-1.5, 2, -0.5, 4, 3, 2, "body"),
    ...row(4, (n) => ({
      p: [
        -2.74 - Math.sin(0.32) * (n * 1.02),
        4.4 - Math.cos(0.32) * n * 1.02,
        0,
      ],
      q: aa(0, 0, 1, -0.32),
      t: "arm",
    })),
    ...row(4, (n) => ({
      p: [
        2.9 + Math.sin(0.62) * (n * 1.02),
        4.3 + Math.cos(0.62) * n * 1.02,
        0,
      ],
      q: aa(0, 0, 1, -0.62),
      t: "arm",
    })),
    ...box(-1.5, 5.3, -0.5, 4, 3, 2, "head"),
  ].map((b) =>
    b.t === "head" &&
    b.p[2] > 0 &&
    Math.abs(b.p[1] - 6.8) < 0.1 &&
    Math.abs(b.p[0]) > 1
      ? { ...b, t: "eye" }
      : b.t === "body" && b.p[2] > 0 && b.p[1] === 3.5 && Math.abs(b.p[0]) < 1
        ? { ...b, t: "chest" }
        : b,
  ),
  lock: [
    ...box(-2.5, 0, -0.5, 6, 4, 2, "body").map((b) =>
      b.p[2] > 0 && Math.abs(b.p[0]) < 1 && (b.p[1] === 1.5 || b.p[1] === 2.5)
        ? { ...b, t: "key" }
        : { ...b, q: b.p[2] > 0 ? FRONT : I },
    ),
    ...[-0.5, 0.5].flatMap((z) => [
      ...[-2.4, 2.4].map((x) => ({ p: [x, 4.55, z], q: I, t: "shackle" })),
      ...row(6, (n) => {
        const a = ((n + 0.5) / 6) * PI;
        return {
          p: [Math.cos(a) * 2.4, 5.1 + Math.sin(a) * 2.4, z],
          q: aa(0, 0, 1, a),
          t: "shackle",
        };
      }),
    ]),
  ],
  gate: [
    ...box(-6.5, 0, -0.5, 14, 1, 2, "belt"),
    ...[-1.56, 1.56].flatMap((z) => box(-0.5, 0, z, 2, 4, 1, "post")),
    ...[-1.56, -0.51, 0.51, 1.56].flatMap((z) =>
      box(-0.5, 4.05, z, 2, 1, 1, "beam"),
    ),
    ...box(-0.5, 5.1, 0, 2, 1, 1, "light"),
    ...box(3.2, 0, -2.6, 2, 2, 1, "desk"),
    ...row(6, (k) => ({
      p: working("gate", { k }, 0).p,
      q: I,
      t: "item",
      m: { k },
    })),
  ].map((b) => (b.t === "desk" && b.p[1] > 1 ? { ...b, t: "monitor" } : b)),
  // Leadership: many hands, one lift.
  crane: [
    ...box(-1.5, 0, -1.5, 4, 1, 4, "base").filter(
      (b) => Math.abs(b.p[0]) > 1 || Math.abs(b.p[2]) > 1,
    ),
    ...box(-0.5, 0, -0.5, 2, 7, 2, "mast"),
    ...box(-4.5, 7.02, 0, 12, 1, 1, "jib"),
    ...box(0, 8.04, 0, 1, 2, 1, "peak"),
    ...box(-4.5, 6, 0, 2, 1, 1, "weight"),
    ...box(1.52, 5, 0, 1, 2, 1, "cab"),
    ...box(6.5, 5.7, 0, 1, 1, 1, "hook"),
    ...box(5.5, 2.6, 0, 3, 1, 1, "load"),
    ...box(6, 3.62, 0, 2, 1, 1, "load"),
  ],
  // A straight climb from the first job to the present one: sixteen steps, two blocks deep and two high.
  stairs: row(16, (n) =>
    [0, 1].flatMap((h) =>
      [-0.51, 0.51].map((z) => ({
        p: [(n - 7.5) * 1.02, 0.5 + n * 0.32 + h * 1.02, z],
        q: I,
        t: "s" + Math.floor(n / 4),
      })),
    ),
  ).flat(),
  camera: [
    ...box(-2.5, 0, -0.5, 6, 4, 2, "body"),
    ...row(7, (n) => {
      const a = PI / 2 + (n / 7) * PI * 2;
      return {
        p: [Math.cos(a) * 1.57, 2.14 + Math.sin(a) * 1.57, 1.52],
        q: aa(0, 0, 1, a),
        t: "barrel",
      };
    }),
    { p: [0, 2.14, 1.52], q: I, t: "lens" },
    ...box(-0.5, 4, -0.5, 2, 1, 2, "finder"),
    ...box(-2.5, 4, 0, 1, 1, 1, "dial"),
    ...box(2.5, 4, 0, 1, 1, 1, "shutter"),
    ...box(2.6, 0, 1.52, 1, 2, 1, "grip"),
  ].map((b) =>
    b.t === "body" && (b.p[1] === 3.5 || b.p[1] === 0.5)
      ? { ...b, t: "top", q: b.p[2] > 0 ? FRONT : I }
      : b.t === "body" && b.p[2] > 0
        ? { ...b, q: FRONT }
        : b,
  ),
  arcade: [
    ...box(-1, 0, -1.5, 3, 3, 3, "body"),
    ...box(-1, 3, -1.5, 3, 1, 3, "deck"),
    ...box(-1, 3, 1.5, 3, 1, 1, "button"),
    ...box(-1, 4, -1.5, 3, 3, 1, "body"),
    ...box(-1, 4, -0.5, 3, 3, 1, "screen"),
    ...box(-1, 7, -1.5, 3, 1, 2, "sign"),
    { p: [-1, 4.55, 1], q: aa(0, 0, 1, 0.12), t: "stick" },
  ],
  car: [
    ...[
      [-2.5, -1.5],
      [-2.5, 1.5],
      [2.5, -1.5],
      [2.5, 1.5],
    ].map(([x, z]) => ({ p: [x, 0.5, z], q: I, t: "wheel" })),
    ...box(-1.5, 0.12, -0.5, 4, 1, 2, "floor"),
    ...box(-3.5, 1.12, -1.5, 8, 1, 4, "paint"),
    ...box(-1.5, 2.12, -1.5, 3, 1, 4, "cabin"),
    // The windscreen stands flush with the roof; the side windows are part of the cabin.
    ...box(1.52, 2.12, -1.5, 1, 1, 4, "glass"),
    ...row(4, (n) => ({ p: [-3.55, 2.62, n - 1.5], q: I, t: "wing" })),
  ].map((b) =>
    b.t === "paint" && b.p[0] > 3.4 && Math.abs(b.p[2]) > 1
      ? { ...b, t: "lamp" }
      : b.t === "paint" && b.p[0] < -3
        ? { ...b, t: "tail" }
        : b.t === "cabin" && Math.abs(b.p[2]) > 1 && b.p[0] > -1
          ? { ...b, t: "glass" }
          : b.t === "paint" || b.t === "cabin"
            ? { ...b, q: b.p[2] > 1 ? FRONT : TOP }
            : b,
  ),
};
// Two banks that are simply there, a deck between two gates, and a middle that nothing holds up from below.
FIG.bridge = [
  ...[-5.5, 4.5].flatMap((x) => box(x, 0, -0.5, 2, 2, 2, "bank")),
  ...box(-5.5, 2.02, -0.5, 12, 1, 2, "deck").map((b) => ({
    ...b,
    t:
      Math.abs(b.p[0]) < 2
        ? "span"
        : Math.abs(b.p[0]) === 3.5
          ? "swap"
          : "deck",
  })),
  ...[-2.5, 2.5].flatMap((x) => [
    ...[-1.56, 1.56].flatMap((z) => box(x, 0, z, 1, 5, 1, "tower")),
    ...box(x, 5.02, -0.51, 1, 1, 1, "tower"),
    ...box(x, 5.02, 0.51, 1, 1, 1, "tower"),
  ]),
];
const [LK, LD] = P.seq[0],
  key = DIR[LD],
  gap = 3;
FIG.almost = home.map((h, i) => ({
  p: P.grid[i] === LK ? h.map((v, a) => v + key[a] * gap) : h,
  q: I,
  t: P.grid[i],
  loose: P.grid[i] === LK,
}));
// Boxes are the full reach of a block including its fittings.
// Moves are planned with a slightly larger block than the real one, then checked at real size.
let H = 0.496,
  E;
const size = (h) => {
  H = h;
  E = [
    [H, 0, 0],
    [0, H, 0],
    [0, 0, H],
  ];
};
size(0.496);
function hit(a, b) {
  const d = [0, 1, 2].map((k) => b[0][k] - a[0][k]),
    l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  if (l > 4 * 3 * H * H) return false;
  if (l < 0.94 * 0.94) return true;
  const A = E.map((e) => rot(a[1], e).map((v) => v / H)),
    B = E.map((e) => rot(b[1], e).map((v) => v / H)),
    ax = [...A, ...B];
  for (const p of A)
    for (const q of B) {
      const c = [
          p[1] * q[2] - p[2] * q[1],
          p[2] * q[0] - p[0] * q[2],
          p[0] * q[1] - p[1] * q[0],
        ],
        n = Math.hypot(...c);
      if (n > 1e-3) ax.push(c.map((v) => v / n));
    }
  const dt = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  return !ax.some(
    (n) =>
      Math.abs(dt(d, n)) >=
      H * [...A, ...B].reduce((s, u) => s + Math.abs(dt(u, n)), 0) - 1e-6,
  );
}
function depth(a, b) {
  const d = [0, 1, 2].map((k) => b[0][k] - a[0][k]);
  const A = E.map((e) => rot(a[1], e).map((v) => v / H)),
    B = E.map((e) => rot(b[1], e).map((v) => v / H)),
    ax = [...A, ...B];
  for (const p of A)
    for (const q of B) {
      const c = [
          p[1] * q[2] - p[2] * q[1],
          p[2] * q[0] - p[0] * q[2],
          p[0] * q[1] - p[1] * q[0],
        ],
        n = Math.hypot(...c);
      if (n > 1e-3) ax.push(c.map((v) => v / n));
    }
  const dt = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  return Math.max(
    0,
    Math.min(
      ...ax.map(
        (n) =>
          H * [...A, ...B].reduce((s, u) => s + Math.abs(dt(u, n)), 0) -
          Math.abs(dt(d, n)),
      ),
    ),
  );
}
const deepest = (pose) => {
  const s = [...Array(64).keys()].map(pose);
  let m = 0;
  for (let i = 0; i < 64; i++)
    for (let j = i + 1; j < 64; j++)
      if (hit(s[i], s[j])) m = Math.max(m, depth(s[i], s[j]));
  return m;
};
const clash = (pose) => {
  const s = [...Array(64).keys()].map(pose);
  let n = 0;
  for (let i = 0; i < 64; i++)
    for (let j = i + 1; j < 64; j++) if (hit(s[i], s[j])) n++;
  return n;
};
function assign(A, B) {
  const n = 64,
    c = A.map((a) =>
      B.map(
        (b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2,
      ),
    ),
    u = Array(n + 1).fill(0),
    v = Array(n + 1).fill(0),
    p = Array(n + 1).fill(0),
    w = Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const mn = Array(n + 1).fill(Infinity),
      us = Array(n + 1).fill(false);
    do {
      us[j0] = true;
      const i0 = p[j0];
      let d = Infinity,
        j1 = 0;
      for (let j = 1; j <= n; j++)
        if (!us[j]) {
          const cur = c[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < mn[j]) {
            mn[j] = cur;
            w[j] = j0;
          }
          if (mn[j] < d) {
            d = mn[j];
            j1 = j;
          }
        }
      for (let j = 0; j <= n; j++)
        if (us[j]) {
          u[p[j]] += d;
          v[j] -= d;
        } else mn[j] -= d;
      j0 = j1;
    } while (p[j0]);
    do {
      const j1 = w[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0);
  }
  const r = Array(n);
  for (let j = 1; j <= n; j++) r[p[j] - 1] = j - 1;
  return r;
}
const ids64 = [...Array(64).keys()];
let seed = 3;
const R = () =>
    (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296,
  f4 = (x) => x.map((v) => +v.toFixed(4));
for (const [k, f] of Object.entries(FIG)) {
  if (f.length !== 64) throw Error(`${k}: ${f.length} blocks`);
  const c = clash((i) => [f[i].p, f[i].q]);
  if (c)
    console.log(
      "BUILD OVERLAPS",
      k,
      c,
      [...Array(64).keys()]
        .flatMap((i) =>
          [...Array(64).keys()]
            .filter((j) => j > i && hit([f[i].p, f[i].q], [f[j].p, f[j].q]))
            .map((j) => f[i].t + "/" + f[j].t),
        )
        .slice(0, 5),
    );
}
const M = {
  grid: P.grid,
  home,
  slides: [],
  legs: [],
  key,
  gap,
  names: P.blocks,
  last: P.last,
  tags: {},
  keyPiece: LK,
};
// Try places for each piece in turn, backing up when an earlier choice blocks a later one.
function place(n) {
  if (n === P.seq.length) return true;
  const [k, di] = P.seq[n],
    ids = home.map((_, i) => i).filter((i) => P.grid[i] === k),
    rest = home.map((_, i) => i).filter((i) => P.grid[i] !== k),
    me = ids.map((i) => home[i]);
  const c = [0, 1, 2].map((a) => me.reduce((s, p) => s + p[a], 0) / me.length),
    d = DIR[di],
    up = di === 2,
    low = Math.min(...me.map((p) => p[1])) - 0.5,
    still = rest.map((i) => poseAt({ ...M, legs: [{}] }, n, i)),
    used = M.slides.map((s) => s.slot),
    a0 = up ? Math.atan2(c[2], c[0]) : Math.atan2(d[2], d[0]);
  const sl = [0, 1, 2, 3, 4, 5]
    .filter((s) => !used.includes(s))
    .map((s) => [s, Math.cos((s * PI) / 3 + 0.3 - a0) + (up ? 0 : 0)])
    .sort((x, y) => y[1] - x[1]);
  for (const [slot] of sl)
    for (const out of up ? [6, 8, 10] : [4.6, 5.6, 7])
      for (const turn of [0.9, -0.9]) {
        const a1 = (slot * PI) / 3 + 0.3,
          S = {
            k,
            d,
            c,
            up,
            a0: up ? a1 : a0,
            a1,
            da: 0,
            r0: 0,
            r1: 8.6,
            out,
            lift: c[1] + out,
            y1: c[1] - low,
            turn,
            slot,
          };
        M.slides.push(S);
        let bad = false;
        for (let t = 1; t <= 50 && !bad; t++) {
          const mv = ids.map((i) =>
            poseAt({ ...M, legs: [{}] }, n + t / 50, i),
          );
          bad = mv.some((m) => still.some((o) => hit(m, o)));
        }
        if (!bad && place(n + 1)) return true;
        M.slides.pop();
      }
  return false;
}
if (!place(0)) throw Error("pieces cannot get out cleanly");
// Knock a build over for real: gravity, friction, bounce and collisions between all 64 blocks, recorded 40 times a second.
size(0.492);
function topple(start, inward, power) {
  const w = new RAPIER.World({ x: 0, y: -19, z: 0 }),
    secs = 1.6,
    step = 1 / 480;
  w.timestep = step;
  w.integrationParameters.numSolverIterations = 16;
  w.integrationParameters.contact_natural_frequency = 120;
  w.createCollider(
    RAPIER.ColliderDesc.cuboid(80, 1, 80)
      .setTranslation(0, -1, 0)
      .setFriction(0.9),
  );
  const bodies = start.map(([p, q]) => {
    const l = Math.hypot(p[0], p[2]) || 1,
      d = inward ? -1 : 1,
      b = w.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(...p)
          .setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] })
          .setCcdEnabled(true),
      );
    b.setLinvel(
      {
        x: (p[0] / l) * d * power * (0.5 + R()) + (R() - 0.5) * 2,
        y: 1.5 + R() * power * 0.9,
        z: (p[2] / l) * d * power * (0.5 + R()) + (R() - 0.5) * 2,
      },
      true,
    );
    b.setAngvel(
      { x: (R() - 0.5) * 7, y: (R() - 0.5) * 5, z: (R() - 0.5) * 7 },
      true,
    );
    w.createCollider(
      RAPIER.ColliderDesc.cuboid(0.4955, 0.4955, 0.4955)
        .setRestitution(0.22)
        .setFriction(0.75),
      b,
    );
    return b;
  });
  const FPS = 40,
    SUB = 480 / FPS,
    out = [],
    n = Math.round(secs * FPS) + 1;
  const rec = () =>
    bodies.forEach((b) => {
      const p = b.translation(),
        q = b.rotation();
      out.push(
        ...[p.x, p.y, p.z].map((v) => Math.round(v * 1000)),
        ...[q.x, q.y, q.z, q.w].map((v) => Math.round(v * 32000)),
      );
    });
  bodies.forEach((_, i) => {
    const [p, q] = start[i];
    out.push(
      ...p.map((v) => Math.round(v * 1000)),
      ...q.map((v) => Math.round(v * 32000)),
    );
  });
  // Time seems to slow at the end, so the lift starts from near stillness.
  for (let f = 1; f < n; f++) {
    for (let k = 0; k < SUB; k++) {
      const t = ((f - 1) * SUB + k) * step;
      if (t > secs - 0.45)
        bodies.forEach((b) => {
          b.setLinearDamping((t - secs + 0.45) * 40);
          b.setAngularDamping((t - secs + 0.45) * 40);
        });
      w.step();
    }
    rec();
  }
  return { n, fall: Int16Array.from(out) };
}
let cur = [...Array(64).keys()].map((i) => poseAt({ ...M, legs: [{}] }, 6, i));
const t0 = Date.now();
for (const [name, f] of Object.entries(FIG)) {
  let ok = null;
  const before = cur;
  const falls = [...Array(8).keys()]
    .map((g) => {
      const F = topple(
        before,
        name === "cloud",
        name === "cloud" ? 3.4 : 2.2 + (g % 4) * 0.4,
      );
      F.deep = 0;
      for (let t = 0; t <= 200; t++)
        F.deep = Math.max(
          F.deep,
          deepest((i) => fallAt(F, i, t / 200)),
        );
      return F;
    })
    .sort((a, b) => a.deep - b.deep);
  search: for (let go = 0; go < 8; go++) {
    const F = falls[go],
      rub = ids64.map((i) => fallAt(F, i, 1));
    const fallBad = +(F.deep * 100).toFixed(1);
    if (clash((i) => rub[i])) continue;
    for (const s of [1.9, 2.25, 2.6, 3])
      for (const D of [0.35, 0.15, 0])
        for (const th of [1.9, -1.9, 2.6, -1.3]) {
          const a = rub.map((c) => c[0]),
            un = aa(0, 1, 0, -th),
            B = f.map((b) => rot(un, b.p)),
            as = assign(a, B),
            hi = Math.max(...f.map((b) => b.p[1])),
            ax = a.map(() => {
              const v = [R() - 0.5, R() - 0.5, R() - 0.5],
                l = Math.hypot(...v);
              return v.map((x) => x / l);
            });
          const L = {
            ...F,
            s,
            D,
            th,
            a,
            b2: as.map((j) => B[j]),
            qa: rub.map((c) => c[1]),
            qb2: as.map((j) => qm(un, f[j].q)),
            ax,
            w: as.map((j) => f[j].p[1] / hi),
            loose: as.map((j) => !!f[j].loose),
          };
          let bad = false;
          const at = (t) => clash((i) => legAt(L, i, 0.42 + 0.58 * t)) > 0;
          for (let t = 1; t < 48 && !bad; t += 2) bad = at(t / 48);
          if (!bad) for (let t = 0; t <= 500 && !bad; t++) bad = at(t / 500);
          if (!bad) {
            ok = L;
            ok.note = fallBad;
            M.tags[name] = as.map((j) => f[j].t);
            if (f.some((b) => b.m))
              (M.work ||= {})[name] = as.map((j) => f[j].m || 0);
            break search;
          }
        }
  }
  if (!ok) {
    console.log("NO CLEAN MOVE", name);
    process.exit(1);
  }
  console.log(name, {
    swell: ok.s,
    stagger: ok.D,
    turn: ok.th,
    deepestTouchPercent: ok.note,
    spread: +Math.max(...ok.a.map((p) => Math.hypot(p[0], p[2]))).toFixed(1),
  });
  M.legs.push(ok);
  cur = [...Array(64).keys()].map((i) => legAt(ok, i, 1));
}
// The moving parts of finished builds, checked through a full cycle.
size(0.488);
for (const n of Object.keys(M.work)) {
  const L = M.legs[Object.keys(FIG).indexOf(n)];
  let c = 0;
  for (let f = 0; f < 1400; f++) {
    const st = ids64
      .map((i) => {
        const m = M.work[n][i];
        if (!m) return [...legAt(L, i, 1), 1];
        const w = working(n, m, f / 100);
        return [w.p, I, w.s];
      })
      .filter((x) => x[2] > 0.02);
    for (let i = 0; i < st.length; i++)
      for (let j = i + 1; j < st.length; j++)
        if (
          Math.max(
            ...[0, 1, 2].map(
              (a) =>
                Math.abs(st[i][0][a] - st[j][0][a]) - H * (st[i][2] + st[j][2]),
            ),
          ) < 0
        )
          c++;
  }
  console.log(n, "while working, overlaps:", c);
}
console.log("plans done", (Date.now() - t0) / 1000);
// Independent pass over the whole journey, finer than any search step.
size(0.488);
const total = M.slides.length + M.legs.length + 1;
let bad = 0,
  inFall = 0,
  deep = 0,
  n = 0;
for (let T = 0; T <= total; T += 1 / 1009) {
  const c = clash((i) => poseAt(M, T, i)),
    k = T - 6;
  n++;
  if (!c) continue;
  if (k > 0 && k < M.legs.length && k % 1 < 0.42) {
    inFall++;
    deep = Math.max(
      deep,
      deepest((i) => poseAt(M, T, i)),
    );
  } else bad++;
}
console.log({
  total,
  momentsChecked: n,
  overlapsOutsideFalls: bad,
  momentsTouchingInFalls: inFall,
  deepestTouchPercentOfABlock: +(deep * 100).toFixed(1),
  seconds: (Date.now() - t0) / 1000,
});
for (const L of M.legs) {
  L.fall = Buffer.from(L.fall.buffer).toString("base64");
  delete L.note;
  delete L.deep;
}
for (const L of M.legs)
  for (const k of ["a", "b2", "qa", "qb2", "ax"]) L[k] = L[k].map(f4);
{
  size(0.492);
  const start = home.map((h) => [h, I]);
  let best = null;
  for (let g = 0; g < 6; g++) {
    const F = topple(start, false, 2.4 + (g % 3) * 0.5);
    F.deep = 0;
    for (let t = 0; t <= 200; t++)
      F.deep = Math.max(
        F.deep,
        deepest((i) => fallAt(F, i, t / 200)),
      );
    if (!best || F.deep < best.deep) best = F;
  }
  console.log("cube fall, deepest touch %", (best.deep * 100).toFixed(1));
  M.fall0 = {
    n: best.n,
    fall: Buffer.from(best.fall.buffer).toString("base64"),
  };
}
writeFileSync(
  new URL("../src/data/motion.json", import.meta.url),
  JSON.stringify(M),
);
console.log("KB", (JSON.stringify(M).length / 1024) | 0);
