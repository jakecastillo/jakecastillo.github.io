// The laptop: the shaped pieces over its blocks, and everything that rises out of its screen.
import * as T from "three";
import { paint } from "./builds.mjs";
import {
  BLUE,
  DARK,
  GREEN,
  OFF,
  ON,
  WHITE,
  add,
  box,
  scenery,
  tick,
} from "./kit.mjs";
import { LAPTOP, cl, laptop, sm } from "./motion.mjs";
const { PI, cos, sin } = Math,
  CREAM = "#f7f2e8",
  [BODY, YELLOW, ORANGE, PINK] = ["body", "dataA", "tool", "ai"].map(
    (n) => paint.laptop[n][0],
  ),
  { part: grown, ...set } = scenery(),
  part = (...at) => grown(set.root, ...at);
export const { root, grow } = set,
  hides = /screen|keys|pad|body/;
const put = (g, c, to, at = [0, 0, 0]) => {
    const m = add(g, c, to);
    m.position.set(...at);
    return m;
  },
  // A flat shape with some thickness and soft edges, its back at 0.
  plate = (s, d, e = 0.035) =>
    new T.ExtrudeGeometry(s, {
      depth: d - 2 * e,
      bevelSize: e,
      bevelThickness: e,
      bevelOffset: -e,
      bevelSegments: 2,
      curveSegments: 8,
    }).translate(0, 0, e),
  // A rounded rectangle around the middle.
  round = (w, h, r, s = new T.Shape()) => {
    const [a, b] = [w / 2, h / 2];
    s.moveTo(-a + r, -b);
    s.lineTo(a - r, -b);
    s.absarc(a - r, -b + r, r, -PI / 2, 0);
    s.lineTo(a, b - r);
    s.absarc(a - r, b - r, r, 0, PI / 2);
    s.lineTo(-a + r, b);
    s.absarc(-a + r, b - r, r, PI / 2, PI);
    s.lineTo(-a, -b + r);
    s.absarc(-a + r, -b + r, r, PI, 1.5 * PI);
    return s;
  },
  tile = (w, h, d, r = 0.12) => plate(round(w, h, r), d),
  disc = (r, d) =>
    new T.CylinderGeometry(r - 0.02, r, d, 40)
      .rotateX(PI / 2)
      .translate(0, 0, d / 2);
// ---- The base. Its deck slopes towards the visitor, so that the keys are seen. At the back is a tunnel for the data, with its opening on the left.
const HALF = 3.72,
  // The deck from the hinge to the front edge.
  BACK = [0.58, 1.15],
  EDGE = [3.72, 0.56],
  SLOPE = Math.atan2(BACK[1] - EDGE[1], EDGE[0] - BACK[0]);
{
  const N = 5,
    w = (2 * HALF) / N;
  for (let i = 0; i < N; i++) {
    const x = -HALF + (i + 0.5) * w,
      to = part(x, 0.4, 1.6),
      side = new T.Shape(),
      e = 0.05;
    side.moveTo(-EDGE[0] + e, e);
    side.lineTo(-BACK[0] - e, e);
    side.lineTo(-BACK[0] - e, BACK[1] - e);
    side.lineTo(-EDGE[0] + e, EDGE[1] - e);
    put(
      new T.ExtrudeGeometry(side, {
        depth: w - 2 * e - 0.025,
        bevelSize: e,
        bevelThickness: e,
        bevelSegments: 2,
      }).rotateY(PI / 2),
      BODY,
      to,
      [x - w / 2 + e, 0, 0],
    );
    // The roof of the tunnel and its back.
    box(w - 0.025, 0.13, 1.22, BODY, [x, 1.115, -0.03], to);
    box(w - 0.025, 1.05, 0.1, BODY, [x, 0.525, -0.61], to);
  }
  // The far end is shut.
  box(0.1, 1.05, 1.1, BODY, [HALF - 0.05, 0.525, 0], part(HALF, 0.5, 0));
  // The opening has a collar of its own colour, and it is dark inside.
  const to = part(-HALF, 0.6, 0),
    s = new T.Shape(
      [
        [-0.86, 0],
        [-0.86, 1.42],
        [0.86, 1.42],
        [0.86, 0],
        [0.54, 0],
        [0.54, 1.06],
        [-0.54, 1.06],
        [-0.54, 0],
      ].map((p) => new T.Vector2(...p)),
    );
  put(plate(s, 0.34, 0.05).rotateY(-PI / 2), ORANGE, to, [-HALF + 0.12, 0, 0]);
  const inside = new T.Mesh(
    new T.BoxGeometry(2 * HALF - 0.3, 1.04, 1.1),
    new T.MeshStandardMaterial({ color: "#191922", side: T.BackSide }),
  );
  inside.receiveShadow = true;
  inside.position.set(0.05, 0.53, 0);
  to.add(inside);
}
// What lies on the deck is measured along it: from the middle to the right, and from the hinge towards the visitor.
const onDeck = (x, s) => {
  const to = part(x, BACK[1] - s * sin(SLOPE), BACK[0] + s * cos(SLOPE)),
    flat = new T.Group();
  flat.position.set(0, BACK[1], BACK[0]);
  flat.rotation.x = SLOPE - PI / 2;
  to.add(flat);
  return flat;
};
{
  const well = onDeck(0, 1);
  put(tile(6.9, 1.94, 0.05), DARK, well, [0, -1.14, -0.01]);
  const w = 6.7 / 10,
    key = tile(w - 0.09, 0.36, 0.2, 0.08),
    wide = tile(4 * w - 0.09, 0.36, 0.2, 0.08);
  for (let row = 0; row < 4; row++) {
    const to = onDeck(0, 0.44 + 0.46 * row);
    for (let i = 0; i < 10; i++) {
      const space = row === 3 && i > 2 && i < 7;
      if (space && i > 3) continue;
      put(space ? wide : key, row === 1 && i === 9 ? BLUE : CREAM, to, [
        (i - 4.5 + (space ? 1.5 : 0)) * w,
        -0.44 - 0.46 * row,
        0,
      ]);
    }
  }
}
// The trackpad gives when somebody jumps on it.
const DEEP = 2.68,
  pad = put(tile(2.5, 0.84, 0.16), OFF, onDeck(0, DEEP));
// ---- The lid. Everything on the screen is measured from the middle of its lower edge.
const TALL = 4.95,
  RIM = 0.17,
  lid = part(0, 1.25, -0.1),
  leaf = new T.Group(),
  screen = new T.Group();
leaf.position.set(0, 1.3, -0.16);
leaf.rotation.x = -(12 * PI) / 180;
screen.position.set(0, RIM, 0.3);
leaf.add(screen);
lid.add(leaf);
{
  put(tile(2 * HALF, TALL, 0.28, 0.3), CREAM, leaf, [0, TALL / 2, 0]);
  // The rim stands a little higher than the glass.
  const rim = round(2 * HALF, TALL, 0.3);
  rim.holes.push(round(2 * (HALF - RIM), TALL - 2 * RIM, 0.16, new T.Path()));
  put(plate(rim, 0.14, 0.03), CREAM, leaf, [0, TALL / 2, 0.24]);
  put(
    tile(2 * (HALF - RIM) + 0.06, TALL - 2 * RIM + 0.06, 0.1, 0.16),
    DARK,
    leaf,
    [0, TALL / 2, 0.2],
  );
  const bar = put(
    new T.CylinderGeometry(0.15, 0.15, 5.6, 16).rotateZ(PI / 2),
    DARK,
    lid,
    [0, 1.26, -0.06],
  );
  bar.receiveShadow = false;
}
// ---- On the screen. A thing rises out of the glass, as far as it is there.
const { WORK, HOLE, ROW, GATES } = LAPTOP,
  LINE = "#a9a7b8",
  onScreen = (deep = 0.4) => {
    const g = new T.Group();
    g.userData.deep = deep;
    screen.add(g);
    return g;
  },
  come = (g, v, x, y, z = 0) => {
    g.visible = v > 0.01;
    g.position.set(x, y, z - g.userData.deep * (1 - sm(v)));
  },
  // Something turns over, from one side to the other: how wide it looks on the way.
  turned = (v) => Math.max(0.02, Math.abs(cos(PI * v)));
// The bars. Their shaft gets longer, their head does not.
const bars = [-2.1, 0, 2.1].map((x) => {
  const g = onScreen(),
    shaft = add(
      new T.BoxGeometry(1.4, 1, 0.26).translate(0, 0.5, 0.13),
      YELLOW,
      g,
    ),
    head = add(tile(1.4, 0.4, 0.26, 0.1), YELLOW, g);
  return { g, x, shaft, head };
});
// The way of the answer, and its three gates. Each is a frame that stays, with a slab in it that is lifted. On top stands what is checked there: the shape, three known cases, and a person.
const FLOOR = 0.42,
  way = onScreen(),
  frame = onScreen(),
  ring = (w, r, t) => {
    const s = round(w, w, r);
    s.holes.push(round(w - 2 * t, w - 2 * t, r * 0.6, new T.Path()));
    return s;
  };
box(6.8, 0.1, 0.1, OFF, [0, 0, 0.05], way);
add(plate(ring(1.28, 0.2, 0.12), 0.16, 0.03), WHITE, frame);
const SIGN = 3.05,
  gates = GATES.map((x, n) => {
    const g = onScreen(),
      slab = add(tile(0.62, 1.2, 0.2, 0.06), BLUE, g),
      head = new T.Group(),
      todo = new T.Group(),
      done = new T.Group();
    // The answer passes behind the frame.
    for (const s of [-1, 1])
      box(0.12, 2.62, 0.14, CREAM, [0.38 * s, 1.31, 0.45], g);
    box(0.88, 0.16, 0.16, CREAM, [0, 1.34, 0.46], g);
    g.add(head);
    head.position.set(0, SIGN, 0.38);
    head.add(todo, done);
    const plain = disc(0.52, 0.16);
    add(plain, WHITE, todo);
    add(plain, WHITE, done);
    tick(done, [0, -0.02, 0.18]).scale.setScalar(0.88);
    const cases = [];
    if (!n)
      put(plate(ring(0.54, 0.1, 0.1), 0.07, 0.02), DARK, todo, [0, 0, 0.15]);
    if (n === 1)
      for (const k of [-1, 0, 1]) {
        const at = [0.29 * k, 0, 0.15];
        put(disc(0.115, 0.07), LINE, todo, at);
        cases.push(put(disc(0.13, 0.09), GREEN, todo, at));
      }
    if (n === 2) {
      put(disc(0.15, 0.07), DARK, todo, [0, 0.16, 0.15]);
      const s = new T.Shape();
      s.absarc(0, -0.3, 0.28, 0, PI);
      put(plate(s, 0.07, 0.02), DARK, todo, [0, 0, 0.15]);
    }
    return { g, x, slab, head, todo, done, cases };
  });
// The machine: pink, with a spark. Later it has a blade to clear things away, striped like everything one should keep away from.
const ai = onScreen(0.5),
  spark = new T.Shape(),
  blade = new T.Group();
add(tile(1, 1, 0.34, 0.2), PINK, ai);
for (let i = 0; i < 4; i++) {
  const a = (i * PI) / 2;
  if (!i) spark.moveTo(0.37, 0);
  spark.quadraticCurveTo(
    0.065 * (cos(a) - sin(a)),
    0.065 * (sin(a) + cos(a)),
    0.37 * cos(a + PI / 2),
    0.37 * sin(a + PI / 2),
  );
}
put(plate(spark, 0.08, 0.02), WHITE, ai, [0, 0, 0.32]);
blade.position.x = -0.5;
ai.add(blade);
box(0.24, 0.2, 0.2, OFF, [-0.08, 0, 0.16], blade);
put(tile(0.3, 1.3, 0.36, 0.06), ON, blade, [-0.3, 0, 0]);
for (const y of [-0.42, 0, 0.42]) {
  const s = new T.Shape(
    [
      [-0.15, -0.17],
      [0.15, 0.01],
      [0.15, 0.2],
      [-0.15, 0.02],
    ].map((p) => new T.Vector2(...p)),
  );
  put(plate(s, 0.05, 0.01), DARK, blade, [-0.3, y, 0.33]);
}
// The finished work, the piece that is missing, and the tool that goes over it.
const piece = () => {
    const g = onScreen();
    add(tile(0.9, 0.9, 0.2, 0.1), WHITE, g);
    box(0.5, 0.11, 0.04, LINE, [0, 0.13, 0.21], g);
    box(0.34, 0.11, 0.04, LINE, [-0.08, -0.13, 0.21], g);
    return g;
  },
  work = WORK.map((_, i) => (i === HOLE ? null : piece())),
  missing = piece(),
  tool = onScreen(0.5);
add(tile(0.9, 0.9, 0.36, 0.16), ORANGE, tool);
{
  const s = new T.Shape().absarc(0, 0, 0.3, 0, 2 * PI);
  s.holes.push(new T.Path().absarc(0, 0, 0.17, 0, 2 * PI));
  put(plate(s, 0.08, 0.02), WHITE, tool, [0, 0, 0.34]);
}
// What the machine says about its work.
const claim = onScreen(),
  yes = new T.Group(),
  no = new T.Group();
claim.add(yes, no);
{
  const plain = disc(0.45, 0.18);
  add(plain, WHITE, yes);
  tick(yes, [0, -0.02, 0.2]).scale.setScalar(0.76);
  add(plain, WHITE, no);
  tick(no, [0, 0, 0.2], true).scale.setScalar(0.76);
}
// The question, with its two answers.
const ask = onScreen(),
  tail = new T.Shape(
    [
      [0, 0],
      [0.56, -0.5],
      [0.5, 0],
    ].map((p) => new T.Vector2(...p)),
  );
add(tile(2.2, 1.12, 0.16, 0.2), WHITE, ask);
put(plate(tail, 0.14, 0.02), WHITE, ask, [0, -0.52, 0]);
const accept = tick(ask, [-0.5, -0.02, 0.19]),
  refuse = tick(ask, [0.5, 0, 0.19], true);
// The arrow of the person, with its tip at 0. It floats in front of the screen.
const arrow = new T.Group();
screen.add(arrow);
{
  const s = new T.Shape(
    [
      [0, 0],
      [0, -1.5],
      [0.35, -1.2],
      [0.62, -1.78],
      [0.9, -1.65],
      [0.64, -1.08],
      [1.08, -1.05],
    ].map((p) => new T.Vector2(...p)),
  );
  add(
    new T.ExtrudeGeometry(s, {
      depth: 0.08,
      bevelSize: 0.1,
      bevelThickness: 0.03,
      bevelSegments: 2,
    }),
    DARK,
    arrow,
  );
  put(plate(s, 0.12, 0.02), WHITE, arrow, [0, 0, 0.08]);
}
// ---- The whole picture at one moment of the story.
const HIGH = [1.6, 2.7, 3.8];
export function show(t, { k }) {
  const d = laptop(t),
    pressed = Math.max(...d.clicks);
  screen.visible = k > 0.6;
  pad.position.set(0, -DEEP, -0.02 - 0.1 * pressed);
  bars.forEach(({ g, x, shaft, head }, n) => {
    const v = d.bars[n],
      high = HIGH[n] * v;
    g.visible = v > 0.01;
    g.position.set(x, 0, -0.27 * (1 - cl(v * 8)));
    shaft.scale.y = Math.max(0.01, high - 0.2);
    head.position.y = Math.max(0.2, high - 0.2);
  });
  come(way, d.gates[0].up, 0, FLOOR - 0.06);
  gates.forEach(({ g, x, slab, head, todo, done, cases }, n) => {
    const { up, open } = d.gates[n];
    come(g, up, x, FLOOR);
    slab.position.set(0, 0.62 + 1.34 * open, 0.1);
    todo.visible = open < 0.5;
    done.visible = !todo.visible;
    // It turns over, from what is asked to the answer.
    head.scale.x = turned(open);
    head.position.z = 0.38 - 0.12 * (n === 2 ? d.clicks[0] : 0);
    cases.forEach((c, i) => (c.visible = d.cases[i] > 0.5));
  });
  // The right shape comes down from the first gate and fits.
  const fit = sm(d.fits / 0.7),
    open = d.gates[0].open;
  frame.visible = d.fits > 0.01 && open < 0.7;
  frame.position.set(
    GATES[0] + (d.ai.x - GATES[0]) * fit,
    FLOOR + SIGN + (d.ai.y - FLOOR - SIGN) * fit,
    0.62 - 0.4 * fit - 0.6 * cl(open / 0.7),
  );
  frame.scale.set(0.42 + 0.58 * fit, 0.42 + 0.58 * fit, 1);
  come(ai, d.ai.up, d.ai.x, d.ai.y);
  blade.visible = d.ai.blade > 0.01;
  blade.scale.x = Math.max(0.01, d.ai.blade);
  const row = ROW - d.jolt;
  work.forEach((g, i) => g && come(g, d.work[i], WORK[i] - d.shove, row));
  come(missing, d.piece.up, d.piece.x - d.shove, d.piece.y);
  come(tool, d.tool.up, d.tool.x - d.shove, d.tool.y);
  come(claim, d.says, 2.95, ROW + 0.96);
  no.visible = d.wrong > 0.5;
  yes.visible = !no.visible;
  no.scale.x = yes.scale.x = turned(d.wrong);
  come(ask, d.asks, 0.05, 3.93);
  ask.scale.setScalar(0.4 + 0.6 * d.asks);
  // The answer that is clicked gives, and the other one is gone.
  refuse.position.z = 0.19 - 0.08 * d.clicks[1];
  accept.scale.setScalar(Math.max(0.01, 1 - d.clicks[1]));
  arrow.visible = d.hand > 0.01;
  arrow.scale.setScalar(Math.max(0.01, 0.64 * d.hand));
  const [x, y, z] = d.arrow;
  arrow.position.set(x, y, z - 0.2 * pressed);
}
// ---- What each robot does in the story. One pushes the data in. Another one is the person at the trackpad: it gets on when the gates come, and moves and clicks the arrow from then on.
const QUARTER = PI / 2,
  onPad = (z) => BACK[1] - (z - BACK[0]) * Math.tan(SLOPE) + 0.13;
export function parts(t) {
  const d = laptop(t),
    { u, held } = t,
    wave = u[2] > 0.9,
    x = -6.05 + 0.37 * d.push,
    up = cl((held[1] - 0.25) / 0.45),
    on = sm(up),
    [ax, ay] = d.arrow,
    z = 4.95 + (3.3 - 0.12 * (ay - 4) - 4.95) * on,
    stands = (p, yaw, more) => ({ at: p, yaw, foot: [p[0], p[2]], ...more });
  return [
    stands([x + 1.1 * d.aside, 0, 0.55 * d.aside], QUARTER - 1.2 * d.aside, {
      reach: u[0] > 0 && u[0] < 0.75 ? 0.5 : 0,
      wave,
    }),
    // On top of the cabinet.
    stands([-5.95, 3.05, -1.35], 0.9, { wave }),
    stands(
      [
        0.5 * (ax - 1.4),
        onPad(z) * sm(up * 1.6) +
          0.8 * sin(PI * up) +
          0.22 * d.hop -
          0.1 * Math.max(...d.clicks),
        z,
      ],
      PI,
      { wave },
    ),
    stands([-4.5, 0, 5], 2.3, { wave }),
  ];
}
// The floor it covers, for whoever walks about.
export const ground = [];
for (let x = -HALF; x < HALF + 0.1; x += 0.62)
  for (let z = -0.6; z < EDGE[0] + 0.1; z += 0.62)
    ground.push([
      [x, 0.5, z],
      [0, 0, 0, 1],
    ]);
// What has to be in the picture from the first moment to the last.
const L = (12 * PI) / 180;
export const seen = [
  ...[-HALF, HALF].flatMap((x) => [
    [x, 1.3 + TALL * cos(L), -0.16 - TALL * sin(L)],
    [x, 0.2, EDGE[0]],
  ]),
  [-6.4, 0.3, 0],
  [-6.2, 3.6, -1.35],
].map((p) => [p, [0, 0, 0, 1]]);
