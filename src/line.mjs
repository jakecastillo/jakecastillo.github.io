// The belt with its gate, and beside it what is in production: an application that carries load, and the monitor that watches it.
import * as T from "three";
import { BELT, STAND, belt, cl, load, sm } from "./motion.mjs";
import { DARK, GLOW, OFF, ON, RED, add, box, cyl, scenery } from "./kit.mjs";
const { PI, sin } = Math,
  CREAM = "#f7f2e8",
  // The colour of the load it counts.
  YELLOW = "#ffc233",
  { part, ...set } = scenery();
export const { root, grow } = set,
  hides = /monitor/;
// ---- The monitor: a dark pane in a cream frame, like the lid of the laptop, turned to the visitor. It keeps what it has shown, a bar for every moment.
const AT = [2.25, -2.95],
  TURN = (28 * PI) / 180,
  screen = new T.Group(),
  FLOOR = 1.24,
  // How high one load is, and from where on it is too much.
  UNIT = 0.5,
  MOST = 2,
  bars = [];
{
  const [x, z] = AT,
    to = part(root, x, 1, z);
  screen.position.set(x, 0, z);
  screen.rotation.y = TURN;
  to.add(screen);
  box(2.36, 2.1, 0.5, CREAM, [0, 2.06, 0], screen);
  box(2.08, 1.82, 0.08, DARK, [0, 2.06, 0.24], screen);
  box(1.9, 0.035, 0.03, OFF, [0, FLOOR + UNIT * (MOST + 0.2), 0.28], screen);
  box(1.9, 0.05, 0.03, OFF, [0, FLOOR - 0.03, 0.29], screen);
  for (let n = 0; n < 8; n++) {
    const one = (c) => {
      const m = box(0.17, 1, 0.1, c, [0.236 * (n - 3.5), 0, 0.3], screen);
      m.castShadow = false;
      return m;
    };
    bars.push([one(YELLOW), one(RED)]);
  }
}
// ---- The alert: a round lamp on top of it, where it can be seen over everything.
const bulb = (() => {
  const [x, z] = AT,
    to = part(root, x, 3.11, z);
  cyl(0.34, 0.31, 0.12, DARK, [x, 3.16, z], to);
  const m = add(
    new T.SphereGeometry(0.26, 24, 10, 0, 2 * PI, 0, PI / 2),
    OFF,
    to,
  );
  m.scale.y = 1.25;
  m.position.set(x, 3.21, z);
  m.material = new T.MeshStandardMaterial({
    color: OFF,
    roughness: 0.75,
    emissive: GLOW,
    emissiveIntensity: 0,
  });
  return m;
})();
const [DIM, LIT] = [OFF, ON].map((c) => new T.Color(c));
// ---- The whole picture at one moment of the story.
export function show(t) {
  const s = load(t),
    put = (m, from, high) => {
      m.visible = high > 0.01;
      m.scale.y = Math.max(0.01, high);
      m.position.y = FLOOR + from + high / 2;
    };
  s.bars.forEach(([most, k], n) => {
    const high = most * k;
    put(bars[n][0], 0, UNIT * Math.min(MOST, high));
    put(bars[n][1], UNIT * MOST, UNIT * Math.max(0, high - MOST));
  });
  bulb.material.color.lerpColors(DIM, LIT, s.alarm);
  bulb.material.emissiveIntensity = 0.7 * s.alarm;
}
// ---- What each robot does. One looks after the belt, and brings back what has failed. The three others put the application to the test: one throws the load, one pushes the second application in, one brings it a part of the load.
const SIDE = PI / 2,
  between = (u, from, to) => sm(cl((u - from) / (to - from)));
export function parts(t) {
  const s = load(t),
    { hand } = s,
    two = t.u[1],
    h = t.held[1],
    { keeper } = belt(t),
    wave = two > 0.94,
    stands = ([x, y, z], yaw, more) => ({
      at: [x, y, z],
      yaw,
      foot: [x, z],
      wave,
      ...more,
    }),
    jump = 4 * s.leap * (1 - s.leap),
    // Up with the arms, and the block flies.
    throws = (k) => between(k, 0, 0.12) * (1 - between(k, 0.45, 0.75)),
    [first, second] = s.lands,
    [K, L] = keeper.at,
    [X, Z] = hand.at,
    // From the application to the back of the second one.
    behind = STAND.back + (STAND.z - STAND.back) * s.beside - 0.95;
  return [
    stands(
      [5.1 + 0.3 * jump ** 2, 2.45 * jump, STAND.z],
      two > 0.01 && two < 0.46 ? SIDE : 0.4,
      { reach: s.leap > 0 && s.leap < 1 ? 0.6 : 0 },
    ),
    stands([STAND.beside, 0, behind], 0.2, {
      reach:
        0.5 *
        between(h, 0.9, 1) *
        (1 - between(two, 0.22, 0.27) + between(two, 0.67, 0.72)) *
        (1 - between(two, 0.89, 0.92)),
    }),
    stands([K, 0, L], keeper.goes ? -SIDE : keeper.busy ? PI : 0.35, {
      reach: keeper.holds,
    }),
    stands(
      [X, 0.3 * (sin(PI * cl(first / 0.35)) + sin(PI * cl(second / 0.35))), Z],
      hand.goes
        ? SIDE
        : two > 0.59 && !hand.back
          ? PI
          : hand.back && two < 0.94
            ? -SIDE
            : two > 0.01
              ? 0.7
              : second > 0
                ? -SIDE + 0.3
                : h > 0
                  ? SIDE
                  : 0.7,
      {
        // Between the two blocks from the front.
        from: [3.7, 4.9],
        reach: Math.max(throws(first), throws(second), hand.holds),
      },
    ),
  ];
}
// The floor it covers, for whoever walks about.
export const ground = [];
// What has to be in the picture from the first moment to the last.
export const seen = [
  [STAND.x, 3.56, STAND.z],
  [STAND.beside + 0.7, 0.5, -0.6],
  [3.7, 0, 3.7],
  // Where a change is brought back.
  [BELT.start, 1.6, 1.62],
].map((p) => [p, [0, 0, 0, 1]]);
