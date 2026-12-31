// The car: the pieces that snap on over the blocks once it stands, how it moves, and what its tyres leave behind.
import * as T from "three";
import { build } from "./gr86.mjs";
import { AXLES, plan } from "./drift.mjs";
import { scene, soft } from "./stage.mjs";
const { REAR, WHEEL } = AXLES,
  cl = (v) => Math.max(0, Math.min(1, v)),
  sm = (t) => t * t * (3 - 2 * t),
  // A little too far, and back.
  snap = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2,
  // The middle of the car seen from the middle of its blocks, and the height it leans about.
  MID = -0.3,
  HIP = 0.6,
  REST = { x: 0, z: 0, a: 0, steer: 0, front: 0, rear: 0, roll: 0, pitch: 0 };
const root = new T.Group(),
  body = new T.Group(),
  pieces = [],
  wheels = [];
body.position.y = HIP;
root.add(body);
root.visible = false;
scene.add(root);
{
  // Only what it needs, or all of Three.js would come along.
  const kit = build({
      BufferGeometry: T.BufferGeometry,
      Float32BufferAttribute: T.Float32BufferAttribute,
      Group: T.Group,
      Mesh: T.Mesh,
      MeshStandardMaterial: T.MeshStandardMaterial,
      ShapeUtils: T.ShapeUtils,
      Vector2: T.Vector2,
    }),
    paint = soft(
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
    ),
    box = new T.Box3();
  // Every piece becomes one object with its colours in it, and grows out of its own middle.
  for (const part of [...kit.children]) {
    const at = [],
      turn = [],
      colour = [];
    for (const { geometry: g, material: m } of part.children) {
      const lit = m.emissive.r > 0 ? 1.5 : 1;
      at.push(...g.attributes.position.array);
      turn.push(...g.attributes.normal.array);
      for (let i = g.attributes.position.count; i--;)
        colour.push(m.color.r * lit, m.color.g * lit, m.color.b * lit);
      g.dispose();
      m.dispose();
    }
    const g = new T.BufferGeometry();
    for (const [name, all] of [
      ["position", at],
      ["normal", turn],
      ["color", colour],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(all, 3));
    const mesh = new T.Mesh(g, paint);
    mesh.castShadow = mesh.receiveShadow = true;
    if (part.name === "wheel") {
      // The hub steers, the wheel in it turns.
      const hub = new T.Group();
      hub.position.copy(part.position);
      hub.add(mesh);
      root.add(hub);
      wheels.push({ hub, mesh, front: part.position.x > 0 });
      pieces.push({ mesh, x: part.position.x, y: 0, wheel: true });
      continue;
    }
    g.computeBoundingBox();
    box.copy(g.boundingBox).getCenter(mesh.position);
    const { x, y, z } = mesh.position;
    g.translate(-x, -y, -z);
    mesh.position.y -= HIP;
    body.add(mesh);
    pieces.push({ mesh, x, y, rest: y - HIP });
  }
  // From the ground up, and from the back to the front.
  pieces.sort((a, b) => a.y * 3 + a.x * 0.25 - (b.y * 3 + b.x * 0.25));
}
// Where the car is and what it does: "on" is how much of it is there.
export const car = {
  on: 0,
  driven: 0,
  at: REST,
  drift: null,
  t: 0,
  dip: 0,
};
// A point of the car, wherever it is and however it leans.
export function place([x, y, z]) {
  const { at, driven } = car,
    c = Math.cos(at.a),
    s = Math.sin(at.a),
    l = x - MID;
  z += (y - HIP) * at.roll;
  y += l * at.pitch - z * at.roll + car.dip;
  return [MID + driven + at.x + c * l + s * z, y, at.z - s * l + c * z];
}
// How hard the car pulls at whoever rides on it, against their weight: forwards, and to the side.
const HEAVY = 26;
export function pull() {
  const { drift, t, at } = car;
  if (!drift) return [0, 0];
  const { all, step } = drift,
    i = Math.min(all.length - 1, Math.round(t / step)),
    a = all[Math.max(0, i - 8)],
    b = all[Math.min(all.length - 1, i + 8)],
    x = (b.vx - a.vx) / (16 * step * HEAVY),
    z = (b.vz - a.vz) / (16 * step * HEAVY),
    c = Math.cos(at.a),
    s = Math.sin(at.a);
  return [x * c - z * s, x * s + z * c];
}
let course = null;
// Everything about a drift, worked out the first time somebody asks for one.
export const drift = () => (course ??= plan(2));
export const go = () => {
  car.drift = drift();
  car.t = 0;
};
// It goes back to its place in update(), so that nobody sees it jump there when the build goes in the middle of a drift.
export const stop = () => {
  car.drift = null;
};
// Smoke in blocks like everything else, and the lines the tyres draw on the floor.
const SMOKE = 200,
  LINES = 840,
  smoke = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    soft(new T.MeshStandardMaterial({ color: "#fdfcf8", roughness: 1 })),
    SMOKE,
  ),
  band = new T.BufferGeometry(),
  edges = new Float32Array(LINES * 12),
  lines = new T.Mesh(
    band,
    new T.MeshBasicMaterial({
      color: "#14141f",
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  ),
  clouds = [],
  one = new T.Object3D();
band.setAttribute("position", new T.BufferAttribute(edges, 3));
band.setIndex(
  Array.from({ length: LINES }, (_, i) =>
    [0, 1, 2, 2, 1, 3].map((k) => i * 4 + k),
  ).flat(),
);
band.setDrawRange(0, 0);
smoke.count = 0;
for (const mesh of [smoke, lines]) {
  mesh.frustumCulled = false;
  scene.add(mesh);
}
let drawn = 0,
  last = null,
  due = 0,
  side = 0;
function tyres(dt) {
  const { at } = car,
    slip = car.drift ? at.slip : 0;
  if (slip > 4) {
    // Only the rear tyres slide, so only they smoke and leave rubber.
    const wide = 0.32 * cl((slip - 4) / 18),
      under = [1.87, -1.87].map((z) => place([REAR + MID, 0, z]));
    last = under.map(([x, , z], i) => {
      const was = last?.[i];
      if (!was) return { x, z, a: [x, 0.012, z], b: [x, 0.012, z] };
      const long = Math.hypot(x - was.x, z - was.z) || 1,
        n = ((z - was.z) / long) * wide,
        m = ((x - was.x) / long) * wide,
        a = [x + n, 0.012, z - m],
        b = [x - n, 0.012, z + m];
      // Every piece begins on the very edge the last one ended on.
      edges.set([...was.a, ...was.b, ...a, ...b], (drawn++ % LINES) * 12);
      return { x, z, a, b };
    });
    band.setDrawRange(0, Math.min(LINES, drawn) * 6);
    band.attributes.position.needsUpdate = true;
    lines.material.opacity = 0.34;
    due += dt * slip * 3;
    const c = Math.cos(at.a),
      s = Math.sin(at.a);
    for (; due > 1; due--) {
      const { x, z } = last[(side ^= 1)];
      if (clouds.length >= SMOKE) continue;
      // The spinning tyre throws it backwards, and it keeps a little of the speed of the car.
      const back = 1.5 + Math.random() * 2.5;
      clouds.push({
        t: 0,
        life: 1 + Math.random() * 0.8,
        p: [x, 0.18, z],
        v: [
          at.vx * 0.16 - c * back + (Math.random() - 0.5) * 2.4,
          at.vz * 0.16 + s * back + (Math.random() - 0.5) * 2.4,
        ],
        turn: Math.random() * 6,
        big: 0.3 + Math.random() * 0.5,
      });
    }
  } else {
    last = null;
    due = 0;
    // The lines stay for a while, and then nobody was ever here.
    lines.material.opacity = Math.max(0, lines.material.opacity - dt * 0.07);
    if (!lines.material.opacity) band.setDrawRange(0, (drawn = 0));
  }
  for (let i = clouds.length; i--;)
    if ((clouds[i].t += dt / clouds[i].life) >= 1) clouds.splice(i, 1);
  clouds.forEach(({ t, p, v, turn, big }, i) => {
    // It lies on the floor first, then it slows down, swells and rises.
    const way = 1.1 * (1 - Math.exp(-2.2 * t));
    one.position.set(
      p[0] + v[0] * way,
      p[1] + 1.9 * t ** 1.4,
      p[2] + v[1] * way,
    );
    one.rotation.set(turn * 2 + t * 0.9, turn, turn * 3 - t * 0.7);
    one.scale.setScalar(
      big * (0.3 + 1.1 * t * (2 - t)) * cl(t * 12) * sm(cl((1 - t) * 1.5)),
    );
    one.updateMatrix();
    smoke.setMatrixAt(i, one.matrix);
  });
  if (smoke.count || clouds.length) smoke.instanceMatrix.needsUpdate = true;
  smoke.count = clouds.length;
}
// The body on its springs when something lands on it.
let dipping = 0;
export const thud = (v) => (dipping -= v);
// Once a frame. "there" says whether the car stands, "driven" how far it has rolled forward by itself.
export function update(dt, there, driven, still) {
  if (there) car.driven = driven;
  const was = car.on;
  car.on = still ? +there : cl(car.on + (there ? dt / 1.15 : -dt / 0.22));
  if (car.drift) {
    const { all, step } = car.drift;
    car.t += dt;
    const f = Math.min(all.length - 1, car.t / step),
      i = Math.min(all.length - 2, Math.floor(f)),
      k = f - i;
    car.at = Object.fromEntries(
      Object.entries(all[i]).map(([n, v]) => [n, v + (all[i + 1][n] - v) * k]),
    );
    if (f === all.length - 1) stop();
  }
  if (!car.drift && (there || !car.on)) car.at = REST;
  if (!still && there && was < 0.93 && car.on >= 0.93) thud(1);
  for (let k = 0; k < 4; k++) {
    dipping += ((-190 * car.dip - 13 * dipping) * dt) / 4;
    car.dip += (dipping * dt) / 4;
  }
  if (!car.on) car.dip = dipping = 0;
  body.position.y = HIP + car.dip;
  tyres(dt);
  root.visible = car.on > 0;
  if (!root.visible) return;
  const { at } = car,
    n = pieces.length;
  root.position.set(MID + car.driven + at.x, 0, at.z);
  root.rotation.y = at.a;
  body.rotation.set(at.roll, 0, at.pitch);
  pieces.forEach(({ mesh, wheel, rest }, i) => {
    const t = there
        ? cl((car.on * 1.55 - (i / n) * 0.55 - 0.45) / 0.55)
        : car.on,
      size = Math.max(0.001, there ? snap(t) * +(t > 0) : t);
    mesh.scale.setScalar(size);
    if (wheel) return;
    mesh.position.y = rest + (there ? (1 - t) ** 2 * 1.4 : 0);
  });
  for (const { hub, mesh, front } of wheels) {
    if (front) hub.rotation.y = at.steer;
    mesh.rotation.z = -(car.driven / WHEEL + (front ? at.front : at.rear));
  }
}
// The ground it covers, as if blocks stood there: it is longer and wider than what it is built from.
export const ground = [
  -5.2, -4.2, -3.2, -2.2, -1.2, -0.2, 0.8, 1.8, 2.8, 3.8, 4.8, 5.15,
].flatMap((x) =>
  [-2.05, -1.2, -0.4, 0.4, 1.2, 2.05].map((z) => [
    [x, 0.5, z],
    [0, 0, 0, 1],
  ]),
);
// How high it is, every half block from its tail to its nose: along the middle, and at its sides, which begin 1.5 from there.
const TOP = [
    2.29, 2.7, 2.77, 2.8, 2.97, 3.14, 3.29, 3.44, 3.48, 3.53, 3.49, 3.42, 3.19,
    2.91, 2.63, 2.52, 2.49, 2.45, 2.38, 2.29, 2.11, 1.85, 1.43,
  ],
  SIDE = [
    0, 2.46, 2.54, 2.62, 2.65, 2.71, 2.79, 2.84, 2.86, 2.86, 2.86, 2.86, 2.86,
    2.83, 2.64, 2.52, 2.49, 2.45, 2.38, 2.26, 2.07, 1.67, 0,
  ];
// The same for a point on the floor of the scene, while the car stands where it was built.
export const height = (x, z) => {
  const i = Math.round((x - car.driven + 5.5) * 2),
    w = Math.abs(z);
  return w > 2.4 ? 0 : ((w < 1.5 ? TOP : SIDE)[i] ?? 0);
};
// How much of the blocks is still to be seen under it.
export const bare = () => 1 - sm(cl((car.on - 0.48) / 0.3));
