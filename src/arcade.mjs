// The arcade: the desk with a knob and three buttons, the screen, and the notes that fall down to them.
import * as T from "three";
import { ARCADE, arcade, cl, sm } from "./motion.mjs";
import {
  DARK,
  GLOW,
  OFF,
  ON,
  WHITE,
  add,
  box,
  bricks,
  cyl,
  scenery,
} from "./kit.mjs";
const { PI, cos, sin } = Math,
  { LANES, LINE, TOP, NOTES } = ARCADE,
  LIGHT = "#7cc4ec",
  ORANGE = "#f4532e",
  NAVY = "#1c2459",
  CREAM = "#f2ece0",
  VIOLET = "#6a55ea",
  { part, ...set } = scenery();
export const { root, grow } = set,
  hides = /button|knob/,
  early = true;
// A lamp of its own, which can go on and off.
const lamp = (c) => {
    const m = new T.MeshStandardMaterial({
      color: c,
      roughness: 0.75,
      emissive: GLOW,
      emissiveIntensity: 0,
    });
    m.userData.off = new T.Color(c);
    return m;
  },
  LIT = new T.Color(ON),
  light = (m, v) => {
    m.color.lerpColors(m.userData.off, LIT, v);
    m.emissiveIntensity = 0.6 * v;
  };
// ---- The desk. It slopes towards whoever plays, and stands out a little on all sides.
const WIDE = 2.38,
  BACK = [-0.52, 3.72],
  EDGE = [1.86, 3.3],
  SLOPE = Math.atan2(BACK[1] - EDGE[1], EDGE[0] - BACK[0]),
  high = (z) => EDGE[1] + (EDGE[0] - z) * Math.tan(SLOPE);
for (let i = 0; i < 4; i++) {
  const w = WIDE / 2,
    x = (i - 1.5) * w,
    e = 0.05,
    s = new T.Shape();
  s.moveTo(-EDGE[0] + e, 3.06 + e);
  s.lineTo(-BACK[0] - e, 3.06 + e);
  s.lineTo(-BACK[0] - e, BACK[1] - e);
  s.lineTo(-EDGE[0] + e, EDGE[1] - e);
  add(
    new T.ExtrudeGeometry(s, {
      depth: w - 2 * e - 0.025,
      bevelSize: e,
      bevelThickness: e,
      bevelSegments: 2,
    }).rotateY(PI / 2),
    CREAM,
    part(root, x, 3.3, 0.7),
  ).position.x = x - w / 2 + e;
}
// Where somebody stands to play.
const DEPTH = 0.98,
  CAP = 0.2,
  // How far it goes down: never as far as the ring around it.
  PRESS = 0.1,
  // A wheel with a grip, for the knob and for its note.
  wheel = (r, h) => {
    const s = new T.Shape(),
      N = 60;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * 2 * PI,
        far = r - 0.03 + 0.035 * cl(1.6 * cos(a * 10) + 0.5);
      s[i ? "lineTo" : "moveTo"](far * cos(a), far * sin(a));
    }
    const e = Math.min(0.03, h / 4);
    return new T.ExtrudeGeometry(s, {
      depth: h - 2 * e,
      bevelSize: e,
      bevelOffset: -e,
      bevelThickness: e,
      bevelSegments: 2,
    }).translate(0, 0, e);
  },
  onDesk = (x) => {
    const to = part(root, x, high(DEPTH), DEPTH),
      flat = new T.Group();
    flat.position.set(x, high(DEPTH), DEPTH);
    flat.rotation.x = SLOPE;
    to.add(flat);
    return flat;
  },
  buttons = LANES.slice(1).map((x) => {
    const to = onDesk(x),
      cap = new T.Group(),
      m = lamp(LIGHT);
    bricks(0.3, 0.48, 0.06, 8, DARK, [0, 0, 0], to);
    to.add(cap);
    for (const [a, b, y] of [
      [0.39, 0.39, 0.07],
      [0.39, 0.34, 0.17],
    ])
      cyl(a, b, y > 0.1 ? 0.06 : 0.14, LIGHT, [0, y, 0], cap, 0, 32).material =
        m;
    return { cap, m };
  }),
  knob = new T.Group(),
  KNOB = 0.44;
{
  const to = onDesk(LANES[0]);
  cyl(0.56, 0.56, 0.06, DARK, [0, 0.03, 0], to, 0, 36);
  to.add(knob);
  add(wheel(0.52, KNOB - 0.08).rotateX(-PI / 2), ORANGE, knob).position.y =
    0.05;
  cyl(0.46, 0.42, 0.06, ORANGE, [0, KNOB - 0.03, 0], knob, 0, 36);
  // One can see how far it is turned: on the top, and down its side.
  box(0.13, 0.05, 0.46, WHITE, [0, KNOB, 0.2], knob);
  box(0.13, KNOB - 0.08, 0.06, WHITE, [0, KNOB / 2 + 0.03, 0.51], knob);
}
// ---- The screen: one calm surface in a dark frame, a lane for each of the four, and at the line the place where a note has to be.
const FRONT = -0.38;
{
  const to = part(root, 0, 5.4, FRONT),
    y = (3.72 + 7.1) / 2,
    tall = 7.1 - 3.72;
  const glass = box(4.2, tall - 0.1, 0.12, NAVY, [0, y, FRONT - 0.07], to);
  glass.material = new T.MeshStandardMaterial({
    color: NAVY,
    roughness: 0.75,
    emissive: NAVY,
    emissiveIntensity: 0.4,
  });
  for (const s of [-1, 1]) box(0.12, tall, 0.2, DARK, [s * 2.12, y, FRONT], to);
  box(4.2, 0.2, 0.34, DARK, [0, 7.0, FRONT + 0.02], to);
  for (const n of [0, 1, 2])
    box(
      0.05,
      tall - 0.24,
      0.03,
      "#3d4a96",
      [(LANES[n] + LANES[n + 1]) / 2, y, FRONT + 0.01],
      to,
    );
}
// The sides of the cabinet, from the desk to the top. They come forward where they hold the desk and the lamps, and stay back beside the screen.
for (const s of [-1, 1])
  [
    [3.5, 4.56, 0.42, -0.06],
    [4.56, 5.58, -0.06, -0.14],
    [5.58, 6.6, -0.14, -0.14],
    [6.6, 7.13, -0.14, 0.2],
    [7.13, 8.15, 0.56, 0.56],
  ].forEach(([low, high, a, b]) => {
    const e = 0.05,
      c = new T.Shape();
    c.moveTo(0.95 - e, low + e);
    c.lineTo(0.95 - e, high - e - 0.03);
    c.lineTo(-b + e, high - e - 0.03);
    c.lineTo(-a + e, low + e);
    add(
      new T.ExtrudeGeometry(c, {
        depth: 0.1,
        bevelSize: e,
        bevelThickness: e,
        bevelSegments: 2,
      })
        .translate(0, 0, -0.05)
        .rotateY(PI / 2),
      VIOLET,
      part(root, s * 2.26, (low + high) / 2, 0),
    ).position.x = s * 2.26;
  });
const goals = LANES.map((x) => {
  const m = add(
    new T.TorusGeometry(0.32, 0.05, 8, 36),
    OFF,
    part(root, x, LINE, FRONT),
  );
  m.position.set(x, LINE, FRONT + 0.05);
  m.material = lamp(OFF);
  return m;
});
// A note looks like the button or the knob it is meant for.
const notes = NOTES.map(([lane]) => {
  const g = new T.Group(),
    m = lamp(lane ? LIGHT : ORANGE),
    disc = lane
      ? new T.CylinderGeometry(0.24, 0.26, 0.1, 32).rotateX(PI / 2)
      : wheel(0.27, 0.1).translate(0, 0, -0.05);
  root.add(g);
  add(disc, OFF, g).material = m;
  if (!lane) box(0.09, 0.3, 0.05, WHITE, [0, -0.12, 0.06], g);
  g.children[0].castShadow = false;
  return { g, m };
});
// ---- The whole picture at one moment of the song.
export function show(t, { k }) {
  const s = arcade(t);
  buttons.forEach(({ cap, m }, n) => {
    cap.position.y = -PRESS * s.down[n + 1];
    const note = s.notes[n];
    light(m, note.met * (1 - note.gone));
  });
  knob.rotation.y = s.turn;
  goals.forEach(({ material, scale }, lane) => {
    const { met, gone } = s.notes.find((n) => n.lane === lane);
    light(material, met * (1 - gone));
    scale.setScalar(1 + 0.12 * met * (1 - gone));
  });
  notes.forEach(({ g, m }, n) => {
    const { lane, y, met, gone } = s.notes[n];
    g.visible = k > 0.95 && y < TOP && gone < 0.99;
    g.position.set(LANES[lane], y, FRONT + 0.07);
    // It grows out of the upper edge, and into nothing when it has been met.
    g.scale.setScalar(
      Math.max(0.01, sm(cl((TOP - y) / 0.3)) * (1 - gone) * (1 + 0.1 * met)),
    );
    if (!lane) g.rotation.z = s.turn;
    light(m, met);
  });
}
// The lamps on top: each goes on when the note of its lane has been met.
export const tint = (tag, [x], t) => {
  if (tag !== "sign") return null;
  const at = Math.round(x / 1.02 + 1.5),
    { met } = arcade(t).notes.find(({ lane }) => lane === at);
  return met > 0.5 ? [ON, 0.5] : [OFF, 0];
};
export const beats = (t) =>
  arcade(t).notes.reduce((n, { met }) => n + +(met > 0.5), 0);
// ---- What each robot does: one has the buttons, one the knob, and two are there to watch.
export function parts(t) {
  const s = arcade(t),
    { done } = s,
    wave = done > 0.5,
    y = high(DEPTH),
    // How much of a note they have just seen being met.
    joy = Math.max(...s.notes.map(({ met, gone }) => met * (1 - gone))),
    fan = (x, z, yaw) => ({
      at: [x, 0, z],
      yaw: yaw + (2 * PI - 0.35 - yaw) * done,
      turns: done > 0,
      foot: [x, z + 0.6 * done],
      reach: joy > 0.5 ? 1 : 0,
      soon: 1.2,
      wave,
    });
  return [
    fan(3.4, 2.3, PI + 0.7),
    fan(-1.2, 4.2, PI - 0.2),
    {
      at: [LANES[0], y + KNOB + 0.02, DEPTH],
      yaw: PI + s.turn,
      turns: true,
      foot: [0, 0],
      by: [LANES[0], 3.6],
      soon: 3.5,
      wave,
    },
    {
      at: [s.x, y + CAP - PRESS * Math.max(...s.down.slice(1)) + s.up, DEPTH],
      yaw: PI * (1 + 1.03 * done),
      turns: done > 0,
      foot: [0, 0],
      by: [LANES[2], 3.6],
      soon: 3.5,
      reach: cl(1.4 * sin(PI * cl(s.up))),
      wave,
    },
  ];
}
// The floor it covers, for whoever walks about.
export const ground = [];
for (let x = -2.1; x < 2.2; x += 0.7)
  for (let z = -1.4; z < 2; z += 0.68)
    ground.push([
      [x, 0.5, z],
      [0, 0, 0, 1],
    ]);
// What has to be in the picture from the first moment to the last.
export const seen = [
  [-WIDE, 3.1, EDGE[0]],
  [WIDE, 3.1, EDGE[0]],
  [-WIDE, 7.1, 0],
  [WIDE, 7.1, 0],
  [-1.7, 0, 4.2],
  [3.8, 0, 2.3],
].map((p) => [p, [0, 0, 0, 1]]);
