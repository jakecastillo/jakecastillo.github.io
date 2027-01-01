// The bridge: the river, the shaped pieces over their blocks, the cables, the winch, the weight and the board.
import * as T from "three";
import { bridge, cl, glide, sm } from "./motion.mjs";
import {
  BLUE,
  DARK,
  GREEN,
  RED,
  WHITE,
  add,
  box,
  cyl,
  scenery,
  thin,
  tick,
} from "./kit.mjs";
const { PI, cos, sin } = Math,
  CREAM = "#f2ece0",
  METAL = "#6b6a78",
  // In the light this is as bright as the sea at the lighthouse, which is painted on the floor.
  WATER = "#4a9bb5",
  STONE = ["#8583b8", "#7a78b0"],
  // Where feet stand, and the underside of the slabs there.
  TOP = 3.05,
  UNDER = 2.6,
  { part, ...set } = scenery();
export const { root, grow } = set,
  hides = /bank|deck|span|pier|load|board/,
  // The river cuts the floor in two.
  cut = true;
// ---- The river, from one edge of the floor to the other, with a little foam at its banks.
const flat = (s) => new T.ShapeGeometry(s).rotateX(-PI / 2),
  river = part(root, 0, 0, 0),
  foam = (g, x, y, z, to) => {
    const m = new T.Mesh(g, FOAM);
    m.position.set(x, y, z);
    to.add(m);
    return m;
  },
  FOAM = thin("#ffffff", 0.5);
{
  const R = 10.38,
    bank = (z) => 2.98 + 0.5 * sm((Math.abs(z) - 1.8) / 4) + 0.12 * sin(z),
    ribbon = (k) => {
      const s = new T.Shape(),
        n = 48,
        at = (side, i) => {
          const z = -9.75 + (19.5 * i) / n,
            x = Math.min(k * bank(z), Math.sqrt(R * R - z * z));
          return [side * x, -z];
        };
      for (let i = 0; i <= n; i++) s[i ? "lineTo" : "moveTo"](...at(-1, i));
      for (let i = n; i >= 0; i--) s.lineTo(...at(1, i));
      return flat(s);
    },
    water = add(ribbon(1), WATER, river);
  foam(ribbon(1.045), 0, 0.012, 0, river);
  water.position.y = 0.024;
  water.castShadow = false;
  // A few waves, drawn as short strokes.
  for (const [x, z, w] of [
    [-1.6, 2.6, 1.1],
    [1.3, 3.7, 1.3],
    [-0.5, 5.3, 1],
    [1.9, 6.6, 0.9],
    [-1.4, -4.3, 1.3],
    [0.9, -6, 1.1],
  ]) {
    const s = new T.Shape();
    s.absarc(-w / 2, 0, 0.06, PI / 2, (3 * PI) / 2, false);
    s.absarc(w / 2, 0, 0.06, -PI / 2, PI / 2, false);
    foam(flat(s), x, 0.034, z, river);
  }
}
// ---- The banks: three courses of large stones, and the slabs of the road on them.
const LEFT = [-7.1, -3.12],
  RIGHT = [3.12, 7.45],
  DEEP = 3.2;
for (const [from, to] of [LEFT, RIGHT]) {
  const stones = part(root, (from + to) / 2, 0, 0),
    h = UNDER / 3,
    long = (to - from) / 3;
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 4; i++) {
      const a = Math.max(from, from + (i - (k % 2) / 2) * long),
        b = Math.min(to, from + (i + 1 - (k % 2) / 2) * long);
      if (b - a > 0.2)
        box(
          b - a - 0.04,
          h - 0.04,
          DEEP,
          STONE[(i + k) % 2],
          [(a + b) / 2, h * (k + 0.5), 0],
          stones,
        );
    }
  // What shows in the joints.
  box(
    to - from - 0.2,
    UNDER - 0.1,
    DEEP - 0.2,
    "#5f5d92",
    [(from + to) / 2, UNDER / 2, 0],
    stones,
  );
  const n = Math.round((to - from) / 1.02),
    w = (to - from) / n;
  for (let i = 0; i < n; i++) {
    const x = from + w * (i + 0.5);
    box(
      w - 0.04,
      TOP - UNDER,
      DEEP + 0.12,
      CREAM,
      [x, (TOP + UNDER) / 2, 0],
      part(root, x, UNDER, 0),
    );
  }
}
// ---- The towers are the blocks themselves. They get a foot in the water, a slab for the road between their legs, and a saddle for each cable.
const TOWER = 2.55,
  LEGS = 1.53,
  HIGH = 6.42,
  // How high the cables run over them, inside the saddles.
  PEAK = HIGH - 0.04;
for (const x of [-TOWER, TOWER]) {
  const to = part(root, x, TOP, 0);
  box(1.02, TOP - UNDER, 1.96, CREAM, [x, (TOP + UNDER) / 2, 0], to);
  for (const z of [-LEGS, LEGS]) {
    const cap = part(root, x, HIGH - 0.31, z);
    box(1.14, 0.2, 1.14, DARK, [x, HIGH - 0.21, z], cap);
    box(0.62, 0.3, 0.44, DARK, [x, HIGH - 0.02, z], cap);
    box(1.2, 0.34, 1.2, METAL, [x, 0.17, z], part(root, x, 0, z));
  }
}
// ---- The four planks, each a thick board with a ring at both ends for the rope that holds it.
const EDGE = 1.2,
  planks = [-1.53, -0.51, 0.51, 1.53].map((x, i) => {
    const g = new T.Group(),
      to = part(g, x, (TOP + UNDER) / 2, 0);
    root.add(g);
    box(
      0.97,
      0.42,
      2.24,
      i % 2 ? "#ffd05a" : "#ffc233",
      [x, TOP - 0.21, 0],
      to,
    );
    for (const z of [-EDGE, EDGE])
      box(0.24, 0.26, 0.2, DARK, [x, TOP - 0.21, z], to);
    return g;
  });
// ---- The pier: three courses of stone, a little wider at the foot. It turns about the middle of its foot, and foam shows where it comes out of the water.
const pier = new T.Group(),
  COURSE = (UNDER - 0.02) / 3,
  stout = (y) => 1.32 - 0.14 * cl(y / COURSE - 0.5, 0, 2);
root.add(pier);
{
  const to = part(pier, 0, 0, 0);
  for (let k = 0; k < 3; k++) {
    const w = 1.32 - 0.14 * k;
    box(
      w,
      COURSE - 0.04,
      w + 0.7,
      k % 2 ? "#938fab" : "#a29eb8",
      [0, COURSE * (k + 0.5), 0],
      to,
    );
  }
}
const ring = (w, d) => {
    const s = new T.Shape(),
      r = 0.3;
    for (const [x, z, a] of [
      [w, d, 0],
      [-w, d, 1],
      [-w, -d, 2],
      [w, -d, 3],
    ])
      s.absarc(
        Math.sign(x) * (w / 2 + 0.16 - r),
        Math.sign(z) * (d / 2 + 0.16 - r),
        r,
        (a * PI) / 2,
        ((a + 1) * PI) / 2,
        false,
      );
    return flat(s);
  },
  around = foam(ring(1, 1.7), 0, 0.03, 0, root);
for (const x of [-TOWER, TOWER])
  for (const z of [-LEGS, LEGS]) foam(ring(1.2, 1.2), x, 0.03, z, river);
// ---- Ropes and cables. A tube through a few points, whose corners are moved in place.
const ROUND = 8,
  tube = (n, r) => {
    const g = new T.BufferGeometry(),
      at = new T.BufferAttribute(new Float32Array(n * ROUND * 3), 3),
      out = new T.BufferAttribute(new Float32Array(n * ROUND * 3), 3),
      all = [];
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < ROUND; j++) {
        const a = i * ROUND + j,
          b = i * ROUND + ((j + 1) % ROUND);
        all.push(a, b, a + ROUND, b, b + ROUND, a + ROUND);
      }
    g.setAttribute("position", at);
    g.setAttribute("normal", out);
    g.setIndex(all);
    const m = add(g, DARK, root);
    m.frustumCulled = false;
    // "point" gives each of the points. They run mostly in one upright plane.
    m.lay = (point) => {
      for (let i = 0; i < n; i++) {
        const [x, y, z] = point(i),
          a = point(Math.max(0, i - 1)),
          b = point(Math.min(n - 1, i + 1)),
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          [dx, dy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        for (let j = 0; j < ROUND; j++) {
          const w = (j / ROUND) * 2 * PI,
            [nx, ny, nz] = [-dy * cos(w), dx * cos(w), sin(w)];
          at.setXYZ(i * ROUND + j, x + r * nx, y + r * ny, z + r * nz);
          out.setXYZ(i * ROUND + j, nx, ny, nz);
        }
      }
      at.needsUpdate = out.needsUpdate = true;
    };
    return m;
  },
  SIDES = [1, -1],
  WINCH = [4.85, TOP + 0.8, -1.15],
  // The drum, and the wheel in front of it.
  DRUM = 0.34,
  WHEEL = 0.6,
  // Close to the towers, so that the ropes cross nobody who stands on the banks.
  ANCHOR = 3.4,
  // How far they stand from the middle of the road.
  ASIDE = 1.25,
  SPAN = 24,
  // How low the big cable hangs in the middle.
  low = ({ lift, spring }) => 4.66 + 0.66 * lift - 0.8 * spring,
  // From its anchor on the left over both towers to another on the right, and the one at the back to the winch.
  cable = (i, side, y) => {
    const u = (i / SPAN) * 4;
    // One quarter for each end, two for the middle.
    if (u >= 1 && u <= 3)
      return [(u - 2) * TOWER, y + (PEAK - y) * (u - 2) ** 2, side * LEGS];
    const k = u < 1 ? 1 - u : u - 3,
      x = u < 1 ? -TOWER : TOWER,
      [ex, ey] =
        u > 3 && side < 0
          ? [WINCH[0] + 0.12, WINCH[1] + DRUM]
          : [Math.sign(x) * ANCHOR, TOP + 0.2];
    return [
      x + (ex - x) * k,
      PEAK + (ey - PEAK) * k - 0.25 * k * (1 - k),
      side * (LEGS + (ASIDE - LEGS) * k),
    ];
  },
  cables = SIDES.map(() => tube(SPAN + 1, 0.1)),
  // The thin ropes that carry the planks from tower to tower.
  ropes = SIDES.map(() => tube(6, 0.05)),
  // What comes down from the cable: a rope with a hook to every plank, front and back. Until then the hooks wait right below the cable.
  hangers = SIDES.flatMap((side) =>
    planks.map((_, i) => ({
      side,
      i,
      x: -1.53 + 1.02 * i,
      line: tube(2, 0.05),
      hook: add(new T.TorusGeometry(0.14, 0.055, 8, 18), RED, root),
    })),
  );
for (const [x, z] of [
  [-ANCHOR, ASIDE],
  [-ANCHOR, -ASIDE],
  [ANCHOR, ASIDE],
])
  box(0.4, 0.4, 0.44, DARK, [x, TOP + 0.18, z], part(root, x, TOP, z));
// ---- The winch, with a wheel that somebody can turn.
const wheel = new T.Group();
{
  const [x, y, z] = WINCH,
    to = part(root, x, TOP, z),
    round = (r, h, c, at) => {
      cyl(r, r, h, c, at, wheel).rotation.x = PI / 2;
    };
  for (const dz of [-0.3, 0.3])
    box(0.3, y - TOP + 0.12, 0.1, DARK, [x, (y + TOP) / 2, z + dz], to);
  box(1, 0.12, 0.76, DARK, [x, TOP + 0.06, z], to);
  wheel.position.set(x, y, z);
  to.add(wheel);
  round(DRUM - 0.06, 0.5, METAL, [0, 0, 0]);
  round(0.11, 0.98, DARK, [0, 0, 0]);
  const rim = add(new T.TorusGeometry(WHEEL, 0.09, 10, 36), BLUE, wheel);
  rim.position.z = 0.44;
  for (let i = 0; i < 2; i++)
    box(0.12, 2 * WHEEL, 0.1, BLUE, [0, 0, 0.44], wheel).rotation.z =
      ((i + 0.5) * PI) / 2;
  // One handle, so that the turning can be seen.
  const a = PI / 4;
  round(0.1, 0.3, "#ffc233", [WHEEL * cos(a), WHEEL * sin(a), 0.6]);
}
// ---- The weight: cast iron, narrower at the top, with a ring to hold it by.
const weight = new T.Group();
{
  root.add(weight);
  const to = part(weight, 0, 0, 0),
    m = box(1.14, 0.96, 1.14, METAL, [0, 0.48, 0], to),
    p = m.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = 1 - 0.36 * cl(p.getY(i) + 0.48);
    p.setX(i, p.getX(i) * f);
    p.setZ(i, p.getZ(i) * f);
  }
  m.geometry.computeVertexNormals();
  add(new T.TorusGeometry(0.2, 0.075, 10, 26), METAL, to).position.y = 1.12;
}
// ---- The board with its three pages, which are empty first. Each turns about its upright middle, and on its back is the reason: not the pier, but the cable, and what nobody has tried yet.
const BOARD = [6.75, -1.05],
  // How high the middle of each page is.
  ROWS = [2.78, 1.84, 0.9],
  pages = [];
{
  const [x, z] = BOARD,
    to = part(root, x, TOP, z),
    icon = [
      // A deck on a pier.
      (g) => {
        box(0.62, 0.12, 0.05, DARK, [-0.14, 0.17, 0], g);
        box(0.22, 0.42, 0.05, DARK, [-0.14, -0.1, 0], g);
        tick(g, [0.27, -0.1, 0.05], true).scale.setScalar(0.52);
      },
      // A deck on a cable between two towers.
      (g) => {
        box(0.62, 0.12, 0.05, DARK, [-0.14, -0.14, 0], g);
        for (const dx of [-0.36, 0.08])
          box(0.09, 0.58, 0.05, DARK, [dx, 0, 0], g);
        const m = add(new T.TorusGeometry(0.2, 0.035, 6, 20, PI), DARK, g);
        m.position.set(-0.14, 0.26, 0);
        m.rotation.z = PI;
        tick(g, [0.29, -0.06, 0.05]).scale.setScalar(0.55);
      },
      // What is still open.
      (g) => {
        const m = add(
          new T.TorusGeometry(0.17, 0.065, 8, 22, 1.42 * PI),
          BLUE,
          g,
        );
        m.position.y = 0.14;
        m.rotation.z = -PI / 2;
        box(0.13, 0.17, 0.12, BLUE, [0, -0.1, 0], g);
        box(0.14, 0.14, 0.12, BLUE, [0, -0.3, 0], g);
      },
    ];
  for (const dx of [-0.68, 0.68])
    box(0.14, 3.32, 0.18, DARK, [x + dx, TOP + 1.66, z], to);
  box(1.62, 0.14, 0.24, DARK, [x, TOP + 3.36, z], to);
  for (const [k, y] of ROWS.entries()) {
    const page = new T.Group(),
      back = new T.Group();
    page.position.set(x, TOP + y, z);
    box(1.14, 0.88, 0.14, GREEN, [0, 0, 0], page);
    for (const side of [-1, 1])
      box(1.02, 0.76, 0.06, WHITE, [0, 0, 0.07 * side], page);
    for (const [n, w] of [0.7, 0.7, 0.44].entries())
      box(w, 0.09, 0.04, "#b9b6c4", [(w - 0.7) / 2, 0.2 - 0.2 * n, 0.1], page);
    back.rotation.y = PI;
    back.position.z = -0.11;
    icon[k](back);
    page.add(back);
    to.add(page);
    pages[k] = page;
  }
}
// ---- The whole picture at one moment of the story.
export function show(t, { k }) {
  const s = bridge(t),
    there = k > 0.55,
    wide = stout(s.sunk),
    y = low(s);
  planks.forEach((g, i) => (g.position.y = -s.planks[i]));
  pier.position.y = -s.sunk;
  pier.rotation.z = -s.lean;
  around.visible = there;
  around.position.x = s.sunk * Math.tan(s.lean);
  around.scale.set(wide + 0.3 * s.lean, 1, (wide + 1.1) / 2.1);
  weight.position.set(s.load, TOP - s.deep, 0);
  wheel.rotation.z = -2 * PI * s.crank;
  pages.forEach((g, i) => (g.rotation.y = PI * s.pages[i]));
  SIDES.forEach((side, n) => {
    cables[n].visible = ropes[n].visible = there;
    if (!there) return;
    cables[n].lay((i) => cable(i, side, y));
    ropes[n].lay((i) =>
      i % 5
        ? [-2.55 + 1.02 * i, TOP - 0.21 - s.planks[i - 1], side * EDGE]
        : [i ? 2.1 : -2.1, TOP - 0.21, side * EDGE],
    );
  });
  for (const { side, i, x, line, hook } of hangers) {
    line.visible = hook.visible = there;
    if (!there) continue;
    const high = y + (PEAK - y) * (x / TOWER) ** 2 - 0.05,
      rest = high - 0.12,
      down = rest + (TOP + 0.12 - s.planks[i] - rest) * s.ropes,
      z = side * (LEGS + (EDGE - LEGS) * s.ropes);
    line.lay((n) => (n ? [x, down, z] : [x, high, side * LEGS]));
    hook.position.set(x, down - 0.1, z);
  }
}
// ---- What each robot does in the story: where it is, which way it looks, and what its arms do. "foot" is its place on what it stands on, so that its legs only move when it walks.
const HALF = PI / 2,
  between = (u, from, to) => sm(cl((u - from) / (to - from))),
  hop = (u, from, to) => {
    const k = cl((u - from) / (to - from));
    return 4 * k * (1 - k);
  },
  // Which way it looks: from each moment on another one.
  turn = (first, ...then) =>
    then.reduce((yaw, [when, to]) => (when ? to : yaw), first);
export function parts({ u, held }) {
  const s = bridge({ u, held }),
    [one, two, three] = u,
    [, pulls, reads] = held,
    // How far down the planks are where somebody stands. Half a foot on the higher one is enough to stay up there.
    down = (x) => {
      const [far, a, b, near] = s.planks,
        edge = (v) => between(-v, -1.85, -1.6),
        mid = (v) => between(-v, -0.95, -0.7);
      return x > 0
        ? near * edge(x) + (b - near) * mid(x)
        : far * edge(-x) + (a - far) * mid(-x);
    },
    on = (x, z, yaw, more, up = 0) => ({
      at: [x, TOP - down(x) + up, z],
      yaw,
      foot: [x, z],
      ...more,
    }),
    mix = (a, b, k) => a + (b - a) * k,
    wave = three > 0.86,
    // It jumps on the bank, then above the pier. Then it makes room for the weight, and once more when that comes across.
    red =
      -4.3 +
      4 * glide(one, 0.16, 0.52) -
      4.3 * glide(pulls, 0, 0.95) -
      2.05 * glide(two, 0.52, 0.84),
    // It pulls the weight. Where that is stuck it tries again, in vain.
    pink = s.load - 1 - 0.14 * sin(2 * PI * cl((two - 0.17) / 0.16)) ** 2,
    // It waits for the way to be free, reads and goes.
    near = glide(two, 0.52, 0.86),
    // Its way begins in the pause and ends in the entry.
    goes = glide(
      0.45 * cl((reads - 0.6) / 0.4) + 0.55 * cl(three / 0.45),
      0,
      1,
    );
  return [
    on(
      red,
      0.15,
      turn(
        0.4,
        [one > 0.15, HALF],
        [one > 0.5, 0.35],
        [pulls > 0, -HALF],
        [pulls > 0.95, HALF - 0.3],
        [two > 0.52, -HALF],
        [two > 0.84, HALF - 0.5],
      ),
      { wave },
      0.6 * (hop(one, 0.02, 0.15) + hop(one, 0.53, 0.65)),
    ),
    on(
      // A step away from the winch before it turns its back to it.
      5.88 - 0.1 * between(two, 0.6, 0.7) + 0.16 * between(reads, 0, 0.09),
      -0.55,
      // Between the winch and the board it has both at hand. It lets the ropes down and winds them up, and then it turns the pages: the highest one with the highest jump.
      turn(
        0.3,
        [two > 0.04, -HALF],
        [two > 0.62, 0.3],
        [reads > 0, 1],
        [three > 0.1, 0.2],
      ),
      {
        wave,
        snug: true,
        reach:
          (0.5 + 0.12 * sin(4 * PI * s.crank)) *
            between(two, 0.08, 0.14) *
            (1 - between(two, 0.53, 0.57)) +
          between(reads, 0, 0.06) * (1 - between(reads, 0.86, 1)),
      },
      0.95 * hop(reads, 0.09, 0.36) + 0.4 * hop(reads, 0.38, 0.58),
    ),
    on(
      mix(6.7, 3.75, near) - 4.01 * goes,
      mix(mix(1.05, 0.3, near), 0.35, goes),
      turn(
        0.1,
        [two > 0.52, -HALF],
        [two > 0.86, 1.9],
        [reads > 0.6, -HALF],
        [three > 0.45, 0.35],
      ),
      { wave },
      0.62 * hop(three, 0.45, 0.68),
    ),
    on(pink, 0, turn(0.3, [pulls > 0, HALF], [two > 0.94, 0.5]), {
      wave,
      // The next plank is higher than its own.
      snug: pulls > 0 && two < 0.94,
      reach: 0.5 * between(pulls, 0, 0.08) * (1 - between(two, 0.92, 0.96)),
    }),
  ];
}
// The floor it covers, for whoever walks about: the banks, and the water between them.
export const ground = [];
{
  const cover = (from, to, deep) => {
    for (let z = -deep; z <= deep; z += 0.75)
      for (let x = from; x <= to; x += 0.75)
        ground.push([
          [x, 0.5, z],
          [0, 0, 0, 1],
        ]);
  };
  cover(...LEFT, 1.5);
  cover(...RIGHT, 1.5);
  cover(-2.8, 2.8, 8.25);
}
// What has to be in the picture from the first moment to the last.
export const seen = [
  ...[LEFT[0], RIGHT[1]].flatMap((x) => [
    [x, 0, 1.6],
    [x, TOP + 0.9, 0],
  ]),
  ...[-TOWER, TOWER].map((x) => [x, HIGH - 0.3, LEGS]),
  [BOARD[0], TOP + 2.95, BOARD[1]],
].map((p) => [p, [0, 0, 0, 1]]);
