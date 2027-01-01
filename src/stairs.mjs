// The stair of the career: what holds it up, and the one thing that stands on the steps of every job. The steps themselves are the blocks.
import * as T from "three";
import { STAIR, career, sm } from "./motion.mjs";
import {
  BLUE,
  DARK,
  GLOW,
  GREEN,
  METAL,
  OFF,
  ON,
  PLAN,
  WHITE,
  add,
  box,
  cyl,
  mat,
  scenery,
  thin,
} from "./kit.mjs";
const { PI, cos, sin } = Math,
  HALF = PI / 2,
  YELLOW = "#ffc233",
  CREAM = "#f2ece0",
  { x: X, top: TOP } = STAIR,
  { part, ...set } = scenery();
export const { root, grow } = set,
  // All blocks stay in sight.
  hides = /^$/,
  // The one who walks.
  lead = 3;
const mix = (a, b, k) => a + (b - a) * k,
  // How steep it is, how long one step of it is along the slope.
  STEEP = Math.atan(0.32 / 1.02),
  LONG = Math.hypot(0.32, 1.02),
  // Two lanes: the one who walks is in front, nearly everything else at the back.
  FRONT = 0.55,
  BACK = -0.52,
  // Only the belts are in front.
  LINE = 0.42,
  // Where the glove of a robot is when its arm is lifted that far (see "arms" in crew.mjs): to the side, up and forward of its feet, for one of size 1.
  glove = (reach, spread = 0) => {
    const a = 2.9 * reach,
      out = 1.45 * spread;
    return [
      0.39 + 0.31 * sin(out),
      0.5 + 0.16 * reach - 0.31 * cos(a) * cos(out),
      0.31 * sin(a) * cos(out),
    ];
  };
// ---- What holds it: one beam along the slope, on posts with a foot of stone. Its low end lies on a block of its own.
{
  const under = (c) => 0.32 * (c - 0.5) - 0.09,
    [from, to] = [1.6, 15.4],
    beam = part(root, X(8), under(8), 0);
  box(
    (to - from) * LONG,
    0.18,
    1.5,
    DARK,
    [X((from + to) / 2), under((from + to) / 2), 0],
    beam,
  ).rotation.z = STEEP;
  box(1, 0.31, 1.5, DARK, [X(1.06), 0.165, 0], part(root, X(1), 0, 0));
  for (const c of [4, 7.5, 11, 14.5]) {
    const to = part(root, X(c), 0, 0),
      h = under(c);
    for (const z of [-0.6, 0.6]) box(0.2, h, 0.2, DARK, [X(c), h / 2, z], to);
    box(0.62, 0.22, 1.8, METAL, [X(c), 0.11, 0], to);
  }
}
// ---- The newest job: a short belt on each of its three steps. Every one turns about the top of its trestle.
const BELTS = [13, 14, 15],
  THICK = 0.26,
  HIGH = 0.44,
  SIZE = 0.34,
  // The robot lands on the lower half of a belt. The parcel lies on the upper one, far enough from its tail.
  HALVES = 0.34,
  AHEAD = 0.44,
  belts = BELTS.map((c) => {
    const y = TOP(c) + HIGH,
      to = part(root, X(c), y, LINE),
      g = new T.Group(),
      slats = [];
    for (const z of [-0.3, 0.3])
      box(0.14, HIGH, 0.12, METAL, [X(c), y - HIGH / 2, LINE + z], to);
    box(0.5, 0.1, 0.8, METAL, [X(c), TOP(c) + 0.05, LINE], to);
    g.position.set(X(c), y, LINE);
    to.add(g);
    box(LONG - THICK, THICK, 0.86, DARK, [0, 0, 0], g);
    for (const s of [-1, 1]) {
      const x = (s * (LONG - THICK)) / 2;
      cyl(THICK / 2, THICK / 2, 0.86, DARK, [x, 0, 0], g).rotation.x = HALF;
      cyl(0.07, 0.07, 0.9, OFF, [x, 0, 0], g).rotation.x = HALF;
    }
    for (let i = 0; i < 4; i++)
      slats.push(box(0.05, 0.03, 0.78, OFF, [0, THICK / 2, 0], g));
    return { g, slats };
  }),
  // Where the parcels wait, and where they close up.
  ENDS = [12.72, 13.2, 13.68],
  parcels = [YELLOW, WHITE, GREEN].map((c, i) => {
    const g = new T.Group(),
      to = part(g, 0, 0, 0);
    root.add(g);
    box(SIZE, SIZE, SIZE, c, [0, 0, 0], to);
    // A strip of tape.
    box(0.12, SIZE + 0.02, SIZE + 0.02, i ? YELLOW : WHITE, [0, 0, 0], to);
    return g;
  });
// ---- The plan on its easel, and the two pieces it shows: one has a tongue, the other one the slot for it. Both are drawn from the side, from the middle of their foot.
const EASEL = 10.85,
  PLACE = 6,
  DEEP = 0.86,
  W = 0.48,
  [SEAM, TONGUE, FULL] = [0.5, 0.86, 1.24],
  LOWER = [
    [-W, 0],
    [W, 0],
    [W, SEAM],
    [0.17, SEAM],
    [0.17, TONGUE],
    [-0.17, TONGUE],
    [-0.17, SEAM],
    [-W, SEAM],
  ],
  UPPER = [
    [-W, SEAM],
    [-0.19, SEAM],
    [-0.19, TONGUE + 0.02],
    [0.19, TONGUE + 0.02],
    [0.19, SEAM],
    [W, SEAM],
    [W, FULL],
    [-W, FULL],
  ],
  // A piece with this outline, with soft edges. "less" takes something off all around.
  sawn = (line, deep, c, to, less = 0) => {
    const e = Math.min(0.05, deep / 4);
    return add(
      new T.ExtrudeGeometry(new T.Shape(line.map((p) => new T.Vector2(...p))), {
        depth: deep - 2 * e,
        bevelSize: e,
        bevelOffset: -e - less,
        bevelThickness: e,
        bevelSegments: 2,
      }).translate(0, 0, -deep / 2 + e),
      c,
      to,
    );
  },
  pieces = [LOWER, UPPER].map((line, i) => {
    const g = new T.Group();
    root.add(g);
    sawn(line, DEEP, i ? WHITE : YELLOW, part(g, 0, 0.6, 0));
    return g;
  }),
  drawing = new T.Group(),
  easel = new T.Group();
{
  const y = TOP(11),
    to = part(root, X(EASEL), y, BACK);
  easel.position.set(X(EASEL), y, BACK);
  to.add(easel);
  for (const dx of [-0.26, 0.4])
    box(0.1, 1.2, 0.1, DARK, [dx, 0.6, -0.1], easel);
  const g = new T.Group();
  g.position.y = 1.07;
  g.rotation.x = -0.1;
  easel.add(g);
  box(1.38, 1.4, 0.08, DARK, [0, 0, 0], g);
  box(1.26, 1.28, 0.06, WHITE, [0, 0, 0.04], g);
  // The ground of the drawing is its line: it shows around and between the pieces.
  const plan = new T.Group(),
    wide = W + 0.06;
  plan.position.set(0, -0.53, 0.08);
  plan.scale.setScalar(0.86);
  g.add(plan);
  box(2 * wide, FULL + 0.12, 0.03, BLUE, [0, FULL / 2, 0], plan);
  for (const [line, c] of [
    [LOWER, YELLOW],
    [UPPER, WHITE],
  ])
    sawn(line, 0.05, c, plan, 0.02).position.z = 0.02;
  // The same two pieces in light, where they belong.
  root.add(drawing);
  const ink = thin(PLAN, 0.95),
    edge = ([x0, y0, z0], [x1, y1, z1]) => {
      const m = new T.Mesh(
        new T.BoxGeometry(
          Math.abs(x1 - x0) || 0.06,
          Math.abs(y1 - y0) || 0.06,
          Math.abs(z1 - z0) || 0.06,
        ),
        ink,
      );
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      drawing.add(m);
    },
    z = DEEP / 2;
  for (const line of [LOWER, UPPER])
    line.forEach((p, i) => {
      const q = line[(i + 1) % line.length];
      for (const s of [-z, z]) edge([...p, s], [...q, s]);
      edge([...p, -z], [...p, z]);
    });
  drawing.position.set(X(PLACE), TOP(PLACE) + 0.04, BACK);
}
// ---- The rack with one empty place at the top, where hands reach that carry something overhead.
const RACK = 1,
  UNIT = [0.76, 0.32, 0.72],
  SHELF = 1.2,
  // From the new one on top down.
  lamps = [0, 1, 2].map(() =>
    // Of their own, because their light changes.
    mat(OFF).clone(),
  ),
  unit = new T.Group();
{
  const y = TOP(RACK),
    [x, z] = [X(RACK), BACK],
    to = part(root, x, y, z),
    tall = SHELF + UNIT[1] + 0.14,
    fill = (g, at, lamp) => {
      box(...UNIT, CREAM, at, g);
      const [a, b, c] = at,
        front = c + UNIT[2] / 2;
      box(0.2, 0.08, 0.04, METAL, [a - 0.2, b, front], g);
      box(0.34, 0.14, 0.06, OFF, [a + 0.14, b, front], g).material = lamp;
    };
  for (const s of [-1, 1])
    box(0.09, tall, 0.84, DARK, [x + s * 0.44, y + tall / 2, z], to);
  for (const h of [0.05, SHELF - 0.05, tall])
    box(0.97, 0.1, 0.84, DARK, [x, y + h, z], to);
  box(0.86, tall, 0.06, "#1b1b25", [x, y + tall / 2, z - 0.4], to);
  for (const [n, h] of [0.72, 0.32].entries())
    fill(to, [x, y + h, z], lamps[n + 1]);
  root.add(unit);
  fill(part(unit, 0, 0, 0), [0, 0, 0], lamps[0]);
}
// ---- The screen, and the two parts of a page that go up on it. They stand at its foot until then.
const PANE = [X(0) - 0.24, TOP(0) + 1.66, BACK],
  [WIDE, TALL] = [1.44, 1.16],
  TURN = -0.2,
  // The height of each, and where it goes: how far from the middle of the pane, and from its face.
  PARTS = [
    { tall: 0.46, up: 0.18, rest: -0.38 },
    { tall: 0.2, up: -0.3, rest: -0.27 },
  ],
  light = mat(OFF).clone();
{
  const [x, y, z] = PANE,
    to = part(root, X(0), TOP(0), z),
    g = new T.Group();
  box(0.16, 1.2, 0.14, METAL, [x, TOP(0) + 0.6, z - 0.14], to);
  box(0.76, 0.1, 0.5, METAL, [x + 0.1, TOP(0) + 0.05, z - 0.14], to);
  g.position.set(x, y, z);
  g.rotation.y = TURN;
  to.add(g);
  box(WIDE, TALL, 0.14, WHITE, [0, 0, 0], g);
  box(WIDE - 0.16, TALL - 0.16, 0.06, "#3a3a4c", [0, 0, 0.06], g);
  // A picture with two lines beside it on a sheet of their own, and a button.
  const [one, two] = PARTS.map((p) => {
    p.g = new T.Group();
    root.add(p.g);
    return part(p.g, 0, 0, 0);
  });
  box(1.16, 0.46, 0.04, "#3a3a4c", [0, 0, -0.03], one);
  box(0.5, 0.46, 0.06, "#7cc4ec", [-0.3, 0, 0], one);
  for (const [dy, w] of [
    [0.14, 0.52],
    [-0.04, 0.52],
    [-0.2, 0.34],
  ])
    box(w, 0.1, 0.05, WHITE, [0.32 - (0.52 - w) / 2, dy, 0], one);
  box(0.9, 0.2, 0.1, OFF, [0, 0, 0], two).material = light;
}
// ---- What was earned waits behind the front of its step.
const cap = new T.Group(),
  [papers] = [
    ["#8583b8", CREAM].map((c) => {
      const g = new T.Group();
      root.add(g);
      box(0.8, 0.6, 0.08, DARK, [0, 0, 0], g);
      box(0.7, 0.5, 0.06, c, [0, 0, 0.03], g);
      for (const [y, w] of [
        [0.13, 0.46],
        [0.01, 0.3],
      ])
        box(w, 0.06, 0.03, DARK, [(w - 0.46) / 2 - 0.04, y, 0.07], g);
      box(0.12, 0.2, 0.03, BLUE, [0.2, -0.16, 0.06], g);
      cyl(0.1, 0.1, 0.05, YELLOW, [0.2, -0.08, 0.08], g).rotation.x = HALF;
      return g;
    }),
  ];
root.add(cap);
{
  cyl(0.3, 0.33, 0.2, DARK, [0, 0.08, 0], cap);
  box(0.76, 0.07, 0.76, DARK, [0, 0.2, 0], cap).rotation.y = PI / 4;
  cyl(0.05, 0.05, 0.05, YELLOW, [0, 0.25, 0], cap);
  box(0.36, 0.03, 0.05, YELLOW, [0.18, 0.245, 0.06], cap).rotation.y = -0.3;
  box(0.06, 0.24, 0.06, YELLOW, [0.36, 0.14, 0.12], cap);
}
// ---- The robot that walks: where it is. Whoever stands on a front that comes out goes along with it.
// How large it is now. On a phone they are larger, and need not jump as high.
let size = 1.06;
const NEAR = 0.05,
  // How high it has to jump for each part of the page, with that in its raised hands.
  jump = ({ up, tall }) =>
    Math.max(0.14, PANE[1] - TOP(0) + up - tall / 2 - glove(1)[1] * size),
  // From one belt to the next, and down to the step below them. The first jump is on the spot: until then the belt holds.
  onBelts = ({ jumps, tilt }) => {
    const stops = [
        ...[2, 2, 1, 0].map((i) => [
          X(BELTS[i] - HALVES),
          TOP(BELTS[i]) + HIGH + THICK / 2 - 0.32 * HALVES * tilt[i],
          LINE,
        ]),
        [X(11.9), TOP(12), FRONT],
      ],
      n = Math.max(
        0,
        jumps.findLastIndex((v) => v > 0),
      ),
      k = jumps[n];
    return stops[n].map(
      (v, i) => mix(v, stops[n + 1][i], k) + (i === 1 ? 1.5 * k * (1 - k) : 0),
    );
  },
  walker = (s) => {
    const [[, one], [, two]] = s.drawers,
      off = STAIR.OUT * (s.e > 0.4 ? two : one * (1 - sm((s.e - 0.18) / 0.1)));
    if (s.jumps[3] < 1) return onBelts(s);
    return [
      X(s.at),
      STAIR.up(s.at) +
        s.hop +
        PARTS.reduce((t, p, i) => t + jump(p) * s.leaps[i], 0),
      mix(FRONT, NEAR, s.near) + off,
    ];
  },
  HELPERS = [5, 7, 3],
  // How it turns to the visitor, and how far its arms are apart with something in each hand.
  VISITOR = -0.3,
  SPREAD = 0.4,
  // How high the steps are, and what stands on them in front, for whoever jumps up there.
  high = (x, z) => {
    const n = Math.round(x / 1.02 + 7.5);
    return Math.abs(z) < 1.05 && n >= 0 && n <= 15
      ? TOP(n) + (n >= BELTS[0] && z > 0 && z < 0.9 ? HIGH + THICK / 2 : 0)
      : 0;
  };
// ---- The whole picture at one moment of the story.
const DAY = new T.Color(ON),
  NIGHT = new T.Color(OFF),
  shine = (m, v) => {
    m.color.lerpColors(NIGHT, DAY, v);
    m.emissive.set(GLOW);
    m.emissiveIntensity = 0.45 * v;
  };
export function show(t, { k, crew }) {
  const s = career(t),
    { big } = crew,
    pink = crew.all[lead],
    // What the walker holds goes along when it bends its knees or stretches.
    grown = big * crew.tall_(pink);
  size = big;
  const [x, y, z] = walker(s),
    // Lifts something from the hands of a robot over to its place, and then down.
    laid = (g, from, to, v) => {
      const over = sm(v / 0.6),
        down = sm((v - 0.3) / 0.7);
      g.position.set(
        mix(from[0], to[0], over),
        mix(from[1], to[1], down) + 0.12 * sin(PI * v),
        mix(from[2], to[2], over),
      );
    },
    // The place of something in raised hands.
    overhead = (c, z, h = 0) => [X(c), TOP(c) + big + 0.02 + h, z];
  // The belts, and the slats that show whether they run.
  belts.forEach(({ g, slats }, i) => {
    g.rotation.z = STEEP * s.tilt[i];
    slats.forEach((m, n) => {
      const v = ((((n + 0.5) / 4 - s.run * 1.75) % 1) + 1) % 1;
      m.position.x = (v - 0.5) * (LONG - 0.14);
    });
  });
  parcels.forEach((g, i) => {
    const n = BELTS[i],
      c = mix(n + AHEAD, ENDS[i], s.run),
      a = STEEP * s.tilt[i],
      up = (THICK + SIZE) / 2 + 0.02;
    g.position.set(
      X(c) - up * sin(a),
      TOP(n) + 0.32 * (c - n) * s.tilt[i] + HIGH + up * cos(a),
      LINE,
    );
    g.rotation.z = a;
  });
  // The two pieces. The upper one is held at its two cheeks, with its slot over the head.
  const [lower, upper] = pieces,
    there = [X(PLACE), TOP(PLACE), BACK];
  laid(lower, overhead(HELPERS[0], BACK), there, s.base);
  laid(upper, overhead(HELPERS[1], BACK, -SEAM), there, s.top);
  // On an upright screen the stair is seen from its low end, so the plan is turned there.
  easel.rotation.y = big > 1.2 ? -0.7 : -0.15;
  drawing.visible = k === 1 && s.drawn > 0.01 && s.top < 0.95;
  drawing.scale.setScalar(Math.max(0.01, s.drawn));
  // The hardware: from hand to hand, along with the robot, and in.
  {
    const from = overhead(HELPERS[2], BACK, UNIT[1] / 2),
      at = [x, y + grown + 0.02 + UNIT[1] / 2, z],
      to = [X(RACK), TOP(RACK) + SHELF + UNIT[1] / 2, BACK];
    unit.position.set(
      ...at.map((v, n) =>
        mix(
          mix(from[n], v, s.given),
          to[n],
          // It is held at the right height before it goes in.
          n === 1 ? sm(s.into * 3) : s.into,
        ),
      ),
    );
    lamps.forEach((m, i) => shine(m, s.lamps[i]));
  }
  // The parts of the page: taken from the floor, held up, and put on the pane by a jump.
  PARTS.forEach(({ g, tall, up, rest }, i) => {
    const [, high, far] = glove(mix(0.35, 1, s.lifts[i])),
      held = sm(s.lifts[i] * 4),
      on = s.stuck[i],
      face = 0.11;
    g.position.set(
      mix(mix(X(0) - 0.06, x, held), PANE[0] + face * sin(TURN), on),
      mix(mix(TOP(0), y + high * grown, held) + tall / 2, PANE[1] + up, on),
      mix(mix(rest, z - far * big, held), PANE[2] + face * cos(TURN), on),
    );
    g.rotation.y = TURN * on;
  });
  shine(light, s.done);
  // What comes out of the steps, and only while they are open.
  const out = (c) => [X(c), TOP(c), 0.26],
    [cx, cy, cz] = out(STAIR.EARNED[0]),
    set = sm((s.cap - 0.4) / 0.6);
  cap.visible = s.cap > 0;
  cap.scale.setScalar(big / 1.06);
  cap.position.set(
    mix(cx, x, set),
    mix(
      mix(cy - 0.5, cy + 1.05 * big + 0.2, sm(s.cap / 0.55)),
      y + 0.66 * grown,
      set,
    ),
    mix(cz, z, set),
  );
  // Out of the narrow gap it comes upright.
  cap.rotation.set(mix(HALF, 0.1, set), pink.yaw * +(set === 1), 0, "YXZ");
  // Each goes up behind the robot, and into one of its hands.
  const [wide, high, far] = glove(1, SPREAD).map((v) => v * big);
  papers.forEach((g, i) => {
    const v = s.papers[i],
      [px, py, pz] = out(STAIR.EARNED[1]),
      aside = sm((v - 0.4) / 0.6),
      way = i ? 1 : -1,
      tilt = -way * 0.14 * aside;
    g.visible = v > 0;
    g.position.set(
      mix(px, x + way * (wide + 0.12), aside),
      mix(py - 0.5, y + high + 0.24, sm(v / 0.8)),
      mix(pz, z + far, aside),
    );
    g.rotation.set(0, VISITOR * aside, tilt, "YXZ");
  });
}
// ---- What each robot does in the story. The first two hold the pieces, the third one the hardware. The last one is the one who walks: it is the same on every step, and nobody else is in its way.
const turn = (first, ...then) =>
  then.reduce((yaw, [when, to]) => (when ? to : yaw), first);
export function parts(t) {
  const s = career(t),
    {
      u: [a, b, c, d, e],
      held: [, down, far, last, back],
    } = t,
    [x, y, z] = walker(s),
    wave = e > 0.86,
    // They look at whoever walks past.
    waits = (n, yaw, more) => {
      const c = HELPERS[n] - (n ? 0 : s.aside),
        at = X(c);
      return {
        at: [at, STAIR.up(c), BACK],
        foot: [at, BACK],
        yaw: yaw ?? Math.atan2(x - at, z - BACK),
        wave,
        soon: true,
        high,
        // The plan, and what is built from it, stands right behind them.
        snug: true,
        ...more,
      };
    };
  return [
    waits(
      0,
      b > 0.3 && b < 0.9 ? (b > 0.57 && b < 0.68 ? -HALF : HALF) : null,
      {
        reach: 1 - 0.5 * s.base - 0.5 * sm((b - 0.58) / 0.06),
      },
    ),
    waits(1, b > 0.3 && b < 0.9 ? -HALF : null, {
      reach: 1 - 0.5 * s.top - 0.5 * sm((b - 0.82) / 0.06),
    }),
    waits(2, null, { reach: 1 - s.given }),
    {
      at: [x, y, z],
      foot: [x, z],
      soon: true,
      high,
      // Behind it are the parcels on the belts, and then the next step up.
      snug: true,
      // The cap sits on the ears.
      bare: s.cap > 0.8,
      spread: SPREAD * sm((e - 0.8) / 0.05),
      yaw: turn(
        -HALF,
        [a > 0.84, 0.9],
        [down > 0, -HALF],
        // The plan, and where that is to go.
        [b > 0, 2.2],
        [b > 0.15, -1.95],
        [b > 0.88, VISITOR],
        [far > 0, -HALF],
        [far > 0.96, PI],
        [c > 0.17, -HALF],
        [c > 0.46, PI],
        [c > 0.7, HALF],
        [c > 0.84, VISITOR],
        [last > 0, -HALF],
        [last > 0.8, PI],
        [d > 0.8, VISITOR],
        [back > 0, HALF],
        [back > 0.75, VISITOR],
        [e > 0.18, HALF],
        [e > 0.7, VISITOR],
      ),
      reach: Math.max(
        // For balance, as long as it is in the air.
        ...s.jumps.map((v) => 0.5 * sin(PI * v)),
        0.5 * s.shows,
        s.asks,
        // Down to a part of the page, up with it, and empty again.
        ...PARTS.map(
          (_, i) =>
            mix(0.35, 1, s.lifts[i]) * sm(s.lifts[i] * 6) * (1 - s.frees[i]),
        ),
        s.cap > 0 && s.cap < 0.9 ? 1 : 0,
        sm((e - 0.8) / 0.04),
      ),
    },
  ];
}
// The floor it covers, for whoever walks about: nobody stands under the stair.
export const ground = [];
for (let c = 0; c <= 15; c += 0.7)
  for (const z of [-0.5, 0.5])
    ground.push([
      [X(c), 0.5, z],
      [0, 0, 0, 1],
    ]);
// What has to be in the picture from the first moment to the last.
export const seen = [
  [X(15), TOP(15) + 0.5, 0],
  [PANE[0] - 0.05, PANE[1] + 0.12, 0],
].map((p) => [p, [0, 0, 0, 1]]);
// What no name may cover, each with its size.
export const things = [
  ...BELTS.map((c) => [X(c), TOP(c) + 0.75, LINE, 0.55]),
  [X(EASEL), TOP(11) + 1.07, BACK, 0.72],
  [X(PLACE), TOP(PLACE) + 0.65, BACK, 0.65],
  [X(RACK), TOP(RACK) + 0.4, BACK, 0.5],
  [X(RACK), TOP(RACK) + 1.2, BACK, 0.5],
  [...PANE, 0.75],
  [X(STAIR.EARNED[1]), TOP(STAIR.EARNED[1]) + 1.3, FRONT, 0.9],
];
// How far above its step the line from a card ends, and how far in front: on the belt.
export const above = { s3: [HIGH + THICK / 2, LINE] };
