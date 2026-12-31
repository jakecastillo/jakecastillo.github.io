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
    // A change is pushed onto one project, and all of them go down with it. Later the robot on top walks over to the other side.
    cloud: [1.1, 0.8, 0],
    // The light turns to the empty deck and draws there what is to be built.
    lighthouse: [1.1, 0, 0],
    // The screen is cleared, and what comes next rises out of it.
    laptop: [0, 0.75, 0.8],
    // The weight comes to the first plank; the pages of the board turn.
    bridge: [0, 0.9, 0.9],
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
// The laptop. What belongs on its screen is measured on the screen: from the middle to the right, and up from its lower edge.
const at = (u, from, long) => cl((u - from) / long),
  ease = (u, from, long) => sm((u - from) / long),
  // Every piece of data gets a push of its own, and flies this far in: the first one deepest.
  PUSH = [0.05, 0.35, 0.65],
  INSIDE = [-1, -2.02, -3.04],
  // The four places of the answer, with a gate between every two.
  STOPS = [-2.7, -0.9, 0.9, 2.7],
  // The row of finished work, which piece of it is missing, and where the tool goes when it is through.
  WORK = [0, 1, 2, 3].map((i) => -2.88 + 0.94 * i),
  HOLE = 2,
  END = 0.88,
  ROW = 1.85,
  UP = 0.94,
  // The blade of the machine is this far away from what it would clear.
  GAP = 0.67,
  // The way of the arrow of the person: it waits, goes to the third gate, off it, to where it waits next, to the answer "no", and back.
  WAYS = [
    [0.54, 4.6, 0.45],
    [1.98, 3.3, 0.5],
    [2.35, 4.45, 0.5],
    [1.55, 4.4, 0.5],
    [0.68, 3.85, 0.4],
    [1.55, 4.4, 0.5],
  ],
  // A small jump, from 0 to 1 and back.
  hop = (u, from, long) => Math.sin(Math.PI * at(u, from, long));
export const LAPTOP = { WORK, HOLE, ROW, GATES: [-1.8, 0, 1.8] };
// Everything that moves there. Three pushes put three pieces of data in, and each makes a bar. An answer passes two checks, but the last gate waits for a person: that is the robot on the trackpad, and the arrow goes where it goes. Finished work is tested by a tool, which finds the hole in it and later stands in the way of the machine that would clear it all away.
export const laptop = ({ u: [a, b, c], held }) => {
  const [, h, g] = held,
    // The hands meet the block at the moment of the push.
    push = PUSH.map(
      (s) => ease(a, s - 0.05, 0.05) * (1 - ease(a, s + 0.02, 0.07)),
    ),
    // Pushed once, then it slides and gets slower.
    slid = PUSH.map((s) => 1 - (1 - at(a, s, 0.14)) ** 2),
    // Nothing holds the ones above any more: they fall.
    fell = PUSH.map((s) => at(a, s + 0.045, 0.045) ** 2),
    rise = (n) => ease(h, 0.4 + 0.1 * n, 0.3) * (1 - ease(g, 0.04 * n, 0.25)),
    opens = [0.08, 0.28, 0.7].map((s) => ease(b, s, 0.08)),
    walk = ease(b, 0.13, 0.1) + ease(b, 0.33, 0.1) + ease(b, 0.76, 0.11),
    from = Math.min(2, Math.floor(walk)),
    // Over the row to the hole and down into it. The missing piece lifts it out, and it goes on to the end.
    run = ease(c, 0.02, 0.12),
    drop = at(c, 0.14, 0.05) ** 2,
    lift = ease(c, 0.38, 0.06),
    on = ease(c, 0.44, 0.07),
    off = at(c, 0.51, 0.04) ** 2,
    hole = WORK[HOLE],
    // The machine comes with its blade, pushes, and gives way after the "no".
    near =
      GAP * ease(c, 0.59, 0.08) * (1 - ease(c, 0.83, 0.07)) +
      0.15 * hop(c, 0.65, 0.08),
    // From one waiting place to the next.
    ways = [
      ease(b, 0.44, 0.18),
      ease(b, 0.78, 0.12),
      ease(g, 0.2, 0.4),
      ease(c, 0.66, 0.12),
      ease(c, 0.83, 0.07),
    ],
    arrow = WAYS[0].map((from, i) =>
      ways.reduce((v, k, n) => v + (WAYS[n + 1][i] - WAYS[n][i]) * k, from),
    );
  return {
    push: Math.max(...push),
    // When the last piece is in, whoever pushed steps aside.
    aside: ease(a, 0.75, 0.17),
    data: INSIDE.map((to, n) => [
      -4.75 + (to + 4.75) * slid[n],
      -1.02 * fell.slice(0, n).reduce((s, v) => s + v, 0),
    ]),
    bars: PUSH.map((s) => ease(a, s + 0.1, 0.12) * (1 - ease(h, 0, 0.32))),
    gates: opens.map((open, n) => ({ up: rise(n + 1), open })),
    // The first check lays the right shape over the answer, the second tries it on three known cases.
    fits: ease(b, 0.01, 0.06),
    cases: [0.21, 0.23, 0.25].map((s) => at(b, s, 0.01)),
    // The answer, and later the machine that has done the work.
    ai: {
      up: ease(h, 0.38, 0.3) * (1 - ease(g, 0, 0.3)) + ease(g, 0.5, 0.25),
      x:
        // The screen is empty at this moment, so it may come back somewhere else.
        g > 0.4
          ? 2.95 - near
          : STOPS[from] + (STOPS[from + 1] - STOPS[from]) * (walk - from),
      y: g > 0.4 ? ROW : 0.92,
      blade: ease(c, 0.55, 0.04) * (1 - ease(c, 0.87, 0.04)),
    },
    work: WORK.map((_, i) => ease(g, 0.42 + 0.05 * i, 0.22)),
    // The row jolts when the tool falls in, and gives when the blade pushes.
    jolt: 0.1 * hop(c, 0.19, 0.06),
    shove: Math.max(0, near - GAP),
    // The missing piece comes down out of the machine, along below the row, and up.
    piece: {
      up: at(c, 0.24, 0.01),
      x: 2.95 + (hole - 2.95) * ease(c, 0.28, 0.1),
      y: ROW - 1.35 * (ease(c, 0.24, 0.05) - lift),
    },
    tool: {
      up: ease(g, 0.72, 0.22),
      x: WORK[0] + (hole - WORK[0]) * run + (END - hole) * on,
      y: ROW + UP - (UP + 0.41) * (drop - lift) - UP * off,
    },
    says: ease(g, 0.8, 0.15),
    // Wrong from the moment the hole is found until all has been tested.
    wrong: at(c, 0.19, 0.025) * (1 - at(c, 0.54, 0.03)),
    asks: ease(c, 0.7, 0.04) * (1 - ease(c, 0.86, 0.04)),
    // The robot jumps on the pad, and that is a click.
    hop: hop(b, 0.62, 0.07) + hop(c, 0.75, 0.06),
    clicks: [
      ease(b, 0.68, 0.02) * (1 - ease(b, 0.73, 0.04)),
      ease(c, 0.8, 0.02) * (1 - ease(c, 0.85, 0.03)),
    ],
    arrow,
    // It is there as soon as somebody stands on the pad.
    hand: ease(h, 0.75, 0.2),
  };
};
// The same for long ways: soon at full speed, and that no higher than it has to be.
export const glide = (u, from, to) => {
  const k = cl((u - from) / (to - from)),
    end = (v) => (v * v) / 0.32;
  return k < 0.2 ? end(k) : k > 0.8 ? 1 - end(1 - k) : (k - 0.1) / 0.8;
};
// Everything that moves at the bridge. A robot jumps on the bank and then above the pier, and only the pier gives way. Another one pulls a weight onto the loose planks, where it gets stuck until ropes from the big cable hold them; then it goes across. The reasons are put on the board, somebody reads them and dares to jump, too.
export const bridge = ({ u: [one, two, three], held }) => {
  const // Without the pier the planks hang a little.
    loose = over(one, 0.65, 0.82),
    x =
      4.5 -
      4.05 * glide(held[1], 0, 1) -
      0.85 * glide(two, 0, 0.14) -
      4.05 * glide(two, 0.54, 0.93),
    lift = over(two, 0.37, 0.52),
    ropes = over(two, 0.15, 0.31),
    // The weight comes off the deck onto the first plank, and from there it drops into the middle. A plank is never higher than what lies on it.
    first = over(-x, -1.5, -0.7),
    drop = over(two, 0, 0.16),
    // How the planks give when somebody lands on them, now that they are held.
    spring = 0.18 * Math.sin(Math.PI * cl((three - 0.66) / 0.19)) ** 2,
    down = (rest, a, b) => (rest * loose + a * first + b * drop) * (1 - lift);
  return {
    load: x,
    deep: down(0, 0.4, 0.55),
    // How far the four planks are down, from left to right.
    planks: [
      down(0.08, 0.1, 0.12) + spring / 2,
      down(0.22, 0.3, 0.43) + spring,
      down(0.22, 0.3, 0.43) + spring,
      down(0.08, 0.32, -0.1) + spring / 2,
    ],
    spring,
    sunk: 2 * over(one, 0.62, 0.9),
    lean: 0.34 * over(one, 0.66, 0.9),
    // The winch lets the ropes down, stops, and then winds everything up.
    crank: 1.5 * lift - 0.3 * ropes,
    ropes,
    lift,
    pages: [0.12, 0.38, 0.62].map((from) => over(held[2], from, from + 0.22)),
  };
};
// How many times the usual pace a story goes at "w" when it is "far" behind the scroll. Whoever has jumped ahead sees it all in short, and the last entry in full.
// On the bridge they have long ways to go, so the first two entries take their time.
export const pace = (fig, w, far) => {
  const { u, held } = taleAt(fig, w),
    calm = fig === "bridge" && [0, 1].some((k) => held[k] === 1 && u[k] < 1);
  return Math.max(calm ? 0.5 : 1, far);
};
// ---- The cloud. Three projects share one base. As long as they are one piece with it, a change that lands on one of them tips them all.
export const SKY = [-0.6, 5.9, -0.59],
  TIP = 0.21,
  // Where the first change leaves the edge.
  LEFT = -3.85,
  // How far the base goes down when it becomes a piece of its own.
  DROP = 1,
  // The slides: how far from the middle they begin and end, how high that is, and how steep.
  SLIDE = { from: 2.2, high: 3.06, to: 1.02, low: 2.54, z: 2.3 },
  // How far to the side and how much too high the other company waits.
  AWAY = [0.45, 0.9],
  STEEP = Math.atan((SLIDE.high - SLIDE.low) / (SLIDE.from - SLIDE.to));
// A point of the cloud when all of it has tipped by "a".
export const tipped = (a, [x, y, z]) => {
  const [X, Y] = SKY,
    [c, s] = [Math.cos(a), Math.sin(a)];
  return [X + (x - X) * c - (y - Y) * s, Y + (x - X) * s + (y - Y) * c, z];
};
export const sky = ({ u, held }) => {
  const [a, b, c] = u,
    [h, g] = held;
  return {
    // How far each change has been pushed to the edge, and how far it has fallen from there.
    push: [over(h, 0.04, 0.24), over(a, 0.45, 0.64)],
    drop: [cl((h - 0.24) / 0.19), cl((a - 0.64) / 0.15)],
    // The first one slides off and falls to the ground.
    slip: cl((h - 0.53) / 0.15) ** 2,
    gone: cl((h - 0.68) / 0.32),
    tip:
      TIP * over(h, 0.43, 0.53) * (1 - over(a, 0, 0.16)) -
      0.03 * Math.sin(Math.PI * cl((a - 0.1) / 0.14)),
    dark: [0, 1, 2].map(
      (k) =>
        over(h, 0.43, 0.46) * (1 - over(a, 0.41 + 0.03 * k, 0.44 + 0.03 * k)),
    ),
    // The base becomes a piece of its own, and every project gets its own spring.
    apart: DROP * over(a, 0.14, 0.38),
    // It has passed, and that is over before the next entry begins.
    tick: cl((a - 0.39) / 0.06) * (1 - over(g, 0, 0.25)),
    // Now only one of them gives way.
    dip:
      0.36 * over(a, 0.79, 0.83) +
      0.16 * Math.sin(Math.PI * cl((a - 0.785) / 0.105)),
    socket: 0.6 * over(b, 0.05, 0.22),
    // The other company comes too high, sinks until it fits, and plugs in.
    off: [
      AWAY[0] * (1 - over(b, 0.66, 0.76)),
      AWAY[1] - 0.3 * over(b, 0.14, 0.36) - 0.6 * over(b, 0.4, 0.62),
    ],
    linked: cl((b - 0.75) / 0.13),
    // How the robots come and go: to the second change, over to the socket, and to the base and back.
    back: over(h, 0.36, 0.7),
    behind: over(a, 0.08, 0.42),
    cross: g,
    reach: over(h, 0.72, 1) * (1 - over(g, 0.1, 0.9)),
    // They let go when it is down.
    hang: over(h, 0.72, 1) * (1 - over(a, 0.42, 0.56)),
    c,
  };
};
const [X0, , ZM] = SKY,
  // Off the edge of the middle project and onto the one beside it: it goes over the edge, turns once and lies there.
  tumbled = ([x, y, z], push, v) => {
    if (!v) return [[x - 0.98 * push, y, z], 0];
    const r = (Math.PI / 2) * sm(v / 0.78),
      edge = [X0 - 1.53, y - 0.5];
    return [
      [
        edge[0] - 0.5 * Math.sin(r) - 0.54 * sm(v),
        edge[1] +
          0.5 * Math.cos(r) -
          0.52 * cl((v - 0.35) / 0.65) ** 2 +
          0.18 * Math.sin(Math.PI * v),
        z + (ZM - z) * sm(v),
      ],
      r,
    ];
  };
// A request on its way, "s" from the middle: along the top, over the edge and down the slide.
const slid = (s) => {
  const { from, high } = SLIDE;
  if (s >= from) return [s, high + 0.5, 0];
  // It tips over the edge first.
  const r = Math.min(STEEP, (from - s) * 2.4),
    far = Math.max(0, from - s - STEEP / 2.4);
  return [
    from - 0.5 * Math.sin(r) - far * Math.cos(STEEP),
    high + 0.5 * Math.cos(r) - far * Math.sin(STEEP),
    r,
  ];
};
// How far from the middle the two are pushed and slide.
export const sent = (c) =>
  SLIDE.from +
  0.5 -
  0.52 * over(c, 0.06, 0.2) -
  1.13 * cl((c - 0.18) / 0.24) ** 1.8;
const request = {
  // The first one finds the free place.
  req(c) {
    const [s, y, r] = slid(sent(Math.min(c, 0.42))),
      over_ = cl((c - 0.42) / 0.07),
      fall = cl((c - 0.48) / 0.07) ** 2;
    return [
      [X0 - s * (1 - sm(over_)), y + (3.02 - y) * sm(over_) - fall, SLIDE.z],
      aa(0, 0, 1, -r * (1 - sm(over_))),
    ];
  },
  // The second one bumps into it, and there is no other place. It tips off the edge and lies on the ground.
  late(c) {
    const at = Math.max(1.12, sent(c)) + 0.12 * over(c, 0.5, 0.56),
      [s, y, r] = slid(at),
      v = cl((c - 0.57) / 0.24),
      turn = (Math.PI / 2) * sm(v / 0.72),
      hop = cl((c - 0.81) / 0.07),
      side = 0.707 * Math.sin(turn + Math.PI / 4);
    return [
      [
        X0 + s + 0.5 * sm(v),
        y +
          (side - 0.5) * (1 - v) -
          (y - 0.5) * cl((v - 0.2) / 0.8) ** 2 +
          0.1 * Math.sin(Math.PI * hop),
        SLIDE.z + 0.5 * Math.sin(turn) + v,
      ],
      qm(aa(1, 0, 0, turn), aa(0, 0, 1, r * (1 - sm(v)))),
    ];
  },
};
const TALES = {
  laptop(tag, p, q, t) {
    const n = ["dataA", "dataB", "dataC"].indexOf(tag);
    if (n < 0) return null;
    const [x, down] = laptop(t).data[n];
    return [[x, p[1] + down, p[2]], q];
  },
  cloud(tag, p, q, t) {
    const h = sky(t),
      leans = (at, turn = 0) => [
        tipped(h.tip, at),
        h.tip || turn ? qm(aa(0, 0, 1, h.tip + turn), q) : q,
      ];
    if (request[tag]) return request[tag](h.c);
    if (tag === "changeA") {
      const [at, turn] = tumbled(p, h.push[0], h.drop[0]);
      at[0] += (X0 + LEFT - at[0]) * h.slip;
      if (!h.gone) return leans(at, turn);
      const [x, y, z] = tipped(TIP, at),
        v = h.gone;
      return [
        // To the front as well, where nothing stands before it.
        [x - 1.3 * v * (2.3 - 1.3 * v), y - (y - 0.5) * v * v, z + 1.6 * sm(v)],
        aa(0, 0, 1, TIP + turn + (Math.PI / 2 - TIP) * sm((v - 0.32) / 0.68)),
      ];
    }
    if (tag === "changeB") {
      const [at, turn] = tumbled(p, h.push[1], h.drop[1]);
      at[1] -= h.dip;
      return leans(at, turn);
    }
    if (tag === "cloud") return leans([p[0], p[1] - h.apart, p[2]]);
    if (/1$/.test(tag)) return leans([p[0], p[1] - h.dip, p[2]]);
    if (/^(app|pane)/.test(tag)) return leans(p);
    if (tag === "socket") return leans([p[0] + h.socket, p[1], p[2]]);
    if (/vendor|plug/.test(tag))
      return [[p[0] + h.off[0] - AWAY[0], p[1] + h.off[1] - AWAY[1], p[2]], q];
    return null;
  },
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
  bridge(tag, [x, y, z], q, t) {
    if (!/span|pier|load/.test(tag)) return null;
    const { load, deep, planks, sunk, lean } = bridge(t);
    if (tag === "load") return [[load, y - deep, z], q];
    if (tag === "span")
      return [[x, y - planks[Math.round(x / 1.02 + 1.5)], z], q];
    // The pier goes down and leans over, about its foot.
    return [
      [y * Math.sin(lean), y * Math.cos(lean) - sunk, z],
      aa(0, 0, 1, -lean),
    ];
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
