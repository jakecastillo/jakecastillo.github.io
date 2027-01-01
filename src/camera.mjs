// The camera: the lens, the dials and the button over its blocks, the flash, and the picture that comes out at the top.
import * as T from "three";
import { camera, cl, sm } from "./motion.mjs";
import {
  DARK,
  OFF,
  WHITE,
  add,
  box,
  bricks,
  cyl,
  scenery,
  thin,
} from "./kit.mjs";
const { PI, cos, sin } = Math,
  SILVER = "#d2d4dd",
  STEEL = "#b4b7c6",
  GLASS = "#16245f",
  YELLOW = "#ffc233",
  // The front of the body and its top.
  FACE = 1,
  TOP = 4.05,
  { part, ...set } = scenery();
export const { root, grow } = set,
  hides = /barrel|lens|shutter/,
  early = true;
// ---- The lens: rings one in front of the other, and dark glass with something light in it.
const LENS = [0, 1.98];
{
  const to = part(root, ...LENS, FACE),
    tube = new T.Group();
  tube.position.set(...LENS, FACE);
  tube.rotation.x = PI / 2;
  to.add(tube);
  const at = (y) => [0, y, 0];
  bricks(0.9, 1.68, 0.24, 8, SILVER, at(0), tube);
  bricks(0.9, 1.5, 0.46, 12, STEEL, at(0.24), tube);
  bricks(0.9, 1.4, 0.4, 24, DARK, at(0.7), tube, "#191922");
  bricks(0.98, 1.3, 0.16, 8, SILVER, at(1.1), tube);
  cyl(1.02, 1.02, 0.1, GLASS, at(1.12), tube, 0, 40);
  cyl(0.62, 0.56, 0.06, "#2a49b8", at(1.19), tube, 0, 36);
  cyl(0.3, 0.27, 0.05, GLASS, at(1.23), tube, 0, 28);
  // Where the light catches it.
  cyl(0.15, 0.15, 0.04, "#7cc4ec", [-0.5, 1.2, -0.46], tube, 0, 20);
}
// ---- The front of the silver plate: the window of the finder in the corner, and the flash beside it.
{
  const to = part(root, 2.86, 3.55, FACE);
  box(1.16, 0.76, 0.14, DARK, [2.86, 3.55, FACE + 0.02], to);
  box(0.86, 0.5, 0.08, GLASS, [2.86, 3.55, FACE + 0.08], to);
  box(0.46, 0.24, 0.05, "#2a49b8", [2.86, 3.55, FACE + 0.12], to);
}
const FLASH = [1.72, 3.6, FACE + 0.1];
{
  const to = part(root, ...FLASH);
  box(0.88, 0.52, 0.12, DARK, [FLASH[0], FLASH[1], FACE + 0.02], to);
  add(new T.BoxGeometry(0.72, 0.36, 0.06), OFF, to).position.set(...FLASH);
}
// ---- On top: two dials, and the button on its stem.
for (const [x, z, r] of [
  [-3.02, -0.42, 0.46],
  [-0.98, -0.42, 0.5],
]) {
  const to = part(root, x, TOP, z);
  cyl(r - 0.06, r - 0.06, 0.08, DARK, [x, TOP + 0.04, z], to);
  bricks(0.1, r, 0.34, 16, STEEL, [x, TOP + 0.08, z], to);
  cyl(r - 0.05, r - 0.07, 0.06, SILVER, [x, TOP + 0.44, z], to);
  box(0.06, 0.03, 0.24, DARK, [x, TOP + 0.48, z + 0.22], to);
}
const KEY = [-2.04, 0.45],
  UP = 0.36,
  DEEP = 0.24,
  key = new T.Group();
{
  const to = part(root, KEY[0], TOP, KEY[1]);
  bricks(0.2, 0.5, 0.1, 8, SILVER, [KEY[0], TOP, KEY[1]], to);
  to.add(key);
  key.position.set(KEY[0], TOP, KEY[1]);
  cyl(0.15, 0.15, UP, DARK, [0, UP / 2 - 0.1, 0], key);
  cyl(0.38, 0.42, 0.07, YELLOW, [0, UP - 0.12, 0], key, 0, 32);
  cyl(0.42, 0.37, 0.07, YELLOW, [0, UP - 0.05, 0], key, 0, 32);
}
// Where a strap would go.
for (const s of [-1, 1]) {
  const to = part(root, 3.6 * s, 3.4, 0.5),
    ring = add(new T.TorusGeometry(0.2, 0.055, 8, 20), STEEL, to);
  box(0.12, 0.24, 0.3, SILVER, [3.58 * s, 3.5, 0.5], to);
  ring.position.set(3.68 * s, 3.3, 0.5);
}
// ---- The picture. It waits inside, and comes up out of a slot. What is on it is taken by main.mjs, through this lens.
const SLOT = [1.1, 0.02],
  WIDE = 2.7,
  TALL = 2.16,
  sheet = new T.Group();
{
  const to = part(root, SLOT[0], TOP, SLOT[1]);
  box(WIDE + 0.34, 0.09, 0.44, SILVER, [SLOT[0], TOP + 0.03, SLOT[1]], to);
  box(WIDE + 0.16, 0.04, 0.2, DARK, [SLOT[0], TOP + 0.08, SLOT[1]], to);
}
root.add(sheet);
box(WIDE, TALL, 0.09, WHITE, [0, -TALL / 2, 0], sheet);
const photo = new T.Mesh(
  new T.PlaneGeometry(WIDE - 0.3, (WIDE - 0.3) / 1.5),
  new T.MeshBasicMaterial({ color: DARK }),
);
photo.position.set(0, -0.15 - (WIDE - 0.3) / 3, 0.05);
sheet.add(photo);
export const LOOKS = {
  // From well inside, so that nobody at the edge is drawn out of shape. Nothing nearer than the glass is in the picture.
  from: [LENS[0], 1.75, -0.6],
  near: 3.1,
  // Who is in it, and where the light comes from.
  who: [1, 2, 3],
  lit: [1.7, 3.4, 2.6],
};
export const develop = (map) => {
  photo.material.map = map;
  photo.material.color.set("#ffffff");
  photo.material.needsUpdate = true;
};
// ---- The light of the flash: a short burst around its window, and a pool on the floor where they stand. "flare" is how bright it is.
export const flare = { v: 0 };
const MIDDLE = [0, 0.9, 5.2],
  rays = new T.Group(),
  shine = thin("#fff6e0", 1, { vertexColors: true });
root.add(rays);
// From an inner line to an outer one the light gets weaker until there is none.
const fade = (n, inner, outer, much) => {
  const at = [],
    col = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [inner(i / n), inner((i + 1) / n)],
      [c, d] = [outer(i / n), outer((i + 1) / n)];
    at.push(...a, ...c, ...b, ...b, ...c, ...d);
    for (const v of [much, 0, much, much, 0, 0]) col.push(1, 1, 1, v);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 4));
  const m = new T.Mesh(g, shine);
  m.renderOrder = 2;
  rays.add(m);
  return m;
};
{
  // The window is a rectangle, and so is the light where it starts.
  const edge = (k) => {
      const c = cos(k * 2 * PI),
        s = sin(k * 2 * PI),
        far = Math.min(0.36 / Math.abs(c), 0.18 / Math.abs(s));
      return [c * far, s * far, 0];
    },
    star = (k) => {
      const long = Math.round(k * 48) % 4 ? 0.66 : 1.5;
      return [cos(k * 2 * PI) * long, sin(k * 2 * PI) * long * 0.8, 0];
    },
    at = [FLASH[0], FLASH[1], FACE + 0.22];
  fade(48, edge, star, 1).position.set(...at);
  // The window itself is so bright that it has no colour left.
  const pale = new T.Mesh(new T.PlaneGeometry(0.72, 0.36), thin("#ffffff", 1));
  pale.position.set(...at);
  rays.add(pale);
  const round = (r) => (k) => [r * sin(k * 2 * PI), 0, r * cos(k * 2 * PI)];
  fade(40, round(0), round(2.3), 0.75).position.set(0, 0.03, MIDDLE[2]);
}
// The photograph itself is taken without them.
export const dark = (on) => (rays.visible = !on && flare.v > 0.01);
// How often the button has been pressed: more than before means a flash.
export const beats = (t) => {
  const { fired, asked } = camera(t);
  return fired + asked;
};
export function show(t, { k }) {
  const s = camera(t);
  key.position.y = TOP - DEEP * s.down;
  sheet.visible = s.print > 0.005 && k > 0.9;
  sheet.position.set(SLOT[0], TOP + (TALL - 0.12) * s.print, SLOT[1]);
  dark(false);
  for (const { material } of rays.children) material.opacity = cl(flare.v);
}
// ---- What each robot does: one of them has the button, the others pose.
export function parts(t) {
  const s = camera(t),
    { big = 1 } = t,
    // To the lens, and to the visitor when the picture has come out.
    yaw = PI + (PI - 0.36) * s.round,
    turns = s.round > 0,
    // The two below hold the third one up. Only as far apart as they are wide.
    side = (0.47 + 0.75 * (1 - s.close)) * big,
    z = MIDDLE[2],
    head = 0.69 * big,
    low = (dir) => ({
      at: [dir * side, 0, z],
      yaw: s.close > 0.02 && s.close < 0.98 ? (-dir * PI) / 2 : yaw,
      turns,
      // Its feet go along when it turns.
      foot: [dir * side, 0.6 * s.round],
      reach: sm(cl((s.climb - 0.6) / 0.4)),
      bare: s.climb > 0.3,
      soon: 1.2,
    }),
    x = KEY[0],
    from = -0.62;
  return [
    {
      at: [
        x,
        TOP + (UP - DEEP * s.down) * sm(cl(s.on * 3 - 2)) + s.jump,
        from + (KEY[1] - from) * s.on,
      ],
      yaw: 0,
      foot: [x, 0],
      by: [-3.4, 2.4],
      soon: 3.5,
      reach: cl(s.jump * 2),
      wave: s.print > 0.95 && !s.jump,
    },
    low(1),
    low(-1),
    {
      at: [0, head * s.climb + 0.7 * s.high, z + 1.25 * (1 - s.climb)],
      yaw,
      turns,
      foot: [0, 0],
      soon: 3.5,
      reach: s.pose ? 1 : cl(s.high * 1.5),
    },
  ];
}
// The floor it covers, for whoever walks about.
export const ground = [];
for (let x = -3.4; x < 3.5; x += 0.68)
  for (let z = -0.8; z < 2.4; z += 0.75)
    if (z < 1 || Math.abs(x) < 1.8)
      ground.push([
        [x, 0.5, z],
        [0, 0, 0, 1],
      ]);
// What has to be in the picture from the first moment to the last.
export const seen = [
  ...[-3.6, 3.6].flatMap((x) => [
    [x, 0.2, 1],
    [x, TOP, 1],
  ]),
  ...[-1, 1].map((s) => [SLOT[0] + (s * WIDE) / 2, TOP + TALL - 0.5, 0]),
  [KEY[0], TOP + 1.3, KEY[1]],
  [-1, 0.1, MIDDLE[2]],
  [1, 0.1, MIDDLE[2]],
].map((p) => [p, [0, 0, 0, 1]]);
