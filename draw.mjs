// Draws a build as a flat picture for the page without the scene: the same blocks, places and colours, seen from far away.
import { idOf } from "./src/iconid.mjs";
import { FIGS, GROUPS, M, name, order, paintOf } from "./src/builds.mjs";
import { poseAt, rot, story, taleAt, wayTo } from "./src/motion.mjs";

const AXES = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [0, 0, -1],
  [0, -1, 0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  plus = (a, b, k = 1) => a.map((v, n) => v + b[n] * k),
  // Three tones for each colour: the top is lightest, one side darkest.
  dark = (hex, k) =>
    `#${[1, 3, 5]
      .map((n) =>
        Math.round(parseInt(hex.slice(n, n + 2), 16) * (1 - k))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")}`;

// "cube" with a stage shows the toolkit cube while that many pieces are still missing. "after" shows a build as it is at the end of that entry of its story.
export function picture(
  build,
  { yaw = 0.62, tip = 0.36, stage = 0, after } = {},
) {
  const cube = build === "cube",
    T = cube ? 0 : 7 + FIGS.indexOf(build),
    eye = [
      Math.sin(yaw) * Math.cos(tip),
      Math.sin(tip),
      Math.cos(yaw) * Math.cos(tip),
    ],
    right = [Math.cos(yaw), 0, -Math.sin(yaw)],
    up = cross(eye, right),
    flat = (p) => [dot(p, right), -dot(p, up)],
    blocks = [...Array(64).keys()]
      .filter((i) => !cube || !order.slice(0, stage).includes(M.grid[i]))
      .map((i) => {
        const at = poseAt(M, T, i),
          [p, q] =
            (after >= 0 &&
              story(
                build,
                M.tags[build][i],
                at,
                taleAt(build, wayTo(build, after, 1)),
              )) ||
            at;
        return {
          i,
          p,
          q,
          c: cube ? GROUPS[M.grid[i]] : paintOf(build, M.tags[build][i]),
        };
      })
      .sort((a, b) => dot(a.p, eye) - dot(b.p, eye)),
    box = [1e9, 1e9, -1e9, -1e9],
    n = (v) => +v.toFixed(2),
    out = [];
  for (const { i, p, q, c } of blocks)
    for (const axis of AXES) {
      const normal = rot(q, axis);
      if (dot(normal, eye) < 0.02) continue;
      // Between two blocks nobody sees anything.
      const next = plus(p, normal);
      if (blocks.some((b) => Math.hypot(...plus(b.p, next, -1)) < 0.2))
        continue;
      const u = axis[1] ? [0, 0, -axis[1]] : [0, 1, 0],
        U = rot(q, u),
        R = cross(U, normal),
        mid = plus(p, normal, 0.5),
        corner = (a, b) => flat(plus(plus(mid, R, a), U, b)),
        points = [
          corner(-0.5, -0.5),
          corner(0.5, -0.5),
          corner(0.5, 0.5),
          corner(-0.5, 0.5),
        ];
      for (const [x, y] of points) {
        box[0] = Math.min(box[0], x);
        box[1] = Math.min(box[1], y);
        box[2] = Math.max(box[2], x);
        box[3] = Math.max(box[3], y);
      }
      const tone = normal[1] > 0.7 ? 0 : dot(normal, right) > 0 ? 0.24 : 0.1;
      out.push(
        `<path fill="${dark(c, tone)}" d="M${points.map((q) => q.map(n).join(" ")).join("L")}z"/>`,
      );
      if (cube) {
        const [x, y] = corner(-0.31, 0.31),
          [a, b] = corner(0.31, 0.31),
          [d, e] = corner(-0.31, -0.31);
        out.push(
          `<use href="#${idOf(name[i])}" width="1" height="1" transform="matrix(${[a - x, b - y, d - x, e - y, x, y].map(n).join(" ")})"/>`,
        );
      }
    }
  const pad = 0.06,
    [x, y, X, Y] = box;
  return `<svg viewBox="${[x - pad, y - pad, X - x + 2 * pad, Y - y + 2 * pad].map(n).join(" ")}">${out.join("")}</svg>`;
}
