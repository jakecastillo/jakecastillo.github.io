// Whether blocks touch, how deep they are in each other, and which block goes where on the shortest ways. Both planners use it.
import { rot } from "../src/motion.mjs";
// Half the size the blocks are planned with.
export let H = 0.496;
let E;
export const size = (h) => {
  H = h;
  E = [
    [H, 0, 0],
    [0, H, 0],
    [0, 0, H],
  ];
};
size(0.496);
// The directions in which two boxes can be apart: their own six, and those across each pair of edges.
function axes(a, b) {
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
  return { A, B, ax };
}
const dt = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
export function hit(a, b) {
  const d = [0, 1, 2].map((k) => b[0][k] - a[0][k]),
    l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  if (l > 4 * 3 * H * H) return false;
  if (l < 0.94 * 0.94) return true;
  const { A, B, ax } = axes(a, b);
  return !ax.some(
    (n) =>
      Math.abs(dt(d, n)) >=
      H * [...A, ...B].reduce((s, u) => s + Math.abs(dt(u, n)), 0) - 1e-6,
  );
}
function depth(a, b) {
  const d = [0, 1, 2].map((k) => b[0][k] - a[0][k]);
  const { A, B, ax } = axes(a, b);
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
export const deepest = (pose) => {
  const s = [...Array(64).keys()].map(pose);
  let m = 0;
  for (let i = 0; i < 64; i++)
    for (let j = i + 1; j < 64; j++)
      if (hit(s[i], s[j])) m = Math.max(m, depth(s[i], s[j]));
  return m;
};
export const clash = (pose) => {
  const s = [...Array(64).keys()].map(pose);
  let n = 0;
  for (let i = 0; i < 64; i++)
    for (let j = i + 1; j < 64; j++) if (hit(s[i], s[j])) n++;
  return n;
};
export function assign(A, B) {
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
