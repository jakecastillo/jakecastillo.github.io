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
};
// A point of the car, wherever it is and however it leans.
export function place([x, y, z]) {
  const { at, driven } = car,
    c = Math.cos(at.a),
    s = Math.sin(at.a),
    l = x - MID;
  z += (y - HIP) * at.roll;
  y += l * at.pitch - z * at.roll;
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
const SMOKE = 170,
  LINES = 420,
  smoke = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    soft(new T.MeshStandardMaterial({ color: "#fdfcf8", roughness: 1 })),
    SMOKE,
  ),
  lines = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: "#14141f",
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
    LINES,
  ),
  clouds = [],
  one = new T.Object3D();
for (const mesh of [smoke, lines]) {
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
}
let drawn = 0,
  last = null,
  due = 0;
function tyres(dt) {
  const { at } = car,
    slip = car.drift ? at.slip : 0;
  if (slip > 4) {
    // Only the rear tyres slide, so only they smoke and leave rubber.
    const under = [1.87, -1.87].map((z) => place([REAR + MID, 0, z]));
    if (last)
      under.forEach(([x, , z], i) => {
        const [a, , b] = last[i],
          long = Math.hypot(x - a, z - b);
        one.position.set((x + a) / 2, 0.012, (z + b) / 2);
        one.rotation.set(0, Math.atan2(x - a, z - b), 0);
        one.scale.set(0.2 + 0.4 * cl(slip / 26), 1, long + 0.05);
        one.updateMatrix();
        lines.setMatrixAt(drawn++ % LINES, one.matrix);
      });
    last = under;
    lines.count = Math.min(LINES, drawn);
    lines.instanceMatrix.needsUpdate = true;
    lines.material.opacity = 0.34;
    due += dt * slip * 2.3;
    const c = Math.cos(at.a),
      s = Math.sin(at.a);
    for (; due > 1; due--) {
      const [x, , z] = under[Math.random() < 0.5 ? 0 : 1];
      if (clouds.length >= SMOKE) continue;
      // The spinning tyre throws it backwards, and it keeps a little of the speed of the car.
      const back = 1.5 + Math.random() * 2.5;
      clouds.push({
        t: 0,
        p: [x, 0.25, z],
        v: [
          at.vx * 0.16 - c * back + Math.random() - 0.5,
          at.vz * 0.16 + s * back + Math.random() - 0.5,
        ],
        turn: Math.random() * 6,
        big: 0.35 + Math.random() * 0.65,
      });
    }
  } else {
    last = null;
    due = 0;
    // The lines stay for a while, and then nobody was ever here.
    lines.material.opacity = Math.max(0, lines.material.opacity - dt * 0.07);
    if (!lines.material.opacity) lines.count = drawn = 0;
  }
  for (let i = clouds.length; i--;)
    if ((clouds[i].t += dt / 1.5) >= 1) clouds.splice(i, 1);
  clouds.forEach(({ t, p, v, turn, big }, i) => {
    // It slows down, rises and spreads.
    const way = 1.1 * (1 - Math.exp(-2.2 * t));
    one.position.set(p[0] + v[0] * way, p[1] + t * 1.9, p[2] + v[1] * way);
    one.rotation.set(turn * t, turn + t, turn * 0.6 * t);
    one.scale.setScalar(
      big * (0.45 + 0.75 * t) * sm(cl(t * 7)) * sm(cl((1 - t) * 1.6)),
    );
    one.updateMatrix();
    smoke.setMatrixAt(i, one.matrix);
  });
  if (smoke.count || clouds.length) smoke.instanceMatrix.needsUpdate = true;
  smoke.count = clouds.length;
}
// Once a frame. "there" says whether the car stands, "driven" how far it has rolled forward by itself.
export function update(dt, there, driven, still) {
  if (there) car.driven = driven;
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
// How much of the blocks is still to be seen under it.
export const bare = () => 1 - sm(cl((car.on - 0.55) / 0.4));
