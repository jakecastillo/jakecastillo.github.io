// Plans every recorded move: the toolkit slides, the physics collapses and the rebuilds, then checks the whole journey for overlapping blocks.
//   node plan/plan.mjs   Writes src/data/motion.json.
import RAPIER from "@dimforge/rapier3d-compat";
import { readFileSync } from "node:fs";
import { save } from "./save.mjs";
import { assign, clash, deepest, hit, size } from "./solid.mjs";
import {
  FALL,
  aa,
  qm,
  rot,
  poseAt,
  legAt,
  fallAt,
  PAUSES,
  endOf,
  taleAt,
  story,
} from "../src/motion.mjs";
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
// The same with a little air between the blocks, from the middle of the first one.
const wall = ([x, y, z], w, h, d, t) =>
  box(0, 0, 0, w, h, d, t).map((b) => ({
    ...b,
    p: [x + 1.02 * b.p[0], y + 1.02 * (b.p[1] - 0.5), z + 1.02 * b.p[2]],
  }));
// Figures that were drawn block by block: place, turn (axis and degrees) and part of each.
const DRAWN = JSON.parse(
    readFileSync(new URL("figures.json", import.meta.url)),
  ),
  drawn = (name) =>
    DRAWN[name].map(({ p, r, t }) => ({
      p,
      q: r ? aa(r[0], r[1], r[2], (r[3] * PI) / 180) : I,
      t,
    }));
export const FIG = {
  // Applications that run on the cloud. Someone else’s service plugs in on the left, a new one docks on the right.
  cloud: drawn("cloud"),
  laptop: drawn("laptop"),
  // Three repositories on one base of shared checks, each with a padlock of its own.
  lock: drawn("lock"),
  gate: drawn("gate"),
  lighthouse: drawn("lighthouse"),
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
  // A long low body with a silver plate on top, a round lens, and the button.
  camera: [
    ...wall([-3.06, 0.5, -0.51], 7, 3, 2, "body"),
    ...wall([-3.06, 3.56, -0.51], 7, 1, 2, "top"),
    ...row(6, (n) => {
      const a = ((n + 0.5) / 6) * PI * 2 + PI / 2;
      return {
        p: [Math.cos(a) * 1.42, 2.02 + Math.sin(a) * 1.42, 1.53],
        q: aa(0, 0, 1, a),
        t: "barrel",
      };
    }),
    { p: [0, 2.02, 1.53], q: I, t: "lens" },
    { p: [-2.04, 4.58, 0.51], q: I, t: "shutter" },
  ],
  // The cabinet: a base with side walls that reach further to the front, a silver desk, a column with the screen, and on top the sign between two speakers.
  arcade: [
    ...wall([-2.04, 0.5, -1.02], 5, 3, 3, "body"),
    ...wall([-2.04, 0.5, 2.04], 1, 3, 1, "side"),
    ...wall([2.04, 0.5, 2.04], 1, 3, 1, "side"),
    ...wall([-1.02, 3.56, -1.02], 3, 5, 1, "screen"),
    ...wall([-2.04, 7.64, -1.02], 1, 1, 1, "speaker"),
    ...wall([2.04, 7.64, -1.02], 1, 1, 1, "speaker"),
    ...wall([-1.02, 8.66, -1.02], 3, 1, 1, "sign"),
  ]
    // Nobody sees what is right inside the base.
    .filter(
      ({ p: [x, y, z] }) =>
        !(Math.abs(x) < 1.5 && y < 2 && Math.abs(z) < 0.1) &&
        !(Math.abs(x) < 0.1 && y < 1 && z < -1),
    )
    .map((b) => {
      const [x, y, z] = b.p;
      // The row under the desk, and the light panel in the middle of the front.
      if (b.t === "body" && y > 2) return { ...b, t: "deck" };
      if (b.t === "body" && Math.abs(x) < 0.1 && z > 1)
        return { ...b, t: "panel" };
      return b;
    }),
  car: drawn("car"),
};
// Two banks with a river between them, a deck between two towers, and a pier in the water under its loose middle. On the right wait the weight and the board.
FIG.bridge = drawn("bridge");
// A table for two.
FIG.table = drawn("table");
const [LK, LD] = P.seq[0],
  key = DIR[LD];
// Boxes are the full reach of a block including its fittings.
// Moves are planned with a slightly larger block than the real one, then checked at real size.
const ids64 = [...Array(64).keys()];
let seed = 3;
const R = () =>
    (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296,
  f4 = (x) => x.map((v) => +v.toFixed(4));
// The finished builds, with blocks as large as they really are.
size(0.49);
for (const [k, f] of Object.entries(FIG)) {
  if (f.length !== 64) throw Error(`${k}: ${f.length} blocks`);
  const c = clash((i) => [f[i].p, f[i].q]);
  if (c) {
    const which = ids64.flatMap((i) =>
      ids64
        .filter((j) => j > i && hit([f[i].p, f[i].q], [f[j].p, f[j].q]))
        .map((j) => f[i].t + "/" + f[j].t),
    );
    throw Error(`${k}: blocks overlap: ${which.slice(0, 5).join(", ")}`);
  }
}
// The stories the finished builds tell, from the first moment to the last, on calm water and on the highest wave, and with the robots as large as on a phone, which carry things higher. Blocks stay 0.015 apart.
size(0.4975);
for (const fig of Object.keys(PAUSES)) {
  const end = endOf(fig),
    N = Math.ceil(end * 3000);
  for (const [bob, big] of [
    [0, 1],
    [0.07, 1.28],
    [0.14, 1],
  ])
    for (let n = 0; n <= N; n++) {
      const t = { ...taleAt(fig, (end * n) / N), big },
        c = clash((i) => {
          const { p, q, t: tag } = FIG[fig][i];
          return story(fig, tag, [p, q], t, bob) ?? [p, q];
        });
      if (!c) continue;
      console.log("STORY OVERLAPS", fig, c, JSON.stringify(t));
      process.exit(1);
    }
  console.log(fig, "tells its story, moments checked:", 3 * (N + 1));
}
size(0.496);
const M = {
  grid: P.grid,
  home,
  slides: [],
  legs: [],
  key,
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
          };
          let bad = false;
          const at = (t) =>
            clash((i) => legAt(L, i, FALL + (1 - FALL) * t)) > 0;
          for (let t = 1; t < 48 && !bad; t += 2) bad = at(t / 48);
          if (!bad) for (let t = 0; t <= 1000 && !bad; t++) bad = at(t / 1000);
          if (!bad) {
            ok = L;
            ok.note = fallBad;
            M.tags[name] = as.map((j) => f[j].t);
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
console.log("plans done", (Date.now() - t0) / 1000);
// Independent pass over the whole journey, finer than any search step.
size(0.488);
const total = M.slides.length + M.legs.length;
let bad = 0,
  inFall = 0,
  deep = 0,
  n = 0;
for (let T = 0; T <= total; T += 1 / 1009) {
  const c = clash((i) => poseAt(M, T, i)),
    k = T - 6;
  n++;
  if (!c) continue;
  if (k > 0 && k < M.legs.length && k % 1 < FALL) {
    inFall++;
    deep = Math.max(
      deep,
      deepest((i) => poseAt(M, T, i)),
    );
  } else {
    if (!bad++) console.log("first overlap at", T.toFixed(3), c);
  }
}
console.log({
  total,
  momentsChecked: n,
  overlapsOutsideFalls: bad,
  momentsTouchingInFalls: inFall,
  deepestTouchPercentOfABlock: +(deep * 100).toFixed(1),
  seconds: (Date.now() - t0) / 1000,
});
// A plan with a fault never replaces the one in use.
if (bad) throw Error(`blocks overlap outside the falls at ${bad} moments`);
const only = (start) => {
  size(0.492);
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
  console.log("fall, deepest touch %", (best.deep * 100).toFixed(1));
  return {
    n: best.n,
    fall: Buffer.from(best.fall.buffer).toString("base64"),
  };
};
// The cube at the beginning and the last build have no recorded move after or before them, only a fall.
M.fall0 = only(home.map((h) => [h, I]));
M.fall9 = only(ids64.map((i) => poseAt({ ...M }, total, i)));
for (const L of M.legs) {
  L.fall = Buffer.from(L.fall.buffer).toString("base64");
  delete L.note;
  delete L.deep;
}
for (const L of M.legs)
  for (const k of ["a", "b2", "qa", "qb2", "ax"]) L[k] = L[k].map(f4);
await save(new URL("../src/data/motion.json", import.meta.url), M);
console.log("KB", (JSON.stringify(M).length / 1024) | 0);
