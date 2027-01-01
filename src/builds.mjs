// What the 64 blocks are: their names, their places in the cube, and their colours in every build. Only data, so that the build script can draw them, too.
import { poseAt } from "./motion.mjs";
import M from "./data/motion.json" with { type: "json" };
export { M };
const grid = M.grid,
  ids = [...Array(64).keys()];
// How much of each block can be seen, measured on both screens where its piece of the toolkit is shown.
// Blocks 7 and 23 count for more than was measured, so that Helm and GitHub Actions stand where they are seen.
const SEEN = [
    0, 0, 0, 262, 26, 195, 15, 700, 14, 600, 617, 915, 200, 794, 835, 1095, 0,
    0, 0, 274, 22, 194, 216, 690, 795, 0, 253, 437, 1004, 209, 470, 680, 1, 15,
    0, 271, 231, 742, 221, 723, 0, 390, 300, 468, 214, 873, 1169, 734, 849,
    1091, 814, 973, 1245, 735, 1082, 1504, 723, 749, 1398, 1408, 949, 1029,
    1127, 1697,
  ],
  // The tools the lists name first get the blocks that can be seen best.
  MAIN = new Set(
    "React,Next.js,Tailwind CSS,Node.js,TypeScript,Python,SQL,PostgreSQL,Prisma,AWS,Docker,Kubernetes,Helm,Terraform,GitHub Actions,Cloud Networking,Event-driven Architecture,Architecture Design,Decision Records".split(
      ",",
    ),
  );
// Signs that parts of a build carry while the words are about them. They share a sheet with the logos and come after them.
// Those the scene puts up by itself, whatever the page says.
export const OWN = ["x", "check", "git-commit", "app-window", "note-pencil"];
export const SIGNS = [
  ...new Set([
    ...OWN,
    ...[
      ...(globalThis.document?.querySelectorAll("[data-signs]") ?? []),
    ].flatMap((e) =>
      e.dataset.signs.split(";").flatMap((t) =>
        t
          .split("|")[2]
          .split(",")
          .map((n) => n.trim())
          .filter(Boolean),
      ),
    ),
  ]),
];
export const name = [],
  order = [...M.slides.map((s) => s.k), M.last];
M.names.forEach(({ items }, g) => {
  const best = ids
    .filter((i) => grid[i] === g)
    .sort((a, b) => SEEN[b] - SEEN[a]);
  [...items]
    .sort((a, b) => MAIN.has(b) - MAIN.has(a))
    .forEach((n, k) => (name[best[k]] = n));
});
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
// The stacks of the toolkit, from left to right.
export const SHELVES = [2, 3, 4, 0, 5, 6, 1];
// How bright a colour is, and whether words on it are dark or light.
export const INK = "#14141a",
  decode = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
  lum = (hex) =>
    [0.2126, 0.7152, 0.0722].reduce(
      (s, part, n) =>
        s + part * decode(parseInt(hex.slice(1 + 2 * n, 3 + 2 * n), 16) / 255),
      0,
    ),
  reads = (hex) => (lum(hex) > 0.18 ? INK : "#fffaf0");
export const paint = {
  cube: (g) => [GROUPS[g], 0],
  cloud: {
    // What all projects share, and the three projects on it with their windows.
    cloud: ["#dfe5f2", 0],
    app1: ["#fffdf8", 0],
    app2: ["#fffdf8", 0],
    app3: ["#fffdf8", 0],
    pane1: ["#ffd84d", 0.4],
    pane2: ["#ffd84d", 0.4],
    pane3: ["#ffd84d", 0.4],
    // Two heavy changes.
    changeA: ["#2b2b3a", 0],
    changeB: ["#2b2b3a", 0],
    socket: ["#2440e0", 0],
    plug: ["#2440e0", 0],
    vendor: ["#1f9a86", 0.1],
    // Two requests, each in the colour of its slide, and the database with one free place. The one that comes too late turns to the colour of the card.
    req: ["#6a55ea", 0],
    late: ["#1f9a86", 0],
    svc: ["#f4532e", 0.1],
    stand: ["#f2ece0", 0],
    post: ["#45a998", 0],
    store: ["#7cc4ec", 0.1],
  },
  laptop: {
    screen: ["#2b2b3a", 0],
    keys: ["#f7f2e8", 0],
    pad: ["#8d8ba0", 0],
    body: ["#4a4a5e", 0],
    // Data has the colour of the bars it makes.
    dataA: ["#ffc233", 0],
    dataB: ["#ffc233", 0],
    dataC: ["#ffc233", 0],
    drive: ["#1f9a86", 0],
    // What is on the screen is no block: the gates of the review, the tool that checks, and pink, like everything about AI in the toolkit.
    door: ["#2440e0", 0],
    tool: ["#f4532e", 0],
    ai: ["#f58fb3", 0],
  },
  lock: {
    base: ["#f2ece0", 0],
    bodyA: ["#ffc233", 0],
    bodyB: ["#8583b8", 0],
    bodyC: ["#7cc4ec", 0],
    key: ["#2b2b3a", 0],
    shackle: ["#dfe2ea", 0],
    // What has been broken for long has faded.
    old: ["#aaa8c8", 0],
    // Two changes for the repository in the middle, which has their colour.
    bad: ["#8583b8", 0],
    good: ["#8583b8", 0],
  },
  gate: {
    belt: ["#2b2b3a", 0],
    post: ["#2440e0", 0],
    beam: ["#2440e0", 0],
    light: ["#ffc233", 0.5],
    desk: ["#f2ece0", 0],
    monitor: ["#7cc4ec", 0],
    graf: ["#f2ece0", 0],
    // What has passed and runs, and the load it carries, in the colour of the bars.
    app: ["#6df0b2", 0],
    spare: ["#6df0b2", 0],
    loadA: ["#ffc233", 0],
    loadB: ["#ffc233", 0],
    loadC: ["#ffc233", 0],
    item: ["#f2ece0", 0],
  },
  lighthouse: {
    rock: ["#2b2b3a", 0],
    quay: ["#6b6a78", 0],
    bandA: ["#f7f2e8", 0],
    bandB: ["#2440e0", 0],
    gallery: ["#2b2b3a", 0],
    glow: ["#ffd84d", 0.5],
    roof: ["#2440e0", 0],
    boat: ["#1f9a86", 0],
    house: ["#ffc233", 0],
    load: ["#fffdf8", 0],
    crate: ["#fffdf8", 0],
  },
  stairs: {
    s0: ["#ffc233", 0],
    s1: ["#f4532e", 0],
    s2: ["#1f9a86", 0],
    s3: ["#2440e0", 0],
  },
  camera: {
    body: ["#2b2b3a", 0],
    top: ["#d2d4dd", 0],
    barrel: ["#b4b7c6", 0],
    lens: ["#4f7bff", 0.7],
    shutter: ["#ffc233", 0],
  },
  arcade: {
    body: ["#6a55ea", 0],
    deck: ["#f2ece0", 0],
    screen: ["#24307e", 0],
    // Each lights up when its note is met.
    sign: ["#ffd84d", 0.5],
    // What falls on the screen looks like what it is meant for.
    button: ["#7cc4ec", 0],
    knob: ["#f4532e", 0],
  },
  car: {
    wheel: ["#2b2b3a", 0],
    well: ["#2b2b3a", 0],
    body: ["#fdfcf8", 0],
    roof: ["#fdfcf8", 0],
    glass: ["#2b2b3a", 0],
    grille: ["#2b2b3a", 0],
    lamp: ["#ffe88a", 0.6],
    tail: ["#f4532e", 0.35],
    exhaust: ["#2b2b3a", 0],
    inside: ["#2b2b3a", 0],
  },
  bridge: {
    bank: ["#8583b8", 0],
    deck: ["#f2ece0", 0],
    span: ["#ffc233", 0],
    tower: ["#f4532e", 0],
    pier: ["#a29eb8", 0],
    load: ["#6b6a78", 0],
    board: ["#1f9a86", 0],
  },
  table: {
    chairL: ["#f4532e", 0],
    chairR: ["#ffc233", 0],
    top: ["#fff3df", 0],
    stem: ["#fff3df", 0],
    mugL: ["#ffc233", 0.1],
    mugR: ["#f4532e", 0.1],
    letter: ["#fffdf8", 0.12],
  },
};
// The stair of the career climbs from the first job at the bottom to the present one. One step is about five months, and every job has at least one. Each entry: first month since January 2020, months, first half step, half steps (32 in all).
const stair = [],
  JOBS = [];
{
  const now = new Date();
  let half = 0;
  for (const [from, long, room] of [
    [0, 5, 2],
    [6, 2, 2],
    [12, 57, 22],
    [69, Math.max(1, (now.getFullYear() - 2025) * 12 + now.getMonth() - 8), 6],
  ]) {
    JOBS.push({ from, long, half, room });
    half += room;
  }
  ids
    .map((i) => [poseAt(M, 12, i)[0], i])
    // Column by column, in each the front before the back and the lower before the upper. What was earned comes out of the front.
    .sort(
      ([a], [b]) =>
        Math.round(a[0] / 1.02 + 7.5) - Math.round(b[0] / 1.02 + 7.5) ||
        Math.round(b[2]) - Math.round(a[2]) ||
        a[1] - b[1],
    )
    .forEach(([, i], n) => {
      stair[i] = n >> 1;
      M.tags.stairs[i] = `s${JOBS.findLastIndex((j) => j.half <= n >> 1)}`;
    });
}
// The colour of one part of a build.
export const paintOf = (build, part) =>
  build === "group" ? GROUPS[part] : paint[build][part][0];
// The blocks a fact is about: parts of the build by name, or "@2023-8" for the step of the stair that stands for that month. Two things in one step share it: "@2023-8/0" and "@2023-9/1".
export const partsOf = (build, names) =>
  new Set(
    ids.filter((i) =>
      names.some((n) => {
        // The floors of the cube, counted from below.
        if (build === "cube") {
          // "f1a" and "f1b" are the halves of a floor.
          const [x, y] = poseAt(M, 0, i)[0];
          return Math.floor(y) === +n[1] && (!n[2] || (n[2] === "a") === x < 0);
        }
        // The start of the conveyor belt.
        if (n === "@first")
          return (
            M.tags[build][i] === "belt" &&
            poseAt(M, 7 + FIGS.indexOf(build), i)[0][0] < -5
          );
        // The three rows of the gate's front posts, counted from below. The lowest row stands behind the belt.
        if (n.startsWith("@row")) {
          const [, y, z] = poseAt(M, 7 + FIGS.indexOf(build), i)[0];
          return (
            M.tags[build][i] === "post" && z > 0 && Math.floor(y) === +n[4]
          );
        }
        // "key#1" is the second of them from the left.
        if (n.includes("#")) {
          const [tag, nth] = n.split("#"),
            across = (j) => poseAt(M, 7 + FIGS.indexOf(build), j)[0][0];
          return (
            M.tags[build][i] === tag &&
            ids.filter((j) => M.tags[build][j] === tag && across(j) < across(i))
              .length === +nth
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
  "laptop",
  "lock",
  "gate",
  "lighthouse",
  "stairs",
  "camera",
  "arcade",
  "car",
  "bridge",
  "table",
];
