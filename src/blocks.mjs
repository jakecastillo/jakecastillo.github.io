// The 64 blocks in three dimensions: their colours at every stop of the journey, and the small machines on their faces.
import * as T from "three";
import { aa } from "./motion.mjs";
import { FIGS, GROUPS, M, paint } from "./builds.mjs";
export * from "./builds.mjs";
export const lin = (c) => {
  const k = new T.Color(c);
  return [k.r, k.g, k.b];
};
const grid = M.grid,
  ids = [...Array(64).keys()];
const cubeC = ids.map((i) => [...lin(GROUPS[grid[i]]), 0]),
  tint = [
    ...Array(7).fill(cubeC),
    ...FIGS.map((f) =>
      M.tags[f].map((t) => {
        const [c, g] = paint[f][t];
        return [...lin(c), g];
      }),
    ),
  ];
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
    a: o.wheel
      ? [4, 0, 0, 0]
      : o.spin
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
    if (["lens", "lamp"].includes(t)) wants[i][t === "lamp" ? 0 : 4] = 5;
    if (t === "wheel") {
      wants[i][4] = 17;
      for (const side of [0, 1, 2, 5]) wants[i][side] ??= 18;
    }
    if (t === "exhaust") wants[i][1] = 19;
    if (t === "button") wants[i][2] = 11;
    if (t === "dial") wants[i][2] = 4;
  }),
);
KIND.push(() => {
  put("box", 0, 0, 0, 0.8, 0.128, 0.8, B(1), { m: 0.62 });
});
// A wheel, larger than the side of its block: tyre, rim and six split spokes. It turns as the car drives, and is only there while the car stands.
const BRONZE = [...lin("#b8803f"), 1];
KIND.push(() => {
  const o = { wheel: true, m: 0.32 },
    bar = (r0, a0, r1, a1, wide) => {
      const [x0, z0, x1, z1] = [
          r0 * Math.cos(a0),
          -r0 * Math.sin(a0),
          r1 * Math.cos(a1),
          -r1 * Math.sin(a1),
        ],
        long = Math.hypot(x1 - x0, z1 - z0);
      put("box", (x0 + x1) / 2, 0.19, (z0 + z1) / 2, long, 0.03, wide, BRONZE, {
        ...o,
        r: Math.atan2(z0 - z1, x1 - x0),
      });
    };
  put("cyl", 0, 0.1, 0, 1.41, 0.09, 1.41, INK, { ...o, m: 0.8 });
  put("cyl", 0, 0.18, 0, 0.96, 0.02, 0.96, BRONZE, o);
  put("cyl", 0, 0.2, 0, 0.84, 0.004, 0.84, INK, { ...o, m: 0.8 });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.0472;
    bar(0.04, a, 0.27, a, 0.1);
    for (const s of [-1, 1]) bar(0.21, a + s * 0.05, 0.45, a + s * 0.24, 0.055);
  }
  put("cyl", 0, 0.2, 0, 0.2, 0.05, 0.2, BRONZE, o);
});
KIND.push(() => {
  put("box", 0, 0, 0, 0.8, 0.05, 0.8, INK);
});
// The end of an exhaust pipe, there while the car stands.
KIND.push(() => {
  const o = { wheel: true, m: 0.22 };
  put("cyl", 0, 0.1, 0, 0.46, 0.72, 0.46, MET, o);
  put("cyl", 0, 0.82, 0, 0.35, 0.004, 0.35, INK, { ...o, m: 0.9 });
});
ids.forEach((i) => {
  if (M.tags.cloud[i].startsWith("app") && wants[i][4] === undefined)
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
