// The cloud: three soft projects on one shared base, the smaller cloud of another company, two slides and the database, as shaped pieces over their blocks.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import {
  DARK,
  GLOW,
  GREEN,
  OFF,
  ON,
  WHITE,
  add,
  box,
  cyl,
  scenery,
  thin,
  tick,
} from "./kit.mjs";
import { SKY, SLIDE, STEEP, cl, sent, sky, sm, tipped } from "./motion.mjs";
const { PI, cos, sin } = Math,
  { part, ...set } = scenery(),
  [X, Y, Z] = SKY;
export const { root, grow } = set,
  hides = /cloud|app|pane|vendor|store/;
// Around its own middle, where most of these are easier to draw.
const heap = (to, x, y, z) => {
  const g = new T.Group();
  g.position.set(x, y, z);
  part(to, x, y, z).add(g);
  return g;
};
// ---- A puff: a big soft cube of two shells that snap together, with a fine joint around it.
const JOINT = 0.018,
  SOFT = 0.09,
  SINK = 0.045,
  // The colour of the other company, for all that is large.
  THEIRS = "#45a998";
// Where to cut it across, seen from its middle, and the rows of points on the way: close together at the joint, where the edge curves inwards.
const rows = (half, cut) => {
  const ends = [-half, ...(cut === undefined ? [] : [cut]), half];
  return ends.slice(1).map((end, k) => {
    const first = !k,
      last = k === ends.length - 2,
      from = ends[k] + (first ? 0 : JOINT),
      to = end - (last ? 0 : JOINT),
      n = Math.max(4, Math.ceil((to - from) / 0.17)),
      at = Array.from(
        { length: n + 1 },
        (_, i) => from + ((to - from) * i) / n,
      );
    if (!first) at.splice(1, 0, from + 0.02, from + 0.05);
    if (!last) at.splice(-1, 0, to - 0.05, to - 0.02);
    return at.map((v) => {
      const gap = Math.min(first ? 9 : v - from, last ? 9 : to - v);
      return [v, SINK * (1 - Math.min(1, gap / SOFT)) ** 2];
    });
  });
};
function puff([w, h, d], r, c, at, to, cut = 0) {
  const half = [w / 2, h / 2, d / 2],
    pos = [],
    idx = [];
  for (let n = 0; n < 3; n++)
    for (const side of [-1, 1]) {
      const [a, b] = [(n + 1) % 3, (n + 2) % 3];
      for (const U of rows(half[a], a === 1 ? cut : undefined))
        for (const V of rows(half[b], b === 1 ? cut : undefined)) {
          const base = pos.length / 3,
            k = V.length;
          for (const [u, su] of U)
            for (const [v, sv] of V) {
              const p = [0, 0, 0];
              p[n] = side * half[n];
              p[a] = u;
              p[b] = v;
              const core = p.map((x, i) => cl(x, r - half[i], half[i] - r)),
                way = p.map((x, i) => x - core[i]),
                out = (r - su - sv) / Math.hypot(...way);
              pos.push(...core.map((x, i) => x + way[i] * out));
            }
          for (let i = 0; i < U.length - 1; i++)
            for (let j = 0; j < k - 1; j++) {
              const q = base + i * k + j,
                [x, y] = side > 0 ? [q + k, q + 1] : [q + 1, q + k];
              idx.push(q, x, y, y, x, q + k + 1);
            }
        }
    }
  // Neighbours share their points, so that the light goes over the edges of the sides smoothly.
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const shell = add(mergeVertices(g, 1e-3), c, to);
  shell.geometry.computeVertexNormals();
  shell.position.set(...at);
  // What shows in the joint.
  const inner = 2 * SINK;
  add(
    new RoundedBoxGeometry(w - inner, h - inner, d - inner, 5, r - SINK),
    c === THEIRS ? "#1d6558" : "#7f83a0",
    to,
  ).position.set(...at);
}
// A window is a plain pane with round corners that glows.
const pane = (w, h, m, [px, py, pz], to) => {
  const s = new T.Shape(),
    [x, y, r] = [w / 2 - 0.03, h / 2 - 0.03, 0.2];
  s.absarc(x - r, y - r, r, 0, PI / 2);
  s.absarc(r - x, y - r, r, PI / 2, PI);
  s.absarc(r - x, r - y, r, PI, 1.5 * PI);
  s.absarc(x - r, r - y, r, 1.5 * PI, 2 * PI);
  const one = new T.Mesh(
    new T.ExtrudeGeometry(s, {
      depth: 0.1,
      bevelSize: 0.03,
      bevelThickness: 0.03,
      bevelSegments: 2,
    }),
    m,
  );
  one.position.set(px, py, pz);
  one.receiveShadow = true;
  to.add(one);
  return one;
};
// How strongly a window glows, as the lamp room of the lighthouse does.
const LIT = 0.32,
  lamp = () =>
    new T.MeshStandardMaterial({
      color: ON,
      roughness: 0.75,
      emissive: GLOW,
      emissiveIntensity: LIT,
    });
// ---- The cloud. Every project is a heap of puffs with one large window, and all of them stand on the base.
const cloud = new T.Group(),
  whole = new T.Group();
cloud.position.set(X, Y, Z);
root.add(cloud);
cloud.add(whole);
const LOW = 0.06,
  bottom = new T.Group(),
  lit = [],
  panes = [],
  springs = [],
  // Of every project, from the middle of the base: where it is, its width, how high it goes, how round, its window, and the smaller puffs around it as [x, y, z, size].
  projects = [
    [
      -2.62,
      2.4,
      2.55,
      0.72,
      [0.94, 0.86, -0.12],
      [
        [-0.98, 0.82, -0.1, 1.55],
        [0.72, 0.7, 0.62, 1.25],
        [-0.55, 1.55, -0.75, 1.5],
      ],
    ],
    [
      0,
      3.3,
      3.58,
      1.12,
      [1.2, 1.15, 0.25],
      [
        [-1.32, 1.52, -0.25, 1.7],
        // Far enough back for the robot that lands beside it.
        [1.35, 2, -0.95, 1.55],
        [1.25, 0.65, 0.7, 1.2],
      ],
    ],
    [
      2.72,
      2.5,
      1.53,
      0.56,
      [0.86, 0.74, 0],
      [
        [1.02, 0.7, -0.1, 1.3],
        [-0.85, 0.6, 0.6, 1.1],
      ],
    ],
  ].map(([x, w, top, r, [a, b, up], more], k) => {
    const lobe = new T.Group(),
      high = top - LOW,
      mid = LOW + high / 2,
      d = k === 1 ? 2.7 : 2.4,
      to = heap(lobe, x, mid, 0);
    whole.add(lobe);
    puff([w, high, d], r, WHITE, [0, 0, 0], to, up);
    for (const [dx, y, z, size] of more)
      puff([size, size * 0.94, size], size * 0.4, WHITE, [dx, y - mid, z], to);
    const glow = lamp();
    panes.push(pane(a, b, glow, [0, up, d / 2 - 0.05], to));
    lit.push(glow);
    return lobe;
  });
whole.add(bottom);
puff([8.3, 1, 2.9], 0.5, "#c6d1ee", [0, 0, 0], heap(bottom, 0, -0.16, 0));
// One spring for each project. Nobody sees them before the base is a piece of its own.
class Coil extends T.Curve {
  getPoint(t, to = new T.Vector3()) {
    const a = t * 2.5 * 2 * PI;
    return to.set(0.44 * cos(a), t - 0.5, 0.44 * sin(a));
  }
}
{
  const g = new T.TubeGeometry(new Coil(), 80, 0.08, 8);
  for (const x of [-2.62, 0, 2.72]) {
    const m = add(g, "#8f93a8", whole);
    m.position.set(x, 0, 0.5);
    springs.push(m);
  }
}
// The tick on the base, on a plate of its own, when it has passed its own review.
const passed = tick(bottom, [0, -0.15, 1.55]);
box(1, 0.84, 0.08, WHITE, [0.02, 0.05, -0.09], passed);
// ---- The socket on the third project is open at the front, so that everybody sees how the pins of the plug fill it.
const holes = new T.Group(),
  other = new T.Group();
cloud.add(holes);
root.add(other);
for (const y of [-0.24, 0.24]) {
  box(0.4, 0.28, 0.03, DARK, [3.1 + 0.3, 2.04 + y, 0.485], holes);
  box(0.03, 0.28, 0.3, DARK, [3.1 + 0.485, 2.04 + y, 0.35], holes);
}
// ---- The other company has a cloud of the same make in its own colour. It is where it will have plugged in, and "off" moves it. Its window is dark until then.
const theirs = lamp();
{
  const at = (x, y, z = 0) => heap(other, X + x, Y + y, Z + z),
    plug = at(4.71, 2.04);
  for (const y of [-0.24, 0.24])
    cyl(0.11, 0.11, 0.38, WHITE, [-0.66, y, 0.41], plug, 0, 16).rotation.z =
      PI / 2;
  puff([2.6, 0.62, 2.2], 0.31, "#a3cfc6", [0, 0, 0], at(6.44, 1.87));
  const top = at(6.05, 2.95);
  puff([1.6, 1.7, 1.5], 0.56, THEIRS, [0, 0, 0], top);
  pane(0.76, 0.7, theirs, [0, 0.14, 0.7], top);
  puff([0.9, 0.86, 0.9], 0.36, THEIRS, [0, 0, 0], at(5.45, 2.53, 0.5));
  puff([1.15, 1, 1.4], 0.42, THEIRS, [0, 0, 0], at(7.08, 2.63, 0.1));
}
// ---- The database: three round slices on top of each other, and in the upper one a free place, as large as one block.
{
  const R = 1.02,
    back = 0.52,
    // As wide as a block and a little air.
    room = 0.53,
    e = 0.05,
    drum = heap(root, X, 0, SLIDE.z - back),
    solid = (s, y, h, c, curveSegments) =>
      add(
        new T.ExtrudeGeometry(s, {
          depth: h - 2 * e,
          bevelSize: e,
          bevelThickness: e,
          bevelSegments: 2,
          curveSegments,
        })
          .rotateX(PI / 2)
          .translate(0, y + h - e, 0),
        c,
        drum,
      ),
    slice = (y, h, c, free) => {
      const s = new T.Shape(),
        r = R - e;
      if (free) {
        // The edges of the free place: half its width, and how far in it goes.
        const w = room + e,
          deep = back - room - e,
          a = Math.asin(w / r);
        s.absarc(0, 0, r, PI / 2 + a, PI / 2 - a + 2 * PI, false);
        s.lineTo(w, deep);
        s.lineTo(-w, deep);
      } else s.absarc(0, 0, r, 0, 2 * PI, false);
      solid(s, y, h, c, 40);
    },
    // Around it lie panels with joints between them, as on the tower. They leave out the free place.
    RIM = R - 0.14,
    panels = (y, h, c, n, open) => {
      const wide = (2 * PI - 2 * open) / n;
      for (let i = 0; i < n; i++) {
        const s = new T.Shape(),
          from = PI / 2 + open + wide * i,
          a = from + (open && !i ? 0 : 0.02) + e / R,
          b = from + wide - (open && i === n - 1 ? 0 : 0.02) - e / R;
        s.absarc(0, 0, R + 0.05 - e, a, b, false);
        s.absarc(0, 0, RIM, b, a, true);
        solid(s, y, h, c, 10);
      }
    };
  // All of it is a little darker in the joints.
  for (const [y, h, c] of [
    [0, 0.73, "#5aaedb"],
    [0.77, 0.7, "#7cc4ec"],
  ]) {
    slice(y, h, "#3f86b0");
    panels(y, h, c, 5, 0);
  }
  slice(1.51, 0.99, "#c4e6f7", true);
  panels(1.51, 0.93, "#a5d8f3", 4, Math.asin(room / R));
  // Dark inside, so that everybody sees that something is missing there.
  box(1.05, 0.96, 0.03, "#1d3f7a", [0, 1.99, back - room + 0.017], drum);
  box(1.05, 0.03, 0.9, "#1d3f7a", [0, 1.485, back - 0.07], drum);
}
// ---- The slides, one from either side, each on a pillar of blocks: the first belongs to the cloud, the other to the company beside it.
for (const [side, c, edge] of [
  [-1, WHITE, "#6a55ea"],
  [1, THEIRS, GREEN],
]) {
  const { from, high, to, low, z } = SLIDE,
    deck = heap(root, X + side * (from + 0.99), high, z - 0.46),
    slope = heap(root, X + (side * (from + to)) / 2, (high + low) / 2, z),
    long = Math.hypot(from - to, high - low),
    m = new T.Group();
  box(1.98, 0.16, 2.2, c, [0, -0.08, 0], deck);
  m.rotation.z = side * STEEP;
  slope.add(m);
  box(long + 0.06, 0.12, 1.2, c, [0, -0.06, 0], m);
  box(long + 0.06, 0.24, 0.1, edge, [0, -0.02, -0.62], m);
}
// ---- The shadow right below the cloud, so that everybody sees that it floats. It gets softer to its edge in steps.
const under = [1, 0.86, 0.7].map((size, i) => {
  const m = new T.Mesh(new T.CircleGeometry(1, 48), thin(DARK, 0.07));
  m.rotation.x = -PI / 2;
  m.scale.set(4.9 * size, 2.3 * size, 1);
  m.position.set(X, 0.012 + 0.004 * i, Z);
  return m;
});
root.add(...under);
// ---- The whole picture at one moment of the story.
const DAY = new T.Color(ON),
  NIGHT = new T.Color(OFF);
export function show(t) {
  const h = sky(t);
  cloud.rotation.z = h.tip;
  bottom.position.y = -h.apart;
  projects[0].position.y = -h.dip;
  lit.forEach((m, k) => {
    m.color.lerpColors(DAY, NIGHT, h.dark[k]);
    // The third one flashes up when the other company is plugged in.
    const more = k === 2 ? sin(PI * h.linked) : 0;
    m.emissiveIntensity = LIT * (1 - h.dark[k]) + 0.5 * more;
    panes[k].scale.setScalar(1 + 0.3 * more);
  });
  theirs.color.lerpColors(NIGHT, DAY, h.linked);
  theirs.emissiveIntensity = LIT * h.linked + 0.5 * sin(PI * h.linked);
  springs.forEach((m, k) => {
    // From the top of the base to the bottom of the project.
    const lo = 0.3 - h.apart,
      up = LOW + 0.06 - (k ? 0 : h.dip);
    m.visible = h.apart > 0.3;
    m.scale.y = Math.max(0.05, up - lo);
    m.position.y = (lo + up) / 2;
  });
  passed.visible = h.tick > 0;
  passed.scale.setScalar(Math.max(0.01, h.tick + 0.35 * sin(PI * h.tick)));
  holes.position.x = h.socket;
  other.position.set(h.off[0], h.off[1], 0);
}
// ---- What each robot does. The first one pushes: two changes from the middle project, then the socket on the third. The next two stand at the slides. When all has gone dark they jump, hang on the base and bring it down with their weight. The last one belongs to the other company.
const HALF = PI / 2,
  mix = (a, b, k) => a + (b - a) * k,
  GAP = 0.95,
  // How high the raised hands are.
  ARMS = 0.88;
export function parts(t) {
  const h = sky(t),
    { cross: g } = h,
    [front, rear] = [-0.08, -1.1],
    pushed = (k) => -0.55 - 0.98 * h.push[k] + GAP,
    walk = sm(g / 0.48),
    hop = cl((g - 0.42) / 0.55),
    beside = 3.1 - GAP + h.socket,
    // To the second change it steps back first and then to the side.
    x = mix(mix(pushed(0), pushed(1), h.back), 1.25, walk),
    z = mix(mix(front, rear, h.behind), Z, walk),
    first = [
      X + mix(x, beside, sm(hop)),
      Y + 3.58 - 2.05 * hop ** 2 + 0.55 * sin(PI * hop),
      z,
    ],
    busy = (v) => (v > 0 && v < 1 ? 0.5 : 0),
    c = h.c,
    aside = h.reach,
    slides = [1, -1].map((side) => {
      const x = side * (sent(Math.min(c, 0.2)) + GAP),
        // Where the hands are, on the lower edge of the base.
        [hx, hy] = tipped(h.tip, [
          X + 3.65 * side,
          Y - 0.66 - h.apart + 0.02,
          0,
        ]);
      return {
        at: [
          mix(X + x, hx, aside),
          mix(SLIDE.high, hy - ARMS, h.hang) + 1.2 * h.hang * (1 - h.hang),
          mix(SLIDE.z, Z + 1.75, aside),
        ],
        yaw: aside > 0.5 ? PI : -side * HALF,
        reach:
          h.hang > 0.3
            ? 1
            : 0.5 * sm(cl((c - 0.01) / 0.05)) * (1 - sm(cl((c - 0.22) / 0.06))),
      };
    });
  const all = [
    {
      at: tipped(h.tip, first),
      yaw: g > 0.02 ? HALF : -HALF,
      foot: [x, z],
      // It passes close to the next cloud, and ends up with its back to it.
      snug: g > 0,
      wave: c > 0.84,
      reach:
        hop > 0 && hop < 1
          ? 1
          : busy(h.push[0]) || busy(h.push[1]) || busy(h.socket / 0.6),
    },
    ...slides.map((m) => ({ ...m, foot: [m.at[0], m.at[2]] })),
    {
      at: [X + 7.16 + h.off[0], Y + 3.13 + h.off[1], Z + 0.3],
      yaw: -0.7,
      wave: c > 0.84,
      foot: [0, 0],
    },
  ];
  // Nobody walks around first: they jump right from where they stand.
  return all.map((m) => ({ ...m, soon: true }));
}
// The floor under all that, for whoever walks about.
export const ground = [];
for (let x = -4.5; x <= 4.6; x += 0.7)
  for (let z = 0.2; z <= 4.4; z += 0.7)
    if (Math.abs(x) < 2.2 || z < 3.2)
      ground.push([
        [X + x, 0.5, z],
        [0, 0, 0, 1],
      ]);
// What has to be in the picture from the first moment to the last.
export const seen = [
  [-5.7, 0.4, 1],
  [0.4, 10.8, Z],
  [8.1, 11.2, Z],
  [8.1, 7, Z],
  [4.2, 2.6, SLIDE.z],
  [-4.2, 2.6, SLIDE.z],
  [2.3, 0.2, 4.2],
].map(([x, y, z]) => [
  [X + x, y, z],
  [0, 0, 0, 1],
]);
