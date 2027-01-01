// The padlocks: a round shackle over the blocks of each, the frame of the scan, the cracks in what is faulty, and what the four robots do.
import * as T from "three";
import { RAISED, cl, locks, sm } from "./motion.mjs";
import { DARK, GLOW, OFF, ON, add, box, cyl, scenery } from "./kit.mjs";
const { PI } = Math,
  STEEL = "#dfe2ea",
  { part, ...set } = scenery();
export const { root, grow } = set,
  hides = /shackle/;
// ---- The shackles: half a ring on two straight legs, bent out of five pieces. One leg stays in the body when it is open, the other one comes out of its hole.
const AT = [-4, 0, 4],
  BACK = -0.5,
  BODY = 4,
  THICK = 0.4,
  WIDE = 1,
  MIDDLE = 4.5,
  // Where somebody can sit on it when it is shut.
  TOP = MIDDLE + WIDE + THICK,
  JOINT = 0.022,
  shackles = AT.map((x) => {
    const g = new T.Group(),
      to = part(g, x, BODY, BACK),
      bend = (from, long, r, c) => {
        const m = add(new T.TorusGeometry(WIDE, r, 18, 12, long), c, to);
        m.position.set(x, MIDDLE, BACK);
        m.rotation.z = from;
      };
    root.add(g);
    for (let n = 0; n < 5; n++)
      bend((n * PI) / 5 + JOINT, PI / 5 - 2 * JOINT, THICK, STEEL);
    // What shows in the joints.
    bend(0, PI, THICK - 0.05, DARK);
    for (const [dx, from] of [
      [-WIDE, 2.5],
      [WIDE, 3.55],
    ])
      // A joint below the ring, and the rest of the leg.
      for (const [r, low, high, c] of [
        [THICK, from, MIDDLE - JOINT, STEEL],
        [THICK - 0.05, from + 0.1, MIDDLE + 0.1, DARK],
      ])
        cyl(r, r, high - low, c, [x + dx, (low + high) / 2, BACK], to);
    cyl(
      0.44,
      0.44,
      0.02,
      DARK,
      [x + WIDE, BODY, BACK],
      part(root, x, BODY, BACK),
    );
    return g;
  });
// ---- The scan comes with the base. Around the place in front of the free one stands a frame that goes up around whatever is pushed there. Another one goes up around each padlock. Grey is off, and yellow is on.
const beam = new T.MeshStandardMaterial({
    color: OFF,
    roughness: 0.75,
    emissive: GLOW,
    emissiveIntensity: 0,
  }),
  [DIM, LIT] = [OFF, ON].map((c) => new T.Color(c)),
  bar = (w, h, d, at, to) => (box(w, h, d, OFF, at, to).material = beam),
  frame = new T.Group(),
  around = new T.Group();
{
  const W = 0.16,
    X = 0.6,
    Z = 1.1,
    to = part(root, 0, 0.5, Z);
  // Two rails on the front of the base, in which its legs go up.
  for (const x of [-X, X]) bar(W, 0.96, W, [x, 0.48, Z], to);
  to.add(frame);
  bar(2 * X + W, W, W, [0, 0.89, Z], frame);
  for (const x of [-X, X]) {
    bar(W, W, Z, [x, 0.89, Z / 2 + 0.02], frame);
    for (const z of [0.1, Z]) bar(W, 1.2, W, [x, 0.3, z], frame);
  }
  root.add(around);
  // No wider than the padlock, because changes wait on both sides of it.
  bar(2.96, W, 0.14, [0, 0.89, 0.09], around);
  for (const x of [-1.41, 1.41]) bar(0.14, 3.2, 0.14, [x, -0.63, 0.09], around);
}
// ---- A crack, over the upper edge of a block and down its front. The old one has been there for long: it is wide, and has faded with its block. The other one comes with a change.
const crack = ([x, y, z], c, wide, ...lines) => {
    const g = new T.Group(),
      to = part(g, x, y, z),
      line = (points, at) => {
        points.slice(1).forEach(([a, b], n) => {
          const [c_, d] = points[n],
            m = box(
              wide * (1 - 0.16 * n),
              Math.hypot(a - c_, b - d) + 0.06,
              // Deep enough to stay in sight when the block swells for a moment.
              0.09,
              c,
              [0, 0, 0],
              to,
            );
          at(m, (a + c_) / 2, (b + d) / 2);
          m.rotation.z = Math.atan2(c_ - a, b - d);
        });
      };
    root.add(g);
    for (const points of lines)
      line(points, (m, a, b) => m.position.set(x + a, y + b, z + 0.48));
    line(
      [
        [0.22, 0.47],
        [0.1, 0.2],
        [0.26, 0],
      ],
      (m, a, b) => {
        m.position.set(x + a, y + 0.48, z + b);
        m.rotation.order = "XZY";
        m.rotation.x = PI / 2;
      },
    );
    return g;
  },
  WAITS = [-2, 1.5, 0.5],
  // At the side, so that there is room for the sign.
  fresh = crack(WAITS, DARK, 0.075, [
    [0.22, 0.47],
    [0.4, 0.3],
    [0.31, 0.12],
    [0.43, -0.06],
    [0.37, -0.26],
  ]);
crack(
  [1, 2.5, BACK],
  "#6b6a78",
  0.12,
  [
    [0.22, 0.47],
    [0.3, 0.24],
    [0.06, 0.06],
    [0.18, -0.16],
    [0.02, -0.36],
  ],
  [
    [0.06, 0.06],
    [-0.16, 0.0],
    [-0.28, -0.14],
  ],
);
// One block of the base is needed elsewhere. It would be missed only in the joint in front of it.
box(0.98, 0.98, 0.98, "#f2ece0", [4, 0.5, BACK], part(root, 4, 0.5, BACK));
// ---- The whole picture at one moment of the story.
export function show(t) {
  const s = locks(t),
    n = Math.max(0, s.checks.findIndex(Boolean)),
    high = s.checks[n];
  shackles.forEach((g, n) => (g.position.y = s.up[n]));
  fresh.position.x = s.bad - WAITS[0];
  frame.position.y = 1.22 * s.scan;
  around.visible = high > 0;
  around.position.set(AT[n], 3.2 * high, 0);
  const on = cl(8 * (high + s.scan));
  beam.color.lerpColors(DIM, LIT, on);
  beam.emissiveIntensity = 0.45 * on;
}
// ---- What each robot does. Three get the shackles down. Then the one on the left brings a change and has to take it back, the one on the right brings another one, and the green one sends that in from the floor, where it hides nothing. The one in the middle has the best view.
const SIDE = PI / 2,
  // Half a block and half a robot.
  NEXT = 0.95,
  ROW = 0.5;
export function parts(t) {
  const s = locks(t),
    two = t.u[1],
    h = t.held[1],
    wave = two > 0.94,
    // On its shackle, and from there down to the row in front.
    seat = (n, [x, z], yaw, more) => {
      const k = s.down,
        high = TOP + s.up[n] + s.hop[n],
        gone = n === 1 ? 0 : k;
      return {
        at: [
          AT[n] + (x - AT[n]) * gone,
          // Up and over the edge first.
          n === 1 ? high : high + (1 - high) * k * k + 3.2 * k * (1 - k),
          BACK + (z - BACK) * gone,
        ],
        yaw: k > 0.1 ? yaw : 0.42,
        foot: [x, z],
        wave,
        ...more,
      };
    },
    held = (from, to) => 0.5 * sm(cl((h - from) / 0.06)) * +(two < to),
    // The fourth one: from its place on the floor to the middle, and with a run against the change.
    [x0, z0] = [2, 2.6],
    // A little to the right, which leaves the name of the other change its place.
    x = x0 + (0.4 - x0) * s.comes,
    z = z0 - 0.95 * s.runs;
  return [
    // They get up there from the open side: on the left are the words.
    seat(1, [0, BACK], 0.42, { from: [0.2, 2.8] }),
    seat(2, [s.good + NEXT + 0.8 * s.clear[1], ROW], two > 0.9 ? 0.42 : -SIDE, {
      from: [5, 2.8],
      reach: held(0.9, 0.53),
    }),
    {
      at: [x, 1.6 * s.hops * (1 - s.hops), z],
      yaw: s.comes === 0 ? 0.1 : s.comes < 1 ? -SIDE : two < 0.9 ? PI : 0.42,
      foot: [x, z],
      from: [x0, z0],
      reach:
        0.7 * sm(cl((two - 0.74) / 0.04)) * (1 - sm(cl((two - 0.86) / 0.04))),
      wave,
    },
    seat(0, [s.bad - NEXT - 0.7 * s.clear[0], ROW], two > 0.6 ? 0.42 : SIDE, {
      from: [-2.6, 2.8],
      reach: held(0.46, 0.51) * (1 - s.clear[0]),
    }),
  ];
}
// The floor it covers, for whoever walks about.
export const ground = [];
// What has to be in the picture from the first moment to the last.
export const seen = AT.map((x) => [
  [x, TOP + RAISED + 1.2, BACK],
  [0, 0, 0, 1],
]);
