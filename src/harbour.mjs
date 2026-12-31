// The lighthouse and the ship: the shaped pieces over their blocks, the light, the drawing and the checklist.
import * as T from "three";
import { aship, cl, harbour, sm } from "./motion.mjs";
const { PI, cos, sin } = Math,
  DARK = "#2b2b3a",
  BLUE = "#2440e0",
  WHITE = "#fffdf8",
  GREEN = "#1f9a86",
  MATS = {},
  // Within its group everything is where it belongs, and the group grows out of its own middle.
  part = (to, x, y, z) => {
    const out = new T.Group(),
      into = new T.Group();
    out.position.set(x, y, z);
    into.position.set(-x, -y, -z);
    out.add(into);
    to.add(out);
    grow.push(out);
    return into;
  };
export const root = new T.Group(),
  grow = [],
  hides = /band|gallery|glow|roof|boat/;
const ship = new T.Group();
root.add(ship);
const mat = (c, glow = 0) =>
    (MATS[c + glow] ??= new T.MeshStandardMaterial({
      color: c,
      roughness: 0.75,
      emissive: glow ? "#ffb020" : c,
      emissiveIntensity: glow,
    })),
  add = (g, c, to, glow = 0) => {
    const m = new T.Mesh(g, mat(c, glow));
    m.castShadow = m.receiveShadow = !glow;
    to.add(m);
    return m;
  },
  box = (w, h, d, c, [x, y, z], to) => {
    const e = Math.min(0.05, w / 4, h / 4, d / 4),
      s = new T.Shape();
    s.moveTo(-w / 2 + e, -h / 2 + e);
    s.lineTo(w / 2 - e, -h / 2 + e);
    s.lineTo(w / 2 - e, h / 2 - e);
    s.lineTo(-w / 2 + e, h / 2 - e);
    const m = add(
      new T.ExtrudeGeometry(s, {
        depth: d - 2 * e,
        bevelSize: e,
        bevelThickness: e,
        bevelSegments: 2,
      }).translate(0, 0, -d / 2 + e),
      c,
      to,
    );
    m.position.set(x, y, z);
    return m;
  },
  cyl = (r0, r1, h, c, [x, y, z], to, glow, n = 28) => {
    const m = add(new T.CylinderGeometry(r1, r0, h, n), c, to, glow);
    m.position.set(x, y, z);
    return m;
  };
// ---- The tower: rings of bricks that get narrower towards the top.
const [X, Z] = [-4.4, -1.6],
  RINGS = 5,
  FOOT = 1,
  TALL = 4.6,
  TOP = FOOT + TALL,
  wide = (y) => 1.05 + 0.6 * (1 - cl((y - FOOT) / TALL)) ** 1.5;
for (let k = 0; k < RINGS; k++) {
  const y0 = FOOT + (TALL / RINGS) * k,
    h = TALL / RINGS,
    n = 8,
    to = part(root, X, y0, Z);
  for (let i = 0; i < n; i++) {
    const s = new T.Shape(),
      gap = 0.03,
      e = 0.055,
      a = ((i + (k % 2) / 2) / n) * 2 * PI + gap,
      b = ((i + 1 + (k % 2) / 2) / n) * 2 * PI - gap;
    s.absarc(0, 0, 1 - e, a, b, false);
    s.absarc(0, 0, 0.72, b, a, true);
    const g = new T.ExtrudeGeometry(s, {
      depth: h - 2 * e - 0.03,
      bevelSize: e,
      bevelThickness: e,
      bevelSegments: 2,
      curveSegments: 7,
    });
    g.rotateX(-PI / 2).translate(0, e, 0);
    const p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const f = wide(y0 + p.getY(j));
      p.setXYZ(j, p.getX(j) * f, p.getY(j), p.getZ(j) * f);
    }
    add(g, k % 2 ? BLUE : "#f7f2e8", to).position.set(X, y0, Z);
  }
  // What shows in the joints.
  cyl(
    wide(y0) - 0.09,
    wide(y0 + h) - 0.09,
    h,
    "#7f83a0",
    [X, y0 + h / 2, Z],
    to,
  );
}
const rail = part(root, X, TOP, Z);
cyl(1.08, 1.5, 0.28, DARK, [X, TOP + 0.12, Z], rail);
cyl(1.5, 1.5, 0.13, DARK, [X, TOP + 0.32, Z], rail);
for (let i = 0; i < 12; i++) {
  const a = ((i + 0.5) / 12) * 2 * PI;
  box(
    0.08,
    0.46,
    0.08,
    DARK,
    [X + 1.4 * cos(a), TOP + 0.6, Z + 1.4 * sin(a)],
    rail,
  );
}
{
  const m = add(new T.TorusGeometry(1.4, 0.05, 8, 40), DARK, rail);
  m.rotation.x = PI / 2;
  m.position.set(X, TOP + 0.84, Z);
}
// The lamp room, all glass, and the dome with its ball.
const lantern = part(root, X, TOP + 0.4, Z),
  dome = part(root, X, TOP + 1.8, Z),
  LAMP = [X, TOP + 1.3, Z];
cyl(0.84, 0.84, 1.35, "#ffd84d", [X, TOP + 1.05, Z], lantern, 0.32);
for (let i = 0; i < 8; i++) {
  const a = ((i + 0.5) / 8) * 2 * PI;
  box(
    0.09,
    1.4,
    0.09,
    DARK,
    [X + 0.87 * cos(a), TOP + 1.08, Z + 0.87 * sin(a)],
    lantern,
  );
}
cyl(1.1, 1.1, 0.15, DARK, [X, TOP + 1.82, Z], dome);
for (let i = 0; i < 8; i++) {
  const m = add(
    new T.SphereGeometry(
      1,
      6,
      10,
      (i / 8) * 2 * PI + 0.03,
      PI / 4 - 0.06,
      0,
      PI / 2,
    ),
    BLUE,
    dome,
  );
  m.scale.y = 0.74;
  m.position.set(X, TOP + 1.88, Z);
}
{
  const m = add(
    new T.SphereGeometry(0.965, 24, 10, 0, 2 * PI, 0, PI / 2),
    "#16245f",
    dome,
  );
  m.scale.y = 0.74;
  m.position.set(X, TOP + 1.88, Z);
  add(new T.SphereGeometry(0.16, 14, 10), DARK, dome).position.set(
    X,
    TOP + 2.74,
    Z,
  );
}
// A door and a window, towards the visitor.
const face = 0.35,
  onWall = (y, out = 0) => [
    X + (wide(y) + out) * sin(face),
    y,
    Z + (wide(y) + out) * cos(face),
  ];
{
  const m = box(
    0.66,
    1.1,
    0.16,
    DARK,
    onWall(1.6, -0.02),
    part(root, ...onWall(1.6)),
  );
  m.rotation.set(-0.12, face, 0, "YXZ");
}
// ---- The ship. Its hull is drawn from the side and from above, in panels with a joint between them.
const LONG = [-1.84, 4.05],
  MID = 1.03,
  half = (x) => {
    const u = (x - LONG[0]) / (LONG[1] - LONG[0]);
    return u < 0.12
      ? 0.86 + 0.24 * sin((u / 0.12) * (PI / 2))
      : u < 0.55
        ? 1.1
        : 1.1 * Math.max(0, cos(((u - 0.55) / 0.45) * (PI / 2))) ** 0.75;
  },
  deck = (x) => 1.02 + 0.62 * cl((x - 1.9) / 2.15) ** 1.6,
  hull = part(ship, 1.03, 0, MID);
{
  const edge = (x, v, s, out) => [
      x - (1 - v) * 0.5 * cl((x - 2.6) / 1.4),
      deck(x) * v,
      MID + s * Math.max(0.015, (half(x) + out) * (0.84 + 0.16 * v)),
    ],
    // One stretch of the side, from "a" to "b" along it and from "lo" to "up".
    skin = (a, b, lo, up, c, out) => {
      const at = [],
        n = Math.max(2, Math.round((b - a) / 0.11)),
        quad = (p, q, r, s) => at.push(...p, ...q, ...r, ...q, ...s, ...r),
        x = (i) => a + ((b - a) * i) / n;
      for (let i = 0; i < n; i++) {
        const [p, q] = [x(i), x(i + 1)];
        quad(
          edge(p, lo, 1, out),
          edge(q, lo, 1, out),
          edge(p, up, 1, out),
          edge(q, up, 1, out),
        );
        quad(
          edge(q, lo, -1, out),
          edge(p, lo, -1, out),
          edge(q, up, -1, out),
          edge(p, up, -1, out),
        );
        quad(
          edge(p, up, 1, out),
          edge(q, up, 1, out),
          edge(p, up, -1, out),
          edge(q, up, -1, out),
        );
      }
      if (a < LONG[0] + 0.1)
        quad(
          edge(a, lo, -1, out),
          edge(a, lo, 1, out),
          edge(a, up, -1, out),
          edge(a, up, 1, out),
        );
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
      g.computeVertexNormals();
      add(g, c, hull);
    },
    row = (n, lo, up, c, out, late) => {
      const long = (LONG[1] - LONG[0]) / n;
      for (let i = 0; i <= n; i++) {
        const a = Math.max(LONG[0], LONG[0] + (i - late) * long + 0.022),
          b = Math.min(LONG[1], LONG[0] + (i + 1 - late) * long - 0.022);
        if (b > a + 0.05) skin(a, b, lo, up, c, out);
      }
    };
  skin(LONG[0] + 0.04, LONG[1], 0, 0.98, "#0f5f53", -0.035);
  row(6, 0, 0.39, "#1a8a78", 0, 0);
  row(6, 0.42, 0.77, GREEN, 0.01, 0.5);
  row(4, 0.79, 1, WHITE, 0.07, 0);
  for (const x of [-1.1, -0.1, 0.9])
    cyl(0.16, 0.16, 0.1, DARK, [x, 0.6, MID + 1.06], hull).rotation.x = PI / 2;
}
// The wheelhouse stands on the quay first. It has windows, a roof, a funnel and a mast with a lamp of its own.
const house = new T.Group(),
  cabin = part(house, -0.28, 1.5, MID);
ship.add(house);
for (const [w, h, d, c, p] of [
  [0.62, 0.42, 0.08, DARK, [-0.28, 2.64, MID + 1.01]],
  [0.08, 0.42, 1.5, DARK, [0.23, 2.64, MID]],
  [1.35, 0.14, 2.3, DARK, [-0.28, 3.12, MID]],
])
  box(w, h, d, c, p, cabin);
cyl(0.36, 0.33, 1.1, "#f4532e", [-1.31, 2.55, MID], cabin);
cyl(0.345, 0.34, 0.24, WHITE, [-1.31, 2.82, MID], cabin);
cyl(0.05, 0.05, 0.9, DARK, [-0.29, 3.6, MID], cabin, 0, 8);
const own = add(new T.SphereGeometry(0.17, 14, 10), "#fff0b0", cabin);
own.material = new T.MeshStandardMaterial({
  color: "#8d8a99",
  emissive: "#ffb020",
  emissiveIntensity: 0,
});
own.position.set(-0.29, 4.1, MID);
const UNLIT = new T.Color("#8d8a99"),
  LIT = new T.Color("#ffd84d");
// ---- The rocks, right where the ship would go.
{
  const g = new T.IcosahedronGeometry(1, 1).toNonIndexed(),
    to = part(root, 5.7, 0, 1.1);
  g.computeVertexNormals();
  for (const [x, z, s, y] of [
    [5.6, 1.3, 0.62, 0.72],
    [6.1, 0.8, 0.42, 0.44],
  ]) {
    const m = add(g, "#4a4a5c", to);
    m.scale.set(s, y, s);
    m.position.set(x, 0.12, z);
  }
}
const thin = (c, opacity, more) =>
  new T.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity,
    depthWrite: false,
    ...more,
  });
// ---- Foam where the ship meets the water, and what it leaves behind.
const RIBS = 16,
  foam = new T.Mesh(new T.BufferGeometry(), thin("#ffffff", 0.55)),
  wake = new T.Mesh(
    new T.BufferGeometry(),
    thin("#ffffff", 1, { vertexColors: true, side: T.DoubleSide }),
  );
{
  const s = new T.Shape(),
    n = 40,
    side = (k, i) => {
      const x = LONG[0] + ((LONG[1] - LONG[0]) * i) / n;
      return [
        x - 0.5 * cl((x - 2.6) / 1.4) + (i ? (i === n ? 0.16 : 0) : -0.12),
        k * (half(x) * 0.84 + 0.13),
      ];
    };
  for (let i = 0; i <= n; i++) s[i ? "lineTo" : "moveTo"](...side(-1, i));
  for (let i = n; i >= 0; i--) s.lineTo(...side(1, i));
  foam.geometry = new T.ShapeGeometry(s)
    .rotateX(-PI / 2)
    .translate(0, 0.012, MID);
  ship.add(foam);
  root.add(wake);
  wake.geometry.setAttribute(
    "position",
    new T.BufferAttribute(new Float32Array(6 * (RIBS + 1)), 3),
  );
  wake.geometry.setAttribute(
    "color",
    new T.BufferAttribute(new Float32Array(8 * (RIBS + 1)).fill(1), 4),
  );
  wake.geometry.setIndex(
    Array.from({ length: RIBS }, (_, i) =>
      [0, 1, 2, 2, 1, 3].map((v) => 2 * i + v),
    ).flat(),
  );
}
// ---- Light: a see-through beam from the glass, and the pool where it lands.
const ROUND = 40,
  beam = new T.Mesh(
    new T.BufferGeometry(),
    thin("#ffffff", 1, { vertexColors: true, side: T.DoubleSide }),
  ),
  pool = new T.Mesh(
    new T.CircleGeometry(1, 40).rotateX(-PI / 2),
    thin("#fff1a0", 1, { vertexColors: true }),
  );
{
  // Soft at its edge.
  const p = pool.geometry.attributes.position,
    c = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) c.set([1, 1, 1, i ? 0.25 : 1], i * 4);
  pool.geometry.setAttribute("color", new T.BufferAttribute(c, 4));
  const at = new Float32Array(ROUND * 18),
    col = new Float32Array(ROUND * 24);
  for (let i = 0; i < ROUND; i++)
    [0.6, 0.14, 0.6, 0.6, 0.14, 0.14].forEach((a, j) =>
      col.set([1, 0.93, 0.58, a], (i * 6 + j) * 4),
    );
  beam.geometry.setAttribute("position", new T.BufferAttribute(at, 3));
  beam.geometry.setAttribute("color", new T.BufferAttribute(col, 4));
  beam.frustumCulled = wake.frustumCulled = false;
  beam.renderOrder = 2;
  root.add(beam, pool);
}
function shine([x, y, z], r, k) {
  const p = beam.geometry.attributes.position,
    far = Math.hypot(x - X, z - Z),
    [dx, dz] = [(x - X) / far, (z - Z) / far],
    // Two rings: a small one at the glass, upright, and one where it lands.
    near = (i) => {
      const a = (i / ROUND) * 2 * PI;
      return [
        X + dx * 0.86 - dz * 0.34 * cos(a),
        LAMP[1] + 0.34 * sin(a),
        Z + dz * 0.86 + dx * 0.34 * cos(a),
      ];
    },
    land = (i) => {
      const a = (i / ROUND) * 2 * PI;
      return [
        x - dz * r * cos(a) + dx * r * sin(a),
        y,
        z + dx * r * cos(a) + dz * r * sin(a),
      ];
    };
  for (let i = 0; i < ROUND; i++)
    [near(i), land(i), near(i + 1), near(i + 1), land(i), land(i + 1)].forEach(
      (q, j) => p.setXYZ(i * 6 + j, ...q),
    );
  p.needsUpdate = true;
  beam.material.opacity = k;
  pool.material.opacity = 0.85 * k;
  pool.position.set(x, y + 0.02, z);
  pool.scale.set(r, 1, r);
}
// ---- The drawing of the wheelhouse, made of light, right where it goes: each line is gone as soon as the real thing is there.
const lines = [],
  ink = thin("#fff6c4", 0.95),
  line = (a, b) => {
    const m = new T.Mesh(
      new T.BoxGeometry(...[0, 1, 2].map((n) => Math.abs(b[n] - a[n]) + 0.12)),
      ink,
    );
    m.position.set(...[0, 1, 2].map((n) => (a[n] + b[n]) / 2));
    ship.add(m);
    lines.push(m);
  };
{
  const [L, M, R] = [-1.81, -0.79, 0.23],
    [l, r] = [-0.955, 0.395];
  for (const z of [MID - 1.02, MID + 1.02]) {
    line([L, 1.08, z], [R, 1.08, z]);
    line([L, 2.05, z], [M, 2.05, z]);
    for (const [x, lo, up] of [
      [L, 1.08, 2.05],
      [M, 2.05, 3.05],
      [R, 1.08, 3.05],
    ])
      line([x, lo, z], [x, up, z]);
  }
  for (const [x, y] of [
    [L, 1.08],
    [R, 1.08],
    [L, 2.05],
  ])
    line([x, y, MID - 1.02], [x, y, MID + 1.02]);
  for (const x of [l, r]) line([x, 3.12, MID - 1.15], [x, 3.12, MID + 1.15]);
  for (const z of [-1.15, 1.15]) line([l, 3.12, MID + z], [r, 3.12, MID + z]);
  for (const [dx, dz] of [
    [-0.3, 0],
    [0.3, 0],
    [0, 0.3],
  ])
    line([-1.31 + dx, 2.05, MID + dz], [-1.31 + dx, 3.05, MID + dz]);
  const ring = new T.Mesh(
    new T.TorusGeometry(0.33, 0.06, 6, 24).rotateX(PI / 2),
    ink,
  );
  ring.position.set(-1.31, 3.08, MID);
  line([-0.29, 3.12, MID], [-0.29, 3.95, MID]);
  const ball = new T.Mesh(new T.SphereGeometry(0.17, 12, 8), ink);
  ball.position.set(-0.29, 4.1, MID);
  ship.add(ring, ball);
  lines.push(ring, ball);
  lines.sort((a, b) => a.position.x - b.position.x);
}
// ---- The checklist, which rolls down the tower. Three points: wheelhouse, load, lamp.
const list = new T.Group(),
  ticks = [];
root.add(list);
{
  list.position.set(X + 1.42 * sin(face), TOP - 0.25, Z + 1.42 * cos(face));
  list.rotation.set(-0.1, face, 0, "YXZ");
  box(1.66, 3.3, 0.06, DARK, [0, -1.65, -0.02], list);
  box(1.56, 3.2, 0.08, WHITE, [0, -1.65, 0.01], list);
  for (const [k, y] of [-0.72, -1.68, -2.64].entries()) {
    box(0.7, 0.7, 0.06, DARK, [-0.34, y, 0.05], list);
    box(0.5, 0.5, 0.06, WHITE, [-0.34, y, 0.07], list);
    box(0.46, 0.13, 0.05, "#6d6a80", [0.42, y + 0.13, 0.05], list);
    box(0.34, 0.13, 0.05, "#6d6a80", [0.36, y - 0.13, 0.05], list);
    const t = new T.Group();
    t.position.set(-0.3, y + 0.05, 0.13);
    list.add(t);
    box(0.17, 0.4, 0.09, GREEN, [-0.16, -0.08, 0], t).rotation.z = 0.75;
    box(0.17, 0.82, 0.09, GREEN, [0.13, 0.08, 0], t).rotation.z = -0.62;
    ticks[k] = t;
  }
  box(
    1.84,
    0.16,
    0.18,
    DARK,
    [X + 1.42 * sin(face), TOP - 0.2, Z + 1.42 * cos(face)],
    rail,
  ).rotation.y = face;
}
// ---- The whole picture at one moment of the story.
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k),
  // Four numbers: where the light lands, and how wide.
  aims = (h) => [
    [5.9, 0.03, -2.9, 1],
    [-0.79, 1.05, MID, 1.15],
    [-0.28, 3.2, MID, 0.75],
    [2.05, 2.05, 1.7, 0.6],
    [-0.29, 4.1, MID, 0.3],
    [...aship(h.ahead, [5.25, 0.03, MID]), 1],
  ];
export function show(t, { k, time, still, bob }) {
  const h = harbour(t),
    afloat = sm(h.sail),
    [cx, , cz] = aship(h.sail, [0, 0, 0]);
  ship.position.set(cx, bob * afloat, cz);
  ship.rotation.y = h.turn;
  foam.position.y = -bob * afloat;
  foam.visible = k > 0.95;
  house.position.x = h.off;
  own.material.color.lerpColors(UNLIT, LIT, h.lamp);
  own.material.emissiveIntensity = 0.8 * h.lamp;
  const all = aims(h);
  let aim = all[0];
  h.aim.forEach((v, i) => {
    if (v) aim = mix(aim, all[i + 1], v);
  });
  shine(
    aim.slice(0, 3),
    aim[3],
    cl((k - 0.7) / 0.3) * (still ? 1 : 0.95 + 0.05 * Math.sin(time * 2)),
  );
  lines.forEach((m, i) => {
    const v = cl(h.drawn * 1.6 - (0.6 * i) / lines.length),
      right = m.position.x > 0.43 + h.off;
    m.visible = v > 0.02 && right && k === 1;
    m.scale.setScalar(Math.max(0.02, sm(v)));
  });
  list.visible = h.list > 0.01 && k > 0.5;
  list.scale.set(cl((k - 0.5) * 2) || 0.001, Math.max(0.01, h.list), 1);
  ticks.forEach((m, i) => {
    const v = h.ticks[i];
    m.visible = v > 0;
    m.scale.setScalar(Math.max(0.01, v + 0.35 * sin(PI * v)));
  });
  // The way it has come, foaming, wider and fainter the longer ago it was.
  wake.visible = h.sail > 0.05 && k === 1;
  if (!wake.visible) return;
  const { position, color } = wake.geometry.attributes;
  for (let i = 0; i <= RIBS; i++) {
    const d = (h.sail * i) / RIBS,
      w = 0.55 + 0.35 * (1 - i / RIBS);
    for (const side of [0, 1]) {
      const n = 2 * i + side;
      position.setXYZ(
        n,
        ...aship(d, [LONG[0] - 0.1, 0.014, MID + (side ? w : -w)]),
      );
      color.setW(n, 0.5 * (i / RIBS) ** 1.5);
    }
  }
  position.needsUpdate = color.needsUpdate = true;
}
// ---- What each robot does in the story: where it is, which way it looks, and what its arms do. "foot" is its place on what it stands on, so that its legs only move when it walks.
const HALF = PI / 2,
  between = (u, from, to) => sm(cl((u - from) / (to - from)));
export function parts({ u, held }) {
  const h = harbour({ u, held }),
    [one, two, three] = u,
    back = between(one, 0.82, 0.92),
    behind = -1.79 + h.off - 0.5 - 0.5 * back,
    pushes = 0.5 * (1 - back) * between(held[0], 0.7, 1),
    bye = three > 0.3,
    // Up from the front, clear of the words and of the wheelhouse.
    by = [one < 0.82 ? -5 : -4, 3.1],
    away = 0.4 * between(one, 0.86, 1) + 0.6 * between(two, 0, 0.45),
    on = (p, yaw, more) => ({
      at: aship(h.sail, p),
      yaw: yaw + h.turn,
      foot: [p[0], p[2]],
      ...more,
    }),
    ashore = (p, yaw, more) => ({ at: p, yaw, foot: [p[0], p[2]], ...more }),
    shoves = between(two, 0.36, 0.43) * (1 - between(two, 0.62, 0.68)),
    // From where it stands to the corner of the crate, and along with it.
    x = 3.3 - 0.24 * (1 - h.askew) - 0.12 * (1 - shoves);
  return [
    ashore(
      [behind + (-4.95 - behind) * away, 1, 1.54 - 0.1 * away],
      HALF - (HALF - 0.5) * away + (HALF - 0.9) * +bye,
      { reach: pushes, wave: bye, by },
    ),
    ashore([behind + (-2.55 - behind) * away, 1, 0.52 + 0.95 * away], HALF, {
      reach: pushes,
      wave: bye,
      by,
    }),
    on([x, deck(x) + 0.02, 1.2], -HALF + (three > 0.12 ? PI : 0), {
      reach: 0.5 * shoves,
    }),
    on([0.95, 2.01, 0.52], -HALF + 0.5 + 0.5 * between(two, 0.2, 0.4), {
      reach: one > 0.04 && one < 0.8 ? 1 : 0,
      wave: bye,
    }),
  ];
}
// The floor it covers in the course of the story, for whoever walks about.
export const ground = [];
for (let x = X - 1.4; x < X + 1.5; x += 0.7)
  for (let z = Z - 1.4; z < Z + 1.5; z += 0.7)
    ground.push([
      [x, 0.5, z],
      [0, 0, 0, 1],
    ]);
for (let d = 0; d <= 2.41; d += 0.3)
  for (let x = LONG[0]; x < LONG[1] + 0.1; x += 0.65)
    for (const s of [-1, 0, 1])
      ground.push([aship(d, [x, 0.5, MID + s * half(x)]), [0, 0, 0, 1]]);
ground.push([
  [5.7, 0.5, 1.1],
  [0, 0, 0, 1],
]);
// What has to be in the picture from the first moment to the last.
export const seen = [
  [X, TOP + 2.6, Z],
  [6.6, 0, 1.1],
  ...[0, 2.4].flatMap((d) => [
    aship(d, [LONG[0], 0, MID + 1.1]),
    aship(d, [LONG[1], 1.6, MID]),
  ]),
  [6.7, 0, -2.9],
].map((p) => [p, [0, 0, 0, 1]]);
