// Splits a 4x4x4 cube into 7 connected pieces sized by the real toolkit groups, and keeps the split that interlocks best:
// every piece must slide out along a straight axis, with as few pieces free to move at any moment as possible.
//   node plan/solve.mjs [seed]   Searches for 15 seconds and overwrites puzzle.json; plan.mjs and direct.mjs must run again after it.
import { readFileSync, writeFileSync } from "node:fs";
const src = readFileSync(
  new URL("../../../components/portfolio/Toolkit.tsx", import.meta.url),
  "utf8",
);
const blocks = src
  .split('className="toolkit-card"')
  .slice(1)
  .map((b) => ({
    name: b
      .match(/<\/span>([\s\S]*?)<\/dt>/)[1]
      .replace(/\s+/g, " ")
      .replace(/&amp;/g, "&")
      .trim(),
    items: [...b.split("</ul>")[0].matchAll(/<li>([^<]+)<\/li>/g)].map((m) =>
      m[1].replace(/&amp;/g, "&").trim(),
    ),
  }));
const sizes = blocks.map((b) => b.items.length),
  total = sizes.reduce((a, b) => a + b, 0);
console.log(
  blocks.map((b) => `${b.name}: ${b.items.length}`).join("\n"),
  "\ntotal",
  total,
);
if (total !== 64) process.exit(1);
const N = 4,
  id = (x, y, z) => x + N * (y + N * z),
  xyz = (i) => [i % N, Math.floor(i / N) % N, Math.floor(i / 16)];
const D = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ],
  inb = (v) => v.every((k) => k >= 0 && k < N);
const nb = Array.from({ length: 64 }, (_, i) => {
  const p = xyz(i);
  return D.map((d) => p.map((v, k) => v + d[k]))
    .filter(inb)
    .map((v) => id(...v));
});
let s = +(process.argv[2] ?? 1);
const R = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
function split() {
  const g = new Int8Array(64).fill(-1);
  const order = sizes
    .map((n, i) => [n + R() * 4, i])
    .sort((a, b) => b[0] - a[0])
    .map((a) => a[1]);
  for (const k of order) {
    let seedCell = -1,
      best = 99;
    for (let i = 0; i < 64; i++)
      if (g[i] < 0) {
        const f = nb[i].filter((n) => g[n] < 0).length + R();
        if (f < best) {
          best = f;
          seedCell = i;
        }
      }
    const mine = [seedCell];
    g[seedCell] = k;
    while (mine.length < sizes[k]) {
      const c = [];
      for (const m of mine)
        for (const n of nb[m])
          if (g[n] < 0)
            c.push([nb[n].filter((q) => g[q] < 0).length * 0.8 + R() * 2.6, n]);
      if (!c.length) return null;
      c.sort((a, b) => a[0] - b[0]);
      g[c[0][1]] = k;
      mine.push(c[0][1]);
    }
  }
  return g;
}
const free = (g, k, left) =>
  D.map((d, di) => [d, di])
    .filter(([d, di]) => {
      if (di === 3) return false;
      for (let i = 0; i < 64; i++)
        if (g[i] === k) {
          let p = xyz(i).map((v, a) => v + d[a]);
          while (inb(p)) {
            const o = g[id(...p)];
            if (o !== k && left.has(o)) return false;
            p = p.map((v, a) => v + d[a]);
          }
        }
      return true;
    })
    .map((a) => a[1]);
const t0 = Date.now();
let best = null,
  tried = 0,
  ok = 0;
while (Date.now() - t0 < 15000) {
  tried++;
  const g = split();
  if (!g) continue;
  const left = new Set([0, 1, 2, 3, 4, 5, 6]),
    seq = [];
  let score = 0,
    bad = false;
  while (left.size > 1) {
    const m = [...left]
      .map((k) => [k, free(g, k, left)])
      .filter((a) => a[1].length);
    if (!m.length) {
      bad = true;
      break;
    }
    const ways = m.reduce((a, b) => a + b[1].length, 0);
    score += ways * (left.size > 4 ? 2 : 1);
    m.sort((a, b) => a[1].length - b[1].length);
    seq.push([m[0][0], m[0][1][0], m.length]);
    left.delete(m[0][0]);
  }
  if (bad) continue;
  ok++;
  if (!best || score < best.score)
    best = { score, g: [...g], seq, last: [...left][0] };
}
console.log({ tried, separable: ok, score: best.score, last: best.last });
console.log(
  "order [piece, direction, pieces free at that step]:",
  JSON.stringify(best.seq),
);
console.log(best.g.join(","));
writeFileSync(
  new URL("puzzle.json", import.meta.url),
  JSON.stringify({
    blocks,
    grid: best.g,
    score: best.score,
    seq: best.seq,
    last: best.last,
  }),
);
