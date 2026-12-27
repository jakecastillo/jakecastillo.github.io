// Cuts the 4x4x4 cube into 7 connected pieces, one for each group of the toolkit, so that it can be taken apart and put together in the order of the jobs on the page:
// AI leaves first, then Security, Testing and Cloud, then two of the three groups needed for building. Whatever is left always stands on its own.
//   node plan/solve.mjs [seed] [seconds] [file]   Reads the groups from puzzle.json and overwrites it (or writes another file); plan.mjs and direct.mjs must run again after it.
import { readFileSync, writeFileSync } from "node:fs";
const here = new URL("puzzle.json", import.meta.url),
  { blocks } = JSON.parse(readFileSync(here, "utf8")),
  sizes = blocks.map((b) => b.items.length);
if (sizes.reduce((a, b) => a + b, 0) !== 64)
  throw new Error("The groups must hold 64 tools");

const [seed = 1, seconds = 30] = process.argv.slice(2, 4).map(Number),
  N = 4,
  id = (x, y, z) => x + N * (y + N * z),
  xyz = (i) => [i % N, Math.floor(i / N) % N, Math.floor(i / 16)],
  inside = (p) => p.every((v) => v >= 0 && v < N),
  DIRS = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ],
  UP = 2,
  DOWN = 3,
  near = Array.from({ length: 64 }, (_, i) =>
    DIRS.map((d) => xyz(i).map((v, a) => v + d[a]))
      .filter(inside)
      .map((p) => id(...p)),
  );
// Groups by their place in puzzle.json.
const [CLOUD, AI, LANGUAGES, FRAMEWORKS, DATA, TESTING, SECURITY] =
    blocks.keys(),
  FIRST = [AI, SECURITY, TESTING, CLOUD],
  BUILD = [FRAMEWORKS, LANGUAGES, DATA];

let s = seed;
const random = () =>
  (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;

// Grows the pieces one after the other, always from the tightest corner. Null if one gets stuck.
function split() {
  const g = new Int8Array(64).fill(-1),
    open = (i) => near[i].filter((n) => g[n] < 0).length;
  const order = sizes
    .map((n, k) => [n + random() * 4, k])
    .sort((a, b) => b[0] - a[0]);
  for (const [, k] of order) {
    const [first] = [...g.keys()]
      .filter((i) => g[i] < 0)
      .map((i) => [open(i) + random(), i])
      .sort((a, b) => a[0] - b[0])[0]
      .slice(1);
    const mine = [first];
    g[first] = k;
    while (mine.length < sizes[k]) {
      const next = mine
        .flatMap((m) => near[m])
        .filter((n) => g[n] < 0)
        .map((n) => [open(n) * 0.8 + random() * 2.6, n])
        .sort((a, b) => a[0] - b[0])[0];
      if (!next) return null;
      g[next[1]] = k;
      mine.push(next[1]);
    }
  }
  return g;
}
// The directions in which piece k slides out without touching any other that is still there. Never through the floor.
const ways = (g, k, left) =>
  [...DIRS.keys()].filter((d) => {
    if (d === DOWN) return false;
    for (let i = 0; i < 64; i++) {
      if (g[i] !== k) continue;
      let p = xyz(i).map((v, a) => v + DIRS[d][a]);
      while (inside(p)) {
        const o = g[id(...p)];
        if (o !== k && left.has(o)) return false;
        p = p.map((v, a) => v + DIRS[d][a]);
      }
    }
    return true;
  });
// Every piece that is there rests on the floor or on another that is there.
const stands = (g, left) =>
  [...left].every((k) =>
    g.some((o, i) => {
      if (o !== k) return false;
      const [x, y, z] = xyz(i);
      if (!y) return true;
      const below = g[id(x, y - 1, z)];
      return below !== k && left.has(below);
    }),
  );
function apart(g, order) {
  const left = new Set(sizes.keys()),
    seq = [];
  let score = 0;
  for (const k of order) {
    const free = ways(g, k, left);
    if (!free.length) return null;
    const loose = [...left].filter((q) => ways(g, q, left).length).length;
    // AI, the last to go in, comes from above if it can; the cloud piece along the floor.
    const dir =
      k === AI && free.includes(UP)
        ? UP
        : k === CLOUD
          ? (free.find((d) => d !== UP) ?? free[0])
          : free[0];
    score += loose * (left.size > 4 ? 2 : 1);
    seq.push([k, dir, loose]);
    left.delete(k);
    if (!stands(g, left)) return null;
  }
  return { seq, score, last: [...left][0] };
}

const orders = BUILD.flatMap((last) => {
  const [a, b] = BUILD.filter((k) => k !== last);
  return [
    [...FIRST, a, b],
    [...FIRST, b, a],
  ];
});
let best = null,
  tried = 0,
  fit = 0;
for (const end = Date.now() + seconds * 1000; Date.now() < end;) {
  tried++;
  const g = split();
  if (!g) continue;
  for (const order of orders) {
    const way = apart(g, order);
    if (!way) continue;
    fit++;
    // As many blocks of every group as possible on the outside, Cloud low down.
    const seen = sizes.map(() => 0);
    let low = 0;
    g.forEach((k, i) => {
      const [x, y, z] = xyz(i);
      if (x % 3 === 0 || y === 3 || z % 3 === 0) seen[k]++;
      if (k === CLOUD) low += y / sizes[k];
    });
    const value =
      seen.reduce((sum, v, k) => sum + v / sizes[k], 0) * 3 -
      way.score -
      low * 1.5 +
      (way.seq[0][1] === UP ? 3 : 0) +
      (way.seq[3][1] !== UP ? 2 : 0) +
      (way.last === FRAMEWORKS ? 1 : 0);
    if (!best || value > best.value) best = { value, grid: [...g], ...way };
  }
}
if (!best) throw new Error(`No cut found in ${tried} tries: search longer`);
const { grid, score, seq, last } = best;
console.log({ tried, fit, score, last: blocks[last].name });
console.log(
  "taken apart:",
  seq.map(([k]) => blocks[k].name).join(", "),
  "\n[piece, direction, pieces loose at that moment]",
  JSON.stringify(seq),
);
writeFileSync(
  process.argv[4] ?? here,
  JSON.stringify({ blocks, grid, score, seq, last }),
);
