// Finds an overlap-free route from every build straight to every other one, so fast scrolling never has to queue builds.
//   node plan/direct.mjs   Splits the search across processes and writes src/data/direct.json.
import { fork } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { aa, rot, legAt, fallAt, directLeg, poseAt } from "../src/motion.mjs";
if (!process.send) {
  const of = Math.min(6, availableParallelism()),
    parts = await Promise.all(
      [...Array(of).keys()].map(
        (shard) =>
          new Promise((resolve, reject) => {
            let routes;
            fork(fileURLToPath(import.meta.url), [shard, of])
              .on("message", (m) => (routes = m))
              .on("exit", (code) =>
                code || !routes
                  ? reject(new Error(`shard ${shard} failed`))
                  : resolve(routes),
              );
          }),
      ),
    );
  const routes = Object.assign({}, ...parts);
  writeFileSync(
    new URL("../src/data/direct.json", import.meta.url),
    JSON.stringify(routes),
  );
  console.log("routes", Object.keys(routes).length);
  process.exit();
}
const M = JSON.parse(
    readFileSync(new URL("../src/data/motion.json", import.meta.url)),
  ),
  [shard, of] = process.argv.slice(2).map(Number),
  ids = [...Array(64).keys()],
  dec = (b) => {
    const u = Uint8Array.from(Buffer.from(b, "base64"));
    return new Int16Array(u.buffer);
  };
for (const L of M.legs) L.fall = dec(L.fall);
M.fall0.fall = dec(M.fall0.fall);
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

size(0.49);
const pairs = [],
  // The closed cube at both ends of the toolkit, then every build. Nobody starts from the last one: it only becomes the finished cube.
  stops = [0, ...Array.from({ length: M.legs.length + 1 }, (_, i) => i + 6)];
for (const A of stops.slice(0, -1))
  for (const B of stops)
    if (A !== B && !(A >= 6 && B === A + 1) && A + B !== 6) pairs.push([A, B]);
const out = {};
let worst = 0,
  checked = 0;
pairs.forEach(([A, B], n) => {
  if (n % of !== shard) return;
  const F = A ? M.legs[A - 6] : M.fall0,
    target = ids.map((i) =>
      B > 6 ? legAt(M.legs[B - 7], i, 1) : poseAt(M, B, i),
    ),
    rub = ids.map((i) => fallAt(F, i, 1));
  let ok = null;
  search: for (const s of [2, 2.4, 2.8, 3.3])
    for (const D of [0.3, 0.12, 0])
      for (const th of [1.9, -1.9, 1.3, -1.3, 2.6])
        for (const seed of [7, 91]) {
          const un = aa(0, 1, 0, -th),
            perm = assign(
              rub.map((c) => c[0]),
              target.map((t) => rot(un, t[0])),
            ),
            r = { s, D, th, seed, perm },
            L = directLeg(F, target, r),
            at = (t) => clash((i) => legAt(L, i, 0.42 + 0.58 * t)) > 0;
          let bad = false;
          for (let t = 1; t < 40 && !bad; t += 2) bad = at(t / 40);
          for (let t = 0; t <= 420 && !bad; t++) bad = at(t / 420);
          if (!bad) {
            size(0.488);
            for (let t = 0; t <= 1 && !bad; t += 1 / 997)
              bad = clash((i) => legAt(L, i, t)) > 0;
            size(0.49);
          }
          if (!bad) {
            ok = r;
            break search;
          }
        }
  if (!ok) {
    console.log("no clean direct route", A, B);
    return;
  }
  const L = directLeg(F, target, ok);
  size(0.488);
  for (let t = 0; t <= 1; t += 1 / 997) {
    worst = Math.max(
      worst,
      clash((i) => legAt(L, i, t)),
    );
    checked++;
  }
  size(0.49);
  out[A + "-" + B] = ok;
});
console.log({
  shard,
  routes: Object.keys(out).length,
  momentsChecked: checked,
  overlaps: worst,
});

process.send(out, () => process.exit());
