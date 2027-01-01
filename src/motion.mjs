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
    // The robot walks down to the next job. The last entry is the one of Credentials: it turns round and climbs to the first of them.
    stairs: [0, 0.7, 1.1, 0.65, 0.8],
    // The crew poses.
    camera: [1.1],
    // Somebody jumps on the start button, and the first notes come.
    arcade: [1.7],
    // Two robots get down from their padlocks, and the first change goes to its place.
    lock: [0, 1.1],
    // More and more load comes onto the application.
    gate: [0, 1.1],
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
// ---- The stair of the career, one step after the other from the left. "c" is a place along it: 0 is the middle of the first step, 15 that of the last.
export const STAIR = {
  x: (c) => (c - 7.5) * 1.02,
  top: (n) => 2.01 + 0.32 * n,
  // How high somebody is who walks there. The way up or down is always over the lower step, close to the edge.
  up(c) {
    const n = Math.round(c);
    return STAIR.top(n + sm((c - n - 0.1) / 0.3));
  },
  // The steps of the months in which something was earned: their fronts come out like drawers. The page says the same with its dates.
  EARNED: [2, 8],
  OUT: 0.5,
};
// The same as "glide" for the longest ways: nearly all of it at one speed.
const stroll = (u, from, to) => {
  const k = cl((u - from) / (to - from)),
    end = (v) => (v * v) / 0.18;
  return k < 0.1 ? end(k) : k > 0.9 ? 1 - end(1 - k) : (k - 0.05) / 0.9;
};
// Everything that happens on it. One robot goes back in time, from the newest job on top down to the first one, and finishes one thing at each. Then it turns round, and climbs again to what it has earned on the way.
export const career = ({ u: [a, b, c, d, e], held }) => {
  const [, down, far, last, back] = held,
    leap = (u, from, long) => Math.sin(Math.PI * cl((u - from) / long));
  return {
    // It jumps up and down on the first belt, then down to the next and the next, and off the last one. Its weight tilts them, the highest first. Then they are one line, and all parcels run on it.
    jumps: [0.03, 0.26, 0.48, 0.7].map((from) => cl((a - from) / 0.12)),
    tilt: [0.6, 0.38, 0.15].map((from) => over(a, from, from + 0.06)),
    run: over(a, 0.74, 0.92),
    // Where it is from then on.
    at:
      11.9 -
      2.82 * glide(down, 0, 1) -
      5.99 * stroll(far, 0, 1) -
      2.07 * over(c, 0.18, 0.5) +
      1.06 * over(c, 0.7, 0.84) -
      2.28 * glide(last, 0, 1) +
      2.25 * glide(back, 0, 0.75) +
      5.8 * stroll(e, 0.15, 0.73),
    // Close to the screen it can reach that.
    near: over(last, 0.75, 1) * (1 - over(back, 0, 0.15)),
    hop: 0.5 * (leap(back, 0.75, 0.15) + leap(e, 0.73, 0.08)),
    // It has read the plan and shows the way. The place is drawn there, and the two others put down what they hold.
    shows: over(b, 0.16, 0.22) * (1 - over(b, 0.8, 0.86)),
    drawn: over(b, 0.2, 0.32),
    base: over(b, 0.36, 0.56),
    // The first of them goes down a step, so that nobody stands in front of it.
    aside: 1.04 * over(b, 0.57, 0.7),
    top: over(b, 0.62, 0.8),
    // The hardware goes from hand to hand, and into its place. Then one lamp after the other goes on, while the robot steps aside.
    asks: over(far, 0.85, 1) * (1 - over(c, 0.7, 0.76)),
    given: over(c, 0.02, 0.16),
    into: over(c, 0.53, 0.68),
    lamps: [0.69, 0.76, 0.83].map((from) => over(c, from, from + 0.04)),
    // Each part of the page is picked up, and a jump takes it to its place.
    lifts: [over(d, 0, 0.14), over(d, 0.42, 0.56)],
    leaps: [leap(d, 0.16, 0.22), leap(d, 0.58, 0.18)],
    stuck: [over(d, 0.22, 0.28), over(d, 0.63, 0.68)],
    frees: [over(d, 0.3, 0.38), over(d, 0.7, 0.78)],
    done: over(d, 0.72, 0.78),
    // What was earned: the steps open under whoever lands on them. At the second one there are two, in the order of their dates.
    drawers: [
      [over(back, 0.86, 1), over(back, 0.86, 1)],
      [over(e, 0.84, 0.88), over(e, 0.8, 0.84)],
    ],
    cap: cl(e / 0.11),
    papers: [cl((e - 0.82) / 0.07), cl((e - 0.86) / 0.07)],
    e,
  };
};
// How many times the usual pace a story goes at "w" when it is "far" behind the scroll. Whoever has jumped ahead sees it all in short, and the last entry in full.
// Where robots have long ways to go, an entry takes its time: the least pace of each. At the arcade every note has to be seen, and the picture has to come out of the camera after the flash.
const CALM = {
  bridge: [0.5, 0.5],
  lock: [0.5, 0.6],
  gate: [0.5, 0.6],
  stairs: [0.5, 0.5, 0.5, 0.5, 0.5],
  camera: [0.5],
  arcade: [0.24],
};
// A song keeps its time: even for whoever has jumped ahead it goes no faster than this, or nobody could follow the jumps from button to button.
const MOST = { arcade: 0.3 };
export const pace = (fig, w, far) => {
  const { u, held } = taleAt(fig, w),
    least = CALM[fig]?.find((_, k) => held[k] > 0.999 && u[k] < 1);
  return least
    ? Math.min(MOST[fig] ?? Infinity, Math.max(least, far))
    : MOST[fig]
      ? 1
      : Math.max(1, far);
};
// ---- The camera. The crew poses, one of them jumps on the button, and the picture comes out at the top.
// A jump from 0 to 1 and down again, as things fall.
const leap = (u, from, to) => {
  const k = cl((u - from) / (to - from));
  return 4 * k * (1 - k);
};
// From where it jumps until the button is down and the flash has gone off.
const SNAP = [0.14, 0.38],
  // It lands here, and then the button goes down.
  LANDS = 0.32;
// "again" is how far the same thing has come that somebody has asked for with the button beside the words, from 0 to 1.
export const camera = ({ u: [u], held: [h], again = 0 }) => {
  const there = cl((u - SNAP[0]) / (LANDS - SNAP[0])),
    // Whoever stands on the button jumps up from it, and whoever does not comes over and goes back.
    comes = cl((again - 0.08) / 0.42) * (1 - cl((again - 0.77) / 0.23)),
    lands = over(again, 0.52, 0.58);
  return {
    // The two below come together, then the third one jumps up.
    close: over(h, 0, 0.45),
    climb: over(h, 0.5, 0.9),
    high: leap(h, 0.5, 0.9),
    pose: h > 0.92,
    on: Math.max(there, comes),
    jump:
      0.75 * leap(u, SNAP[0], LANDS) +
      0.95 * leap(again, 0.08, 0.5) +
      0.5 * (1 - there) * leap(again, 0.77, 1),
    down:
      again > 0.51
        ? lands * Math.max(there, 1 - over(again, 0.76, 0.8))
        : over(u, LANDS, LANDS + 0.04) * (1 - over(again, 0.04, 0.12)),
    // The flash goes off when the button is down: once for the scroll and once whenever somebody asks for it.
    fired: +(u >= LANDS + 0.04),
    asked: +(again >= 0.58),
    print: over(u, 0.44, 0.78),
    // When the picture is out they turn round to the visitor. For another one they turn to the lens again.
    round:
      over(u, 0.8, 0.9) *
      (1 - over(again, 0, 0.3) * (1 - over(again, 0.74, 1))),
  };
};
// ---- The arcade. Four robots play it together, as the two hands of one player: one has the square buttons, one the wide ones, and two turn the knobs.
// Its song is counted in beats. What is on the chart reaches the line of the screen at its beat, and there the right button or knob has to meet it.
export const ARCADE = {
  // The middle of each control on the desk: across it, and towards whoever plays.
  SQUARES: [-1.275, -0.425, 0.425, 1.275].map((x) => [x, 1.2]),
  WIDES: [
    [-0.85, 2],
    [0.85, 2],
  ],
  KNOBS: [
    [-2.45, 0.8],
    [2.45, 0.8],
  ],
  START: [0, 0.42],
  // White notes: the lane and the beat.
  TAPS: [
    [3, 0],
    [2, 1],
    [1, 2],
    [0, 4],
  ],
  // The long one, for the right wide button.
  HOLD: [3, 5],
  // The line of each knob: beat by beat, and where it is then, from -1 on the left to 1 on the right. The first one slants, the second jumps across at a right angle.
  LINES: [
    [
      [5.1, -1],
      [5.35, -1],
      [7, 1],
      [7.15, 1],
    ],
    [
      [7.45, 1],
      [8, 1],
      [8.2, -1],
      [8.5, -1],
    ],
  ],
  // A knob turns by this much when its line crosses the whole track.
  TURN: 1.7,
  // Whoever presses the start button may come a little late.
  BEGIN: -2.2,
  // How deep a button goes down.
  PRESS: 0.09,
};
const // Where somebody waits who has nothing to press: behind the square buttons, or before the song on the edge in front of the wide ones.
  BEHIND = 0.42,
  RIM = 2.66,
  // Every jump: when it begins, when it ends, where to, and how high.
  LEAPS = [
    [-3, -2.2, ...ARCADE.START, 0.32],
    [-1.2, 0, ...ARCADE.SQUARES[3], 0.45],
    [0.4, 1, ...ARCADE.SQUARES[2], 0.22],
    [1.45, 2, ...ARCADE.SQUARES[1], 0.22],
    [2.4, 3.1, -0.85, BEHIND, 0.22],
    [3.4, 4, ...ARCADE.SQUARES[0], 0.22],
    [4.4, 5.1, -0.85, BEHIND, 0.22],
  ],
  CROSSES = [
    [2, 3, ...ARCADE.WIDES[1], 0.36],
    [5, 5.8, 0.85, BEHIND, 0.36],
  ],
  // How many beats the scroll takes it on, after the pause.
  LONG = 8.66,
  // Where the song is when the pause begins, and when the scroll takes over.
  WAITS = -4,
  GOES = 1.2,
  // Where somebody is who does these jumps one after the other.
  path = (v, from, jumps) => {
    let [x, z] = from,
      up = 0;
    for (const [a, b, X, Z, high] of jumps) {
      const k = cl((v - a) / (b - a));
      x += (X - x) * k;
      z += (Z - z) * k;
      up += 4 * high * k * (1 - k);
    }
    return { x, z, up };
  },
  // Down from the moment somebody lands on it until they leave.
  pressed = (v, jumps) => {
    const n = jumps.findLastIndex(([, b]) => v >= b - 0.1);
    return n < 0
      ? [0, 0, 0]
      : [
          jumps[n][2],
          jumps[n][3],
          cl((v - jumps[n][1] + 0.1) / 0.1) *
            (1 - cl((v - (jumps[n + 1]?.[0] ?? 1e3)) / 0.1)),
        ];
  };
// Where the line of a knob is at this beat.
export const lineAt = (points, v) =>
  points.reduce(
    (x, [b, to], n) =>
      n && v > points[n - 1][0]
        ? points[n - 1][1] +
          (to - points[n - 1][1]) *
            cl((v - points[n - 1][0]) / (b - points[n - 1][0]))
        : x,
    points[0][1],
  );
export const arcade = ({ u: [u], held: [h] }) => {
  const { SQUARES, WIDES, START, TAPS, HOLD, LINES, BEGIN } = ARCADE,
    // The pause takes it past the first two notes, the scroll does the rest.
    v = WAITS + (GOES - WAITS) * h + LONG * u,
    jumper = path(v, [-0.85, BEHIND], LEAPS),
    holder = path(v, [1.95, RIM], CROSSES),
    downs = [pressed(v, LEAPS), pressed(v, CROSSES)],
    down = ([x, z]) =>
      Math.max(
        ...downs.map(([a, b, k]) => (Math.hypot(a - x, b - z) < 0.01 ? k : 0)),
      ),
    at = LINES.map((points) => lineAt(points, v)),
    hit = (b) => sm((v - b) / 0.14),
    // Panel by panel, as long as something is held or turned.
    climb = (from, to) =>
      [0, 1, 2].map((n) => hit(from + ((to - from) * (n + 0.4)) / 3));
  return {
    v,
    jumper,
    holder,
    squares: SQUARES.map(down),
    wides: WIDES.map(down),
    start: down(START),
    // The screen wakes up when the start button goes down.
    wake: over(v, BEGIN, BEGIN + 0.6),
    at,
    // Who turns to the right turns as a clock does, seen from above.
    turns: [at[0] + 1, at[1] - 1].map((d) => (-ARCADE.TURN * d) / 2),
    // The track leans to the side a knob is turned to.
    lean:
      -0.075 *
      (over(v, 5.35, 6.6) * (1 - over(v, 7.1, 7.6)) -
        1.2 * over(v, 8, 8.25) * (1 - over(v, 8.35, 8.7))),
    // The lights of the cabinet: each goes on when something is met.
    lights: {
      front: hit(TAPS[0][1]),
      wedges: [hit(TAPS[2][1]), hit(TAPS[1][1])],
      tops: hit(TAPS[3][1]),
      wings: [climb(LINES[0][1][0], LINES[0][2][0]), climb(...HOLD)],
      sign: hit(LINES[1][1][0] + 0.15),
    },
    // Then they all turn round to the visitor.
    done: over(v, 8.45, 9.1),
  };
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
    reach: cl((h - 0.72) / 0.28) * (1 - over(g, 0.1, 0.9)),
    // They let go when it is down.
    hang: cl((h - 0.72) / 0.28) * (1 - cl((a - 0.42) / 0.14)),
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
// ---- The padlocks. A robot sits on every shackle, and its weight brings it down. Whatever is shut is scanned, because that comes with the base. Then two changes want to get into the middle one: the scan stops the first and lets the second in.
export const RAISED = 1.25;
// The free place is behind the middle of the row in front of the padlocks, and the changes wait on that row.
const WAIT = 2,
  // One padlock after the other.
  EACH = 0.27;
export const locks = ({ u: [one, two], held: [, h] }) => {
  const shut = [0, 1, 2].map(
      (n) => 1 - (1 - cl((one - 0.12 - EACH * n) / 0.1)) ** 2,
    ),
    // A frame goes up around something, and down again.
    scan = (u, from, long) =>
      over(u, from, from + long) *
      (1 - over(u, from + long + 0.01, from + 1.5 * long + 0.01));
  return {
    up: shut.map((k) => RAISED * (1 - k)),
    // The jump that ends on the shackle.
    hop: [0, 1, 2].map((n) => {
      const k = cl((one - 0.01 - EACH * n) / 0.11);
      return 0.55 * 4 * k * (1 - k);
    }),
    // The scan of each padlock, and whether it has come past the middle.
    checks: [0, 1, 2].map((n) => scan(one, 0.22 + EACH * n, 0.09)),
    safe: [0, 1, 2].map((n) => one > 0.265 + EACH * n),
    // Two of them get down.
    down: cl((h - 0.1) / 0.4),
    // It is taken back further than it was, out of the way of the other one.
    bad: -WAIT * (1 - glide(h, 0.52, 0.93)) - 2.5 * glide(two, 0.28, 0.5),
    good: WAIT * (1 - glide(two, 0.34, 0.52)),
    // Who has pushed a change under the scan steps back from it.
    clear: [
      over(two, 0, 0.07) * (1 - over(two, 0.23, 0.28)),
      over(two, 0.52, 0.57),
    ],
    scan: scan(two, 0.07, 0.13) + scan(two, 0.56, 0.12),
    // The fourth one comes to the middle, takes a run, and its push sends the change all the way in.
    comes: glide(two, 0.46, 0.66),
    runs: over(two, 0.74, 0.8) * (1 - over(two, 0.86, 0.92)),
    hops: cl((two - 0.74) / 0.12),
    into: 1 - (1 - cl((two - 0.8) / 0.09)) ** 2,
  };
};
// ---- The belt. Four changes lie on it, and those that have passed the gate wait at its end. One of them fails the last check: a robot carries it back to the start, and the second time it passes.
export const BELT = {
  // Where each of them is at first, and which one fails.
  at: [3.5, 0.1, -1.7, -3.5],
  bad: 2,
  // Where the gate begins, where its last check begins, and where it ends.
  in: -2.12,
  last: -0.627,
  out: 0.12,
  start: -5.5,
};
// The place of each at the end of the belt, one behind the other.
const ENDS = [3.5, 2.47, 0.41, 1.44],
  // From here it is carried back: past the gate, and close to the belt at both ends.
  PATH = { x: 1.4, z: 1.62, out: 2.72 };
// Which of them a block of the figure is.
export const itemOf = ([x]) => BELT.at.findIndex((v) => Math.abs(v - x) < 0.01);
// Everything on the belt. "big" is how large the robots are.
export const belt = ({ u: [one], big = 1 }) => {
  const run = 3.1 * over(one, 0.01, 0.145) + 1.9 * glide(one, 0.26, 0.5),
    walk = glide(one, 0.2, 0.562),
    x = PATH.x + (BELT.start - PATH.x) * walk,
    z =
      // Away from the belt first, and only then past the gate.
      PATH.z +
      (PATH.out - PATH.z) *
        over(one, 0.185, 0.285) *
        sm((x - BELT.start) / (-2.6 - BELT.start)),
    // Up onto its hands, and down from there: first one way, then the other, so that it does not go through the edge of the belt.
    up = over(one, 0.15, 0.2) * (1 - over(one, 0.597, 0.65)),
    near = over(one, 0.162, 0.222) * (1 - over(one, 0.563, 0.62)),
    off = one > 0.15 && one < 0.65,
    mended = one > 0.665;
  return {
    items: BELT.at.map((from, k) => {
      if (k !== BELT.bad) {
        const on = Math.min(ENDS[k], from + run);
        return { at: [on, 1.52, 0], x: on };
      }
      const on = Math.min(PATH.x, from + run),
        back = BELT.start + (ENDS[k] - BELT.start) * glide(one, 0.685, 0.92),
        mine = walk ? back : on;
      return {
        at: off ? [x, 1.52 + (1.02 * big - 1) * up, z * near] : [mine, 1.52, 0],
        x: mine,
        off,
        // Until hands have been on it at the start of the belt.
        bad: !mended && (off || walk === 1 || on > BELT.last),
      };
    }),
    // The robot that looks after it.
    keeper: {
      at: [x, z],
      goes: walk > 0 && walk < 1,
      holds: over(one, 0.11, 0.15) * (1 - over(one, 0.65, 0.675)),
      busy: one < 0.69,
    },
  };
};
// ---- The monitor. Load is thrown onto the one application until it is too much. A second one comes and takes some of it. It goes when somebody has taken its load away again.
export const STAND = {
  x: 6.35,
  beside: 7.4,
  z: 1.5,
  // Where the second application waits.
  back: 0.3,
  // Where the load lies that is not needed, and where somebody puts it down.
  floor: [3.5, 3.4],
  puts: [4.65, 3.4],
  // In front of the second application, and between the two blocks that are thrown.
  takes: [7.4, 2.65],
  throws: [3.7, 3.4],
};
export const load = ({ u: [, two], held: [, h], big = 1 }) => {
  const lands = [cl((h - 0.06) / 0.44), cl((h - 0.38) / 0.54)],
    { throws, takes, puts } = STAND,
    goes = glide(two, 0.28, 0.6),
    back = glide(two, 0.68, 0.86),
    here = glide(two, 0.02, 0.21),
    gone = glide(two, 0.72, 0.89);
  return {
    lands,
    slide: over(two, 0.23, 0.33),
    fall: cl((two - 0.31) / 0.11) ** 1.6,
    beside: here * (1 - gone),
    // The jump up to the topmost block.
    leap: cl((two - 0.03) / 0.4),
    // Whoever has thrown the load takes the last of it down again.
    hand: {
      at: [0, 1].map(
        (a) =>
          throws[a] +
          (takes[a] - throws[a]) * goes +
          (puts[a] - takes[a]) * back,
      ),
      goes: goes > 0 && goes < 1,
      back: back > 0,
      holds: over(two, 0.59, 0.62) * (1 - over(two, 0.91, 0.93)),
      // Up onto the hands, over to them, and down again on the other side.
      up: over(two, 0.62, 0.66),
      over: over(two, 0.625, 0.68),
      out: over(two, 0.84, 0.885),
      down: over(two, 0.865, 0.91),
      high: 0.52 + 1.02 * big,
    },
    // How much one application has to carry, now and before: a bar for each, and how far it has grown.
    bars: [
      [1, 1],
      [1, 1],
      [2, cl((h - 0.47) / 0.08)],
      [3, cl((h - 0.89) / 0.08)],
      [3, over(two, 0.1, 0.18)],
      [1.5, over(two, 0.41, 0.48)],
      [1.5, over(two, 0.54, 0.6)],
      [2, over(two, 0.84, 0.89)],
    ],
    alarm: cl((h - 0.93) / 0.05) * (1 - over(two, 0.41, 0.45)),
  };
};
// Thrown from the floor onto something and back: up first, and across on the way.
const thrown = (from, to, k, high) => {
    const over_ = sm((k - 0.06) / 0.9);
    return [
      from[0] + (to[0] - from[0]) * over_,
      from[1] + (to[1] - from[1]) * k + 4 * high * k * (1 - k),
      from[2] + (to[2] - from[2]) * over_,
    ];
  },
  STACK = 1.02;
const TALES = {
  stairs(tag, [x, y, z], q, t) {
    const k = STAIR.EARNED.indexOf(Math.round(x / 1.02 + 7.5));
    if (k < 0 || z < 0) return null;
    const high = +(y > 1 + STAIR.top(STAIR.EARNED[k]) - 2.01);
    return [[x, y, z + STAIR.OUT * career(t).drawers[k][high]], q];
  },
  lock(tag, [x, y, z], q, t) {
    const s = locks(t);
    if (tag === "shackle")
      return [[x, y - RAISED + s.up[Math.round(x / 4) + 1], z], q];
    if (tag === "bad") return [[s.bad, y, z], q];
    if (tag === "good") return [[s.good, y, z - s.into], q];
    return null;
  },
  gate(tag, p, q, t) {
    if (tag === "item") return [belt(t).items[itemOf(p)].at, q];
    if (!/spare|load[BC]/.test(tag)) return null;
    const s = load(t),
      { x, beside, z, floor } = STAND,
      on = (n) => [x, 0.5 + STACK * n, z];
    if (tag === "spare")
      return [[beside, p[1], p[2] + (z - p[2]) * s.beside], q];
    if (tag === "loadB") return [thrown(p, on(2), s.lands[0], 1.1), q];
    if (!s.slide) return [thrown(p, on(3), s.lands[1], 1.2), q];
    const at = [x + (beside - x) * s.slide, on(3)[1] - 2 * STACK * s.fall, z],
      { up, over: to, out, down, high, at: hand } = s.hand;
    if (!up) return [at, q];
    return [
      [
        at[0] + (hand[0] + (floor[0] - hand[0]) * out - at[0]) * to,
        at[1] + (high - at[1]) * up + (0.5 - high) * down,
        at[2] + (hand[1] - at[2]) * to,
      ],
      q,
    ];
  },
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
  TALES[fig]?.(tag, p, q, t, bob) ?? null;

// ---- Everything that flies in a story: in which entry ("u") or in which pause ("held"), from when to when, how many seconds that takes, and who it is. Without a number it is no robot, only something that falls.
// Nobody stops in the air: once a flight has begun it goes on to its end, wherever the scroll stays, and takes as long as such a jump takes. Before it the knees bend, and that belongs to it.
const aloft = (high) => 0.5 * Math.sqrt(high),
  fallen = (deep) => 0.25 * Math.sqrt(deep),
  // The song has a tempo of its own. Each jump there ends with the light it turns on.
  sung = (who) => (jump) => {
    const [a, b] = jump,
      [kind, from, long] =
        a >= GOES ? ["u", GOES, LONG] : ["held", WAITS, GOES - WAITS],
      at = (v) => (v - from) / long;
    return Object.assign(
      [kind, 0, at(a), at(b), 0, who, at(b + (kind === "u" ? 0.15 : 0))],
      { lasts: aloft(jump[4]) },
    );
  },
  FLIGHTS = {
    cloud: [
      ["held", 0, 0.72, 1, 0.34, 1],
      ["held", 0, 0.72, 1, 0.34, 2],
      ["u", 0, 0.42, 0.56, 0.3, 1],
      ["u", 0, 0.42, 0.56, 0.3, 2],
      ["u", 0, 0.64, 0.79, 0.35],
      ["held", 1, 0.42, 0.97, 0.5, 0],
      ["u", 2, 0.42, 0.55, 0.3],
      ["u", 2, 0.57, 0.88, 0.6],
    ],
    laptop: [
      ...PUSH.map((s) => ["u", 0, s + 0.045, s + 0.09, 0.2]),
      ["held", 1, 0.25, 0.7, 0.5, 2],
      ["u", 1, 0.62, 0.69, aloft(0.22), 2],
      ["u", 2, 0.14, 0.19, fallen(1.35)],
      ["u", 2, 0.51, 0.55, fallen(0.94)],
      ["u", 2, 0.75, 0.81, aloft(0.22), 2],
    ],
    bridge: [
      ["u", 0, 0.02, 0.15, aloft(0.6), 0],
      ["u", 0, 0.53, 0.65, aloft(0.6), 0],
      ["held", 2, 0.09, 0.36, aloft(0.95), 1],
      ["held", 2, 0.38, 0.58, aloft(0.4), 1],
      ["u", 2, 0.45, 0.68, aloft(0.62), 2],
    ],
    stairs: [
      ...[0.03, 0.26, 0.48, 0.7].map((a) => ["u", 0, a, a + 0.12, 0.32, 3]),
      ["u", 3, 0.16, 0.38, aloft(0.59), 3],
      ["u", 3, 0.58, 0.76, aloft(0.24), 3],
      ["held", 4, 0.75, 0.9, aloft(0.5), 3],
      ["u", 4, 0.73, 0.81, aloft(0.5), 3],
    ],
    camera: [
      ["held", 0, 0.5, 0.9, 0.44, 3],
      ["u", 0, SNAP[0], LANDS, 0.42, 0, SNAP[1]],
      ["again", 0, 0.08, 0.5, 0, 0],
      ["again", 0, 0.77, 1, 0, 0],
    ],
    arcade: [...LEAPS.map(sung(3)), ...CROSSES.map(sung(1))],
    lock: [
      // Who leads the story is the last one.
      ...[3, 0, 1].map((who, n) => [
        "u",
        0,
        0.01 + EACH * n,
        0.12 + EACH * n,
        aloft(0.55),
        who,
      ]),
      ["held", 1, 0.1, 0.5, 0.75, 1],
      ["held", 1, 0.1, 0.5, 0.75, 3],
      ["u", 1, 0.74, 0.86, aloft(0.4), 2],
    ],
    gate: [
      ["held", 1, 0.06, 0.214, aloft(0.3), 3],
      ["held", 1, 0.38, 0.569, aloft(0.3), 3],
      ["u", 1, 0.03, 0.43, aloft(2.45), 0],
    ],
  };
// How long the knees bend before it, as a share of the jump. Not before the flight that comes first has ended, or the two would be one.
for (const all of Object.values(FLIGHTS))
  for (const f of all) {
    const [kind, k, from, to, , who] = f,
      free = all
        .filter((o) => o[0] === kind && o[1] === k)
        .map((o) => from - (o[6] ?? o[3]))
        .filter((gap) => gap >= 0);
    f.lead = who === undefined ? 0 : Math.min(0.3 * (to - from), from, ...free);
  }
// How far somebody is in a jump: from -1 to 0 the knees bend, from 0 to 1 it is in the air, and 1 is the floor. And how large the jump is, from 0 for a hop to 1.
export const jumpOf = (fig, who, t) => {
  for (const f of FLIGHTS[fig] ?? []) {
    const [kind, k, from, to, secs, by] = f;
    if (by !== who) continue;
    // Whoever already stands on the button has no way back.
    if (kind === "again" && from > 0.5 && t.u[0] > SNAP[0]) continue;
    const v = kind === "again" ? (t.again ?? 0) : t[kind][k];
    // Whoever has come to the end of it has landed, whatever the last digits say.
    if (v > from - f.lead + 1e-4 && v < to - 1e-4)
      return [
        v < from ? (v - from) / f.lead : (v - from) / (to - from),
        cl(((f.lasts ?? (secs || 0.45)) - 0.2) / 0.3),
      ];
  }
  return [1, 0];
};
export const airOf = (...of) => jumpOf(...of)[0];
// The same on the line of the story, as [from, to, pace]. On the stair every step is one: nobody stands between two of them.
const lines = {},
  linesOf = (fig) => {
    if (lines[fig]) return lines[fig];
    const all = (FLIGHTS[fig] ?? [])
      .filter(([kind]) => kind !== "again")
      .map((f) => {
        const [kind, k, from, to, secs, , till = to] = f,
          at = (v) =>
            wayTo(fig, k, 0) +
            (kind === "u" ? v : (v - 1) * PAUSES[fig][k] * PACE);
        return [
          at(from - f.lead),
          at(till),
          secs ? (at(to) - at(from)) / secs / PACE : Infinity,
        ];
      });
    if (fig === "stairs") {
      const fine = 0.004,
        between = (c) => {
          const part = c - Math.round(c);
          return part > 0.1 && part < 0.4;
        };
      for (const where of [(s) => s.at, (s) => 5 - s.aside]) {
        let from = null;
        for (let w = 0; w <= endOf(fig); w += fine) {
          const s = career(taleAt(fig, w)),
            on = s.jumps[3] === 1 && between(where(s));
          if (on) from ??= w - fine;
          else if (from !== null) {
            all.push([from, w, Infinity]);
            from = null;
          }
        }
      }
    }
    return (lines[fig] = all.sort(([a], [b]) => a - b));
  };
// Where the next one begins on the way from "w" to "to", if there is any.
export const nextFlight = (fig, w, to) =>
  linesOf(fig)
    .map(([a, b]) => (to > w ? a : b))
    .filter((v) => (v - w) * (v - to) < 0 && Math.abs(v - w) > 1e-3)
    .sort((a, b) => Math.abs(a - w) - Math.abs(b - w))[0] ?? to;
// The flight that is under way at "w", with its end and its pace. Those that overlap are one.
export const airborne = (fig, w) => {
  let to = w,
    fast = Infinity;
  for (const [a, b, v] of linesOf(fig)) {
    if (a < w - 1e-4 && b > w + 1e-4) fast = Math.min(fast, v);
    if (a < to - 1e-4 && b > to + 1e-4) to = b;
  }
  return to > w ? { to, fast } : null;
};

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
