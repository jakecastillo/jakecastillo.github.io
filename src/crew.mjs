// The crew: four small robots that build, take apart, carry and fool around.
// Block movement is known in advance, so while blocks are falling or flying the robots plan a path through space and time that dodges all of them. In between they work through small jobs, each written as a generator that runs one step per frame.
import * as T from "three";
import { animate } from "animejs";
import {
  CATS,
  bands,
  coat as paint,
  ears as prick,
  tail as wag,
} from "./cats.mjs";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  mergeGeometries,
  mergeVertices,
} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { boxAt, clash } from "./apart.mjs";
import { aa, slerp, sm } from "./motion.mjs";

const STEP = 0.5,
  R = 15,
  N = (2 * R) / STEP + 1,
  CELLS = N * N,
  cellOf = (x, z) =>
    Math.max(0, Math.min(N - 1, Math.round((x + R) / STEP))) +
    N * Math.max(0, Math.min(N - 1, Math.round((z + R) / STEP))),
  X = (c) => (c % N) * STEP - R,
  Z = (c) => Math.floor(c / N) * STEP - R,
  NEAR = [
    [0, 0, 0],
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.41],
    [1, -1, 1.41],
    [-1, 1, 1.41],
    [-1, -1, 1.41],
  ],
  // The ways round something: up, towards the visitor, to a side, and between those.
  BOWS = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
    [0, 0, -1],
    [0.7, 0.7, 0],
    [0.7, 0, 0.7],
    [0.7, 0, -0.7],
    [0, 0.7, 0.7],
    [0, 0.7, -0.7],
  ],
  // Who changes its hat first.
  LATE = [1, 3, 0, 2],
  LOOK = 1 / 30,
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// The colours of the four.
export const COATS = CATS.map((c) => c.coat);
// Where a block would touch the ears, and where the tail: to the side, up, and behind.
const EARS = [-0.24, 0.24].map((side) => [side, 0.85, 0]),
  TAIL = [
    [0, 0.2, 0.42],
    [0, 0.45, 0.52],
    [0, 0.72, 0.52],
  ];
// What they wear has the colours of the page.
const CLOTHS = ["#f4532e", "#ffc233", "#1f9a86", "#f58fb3"];
// What is under the floor cannot be seen. Three.js can cut things off as well, but then their programs cannot be made ahead of time.
const cut = (m) => {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vUp;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvUp=(modelMatrix*vec4(transformed,1.)).y;",
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vUp;")
      .replace("#include <clipping_planes_fragment>", "if(vUp<0.)discard;");
  };
  return m;
};
function robots(scene) {
  const mat = (c, o = {}) =>
      cut(new T.MeshStandardMaterial({ color: c, roughness: 0.55, ...o })),
    dark = cut(new T.MeshDepthMaterial()),
    bone = mat("#f7f2e8"),
    ink = mat("#1b1b25"),
    yel = mat("#ffc233"),
    red = mat("#f4532e"),
    navy = mat("#24307e"),
    painted = mat("#ffffff", { vertexColors: true }),
    // Makes one piece of all that stands still in a group, with the colours in its corners: one thing to draw instead of five.
    fuse = (group, besides = []) => {
      const own = group.children.filter(
        (q) => q.isMesh && !besides.includes(q),
      );
      if (own.length < 2) return;
      const all = own.map((q) => {
        q.updateMatrix();
        const g = q.geometry.clone().applyMatrix4(q.matrix),
          { r, g: green, b } = q.material.color,
          n = g.attributes.position.count;
        g.setAttribute(
          "color",
          new T.Float32BufferAttribute(
            Array.from({ length: n }, () => [r, green, b]).flat(),
            3,
          ),
        );
        return g;
      });
      group.remove(...own);
      const one = new T.Mesh(mergeGeometries(all), painted);
      one.castShadow = one.receiveShadow = true;
      one.customDepthMaterial = dark;
      group.add(one);
    },
    cube = new T.BoxGeometry(1, 1, 1),
    // Round at the edges, like the blocks.
    round = (r, ...size) =>
      mergeVertices(new RoundedBoxGeometry(...size, 2, r)),
    torso = round(0.055, 0.66, 0.5, 0.54),
    hand = round(0.025, 0.12, 0.1, 0.15),
    // Stretched to the size it is used in, so its edges stay round enough.
    knob = round(0.2, 1, 1, 1),
    disc = new T.CylinderGeometry(1, 1, 1, 20),
    cloth = new T.ExtrudeGeometry(
      new T.Shape([
        new T.Vector2(0, 0.13),
        new T.Vector2(0, -0.13),
        new T.Vector2(1, 0),
      ]),
      { depth: 0.02, bevelEnabled: false },
    );
  return COATS.map((colour, n) => {
    const g = new T.Group(),
      hd = new T.Group(),
      add = (p, geo, m, x, y, z, a, b, c) => {
        const q = new T.Mesh(geo, m);
        q.position.set(x, y, z);
        q.scale.set(a, b, c);
        q.castShadow = q.receiveShadow = true;
        q.customDepthMaterial = dark;
        p.add(q);
        return q;
      },
      coat = mat(colour),
      cloth_ = mat(CLOTHS[n]),
      cat = CATS[n],
      // Lit from within, so that each keeps its own colour in every light.
      eye = mat("#1b1b25", { emissive: cat.eye, emissiveIntensity: 1 }),
      limb = mat(cat.limb),
      paw = mat(cat.paw),
      // The same for the parts that make it a cat: by the name of the shape and the colour.
      part = (p, geo, c, ...at) =>
        add(p, { cube, knob, trunk: torso }[geo] ?? geo, mat(c), ...at);
    const legs = [-0.15, 0.15].map((x) => {
      const l = new T.Group();
      l.position.set(x, 0.18, 0);
      g.add(l);
      add(l, cube, limb, 0, -0.07, 0, 0.13, 0.14, 0.17);
      add(l, cube, paw, 0, -0.155, 0.015, 0.145, 0.05, 0.2);
      bands(cat, part, l, true);
      fuse(l);
      return l;
    });
    hd.position.y = 0.18;
    g.add(hd);
    add(hd, torso, coat, 0, 0.25, 0, 1, 1, 1);
    add(hd, cube, ink, 0, 0.27, -0.29, 0.36, 0.26, 0.06);
    add(hd, cube, bone, 0, 0.33, -0.325, 0.22, 0.035, 0.03);
    add(hd, cube, bone, 0, 0.23, -0.325, 0.22, 0.035, 0.03);
    add(hd, cube, ink, 0, 0.29, 0.275, 0.5, 0.25, 0.03);
    paint(cat, part, hd);
    const eyes = [-0.12, 0.12].map((x) =>
      add(hd, cube, eye, x, 0.31, 0.295, 0.08, 0.12, 0.02),
    );
    const arms = [-1, 1].map((s) => {
      const a = new T.Group();
      a.position.set(s * 0.39, 0.32, 0);
      hd.add(a);
      add(a, cube, limb, 0, -0.13, 0, 0.09, 0.3, 0.12);
      add(a, hand, paw, 0, -0.29, 0.02, 1, 1, 1);
      bands(cat, part, a);
      return a;
    });
    // The ears fold where they are attached, and the tail bends at its root and half way up.
    const ears = new T.Group(),
      tail = new T.Group(),
      tip = new T.Group();
    ears.position.y = 0.49;
    hd.add(ears);
    prick(cat, part, ears);
    tail.position.set(0, 0.06, -0.27);
    hd.add(tail);
    wag(cat, part, tail, tip);
    const hatch = new T.Mesh(
      disc,
      new T.MeshBasicMaterial({ color: "#0c0c1c" }),
    );
    hatch.position.y = -0.004;
    hatch.scale.set(0.01, 0.02, 0.01);
    hatch.visible = false;
    // A rim, so that it reads as a way under the floor and not as a hole in the picture.
    const rim = new T.Mesh(disc, new T.MeshBasicMaterial({ color: "#fffaf0" }));
    rim.scale.set(1.2, 0.9, 1.2);
    rim.position.y = -0.1;
    hatch.add(rim);
    scene.add(g, hatch);
    const kit = {},
      // "out" and "base": where the ears stand beside or on a hat that leaves no room for them below.
      wear = (names, f, out, base) => {
        const k = new T.Group();
        k.visible = false;
        if (out) {
          const own = (k.userData.ears = new T.Group());
          own.position.y = base;
          prick(cat, part, own, out);
          fuse(own);
          k.add(own);
        }
        hd.add(k);
        for (const i of names) kit[i] = k;
        f((...a) => add(k, ...a), k);
      };
    wear(
      ["cloud", "lock", "gate", "bridge"],
      (a) => {
        a(disc, yel, 0, 0.53, 0, 0.42, 0.05, 0.42);
        a(disc, yel, 0, 0.62, 0, 0.22, 0.17, 0.31);
        a(cube, bone, 0, 0.71, 0, 0.1, 0.05, 0.5);
      },
      0.3,
      0.55,
    );
    wear(
      ["laptop"],
      (a) => {
        a(disc, cloth_, 0, 0.55, 0, 0.21, 0.1, 0.27);
      },
      0.26,
      0.49,
    );
    // A cap for the coast.
    wear(
      ["lighthouse"],
      (a) => {
        a(disc, navy, 0, 0.54, 0, 0.2, 0.08, 0.31);
        a(disc, bone, 0, 0.63, 0, 0.24, 0.11, 0.37);
        a(cube, ink, 0, 0.53, 0.36, 0.4, 0.03, 0.16);
        a(cube, yel, 0, 0.61, 0.36, 0.1, 0.08, 0.04);
      },
      0.29,
      0.49,
    );
    wear(["stairs"], (a) => {
      a(cube, red, 0, -0.03, 0.29, 0.1, 0.09, 0.05);
      a(cube, red, -0.11, -0.03, 0.29, 0.13, 0.13, 0.04);
      a(cube, red, 0.11, -0.03, 0.29, 0.13, 0.13, 0.04);
    });
    wear(["camera"], (a) => {
      a(cube, ink, 0, 0.02, 0.36, 0.34, 0.2, 0.14);
      a(disc, bone, 0, 0.02, 0.46, 0.08, 0.08, 0.08).rotation.x = Math.PI / 2;
      a(cube, yel, 0.11, 0.14, 0.36, 0.08, 0.05, 0.08);
    });
    wear(["arcade"], (a) => {
      a(cube, navy, 0, 0.55, 0, 0.8, 0.07, 0.12);
      for (const x of [-0.37, 0.37]) {
        a(cube, navy, x, 0.42, 0, 0.07, 0.3, 0.12);
        a(disc, red, x, 0.25, 0, 0.15, 0.1, 0.15).rotation.z = Math.PI / 2;
      }
    });
    wear(
      ["car"],
      (a) => {
        a(cube, cloth_, 0, 0.5, -0.02, 0.76, 0.2, 0.64);
        a(cube, bone, 0, 0.605, -0.02, 0.2, 0.03, 0.64);
        a(cube, ink, 0, 0.47, 0.31, 0.6, 0.05, 0.1);
      },
      0.22,
      0.59,
    );
    fuse(hd, eyes);
    for (const q of [...arms, ears, tail, tip, ...new Set(Object.values(kit))])
      fuse(q);
    tail.add(tip);
    // The pennant of whoever is posted at the part the words are about, in the hand that waves. It has the colour of the open card.
    const pole = new T.Group(),
      dye = mat("#ffffff", { side: T.DoubleSide });
    pole.position.set(0.56, 0.42, 0.02);
    pole.visible = false;
    hd.add(pole);
    add(pole, cube, ink, 0, 0.45, 0, 0.04, 0.9, 0.04);
    // It is drawn once, tiny, behind the picture of the first moment: its colour is the only one with two sides, and the graphics chip needs a while to prepare that.
    add(pole, cloth, dye, 0.02, 0.76, -0.01, 0.42, 1, 1).frustumCulled = false;
    return {
      n,
      pole,
      dye,
      flag: false,
      side: 1,
      flown: 0,
      g,
      hd,
      eyes,
      arms,
      legs,
      ears,
      tail,
      tip,
      hatch,
      kit,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      want: 0,
      job: null,
      path: null,
      on: null,
      load: null,
      reach: 0,
      swing: 0,
      stride: 0,
      step: 0,
      tread: 0,
      squash: 1,
      heel: 1,
      dent: 0,
      give: 0,
      hail: 0,
      whip: { x: 0, z: 0, vx: 0, vz: 0, a: 0, b: 0, da: 0, db: 0 },
      bare: false,
      fold: 0,
      snug: false,
      tuck: 0,
      hat: null,
      cap: null,
      worn: 0,
      nod: 0,
      tilt: [0, 0],
      out: 0,
      wing: 0,
      joy: 0,
      spin: 0,
      busy: false,
    };
  });
}

// ctx: {scene, still, ring, puff, knock, jolt, glow, time()}
const facing = (yaw) => aa(0, 1, 0, yaw);
// A job that can be dropped at any moment, because nothing depends on it.
const light = (job) => Object.assign(job, { light: true });
export class Crew {
  cell = cellOf;
  // How high somebody reaches, and how much room they need beside a block.
  get high() {
    return 0.62 + 0.98 * this.big;
  }
  get wide() {
    return 0.64 + 0.42 * this.big;
  }
  constructor(ctx) {
    Object.assign(this, ctx);
    this.all = robots(ctx.scene);
    this.warm = true;
    this.veil = new Float32Array(CELLS);
    // The same for somebody with a block overhead, who needs more room.
    this.tall = new Float32Array(CELLS);
    this.solid = new Uint8Array(CELLS);
    this.move = null;
    this.next = 1e9;
    this.loads = new Map();
    this.big = 1;
    this.sign = null;
    this.stats = { hatch: 0, planned: 0, trapped: 0, carried: 0 };
    this.v = new T.Vector3();
    // They come in from behind the cube.
    this.all.forEach((m, i) => {
      m.x = [-3.4, -1.2, 1.2, 3.4][i];
      m.z = -9.5 - (i % 2);
      m.yaw = 0;
    });
  }

  // ---- What they know about the place
  // The view the camera is settling on decides which patches of floor are off screen, in front of words or behind blocks.
  survey(project, W, H, words, blocks, keep) {
    this.project = project;
    // While a topic changes, the old words are still going as the new ones come.
    this.past = this.words ?? [];
    this.words = words;
    this.screen = [W, H];
    // The same view of the same things, as when the build of a topic lands: only what rubble() has replaced comes back.
    const key = [project.key, W, H, this.big, keep, words, blocks].join();
    if (key === this.known) {
      this.solid = this.ground;
      return;
    }
    this.known = key;
    const veil = this.veil;
    for (let c = 0; c < CELLS; c++) {
      const x = X(c),
        z = Z(c),
        [a, b] = project(this.v.set(x, 0, z)),
        [, t] = project(this.v.set(x, 1.05, z)),
        s = b - t;
      let cost = 0;
      // With both arms, and at the size they are shown, they are wider than their body.
      const side = s * 0.68 * this.big;
      // With air at the edge of the screen, too.
      const air = side + (W > 800 ? 22 : 0);
      if (a < air || a > W - air || b > H - keep[1] || t < keep[0]) cost = 5;
      // Nobody walks in front of the words, nor behind them: they are painted on nothing but the ground.
      for (const w of words)
        if (
          a > w[0] - side - 6 &&
          a < w[2] + side + 6 &&
          b > w[1] - 4 &&
          t < w[3] + 4
        )
          cost = 7;
      veil[c] = cost;
      // A carried block must not even brush the words, in front of them or behind.
      const [, h] = project(this.v.set(x, 1.7 + 0.98 * this.big, z)),
        g = s * 0.62 + 30;
      this.tall[c] = words.some(
        (w) => a > w[0] - g && a < w[2] + g && b > w[1] && h < w[3] + 20,
      )
        ? 8
        : // Nor is it cut by the edge of the screen.
          a < s * 0.75 || a > W - s * 0.75
          ? 5
          : cost;
    }
    // Places from which a robot covers a part of the build. Allowed, but a free one is better.
    this.front = new Uint8Array(CELLS);
    const dots = blocks.map(([p]) => project(this.v.set(...p)).slice());
    for (let c = 0; c < CELLS; c++) {
      if (veil[c] > 4) continue;
      const [a, b] = project(this.v.set(X(c), 0, Z(c))),
        e = this.size(X(c), Z(c));
      this.front[c] = dots.filter(
        ([x, y]) => Math.abs(x - a) < e * 0.55 && y < b && y > b - e * 1.2,
      ).length;
    }
    // Places that blocks hide from the camera.
    this.shade = new Uint8Array(CELLS);
    const o = project.eye;
    this.facing = Math.atan2(o.x, o.z);
    for (let c = 0; c < CELLS; c++) {
      if (veil[c] > 4) continue;
      const d = this.v.set(X(c) - o.x, 0.5 - o.y, Z(c) - o.z),
        far = d.length();
      d.divideScalar(far);
      for (const [p] of blocks) {
        const a = p[0] - o.x,
          b = p[1] - o.y,
          k = p[2] - o.z,
          t = a * d.x + b * d.y + k * d.z;
        if (t < far - 0.3 && a * a + b * b + k * k - t * t < 0.8) {
          this.shade[c] = 1;
          veil[c] = Math.max(veil[c], 1.2);
          break;
        }
      }
    }
    this.solid = this.floor(blocks, this.wide);
    // The corners of tilted blocks stick out further.
    this.floor(
      blocks.filter(([, [x, , z]]) => {
        const up = Math.abs(1 - 2 * (x * x + z * z));
        return up > 0.02 && up < 0.98;
      }),
      0.84 + 0.42 * this.big,
      undefined,
      this.solid,
    );
    this.ground = this.solid;
  }
  // Would a robot here stand in front of words in this picture, as large as it is seen?
  inked({ project, unit, up, old }, x, y, z) {
    if (!up && !old) return false;
    // With some air: the ground shakes.
    const e = 0.39 * this.big * unit + 12,
      [a, b] = project(this.v.set(x, y + 0.45, z)),
      foot = project(this.v.set(x, 0, z))[1],
      low = Math.min(b + 1.2 * e, foot),
      meets = (w) =>
        a + e > w[0] && a - e < w[2] && low > w[1] && b - 1.3 * e < w[3];
    return (up && this.words.some(meets)) || (old && this.past.some(meets));
  }
  // Where somebody on the way down is at the moment t, from 0 to 1. With a place to land it goes sideways first and then down.
  glide({ y, from, to }, t) {
    if (!to) return [from[0], y * (1 - t * t), from[1]];
    const k = 1 - (1 - t) ** 2.4;
    return [
      from[0] + (to[0] - from[0]) * k,
      y * (1 - Math.max(0, (t - 0.4) / 0.6) ** 2) + 1.6 * t * (1 - t),
      from[1] + (to[1] - from[1]) * k,
    ];
  }
  // New words come up while the camera is still on its way to them. Whoever would be in front of them then leaps clear before they are there.
  flee(solid, secs) {
    // The first moments still show the old words. After the last one there is time to walk.
    const views = [
        0.02, 0.05, 0.08, 0.11, 0.14, 0.17, 0.2, 0.24, 0.28, 0.35, 0.45, 0.55,
      ].map((t) => [t, this.later(t, secs)]),
      last = views.at(-1)[1],
      // How long it would be seen in front of words.
      bad = (d, least = 1e9) => {
        let n = 0;
        for (const [t, view] of views) {
          const at = this.glide(d, Math.min(1, d.t + t / d.secs));
          if (this.inked(view, ...at) && ++n >= least) break;
        }
        return n;
      };
    for (const m of this.all) {
      if (m.hidden || m.on || m.load) continue;
      const least = bad(m.down ?? { t: 0, y: 0, from: [m.x, m.z], secs: 1 });
      if (!least) continue;
      const high = m.y > 1,
        ways = [];
      // Every other place on the floor will do.
      for (let c = 0; c < CELLS; c += c % N === N - 1 ? N + 1 : 2) {
        const to = [X(c), Z(c)],
          far = Math.hypot(to[0] - m.x, to[1] - m.z);
        if (far > (high ? 18 : 12) || solid[c]) continue;
        const [a] = last.project(this.v.set(to[0], 0.45, to[1])),
          e = 0.39 * this.big * last.unit,
          // From the heading of a phone the nearest way out is over the edge.
          out = a < -e || a > this.screen[0] + e;
        if (out ? !high : this.veil[c] > 4) continue;
        // Rather not behind the build.
        let q = far + (out ? 8 : this.veil[c] * 2);
        for (const o of this.all) {
          if (o === m || o.hidden) continue;
          const [x, z] = o.down?.to ?? [o.x, o.z];
          if (Math.hypot(x - to[0], z - to[1]) < 1.6) q += 4;
        }
        // Not through the build.
        for (let k = 0.2; k < 1 && !high; k += 0.2)
          if (solid[cellOf(m.x + (to[0] - m.x) * k, m.z + (to[1] - m.z) * k)])
            q += 3;
        ways.push([q, to]);
      }
      ways.sort((a, b) => a[0] - b[0]);
      let best = null,
        cost = 1e9;
      for (const [q, to] of ways) {
        if (q >= cost) break;
        for (const secs of high ? [0.45, 0.3, 0.18] : [0.3, 0.22]) {
          const d = { t: 0, y: m.y, from: [m.x, m.z], to, secs },
            n = bad(d, least + 1),
            all = q + n * 20 + (0.45 - secs) * 6;
          if (n > least || all >= cost) continue;
          cost = all;
          best = d;
        }
      }
      if (best) m.down = best;
    }
  }
  // Is this spot on the far side of the sign?
  behind(x, z) {
    const s = this.sign;
    if (!s) return false;
    return (x - s.x) * s.nx + (z - s.z) * s.nz < -0.1;
  }
  // Which cells a robot cannot stand on, given where the blocks are.
  floor(
    blocks,
    reach,
    top = 0.92 * this.big + 0.74,
    into = new Uint8Array(CELLS),
  ) {
    const n = Math.ceil(reach / STEP);
    for (const [p] of blocks) {
      if (p[1] > top) continue;
      const cx = Math.round((p[0] + R) / STEP),
        cz = Math.round((p[2] + R) / STEP);
      for (let i = -n; i <= n; i++)
        for (let j = -n; j <= n; j++) {
          const a = cx + i,
            b = cz + j;
          if (a < 0 || b < 0 || a >= N || b >= N) continue;
          if (Math.hypot(a * STEP - R - p[0], b * STEP - R - p[2]) < reach)
            into[a + N * b] = 1;
        }
    }
    const s = this.sign;
    if (s && s.low)
      for (let k = -s.half; k <= s.half; k += STEP * 0.8)
        for (let i = -1; i <= 1; i++)
          for (let j = -1; j <= 1; j++) {
            const x = s.x + s.nz * k + i * STEP,
              z = s.z - s.nx * k + j * STEP;
            if (
              Math.abs((x - s.x) * s.nx + (z - s.z) * s.nz) < 0.62 &&
              Math.abs(x) < R &&
              Math.abs(z) < R
            )
              into[cellOf(x, z)] = 1;
          }
    return into;
  }

  // ---- Moving through moving blocks
  // at(u) gives all 64 poses. The path has one cell per slice of time; standing still is free, being hit is very expensive.
  // ink: the places in front of the words in each slice, for as long as the camera is on its way. wait: so many slices pass before it lands from a heading.
  dodge(from, slices, { taken, wish, full, ink, wait, shut }) {
    const K = slices.length,
      veil = full ? this.tall : this.veil;
    let cost = new Float32Array(CELLS).fill(1e9);
    cost[from] = 0;
    const back = [];
    for (let k = 0; k < K; k++) {
      const now = new Float32Array(CELLS).fill(1e9),
        via = new Uint16Array(CELLS),
        hit = slices[k];
      for (let c = 0; c < CELLS; c++) {
        const v = cost[c];
        if (v > 9e8) continue;
        const a = c % N,
          b = (c - a) / N;
        for (const [i, j, d] of NEAR) {
          if (d && k < wait) continue;
          const x = a + i,
            z = b + j;
          if (x < 0 || z < 0 || x >= N || z >= N) continue;
          const t = x + N * z;
          let q = v + d * 0.5 + veil[t] * (veil[t] > 6 ? 1.2 : 0.25);
          if (hit[t]) q += 60;
          if (ink[k][t]) q += 30;
          for (const o of taken) {
            const w = o[k + 1] ?? o.at(-1),
              room = full && o.full ? 4 : 2;
            if (
              Math.abs((w % N) - x) < room &&
              Math.abs(Math.floor(w / N) - z) < room
            )
              q += 16;
          }
          if (q < now[t]) {
            now[t] = q;
            via[t] = c;
          }
        }
      }
      cost = now;
      back.push(via);
    }
    let end = from,
      best = 1e9;
    for (let c = 0; c < CELLS; c++) {
      if (cost[c] > 9e8) continue;
      const q =
        cost[c] +
        veil[c] * (veil[c] > 4 ? 9 : 3) +
        (ink[K - 1][c] ? 90 : 0) +
        (shut?.[c] ? 60 : 0) +
        wish(c);
      if (q < best) {
        best = q;
        end = c;
      }
    }
    const path = [end];
    for (let k = K - 1; k >= 0; k--) path.unshift(back[k][path[0]]);
    path.hits = path.filter((c, k) => k && slices[k - 1][c]).length;
    path.shut = !!shut?.[end];
    path.inked = path.filter((c, k) => k && ink[k - 1][c]).length;
    return path;
  }
  // A new stretch of block movement: at(u) for u from 0 to 1, lasting about "secs".
  // "shut" is where nobody may be left standing at the end: under the car there is free floor, but no way out.
  plan(at, secs, { wishes = [], shut: closed } = {}) {
    this.stats.planned++;
    const K = Math.max(4, Math.round(secs / 0.12)),
      slices = [],
      tall = [],
      laden = this.all.some((m) => m.load?.up);
    for (let k = 0; k < K; k++) {
      if (laden) {
        const f = new Uint8Array(CELLS);
        for (const h of [0.5, 1])
          this.floor(at((k + h) / K), 1.42, 1 + this.high, f);
        tall.push(f);
      }
      const s = new Uint8Array(CELLS);
      this.floor(at((k + 0.5) / K), 0.58 + 0.42 * this.big, undefined, s);
      this.floor(at((k + 1) / K), 0.58 + 0.42 * this.big, undefined, s);
      slices.push(s);
    }
    const ink = slices.map((_, k) => {
        const view = this.later((secs * (k + 1)) / K, secs),
          s = new Uint8Array(CELLS);
        // Some still come out of a jump.
        for (let c = 0; c < CELLS; c++)
          s[c] = +this.inked(view, X(c), 0.4, Z(c));
        return s;
      }),
      taken = [];
    let below = this.all.some((m) => m.hidden);
    this.move = { u: 0, K };
    for (const m of this.all) this.stop(m);
    this.flee(slices[0], secs);
    for (const m of this.all) {
      if (m.hidden) {
        // Up through a hatch where nothing comes down for as long as this lasts. Otherwise it waits below.
        const c = this.calm(m, slices, taken);
        if (c >= 0) taken.push(Array(K + 1).fill(c));
        m.job = this.emerge(m, c < 0 ? null : [X(c), Z(c)]);
        continue;
      }
      const full = m.load?.up && m.load.by === m;
      if (full) m.reach = 1;
      const aim = wishes[m.n],
        path = this.dodge(
          cellOf(...(m.down?.to ?? [m.x, m.z])),
          full ? tall : slices,
          {
            taken,
            wish: (c) =>
              aim ? Math.hypot(X(c) - aim[0], Z(c) - aim[1]) * 1.6 : 0,
            full,
            ink,
            shut: closed,
            wait:
              m.down?.to && m.y > 1
                ? Math.ceil(((1 - m.down.t) * m.down.secs * K) / secs)
                : 0,
          },
        );
      path.full = full;
      taken.push(path);
      const shut = full ? tall : slices;
      m.path = path.map((c) => [X(c), Z(c)]);
      for (let turn = 0; turn < 2; turn++)
        m.path = m.path.map((p, i, all) => {
          const a = all[i - 1],
            b = all[i + 1];
          if (!a || !b) return p;
          const q = [
            (a[0] + 2 * p[0] + b[0]) / 4,
            (a[1] + 2 * p[1] + b[1]) / 4,
          ];
          return shut[i - 1][cellOf(...q)] || shut[i]?.[cellOf(...q)] ? p : q;
        });
      m.path[0] = m.down?.to ?? [m.x, m.z];
      // No way out, or one that leads across the words: down the hatch, and up again once it is quiet. One at a time, though: the others keep to the best way there is, unless the build closes round them.
      if (
        path.shut ||
        ((path.hits > (full ? 0 : 1) || (path.inked && !full)) && !below)
      ) {
        below = true;
        this.stats.trapped++;
        m.path = null;
        m.job = full ? this.dive(m, m.load) : this.hide(m, null);
      }
    }
  }
  // A place that stays free all the time, in view and near the front.
  calm(m, slices, taken) {
    let best = -1,
      cost = 1e9;
    for (let c = 0; c < CELLS; c++) {
      if (this.veil[c] > 0.5) continue;
      const x = X(c),
        z = Z(c),
        q = Math.hypot(x - m.x, z - m.z);
      if (
        q >= cost ||
        slices.some((s) => s[c]) ||
        taken.some((t) => t.some((o) => Math.hypot(X(o) - x, Z(o) - z) < 1.3))
      )
        continue;
      cost = q;
      best = c;
    }
    return best;
  }
  arrive() {
    this.move = null;
    for (const m of this.all) {
      if (m.path && m.down?.to) m.down.to = m.path.at(-1);
      m.path = null;
    }
  }

  // ---- Getting about when nothing is moving
  route(from, to, wide = false, who = null) {
    if (from === to) return [from];
    // Keep a little distance from everybody who is standing about.
    const crowd = new Uint8Array(CELLS);
    if (who)
      for (const o of this.all) {
        if (o === who || o.on || o.hidden || o.gait > 0.4) continue;
        const a = cellOf(o.x, o.z);
        for (let i = -2; i <= 2; i++)
          for (let j = -2; j <= 2; j++) {
            const c = a + i + N * j;
            if (Math.hypot(i, j) < 2.3 && c >= 0 && c < CELLS) crowd[c] = 1;
          }
      }
    const solid = wide ? this.fat : this.solid,
      veil = wide ? this.tall : this.veil,
      mask = this.mask,
      cost = new Float64Array(CELLS).fill(1e9),
      via = new Int32Array(CELLS).fill(-1),
      heap = [[0, from]];
    cost[from] = 0;
    const push = (e) => {
        let i = heap.push(e) - 1;
        while (i) {
          const p = (i - 1) >> 1;
          if (heap[p][0] <= heap[i][0]) break;
          [heap[p], heap[i]] = [heap[i], heap[p]];
          i = p;
        }
      },
      pull = () => {
        const top = heap[0],
          last = heap.pop();
        if (heap.length) {
          heap[0] = last;
          let i = 0;
          for (;;) {
            let s = i;
            for (const c of [2 * i + 1, 2 * i + 2])
              if (c < heap.length && heap[c][0] < heap[s][0]) s = c;
            if (s === i) break;
            [heap[s], heap[i]] = [heap[i], heap[s]];
            i = s;
          }
        }
        return top;
      };
    while (heap.length) {
      const [q, c] = pull();
      if (c === to) break;
      if (q > cost[c]) continue;
      const a = c % N,
        b = (c - a) / N;
      for (const [i, j, d] of NEAR) {
        const x = a + i,
          z = b + j;
        if (!d || x < 0 || z < 0 || x >= N || z >= N) continue;
        const t = x + N * z;
        // Someone already standing too close may still walk out.
        const w =
          q +
          crowd[t] * 14 +
          d * (1 + mask[t] * 4 + veil[t] * 0.7 + (veil[t] > 6 ? 30 : 0)) +
          (solid[t] ? 40 : 0);
        if (w < cost[t]) {
          cost[t] = w;
          via[t] = c;
          push([w, t]);
        }
      }
    }
    const path = [to];
    while (path[0] !== from && via[path[0]] >= 0) path.unshift(via[path[0]]);
    path.cost = cost[to];
    path.blocked = path.slice(1).filter((c) => solid[c] && !solid[from]).length;
    return path;
  }
  // Each robot has its own side of the stage, always towards the visitor.
  home(m) {
    const a = this.facing + [-1.05, 0.34, 1.05, -0.36][m.n],
      // Two nearer, two further away: four at one distance look like a row.
      d = [3.6, 6.4, 4.6, 7.2][m.n];
    return this.spot(m, Math.sin(a) * d, Math.cos(a) * d) || [m.x, m.z];
  }
  open(c, wide) {
    return !(wide ? this.fat : this.solid)[c];
  }
  // Would a robot here stand behind the name of a part?
  named(x, z) {
    if (!this.names?.length) return false;
    const [a, b] = this.project(this.v.set(x, 0.55, z)),
      e = this.size(x, z) * 0.6;
    return this.names.some(
      (n) => a > n[0] - e && a < n[2] + e && b > n[1] - e && b < n[3] + e,
    );
  }
  // Would it cover a sign the open entry is about?
  covers(x, z) {
    if (!this.shown?.length) return false;
    const [a, b] = this.project(this.v.set(x, 0.55, z)),
      e = this.size(x, z) * 0.4,
      // Its head and what it wears count as well.
      tall = e * 1.6;
    return this.shown.some(
      (n) => a > n[0] - e && a < n[2] + e && b > n[1] - e && b < n[3] + tall,
    );
  }
  // The same for every cell of the floor. It changes with the step and with the camera.
  get mask() {
    const key = this.shown?.length
      ? `${this.zone}:${this.shown.map((n) => [0, 1].map((a) => Math.round(n[a] / 12)))}`
      : "";
    if (key !== this.masked) {
      this.masked = key;
      this.masks = new Uint8Array(CELLS);
      if (key)
        for (let c = 0; c < CELLS; c++)
          if (!this.solid[c]) this.masks[c] = +this.covers(X(c), Z(c));
    }
    return this.masks;
  }
  // On which side can a robot here hold up a pennant without covering a word, a name or a sign? Best on the side it is on already, 0 for neither.
  flies(x, z, first = 1) {
    const k = this.big,
      [a, top] = this.project(this.v.set(x, 1.65 * k, z)),
      [, low] = this.project(this.v.set(x, 1.15 * k, z)),
      e = this.size(x, z) * k,
      taken = [...this.words, ...(this.names ?? []), ...(this.shown ?? [])];
    return (
      [first, -first].find((side) => {
        const [l, r] = [a + e * 0.1 * side, a + e * 1.2 * side].sort(
          (p, q) => p - q,
        );
        return (
          l > 0 &&
          r < this.screen[0] &&
          !taken.some((n) => r > n[0] && l < n[2] && low > n[1] && top < n[3])
        );
      }) ?? 0
    );
  }
  // Is it mostly hidden behind another robot?
  eclipsed(m) {
    const [a, b] = this.project(this.v.set(m.x, 0.5, m.z)),
      e = this.size(m.x, m.z);
    return this.all.some((o) => {
      if (o === m || o.on || o.hidden) return false;
      const [x, y] = this.project(this.v.set(o.x, 0.5, o.z));
      return y > b && Math.abs(x - a) < e * 0.75 && y - b < e * 0.85;
    });
  }
  // Should it stand somewhere else? Only who has nothing to do, or only looks at something, and not again right away. As long as the build waits for its first block, that comes first.
  amiss(m, t) {
    return (
      !m.busy &&
      !m.load &&
      !m.on &&
      !m.hidden &&
      !m.fly &&
      !m.down &&
      (!m.job || m.job.light) &&
      !(m.gait > 0.1) &&
      !(t < m.left + 4) &&
      (this.crowded(m) ||
        ((this.served || t < this.whole + (this.topic ? 4.2 : 0)) &&
          this.lined(m)))
    );
  }
  // Does another one stand in the same place?
  crowded(m) {
    return this.all.some(
      (o) =>
        o !== m &&
        !o.on &&
        !o.hidden &&
        !o.fly &&
        !(o.gait > 0.1) &&
        Math.hypot(m.x - o.x, m.z - o.z) < 0.7 * this.big,
    );
  }
  // Is it one of three that stand side by side, as if lined up?
  lined(m) {
    const at = (o, y) => this.project(this.v.set(o.x, y, o.z)),
      tall = at(m, 0)[1] - at(m, 1)[1],
      row = this.all
        .filter((o) => !o.on && !o.hidden && !o.fly && !(o.gait > 0.1))
        .map((o) => [o, ...at(o, 0.5)])
        .sort((a, b) => a[1] - b[1]);
    return row.some((_, i) => {
      const [a, b, c] = row.slice(i, i + 3);
      if (!c || ![a, b, c].some(([o]) => o === m)) return false;
      const high = [a[2], b[2], c[2]];
      return (
        Math.max(...high) - Math.min(...high) < tall * 0.33 &&
        Math.max(b[1] - a[1], c[1] - b[1]) < tall * 2.3
      );
    });
  }
  // Would it stand in front of blocks of its own colour?
  alike(m, x, z) {
    const own = this.twins?.[m.n];
    if (!own?.length) return false;
    const [a, b] = this.project(this.v.set(x, 0.55, z)),
      e = this.size(x, z) * 0.2;
    return own.some(
      (n) => a > n[0] - e && a < n[2] + e && b > n[1] - e && b < n[3] + e,
    );
  }
  // A good place to stand: in full view, off the words, clear of the others and near "x, z".
  // "ok" can rule out parts of the screen, from left to right.
  spot(m, x, z, far = 0.35, ok = null) {
    const mask = this.mask;
    let best = -1,
      cost = 1e9;
    for (let c = 0; c < CELLS; c++) {
      if (this.solid[c] || this.veil[c] > 0.5) continue;
      const a = X(c),
        b = Z(c);
      const own =
        (this.alike(m, a, b) ? 7 : 0) +
        mask[c] * 40 +
        // Behind a name only where the next best place is inside somebody else.
        (this.named(a, b) ? 45 : 0);
      let q =
        Math.hypot(a - x, b - z) * far * 3 +
        own +
        Math.min(3, this.front?.[c] ?? 0) * 1.2;
      if (q >= cost) continue;
      const [sx, sy] = this.project(this.v.set(a, 0.5, b));
      if (ok && !ok(sx)) continue;
      let line = 0;
      for (const o of this.all) {
        if (o === m || o.on) continue;
        const [ox, oz] = o.dest || [o.x, o.z],
          d = Math.min(
            Math.hypot(a - ox, b - oz),
            // Somebody may have been pushed away from where it wanted to be.
            o.job || o.path ? 9 : Math.hypot(a - o.x, b - o.z),
          );
        if (d < 1.4) q += 50;
        else if (d < 2.4) q += (2.4 - d) * (this.screen[0] > 800 ? 4 : 2);
        const [px, py] = this.project(this.v.set(ox, 0.5, oz)),
          size = this.size(a, b);
        if (Math.abs(px - sx) < size * 0.8 && Math.abs(py - sy) < size * 0.9)
          q += 60;
        if (Math.abs(py - sy) < size * 0.35 && Math.abs(px - sx) < size * 5)
          line++;
      }
      // Three side by side look lined up.
      if (line > 1) q += 14;
      if (q < cost) {
        cost = q;
        best = c;
      }
    }
    return best < 0 ? null : [X(best), Z(best)];
  }
  size(x, z) {
    const a = this.project(this.v.set(x, 0, z))[1];
    return a - this.project(this.v.set(x, 1, z))[1];
  }

  // ---- Small actions, one step per frame
  *wait(s) {
    for (let t = 0; t < s; t += yield);
  }
  // With "easy", the exact spot does not matter: whoever cannot get there just stops.
  *walk(m, x, z, { pace = 3.1, wide = false, near = 0, easy = false } = {}) {
    m.dest = [x, z];
    // Whatever it is carrying has to fit through the hatch too.
    const dive = () =>
      this.hide(
        m,
        [x, z],
        [...this.loads.values()].find((l) => l.up && l.by === m),
      );
    const cells = this.route(cellOf(m.x, m.z), cellOf(x, z), wide, m);
    if (cells.blocked || cells.length > 62) {
      if (easy) m.dest = null;
      else yield* dive();
      return;
    }
    let p = cells.map((c) => [X(c), Z(c)]);
    p[0] = [m.x, m.z];
    if (!near) p[p.length - 1] = [x, z];
    for (let k = 0; k < 3; k++)
      p = p.map((q, i) =>
        p[i - 1] && p[i + 1]
          ? [
              (p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4,
              (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4,
            ]
          : q,
      );
    let i = 0,
      v = 0,
      patience = 0.8,
      stuck = 0,
      best = 1e9,
      left = p.reduce(
        (s, q, k) =>
          k ? s + Math.hypot(q[0] - p[k - 1][0], q[1] - p[k - 1][1]) : 0,
        0,
      );
    while (i < p.length - 1) {
      const dt = yield;
      // Two who want the same spot can hold each other up. Whoever gets no nearer for a second is close enough, or takes the way under the floor.
      const rest = Math.hypot(x - m.x, z - m.z) + (p.length - i) * 0.5;
      if (rest < best - 0.08) {
        best = rest;
        stuck = 0;
      } else if ((stuck += dt) > 1.1) {
        if (easy) m.dest = null;
        else if (Math.hypot(x - m.x, z - m.z) > 0.9) yield* dive();
        return;
      }
      // Being pushed aside on the way can make it longer than planned.
      if (near && left < near) break;
      // A block is flying across the way: not with another one on the hands.
      if (this.under(m, p[i + 1])) {
        v *= Math.exp(-dt * 14);
        continue;
      }
      // Somebody is in the way: let them pass, but not for ever.
      const who = patience > 0 && this.ahead(m, p[i + 1]);
      if (who) {
        patience -= dt;
        // Whoever only stands about makes room instead of being pushed along.
        if (patience < 0.6 && !who.job && !who.busy && !who.load && !this.move)
          who.job = this.sidestep(who, m, p[i + 1]);
        v *= Math.exp(-dt * 14);
        continue;
      }
      // Somebody at work does not move away. Whoever only strolls stops there, instead of pressing on against it, and picks another way the next time.
      if (patience <= 0 && m.job?.light) {
        const o = this.ahead(m, p[i + 1]);
        if (o && (o.busy || o.load) && !(o.gait > 0.1)) {
          m.dest = null;
          return;
        }
      }
      v +=
        (Math.min(pace, 1.1 + Math.max(0, left) * 3.2) - v) *
        Math.min(1, dt * (pace > 6 ? 20 : 9));
      let go = v * dt;
      left -= go;
      while (go > 0 && i < p.length - 1) {
        const [a, b] = p[i + 1],
          d = Math.hypot(a - m.x, b - m.z);
        if (d > 0.01) m.want = Math.atan2(a - m.x, b - m.z);
        if (d <= go) {
          m.x = a;
          m.z = b;
          go -= d;
          i++;
        } else {
          m.x += ((a - m.x) / d) * go;
          m.z += ((b - m.z) / d) * go;
          go = 0;
        }
      }
    }
  }
  // Would this step bring the block on the hands closer to one that is on its way through the air?
  under(m, to) {
    const all = [...this.loads.values()];
    if (!all.some((l) => l.up && l.by === m)) return false;
    const [x, y, z] = this.over(m);
    return all.some(
      (l) =>
        l.air &&
        l.by !== m &&
        this.way(l).some((p) => {
          const d = Math.hypot(p[0] - to[0], p[1] - y, p[2] - to[1]);
          return d < 1.5 && d < Math.hypot(p[0] - x, p[1] - y, p[2] - z);
        }),
    );
  }
  ahead(m, to) {
    const a = to[0] - m.x,
      b = to[1] - m.z,
      l = Math.hypot(a, b) || 1;
    return this.all.find((o) => {
      if (o === m || o.on || o.hidden || o.fly) return false;
      const x = o.x - m.x,
        z = o.z - m.z,
        d = Math.hypot(x, z);
      // Of two on the move, the lower number goes first.
      if (o.gait > 0.4 && o.n > m.n) return false;
      const room = m.reach > 0.5 && o.reach > 0.5 ? 1.75 : 1.05 * this.big;
      return d < room && d > 0.01 && (a * x + b * z) / l / d > 0.45;
    });
  }
  // A step to the side, off the line that "m" is walking.
  *sidestep(o, m, to) {
    const a = to[0] - m.x,
      b = to[1] - m.z,
      l = Math.hypot(a, b) || 1,
      // The side it stands on already.
      s = (o.x - m.x) * -b + (o.z - m.z) * a < 0 ? -1.5 : 1.5,
      off = this.spot(o, o.x - (b / l) * s, o.z + (a / l) * s, 1);
    if (off && Math.hypot(off[0] - o.x, off[1] - o.z) < 3)
      yield* this.walk(o, ...off, { easy: true });
  }
  // Nobody stands inside anybody: whoever gets too close is nudged aside.
  jostle(dt) {
    const loose = this.all.filter(
      (m) => !m.on && !m.fly && !m.hidden && m.y < 0.05,
    );
    for (const m of loose)
      for (const o of loose) {
        if (o.n <= m.n) continue;
        const laden = m.reach > 0.5 && o.reach > 0.5,
          near = laden ? 1.5 : 0.86 * this.big;
        let x = o.x - m.x,
          z = o.z - m.z,
          d = Math.hypot(x, z);
        if (d >= near) continue;
        const push = (near - d) * Math.min(1, dt * 9);
        // Exactly in the same place there is no direction yet.
        if (d < 0.02) [x, z, d] = [Math.cos(m.n), Math.sin(m.n), 1];
        for (const [q, s] of [
          [m, -1],
          [o, 1],
        ]) {
          // Those with a block in their hands or a planned way through the rubble keep going.
          if ((q.reach > 0.3 && !laden) || (this.move && q.path)) continue;
          const a = q.x + (x / d) * push * s,
            b = q.z + (z / d) * push * s;
          if (
            Math.max(Math.abs(a), Math.abs(b)) < R &&
            // With a block overhead there has to be room for that, too.
            this.open(cellOf(a, b), q.reach > 0.3) &&
            // Never out of the picture or in front of the words.
            this.veil[cellOf(a, b)] <=
              Math.max(2.5, this.veil[cellOf(q.x, q.z)]) &&
            // The grid is coarse, so next to a block the real distance counts.
            (this.move ||
              !this.blocks?.some(
                ([p]) =>
                  p[1] < 1.7 &&
                  Math.hypot(p[0] - a, p[2] - b) < 0.6 + 0.42 * this.big,
              ))
          )
            [q.x, q.z] = [a, b];
        }
        // Wedged into each other: whoever is free finds itself another place.
        if (
          Math.hypot(o.x - m.x, o.z - m.z) < 0.7 * this.big &&
          !this.move &&
          this.ready
        ) {
          const q = [m, o].find((r) => this.idles(r));
          if (q) this.budge(q, dt);
        }
      }
    // Called away on its way past a block, somebody can come to a halt half inside it.
    if (this.move || !this.ready) return;
    for (const m of loose)
      if (
        this.idles(m) &&
        this.blocks.some(
          ([p]) =>
            p[1] < 1.2 &&
            Math.hypot(p[0] - m.x, p[2] - m.z) < 0.35 + 0.3 * this.big,
        )
      )
        this.budge(m, dt);
  }
  // Stands about with nothing to do, or only looks at something.
  idles(m) {
    return !m.busy && !m.load && (!m.job || (m.job.light && !(m.gait > 0.1)));
  }
  // Stuck for a moment: it finds itself another place.
  budge(m, dt) {
    if ((m.tight = (m.tight || 0) + dt) <= 0.3) return;
    m.tight = 0;
    const s = this.spot(m, m.x, m.z);
    if (!s) return;
    if (m.job) this.stop(m);
    m.job = this.walk(m, ...s, { easy: true });
  }
  *face(m, x, z) {
    m.want = Math.atan2(x - m.x, z - m.z);
    while (Math.abs(wrap(m.want - m.yaw)) > 0.12) yield;
  }
  // A leap along an arc. "to" is asked every step, because signs and shoulders move. "way" bends it, to clear the edge of something large: "on" goes up first and then over, "off" the other way round.
  // How far a leap has come at a share of its time: across, and up.
  arc(t, rise, way) {
    // Going up behind a sign it climbs first and only then comes forward.
    const soon = 1 - (1 - t) ** 2;
    return [
      rise ? t ** 5 : way === "on" ? t * t : way === "off" ? soon : t,
      rise || way === "on" ? soon : way === "off" ? t * t : t,
    ];
  }
  // The lowest leap that touches nothing on its way. "height" says how high things are at a place.
  lowest(a, b, way, height) {
    for (let high = 0.4; high < 2.2; high += 0.1) {
      let free = true;
      for (let t = 0.05; t < 1 && free; t += 0.05) {
        const [k, up] = this.arc(t, false, way),
          x = a[0] + (b[0] - a[0]) * k,
          z = a[2] + (b[2] - a[2]) * k,
          y = a[1] + (b[1] - a[1]) * up + 4 * high * t * (1 - t);
        free = [-0.3, 0, 0.3].every((d) => height(x + d, z) < y + 0.1);
      }
      if (free) return high;
    }
    return 2.2;
  }
  *leap(m, to, high = 1, secs = 0.5, rise = false, way = "") {
    m.on = null;
    for (let t = 0; t < 0.13; t += yield) m.squash = 1 - (t / 0.13) * 0.3;
    const a = [m.x, m.y, m.z];
    m.fly = true;
    for (let t = 0; t < 1;) {
      const b = to();
      const [k, up] = this.arc(t, rise, way);
      m.x = a[0] + (b[0] - a[0]) * k;
      m.z = a[2] + (b[2] - a[2]) * k;
      m.y = a[1] + (b[1] - a[1]) * up + 4 * high * t * (1 - t);
      // The legs push it off: it stretches out of the crouch while it rises.
      m.squash =
        1 +
        0.22 * Math.sin(Math.PI * t) -
        0.3 * Math.max(0, 1 - (t * secs) / 0.06);
      m.reach = Math.max(m.reach, 1);
      t += (yield) / secs;
    }
    const b = to();
    [m.x, m.y, m.z] = b;
    m.fly = false;
    m.reach = 0;
    this.knock(0.35, 2.2);
    for (let t = 0; t < 0.16; t += yield)
      m.squash = 1 - 0.28 * Math.sin((Math.PI * t) / 0.16);
    m.squash = 1;
  }
  *hop(m, high = 0.42) {
    // Next to the words or under a block only a small one.
    if (!m.on && !this.free(m.x, m.z)) high = 0.08;
    yield* this.leap(m, () => [m.x, m.on ? m.y : 0, m.z], high, 0.34);
  }
  // The odd shortcut under the floor.
  // No clear way with a block overhead: both go down the hatch and come up where it is needed.
  *dive(m, load) {
    m.busy = true;
    yield* this.hide(m, null, load);
    if (this.loads.get(load.traj) === load && load.by === m)
      yield* this.lay(m, load);
    m.busy = false;
  }
  *hide(m, to, load = null) {
    // From here on nobody may call it away.
    if (m.job) m.job.light = false;
    const deep = load ? 2.7 : 1.5,
      wide = load ? 0.95 : 0.6;
    this.stats.hatch++;
    m.hidden = true;
    // Out of a jump it comes down first. It may be on its way out of the words.
    while (m.down) yield;
    const from = m.y;
    m.hatch.position.set(m.x, -0.004, m.z);
    animate(m.hatch, {
      scaleX: wide,
      scaleZ: wide,
      duration: 160,
      ease: "outBack",
    });
    for (let t = 0; t < 0.22; t += yield)
      m.y = from - (deep + from) * sm(t / 0.22);
    m.y = -deep;
    yield* this.emerge(m, to, load);
  }
  // From wherever it is under the floor, up again: at a given place, or anywhere good once all is quiet.
  *emerge(m, to, load = null) {
    const deep = load ? 2.7 : 1.5,
      wide = load ? 0.95 : 0.6;
    while (m.y > -deep) m.y -= (yield) * 7;
    m.y = -deep;
    animate(m.hatch, { scaleX: 0.01, scaleZ: 0.01, duration: 140 });
    while (!to) {
      yield;
      if (!this.move && this.ready)
        to = (load &&
          this.loads.get(load.traj) === load &&
          (load.front || load.stand)) ||
          this.spot(m, m.x, m.z) || [m.x, m.z];
    }
    yield* this.wait(0.2);
    // Not right under somebody's feet.
    for (
      let t = 0;
      t < 1.2 &&
      !this.move &&
      this.all.some(
        (o) =>
          o !== m &&
          !o.on &&
          !o.hidden &&
          Math.hypot(o.x - to[0], o.z - to[1]) < 0.8 * this.big,
      );
    )
      t += yield;
    m.x = to[0];
    m.z = to[1];
    m.hatch.position.set(m.x, -0.004, m.z);
    animate(m.hatch, {
      scaleX: [0.01, wide],
      scaleZ: [0.01, wide],
      duration: 160,
      ease: "outBack",
    });
    yield* this.wait(0.08);
    for (let t = 0; t < 0.42; t += yield)
      m.y = -deep + deep * sm(t / 0.42) + Math.sin((Math.PI * t) / 0.42) * 0.6;
    m.y = 0;
    if (!load) this.settles(m, 0.14);
    m.hidden = false;
    animate(m.hatch, { scaleX: 0.01, scaleZ: 0.01, duration: 160 });
  }

  // ---- Jobs
  // Bring a block from the rubble and set it in its place.
  *haul(m, load) {
    m.busy = true;
    if (!load.up) yield* this.pick(m, load);
    yield* this.lay(m, load);
  }
  // Up onto the hands.
  *pick(m, load) {
    m.busy = true;
    const [a, b] = load.beside;
    if (Math.hypot(m.x - a, m.z - b) > 0.2)
      yield* this.walk(m, a, b, { pace: 5 });
    yield* this.face(m, load.p[0], load.p[2]);
    load.by = m;
    const from = load.p.slice(),
      turn = load.q;
    m.squash = 0.8;
    for (let t = 0; t < 0.26; t += yield) {
      const k = Math.min(1, t / 0.26),
        top = this.over(m);
      m.reach = k;
      m.squash = 0.8 + 0.2 * k;
      load.p = [
        from[0] + (top[0] - from[0]) * k,
        from[1] + (top[1] - from[1]) * Math.sin((k * Math.PI) / 2),
        from[2] + (top[2] - from[2]) * k,
      ];
      load.q = slerp(turn, facing(m.yaw), k);
    }
    m.squash = 1;
    load.up = true;
    this.knock(0.5, 1.6);
    m.reach = 1;
  }
  // The floor as it is while the rubble lies still.
  rubble(blocks) {
    this.solid = this.floor(blocks, this.wide);
    this.fat = this.floor(blocks, 1.42, 1 + this.high);
  }
  // Put a carried block where it belongs.
  // Several blocks may be in the air at once, as long as their ways do not cross.
  way(l) {
    const out = [l.p, l.gate, l.home],
      high = l.front ? 0 : l.high || 1;
    for (let t = 0.1; t < 1; t += 0.1)
      out.push(
        l.p.map(
          (v, i) =>
            v + (l.gate[i] - v) * t + (i === 1 ? 4 * high * t * (1 - t) : 0),
        ),
      );
    return out;
  }
  *turnToLay(load) {
    load.queue = true;
    for (let t = 0; t < 3; t += yield) {
      const mine = this.way(load),
        meets = (all, room = 1.75) =>
          all.some((a) =>
            mine.some((b) => Math.hypot(...a.map((v, i) => v - b[i])) < room),
          );
      if (
        ![...this.loads.values()].some((l) => {
          if (l === load) return false;
          if (l.air) return meets(this.way(l));
          // Somebody is standing or walking there with another block. Of two who wait for each other, the first in line goes.
          return (
            l.up &&
            // Perhaps the other one is only waiting to get past here.
            meets([l.p], t > 1.8 ? 1.15 : t > 0.6 ? 1.35 : 1.75) &&
            !(l.queue && t > 0.5 && l.id > load.id)
          );
        })
      )
        break;
    }
    load.queue = false;
    load.air = true;
  }
  // On a long way round the build there is often a spot much earlier from which the block can be thrown.
  shortcut(m, load) {
    const cells = this.route(
        cellOf(m.x, m.z),
        cellOf(...(load.front || load.stand)),
        true,
        m,
      ),
      { gate } = load,
      top = this.high;
    for (let k = 0; k < cells.length - 5; k += 2) {
      const c = cells[k],
        x = k ? X(c) : m.x,
        z = k ? Z(c) : m.z;
      if (this.tall[c] > 0.5 || Math.hypot(gate[0] - x, gate[2] - z) > 9)
        continue;
      for (const high of [1.1, 2, 3.2]) {
        let clear = true;
        for (let t = 0.06; t < 1 && clear; t += 0.05) {
          const p = [
              x + (gate[0] - x) * t,
              top + (gate[1] - top) * t + 4 * high * t * (1 - t),
              z + (gate[2] - z) * t,
            ],
            [a, b] = this.project(this.v.set(...p));
          clear =
            !this.words.some(
              (w) =>
                a > w[0] - 40 && a < w[2] + 40 && b > w[1] - 40 && b < w[3],
            ) &&
            this.taken.every(
              ([q], i) =>
                i === load.id ||
                Math.hypot(...q.map((v, n) => v - p[n])) > 1.54,
            );
        }
        if (!clear) continue;
        load.front = null;
        load.stand = [x, z];
        load.high = high;
        return;
      }
    }
  }
  *lay(m, load) {
    const { gate } = load;
    if (!load.crew) this.shortcut(m, load);
    if (load.front) {
      // Low places: walk over and set it down.
      yield* this.walk(m, ...load.front, { pace: 5.6, wide: true });
      yield* this.face(m, load.home[0], load.home[2]);
      yield* this.turnToLay(load);
      load.up = false;
      const top = load.p.slice(),
        q0 = load.q;
      for (let t = 0; t < 0.26; t += yield) {
        const k = sm(t / 0.26);
        load.p = top.map((v, i) => v + (gate[i] - v) * k);
        load.p[1] = top[1] + (gate[1] - top[1]) * k * k;
        load.q = slerp(q0, load.turn, k);
        m.reach = 1 - k * 0.5;
      }
    } else {
      // High places: take aim, crouch and throw.
      if (load.stand)
        yield* this.walk(m, ...load.stand, { pace: 5.6, wide: true });
      yield* this.face(m, load.home[0], load.home[2]);
      yield* this.turnToLay(load);
      m.nod = -0.35;
      for (let t = 0; t < 0.22; t += yield)
        m.squash = 1 - 0.32 * Math.sin((Math.PI * t) / 0.25);
      load.up = false;
      m.nod = 0;
      const top = load.p.slice(),
        q0 = load.q,
        secs = 0.42 + Math.hypot(gate[0] - top[0], gate[2] - top[2]) * 0.03;
      this.knock(0.6, 2.2);
      for (let t = 0; t < 1; t += (yield) / secs) {
        load.p = top.map((v, i) => v + (gate[i] - v) * t);
        load.p[1] += 4 * load.high * t * (1 - t);
        load.q = slerp(q0, load.turn, sm(t));
        m.reach = Math.max(0, 1 - t * 2);
        m.squash = 1 + 0.18 * Math.max(0, 1 - t * 4);
      }
      m.squash = 1;
    }
    // Square to its place before it goes in, even if the last frame came late.
    load.q = load.turn;
    for (let t = 0; t < 0.12; t += yield)
      load.p = gate.map((v, i) => v + (load.home[i] - v) * (t / 0.12));
    this.drop(load);
    m.reach = 0;
    this.stats.carried++;
    this.knock(1, 0.9);
    if (load.front) this.ring(load.home[0], load.home[2], 0.6, 7);
    if (load.front)
      this.puff(
        load.home[0] + load.dir[0] * 0.6,
        load.home[2] + load.dir[2] * 0.6,
        4,
        0.7,
      );
    this.glow(load.id);
    m.joy = 0.9;
    m.busy = false;
    yield* this.hop(m);
  }
  // Two of them look after the finished build: one pulls a block out and tosses it over, the other checks it and puts it back.
  *service(m, mate) {
    const load = this.loose(m);
    if (!load) {
      this.next = Math.min(this.next, this.time() + 0.4);
      return;
    }
    const { front, dir } = load,
      wide = (c) => this.fat[c] || this.tall[c] > 0.5,
      mask = this.mask;
    let pair = null,
      cost = 1e9;
    for (let c = 0; c < CELLS; c++) {
      const x = X(c),
        z = Z(c),
        d = Math.hypot(x - front[0], z - front[1]);
      if (d < 0.8 || d > 3 || wide(c)) continue;
      for (let k = 0; k < 8; k++) {
        const a = x + Math.sin(k * 0.7854) * 1.9,
          b = z + Math.cos(k * 0.7854) * 1.9;
        if (Math.abs(a) > R || Math.abs(b) > R || wide(cellOf(a, b))) continue;
        // The helper must not wait where the other one has to stand first.
        if (Math.hypot(a - front[0], b - front[1]) < 1.3 * this.big) continue;
        // The block flies between them, so that stretch has to be clear too.
        if (
          [0.25, 0.5, 0.75].some(
            (t) => this.arch[cellOf(x + (a - x) * t, z + (b - z) * t)],
          )
        )
          continue;
        if (
          this.all.some(
            (o) =>
              o !== m &&
              o !== mate &&
              !o.on &&
              Math.min(
                Math.hypot(o.x - a, o.z - b),
                Math.hypot(o.x - x, o.z - z),
              ) < 1.3,
          )
        )
          continue;
        let q =
          d +
          Math.hypot(a - mate.x, b - mate.z) * 0.4 -
          (dir[0] * (x - front[0]) + dir[2] * (z - front[1])) * 0.5 +
          // Not before the signs of the open entry, if there is another place.
          (mask[c] + mask[cellOf(a, b)]) * 4;
        if (q >= cost) continue;
        // Rather at an angle to the visitor: two side by side and anybody next to them make a row of three.
        const high = this.project(this.v.set(x, 0.5, z))[1],
          low = this.project(this.v.set(a, 0.5, b))[1],
          flat = this.size(x, z) * 0.36;
        if (Math.abs(high - low) < flat) {
          q += 0.7;
          for (const o of this.all) {
            if (o === m || o === mate || o.on || o.hidden) continue;
            const [ox, oz] = o.dest || [o.x, o.z],
              at = this.project(this.v.set(ox, 0.5, oz))[1];
            if (Math.abs(at - high) < flat) q += 1.2;
          }
        }
        if (q < cost) {
          cost = q;
          pair = [
            [x, z],
            [a, b],
          ];
        }
      }
    }
    if (!pair) {
      // Nothing within reach from here: somebody else tries at once.
      this.next = Math.min(this.next, this.time() + 0.4);
      return;
    }
    this.served = true;
    const [here, there] = pair;
    m.busy = mate.busy = true;
    m.dest = here;
    mate.dest = there;
    load.crew = [m, mate];
    this.out = load;
    mate.job = this.receive(mate, m, load, there);
    yield* this.walk(m, ...front, { pace: 3.8 });
    yield* this.face(m, load.home[0], load.home[2]);
    m.reach = 0.5;
    yield* this.wait(0.16);
    // By now it may have got a sign, or be what the words are about.
    if (this.hands || this.topic?.has(load.id) || this.signed?.(load.id)) {
      this.stop(mate);
      m.busy = false;
      m.dest = null;
      m.reach = 0;
      this.served = false;
      return;
    }
    this.loads.set(load.traj, load);
    this.knock(0.5, 1.4);
    m.squash = 0.86;
    for (let t = 0; t < 1; t += (yield) / 0.34)
      load.p = load.home.map((v, i) => v + (load.gate[i] - v) * sm(t));
    load.by = m;
    for (let t = 0; t < 1; t += (yield) / 0.3) {
      const k = sm(t),
        top = this.over(m);
      m.reach = 0.5 + k * 0.5;
      m.squash = 0.86 + 0.14 * k;
      load.p = load.gate.map((v, i) => v + (top[i] - v) * k);
      load.q = slerp(load.turn, facing(m.yaw), k);
    }
    m.reach = 1;
    m.squash = 1;
    load.up = true;
    yield* this.walk(m, ...here, { pace: 3.1, wide: true });
    while (!load.met) yield;
    yield* this.face(m, mate.x, mate.z);
    for (let t = 0; t < 0.2; t += yield)
      m.squash = 1 - 0.25 * Math.sin((Math.PI * t) / 0.2);
    // Over it goes.
    load.up = false;
    mate.reach = 1;
    const from = load.p.slice(),
      q0 = load.q;
    this.knock(0.5, 2.2);
    for (let t = 0; t < 1; t += (yield) / 0.52) {
      const to = this.over(mate);
      load.p = from.map((v, i) => v + (to[i] - v) * t);
      load.p[1] += 4 * 0.95 * t * (1 - t);
      load.q = slerp(q0, facing(mate.yaw), t);
      m.reach = Math.max(0, 1 - t * 2);
      m.squash = 1 + 0.16 * Math.max(0, 1 - t * 4);
    }
    m.squash = 1;
    m.reach = 0;
    load.by = mate;
    load.up = load.caught = true;
    while (this.loads.has(load.traj)) {
      m.want = Math.atan2(mate.x - m.x, mate.z - m.z);
      yield;
    }
    m.joy = 0.9;
    m.busy = false;
    yield* this.hop(m, 0.5);
  }
  *receive(m, o, load, at) {
    yield* this.walk(m, ...at, { pace: 3.8 });
    yield* this.face(m, o.x, o.z);
    load.met = true;
    while (!load.caught) {
      m.want = Math.atan2(o.x - m.x, o.z - m.z);
      yield;
    }
    this.knock(0.6, 1.1);
    for (let t = 0; t < 0.22; t += yield)
      m.squash = 1 - 0.3 * Math.sin((Math.PI * t) / 0.22);
    m.squash = 1;
    // A good look from below, and a little shake to hear whether anything rattles.
    m.nod = -0.4;
    for (let k = 0; k < 2; k++) {
      yield* this.wait(0.16);
      for (let t = 0; t < 0.16; t += yield)
        m.squash = 1 - 0.12 * Math.sin((Math.PI * t) / 0.16);
      m.squash = 1;
      this.knock(0.25, 2.8);
    }
    m.nod = 0;
    yield* this.lay(m, load);
    m.busy = false;
  }
  // Where a carried block sits: right on the raised hands.
  over(m) {
    return [m.x, m.y + 0.5 + this.big * this.tall_(m) + this.bob(m), m.z];
  }
  // How high it stands: its knees go on giving after a landing, when its job has moved on already.
  tall_(m) {
    return m.squash * (1 - m.give * Math.sin(Math.PI * (1 - m.dent) ** 0.6));
  }
  settles(m, give) {
    m.dent = 1;
    m.give = give;
  }
  // Highest between two steps, lowest over the foot it stands on.
  bob(m) {
    return (
      Math.sin(m.stride) ** 2 *
      0.035 *
      Math.max(m.gait || 0, 0.7 * (m.pat || 0))
    );
  }
  // A block in the build that can be pulled straight out towards the visitor.
  loose(m) {
    const out = [],
      eye = [Math.sin(this.facing), Math.cos(this.facing)],
      // The level sides of a block, or nothing if it is tilted.
      sides = ([x, y, z, w]) => {
        const axes = [
            [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
            [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
            [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
          ],
          level = axes.filter((v) => Math.abs(v[1]) < 0.02);
        return level.length === 2 ? level : null;
      },
      own = this.taken.map(([, q]) => sides(q)),
      // Do these two stand square to each other?
      even = (i, k) =>
        own[i] &&
        own[k] &&
        [0, 1].includes(
          Math.round(
            Math.abs(
              own[i][0][0] * own[k][0][0] + own[i][0][2] * own[k][0][2],
            ) * 50,
          ) / 50,
        ),
      clear = (p, id) =>
        !this.taken.some(([b], i) => {
          if (i === id) return false;
          const d = b.map((v, x) => v - p[x]);
          if (!even(i, id)) return Math.hypot(...d) < 1.36;
          const flat = own[id].map((s) => Math.abs(s[0] * d[0] + s[2] * d[2]));
          return Math.max(...flat, Math.abs(d[1])) < 0.985;
        });
    const mask = this.mask;
    this.blocks.forEach(([home, turn], id) => {
      if (home[1] > 1.6 || !own[id] || this.fixed?.[id]) return;
      // The part the words are about stays whole.
      if (this.topic?.has(id) || this.signed?.(id)) return;
      for (const dir of own[id].flatMap((s) => [s, s.map((v) => -v)])) {
        const seen = dir[0] * eye[0] + dir[2] * eye[1];
        if (seen < 0.25) continue;
        const front = [home[0] + dir[0] * 2.15, home[2] + dir[2] * 2.15];
        if (Math.abs(front[0]) > R || Math.abs(front[1]) > R) continue;
        const c = cellOf(...front);
        if (this.fat[c] || this.tall[c] > 0.5) continue;
        let free = true;
        for (let n = 0.25; n < 2.7 && free; n += 0.25)
          free = clear(
            home.map((v, i) => v + dir[i] * n),
            id,
          );
        // And the way from there onto the raised hands.
        const high = this.high;
        for (let k = 0.2; k <= 1 && free; k += 0.2)
          free = !this.taken.some(
            ([b], i) =>
              i !== id &&
              Math.hypot(
                b[0] - home[0] - dir[0] * (1.3 + 0.85 * k),
                b[1] - home[1] - (high - home[1]) * k,
                b[2] - home[2] - dir[2] * (1.3 + 0.85 * k),
              ) <
                (k < 0.3 ? 1 : 1.3) +
                  // Places where a tool steps out of the cube come after the blocks. It tilts a little on its way up, so it keeps clear of them.
                  (i > 63 && i < this.blocks.length ? 0.4 : 0),
          );
        if (free)
          out.push({
            traj: id,
            id,
            p: home.slice(),
            q: turn,
            home,
            turn,
            dir,
            front,
            gate: home.map((v, i) => v + dir[i] * 1.3),
            cost:
              Math.hypot(front[0] - m.x, front[1] - m.z) * 0.3 -
              seen * 2 +
              // Rather one where they do not stand before the signs of the open entry.
              mask[c] * 6 +
              Math.random() * 1.6,
          });
      }
    });
    return out.sort((a, b) => a.cost - b.cost)[0];
  }
  // Whatever is out goes straight back. Returns how long that takes.
  recall(ahead = this.stands()) {
    return Math.max(
      0,
      ...[...this.loads.values()].map((l) => this.toss(l, ahead) + 10),
    );
  }
  // Where everything will be so many seconds from now, if nothing moves by itself.
  stands() {
    const all = this.drawn();
    return () => all;
  }
  // A block leaves the hands for its place in the plan. If that is moving (live), it is met on the way. ahead(s) tells where all blocks will be in s seconds.
  toss(l, ahead = this.stands()) {
    if (l.gone) return 0;
    l.gone = true;
    l.up = l.go = l.air = false;
    if (l.by) l.by.reach = 0;
    const pair = l.crew ?? [];
    l.by = l.crew = null;
    // Nobody goes on working on a block that is on its way home.
    for (const m of pair) if (m.job) this.stop(m);
    // Nobody goes on carrying what is already on its way.
    for (const m of this.all) if (m.load === l) m.load = null;
    const near =
      l.live || Math.hypot(...l.p.map((v, i) => v - l.home[i])) < 1.15;
    l.trip = {
      t: 0,
      from: l.p.slice(),
      q0: l.q,
      gate: near ? null : l.gate,
      ...this.detour(l, near, ahead),
    };
    return l.trip.secs * 1000;
  }
  // The shortest way that meets nobody: straight if possible, otherwise in a bow, and slower if there is a lot going on.
  detour(l, near, ahead) {
    const eye = [Math.sin(this.facing), 0, Math.cos(this.facing)],
      side = [eye[2], 0, -eye[0]],
      ways = [[0, 0, 0]],
      own = l.live ? l.traj : (l.at ?? l.id),
      seen = [];
    for (const far of [0.8, 1.6, 2.6, 4])
      for (const [u, e, s] of BOWS)
        ways.push(
          [0, 1, 2].map(
            (a) => far * ((a === 1) * u + eye[a] * e + side[a] * s),
          ),
        );
    // Where the others are, seen every other frame.
    const others = (n) =>
      (seen[n] ??= ahead(n * LOOK).map(
        ([p, q], i) => i !== own && boxAt(p, q),
      ));
    let best = null,
      least = 1e9;
    for (const secs of l.live ? [0.23, 0.33, 0.45, 0.6] : [0.23, 0.33])
      for (const bow of ways) {
        const [end] = l.live ? ahead(secs)[l.traj] : [l.home],
          far =
            Math.hypot(...end.map((v, i) => v - l.p[i])) + Math.hypot(...bow);
        // Far away takes longer, or it would seem to jump.
        let cost =
          secs * 0.6 +
          Math.max(0, far / secs - 24) * 0.04 +
          Math.hypot(...bow) * 0.05;
        const trip = {
          from: l.p,
          q0: l.q,
          gate: near ? null : l.gate,
          secs,
          bow,
        };
        for (let n = 1; n * LOOK < secs && cost < least; n++) {
          const home = l.live ? ahead(n * LOOK)[l.traj] : [l.home, l.turn],
            me = boxAt(...this.onTrip(trip, (n * LOOK) / secs, home));
          for (const o of others(n)) {
            const c = o && clash(me, o);
            if (c && c.deep > 0.03) cost += 0.3 + c.deep;
          }
          if (me.p[1] < 0.45) cost += 1;
        }
        if (cost < least) {
          least = cost;
          best = { secs, bow };
        }
      }
    return best;
  }
  // Where it is after a share of its trip.
  onTrip({ from, q0, gate, bow }, share, [home, turn]) {
    const k = share < 0.5 ? 2 * share * share : 1 - 2 * (1 - share) ** 2,
      a = gate ? Math.min(1, k / 0.65) : k,
      b = gate ? Math.max(0, (k - 0.65) / 0.35) : 0,
      to = gate ?? home,
      out = Math.sin(Math.PI * a);
    return [
      from.map((v, i) => {
        const p = v + (to[i] - v) * a + bow[i] * out;
        return p + (home[i] - p) * b;
      }),
      slerp(q0, turn, a),
    ];
  }
  // Called before the blocks are drawn, so that whoever is met is where it will be seen.
  trips(dt) {
    for (const l of [...this.loads.values()]) {
      if (!l.trip) continue;
      l.trip.t += dt / l.trip.secs;
      if (l.trip.t >= 1) this.drop(l);
      else
        [l.p, l.q] = this.onTrip(
          l.trip,
          l.trip.t,
          l.live?.() || [l.home, l.turn],
        );
    }
  }
  drop(load) {
    if (this.loads.get(load.traj) === load) this.loads.delete(load.traj);
    for (const m of this.all) if (m.load === load) m.load = null;
    if (load.by) load.by.reach = 0;
  }
  // Up onto the plank at its free end, then along it to nudge the letters. Never across the words.
  *climb(m, sign, { from, x: goal, y, row, side, edge }) {
    m.busy = true;
    const s = this.sign,
      // Where the sign will stand once the camera has settled, not where it happens to be now.
      spot = (px) => [s.x + s.nz * px * s.scale, s.z - s.nx * px * s.scale],
      out = Math.sign(from),
      // On its way up and down it passes in front of no card. The first of the words is the plank, the last one the letters.
      clear = (p) => {
        const end = sign.world(from, y, 0);
        for (let t = 0; t < 1.01; t += 0.1) {
          const [a, b] = this.project(
              this.v.set(
                p[0] + (end.x - p[0]) * t,
                end.y * t + 0.5 + 3.6 * t * (1 - t),
                p[1] + (end.z - p[1]) * t,
              ),
            ),
            e = this.size(...p) * 0.4;
          if (
            this.words
              .slice(1, -1)
              .some(
                (w) =>
                  a + e > w[0] && a - e < w[2] && b + e > w[1] && b - e < w[3],
              )
          )
            return false;
        }
        return true;
      };
    let stand = null;
    if (edge) stand = this.aside(m);
    else
      for (const more of [0.95, 1.4, 1.9])
        for (const front of [0, 0.7, -0.7]) {
          const [a, b] = spot(from + (out * more) / s.scale),
            p = [a + s.nx * front, b + s.nz * front];
          if (
            !stand &&
            Math.max(Math.abs(p[0]), Math.abs(p[1])) < R &&
            this.open(cellOf(...p)) &&
            this.veil[cellOf(...p)] <= 5 &&
            clear(p)
          )
            stand = p;
        }
    if (!stand) {
      m.busy = false;
      return;
    }
    yield* this.walk(m, ...stand, { pace: 3.8 });
    let x = from;
    const at = () => {
        const p = sign.world(x, y, 0);
        return [p.x, p.y, p.z];
      },
      front = Math.atan2(s.nx, s.nz),
      stroll = function* (to) {
        const a = x,
          secs = Math.abs(to - a) * s.scale * 0.34;
        m.want = front + Math.sign(to - a) * 1.35;
        for (let t = 0, dt = 0; t < 1 && secs > 0.05; t += dt / secs) {
          const was = x;
          x = a + (to - a) * sm(Math.min(1, t));
          // It walks there like on the floor.
          m.tread = dt ? (Math.abs(x - was) * s.scale) / dt : 0;
          dt = yield;
        }
        m.tread = 0;
        x = to;
      };
    // Off the stage on one side and in again along the plank: on a phone there is no other way up.
    if (!edge) {
      yield* this.face(m, ...spot(from));
      yield* this.leap(m, at, 0.9, 0.6, true);
    }
    m.on = at;
    m.home = sign;
    m.want = front;
    m.busy = false;
    yield* stroll(goal);
    m.want = front;
    m.joy = 0.8;
    for (let k = 0; k < 3; k++) {
      yield* this.wait(1.1 + k * 0.8);
      m.want = front + side * 1.35;
      yield* this.wait(0.35);
      const lean = side * 7;
      for (let t = 0; t < 1; t += (yield) / 0.16) x = goal + lean * t;
      sign.bump(row, 0.55, side);
      this.knock(0.5, 1.4);
      m.nod = -0.3;
      for (let t = 0; t < 1; t += (yield) / 0.3) x = goal + lean * (1 - t);
      x = goal;
      yield* this.wait(0.4);
      m.nod = 0;
      m.want = front;
      yield* this.wait(3.4);
    }
    // Back the way it came.
    yield* stroll(from);
    m.busy = true;
    m.home = null;
    if (edge) {
      m.on = null;
      [m.x, m.y, m.z] = [stand[0], 0, stand[1]];
    } else yield* this.leap(m, () => [stand[0], 0, stand[1]], 0.5, 0.6);
    m.busy = false;
    const to = this.home(m);
    m.dest = to;
    yield* this.walk(m, ...to, { easy: true });
  }
  // The nearest patch of floor just beyond the right edge of the screen.
  aside(m) {
    let best = null,
      cost = 1e9;
    for (let c = 0; c < CELLS; c++) {
      if (this.solid[c]) continue;
      const x = X(c),
        z = Z(c),
        [a, b] = this.project(this.v.set(x, 0, z)),
        q = Math.hypot(x - m.x, z - m.z),
        half = this.size(x, z) * 0.6;
      if (
        q < cost &&
        a > this.screen[0] + half &&
        a < this.screen[0] + half * 3 &&
        b < this.screen[1] &&
        this.words.every((w) => b > w[3])
      ) {
        cost = q;
        best = [x, z];
      }
    }
    return best;
  }
  // Two of them stop for a word, then celebrate.
  *chat(m, o) {
    m.busy = true;
    const side = this.spot(m, o.x + (m.x > o.x ? 1.25 : -1.25), o.z, 1);
    if (side) yield* this.walk(m, ...side, { easy: true });
    if (!this.meets(m, o)) {
      m.busy = false;
      return;
    }
    o.job = this.listen(o, m);
    yield* this.face(m, o.x, o.z);
    for (let k = 0; k < 3; k++) {
      m.nod = 0.22;
      m.wave = k === 1 ? 0.7 : 0;
      yield* this.wait(0.22);
      m.nod = -0.12;
      yield* this.wait(0.5);
    }
    m.nod = 0;
    yield* this.wait(0.35);
    m.joy = 0.7;
    this.knock(0.4, 2.6);
    yield* this.hop(m, 0.5);
    m.busy = false;
  }
  // Is the other one still there and free, and near enough?
  meets(m, o) {
    return (
      !this.move &&
      !o.on &&
      !o.busy &&
      // Whoever is posted at a part stays there.
      o.keeps == null &&
      !o.fly &&
      !o.hidden &&
      Math.hypot(o.x - m.x, o.z - m.z) < 2.6
    );
  }
  *listen(o, m) {
    o.busy = true;
    yield* this.face(o, m.x, m.z);
    for (let k = 0; k < 3; k++) {
      yield* this.wait(0.4);
      o.nod = 0.2;
      yield* this.wait(0.2);
      o.nod = 0;
    }
    yield* this.wait(0.55);
    o.joy = 0.7;
    yield* this.hop(o, 0.5);
    o.busy = false;
  }
  // One rides on another's head for a while.
  *ride(m, o) {
    m.busy = true;
    // Straight up to it and off from there: a spot beside it can be taken by a label.
    yield* this.walk(m, o.x, o.z, { near: 1.5, easy: true });
    // Up there it would be in front of words, or in a block, that it does not touch from the floor.
    if (!this.meets(m, o) || !this.free(o.x, o.z)) {
      m.busy = false;
      return;
    }
    const top = () => [o.x, o.y + 0.7 * this.big * this.tall_(o), o.z];
    // Whatever the other one had begun by now, it only carries.
    o.job = null;
    o.nod = 0;
    o.busy = true;
    m.rides = o;
    o.bare = true;
    yield* this.face(m, o.x, o.z);
    yield* this.leap(m, top, 0.9, 0.42);
    m.on = top;
    const end = this.spot(o, -o.x * 0.7, Math.max(o.z, 1), 0.3);
    if (end && this.free(...end)) {
      const w = this.walk(o, ...end, { pace: 2.4, easy: true, wide: true });
      let dt = 0.016;
      while (!w.next(dt).done) {
        m.want = o.yaw;
        dt = yield;
      }
    }
    yield* this.wait(0.5);
    yield* this.alight(m, o);
    o.bare = false;
    o.busy = false;
    o.joy = m.joy = 0.6;
  }
  // Down again, next to whoever carried it.
  *alight(m, o) {
    const off = this.spot(m, o.x + 1.3, o.z, 1) || [o.x + 1.1, o.z];
    yield* this.leap(m, () => [off[0], 0, off[1]], 0.8, 0.42);
    m.rides = null;
    m.busy = false;
  }
  // Up onto something that moves, and there it rides: it tilts with what it stands on and leans against the pull, a little late like everybody. "ride" says how that moves, "pose" what the arms do.
  *board(m, seat, ride, { after, pose, bow = 0, thud, height }) {
    yield* this.wait(after);
    // As low as it can, so that nobody jumps in front of the words.
    const high = this.lowest([m.x, m.y, m.z], seat(), "on", height);
    yield* this.leap(m, seat, high, 0.72, false, "on");
    thud?.();
    m.on = seat;
    let [far, wide] = [bow, 0];
    for (;;) {
      const { a, roll, pitch, pull, slides } = ride();
      m.want = m.yaw = a + Math.PI / 2;
      m.out = +(pose === "surf");
      m.reach = pose === "hold" ? 0.44 : +(slides && pose === "cheer");
      m.joy = 0.3;
      const k = 1 - Math.exp(-7 * (yield)),
        most = (v) => Math.max(-0.34, Math.min(0.34, v));
      far += (bow + most(Math.atan(pull[0])) - far) * k;
      wide += (most(Math.atan(pull[1])) - wide) * k;
      m.tilt = [far - pitch, wide + roll];
    }
  }
  *leave(m, after, height) {
    m.reach = 0;
    yield* this.wait(after);
    const [x, z] = (m.dest = this.home(m)),
      to = [x, 0, z],
      high = this.lowest([m.x, m.y, m.z], to, "off", height);
    yield* this.leap(m, () => to, high, 0.7, false, "off");
    m.dest = null;
    m.busy = false;
    m.joy = 1.4;
    m.wave = 1;
  }
  // Its part in the story of a build. It goes there, and from then on it is wherever the story has it, forwards and backwards.
  // "high" says how high the build is at a place, where they have to jump over it.
  // "cut" says that the build cuts the floor in two: who is on the wrong side takes the way below it.
  *play(m, part, after, cut = false) {
    m.busy = true;
    m.part = part;
    yield* this.wait(after);
    const seat = () => part().at,
      // Where something is in the way it comes from the open side: from somewhere near "by", or right from "from" where anywhere else is no good.
      { at, from, by = from } = part(),
      near = from ?? this.spot(m, ...(by ?? [at[0], at[2]]), 0.35);
    if (near && part().soon) {
      // Whoever begins the story jumps from where it stands, and walks only until that does not lead across the words.
      const w = this.walk(m, ...near, { pace: 6, easy: true });
      let dt = 0.016;
      // A number says how near it comes first. But when others are in its way it does not wait there for long.
      const { soon } = part(),
        far = () => Math.hypot(m.x - seat()[0], m.z - seat()[2]) > soon;
      let left = soon > 1 ? 1.3 : 0;
      while (
        ((left > 0 && far()) || this.crosses(m, seat(), part().high)) &&
        !w.next(dt).done
      ) {
        dt = yield;
        left -= dt;
      }
      m.path = m.dest = null;
    } else if (near && cut && near[0] * m.x < 0) yield* this.hide(m, near);
    else if (
      near &&
      Math.hypot(near[0] - m.x, near[1] - m.z) > (by ? 0.8 : 2.2)
    )
      yield* this.walk(m, ...near, { pace: 6, easy: true });
    // It did not get there, and from here the jump could lead through the build or across the words: then it takes the way below.
    if (from && Math.hypot(from[0] - m.x, from[1] - m.z) > 1)
      yield* this.hide(m, from);
    const high = this.lowest(
      [m.x, m.y, m.z],
      seat(),
      "on",
      part().high ?? (() => 0),
    );
    yield* this.leap(m, seat, high, this.airtime(m, seat()), false, "on");
    m.on = seat;
    let [a, b] = part().foot,
      air = 1,
      size = 0,
      level = m.y,
      steps = false;
    for (;;) {
      const p = this.acts(m, part),
        dt = yield,
        [k, large] = p.jump,
        flies = k > 0 && k < 1,
        [c, d] = p.foot,
        // In the air the legs do not walk.
        fast = flies
          ? 0
          : Math.min(9, Math.hypot(c - a, d - b) / Math.max(dt, 0.001)),
        along = (c - a) * Math.sin(m.yaw) + (d - b) * Math.cos(m.yaw),
        climbs = k === 1 && Math.abs(p.at[1] - level) > 1.2 * dt;
      // The knees bend, the legs push it off, and when it lands they give: the more, the larger the jump.
      m.squash = this.spring(k, large);
      if (flies) {
        size = large;
        m.tread = 0;
        m.reach = Math.max(
          m.reach,
          (0.2 + 0.25 * large) * Math.sin(Math.PI * k),
        );
      } else if (air > 0.5 && air < 1)
        // Less when they are about to bend for the next jump.
        this.settles(m, k < 0 ? 0.06 : 0.12 + 0.14 * size);
      // A step up or down is felt a little.
      else if (steps && !climbs && k === 1) this.settles(m, 0.08);
      air = k;
      steps = climbs;
      level = p.at[1];
      m.sways = !p.turns;
      // Whoever goes backwards steps backwards.
      if (fast > 0.3) m.heel = along < -0.3 * fast * dt ? -1 : 1;
      // Whoever is turned by the story itself keeps up with it.
      if (p.turns) m.yaw += wrap(p.yaw - m.yaw) * (1 - Math.exp(-22 * dt));
      m.tread += (fast - m.tread) * Math.min(1, dt * 14);
      if (m.tread < 0.05) m.tread = 0;
      [a, b] = [c, d];
    }
  }
  // How tall somebody is in a jump of the story, see jumpOf. It bends its knees, and is stretched when its feet leave the floor.
  spring(k, large) {
    if (k >= 1) return 1;
    const low = 1 - (0.14 + 0.14 * large),
      tall = 1.07;
    if (k < -0.35) return 1 + (low - 1) * sm((k + 1) / 0.65);
    if (k < 0) return low + (tall - low) * sm(1 + k / 0.35);
    return 1 + 0.155 * Math.sin(Math.PI * (0.15 + 0.85 * k));
  }
  // A long jump takes longer, and a high one as well.
  airtime(m, [x, y, z]) {
    return Math.max(
      0.55 + 0.04 * Math.max(0, Math.hypot(m.x - x, m.z - z) - 3),
      0.18 + 0.25 * Math.sqrt(Math.max(0, y - m.y)),
    );
  }
  // Would a jump up to there be seen in front of the words?
  crosses(m, to, high = () => 0) {
    const secs = this.airtime(m, to),
      up_ = this.lowest([m.x, m.y, m.z], to, "on", high);
    for (let t = 0.05; t < 1; t += 0.1) {
      const [k, up] = this.arc(t, false, "on");
      if (
        this.inked(
          this.later(t * secs),
          m.x + (to[0] - m.x) * k,
          m.y + (to[1] - m.y) * up + 4 * up_ * t * (1 - t),
          m.z + (to[2] - m.z) * k,
        )
      )
        return true;
    }
    return false;
  }
  acts(m, part) {
    const p = part();
    m.want = p.yaw;
    m.reach = p.reach ?? 0;
    // Nobody pricks up the ears where somebody else stands.
    m.bare = !!p.bare;
    // Nobody hangs the tail into what is behind it.
    m.snug = !!p.snug;
    m.out = p.spread ?? 0;
    if (p.wave) m.wave = Math.max(m.wave || 0, 0.25);
    return p;
  }
  // Without motion it is simply there.
  pose(m, part) {
    if (m.part !== part && !m.on) this.stop(m);
    m.part = part;
    m.down = null;
    m.hidden = false;
    m.busy = true;
    m.on = () => part().at;
    m.yaw = this.acts(m, part).yaw;
  }
  // Off again, to the nearest free floor.
  ashore(m) {
    const to = m.y > 0.05 && this.spot(m, m.x, m.z);
    this.stop(m);
    if (to && m.down) m.down = this.fall(m, to);
  }
  // Walk up to the build, look it over and give it a tap.
  *inspect(m, blocks) {
    const low = blocks.filter(([p]) => p[1] < 1.2);
    if (!low.length) return;
    const [p] = low[Math.floor(Math.random() * low.length)],
      s = this.spot(m, p[0] * 1.5, p[2] * 1.5 + 0.6, 0.8);
    if (!s) return;
    yield* this.walk(m, ...s, { easy: true });
    if (Math.hypot(s[0] - m.x, s[1] - m.z) > 1.2) return;
    yield* this.face(m, p[0], p[2]);
    m.nod = -0.42;
    yield* this.wait(1);
    m.nod = 0;
    m.wave = 0.35;
    yield* this.wait(0.28);
    this.knock(0.4, 1.9);
    this.tap(p);
    yield* this.wait(0.7);
  }
  // The block of the part in question that is easiest to reach: low, and on the side of the visitor.
  part() {
    const cost = ([x, y, z]) =>
      Math.max(0, y - 0.6) * 2 -
      (x * Math.sin(this.facing) + z * Math.cos(this.facing)) * 0.5;
    return [...this.topic]
      .map((i) => this.now(i))
      .reduce((a, b) => (cost(b) < cost(a) ? b : a));
  }
  // A place right next to the part from which it can be shown with a pennant. None at all where the pennant would cover a word, a name or a sign.
  beside(m, p) {
    // The topic can go away while somebody is still posted.
    if (!this.topic?.size) return null;
    const part = [...this.topic].map((i) => this.blocks[i][0]),
      mask = this.mask;
    let best = null,
      cost = 1e9;
    for (let c = 0; c < CELLS; c++) {
      if (this.solid[c] || this.veil[c] > 0.5 || mask[c]) continue;
      const x = X(c),
        z = Z(c),
        near = Math.min(...part.map((b) => Math.hypot(b[0] - x, b[2] - z)));
      if (near > 2 || this.named(x, z)) continue;
      let q =
        near * 2 +
        Math.hypot(p[0] - x, p[2] - z) * 0.6 +
        Math.hypot(m.x - x, m.z - z) * 0.2 +
        (this.alike(m, x, z) ? 3 : 0) +
        Math.min(3, this.front[c]) * 0.6;
      for (const o of this.all) {
        if (o === m || o.on) continue;
        const [a, b] = o.dest ?? [o.x, o.z];
        // Whoever only stands about makes room.
        if (Math.hypot(a - x, b - z) < 1.4) q += o.busy ? 30 : 3;
      }
      if (q >= cost || !this.flies(x, z)) continue;
      cost = q;
      best = [x, z];
    }
    return best;
  }
  // Goes there, looks up at it, knocks, and points it out to the visitor. Next to the part of an open card it stays.
  *tend(m, p) {
    const { zone } = this,
      post = this.hue && this.beside(m, p),
      s =
        post ||
        this.spot(
          m,
          p[0] + Math.sin(this.facing) * 1.7,
          p[2] + Math.cos(this.facing) * 1.7,
          0.9,
        );
    if (!s) return;
    if (post) m.keeps = zone;
    yield* this.walk(m, ...s, { pace: 5, easy: true });
    if (post) {
      const near = Math.hypot(post[0] - m.x, post[1] - m.z) < 1;
      // Somebody was in the way: whoever is nearest then tries again.
      if (!near) yield* this.wait(0.8);
      // Or another entry is open by now, and the pennant would be for the wrong part.
      if (!near || this.zone !== zone) {
        this.lower(m);
        return;
      }
      this.hoist(m, post);
    }
    yield* this.face(m, p[0], p[2]);
    m.nod = p[1] > 2 ? -0.6 : -0.42;
    yield* this.wait(0.35);
    m.wave = 0.5;
    yield* this.wait(0.25);
    this.knock(0.4, 1.9);
    this.tap(p);
    yield* this.wait(0.5);
    m.nod = 0;
    m.want = this.viewer;
    m.joy = 0.6;
    if (post) yield* this.keep(m, p, post);
    else yield* this.wait(0.9);
  }
  // Up with the pennant, lit like the card itself.
  hoist(m, at) {
    m.dye.color.set(this.hue).multiplyScalar(0.42);
    m.dye.emissive.set(this.hue).multiplyScalar(0.55);
    this.fly(m, at);
  }
  // Called away from the part: down with it.
  lower(m) {
    if (m.keeps === this.tended) this.tended = null;
    m.flag = false;
    m.keeps = null;
  }
  // It is up only at its place, and changes hands only when it is down.
  fly(m, at) {
    const side =
      Math.hypot(at[0] - m.x, at[1] - m.z) < 0.6 &&
      this.flies(m.x, m.z, m.side);
    if (side && !m.flown) m.side = side;
    m.flag = !!side && side === m.side;
    return !!side;
  }
  // Posted at the part for as long as its card is open: turned to the visitor, with a look at the part now and then.
  *keep(m, p, at) {
    // Of the entry it came for, which need not be the open one any more.
    const zone = m.keeps,
      here = () =>
        this.zone === zone &&
        this.topic &&
        !this.move &&
        !this.guest &&
        !this.hands;
    for (let t = 0, calm = 0; here();) {
      const to = Math.atan2(p[0] - m.x, p[2] - m.z),
        up = t % 4 > 3.4,
        flies = this.fly(m, at);
      m.want = this.viewer + Math.sign(wrap(to - this.viewer) || 1) * 0.6;
      m.nod = up ? (p[1] > 2 ? -0.5 : -0.35) : 0;
      const dt = yield;
      if (!here()) break;
      t += dt;
      // Names and signs move with the scroll, and others push: it goes where it covers none of them, but not for every moment.
      const well =
        flies && !this.covers(m.x, m.z) && this.veil[cellOf(m.x, m.z)] <= 0.5;
      calm = well ? 0 : calm + dt;
      if (calm < 0.6) continue;
      calm = -2;
      const s = this.beside(m, p);
      if (!s) {
        // Somebody looks once more whether there is a place now.
        this.lower(m);
        break;
      }
      if (Math.hypot(s[0] - m.x, s[1] - m.z) < 0.4) continue;
      at = s;
      m.flag = false;
      m.nod = 0;
      yield* this.walk(m, ...s, { easy: true });
    }
    m.flag = false;
    m.nod = 0;
    m.keeps = null;
  }
  *wander(m) {
    const a = Math.random() * 6.28,
      s = this.spot(m, m.x + Math.sin(a) * 3.4, m.z + Math.cos(a) * 3.4, 0.5);
    if (s) yield* this.walk(m, ...s, { pace: 2.3, easy: true });
    m.want = this.viewer + (Math.random() - 0.5) * 0.7;
  }
  // Clicked on. "rest" is what it was doing up on the heading: it goes on with that, and comes down by itself.
  *hello(m, rest = null) {
    // Up there a second click must not catch it between two leaps.
    if (rest) m.busy = true;
    m.joy = 1.4;
    m.wave = 1.2;
    animate(m, { spin: [0, 6.2832], duration: 720, ease: "inOut(2)" });
    this.knock(0.8, 2.1);
    if (!m.on) {
      this.ring(m.x, m.z, 0.7, 5);
      this.puff(m.x, m.z, 5, 0.7);
    }
    const keep = m.on;
    yield* this.leap(m, keep || (() => [m.x, 0, m.z]), 1.2, 0.6);
    m.on = keep;
    this.knock(0.8, 2.8);
    if (!rest) return;
    m.busy = false;
    let dt = 0;
    while (!rest.next(dt).done) dt = yield;
  }
  greet(m) {
    if (this.still) {
      this.knock(0.8, 2.1);
      return;
    }
    if (m.busy || m.load || m.fly || m.hidden) {
      m.joy = 1.4;
      this.knock(0.8, 2.1);
      return;
    }
    // Somebody goes back to the part it was posted at.
    this.lower(m);
    m.job = this.hello(m, m.on ? m.job : null);
  }

  // ---- Orders from the page
  // Called away in the middle of a leap: down first.
  land(m) {
    if (!m.fly) return;
    m.fly = false;
    m.reach = 0;
    m.squash = 1;
    m.down = this.fall(m);
  }
  stop(m) {
    m.job = null;
    if (this.out?.crew?.includes(m)) this.out = null;
    m.path = null;
    m.busy = m.fly = false;
    m.reach = m.nod = 0;
    m.squash = 1;
    m.dest = null;
    this.lower(m);
    m.bare = m.snug = m.sways = false;
    m.heel = 1;
    m.tread = 0;
    // Whoever is under the floor stays there until somebody calls emerge().
    if (m.hidden && m.y > -0.05) {
      m.hidden = false;
      animate(m.hatch, { scaleX: 0.01, scaleZ: 0.01, duration: 160 });
    }
    // Whoever is on the way down already goes on falling.
    if (!m.hidden && !m.down && (m.on || m.y > 0.02))
      m.down = this.fall(m, this.beyond(m));
    m.on = m.home = m.rides = null;
  }
  fall(m, to = null) {
    // From higher up it takes longer.
    const secs = 0.25 * Math.sqrt(Math.max(0, m.y));
    return {
      t: 0,
      y: m.y,
      from: [m.x, m.z],
      to,
      secs: to ? Math.max(0.6, 1.25 * secs) : Math.max(0.36, secs),
    };
  }
  // Whoever would fall through the words on its way down jumps clear of them instead.
  beyond(m) {
    if (this.still || !this.project || !this.solid) return null;
    // Everything between here and the floor counts, not only the place it would land on.
    const at = (x, y, z) => this.project(this.v.set(x, y, z)),
      [a, top] = at(m.x, m.y, m.z),
      [, foot] = at(m.x, 0, m.z),
      e = this.size(m.x, m.z) * 0.7,
      under = [...this.past, ...this.words].filter(
        (w) =>
          a > w[0] - e && a < w[2] + e && foot > w[1] && top - e < w[3] + 4,
      );
    if (!under.length) return null;
    const l = Math.min(...under.map((w) => w[0])) - e,
      r = Math.max(...under.map((w) => w[2])) + e,
      to =
        this.spot(m, m.x, m.z, 0.35, (x) => x < l || x > r) ||
        (this.clears(m.x, m.z) ? null : this.spot(m, m.x, m.z));
    return to;
  }
  // The words change while the build stays: whatever was planned for the old view is off.
  clear() {
    this.recall();
    for (const m of this.all) {
      const o = m.rides;
      if (m.on && !o) continue;
      this.stop(m);
      if (!o) continue;
      // The ride is over for both, but nobody drops through the one below.
      m.down = null;
      m.busy = true;
      m.job = this.alight(m, o);
    }
    this.served = false;
  }
  // The old sign is going: anyone on it jumps down.
  offSign(sign) {
    for (const m of this.all)
      if (m.home === sign && (m.on || m.fly)) {
        m.home = null;
        this.stop(m);
      }
  }
  // Everybody jumps and lands together, and that is what brings a build down.
  stomp() {
    this.ready = false;
    for (const m of this.all) this.stop(m);
    this.flee(this.floor(this.blocks, this.wide));
    for (const m of this.all) if (!m.hidden && !m.down) m.job = this.slam(m);
  }
  // Can a robot jump here without covering any words?
  clears(x, z) {
    if (!this.project || this.behind(x, z)) return true;
    const [a, b] = this.project(this.v.set(x, 0, z)),
      [, t] = this.project(this.v.set(x, 2.4, z)),
      e = (b - t) * 0.22 + 6;
    return !this.words.some(
      (w) => a > w[0] - e && a < w[2] + e && b > w[1] && t < w[3] + 4,
    );
  }
  // Is there room above a robot here, for a jump or for another one on its head?
  free(x, z) {
    return this.clears(x, z) && !this.fat?.[cellOf(x, z)];
  }
  *slam(m) {
    m.want = Math.atan2(-m.x, -m.z);
    // Where a jump would end up in front of the words, stamping has to do.
    const high =
      this.clears(m.x, m.z) &&
      ![0.03, 0.16, 0.2, 0.25].some((t) =>
        this.inked(this.later(t), m.x, 1.15, m.z),
      )
        ? 1.15
        : 0.12;
    for (let t = 0; t < 1; t += (yield) / 0.3) {
      const k = Math.min(1, t);
      m.y = high * 4 * k * (1 - k);
      m.reach = k < 0.7 ? 1 : 0;
      m.squash = 1 + 0.2 * Math.sin(Math.PI * k);
    }
    m.y = 0;
    m.reach = 0;
    m.squash = 0.62;
    this.ring(m.x, m.z, 0.9, 9);
    this.puff(m.x, m.z, 3, 0.7);
    this.knock(0.9, 0.8);
    for (let t = 0; t < 1; t += (yield) / 0.16) m.squash = 0.62 + 0.38 * t;
    m.squash = 1;
  }
  // The build stands: finish carrying, then share out the rest of the work.
  settle(blocks, sign, name, swept = []) {
    this.blocks = blocks;
    // Wherever something is now or will be in the course of the story: nothing is carried or thrown through there.
    this.taken = [...blocks, ...swept];
    this.ready = true;
    this.fat = this.floor(this.taken, 1.42, 1 + this.high);
    // Tossed blocks go higher than carried ones.
    this.arch = this.floor(this.taken, 1.42, 2.65 + 0.98 * this.big);
    this.served = false;
    this.tended = null;
    // First the build is seen whole.
    this.whole = this.time() + 1.1;
    for (const load of this.loads.values()) load.go = !load.gone;
    for (const m of this.all) {
      const hat = m.kit[name] ?? null;
      if (hat === m.hat) continue;
      m.hat = hat;
      // Not all four in the same moment.
      m.worn = Math.min(1, m.worn) + 0.3 * LATE[m.n];
    }
    this.post(sign);
  }
  // New words on the sign, or the build is up: everyone finds something to do.
  post(sign) {
    if (this.still) {
      this.place();
      return;
    }
    if (!this.ready) return;
    for (const m of this.all)
      if (m.hidden && !m.job) m.job = this.emerge(m, null);
    // Nobody is called away in the middle of a leap: it would stay up there.
    const free = () =>
      this.all.filter((m) => !m.busy && !m.load && !m.fly && !m.hidden);
    for (const load of this.loads.values())
      if (load.go && load.m && !load.m.job)
        load.m.job = this.haul(load.m, load);
    // Anyone standing somewhere bad in the new view walks out of it first.
    for (const m of free()) {
      if (m.on) continue;
      const c = cellOf(m.x, m.z),
        back = m.x * Math.sin(this.facing) + m.z * Math.cos(this.facing) < -1;
      if (this.veil[c] > 0.5 || this.solid[c] || back) {
        const s = this.home(m);
        m.dest = s;
        // Out of the way of the words it runs.
        const pace = this.veil[c] > 4 ? 7 : 4;
        m.job = light(this.walk(m, ...s, { pace }));
      }
    }
    // Not on every heading, or it is no surprise any more.
    if (
      sign?.live &&
      // Nor where every robot has a part in the story: it would be missing there.
      !this.cast &&
      this.sign &&
      (this.posts = (this.posts ?? 0) + 1) % 3 === 1
    ) {
      const place = sign.perch(0.95 / this.sign.scale),
        gang = free().sort(
          (a, b) =>
            Math.hypot(a.x - this.sign.x, a.z - this.sign.z) -
            Math.hypot(b.x - this.sign.x, b.z - this.sign.z),
        );
      if (gang[0] && place) {
        const m = gang.shift();
        m.job = this.climb(m, sign, place);
      }
    }
    this.next = this.time() + 0.2;
  }
  // The place of a robot in the row in front of the build, as the visitor sees it.
  row(m) {
    const c = Math.cos(this.facing),
      s = Math.sin(this.facing),
      [x, z] = [
        [-3.6, 4.4],
        [0.9, 5.6],
        [3.9, 4.6],
        [-1.6, 5.4],
      ][m.n];
    return this.spot(m, x * c + z * s, z * c - x * s) ?? this.home(m);
  }
  place() {
    this.all.forEach((m) => (m.dest = [99, 99]));
    for (const m of this.all) {
      const s = this.row(m);
      m.dest = s;
      [m.x, m.z] = s;
      m.y = 0;
      m.down = null;
      m.hidden = false;
      m.hatch.scale.set(0.01, 0.02, 0.01);
      m.yaw = m.want = (this.viewer ?? this.facing) + (m.n - 1.5) * 0.25;
    }
  }
  // Every so often somebody who has nothing to do finds something.
  idle() {
    const t = this.time();
    if (this.move || !this.ready || this.aboard) return;
    // Whoever stands in front of the words or outside the picture does not wait for a turn.
    if (
      this.all.some(
        (m) =>
          !m.job &&
          !m.busy &&
          !m.load &&
          !m.on &&
          !m.hidden &&
          ((this.veil[cellOf(m.x, m.z)] > 4 && m.tried !== this.sign) ||
            (this.covers(m.x, m.z) && !(t < m.left + 2))),
      )
    )
      this.next = Math.min(this.next, t);
    if (this.guest && !this.all.every((m) => m.came === this.guest))
      this.next = Math.min(this.next, t);
    if (
      !this.guest &&
      !this.hands &&
      !(t < this.looked + 0.4) &&
      (this.looked = t) &&
      this.all.some((m) => this.amiss(m, t))
    )
      this.next = Math.min(this.next, t);
    if (t < this.next) return;
    // The first one to see the visitor waves, once.
    if (!this.zone && !this.waved && t > this.whole - 0.3) {
      this.waved = true;
      this.all[0].wave = 1.2;
      this.all[0].joy = 0.8;
    }
    this.next =
      t +
      (this.all.some((m) => m.had !== this.zone)
        ? 0.5
        : 1.3 + Math.random() * 1.7);
    // Whatever was interrupted: no block stays in anybody's hands, and nobody under the floor.
    for (const l of this.loads.values())
      if (l.go && l.m && !l.m.job && !l.m.hidden) l.m.job = this.haul(l.m, l);
    for (const m of this.all)
      if (m.hidden && !m.job && !m.busy) m.job = this.emerge(m, null);
    const fit = this.all.filter(
        (m) => !m.busy && !m.load && !m.on && !m.hidden && !m.fly && !m.down,
      ),
      free = fit.filter((m) => !m.job);
    // On every step somebody goes to the part the words are about, and shows it.
    if (
      this.topic?.size &&
      this.tended !== this.zone &&
      !this.guest &&
      !this.hands &&
      t > this.whole - 0.8
    ) {
      const p = this.part(),
        able = fit.filter((m) => !m.job || m.job.light),
        nearest = (x, z) =>
          able.sort(
            (a, b) =>
              Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z),
          )[0];
      let m = nearest(p[0], p[2]);
      if (m) {
        const at = this.hue && this.beside(m, p);
        if (at) m = nearest(...at);
        this.tended = m.had = this.zone;
        if (m.job) this.stop(m);
        m.job = this.tend(m, p);
        this.next = t + 0.2;
        return;
      }
    }
    // The work comes first: for that, whoever only strolls about or tidies up its own place drops what it is doing. While the last blocks are carried in, the one who is nearest already walks to the block that is up next.
    // A new build is left whole for a while: a hole in it looks like a mistake as long as nobody has seen it finished.
    const due = t > this.whole + (this.topic ? 4.2 : 0);
    if (
      !this.guest &&
      !this.served &&
      !this.hands &&
      !this.told &&
      this.none !== this.zone &&
      t > this.whole + (this.topic ? 3.2 : -1.1)
    ) {
      const able = fit.filter((m) => !m.job || m.job.light);
      this.next = t + 0.2;
      if (able.length > 1) {
        const next = this.loose(able[0]);
        if (!next) this.none = this.zone;
        else {
          const far = (m) =>
              Math.hypot(m.x - next.front[0], m.z - next.front[1]),
            [a, b] = able.sort((p, q) => far(p) - far(q));
          if (!this.loads.size && due) {
            for (const m of [a, b]) if (m.job) this.stop(m);
            a.job = this.service(a, b);
            return;
          }
          if (a.keen !== this.zone && far(a) > 1) {
            a.keen = this.zone;
            if (a.job) this.stop(a);
            a.job = light(this.walk(a, ...next.front, { pace: 4, easy: true }));
            return;
          }
        }
      }
    }
    // As long as a story waits for a free way, nobody sets out on a stroll through it.
    if (!free.length || this.hush) return;
    // A visitor is offered a seat: no more jobs, everybody comes to the front.
    if (this.guest) {
      this.next = t + 0.2;
      for (const m of free) {
        if (m.came === this.guest) continue;
        m.came = this.guest;
        const s = (m.dest = this.row(m));
        if (Math.hypot(m.x - s[0], m.z - s[1]) > 0.5)
          m.job = this.walk(m, ...s, { pace: 4.4 });
      }
      return;
    }
    const seen = (m) =>
        this.veil[cellOf(m.x, m.z)] <= 0.5 &&
        // Away from the signs, as often as it takes, but not all the time.
        !(this.covers(m.x, m.z) && !(t < m.left + 2)) &&
        // Out from behind a name, but only once: some builds leave no better place.
        (m.shy === this.zone ||
          !(
            this.named(m.x, m.z) ||
            this.alike(m, m.x, m.z) ||
            // The work on the build comes first: standing in a neat row can wait. While nobody may take a block yet, there is time for it.
            ((this.served || !due) && this.eclipsed(m))
          )),
      lost = free.filter((m) => !seen(m));
    for (const m of lost) {
      if (m.tried !== this.sign) m.tries = 0;
      m.tried = this.sign;
      // The second time it tries the other side of the stage. If it is still there after that, no way leads out: under the floor, then.
      const s =
        (++m.tries === 2 && this.spot(m, -m.x, Math.max(m.z, 2), 0.3)) ||
        this.home(m);
      m.shy = this.zone;
      m.left = t;
      m.dest = s;
      m.job =
        m.tries > 2 ? this.hide(m, s) : light(this.walk(m, ...s, { pace: 4 }));
    }
    if (lost.length) {
      this.next = t + 0.3;
      return;
    }
    // One of a row of three goes somewhere else, and so does one of two in the same place: whoever has nothing to do, or only looks at something. Not again right away.
    const one = fit.find((m) => this.amiss(m, t));
    if (one) {
      if (one.job) this.stop(one);
      one.left = t;
      one.dest = this.home(one);
      one.job = light(this.walk(one, ...one.dest, { pace: 4 }));
      this.next = t + 0.6;
      return;
    }
    const m = free[Math.floor(Math.random() * free.length)],
      pal = free.find((o) => o !== m),
      dice = Math.random();
    if (
      pal &&
      !this.loads.size &&
      !this.hands &&
      !this.told &&
      due &&
      // One pair at a time, also while the first is still on its way to the block.
      !this.out?.crew?.some((r) => r.busy) &&
      (!this.served || dice < 0.12)
    ) {
      m.job = this.service(m, pal);
    } else if (
      pal &&
      dice < 0.3 &&
      // Two who talk next to two who work make a row of four.
      !this.out?.crew?.some((r) => r.busy)
    )
      m.job = this.chat(m, pal);
    else if (pal && dice < 0.46) m.job = this.ride(m, pal);
    else if (dice < 0.74) m.job = light(this.inspect(m, this.blocks));
    else m.job = light(this.wander(m));
    m.had = this.zone;
    if (m.busy && pal) pal.had = this.zone;
  }

  // ---- Every frame
  update(dt, u, viewer, aim) {
    this.viewer = viewer;
    const time = this.time();
    if (!this.still) this.idle();
    for (const m of this.all) {
      const px = m.x,
        pz = m.z;
      if (m.path && this.move) {
        const f = Math.max(0, Math.min(1, u)) * (m.path.length - 1),
          i = Math.min(m.path.length - 2, Math.floor(f)),
          k = f - i,
          [a, b] = m.path[i],
          [c, d] = m.path[i + 1];
        m.x = a + (c - a) * k;
        m.z = b + (d - b) * k;
        const v = Math.hypot(m.x - px, m.z - pz) / Math.max(dt, 0.001);
        if (v > 0.4) m.want = Math.atan2(m.x - px, m.z - pz);
        else if (!m.job) m.want = Math.atan2(-m.x, -m.z);
      }
      if (m.down) {
        const d = m.down;
        d.t = Math.min(1, d.t + dt / d.secs);
        // Its way through the rubble begins where it lands, and may already lead on from there.
        const way = m.path && this.move ? [m.x, m.z] : null,
          at = this.glide(d.to && way ? { ...d, to: way } : d, d.t);
        m.y = at[1];
        if (d.to) [m.x, , m.z] = at;
        if (d.t === 1) {
          m.down = null;
          m.y = 0;
          // Its knees give, whatever it does next.
          if (!m.load) this.settles(m, Math.min(0.3, 0.1 + d.y * 0.1));
        }
      }
      if (m.job) {
        try {
          if (m.job.next(dt).done) m.job = null;
        } catch (e) {
          console.error(e);
          this.stop(m);
        }
      }
      if (m.on) [m.x, m.y, m.z] = m.on();
      const moved = Math.hypot(m.x - px, m.z - pz),
        // Up on a heading only its own steps count, not where the heading goes.
        speed = m.on ? m.tread : dt ? moved / dt : 0,
        afoot = !m.fly && (m.on ? m.tread > 0 : m.y < 0.05);
      m.gait =
        (m.gait || 0) +
        ((afoot ? Math.min(1, speed / 1.6) : 0) - (m.gait || 0)) *
          Math.min(1, dt * 12);
      // The faster, the longer its steps. They come as fast as the foot on the floor needs to stay where it is.
      m.step +=
        ((afoot
          ? Math.min(1, speed / 1.6) *
            (0.72 + 0.28 * Math.max(0, Math.min(1, (speed - 1.6) / 3)))
          : 0) -
          m.step) *
        Math.min(1, dt * 12);
      const went = afoot
        ? Math.min(speed * dt, 0.5) / (0.18 * this.big * Math.max(0.35, m.step))
        : 0;
      m.stride += m.on ? went * m.heel : went;
      if (
        !m.job &&
        !this.move &&
        !m.on &&
        afoot &&
        speed < 0.2 &&
        !this.still
      ) {
        if (aim) m.want = Math.atan2(aim.x - m.x, aim.z - m.z);
        // On the first screen everybody looks at the visitor all the time.
        else if (
          this.guest ||
          !this.zone ||
          Math.floor(time / 3.2 + m.n * 0.6) % 3
        )
          m.want = viewer + (m.n - 1.5) * 0.28;
        else m.want = Math.atan2(-m.x, -m.z);
      }
      {
        // Critically damped: it gets going and comes to rest, in the time it took before.
        const e = wrap(m.yaw - m.want),
          j = ((m.whirl || 0) + 16 * e) * dt,
          k = Math.exp(-16 * dt),
          to = this.still ? 0 : (e + j) * k;
        m.whirl =
          this.still || (m.on && !m.sways) ? 0 : ((m.whirl || 0) - 16 * j) * k;
        // Its feet go along.
        const by = Math.abs(to - e);
        m.yaw = m.want + to;
        m.pat =
          (m.pat || 0) +
          ((afoot ? Math.min(1, by / Math.max(dt, 0.001) / 5) : 0) -
            (m.pat || 0)) *
            Math.min(1, dt * 14);
        if (afoot) m.stride += Math.max(0, by * 2.6 - went);
      }
      m.joy = Math.max(0, m.joy - dt);
      m.wave = Math.max(0, (m.wave || 0) - dt);
      m.dent = Math.max(0, m.dent - dt / 0.2);
      this.draw(m, time, dt);
    }
    if (!this.still) this.jostle(dt);
    for (const l of this.loads.values()) {
      if (l.up && l.by) {
        l.p = this.over(l.by);
        l.q = facing(l.by.yaw);
      }
      // Both were called away: nobody is left to finish the job.
      if (l.crew && !l.crew.some((m) => m.job)) this.recall();
    }
  }
  draw(m, time, dt) {
    const s = Math.sin(m.stride),
      c = Math.cos(m.stride),
      g = Math.max(m.gait, 0.7 * (m.pat || 0)),
      tall = this.tall_(m);
    m.g.position.set(m.x, m.y + this.bob(m), m.z);
    // Off the ride it stands straight again, with the arms down.
    if (!m.on) {
      m.out = 0;
      m.tilt = m.tilt.map((v) => v * Math.exp(-dt * 14));
    }
    m.wing += (m.out - m.wing) * Math.min(1, dt * 12);
    m.g.rotation.set(m.tilt[0], m.yaw + m.spin, m.tilt[1], "YXZ");
    const wide = 1 / Math.sqrt(Math.max(0.3, tall));
    m.g.scale.set(wide, tall, wide).multiplyScalar(this.big);
    // Its weight is over the foot it stands on.
    m.hd.rotation.z = c * 0.07 * g;
    m.lift =
      (m.lift || 0) + ((m.nod || 0) - (m.lift || 0)) * Math.min(1, dt * 12);
    m.hd.rotation.x = m.lift + 0.09 * g;
    // The foot that goes forward is lifted, the other one stays down.
    m.legs.forEach((l, i) => {
      const side = i ? -1 : 1;
      l.rotation.x = side * s * Math.max(m.step, 0.5 * (m.pat || 0));
      l.position.y = 0.18 + 0.075 * g * Math.max(0, -side * c);
    });
    m.arm = this.still
      ? m.reach
      : (m.arm || 0) + (m.reach - (m.arm || 0)) * Math.min(1, dt * 18);
    const up = -2.9 * m.arm;
    m.flown = Math.max(0, Math.min(1, m.flown + (m.flag ? dt : -dt) / 0.15));
    m.hail = Math.max(
      0,
      Math.min(1, m.hail + (m.wave > 0 ? dt / 0.16 : -dt / 0.22)),
    );
    m.arms.forEach((a, i) => {
      a.position.y = 0.32 + 0.16 * m.arm;
      const waves = i ? sm(m.hail) : 0,
        side = i ? 1 : -1,
        holds = side === m.side ? sm(m.flown) : 0,
        rest =
          side *
          (2.5 * holds + (1.45 + 0.12 * Math.sin(time * 9 + i)) * m.wing);
      a.rotation.x =
        (up + side * s * 0.6 * g * (1 - m.arm)) * (1 - holds) * (1 - waves);
      a.rotation.z = rest + (2.5 + Math.sin(time * 15) * 0.35 - rest) * waves;
    });
    m.pole.position.x = 0.56 * m.side;
    m.pole.children[1].scale.x = 0.42 * m.side;
    m.pole.visible = m.flown > 0 || this.warm;
    m.pole.scale.setScalar(Math.max(0.01, m.flown));
    // The pennant itself is always seen from its broad side, and stirs a little.
    m.pole.rotation.y = this.viewer - m.yaw + Math.sin(time * 2.6 + m.n) * 0.16;
    // Spread over the time between two blinks, so that no two of them blink together.
    const blink = !this.still && (time + m.n * 0.93) % 3.7 < 0.11,
      lid = m.joy > 0 ? 0.045 : blink ? 0.015 : 0.12;
    for (const e of m.eyes)
      e.scale.y += (lid - e.scale.y) * (this.still ? 1 : Math.min(1, dt * 36));
    this.dress(m, dt);
    this.bend(m, dt);
    // Whatever its robot was called away from, no hatch stays open behind it.
    if (!m.hidden && !m.job && m.hatch.scale.x > 0.01)
      m.hatch.scale.x = m.hatch.scale.z = Math.max(
        0.01,
        m.hatch.scale.x - dt * 5,
      );
    m.hatch.visible = m.hatch.scale.x > 0.03;
  }
  // The hat of the last build goes into the head, and the new one comes out of it: one robot after the other.
  dress(m, dt) {
    if (m.cap === m.hat) m.worn = Math.min(1, m.worn + dt / 0.28);
    else m.worn = m.cap ? m.worn - dt / 0.14 : 0;
    if (this.still) m.worn = 1;
    if (m.cap !== m.hat && (this.still || m.worn <= 0)) {
      if (m.cap) m.cap.visible = false;
      m.cap = m.hat;
      if (!this.still) m.worn = -0.25 * LATE[m.n];
    }
    if (!m.cap) return;
    const k = Math.max(0, m.worn),
      // On its way out it goes a little too far first.
      size =
        m.cap === m.hat ? 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2 : sm(k);
    m.cap.visible = size > 0.02;
    m.cap.scale.setScalar(Math.max(0.02, size));
    m.cap.position.y = 0.3 * (1 - size);
  }
  // The ears lie flat under whatever is on them. The tail is springy: it stays behind when its robot sets off, and swings on when that stops.
  bend(m, dt) {
    // A place as its robot sees it: to the side, up, and behind it.
    const s = Math.sin(m.yaw),
      c = Math.cos(m.yaw),
      hits = ([side, up, back], room) => {
        const x = m.x + this.big * (c * side - s * back),
          y = m.y + this.big * up,
          z = m.z - this.big * (s * side + c * back);
        return (
          this.within([x, y, z], room) ||
          this.all.some(
            (o) =>
              o !== m &&
              !o.hidden &&
              Math.hypot(o.x - x, o.z - z) < 0.4 * this.big &&
              Math.abs(o.y + 0.4 * this.big - y) < 0.4 * this.big,
          )
        );
      },
      flat = m.bare || EARS.some((at) => hits(at, 0.1)),
      close = m.snug || TAIL.some((at) => hits(at, 0.1)),
      // Quickly out of the way, and slowly back, so that no tail flaps at every step of a stair.
      to = (now, goal) =>
        this.still
          ? goal
          : now + (goal - now) * Math.min(1, dt * (goal > now ? 20 : 3)),
      hat = m.cap?.visible && m.cap.userData.ears;
    m.fold = to(m.fold, +flat);
    m.tuck = to(m.tuck, +close);
    // A hat with ears of its own takes their place. Between raised arms they stand closer.
    m.ears.visible = !hat;
    (hat || m.ears).scale.set(1 - 0.25 * (m.arm || 0), 1 - 0.8 * m.fold, 1);
    // Held close, the tail stands up along the back, below the brim of a hat.
    m.tail.scale.set(1, 1 - 0.14 * m.tuck, 1 - 0.75 * m.tuck);
    m.tail.position.z = -0.27 - 0.06 * m.tuck;
    if (this.still || !dt) return;
    const { whip: w } = m,
      vx = (m.x - w.x) / dt,
      vz = (m.z - w.z) / dt,
      most = (v) => Math.max(-4, Math.min(4, v)),
      // By how much it got faster, forwards and to its left.
      on = most((vx - w.vx) * s + (vz - w.vz) * c),
      off = most((vx - w.vx) * c - (vz - w.vz) * s),
      calm = Math.exp(-13 * dt);
    Object.assign(w, { x: m.x, z: m.z, vx, vz });
    w.da = (w.da - on * 3.2 - 676 * w.a * dt) * calm;
    w.db = (w.db + off * 3.2 - 676 * w.b * dt) * calm;
    w.a = Math.max(-0.6, Math.min(0.6, w.a + w.da * dt));
    w.b = Math.max(-0.6, Math.min(0.6, w.b + w.db * dt));
    // At rest it sways a little, each in its own time.
    const loose = 1 - m.tuck,
      sway = 0.16 * loose * Math.sin(this.time() * 1.7 + 1.9 * m.n);
    m.tail.rotation.set(0.6 * loose * w.a, 0, 0.7 * w.b + 0.5 * sway);
    m.tip.rotation.set(0.5 * loose * w.a, 0, 0.8 * w.b + sway);
  }
}
