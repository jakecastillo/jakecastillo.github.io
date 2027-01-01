// What the shaped pieces of all scenes are made with, so that they look as if they came out of the same box: one material, one kind of edge, one set of colours.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { soft } from "./stage.mjs";
export const DARK = "#2b2b3a",
  BLUE = "#2440e0",
  WHITE = "#fffdf8",
  GREEN = "#1f9a86",
  // A fault, or what is not accepted.
  RED = "#f4532e",
  // A lamp that is off, and one that is on.
  OFF = "#8d8a99",
  ON = "#ffd84d",
  GLOW = "#ffb020",
  // Drawn with light: planned, and not there yet.
  PLAN = "#fff6c4",
  WATER = "#62bfd8",
  METAL = "#6b6a78";
const MATS = {};
export const mat = (c, glow = 0) =>
    (MATS[c + glow] ??= soft(
      new T.MeshStandardMaterial({
        color: c,
        roughness: 0.75,
        emissive: glow ? GLOW : c,
        emissiveIntensity: glow,
      }),
    )),
  add = (g, c, to, glow = 0) => {
    const m = new T.Mesh(g, mat(c, glow));
    m.castShadow = m.receiveShadow = !glow;
    to.add(m);
    return m;
  },
  box = (w, h, d, c, [x, y, z], to, glow) => {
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
      glow,
    );
    m.position.set(x, y, z);
    return m;
  },
  cyl = (r0, r1, h, c, [x, y, z], to, glow, n = 28) => {
    const m = add(new T.CylinderGeometry(r1, r0, h, n), c, to, glow);
    m.position.set(x, y, z);
    return m;
  },
  // Something one can see through: light, foam, a drawing.
  thin = (c, opacity, more) =>
    new T.MeshBasicMaterial({
      color: c,
      transparent: true,
      opacity,
      depthWrite: false,
      ...more,
    }),
  // The thick tick of the checklist, or the cross that goes with it. It grows out of its middle.
  tick = (to, [x, y, z], no = false) => {
    const t = new T.Group();
    t.position.set(x, y, z);
    to.add(t);
    if (no)
      for (const a of [0.78, -0.78])
        box(0.17, 0.82, 0.09, RED, [0, 0, 0], t).rotation.z = a;
    else {
      box(0.17, 0.4, 0.09, GREEN, [-0.16, -0.08, 0], t).rotation.z = 0.75;
      box(0.17, 0.82, 0.09, GREEN, [0.13, 0.08, 0], t).rotation.z = -0.62;
    }
    return t;
  };
// A scene of its own: what grows in one after the other, and how to make such a part. Within it everything is where it belongs, and it grows out of its own middle.
export const scenery = () => {
  const root = new T.Group(),
    grow = [];
  return {
    root,
    grow,
    part(to, x, y, z) {
      const out = new T.Group(),
        into = new T.Group();
      out.position.set(x, y, z);
      into.position.set(-x, -y, -z);
      out.add(into);
      to.add(out);
      grow.push(out);
      return into;
    },
  };
};
// A ring cut into panels like the tower, standing on y = 0: from "inner" to "outer", "h" high, with something dark in its joints.
export const bricks = (inner, outer, h, n, c, [x, y, z], to, joint = DARK) => {
  const gap = 0.025 / outer,
    e = Math.min(0.045, h / 4),
    parts = Array.from({ length: n }, (_, i) => {
      const s = new T.Shape(),
        a = (i / n) * 2 * Math.PI + gap,
        b = ((i + 1) / n) * 2 * Math.PI - gap;
      s.absarc(0, 0, outer - e, a, b, false);
      s.absarc(0, 0, inner + e, b, a, true);
      return new T.ExtrudeGeometry(s, {
        depth: h - 2 * e,
        bevelSize: e,
        bevelThickness: e,
        bevelSegments: 2,
        curveSegments: Math.max(2, Math.round(40 / n)),
      })
        .rotateX(-Math.PI / 2)
        .translate(0, e, 0);
    }),
    m = add(mergeGeometries(parts), c, to);
  m.position.set(x, y, z);
  cyl(
    outer - 0.05,
    outer - 0.05,
    h - 0.06,
    joint,
    [x, y + h / 2 - 0.02, z],
    to,
  );
  return m;
};
