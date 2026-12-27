// The 64 blocks: their names, their colours in every build, and the small machines on their faces.
import * as T from "three";
import { aa, poseAt } from "./motion.mjs";
import M from "./data/motion.json";
const grid = M.grid,
  ids = [...Array(64).keys()];
const cnt = Array(7).fill(0);
export const name = grid.map((g) => M.names[g].items[cnt[g]++]),
  order = [...M.slides.map((s) => s.k), M.last];
// ---- Colour: every build is painted for what it is, on its own ground.
export const GROUPS = [
  "#f2ece0",
  "#f58fb3",
  "#ffc233",
  "#f4532e",
  "#1f9a86",
  "#7cc4ec",
  "#8583b8",
];
const paint = {
  cube: (g) => [GROUPS[g], 0],
  cloud: {
    rack: ["#2b2b3a", 0],
    cloud: ["#eef1f8", 0],
    up: ["#2440e0", 0.35],
    down: ["#f4532e", 0.3],
  },
  robot: {
    leg: ["#2b2b3a", 0],
    body: ["#f2ece0", 0],
    arm: ["#ffc233", 0],
    head: ["#2440e0", 0],
    eye: ["#ffd84d", 0.9],
    chest: ["#f4532e", 0.35],
  },
  lock: { body: ["#ffc233", 0], key: ["#2b2b3a", 0], shackle: ["#dfe2ea", 0] },
  gate: {
    belt: ["#2b2b3a", 0],
    post: ["#2440e0", 0],
    beam: ["#2440e0", 0],
    light: ["#ffc233", 0.5],
    desk: ["#f2ece0", 0],
    monitor: ["#7cc4ec", 0.7],
    item: ["#f2ece0", 0],
  },
  crane: {
    base: ["#2b2b3a", 0],
    mast: ["#ffc233", 0],
    jib: ["#ffc233", 0],
    peak: ["#f4532e", 0.2],
    weight: ["#2b2b3a", 0],
    cab: ["#2440e0", 0],
    hook: ["#dfe2ea", 0],
    load: ["#f2ece0", 0],
  },
  stairs: {
    s0: ["#ffc233", 0],
    s1: ["#f4532e", 0],
    s2: ["#1f9a86", 0],
    s3: ["#2440e0", 0],
  },
  camera: {
    body: ["#2b2b3a", 0],
    top: ["#e6e5e8", 0],
    barrel: ["#b4b7c6", 0],
    lens: ["#4f7bff", 0.7],
    finder: ["#e6e5e8", 0],
    dial: ["#e6e5e8", 0],
    shutter: ["#ffc233", 0],
    grip: ["#2b2b3a", 0],
  },
  arcade: {
    body: ["#6a55ea", 0],
    deck: ["#f2ece0", 0],
    button: ["#ffc233", 0.45],
    screen: ["#7cc4ec", 0.8],
    sign: ["#f4532e", 0.6],
    stick: ["#f4532e", 0],
  },
  car: {
    wheel: ["#2b2b3a", 0],
    floor: ["#2b2b3a", 0],
    paint: ["#f4532e", 0],
    cabin: ["#f4532e", 0],
    glass: ["#3c5fa8", 0],
    wing: ["#2b2b3a", 0],
    lamp: ["#ffe9a8", 0.9],
    tail: ["#c92a1c", 0.5],
  },
};
// The stair of the career climbs from the first job at the bottom to the present one. Longer jobs have more steps, but none has so few that it could be missed. Each entry: first month since January 2020, months, first half step, half steps (32 in all).
const stair = [],
  JOBS = [];
{
  const now = new Date();
  let half = 0;
  for (const [from, long, room] of [
    [0, 5, 4],
    [6, 2, 4],
    [12, 57, 16],
    [69, Math.max(1, (now.getFullYear() - 2025) * 12 + now.getMonth() - 8), 8],
  ]) {
    JOBS.push({ from, long, half, room });
    half += room;
  }
  ids
    .map((i) => [poseAt(M, 12, i)[0], i])
    .sort(([a], [b]) => a[0] - b[0] || a[1] - b[1])
    .forEach(([, i], n) => {
      stair[i] = n >> 1;
      M.tags.stairs[i] = `s${JOBS.findLastIndex((j) => j.half <= n >> 1)}`;
    });
}
// The colour of one part of a build.
export const paintOf = (build, part) =>
  build === "almost" ? GROUPS[part] : paint[build][part][0];
// The blocks a fact is about: parts of the build by name, or "@2023-8" for the step of the stair that stands for that month. Two things in one step share it: "@2023-8/0" and "@2023-9/1".
export const partsOf = (build, names) =>
  new Set(
    ids.filter((i) =>
      names.some((n) => {
        // The front of the big robot is a screen of three rows and four columns.
        if (n === "belly") {
          const [, y, z] = poseAt(M, 7 + FIGS.indexOf("robot"), i)[0];
          return z > 0.4 && y > 2 && y < 5;
        }
        // The arm it raises.
        if (n === "hand")
          return (
            M.tags.robot[i] === "arm" &&
            poseAt(M, 7 + FIGS.indexOf("robot"), i)[0][0] > 0
          );
        // The floors of the cube, counted from below.
        if (build === "cube")
          return Math.floor(poseAt(M, 0, i)[0][1]) === +n[1];
        // Both ends of the conveyor belt.
        if (n === "@first" || n === "@last") {
          const x = poseAt(M, 7 + FIGS.indexOf(build), i)[0][0];
          return (
            M.tags[build][i] === "belt" && (n === "@last" ? x > 5 : x < -5)
          );
        }
        if (n[0] !== "@") return String(M.tags[build][i]) === n;
        const [y, m, half] = n.slice(1).split(/[-/]/).map(Number),
          month = (y - 2020) * 12 + m - 1,
          // What was between two jobs belongs to the first step of the next.
          job = JOBS.find((j) => month < j.from + j.long) ?? JOBS.at(-1),
          step =
            job.half +
            Math.min(
              job.room - 1,
              Math.floor(
                (Math.max(0, month + 0.5 - job.from) / job.long) * job.room,
              ),
            );
        return (
          stair[i] === step &&
          (half === undefined ||
            ids.filter((j) => stair[j] === step)[half] === i)
        );
      }),
    ),
  );
export const FIGS = [
    "cloud",
    "robot",
    "lock",
    "gate",
    "crane",
    "stairs",
    "camera",
    "arcade",
    "car",
    "almost",
  ],
  lin = (c) => {
    const k = new T.Color(c);
    return [k.r, k.g, k.b];
  };
const cubeC = ids.map((i) => [...lin(GROUPS[grid[i]]), 0]),
  tint = [
    ...Array(7).fill(cubeC),
    ...FIGS.map((f) =>
      M.tags[f].map((t) => {
        const [c, g] = f === "almost" ? [GROUPS[t], 0] : paint[f][t];
        return [...lin(c), g];
      }),
    ),
  ];
tint.push(tint.at(-1));
export const stops = tint;
// ---- The 64 machines. Each face is a tray holding one of sixteen kinds of hardware.
let sd = 7;
const R = () => (sd = (Math.imul(sd, 1103515245) + 12345) >>> 0) / 4294967296,
  parts = { box: [], cyl: [], ring: [], core: [] },
  FQ = [
    aa(0, 0, 1, -Math.PI / 2),
    aa(0, 0, 1, Math.PI / 2),
    [0, 0, 0, 1],
    aa(1, 0, 0, Math.PI),
    aa(1, 0, 0, Math.PI / 2),
    aa(1, 0, 0, -Math.PI / 2),
  ];
let cb = 0,
  cf = 0;
/* tray floor */ const INK = [...lin("#1b1b25"), 1],
  BONE = [...lin("#f4efe6"), 1],
  MET = [...lin("#aeb2c0"), 1],
  YEL = [...lin("#ffc233"), 1],
  RED = [...lin("#f4532e"), 1],
  SKY = [...lin("#7cc4ec"), 1],
  B = (k = 1) => [k, 0, 0, 0];
const put = (s, x, y, z, a, b, c, col, o = {}) =>
  parts[s].push({
    b: cb,
    f: cf,
    p: [x, y + b / 2, z],
    s: [a, b, c],
    r: o.r || 0,
    c: col,
    a: o.spin
      ? [1, o.spin, 0, 0]
      : o.press
        ? [2, o.press, 0.035, R() * 6]
        : o.bar
          ? [3, o.bar, 0, R() * 6]
          : [0, 0, 0, 0],
    m: o.m ?? 0.55,
    g: o.g || 0,
  });
const KIND = [
  () => {
    for (let i = 0; i < 6; i++)
      put(
        "box",
        -0.25 + i * 0.1,
        0,
        0,
        0.045,
        0.11,
        0.62,
        i % 5 ? INK : B(0.6),
      );
  },
  () => {
    put("ring", 0, 0, 0, 0.66, 0.1, 0.66, INK);
    for (let i = 0; i < 5; i++)
      put(
        "box",
        Math.cos(i * 1.2566) * 0.15,
        0.03,
        -Math.sin(i * 1.2566) * 0.15,
        0.24,
        0.035,
        0.11,
        BONE,
        { r: i * 1.2566, spin: 3 },
      );
    put("cyl", 0, 0.02, 0, 0.16, 0.1, 0.16, RED, { spin: 3 });
  },
  () => {
    put("box", 0, 0, 0, 0.4, 0.075, 0.4, INK, { m: 0.3 });
    put("box", 0, 0.075, 0, 0.2, 0.02, 0.2, MET, { m: 0.25 });
    for (let i = 0; i < 5; i++)
      for (const s of [-1, 1]) {
        put("box", -0.16 + i * 0.08, 0, s * 0.25, 0.035, 0.04, 0.12, MET, {
          m: 0.25,
        });
        put("box", s * 0.25, 0, -0.16 + i * 0.08, 0.12, 0.04, 0.035, MET, {
          m: 0.25,
        });
      }
  },
  () => {
    for (let i = 0; i < 9; i++)
      put(
        "box",
        ((i % 3) - 1) * 0.215,
        0,
        (Math.floor(i / 3) - 1) * 0.215,
        0.18,
        0.1,
        0.18,
        i === 4 ? RED : BONE,
        { press: 1.2 + R() },
      );
  },
  () => {
    put("cyl", 0, 0, 0, 0.56, 0.035, 0.56, INK);
    put("cyl", 0, 0.03, 0, 0.4, 0.1, 0.4, BONE, { spin: 0.7 });
    put("box", 0, 0.1, -0.12, 0.05, 0.034, 0.16, RED, { spin: 0.7 });
  },
  () => {
    put("cyl", 0, 0, 0, 0.66, 0.05, 0.66, MET, { m: 0.25 });
    put("cyl", 0, 0.04, 0, 0.52, 0.06, 0.52, INK);
    put("cyl", 0, 0.09, 0, 0.36, 0.02, 0.36, [...lin("#31489c"), 1], {
      m: 0.05,
    });
    put("cyl", 0.07, 0.108, -0.07, 0.09, 0.008, 0.09, BONE, { m: 0.1 });
  },
  () => {
    for (let i = 0; i < 4; i++) {
      put("box", -0.05, 0, -0.24 + i * 0.16, 0.44, 0.07, 0.1, INK);
      put(
        "cyl",
        0.27,
        0,
        -0.24 + i * 0.16,
        0.07,
        0.06,
        0.07,
        i % 2 ? YEL : [...lin("#46d39a"), 1],
        { g: 0.6 },
      );
    }
  },
  () => {
    for (let i = 0; i < 16; i++)
      put(
        "cyl",
        ((i % 4) - 1.5) * 0.17,
        0,
        (Math.floor(i / 4) - 1.5) * 0.17,
        0.1,
        0.125,
        0.1,
        MET,
        { m: 0.25 },
      );
  },
  () => {
    put("box", 0, 0, 0, 0.62, 0.05, 0.5, INK, { m: 0.2 });
    for (let i = 0; i < 4; i++)
      put(
        "box",
        0,
        0.05,
        -0.165 + i * 0.11,
        0.48,
        0.014,
        0.06,
        [YEL, SKY, RED, BONE][i],
        { bar: 0.8 + R(), g: 0.7 },
      );
  },
  () => {
    for (let i = 0; i < 10; i++)
      put(
        "box",
        Math.cos(i * 0.6283) * 0.27,
        0.01,
        -Math.sin(i * 0.6283) * 0.27,
        0.1,
        0.08,
        0.09,
        YEL,
        { r: i * 0.6283, spin: -0.8 },
      );
    put("cyl", 0, 0.01, 0, 0.5, 0.08, 0.5, YEL, { spin: -0.8 });
    put("cyl", 0, 0.085, 0, 0.2, 0.035, 0.2, INK);
    put("box", 0.15, 0.085, 0, 0.1, 0.015, 0.05, INK, { spin: -0.8 });
  },
  () => {
    for (const x of [-0.2, 0, 0.2]) {
      put(
        "box",
        x,
        0.01,
        0,
        0.09,
        0.08,
        0.66,
        [RED, BONE, SKY][Math.round(x * 5 + 1)],
      );
      for (const z of [-0.2, 0.2]) put("box", x, 0, z, 0.14, 0.115, 0.07, INK);
    }
  },
  () => {
    put("cyl", 0, 0, 0, 0.62, 0.05, 0.62, INK);
    put("cyl", 0, 0.04, 0, 0.46, 0.085, 0.46, RED, { press: 1.7, g: 0.12 });
  },
  () => {
    put("box", 0, 0, 0, 0.64, 0.03, 0.64, B(0.75));
    put("box", -0.1, 0.03, -0.1, 0.4, 0.035, 0.4, B(0.9));
    put("box", -0.17, 0.065, -0.17, 0.22, 0.055, 0.22, BONE);
    put("box", 0.2, 0.03, 0.18, 0.16, 0.09, 0.2, INK);
  },
  () => {
    put("box", 0, 0, 0, 0.6, 0.03, 0.6, B(0.82));
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        put("cyl", x * 0.22, 0.03, z * 0.22, 0.09, 0.02, 0.09, MET, {
          m: 0.25,
        });
    put("box", 0, 0.03, 0, 0.24, 0.02, 0.05, INK);
  },
  () => {
    for (const [x, z, h, c] of [
      [-0.18, -0.18, 0.12, SKY],
      [0.06, -0.2, 0.09, SKY],
      [0.23, -0.04, 0.12, YEL],
      [-0.2, 0.1, 0.07, INK],
      [0.02, 0.06, 0.12, RED],
      [0.22, 0.22, 0.08, INK],
      [-0.05, 0.25, 0.11, YEL],
    ])
      put("cyl", x, 0, z, 0.18, h, 0.18, c);
  },
  () => {
    for (let i = 0; i < 4; i++) {
      put("box", -0.24 + i * 0.16, 0, 0, 0.1, 0.04, 0.5, INK);
      put(
        "box",
        -0.24 + i * 0.16,
        0.03,
        i % 2 ? 0.1 : -0.1,
        0.08,
        0.09,
        0.14,
        BONE,
        { press: 0.6 },
      );
    }
  },
];
const wants = ids.map(() => ({}));
FIGS.forEach((f) =>
  M.tags[f].forEach((t, i) => {
    if (["eye", "lens", "lamp"].includes(t)) wants[i][t === "lamp" ? 0 : 4] = 5;
    if (t === "wheel") {
      wants[i][4] = 5;
      wants[i][5] = 5;
    }
    if (t === "chest") wants[i][4] = 8;
    if (t === "button") wants[i][2] = 11;
    if (t === "dial") wants[i][2] = 4;
  }),
);
KIND.push(() => {
  put("box", 0, 0, 0, 0.8, 0.128, 0.8, B(1), { m: 0.62 });
});
ids.forEach((i) => {
  if (M.tags.cloud[i] === "rack" && wants[i][4] === undefined)
    wants[i][4] = i % 3 ? 6 : 0;
  wants[i][3] = 16;
});
let deck = [];
for (cb = 0; cb < 64; cb++) {
  cf = 9;
  put("core", 0, -0.5 * 0.7, 0, 0.7, 0.7, 0.7, B(0.5));
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const e = 0.444;
      for (const [x, y, z, s] of [
        [0, a * e, b * e, [0.976, 0.088, 0.088]],
        [a * e, 0, b * e, [0.088, 0.8, 0.088]],
        [a * e, b * e, 0, [0.088, 0.088, 0.8]],
      ])
        put("box", x, y - s[1] / 2, z, ...s, B(1));
    }
  for (cf = 0; cf < 6; cf++) {
    let k = wants[cb][cf];
    if (k === undefined) {
      if (!deck.length)
        deck = KIND.slice(0, 16)
          .map((_, i) => i)
          .sort(() => R() - 0.5);
      k = deck.pop();
    }
    KIND[k]();
  }
}
export { parts, FQ };
