// Shared by the page and the overlap check: where every block is at any moment T. No drawing code in here.
export const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  io = (t) => (
    (t = cl(t)),
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
  ),
  out = (t) => 1 - Math.pow(1 - cl(t), 3),
  sm = (t) => ((t = cl(t)), t * t * (3 - 2 * t));
export const qm = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const aa = (x, y, z, r) => {
  const s = Math.sin(r / 2);
  return [x * s, y * s, z * s, Math.cos(r / 2)];
};
export const rot = (q, v) => {
  const [x, y, z, w] = q,
    a = y * v[2] - z * v[1] + w * v[0],
    b = z * v[0] - x * v[2] + w * v[1],
    c = x * v[1] - y * v[0] + w * v[2];
  return [
    v[0] + 2 * (y * c - z * b),
    v[1] + 2 * (z * a - x * c),
    v[2] + 2 * (x * b - y * a),
  ];
};
export const slerp = (a, b, t) => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3],
    s = 1;
  if (d < 0) {
    d = -d;
    s = -1;
  }
  if (d > 0.9995) {
    const r = a.map((v, i) => v + (s * b[i] - v) * t),
      l = Math.hypot(...r);
    return r.map((v) => v / l);
  }
  const h = Math.acos(d),
    k = Math.sin(h);
  return a.map(
    (v, i) => (v * Math.sin((1 - t) * h) + s * b[i] * Math.sin(t * h)) / k,
  );
};
const ry = (p, a) => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]];
};
// A leg: the swarm swells about its centre, turns as one body while every block tumbles, then closes from the ground up.
// The first part of every leg is recorded physics: the old build is knocked over and falls. The rest lifts the blocks out of the rubble.
export const FALL = 0.42;
export function fallAt(L, i, t) {
  const n = L.n,
    f = cl(t) * (n - 1),
    a = Math.min(n - 2, Math.floor(f)),
    k = f - a,
    o = (a * 64 + i) * 7,
    w = o + 448,
    B = L.fall,
    v = (j) => B[o + j] + (B[w + j] - B[o + j]) * k;
  return [
    [v(0) / 1000, v(1) / 1000, v(2) / 1000],
    slerp(
      [B[o + 3] / 32000, B[o + 4] / 32000, B[o + 5] / 32000, B[o + 6] / 32000],
      [B[w + 3] / 32000, B[w + 4] / 32000, B[w + 5] / 32000, B[w + 6] / 32000],
      k,
    ),
  ];
}
export function legAt(L, i, t) {
  return t < FALL
    ? fallAt(L, i, t / FALL)
    : swarmAt(L, i, (t - FALL) / (1 - FALL));
}
function swarmAt(L, i, t) {
  const m = io((t - 0.1) / 0.74),
    up = out(t / 0.42),
    dn = io((t * (1 + L.D) - L.D * L.w[i] - 0.52) / 0.48),
    k = 1 + (L.s - 1) * up * (1 - dn),
    P = L.a[i],
    Q = L.b2[i];
  const p = ry(
    [
      (P[0] + (Q[0] - P[0]) * m) * k,
      (P[1] + (Q[1] - P[1]) * m) * k,
      (P[2] + (Q[2] - P[2]) * m) * k,
    ],
    L.th * m,
  );
  const q = qm(
    qm(aa(0, 1, 0, L.th * m), slerp(L.qa[i], L.qb2[i], m)),
    aa(...L.ax[i], Math.PI * 2 * io((t - 0.2) / 0.56)),
  );
  return [p, q];
}
// A slide: one whole piece leaves the cube along its free direction, then swings out to its place.
export function slideAt(S, home, t) {
  const a = io(t / 0.5),
    b = io((t - 0.38) / 0.62),
    c = S.c,
    q = aa(0, 1, 0, S.turn * b),
    o = rot(q, [home[0] - c[0], home[1] - c[1], home[2] - c[2]]),
    ang = S.a0 + S.da * b;
  const r = S.up ? S.r1 * b : S.r0 + (S.out - S.r0) * a + (S.r1 - S.out) * b,
    y = S.up
      ? c[1] + (S.lift - c[1]) * a + (S.y1 - S.lift) * sm((t - 0.62) / 0.38)
      : c[1] + (S.y1 - c[1]) * b;
  const base = S.up
    ? [c[0] * (1 - b) + Math.cos(ang) * r, c[2] * (1 - b) + Math.sin(ang) * r]
    : [Math.cos(ang) * r, Math.sin(ang) * r];
  const x = S.up
      ? base[0]
      : c[0] +
        S.d[0] * (S.out * a) * (1 - b) +
        (Math.cos(S.a1) * S.r1 - c[0]) * b,
    z = S.up
      ? base[1]
      : c[2] +
        S.d[2] * (S.out * a) * (1 - b) +
        (Math.sin(S.a1) * S.r1 - c[2]) * b;
  return [[x + o[0], y + o[1], z + o[2]], q];
}
export function poseAt(M, T, i) {
  const n = M.slides.length;
  if (T <= n) {
    const j = M.slides.findIndex((s) => s.k === M.grid[i]);
    if (j < 0 || T <= j) return [M.home[i], [0, 0, 0, 1]];
    return slideAt(M.slides[j], M.home[i], cl(T - j));
  }
  const l = Math.min(M.legs.length, Math.ceil(T - n)) - 1;
  if (l < M.legs.length && T - n - l <= 1)
    return legAt(M.legs[l], i, T - n - l);
  return legAt(M.legs.at(-1), i, 1);
}

// Builds that keep working after they are finished. Travellers fade in and out by size at each end, so nothing ever jumps or touches.
const ends = (u) => sm(Math.min(u, 1 - u) / 0.09);
export function working(name, m, phase) {
  const u = (((phase * 0.075 + (m.k + 0.5) / 4) % 1) + 1) % 1;
  return { p: [-6.6 + u * 13.2, 1.52, 0], s: ends(u), u };
}

// Builds that tell a story while the visitor scrolls. The way through it is one line, so that it can stop, turn round and run back anywhere: every entry is one long, and before some of them something happens that takes its own time, the pause.
// "w" is the place on that line. Everything that can be on screen is a function of it, so the planner checks all of it.
// So many entries a second at most, or a block would be in its new place before anybody has seen it go.
export const PACE = 1.25,
  // How long the pause before each entry takes, in seconds.
  PAUSES = {
    // The light turns to the empty deck and draws there what is to be built.
    lighthouse: [1.1, 0, 0],
    // The load slides up to the gate; the first section comes out a little.
    bridge: [0, 0.6, 0.35],
  };
// The place on the line for a share "u" of entry "k".
export const wayTo = (fig, k, u) =>
  k + u + PAUSES[fig].slice(0, k + 1).reduce((t, p) => t + p * PACE, 0);
// The end of the whole story.
export const endOf = (fig) => wayTo(fig, PAUSES[fig].length - 1, 1);
// The same the other way round: how far each entry has come, and each pause before it.
export const taleAt = (fig, w) => {
  const u = [],
    held = [];
  for (const p of PAUSES[fig]) {
    held.push(p ? cl(w / (p * PACE)) : +(w > 0));
    w -= p * PACE;
    u.push(cl(w));
    w -= 1;
  }
  return { u, held };
};
// The ship: how far it has to go, the point it turns about, and where that is after each bit of the way. It turns while it goes, as a ship does.
const SAIL = 2.4,
  MIDSHIP = [1.03, 0, 1.03],
  headed = (d) => 0.8 * sm(d / 1.9),
  course = [[0, 0]];
for (let n = 1; n <= 480; n++) {
  const a = headed((n - 0.5) / 100),
    [x, z] = course[n - 1];
  course.push([x + Math.cos(a) / 100, z - Math.sin(a) / 100]);
}
// A point of the ship, given as if it lay at the quay, when it has come this far.
export const aship = (d, [x, y, z]) => {
  const a = headed(d),
    [dx, dz] = course[Math.round(d * 100)] ?? course.at(-1),
    [c, s] = [Math.cos(a), Math.sin(a)];
  x -= MIDSHIP[0];
  z -= MIDSHIP[2];
  return [MIDSHIP[0] + dx + x * c + z * s, y, MIDSHIP[2] + dz - x * s + z * c];
};
// The part of the way that is easy to follow: it starts and stops gently.
const over = (u, from, to) => sm((u - from) / (to - from));
// Everything that moves in the harbour. The light shows what is to be built, and the robots build exactly that. They go through the list on the ship, one point after the other. Then it follows the light past the rocks.
export const harbour = ({ u, held }) => {
  const sail = SAIL * over(u[2], 0.24, 0.86);
  return {
    // How far the wheelhouse still is from its place.
    off: -2.6 * (1 - over(u[0], 0.06, 0.8)),
    // How crooked the last crate stands.
    askew: 1 - over(u[1], 0.44, 0.6),
    sail,
    turn: headed(sail),
    // What the light is on: the water, the deck, the wheelhouse, the crate, the lamp of the ship and the way ahead.
    aim: [
      over(held[0], 0, 0.5),
      over(u[0], 0.5, 0.9),
      over(u[1], 0.3, 0.42),
      over(u[1], 0.66, 0.74),
      over(u[2], 0, 0.14),
    ],
    ahead: SAIL * over(u[2], 0.12, 0.7),
    drawn: over(held[0], 0.45, 1),
    list: over(u[1], 0, 0.16),
    ticks: [0.22, 0.62, 0.84].map((from) => cl((u[1] - from) / 0.06)),
    lamp: over(u[1], 0.76, 0.8),
  };
};
// Where the blocks of the pier are set aside, and when: they are taken out to their own side, over the bridge, and in again at its left end.
const ASIDE = {
    pierA: [[-5.5, 2.52, 0.5], 0.2],
    pierB: [[-5.5, 3.54, 0.5], 0.46],
    pierC: [[-5.5, 2.52, -0.5], 0.31],
    pierD: [[-5.5, 3.54, -0.5], 0.62],
  },
  // This long each: one at the front, one at the back, and again.
  LONG = 0.26,
  aside = (a, b, v) => {
    const far = Math.sign(a[2]) * 2.75,
      // Only just higher than where it goes: the words are not far above.
      high = b[1] + 0.3;
    return [
      a[0] + (b[0] - a[0]) * sm((v - 0.4) / 0.25),
      a[1] +
        (high - a[1]) * sm((v - 0.2) / 0.2) +
        (b[1] - high) * sm((v - 0.85) / 0.15),
      a[2] + (far - a[2]) * sm(v / 0.2) + (b[2] - far) * sm((v - 0.65) / 0.2),
    ];
  },
  // How far the test load is across, and how far the span gives way under it.
  loadAt = ({ u, held }) => 7 * u[1] - 5.5 + 3 * sm(held[1]),
  sag = (x) =>
    Math.abs(x) < 1.5 ? 0.36 * Math.cos((Math.PI * x) / 3) ** 2 : 0;
// While one of them flies over the bridge the story goes slower.
export const unhurried = (fig, w) =>
  fig === "bridge" &&
  Object.values(ASIDE).some(([, from]) => {
    const v = (w - from) / LONG;
    return v > 0.38 && v < 0.67;
  })
    ? 0.2
    : 1;
// When such a block is right above the place where it is set down.
export const asideAt = (tag) => ASIDE[tag][1] + LONG * 0.85;
// When the load is in the middle of the span, and when it is off it, as shares of its entry.
export const MIDDLE = 2.5 / 7,
  ACROSS = 4 / 7;
const TALES = {
  lighthouse(tag, p, q, t, bob) {
    if (!/boat|house|load|crate/.test(tag)) return null;
    const { off, askew, sail, turn } = harbour(t);
    let [x, y, z] = p,
      a = turn;
    if (tag === "house") x += 2.6 + off;
    if (tag === "crate") {
      x -= 0.25 * (1 - askew);
      z -= 0.4 * (1 - askew);
      a += 0.35 * askew;
    }
    return [
      aship(sail, [x, y + bob * sm(sail), z]),
      tag === "crate" || turn ? aa(0, 1, 0, a) : q,
    ];
  },
  // The assumption is pulled out from under the span, a load tests the span, and the sections come out one after the other.
  bridge(tag, p, q, t) {
    const { u, held } = t,
      out = (from, long) =>
        1.7 * Math.sin(Math.PI * cl((u[2] - from) / long)) ** 2;
    if (tag === "span") return [[p[0], p[1] - sag(loadAt(t)), p[2]], q];
    // It is out a little already when its entry begins.
    if (tag === "swapA")
      return [
        [
          p[0],
          p[1],
          p[2] + Math.max(out(0, 0.48), u[2] < 0.24 ? 0.6 * sm(held[2]) : 0),
        ],
        q,
      ];
    if (tag === "swapB") return [[p[0], p[1], p[2] + out(0.5, 0.46)], q];
    const [to, from] = ASIDE[tag] ?? [];
    if (!to) return null;
    const at = aside(p, to, cl((u[0] - from) / LONG)),
      // A knock runs through the bridge, and only this gives.
      knock = cl(u[0] / 0.2);
    at[0] += 0.07 * Math.sin(6 * Math.PI * knock) * Math.sin(Math.PI * knock);
    // The two upper ones are the load.
    if (to[1] > 3 && t.u[0] === 1) {
      const x = loadAt(t);
      at[0] = x;
      at[1] -= sag(x);
    }
    return [at, q];
  },
};
// Where a block of the finished build is at "t" of its story, or nothing if it never moves. "bob" is how high the water lifts what floats, from 0 to 0.14.
export const story = (fig, tag, [p, q], t, bob = 0) =>
  TALES[fig](tag, p, q, t, bob);

// A direct route: the same recorded fall as usual, then a lift from that rubble into any later build.
export function directLeg(F, target, r) {
  const rub = [...Array(64).keys()].map((i) => fallAt(F, i, 1)),
    un = aa(0, 1, 0, -r.th),
    hi = Math.max(...target.map((t) => t[0][1]));
  let sd = r.seed;
  const R = () => (sd = (Math.imul(sd, 1103515245) + 12345) >>> 0) / 4294967296;
  return {
    n: F.n,
    fall: F.fall,
    s: r.s,
    D: r.D,
    th: r.th,
    perm: r.perm,
    a: rub.map((c) => c[0]),
    qa: rub.map((c) => c[1]),
    b2: r.perm.map((j) => rot(un, target[j][0])),
    qb2: r.perm.map((j) => qm(un, target[j][1])),
    w: r.perm.map((j) => target[j][0][1] / hi),
    ax: rub.map(() => {
      const v = [R() - 0.5, R() - 0.5, R() - 0.5],
        l = Math.hypot(...v) || 1;
      return v.map((x) => x / l);
    }),
  };
}

// The whole toolkit on a wide screen: seven stacks side by side, one for each group, two blocks wide.
const APART = 3.1,
  // On the way every block is this small and has a lane of its own, this far from the next.
  THIN = 0.4,
  LANE = 0.44,
  laneOf = (i) => 4 * ((i >> 2) & 3) + (i & 3);
// Where each block stands in the end, [across, up], with the groups in this order.
export const seats = (grid, groups) => {
  const at = [];
  groups.forEach((g, j) =>
    grid
      .map((k, i) => (k === g ? i : -1))
      .filter((i) => i >= 0)
      .sort((a, b) => laneOf(a) - laneOf(b) || (a >> 4) - (b >> 4))
      .forEach((i, k) => {
        at[i] = [
          (j - (groups.length - 1) / 2) * APART + (k % 2) - 0.5,
          (k >> 1) + 0.5,
        ];
      }),
  );
  return at;
};
// The way there, for u from 0 (the cube) to 1 (the stacks), as [x, y, z, size]. The cube thins out into lanes, everybody slides along their lane, climbs to their row and closes up. Nothing can touch, wherever it stops or turns round.
export const rowAt = (i, u, [X, Y]) => {
  const x = (i & 3) - 1.5,
    y = ((i >> 2) & 3) + 0.5,
    z = (i >> 4) - 1.5,
    lane = 0.25 + laneOf(i) * LANE,
    [a, b, c, d] = [
      [0, 0.25],
      [0.18, 0.42],
      [0.5, 0.35],
      [0.77, 0.23],
    ].map(([from, long]) => sm((u - from) / long));
  return [
    x + (X - x) * b,
    y + (lane - y) * a + (Y - lane) * c,
    z * (1 + (LANE - 1) * a) * (1 - d),
    1 + (THIN - 1) * a + (1 - THIN) * d,
  ];
};
