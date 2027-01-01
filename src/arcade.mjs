// The arcade: a tall cabinet with its panels of light, the desk with four square buttons, two wide ones and two knobs, and the screen on which the song runs towards whoever plays.
import * as T from "three";
import { ARCADE, arcade, cl, lineAt } from "./motion.mjs";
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
  SILVER = "#c3c6d2",
  STEEL = "#b4b7c6",
  BLACK = "#191922",
  // The light of this cabinet is green, and not yellow as everywhere else.
  LIME = "#b2ea2f",
  // What the colours mean in the game: the squares, the wide ones, the left knob and the right one.
  CHIP = "#cfd1da",
  SHINE = "#a9d8ff",
  ORANGE = "#f39a26",
  CYAN = "#2fb8f6",
  PINK = "#ff4f9a",
  { part, ...set } = scenery();
export const { root, grow } = set,
  // The blocks carry the cabinet, and most of them stay in sight.
  hides = /deck/,
  early = true,
  // Whoever has the square buttons begins.
  lead = 3;
// A lamp of its own, which can go on and off.
const lamp = (off, on, glow = on, much = 0.55) => {
    const m = new T.MeshStandardMaterial({
      color: off,
      roughness: 0.75,
      emissive: glow,
      emissiveIntensity: 0,
    });
    m.userData = { off: new T.Color(off), on: new T.Color(on), much };
    return m;
  },
  light = (m, v) => {
    const { off, on, much } = m.userData;
    m.color.lerpColors(off, on, v);
    m.emissiveIntensity = much * v;
  },
  green = () => lamp(OFF, LIME, "#8fdc10"),
  lights = {
    front: green(),
    wedges: [green(), green()],
    tops: green(),
    wings: [0, 1].map(() => [green(), green(), green()]),
    sign: green(),
  },
  // A flat piece with any outline, its back at 0. "less" makes it smaller all round.
  plate = (points, d, less = 0) => {
    const e = Math.min(0.04, d / 3);
    return new T.ExtrudeGeometry(
      new T.Shape(points.map((p) => new T.Vector2(...p))),
      {
        depth: d - 2 * e,
        bevelSize: e,
        bevelOffset: -e - less,
        bevelThickness: e,
        bevelSegments: 2,
      },
    ).translate(0, 0, e);
  },
  // The same on the other side.
  flip = (points, s) =>
    s < 0 ? points.map(([x, y]) => [-x, y]).reverse() : points,
  put = (g, c, to, at = [0, 0, 0]) => {
    const m = add(g, typeof c === "string" ? c : OFF, to);
    if (typeof c !== "string") m.material = c;
    m.position.set(...at);
    return m;
  },
  ring = (inner, outer, d) => {
    const s = new T.Shape().absarc(0, 0, outer, 0, 2 * PI);
    s.holes.push(new T.Path().absarc(0, 0, inner, 0, 2 * PI));
    return new T.ExtrudeGeometry(s, {
      depth: d - 0.06,
      bevelSize: 0.03,
      bevelOffset: -0.03,
      bevelThickness: 0.03,
      bevelSegments: 2,
      curveSegments: 24,
    }).translate(0, 0, 0.03);
  },
  // A speaker: its ring of light around a dark cone.
  speaker = (r, m, to, [x, y, z]) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    to.add(g);
    put(ring(0.72 * r, r, 0.12), m, g);
    for (const [q, d, c] of [
      [0.7, 0.05, BLACK],
      [0.28, 0.09, STEEL],
    ])
      put(new T.CylinderGeometry(q * r, q * r, d, 32).rotateX(PI / 2), c, g, [
        0,
        0,
        d / 2,
      ]);
  };
// ---- Below: the edges of the side walls, the plate for the feet, and the panel of light in the front.
for (const s of [-1, 1])
  for (const x of [1.61, 2.47])
    box(
      0.1,
      2.5,
      0.1,
      SILVER,
      [s * x, 1.27, 2.55],
      part(root, s * x, 1.27, 2.55),
    );
for (const x of [-1, 0, 1])
  box(1, 0.16, 0.94, SILVER, [x, 0.09, 2.04], part(root, x, 0.09, 2.04));
{
  const z = 1.53,
    to = part(root, 0, 1.3, z);
  put(
    plate(
      [
        [-1.36, 2.55],
        [-0.56, 0.2],
        [0.56, 0.2],
        [1.36, 2.55],
      ],
      0.08,
    ),
    SILVER,
    to,
    [0, 0, z],
  );
  put(
    plate(
      [
        [-0.63, 2.5],
        [-0.3, 0.96],
        [0.3, 0.96],
        [0.63, 2.5],
      ],
      0.08,
    ),
    BLACK,
    to,
    [0, 0, z + 0.05],
  );
  for (const s of [-1, 1])
    put(
      plate(
        flip(
          [
            [0.7, 2.5],
            [0.22, 0.26],
            [0.52, 0.26],
            [1.28, 2.5],
          ],
          s,
        ),
        0.12,
      ),
      lights.front,
      to,
      [0, 0, z + 0.05],
    );
  put(
    plate(
      [
        [-0.29, 0.88],
        [-0.16, 0.26],
        [0.16, 0.26],
        [0.29, 0.88],
      ],
      0.12,
    ),
    lights.front,
    to,
    [0, 0, z + 0.05],
  );
  speaker(0.4, lights.front, to, [0, 1.42, z + 0.12]);
}
// Its light falls on the floor in front of it, weaker and weaker.
const pool = new T.Mesh(
  new T.BufferGeometry(),
  thin(LIME, 0, { vertexColors: true }),
);
{
  const at = [],
    far = [];
  for (let i = 0; i < 24; i++) {
    const [a, b] = [i, i + 1].map((n) => (n / 24) * PI);
    at.push(0, 0, 0, cos(a), 0, sin(a), cos(b), 0, sin(b));
    for (const v of [1, 0, 0]) far.push(1, 1, 1, v);
  }
  pool.geometry
    .setAttribute("position", new T.Float32BufferAttribute(at, 3))
    .setAttribute("color", new T.Float32BufferAttribute(far, 4));
  pool.material.side = T.DoubleSide;
  pool.position.set(0, 0.02, 2.52);
  pool.scale.set(2.6, 1, 2.4);
  root.add(pool);
}
// ---- The desk. It slopes a little towards whoever plays, and juts out.
const WIDE = 3.14,
  EDGE = 2.98,
  high = (z) => 3.46 - 0.14 * z,
  SLOPE = Math.atan(0.14);
for (let i = 0; i < 5; i++) {
  const w = (2 * WIDE) / 5,
    x = (i - 2) * w,
    e = 0.05,
    s = new T.Shape();
  s.moveTo(-EDGE + e, 2.72);
  s.lineTo(-2.5, 2.5 + e);
  s.lineTo(0.5 - e, 2.5 + e);
  s.lineTo(0.5 - e, high(-0.5) - e);
  s.lineTo(-EDGE + e, high(EDGE) - e);
  const to = part(root, x, 3, 1.2);
  put(
    new T.ExtrudeGeometry(s, {
      depth: w - 2 * e - 0.025,
      bevelSize: e,
      bevelThickness: e,
      bevelSegments: 2,
    }).rotateY(PI / 2),
    DARK,
    to,
    [x - w / 2 + e, 0, 0],
  );
  box(w - 0.025, 0.12, 0.1, SILVER, [x, high(EDGE) - 0.07, EDGE], to);
}
for (const s of [-1, 1]) {
  const m = box(
    0.1,
    0.12,
    EDGE + 0.55,
    SILVER,
    [s * WIDE, high(1.22) - 0.07, 1.24],
    part(root, s * WIDE, 3.2, 1.2),
  );
  m.rotation.x = SLOPE;
}
// What lies on the desk, with its upper side as the floor.
const onDesk = ([x, z]) => {
    const to = part(root, x, high(z), z),
      flat = new T.Group();
    flat.position.set(x, high(z), z);
    flat.rotation.x = SLOPE;
    to.add(flat);
    return flat;
  },
  CAP = 0.2,
  { PRESS } = ARCADE,
  // A button that goes down and shines.
  button = (at, w, d, m, h = CAP) => {
    const to = onDesk(at),
      cap = new T.Group(),
      { on, much } = m.userData,
      // Its frame shines with it: that stays in sight when somebody stands on it.
      rim = lamp(SILVER, on, m.emissive, much);
    box(w + 0.18, 0.08, d + 0.18, SILVER, [0, 0.03, 0], to).material = rim;
    box(w + 0.06, 0.06, d + 0.06, BLACK, [0, 0.06, 0], to);
    to.add(cap);
    box(w, h, d, OFF, [0, h / 2, 0], cap).material = m;
    return { cap, m, rim };
  },
  squares = ARCADE.SQUARES.map((at) =>
    button(at, 0.62, 0.62, lamp(CHIP, SHINE, "#3f9bff", 0.75)),
  ),
  wides = ARCADE.WIDES.map((at) =>
    button(at, 1.3, 0.42, lamp(ORANGE, "#ff4a36", "#ff2c1c", 0.6)),
  ),
  start = button(
    ARCADE.START,
    0.34,
    0.26,
    lamp("#2450e0", "#57b4ff", "#2f8cff", 0.7),
    0.14,
  ),
  KNOB = 0.4,
  knobs = ARCADE.KNOBS.map((at, n) => {
    const to = onDesk(at),
      turn = new T.Group(),
      m = n
        ? lamp("#d8336f", PINK, "#ff2f80", 0.6)
        : lamp("#2f6fd6", CYAN, "#1f9dff", 0.6);
    bricks(0.3, 0.56, 0.1, 8, DARK, [0, 0, 0], to).material = m;
    to.add(turn);
    cyl(0.4, 0.38, KNOB - 0.1, STEEL, [0, KNOB / 2, 0], turn, 0, 12);
    cyl(0.38, 0.34, 0.06, SILVER, [0, KNOB - 0.02, 0], turn, 0, 36);
    // One can see how far it is turned: a hand that points away from whoever plays, out over the ring, and so goes to the same side as the line.
    box(0.15, 0.1, 0.62, WHITE, [0, 0.16, -0.43], turn);
    return { turn, m };
  });
// The two speakers at the ends of the desk, on silver wedges that face whoever plays.
for (const s of [-1, 1]) {
  const at = [s * 2.66, 4.34, 0.12],
    g = new T.Group();
  g.position.set(...at);
  g.rotation.set(-0.24, -s * 0.3, 0, "YXZ");
  part(root, ...at).add(g);
  put(
    plate(
      flip(
        [
          [-0.72, -0.96],
          [0.52, -0.96],
          [0.78, -0.5],
          [0.78, 1],
          [-0.4, 0.82],
          [-0.72, 0.4],
        ],
        s,
      ),
      0.42,
    ),
    SILVER,
    g,
    [0, 0, -0.42],
  );
  speaker(0.52, lights.wedges[(s + 1) / 2], g, [s * 0.07, 0.34, 0]);
}
// ---- The screen in its frame, and the slanted panel between it and the desk.
const SIDE = 1.44,
  LOW = 4.05,
  TOP = 8.3,
  GLASS = -0.34;
{
  const y = (LOW + TOP) / 2,
    tall = TOP - LOW,
    to = part(root, 0, y, GLASS);
  box(2 * SIDE + 0.5, tall + 0.4, 0.14, SILVER, [0, y, GLASS - 0.13], to);
  box(2 * SIDE, tall, 0.12, "#12143a", [0, y, GLASS - 0.06], to);
  for (const s of [-1, 1])
    box(0.2, tall + 0.36, 0.3, BLACK, [s * (SIDE + 0.08), y, GLASS - 0.02], to);
  for (const q of [LOW - 0.08, TOP + 0.08])
    box(2 * SIDE + 0.3, 0.2, 0.3, BLACK, [0, q, GLASS - 0.02], to);
  const under = new T.Group();
  under.position.set(0, 3.66, 0.02);
  under.rotation.x = -0.62;
  part(root, 0, 3.7, 0).add(under);
  put(
    plate(
      [
        [-1.72, -0.3],
        [1.72, -0.3],
        [1.5, 0.36],
        [-1.5, 0.36],
      ],
      0.16,
    ),
    SILVER,
    under,
    [0, 0, -0.14],
  );
  put(
    plate(
      [
        [-1.72, -0.3],
        [1.72, -0.3],
        [1.5, 0.36],
        [-1.5, 0.36],
      ],
      0.1,
      0.07,
    ),
    BLACK,
    under,
    [0, 0, -0.02],
  );
}
// ---- The wings of light beside it, narrow below and wide above, each of three panels.
for (const [n, s] of [-1, 1].entries()) {
  const LEVELS = [
      [3.98, 0, 0.36],
      [5, 0.18, 0.82],
      [6.1, 0.36, 1.26],
      [7.22, 0.54, 1.6],
    ],
    wing = new T.Group();
  wing.position.set(s * 1.74, 0, GLASS - 0.12);
  wing.rotation.y = -s * 0.22;
  part(root, s * 2.2, 5.5, GLASS).add(wing);
  put(
    plate(
      flip(
        [
          ...LEVELS.map(([y, , x]) => [x + 0.08, y]),
          ...LEVELS.map(([y, x]) => [x - 0.06, y]).reverse(),
        ].map(([x, y]) => [x, y < 4 ? y - 0.06 : y > 7 ? y + 0.06 : y]),
        s,
      ),
      0.14,
    ),
    SILVER,
    wing,
    [0, 0, -0.1],
  );
  lights.wings[n].forEach((m, i) => {
    const [[a, p, q], [b, u, v]] = [LEVELS[i], LEVELS[i + 1]];
    put(
      plate(
        flip(
          [
            [p, a + 0.03],
            [q, a + 0.03],
            [v - (i === 1 ? 0 : 0.03), b - 0.03],
            [u, b - 0.03],
          ],
          s,
        ),
        0.14,
      ),
      m,
      wing,
    );
  });
}
// ---- The speakers on top: each on a block, with a plate that ends in a tip.
for (const s of [-1, 1]) {
  const at = [s * 2.38, 7.72, -0.52],
    to = part(root, ...at),
    points = flip(
      [
        [-0.66, -0.52],
        [0.3, -0.52],
        [0.72, -0.1],
        [0.86, 1.02],
        [0.3, 0.66],
        [-0.66, 0.66],
      ],
      s,
    );
  put(plate(points, 0.14), SILVER, to, at);
  put(plate(points, 0.14, 0.06), DARK, to, [at[0], at[1], at[2] + 0.06]);
  speaker(0.42, lights.tops, to, [at[0] + s * 0.1, at[1], at[2] + 0.19]);
}
// ---- The sign: a shield, wider above than below, tipped forward. On it is only a note of music.
{
  const at = [0, 8.34, -0.1],
    g = new T.Group(),
    SHIELD = [
      [-1.62, -0.14],
      [1.62, -0.14],
      [1.98, 0.3],
      [2.5, 1.26],
      [2.36, 1.46],
      [1.72, 1.3],
      [-1.72, 1.3],
      [-2.36, 1.46],
      [-2.5, 1.26],
      [-1.98, 0.3],
    ];
  g.position.set(...at);
  g.rotation.x = 0.3;
  part(root, 0, 9, 0).add(g);
  put(plate(SHIELD, 0.3), DARK, g);
  // Only its edge is silver, or from above it looks like a roof.
  put(plate(SHIELD, 0.07), SILVER, g, [0, 0, 0.28]);
  put(plate(SHIELD, 0.14, 0.07), DARK, g, [0, 0, 0.26]);
  for (const s of [-1, 1])
    for (const points of [
      [
        [1.26, 1.14],
        [1.44, 0.9],
        [1.9, 0.84],
        [2.02, 0.56],
        [2.26, 1.26],
        [1.76, 1.14],
      ],
      [
        [0.42, 0],
        [1.5, 0],
        [1.84, 0.42],
        [1.5, 0.42],
        [1.3, 0.2],
        [0.42, 0.2],
      ],
    ])
      put(plate(flip(points, s), 0.1), lights.sign, g, [0, 0, 0.37]);
  const note = new T.Group();
  note.position.set(-0.04, 0.34, 0.37);
  g.add(note);
  for (const x of [-0.28, 0.28]) {
    put(
      new T.CylinderGeometry(0.17, 0.17, 0.1, 28)
        .rotateX(PI / 2)
        .scale(1.15, 0.9, 1),
      lights.sign,
      note,
      [x - 0.1, 0.06, 0.05],
    );
    box(0.09, 0.58, 0.1, OFF, [x + 0.05, 0.36, 0.05], note).material =
      lights.sign;
  }
  put(
    plate(
      [
        [-0.28, 0.54],
        [0.38, 0.66],
        [0.38, 0.84],
        [-0.28, 0.72],
      ],
      0.1,
    ),
    lights.sign,
    note,
  );
}
// ---- What is on the screen. All of it is one sheet of triangles that is drawn anew for every moment, the far things first.
const ROOM = 4200,
  at_ = new Float32Array(ROOM * 3),
  col = new Float32Array(ROOM * 4),
  sheet = new T.Mesh(
    new T.BufferGeometry()
      .setAttribute("position", new T.BufferAttribute(at_, 3))
      .setAttribute("color", new T.BufferAttribute(col, 4)),
    thin("#ffffff", 1, { vertexColors: true }),
  );
sheet.position.z = GLASS + 0.012;
sheet.frustumCulled = false;
root.add(sheet);
let used = 0,
  tilt = [1, 0];
const MIDDLE = 4.86,
  // The point all lanes run to, how wide everything is at the line, and how fast it gets smaller.
  FAR = 7.4,
  HALF = 1.33,
  SHRINK = 0.45,
  END = 16,
  TINTS = {},
  // A flat piece with straight edges. Its outline may not bend inwards.
  draw = (points, c, a = 1) => {
    const { r, g, b } = (TINTS[c] ??= new T.Color(c));
    for (let i = 2; i < points.length; i++)
      for (const [x, y] of [points[0], points[i - 1], points[i]]) {
        if (used >= ROOM) return;
        at_[used * 3] = x * tilt[0] - (y - MIDDLE) * tilt[1];
        at_[used * 3 + 1] = MIDDLE + x * tilt[1] + (y - MIDDLE) * tilt[0];
        col.set([r, g, b, a], used * 4);
        used++;
      }
  },
  // A place on the track: across it from -1 to 1, and how many beats away from the line.
  on = (x, n) => {
    const k = 1 / (1 + SHRINK * n);
    return [x * HALF * k, FAR - (FAR - MIDDLE) * k];
  },
  // A stretch of the track: from n to m beats away, and its edges there.
  band = (n, [a, b], m, [c, d], ...how) =>
    draw([on(a, n), on(b, n), on(d, m), on(c, m)], ...how),
  // A bar across some lanes: it gets thinner with the distance, but never as thin as the track makes it.
  bar = (a, b, n, c, thick, alpha = 1, in_ = 0) => {
    const k = 1 / (1 + SHRINK * n),
      [l, y] = on(a, n),
      [r] = on(b, n),
      h = (thick * k) / 2;
    draw(
      [
        [l + in_ * k, y - h],
        [r - in_ * k, y - h],
        [r - in_ * k, y + h],
        [l + in_ * k, y + h],
      ],
      c,
      alpha,
    );
  },
  round = (x, y, inner, outer, c, a) => {
    for (let i = 0; i < 28; i++) {
      const [p, q] = [i, i + 1].map((n) => (n / 28) * 2 * PI);
      draw(
        [
          [x + inner * cos(p), y + inner * sin(p)],
          [x + outer * cos(p), y + outer * sin(p)],
          [x + outer * cos(q), y + outer * sin(q)],
          [x + inner * cos(q), y + inner * sin(q)],
        ],
        c,
        a,
      );
    }
  },
  rect = (x, y, w, h, c, a = 1) =>
    draw(
      [
        [x - w / 2, y - h / 2],
        [x + w / 2, y - h / 2],
        [x + w / 2, y + h / 2],
        [x - w / 2, y + h / 2],
      ],
      c,
      a,
    ),
  // The strips of the knobs at both sides, and the four lanes between them.
  STRIP = 0.22,
  LANE = (2 - 2 * STRIP) / 4,
  lane = (n) => -1 + STRIP + LANE * n,
  // A line of a knob is as wide as its strip, and runs from strip to strip.
  across = (x) => x * (1 - STRIP / 2),
  FULL = [-1, 1],
  // What one sees when something is met: a ring of light that opens on the line, and the lane below it shines.
  flash = (x, w, k, c) => {
    if (k <= 0 || k >= 1) return;
    const a = 1 - k,
      q = HALF * x;
    rect(q, MIDDLE, w * HALF, 0.16, WHITE, a);
    round(q, MIDDLE, 0.12 + 0.22 * k, 0.2 + 0.24 * k, c, a);
  };
function play(s) {
  const { v, wake } = s,
    { TAPS, HOLD, LINES } = ARCADE,
    left = (n) => n - v;
  used = 0;
  tilt = [1, 0];
  rect(0, (LOW + TOP) / 2, 2 * SIDE, TOP - LOW, "#0d0f33");
  // Far away at the end of the track: something round, as in every one of its songs.
  round(0, FAR - 0.02, 0.34, 0.46, "#5b3fd0", 0.3 + 0.5 * wake);
  round(0, FAR - 0.02, 0, 0.26, "#37279a", 0.3 + 0.5 * wake);
  tilt = [cos(s.lean), sin(s.lean)];
  // Nearer than this it would be wider than the screen.
  const near = -0.16,
    full = (a, b, ...how) => band(near, [a, b], END, [a, b], ...how);
  full(-1, 1, "#07070f", 1);
  full(-1, -1 + STRIP, "#0c5a86", 0.35 + 0.4 * wake);
  full(1 - STRIP, 1, "#7c1450", 0.35 + 0.4 * wake);
  for (let n = 1; n < 4; n++)
    full(lane(n) - 0.008, lane(n) + 0.008, "#b9bccb", 0.3 + 0.5 * wake);
  for (const [s_, c] of [
    [-1, CYAN],
    [1, PINK],
  ])
    for (const x of [1, 1 - STRIP])
      full(s_ * x - 0.014, s_ * x + 0.014, c, 0.35 + 0.65 * wake);
  if (wake > 0) {
    // A thin line across at the beginning of every bar.
    for (const b of [-1, 3, 7])
      if (left(b) > 0 && left(b) < END)
        bar(-1, 1, left(b), "#c8cad6", 0.035, 0.8 * wake);
    // The long one. Its front waits at the line as long as it is held.
    const [from, to] = HOLD;
    if (v < to) {
      const held = v >= from,
        n = Math.max(0, left(from)),
        m = Math.min(END, left(to)),
        [a, b] = [lane(2) + 0.02, lane(4) - 0.02];
      if (n < END) {
        band(n, [a, b], m, [a, b], ORANGE, (held ? 0.9 : 0.62) * wake);
        for (const x of [a, b - 0.02])
          band(n, [x, x + 0.02], m, [x, x + 0.02], "#ffd9a0", wake);
        if (!held) bar(a, b, n, "#ffb548", 0.28, wake);
      }
    }
    for (const [l, b] of [...TAPS].reverse()) {
      const n = left(b);
      if (n <= 0 || n > END) continue;
      bar(lane(l), lane(l + 1), n, "#8b8ea3", 0.32, wake, 0.01);
      bar(lane(l), lane(l + 1), n, WHITE, 0.24, wake, 0.035);
    }
    // The lines of the knobs, piece by piece. Where one goes across at once, that piece lies flat.
    LINES.forEach((points, k) => {
      const c = k ? PINK : CYAN,
        w = STRIP / 2;
      for (let i = points.length - 1; i > 0; i--) {
        const [[a, x], [b, y]] = [points[i - 1], points[i]];
        if (left(b) <= 0 || left(a) > END) continue;
        const n = Math.max(0, left(a)),
          m = Math.min(END, left(b)),
          at_once = x !== y && b - a < 0.3,
          [p, q] = at_once
            ? [FULL, FULL]
            : [n, m].map((d) => {
                const X = across(lineAt(points, v + d));
                return [X - w, X + w];
              });
        band(n, p, m, q, c, wake);
        // It has a thickness of its own, so that one sees it from far away.
        for (const [d, e] of [
          [n, p],
          [m, q],
        ])
          bar(...e, d, c, at_once ? 0.2 : 0.14, wake);
        // Its middle is brighter, so that one sees it over the lanes.
        if (!at_once)
          band(
            n,
            [p[0] + w * 0.75, p[1] - w * 0.75],
            m,
            [q[0] + w * 0.75, q[1] - w * 0.75],
            WHITE,
            0.4 * wake,
          );
      }
    });
  }
  // The controls once more, at the lower edge.
  rect(0, 4.3, 2 * SIDE, 0.62, "#171a2b");
  rect(0, 4.6, 2 * SIDE, 0.03, "#4c5068");
  s.squares.forEach((d, n) =>
    rect(
      HALF * (lane(n) + LANE / 2),
      4.44,
      0.34,
      0.18,
      d > 0.5 ? "#57b4ff" : "#a5a8b8",
    ),
  );
  s.wides.forEach((d, n) =>
    rect(
      (n - 0.5) * 2 * HALF * LANE,
      4.22,
      0.7,
      0.12,
      d > 0.5 ? "#ff4a36" : ORANGE,
    ),
  );
  // The line where everything has to be met.
  rect(0, MIDDLE, 2 * SIDE - 0.06, 0.17, "#ff9d5c", 0.25 + 0.2 * wake);
  rect(0, MIDDLE, 2 * SIDE - 0.06, 0.065, "#fff1dc", 0.5 + 0.5 * wake);
  for (const [x, c] of [
    [-1, CYAN],
    [1, PINK],
  ])
    rect(x * 1.29, 4.72, 0.24, 0.3, c);
  // What has just been met shines there.
  for (const [l, b] of TAPS)
    flash(lane(l) + LANE / 2, LANE, (v - b) / 0.8, LIME);
  // So does the jump of the second knob, where it lands.
  flash(across(-1), STRIP, (v - LINES[1][2][0]) / 0.8, LIME);
  if (v > HOLD[0]) {
    const k = cl((v - HOLD[1]) / 0.6);
    if (k < 1) {
      rect(HALF * LANE, MIDDLE, 2 * LANE * HALF, 0.2, "#fff1b8", 1 - k);
      round(HALF * LANE, MIDDLE, 0.24 + 0.2 * k, 0.33 + 0.2 * k, LIME, 1 - k);
    }
  }
  // The pointer of each knob: it stands on the line as long as there is something to follow.
  LINES.forEach((points, k) => {
    const [from] = points[0],
      [to] = points.at(-1),
      a = cl((v - from + 0.1) / 0.15) * (1 - cl((v - to) / 0.2)) * wake;
    if (a <= 0) return;
    const x = HALF * across(s.at[k]),
      c = k ? PINK : CYAN,
      busy = v > from && v < to;
    // It glows there as long as the knob follows.
    if (busy) {
      for (const r of [0.44, 0.34, 0.24]) round(x, MIDDLE, 0, r, c, 0.28 * a);
      rect(x, MIDDLE, STRIP * HALF, 0.2, WHITE, 0.9 * a);
    }
    draw(
      [
        [x - 0.19, MIDDLE - 0.17],
        [x + 0.19, MIDDLE - 0.17],
        [x, MIDDLE + 0.2],
      ],
      WHITE,
      a,
    );
    draw(
      [
        [x - 0.12, MIDDLE - 0.13],
        [x + 0.12, MIDDLE - 0.13],
        [x, MIDDLE + 0.11],
      ],
      c,
      a,
    );
  });
  const g = sheet.geometry;
  g.setDrawRange(0, used);
  g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
}
// ---- The whole picture at one moment of the song.
export function show(t, { k }) {
  const s = arcade(t),
    { front, wedges, tops, wings, sign } = s.lights;
  const press = ({ cap, m, rim }, d, deep = PRESS) => {
    cap.position.y = -deep * d;
    light(m, d);
    light(rim, d);
  };
  squares.forEach((b, n) => press(b, s.squares[n]));
  wides.forEach((b, n) => press(b, s.wides[n]));
  press(start, s.start, 0.05);
  knobs.forEach(({ turn, m }, n) => {
    turn.rotation.y = s.turns[n];
    const points = ARCADE.LINES[n];
    light(
      m,
      cl((s.v - points[0][0]) / 0.1) * (1 - cl((s.v - points.at(-1)[0]) / 0.2)),
    );
  });
  light(lights.front, front);
  pool.material.opacity = 0.5 * front;
  light(lights.tops, tops);
  light(lights.sign, sign);
  wedges.forEach((v, n) => light(lights.wedges[n], v));
  wings.forEach((all, n) =>
    all.forEach((v, i) => light(lights.wings[n][i], v)),
  );
  sheet.visible = k > 0.85;
  play(s);
}
// How much light each part of the cabinet gives, for whoever checks it.
export const lit = () =>
  [
    lights.front,
    lights.wedges[1],
    lights.wedges[0],
    ...lights.wings[1],
    lights.tops,
    ...lights.wings[0],
    lights.sign,
  ].map((m) => m.emissiveIntensity / m.userData.much);
// Alone the blocks show in colours what they are. Under the pieces they are the body of the cabinet.
export const tint = (tag) => (/sign|screen|panel/.test(tag) ? [DARK, 0] : null);
// Every note that is met, and the start button.
export const beats = (t) => {
  const { v } = arcade(t),
    { TAPS, HOLD, LINES, BEGIN } = ARCADE;
  return [
    BEGIN,
    ...TAPS.map(([, b]) => b),
    HOLD[0],
    LINES[0][1][0],
    LINES[1][1][0],
  ].filter((b) => v >= b).length;
};
// ---- What each robot does. Together they are the two hands of one player.
const YOU = -0.22;
export function parts(t) {
  const s = arcade(t),
    { done } = s,
    wave = done > 0.5,
    // From the screen to the visitor.
    round_ = (from, to) => from + (to - from) * done,
    onKnob = (n) => {
      const [x, z] = ARCADE.KNOBS[n],
        // The hands go along with it.
        busy = Math.sin(PI * cl(Math.abs(s.turns[n]) / ARCADE.TURN));
      return {
        at: [x, high(z) + KNOB + 0.02, z],
        yaw: round_(PI + s.turns[n], n ? 2 * PI + YOU : YOU),
        turns: true,
        foot: [0, 0],
        by: [x, 4.6],
        soon: 8,
        snug: done > 0,
        reach: 0.5 * busy,
        wave,
      };
    },
    // On a button somebody stands as high as that is, and beside it on the desk.
    jumps = ({ x, z, up }, all, to, lift) => {
      const on_ = Math.max(
        ...all.map(
          ([[a, b], w, d]) =>
            cl((w - Math.abs(x - a)) / 0.1) * cl((d - Math.abs(z - b)) / 0.1),
        ),
      );
      return {
        at: [x, high(z) + CAP * on_ - lift + up, z],
        yaw: round_(PI, to),
        turns: done > 0,
        foot: [0, 0],
        by: [x, 4.6],
        soon: 8,
        // The screen is right behind them when they turn to the visitor.
        snug: done > 0,
        reach: cl(3 * up),
        wave,
      };
    },
    pushed = (all) => PRESS * Math.max(...all);
  return [
    onKnob(1),
    jumps(
      s.holder,
      ARCADE.WIDES.map((at) => [at, 0.75, 0.34]),
      2 * PI + YOU,
      pushed(s.wides),
    ),
    onKnob(0),
    jumps(
      s.jumper,
      [
        ...ARCADE.SQUARES.map((at) => [at, 0.45, 0.45]),
        [ARCADE.START, 0.3, 0.26],
      ],
      YOU,
      pushed(s.squares),
    ),
  ];
}
// The floor it covers, for whoever walks about.
export const ground = [];
for (let x = -2.1; x < 2.2; x += 0.7)
  for (let z = -1.4; z < 2.6; z += 0.66)
    ground.push([
      [x, 0.5, z],
      [0, 0, 0, 1],
    ]);
// What has to be in the picture from the first moment to the last.
export const seen = [
  ...[-1, 1].flatMap((s) => [
    [s * WIDE, 3, EDGE],
    [s * WIDE, 4.6, 0],
    [s * 2.7, 7.8, -0.3],
    [s * 2.3, 9.5, 0.3],
    [s * 2.04, 0.2, 2.4],
  ]),
].map((p) => [p, [0, 0, 0, 1]]);
