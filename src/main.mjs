import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  animate,
  createTimeline,
  stagger,
  spring,
  splitText,
  utils,
} from "animejs";
import { getInstances } from "animejs/adapters/three";
import { poseAt, legAt, directLeg, working, FALL, aa, cl } from "./motion.mjs";
import M from "./data/motion.json";
import ROUTES from "./data/direct.json";
for (const L of [...M.legs, M.fall0])
  L.fall = new Int16Array(
    Uint8Array.from(atob(L.fall), (c) => c.charCodeAt(0)).buffer,
  );
const still = matchMedia("(prefers-reduced-motion:reduce)").matches,
  $ = (i) => document.getElementById(i),
  grid = M.grid,
  LK = M.keyPiece,
  ids = [...Array(64).keys()];
const cnt = Array(7).fill(0),
  name = grid.map((g) => M.names[g].items[cnt[g]++]),
  order = [...M.slides.map((s) => s.k), M.last];
// ---- Colour: every build is painted for what it is, on its own ground.
const G = [
  "#f2ece0",
  "#f58fb3",
  "#ffc233",
  "#f4532e",
  "#1f9a86",
  "#7cc4ec",
  "#2b2b3a",
];
const paint = {
  cube: (g) => [G[g], 0],
  cloud: {
    rack: ["#2b2b3a", 0],
    cloud: ["#eef1f8", 0],
    up: ["#2440e0", 0.35],
    down: ["#f4532e", 0.3],
  },
  robot: {
    leg: ["#2b2b3a", 0],
    body: ["#f2ece0", 0],
    arm: ["#ffc233", 0],
    head: ["#2440e0", 0],
    eye: ["#ffd84d", 0.9],
    chest: ["#f4532e", 0.35],
  },
  lock: { body: ["#ffc233", 0], key: ["#2b2b3a", 0], shackle: ["#dfe2ea", 0] },
  gate: {
    belt: ["#2b2b3a", 0],
    post: ["#2440e0", 0],
    beam: ["#2440e0", 0],
    light: ["#ffc233", 0.5],
    desk: ["#f2ece0", 0],
    monitor: ["#7cc4ec", 0.7],
    item: ["#f2ece0", 0],
  },
  spiral: {
    s0: ["#ffc233", 0],
    s1: ["#f4532e", 0],
    s2: ["#f2ece0", 0],
    s3: ["#2440e0", 0],
  },
  camera: {
    body: ["#2b2b3a", 0],
    top: ["#e6e5e8", 0],
    barrel: ["#b4b7c6", 0],
    lens: ["#4f7bff", 0.7],
    finder: ["#e6e5e8", 0],
    dial: ["#e6e5e8", 0],
    shutter: ["#ffc233", 0],
    grip: ["#2b2b3a", 0],
  },
  arcade: {
    body: ["#6a55ea", 0],
    deck: ["#f2ece0", 0],
    button: ["#ffc233", 0.45],
    screen: ["#7cc4ec", 0.8],
    sign: ["#f4532e", 0.6],
    stick: ["#f4532e", 0],
  },
  car: {
    wheel: ["#2b2b3a", 0],
    floor: ["#2b2b3a", 0],
    paint: ["#f4532e", 0],
    cabin: ["#f4532e", 0],
    glass: ["#3c5fa8", 0],
    wing: ["#2b2b3a", 0],
    lamp: ["#ffe9a8", 0.9],
    tail: ["#c92a1c", 0.5],
  },
};
const FIGS = [
    "cloud",
    "robot",
    "lock",
    "gate",
    "spiral",
    "camera",
    "arcade",
    "car",
    "almost",
  ],
  lin = (c) => {
    const k = new T.Color(c);
    return [k.r, k.g, k.b];
  };
const cubeC = ids.map((i) => [...lin(G[grid[i]]), 0]),
  stops = [
    ...Array(7).fill(cubeC),
    ...FIGS.map((f) =>
      M.tags[f].map((t) => {
        const [c, g] = f === "almost" ? [G[t], 0] : paint[f][t];
        return [...lin(c), g];
      }),
    ),
  ];
stops.push(stops.at(-1));
// ---- The 64 machines. Each face is a tray holding one of sixteen kinds of hardware.
let sd = 7;
const R = () => (sd = (Math.imul(sd, 1103515245) + 12345) >>> 0) / 4294967296,
  sets = { box: [], cyl: [], ring: [], core: [] },
  FQ = [
    aa(0, 0, 1, -Math.PI / 2),
    aa(0, 0, 1, Math.PI / 2),
    [0, 0, 0, 1],
    aa(1, 0, 0, Math.PI),
    aa(1, 0, 0, Math.PI / 2),
    aa(1, 0, 0, -Math.PI / 2),
  ];
let cb = 0,
  cf = 0;
const INK = [...lin("#1b1b25"), 1],
  BONE = [...lin("#f4efe6"), 1],
  MET = [...lin("#aeb2c0"), 1],
  YEL = [...lin("#ffc233"), 1],
  RED = [...lin("#f4532e"), 1],
  SKY = [...lin("#7cc4ec"), 1],
  B = (k = 1) => [k, 0, 0, 0];
const put = (s, x, y, z, a, b, c, col, o = {}) =>
  sets[s].push({
    b: cb,
    f: cf,
    p: [x, y + b / 2, z],
    s: [a, b, c],
    r: o.r || 0,
    c: col,
    a: o.spin
      ? [1, o.spin, 0, 0]
      : o.press
        ? [2, o.press, 0.035, R() * 6]
        : o.bar
          ? [3, o.bar, 0, R() * 6]
          : [0, 0, 0, 0],
    m: o.m ?? 0.55,
    g: o.g || 0,
  });
const KIND = [
  () => {
    for (let i = 0; i < 6; i++)
      put(
        "box",
        -0.25 + i * 0.1,
        0,
        0,
        0.045,
        0.11,
        0.62,
        i % 5 ? INK : B(0.6),
      );
  },
  () => {
    put("ring", 0, 0, 0, 0.66, 0.1, 0.66, INK);
    for (let i = 0; i < 5; i++)
      put(
        "box",
        Math.cos(i * 1.2566) * 0.15,
        0.03,
        -Math.sin(i * 1.2566) * 0.15,
        0.24,
        0.035,
        0.11,
        BONE,
        { r: i * 1.2566, spin: 3 },
      );
    put("cyl", 0, 0.02, 0, 0.16, 0.1, 0.16, RED, { spin: 3 });
  },
  () => {
    put("box", 0, 0, 0, 0.4, 0.075, 0.4, INK, { m: 0.3 });
    put("box", 0, 0.075, 0, 0.2, 0.02, 0.2, MET, { m: 0.25 });
    for (let i = 0; i < 5; i++)
      for (const s of [-1, 1]) {
        put("box", -0.16 + i * 0.08, 0, s * 0.25, 0.035, 0.04, 0.12, MET, {
          m: 0.25,
        });
        put("box", s * 0.25, 0, -0.16 + i * 0.08, 0.12, 0.04, 0.035, MET, {
          m: 0.25,
        });
      }
  },
  () => {
    for (let i = 0; i < 9; i++)
      put(
        "box",
        ((i % 3) - 1) * 0.215,
        0,
        (Math.floor(i / 3) - 1) * 0.215,
        0.18,
        0.1,
        0.18,
        i === 4 ? RED : BONE,
        { press: 1.2 + R() },
      );
  },
  () => {
    put("cyl", 0, 0, 0, 0.56, 0.035, 0.56, INK);
    put("cyl", 0, 0.03, 0, 0.4, 0.1, 0.4, BONE, { spin: 0.7 });
    put("box", 0, 0.1, -0.12, 0.05, 0.034, 0.16, RED, { spin: 0.7 });
  },
  () => {
    put("cyl", 0, 0, 0, 0.66, 0.05, 0.66, MET, { m: 0.25 });
    put("cyl", 0, 0.04, 0, 0.52, 0.06, 0.52, INK);
    put("cyl", 0, 0.09, 0, 0.36, 0.02, 0.36, [...lin("#31489c"), 1], {
      m: 0.05,
    });
    put("cyl", 0.07, 0.108, -0.07, 0.09, 0.008, 0.09, BONE, { m: 0.1 });
  },
  () => {
    for (let i = 0; i < 4; i++) {
      put("box", -0.05, 0, -0.24 + i * 0.16, 0.44, 0.07, 0.1, INK);
      put(
        "cyl",
        0.27,
        0,
        -0.24 + i * 0.16,
        0.07,
        0.06,
        0.07,
        i % 2 ? YEL : [...lin("#46d39a"), 1],
        { g: 0.6 },
      );
    }
  },
  () => {
    for (let i = 0; i < 16; i++)
      put(
        "cyl",
        ((i % 4) - 1.5) * 0.17,
        0,
        (Math.floor(i / 4) - 1.5) * 0.17,
        0.1,
        0.125,
        0.1,
        MET,
        { m: 0.25 },
      );
  },
  () => {
    put("box", 0, 0, 0, 0.62, 0.05, 0.5, INK, { m: 0.2 });
    for (let i = 0; i < 4; i++)
      put(
        "box",
        0,
        0.05,
        -0.165 + i * 0.11,
        0.48,
        0.014,
        0.06,
        [YEL, SKY, RED, BONE][i],
        { bar: 0.8 + R(), g: 0.7 },
      );
  },
  () => {
    for (let i = 0; i < 10; i++)
      put(
        "box",
        Math.cos(i * 0.6283) * 0.27,
        0.01,
        -Math.sin(i * 0.6283) * 0.27,
        0.1,
        0.08,
        0.09,
        YEL,
        { r: i * 0.6283, spin: -0.8 },
      );
    put("cyl", 0, 0.01, 0, 0.5, 0.08, 0.5, YEL, { spin: -0.8 });
    put("cyl", 0, 0.085, 0, 0.2, 0.035, 0.2, INK);
    put("box", 0.15, 0.085, 0, 0.1, 0.015, 0.05, INK, { spin: -0.8 });
  },
  () => {
    for (const x of [-0.2, 0, 0.2]) {
      put(
        "box",
        x,
        0.01,
        0,
        0.09,
        0.08,
        0.66,
        [RED, BONE, SKY][Math.round(x * 5 + 1)],
      );
      for (const z of [-0.2, 0.2]) put("box", x, 0, z, 0.14, 0.115, 0.07, INK);
    }
  },
  () => {
    put("cyl", 0, 0, 0, 0.62, 0.05, 0.62, INK);
    put("cyl", 0, 0.04, 0, 0.46, 0.085, 0.46, RED, { press: 1.7, g: 0.12 });
  },
  () => {
    put("box", 0, 0, 0, 0.64, 0.03, 0.64, B(0.75));
    put("box", -0.1, 0.03, -0.1, 0.4, 0.035, 0.4, B(0.9));
    put("box", -0.17, 0.065, -0.17, 0.22, 0.055, 0.22, BONE);
    put("box", 0.2, 0.03, 0.18, 0.16, 0.09, 0.2, INK);
  },
  () => {
    put("box", 0, 0, 0, 0.6, 0.03, 0.6, B(0.82));
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        put("cyl", x * 0.22, 0.03, z * 0.22, 0.09, 0.02, 0.09, MET, {
          m: 0.25,
        });
    put("box", 0, 0.03, 0, 0.24, 0.02, 0.05, INK);
  },
  () => {
    for (const [x, z, h, c] of [
      [-0.18, -0.18, 0.12, SKY],
      [0.06, -0.2, 0.09, SKY],
      [0.23, -0.04, 0.12, YEL],
      [-0.2, 0.1, 0.07, INK],
      [0.02, 0.06, 0.12, RED],
      [0.22, 0.22, 0.08, INK],
      [-0.05, 0.25, 0.11, YEL],
    ])
      put("cyl", x, 0, z, 0.18, h, 0.18, c);
  },
  () => {
    for (let i = 0; i < 4; i++) {
      put("box", -0.24 + i * 0.16, 0, 0, 0.1, 0.04, 0.5, INK);
      put(
        "box",
        -0.24 + i * 0.16,
        0.03,
        i % 2 ? 0.1 : -0.1,
        0.08,
        0.09,
        0.14,
        BONE,
        { press: 0.6 },
      );
    }
  },
];
const wants = ids.map(() => ({}));
FIGS.forEach((f) =>
  M.tags[f].forEach((t, i) => {
    if (["eye", "lens", "lamp"].includes(t)) wants[i][t === "lamp" ? 0 : 4] = 5;
    if (t === "wheel") {
      wants[i][4] = 5;
      wants[i][5] = 5;
    }
    if (t === "chest") wants[i][4] = 8;
    if (t === "button") wants[i][2] = 11;
    if (t === "dial") wants[i][2] = 4;
  }),
);
KIND.push(() => {
  put("box", 0, 0, 0, 0.8, 0.128, 0.8, B(1), { m: 0.62 });
});
ids.forEach((i) => {
  if (M.tags.cloud[i] === "rack" && wants[i][4] === undefined)
    wants[i][4] = i % 3 ? 6 : 0;
  wants[i][3] = 16;
});
let deck = [];
for (cb = 0; cb < 64; cb++) {
  cf = 9;
  put("core", 0, -0.5 * 0.7, 0, 0.7, 0.7, 0.7, B(0.5));
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const e = 0.444;
      for (const [x, y, z, s] of [
        [0, a * e, b * e, [0.976, 0.088, 0.088]],
        [a * e, 0, b * e, [0.088, 0.8, 0.088]],
        [a * e, b * e, 0, [0.088, 0.088, 0.8]],
      ])
        put("box", x, y - s[1] / 2, z, ...s, B(1));
    }
  for (cf = 0; cf < 6; cf++) {
    let k = wants[cb][cf];
    if (k === undefined) {
      if (!deck.length)
        deck = KIND.slice(0, 16)
          .map((_, i) => i)
          .sort(() => R() - 0.5);
      k = deck.pop();
    }
    KIND[k]();
  }
}
// ---- Drawing
// Each lamp has two shadow maps. This one, of every small part, is what the machines cast on each other. The paper has its own, of solid cubes (see "The set").
T.ShaderChunk.shadowmap_pars_fragment =
  T.ShaderChunk.shadowmap_pars_fragment.replace(
    /float depth = texture2D\( shadowMap, shadowCoord\.xy \)\.r;[\s\S]*?#endif/,
    `float a0=6.2832*fract(52.98292*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));shadow=0.;for(int i=0;i<10;i++){float t=float(i)*2.39996+a0;shadow+=step(shadowCoord.z,textureLod(shadowMap,shadowCoord.xy+vec2(cos(t),sin(t))*sqrt((float(i)+.5)*.1)*shadowRadius/shadowMapSize,0.).r);}shadow*=.1;`,
  );
const r = new T.WebGLRenderer({ canvas: $("c"), antialias: true });
r.shadowMap.enabled = true;
r.shadowMap.type = T.BasicShadowMap;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(22, 1, 1, 400);
const pm = new T.PMREMGenerator(r);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.62;
const lampOf = () => {
    const l = new T.SpotLight("#fff4e4", 2.5, 0, 1.3, 0, 0);
    l.castShadow = true;
    l.shadow.mapSize.set(2048, 2048);
    l.shadow.radius = 1.3;
    l.shadow.normalBias = 0.03;
    l.shadow.bias = -0.00012;
    l.shadow.camera.far = 220;
    l.shadow.camera.layers.set(2);
    const z = innerWidth <= 760 ? 1536 : 2048,
      d = new T.DepthTexture(z, z, T.UnsignedIntType);
    l.paper = new T.WebGLRenderTarget(z, z, {
      depthTexture: d,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    });
    scene.add(l, l.target);
    return l;
  },
  sun = lampOf(),
  sun2 = lampOf();
sun2.intensity = 0;
const data = new Float32Array(64 * 3 * 4),
  tex = new T.DataTexture(data, 64, 3, T.RGBAFormat, T.FloatType),
  U = {
    uD: { value: tex },
    uT: { value: 0 },
    uM: { value: Array.from({ length: 12 }, () => new T.Vector4()) },
    uMa: { value: Array(12).fill(0) },
    uMs: { value: 30 },
    uR: { value: [0, 1, 2].map(() => new T.Vector4(0, 0, 0, 0)) },
    /* the paper: colour now on the set, up to three sheets on the move over it (colour + the line its edge makes on screen) */ uPg: {
      value: new T.Vector3(),
    },
    uLc: { value: [0, 1, 2].map(() => new T.Vector3()) },
    uLy: { value: [0, 1, 2].map(() => new T.Vector3()) },
  };
const gob = `uniform vec3 uPg,uLc[3],uLy[3];vec3 sheet(vec2 p){vec3 c=uPg;for(int i=0;i<3;i++)if(dot(uLy[i].xy,p)<uLy[i].z)c=uLc[i];return c;}uniform vec4 uM[12];uniform float uMa[12];uniform float uMs;float mist(){float m=0.;for(int i=0;i<12;i++){vec2 d=abs(gl_FragCoord.xy-uM[i].xy)-uM[i].zw;m=max(m,uMa[i]*(1.-smoothstep(0.,uMs,length(max(d,0.)))));}return m;}
`,
  head = `attribute vec3 aPos,aScl;attribute vec4 aFQ,aCol,aAn;attribute vec4 aMis;uniform highp sampler2D uD;uniform float uT;varying vec3 vC;varying vec3 vX;varying vec3 vWP;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}vec3 ty(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
vec3 blk(vec3 p,bool n){int i=int(aMis.x+.5);p=n?p/aScl:p*aScl;if(aAn.x>2.5&&!n)p.x=(p.x+.5*aScl.x)*(.3+.7*abs(sin(uT*aAn.y+aAn.w)))-.5*aScl.x;p=ty(p,aMis.y);if(!n){p+=aPos;if(aAn.x>1.5&&aAn.x<2.5)p.y-=aAn.z*pow(max(0.,sin(uT*aAn.y+aAn.w)),12.);}if(aAn.x>.5&&aAn.x<1.5)p=ty(p,uT*aAn.y);vec4 d=texelFetch(uD,ivec2(i,0),0);if(!n){vX.z=p.y;if(aFQ.w<1.5)p.y+=.35;}if(aFQ.w<1.5)p=qr(aFQ,p);p=qr(texelFetch(uD,ivec2(i,1),0),p);return n?normalize(p):p*d.w+d.xyz;}
`,
  xf = `vec3 transformed=blk(position,false);vWP=transformed;`;
// Anything passing behind words dissolves into the paper, so text always sits on plain colour.
const FADE =
    "float mi=1.-mist();gl_FragColor=vec4(mix(sheet(gl_FragCoord.xy),gl_FragColor.rgb,mi),1.);",
  soft = (m) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.fragmentShader = s.fragmentShader
        .replace("void main() {", gob + "void main() {")
        .replace(
          "#include <dithering_fragment>",
          "#include <dithering_fragment>\n" + FADE,
        );
    };
    return m;
  };
const inject = (m) => {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\n" + head)
      .replace(
        "#include <beginnormal_vertex>",
        "vec3 objectNormal=blk(normal,true);",
      )
      .replace(
        "#include <begin_vertex>",
        xf +
          `vec4 cc=texelFetch(uD,ivec2(int(aMis.x+.5),2),0);vC=aCol.a>.5?aCol.rgb:cc.rgb*aCol.r;vX.x=aMis.z;vX.y=aMis.w+(aCol.a>.5?0.:cc.a);if(aFQ.w>1.5)vX.z=1.;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vC;varying vec3 vX;varying vec3 vWP;" +
          gob,
      )
      .replace(
        "#include <color_fragment>",
        "if(vWP.y<0.002)discard;diffuseColor.rgb=vC*mix(.62,1.,smoothstep(0.,.075,vX.z));",
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor=vX.x;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "totalEmissiveRadiance+=vC*vX.y;",
      )
      .replace(
        "#include <dithering_fragment>",
        "#include <dithering_fragment>\n" + FADE,
      );
  };
  return m;
};
const mat = inject(new T.MeshStandardMaterial({ metalness: 0 })),
  dep = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
dep.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader
    .replace("#include <common>", "#include <common>\n" + head)
    .replace("#include <begin_vertex>", xf);
};
const lathe = new T.LatheGeometry(
    [
      [0, -0.5],
      [0.5, -0.5],
      [0.5, 0.34],
      [0.43, 0.5],
      [0, 0.5],
    ].map((p) => new T.Vector2(...p)),
    22,
  ),
  ringG = new T.LatheGeometry(
    [
      [0.4, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [0.4, 0.5],
      [0.4, -0.5],
    ].map((p) => new T.Vector2(...p)),
    26,
  ),
  shapes = {
    box: new T.BoxGeometry(1, 1, 1),
    core: new T.BoxGeometry(1, 1, 1),
    cyl: lathe.toNonIndexed(),
    ring: ringG.toNonIndexed(),
  };
shapes.cyl.computeVertexNormals();
shapes.ring.computeVertexNormals();
let parts = 0;
for (const k in sets) {
  const L = sets[k],
    g = new T.InstancedBufferGeometry();
  g.index = shapes[k].index;
  g.setAttribute("position", shapes[k].attributes.position);
  g.setAttribute("normal", shapes[k].attributes.normal);
  const A = (n, s, f) =>
    g.setAttribute(
      n,
      new T.InstancedBufferAttribute(new Float32Array(L.flatMap(f)), s),
    );
  A("aPos", 3, (o) => o.p);
  A("aScl", 3, (o) => o.s);
  A("aFQ", 4, (o) => (o.f === 9 ? [0, 0, 0, 2] : FQ[o.f]));
  A("aCol", 4, (o) => o.c);
  A("aAn", 4, (o) => o.a);
  A("aMis", 4, (o) => [o.b, o.r, o.m, o.g]);
  g.instanceCount = L.length;
  parts += L.length;
  const m = new T.Mesh(g, mat);
  m.frustumCulled = false;
  m.castShadow = m.receiveShadow = true;
  m.customDepthMaterial = dep;
  scene.add(m);
}
// What the paper sees of a block is a plain solid cube, so a build throws one clean shape with no light leaking through its frames.
{
  const g = new T.InstancedBufferGeometry(),
    b = new T.BoxGeometry(1.04, 1.04, 1.04);
  g.index = b.index;
  g.setAttribute("position", b.attributes.position);
  g.setAttribute(
    "aI",
    new T.InstancedBufferAttribute(new Float32Array(ids), 1),
  );
  g.instanceCount = 64;
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: U,
      allowOverride: false,
      vertexShader: `attribute float aI;uniform highp sampler2D uD;void main(){vec4 d=texelFetch(uD,ivec2(int(aI+.5),0),0),q=texelFetch(uD,ivec2(int(aI+.5),1),0);vec3 v=position*d.w;v+=2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);gl_Position=projectionMatrix*viewMatrix*vec4(v+d.xyz,1.);}`,
      fragmentShader: "void main(){gl_FragColor=vec4(1.);}",
    }),
  );
  m.frustumCulled = false;
  m.layers.set(2);
  scene.add(m);
}
const flat_ = new T.MeshBasicMaterial();
// ---- The set: one sheet of seamless paper. Flat floor, a bend, a wall, all one surface and all one colour, so only a shadow ever shows you the bend.
// It stands square to the camera, as it would in a studio: dragging turns the build in front of it, not the room.
const RAD = 5,
  SET = {
    uYaw: { value: 0 },
    uBend: { value: 7 },
    uK: { value: [new T.Vector3(0.5, 0.5, 0.5), new T.Vector3(1, 1, 1)] },
    uSz: { value: [0.3, 0.3] },
    uSm: { value: [null, null] },
    uMx: { value: [sun.shadow.matrix, sun2.shadow.matrix] },
    uNF: { value: [new T.Vector4(), new T.Vector4()] },
    uPull: { value: [0, 1, 2].map(() => new T.Vector3()) },
    uFlash: { value: 0 },
    uEd: { value: new T.Vector2(-9, 9) },
    uRoom: { value: new T.Vector3(0.2, 0.2, 0.245) },
  };
(() => {
  const row = [0, ...Array.from({ length: 49 }, (_, i) => 1 + i / 48), 3],
    p = [],
    ix = [];
  row.forEach((t, j) => {
    p.push(-1, t, 0, 1, t, 0);
    if (j) ix.push(j * 2 - 2, j * 2 - 1, j * 2, j * 2 - 1, j * 2 + 1, j * 2);
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { ...U, ...SET },
      vertexShader: `uniform float uYaw,uBend;varying vec3 vW,vN;varying vec2 vU;void main(){float t=position.y,a=clamp(t-1.,0.,1.)*1.570796,f=min(t,1.),u=max(t-2.,0.)*140.,b=mix(-150.,uBend,f)+${RAD}.*sin(a),y=${RAD}.*(1.-cos(a))+u,l=position.x*200.;vec2 bk=-vec2(sin(uYaw),cos(uYaw)),rt=vec2(-bk.y,bk.x);vU=vec2(l,mix(-150.,uBend,f)+${RAD}.*a+u);vN=vec3(-bk.x*sin(a),cos(a),-bk.y*sin(a));vec2 q=bk*b+rt*l;vW=vec3(q.x,y,q.y);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
      fragmentShader: `varying vec3 vW,vN;varying vec2 vU;uniform float uYaw,uFlash,uSz[2];uniform vec2 uEd;uniform vec3 uRoom;uniform vec3 uK[2],uPull[3];uniform highp sampler2D uSm[2];uniform mat4 uMx[2];uniform vec4 uNF[2],uR[3];${gob}
// How much of the lamp this point of paper can see: find what is in the way, then blur by how far off it is.
float lit(highp sampler2D m,mat4 M,vec4 nf,float sz,vec3 p){vec4 q=M*vec4(p,1.);if(q.w<=0.)return 1.;vec2 uv=q.xy/q.w;if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 1.;
float z=q.w,k=sz/(2.*nf.z),r=k*max(z-nf.w,0.)/(z*nf.w),a0=6.2832*fract(52.98292*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),n=0.,s=0.,px=nf.x;r=max(r,px*1.5);
for(int i=0;i<16;i++){float t=float(i)*2.39996+a0,d=textureLod(m,uv+vec2(cos(t),sin(t))*sqrt((float(i)+.5)/16.)*r,0.).r;d=nf.y/(220.-d*(220.-nf.y/220.));if(d<z-.03){n+=1.;s+=d;}}
if(n<.5)return 1.;if(n>15.5)return 0.;s/=n;r=max(k*(z-s)/(z*s),px*1.1);float v=0.;for(int i=0;i<28;i++){float t=float(i)*2.39996+a0,d=textureLod(m,uv+vec2(cos(t),sin(t))*sqrt((float(i)+.5)/28.)*r,0.).r;d=nf.y/(220.-d*(220.-nf.y/220.));v+=step(z-.03,d);}return v/28.;}
vec3 li(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}vec3 sr(vec3 c){return mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
void main(){float mi=1.-mist(),h=0.,m=1.;vec2 bk=-vec2(sin(uYaw),cos(uYaw)),rt=vec2(-bk.y,bk.x);vec3 c=uPg;
for(int i=0;i<3;i++){float d=length(vU-vec2(dot(uR[i].xy,rt),dot(uR[i].xy,bk)))-uR[i].z;h+=uR[i].w*exp(-d*d*1.1)*.2;}
for(int i=0;i<3;i++)if(uPull[i].y!=0.){float d=(vU.y-uPull[i].x)*uPull[i].y,w=max(fwidth(d),1e-4),t=clamp(-d/.75,0.,1.);c=mix(uLc[i],c,smoothstep(-w,w,d));m*=d<0.?1.-.3*(1.-t)*(1.-t)+.0*t:1.-.42*exp(-d*1.5);}
float o=max(uEd.x-vU.x,vU.x-uEd.y),w=max(fwidth(o),1e-4),out_=smoothstep(-w,w,o);
if(o>0.)m=1.-.55*exp(-o*1.1);c=mix(c,uRoom,out_);mi=max(mi,out_);
vec3 p=vW+vN*h,k=vec3(1.)-(1.-lit(uSm[0],uMx[0],uNF[0],uSz[0],p))*(1.-uK[0]);if(uK[1].x+uK[1].y+uK[1].z<2.99)k-=(1.-lit(uSm[1],uMx[1],uNF[1],uSz[1],p))*(1.-uK[1]);k=max(k,0.)*m;
c=sr(li(c)*mix(vec3(1.),k,mi));c=mix(c,vec3(1.),uFlash*(1.-out_));gl_FragColor=vec4(c,1.);}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 5;
  scene.add(m);
  return m;
})();
// ---- Page state
const SC = [
    /* g paper, s the same paper in shadow, [width,height,centre y], yaw, pitch, desktop [cx,cy,fw,fh], phone, l lamp [colour,strength,fill], t how far the paper is turned (tm on a phone), e its edge shows on the left, a where the lamp stands [degrees round from the camera, degrees up, distance, size of the bulb], am the same on a phone, k the flashgun [colour,strength,x,y,z], l2/a2/s2 a second lamp */
    {
      g: "#2440e0",
      s: "#152aa8",
      b: [5.6, 5.6, 2],
      y: 0.7,
      p: 0.23,
      d: [0.5, 0.545, 0.5, 0.5],
      m: [0.5, 0.43, 0.78, 0.28],
      l: ["#fff1da", 2.4, 0.6],
      a: [-27, 25, 26, 0.14],
      am: [-14, 14, 26, 0.14],
      h: -5,
      tm: 0.03,
    },
    {
      g: "#f2ece0",
      s: "#c9bea6",
      b: [7, 6, 2],
      y: 0.5,
      p: 0.24,
      o: 1.35,
      d: [0.67, 0.6, 0.52, 0.62],
      m: [0.5, 0.7, 0.92, 0.4],
      l: ["#fff4e4", 2.4, 0.62],
      a: [-10, 3, 32, 0.14],
      am: [-5, 2, 34, 0.14],
      t: 0.2,
    },
    {
      g: "#ffbf2b",
      s: "#e8930c",
      b: [9.4, 10.4, 4.7],
      y: -0.5,
      p: 0.17,
      d: [0.64, 0.58, 0.46, 0.66],
      m: [0.5, 0.73, 0.8, 0.42],
      l: ["#fff4e4", 1.9, 0.55],
      a: [-25, 3, 40, 0.1],
      am: [-14, 1, 30, 0.1],
    },
    {
      g: "#f6a9c4",
      s: "#d9749d",
      b: [9, 9.6, 4.1],
      y: 0.42,
      p: 0.16,
      d: [0.31, 0.64, 0.42, 0.56],
      m: [0.54, 0.78, 0.72, 0.34],
      l: ["#fff0dc", 2.1, 0.55],
      a: [15, -12, 18, 0.1],
      am: [13, -9, 24, 0.1],
      e: 1,
    },
    {
      g: "#0e4d40",
      s: "#062c25",
      b: [7, 8.4, 3.8],
      y: 0.42,
      p: 0.2,
      d: [0.64, 0.57, 0.42, 0.62],
      m: [0.46, 0.74, 0.7, 0.36],
      l: ["#ffe6bd", 1.7, 0.42],
      a: [-24, 2, 36, 0.1],
      am: [-9, -3, 28, 0.1],
    },
    {
      g: "#c9b8ff",
      s: "#8f76e0",
      b: [14, 7, 2.4],
      y: 0.52,
      p: 0.27,
      d: [0.62, 0.63, 0.6, 0.5],
      m: [0.5, 0.74, 1, 0.36],
      l: ["#fff4e4", 2.2, 0.58],
      a: [-22, 2, 32, 0.1],
    },
    {
      g: "#8ccbeb",
      s: "#4d9ac6",
      b: [8.6, 9.6, 3.8],
      y: 0.3,
      p: 0.22,
      d: [0.3, 0.6, 0.42, 0.62],
      m: [0.5, 0.79, 0.8, 0.36],
      l: ["#fff4e4", 2.3, 0.6],
      a: [3, 10, 28, 0.1],
      am: [4, 17, 30, 0.1],
      e: 1,
    },
    {
      g: "#ff7a45",
      s: "#d04614",
      b: [7.4, 6, 2.4],
      y: 0.45,
      p: 0.17,
      d: [0.5, 0.62, 0.5, 0.52],
      m: [0.48, 0.56, 0.78, 0.38],
      l: ["#ffe2b8", 2.6, 0.6],
      a: [-30, 20, 22, 0.36],
      am: [-13, 0, 18, 0.16],
      k: ["#fff6e0", 0, 1, 3, 6],
      tm: 0.03,
    },
    {
      g: "#3a24a0",
      s: "#74188a",
      b: [5, 9.2, 3.9],
      y: 0.62,
      p: 0.17,
      d: [0.5, 0.615, 0.5, 0.6],
      m: [0.5, 0.56, 0.72, 0.4],
      l: ["#6a8bff", 1.7, 0.34],
      a: [-36, 4, 36, 0.1],
      l2: ["#ff5fa8", 1.7],
      a2: [25, 4, 36, 0.1],
      am: [-22, 4, 34, 0.1],
      am2: [22, 4, 34, 0.1],
      s2: "#1626b4",
      tm: 0.03,
    },
    {
      g: "#bfe3c6",
      s: "#7dbb8f",
      b: [9, 4.6, 1.6],
      y: 0.72,
      p: 0.16,
      d: [0.5, 0.6, 0.55, 0.48],
      m: [0.5, 0.52, 0.9, 0.34],
      l: ["#fff4e4", 2.5, 0.62],
      a: [-20, 12, 18, 0.12],
      am: [-15, 2, 13, 0.12],
      tm: 0.03,
    },
    {
      g: "#2440e0",
      s: "#152aa8",
      b: [10, 6.4, 2],
      y: 0.7,
      p: 0.26,
      d: [0.68, 0.6, 0.5, 0.5],
      m: [0.46, 0.73, 0.8, 0.32],
      l: ["#fff1da", 2.4, 0.6],
      a: [-20, 14, 26, 0.14],
      am: [-13, 8, 26, 0.14],
    },
  ],
  beat = (sc, sub) => [0, 1, 2, 3, 4 + sub, 6, 7 + sub, 10][sc];
const secs = [...document.querySelectorAll("main section")],
  HOB = [
    [
      "Photography",
      "I’m a hobbyist with a Fujifilm X100VI in tow, looking for the little moments that make everyday life beautiful.",
    ],
    [
      "Video games",
      "I play Sound Voltex, an arcade rhythm game where you tap buttons and turn knobs in time with the music.",
    ],
    [
      "Cars",
      "I’m a Japanese car enthusiast, currently running in the ’90s in my GR86.",
    ],
  ];
let W, H, small;
const size = () => {
  W = innerWidth;
  H = innerHeight;
  small = W <= 760;
  r.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 2 : 1.75));
  r.setSize(W, H, false);
  cam.aspect = W / H;
};
addEventListener("resize", size);
size();
const S = { T: 0, f: 0, leg: null },
  goal = { T: 0, sc: -1, sub: -1 },
  fx = ids.map(() => ({ sq: 1, gl: 0 })),
  pop = { v: 0 },
  V = { y: 0.7, p: 0.44, d: 60, cx: 0.5, cy: 0.5, tx: 0, ty: 2, tz: 0 };
let placed = false,
  run = null,
  settled = 0,
  hot = -1,
  mx = -1,
  my = -1,
  dy = 0,
  dp = 0,
  down = null,
  moved = 0,
  time = 0,
  last = 0,
  intro = { d: still ? 1 : 1.5, y: still ? 0 : -1.6 };
function where() {
  const y = scrollY;
  let i = secs.length - 1;
  while (i && y < secs[i].offsetTop - H * 0.5) i--;
  return [i, cl((y - secs[i].offsetTop) / (secs[i].offsetHeight - H))];
}
// ---- Sound: off until asked for. A short wooden knock.
let ac = null,
  sound = false,
  lastK = 0;
$("snd").onclick = () => {
  sound = !sound;
  ac ||= new AudioContext();
  ac.resume();
  $("snd").textContent = sound ? "Turn sound off" : "Turn sound on";
  $("snd").setAttribute("aria-pressed", sound);
  if (sound) knock(1);
};
function knock(v = 1, p = 1) {
  if (!sound) return;
  const t = ac.currentTime;
  if (t - lastK < 0.028) return;
  lastK = t;
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(340 * p, t);
  o.frequency.exponentialRampToValueAtTime(120 * p, t + 0.07);
  g.gain.setValueAtTime(0.16 * v, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + 0.13);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + 0.14);
}
// ---- Movement. drive() moves one number through each build; Anime.js handles the toolkit slides, the lights and every reaction.
const LEG = 3000,
  mv = { amt: 1, phase: 0 };
let kicked = false;
function stand() {
  const busy = mv.phase > 0;
  if (busy) {
    animate(mv, {
      amt: 0,
      duration: 110,
      ease: "inQuad",
      onComplete: () => {
        mv.phase = 0;
        animate(mv, { amt: 1, duration: 110, ease: "outQuad" });
      },
    });
  }
  return busy ? 230 : 0;
}
// Every pair of builds has its own checked route. All routes out of a build share the same fall, so the destination can change until the rubble settles.
const SW = 0.66,
  DL = {},
  poses = (B) => ids.map((i) => poseAt(M, B, i));
function route(A, B) {
  if (B === A + 1 && A > 5) return { L: M.legs[A - 6] };
  return (DL[A + "-" + B] ||= (() => {
    const R = ROUTES[A + "-" + B],
      inv = [];
    R.perm.forEach((j, i) => (inv[j] = i));
    return { L: directLeg(A ? M.legs[A - 6] : M.fall0, poses(B), R), inv };
  })());
}
const dest = (A) => {
  const t = goal.T;
  return t < 7 ? (A === 0 || A === 6 ? A : t < 4 ? 0 : 6) : Math.min(t, 15);
};
let clock = 0,
  goalAt = 0,
  sliding = false;
const slide = (t, ms, ease = "linear") => {
  sliding = true;
  run = animate(S, {
    T: t,
    duration: ms,
    ease,
    onComplete: () => {
      sliding = false;
      next();
    },
  });
};
function next() {
  const a = S.T,
    t = goal.T;
  if (a === t) {
    finish();
    return;
  }
  crewDown();
  if (a <= 6 && t <= 6) {
    const d = Math.abs(t - a);
    slide(
      t,
      d <= 1.01 ? Math.max(420, 1500 * d) : Math.min(2400, 900 + 420 * d),
      d <= 1.01 ? "linear" : "inOut(1.5)",
    );
    return;
  }
  if (a > 0 && a < 6) {
    const e = a < 3 ? 0 : 6;
    slide(e, 260 + 130 * Math.abs(e - a), "inOut(1.5)");
    return;
  }
  if (a >= 15 && t >= 15) {
    slide(t, 1500 * Math.abs(t - a) + 200, "inOut(1.6)");
    return;
  }
  if (a >= 15 && a < 16) {
    slide(16, 650 * (16 - a) + 60, "inOut(1.6)");
    return;
  }
  if (a === 16) {
    sliding = true;
    animate(fx, {
      sq: 0.2,
      duration: 130,
      ease: "inQuad",
      onComplete: (() => {
        let done = 0;
        return () => {
          if (done++) return;
          S.T = 0;
          sliding = false;
          animate(fx, { sq: 1, duration: 260, ease: "outBack" });
          next();
        };
      })(),
    });
    return;
  }
  S.f = 0;
  S.leg = {
    A: a,
    B: dest(a),
    rate: 1,
    wait: stand() / 1000,
    ...route(a, dest(a)),
  };
}
function drive(dt) {
  const l = S.leg;
  if (!l || l.kick) return;
  if (l.wait > 0) {
    l.wait -= dt;
    return;
  }
  const B = dest(l.A),
    q = (dt * 1000) / LEG;
  if (S.f < FALL) {
    if (B === l.A) {
      S.f -= q * 1.5;
      if (S.f <= 0) {
        S.f = 0;
        S.leg = null;
        next();
      }
      return;
    }
    if (B !== l.B) {
      l.B = B;
      l.inv = undefined;
      Object.assign(l, route(l.A, B));
    }
    S.f += q;
    if (S.f >= FALL && clock - goalAt < 0.32) S.f = FALL - 1e-5;
  } /* still scrolling past sections: the rubble waits */
  else {
    l.rate += ((B === l.B ? 1 : 2.3) - l.rate) * (1 - Math.exp(-dt * 8));
    S.f += q * l.rate;
    if (S.f >= 1) {
      S.T = l.B;
      S.f = 0;
      S.leg = null;
      next();
    }
  }
}
function travel(t) {
  goal.T = t;
  goalAt = clock;
  show?.revert?.();
  show = null;
  lift.v = 0;
  safe.v = 0;
  calmLamp();
  if (still) {
    S.T = t;
    for (const m of crew) {
      m.up = false;
      m.g.position.y = -1.4;
      m.hatch.scale.set(0.01, 0.02, 0.01);
    }
    crewUp();
    return;
  }
  if (kicked) {
    run.pause();
    kicked = false;
    S.leg.kick = 0;
    S.leg.B = -1;
    return;
  }
  if (S.leg || (sliding && S.T === 16)) return;
  if (sliding) {
    run.pause();
    sliding = false;
  }
  next();
}
// Click a finished build: it falls over for real, then rewinds.
function kick() {
  if (still || S.leg || sliding || S.T !== goal.T || S.T < 7 || S.T > 14)
    return;
  kicked = true;
  crewDown();
  show?.revert?.();
  show = null;
  lift.v = 0;
  safe.v = 0;
  calmLamp();
  const t = S.T,
    delay = stand();
  S.f = 0;
  S.leg = { A: t, B: t + 1, rate: 1, wait: 0, kick: 1, L: M.legs[t - 6] };
  run = createTimeline({
    onComplete: () => {
      if (!kicked) return;
      kicked = false;
      S.leg = null;
      S.f = 0;
      finish();
    },
  })
    .add(
      S,
      { f: FALL * 0.8, duration: LEG * FALL * 0.8, ease: "linear" },
      delay,
    )
    .add(S, { f: 0, duration: 1500, ease: "inOut(2.2)" }, "+=260");
}
// A wave through the build itself. Anime.js reads each block's live 3D position, so it spreads outward from wherever it starts.
function wave(from, g = 0.5, ms = 30) {
  if (still) return;
  fx.forEach((f, i) => {
    f.x = data[i * 4];
    f.y = data[i * 4 + 1];
    f.z = data[i * 4 + 2];
  });
  animate(fx, {
    gl: [0, g, 0],
    sq: [1, 0.93, 1],
    duration: 460,
    ease: "inOutSine",
    delay: stagger(ms, { grid: true, from, jitter: 10, seed: 3 }),
  });
}
// The ground answers heavy landings: a ripple runs out through the paper and up the wall.
let rn = 0;
function ring(x, z, p = 1, reach = 16) {
  if (still) return;
  const u = U.uR.value[rn++ % 3];
  u.set(x, z, 0.5, p);
  animate(u, {
    z: reach,
    w: { to: 0, ease: "inQuad" },
    duration: 90 * reach,
    ease: "outQuad",
  });
}
const dustN = 54,
  dust = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    soft(new T.MeshStandardMaterial({ roughness: 0.9 })),
    dustN,
  );
dust.frustumCulled = false;
dust.castShadow = true;
dust.layers.enable(2);
scene.add(dust);
const chips = getInstances(dust);
utils.set(chips, { scale: 0 });
let dn = 0;
function puff(x, z, n = 6, p = 1) {
  if (still) return;
  const set = [];
  for (let i = 0; i < n; i++) set.push(chips[dn++ % dustN]);
  const an = set.map((_, i) => (i / n) * 6.283 + Math.random()),
    d = set.map(() => (0.9 + Math.random() * 1.5) * p);
  animate(set, {
    x: (_, i) => [
      x + Math.cos(an[i]) * 0.5,
      x + Math.cos(an[i]) * (0.5 + d[i]),
    ],
    z: (_, i) => [
      z + Math.sin(an[i]) * 0.5,
      z + Math.sin(an[i]) * (0.5 + d[i]),
    ],
    y: [
      {
        from: 0.08,
        to: () => 0.35 + Math.random() * 0.9 * p,
        duration: 210,
        ease: "outQuad",
      },
      { to: 0.07, duration: 330, ease: "inQuad" },
    ],
    scale: [
      { from: 0, to: () => 0.1 + Math.random() * 0.13, duration: 90 },
      { to: 0, duration: 360, delay: 260, ease: "inQuad" },
    ],
    rotateX: () => Math.random() * 400,
    rotateY: () => Math.random() * 400,
    duration: 560,
    ease: "outQuad",
  });
}
const shake = { v: 0 },
  lift = { v: 0 },
  safe = { v: 0 },
  shut = { v: 0 };
let show = null;
const jolt = (p) =>
  animate(shake, { v: [p, 0], duration: 380, ease: "outQuad" });
function finish() {
  settled = time;
  const t = Math.round(S.T),
    b = beat(goal.sc, goal.sub),
    c = SC[b];
  if (still) return;
  crewUp();
  if (c.k && c.k[1]) animate(lamp, { intensity: c.k[1], duration: 700 });
  if (t < 7) {
    wave("center", 0.3, 26);
    return;
  }
  ring(0, 0, 1, 18);
  for (let i = 0; i < 5; i++)
    puff(
      Math.cos(i * 1.256) * c.b[0] * 0.32,
      Math.sin(i * 1.256) * c.b[0] * 0.32,
      5,
      1.2,
    );
  jolt(0.16);
  knock(1, 0.7);
  if (FIGS[t - 7] === "lock") {
    shut.v = 0;
    show = createTimeline()
      .add(
        lift,
        {
          v: [0, 1.05],
          duration: 520,
          ease: spring({ bounce: 0.35, duration: 420 }),
        },
        250,
      )
      .add(lift, { v: 0, duration: 170, ease: "inExpo" }, "+=420")
      .call(() => {
        knock(1.4, 0.55);
        jolt(0.24);
        ring(0, 0, 1, 20);
        wave([0.5, 0.35, 1], 0.7, 34);
      })
      .add(shut, { v: 1, duration: 260 }, "<");
  } else {
    animate(safe, { v: [0.22, 0], duration: 520, ease: "outBounce" });
    wave([0.5, 0, 0.5], 0.42, 26);
    if (FIGS[t - 7] === "camera")
      show = createTimeline({ loop: true, loopDelay: 7000 })
        .add(
          lamp,
          {
            intensity: [
              { to: 420, duration: 70 },
              { to: 0, duration: 620, ease: "outQuad" },
            ],
          },
          900,
        )
        .add(
          SET.uFlash,
          {
            value: [
              { to: 0.26, duration: 60 },
              { to: 0, duration: 520, ease: "outQuad" },
            ],
          },
          900,
        )
        .add(
          LO,
          {
            z: [
              { to: 0.07, duration: 50 },
              { to: 1, duration: 900, delay: 260, ease: "inOutQuad" },
            ],
          },
          900,
        );
    if (FIGS[t - 7] === "car")
      show = createTimeline({ loop: true, loopDelay: 7000 })
        .add(LO, { az: -62, duration: 1100, ease: "inQuad" }, 3200)
        .add(LO, { w: 0, duration: 320, ease: "linear" }, "-=320")
        .set(LO, { az: 96 })
        .add(LO, { az: 0, duration: 1900, ease: "outCubic" })
        .add(LO, { w: 1, duration: 380, ease: "linear" }, "-=1900");
  }
}
const calmLamp = () => {
  SET.uFlash.value = 0;
  if (LO.az || LO.w < 1 || LO.z < 1)
    animate(LO, {
      az: 0,
      w: 1,
      z: 1,
      duration: still ? 1 : 500,
      ease: "outQuad",
    });
};
const live = []; // Headings drop in letter by letter with a little weight, like blocks landing.
function say(el) {
  if (still || !el) return;
  const s = splitText(el, { words: true, chars: true });
  animate(s.chars, {
    y: ["-.62em", "0em"],
    rotate: [() => Math.random() * 16 - 8, 0],
    opacity: { from: 0, to: 1, duration: 140, ease: "linear" },
    ease: spring({ bounce: 0.42, duration: 520 }),
    delay: stagger(17, { jitter: 16, seed: 4 }),
  });
}
function enter(sc, sub) {
  const bt = beat(sc, sub),
    c = SC[bt];
  const k = new T.Color(c.g),
    night = k.r * 0.2126 + k.g * 0.7152 + k.b * 0.0722 < 0.2;
  const dur = still ? 1 : 1100;
  dust.material.color.set(c.g).multiplyScalar(night ? 1.6 : 0.8);
  animate(sun, { color: c.l[0], duration: dur });
  animate(key, { v: c.l[1], duration: dur });
  animate(scene, { environmentIntensity: c.l[2], duration: dur });
  pull(bt);
  light(c, dur);
  if (c.k) {
    lamp.color.set(c.k[0]);
    lamp.position.set(c.k[2], c.k[3], c.k[4]);
  }
  animate(lamp, {
    intensity: still && c.k ? c.k[1] : 0,
    duration: still ? 1 : 300,
  });
  document.querySelectorAll("#behind div").forEach((e) => {
    const on = +e.dataset.s === bt;
    if (on && e.style.visibility !== "visible") {
      e.style.visibility = "visible";
      if (!still)
        animate(e, {
          y: ["22%", "0%"],
          opacity: [0, 1],
          duration: 700,
          ease: "outExpo",
        });
    } else if (!on) e.style.visibility = "hidden";
  });
  document.body.classList.toggle("home", sc === 0);
  if (sc === 1) {
    const g = order[sub];
    $("gname").textContent = M.names[g].name;
    $("tools").innerHTML = ids
      .filter((i) => grid[i] === g)
      .map((i) => `<li data-b="${i}">${name[i]}</li>`)
      .join("");
    say($("gname"));
    if (!still)
      animate("#tools li", {
        opacity: [0, 1],
        x: [-14, 0],
        duration: 420,
        ease: "outExpo",
        delay: stagger(28, { start: 120 }),
      });
  } else if (sc === 4) {
    const el = secs[4].querySelectorAll(".sub");
    el.forEach((e, i) => e.classList.toggle("on", i === sub));
    if (!live[40 + sub]) {
      live[40 + sub] = 1;
      say(el[sub].querySelector("h2"));
    }
  } else if (sc === 6) {
    $("hob").textContent = HOB[sub][1];
  } else if (sc > 1 && !live[sc]) {
    live[sc] = 1;
    say(secs[sc].querySelector("h2"));
  }
}
// ---- Paper. One long roll holds every section's colour, and scrolling feeds it: the sheet is pulled out from under the build and up the wall, which is what brings the build down. Scrolling back pulls it the other way.
let sheetAt = 0,
  tinted = false;
const rgb = (h) => {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  },
  pulls = [];
U.uPg.value.set(...rgb(SC[0].g));
function pull(bt) {
  const to = SC[bt].g,
    dir = bt > sheetAt ? 1 : -1,
    now = pulls.length ? pulls.at(-1).c : SC[sheetAt].g;
  sheetAt = bt;
  if (to === now) return;
  if (still) {
    U.uPg.value.set(...rgb(to));
    return;
  }
  if (pulls.length > 2) {
    const q = pulls.shift();
    q.an.pause();
    U.uPg.value.set(...rgb(q.c));
  }
  const q = { c: to, dir, p: 0 };
  pulls.push(q);
  q.an = animate(q, {
    p: 1,
    duration: 760,
    ease: "inOut(2.2)",
    onComplete: () => {
      const i = pulls.indexOf(q);
      if (i < 0) return;
      pulls.splice(0, i + 1).forEach((o) => o !== q && o.an.pause());
      U.uPg.value.set(...rgb(q.c));
    },
  });
}
// Where a point sits on the sheet, s being the distance along the paper from under the build, and how high that is on screen.
const setPt = (s, o, l = 0) => {
  const Z = SET.uBend.value,
    q = cl((s - Z) / RAD, 0, Math.PI / 2),
    b = Math.min(s, Z) + RAD * Math.sin(q),
    y = RAD * (1 - Math.cos(q)) + Math.max(0, s - Z - (RAD * Math.PI) / 2),
    w = SET.uYaw.value;
  return o.set(
    -Math.sin(w) * b + Math.cos(w) * l,
    y,
    -Math.cos(w) * b - Math.sin(w) * l,
  );
};
const findS = (n) => {
  let a = -(Math.hypot(cam.position.x, cam.position.z) - 3),
    b = 120;
  for (let i = 0; i < 18; i++) {
    const m = (a + b) / 2;
    if (setPt(m, v3).project(cam).y < n) a = m;
    else b = m;
  }
  return (a + b) / 2;
};
// The sheet is as wide as the page: its two edges hang in the page margins, where there are never any words, and curve down on to the floor. Beyond them is the room.
const edge = (s, n) => {
  let a = -70,
    b = 70;
  for (let i = 0; i < 20; i++) {
    const m = (a + b) / 2;
    if (setPt(s, v3, m).project(cam).x < n) a = m;
    else b = m;
  }
  return (a + b) / 2;
};
// ---- Light. Between sections only the lamps move: where they stand, how high, how near, how hard.
const key = { v: 2.4 },
  LT = { az: -40, el: 24, d: 26, z: 0.3, az2: 40, el2: 12, d2: 24, z2: 0.3 },
  TURN = { v: SC[0].t ?? -0.3, l: 0.6, r: 0 },
  lum = (s, g) => {
    const a = lin(s),
      b = lin(g);
    return a.map((v, i) => v / Math.max(b[i], 0.004));
  };
function light(c, ms) {
  const a = (small && c.am) || c.a,
    a2 = (small && c.am2) || c.a2,
    o = { duration: ms * 1.25, ease: "inOut(2)" };
  animate(LT, { az: a[0], el: a[1], d: a[2], z: a[3], ...o });
  animate(TURN, {
    v: ((small ? c.tm : c.t) ?? (small ? 0.16 : 0.3)) * (c.e ? 1 : -1),
    l: c.e ? 0 : 0.6,
    r: c.e ? 0.6 : 0,
    ...o,
  });
  if (a2) Object.assign(LT, { az2: a2[0], el2: a2[1], d2: a2[2], z2: a2[3] });
  if (c.l2) sun2.color.set(c.l2[0]);
  animate(sun2, { intensity: c.l2 ? c.l2[1] : 0, ...o });
  [lum(c.s, c.g), c.s2 ? lum(c.s2, c.g) : [1, 1, 1]].forEach((k, i) =>
    animate(i ? SET.uK.value[1] : KB, { x: k[0], y: k[1], z: k[2], ...o }),
  );
}
// What the lamps do while a section is on: LO is added to where they stand, KB is the colour of the shadow before any signal light falls into it.
const LO = { az: 0, el: 0, z: 1, w: 1, az2: 0 },
  KB = { x: 1, y: 1, z: 1 };
let years = 0;
const mid3 = new T.Vector3(),
  dirL = new T.Vector3(),
  offL = new T.Vector3();
let bend = 7,
  first = true;
function place(l, i, az, el, d, size, yaw) {
  const a = yaw + (az * Math.PI) / 180,
    e = (el * Math.PI) / 180,
    s = l.shadow,
    c = s.camera;
  l.position.set(
    V.tx + Math.sin(a) * Math.cos(e) * d,
    V.ty + Math.sin(e) * d,
    V.tz + Math.cos(a) * Math.cos(e) * d,
  );
  l.target.position.copy(mid3);
  dirL.subVectors(mid3, l.position).normalize();
  // Frame the lamp tightly round whatever can cast, so its shadow stays sharp.
  let t = 0.02,
    n = 1e9;
  const see = (x, y, z, r) => {
    offL.set(x, y, z).sub(l.position);
    const f = offL.dot(dirL),
      w = Math.sqrt(Math.max(0, offL.lengthSq() - f * f));
    n = Math.min(n, f - r);
    t = Math.max(t, (w + r) / Math.max(f, 2));
  };
  for (let k = 0; k < 64; k++)
    see(data[k * 4], data[k * 4 + 1], data[k * 4 + 2], 0.88);
  for (const m of crew)
    if (m.g.position.y > -1.3)
      see(m.g.position.x, m.g.position.y + 0.5, m.g.position.z, 0.9);
  t = Math.min(t, 2.2);
  s.focus = Math.atan(t) / l.angle;
  c.near = Math.max(1.5, n - 0.5);
  c.fov = 0;
  SET.uNF.value[i].set(1 / l.paper.width, c.near * 220, t, Math.max(n, 2));
  SET.uSz.value[i] = size;
  SET.uSm.value[i] = l.paper.depthTexture;
  s.autoUpdate = l.intensity > 0.01 || !s.map;
  if (!s.autoUpdate) return;
  l.updateMatrixWorld();
  l.target.updateMatrixWorld();
  s.updateMatrices(l);
  r.shadowMap.autoUpdate = false;
  scene.overrideMaterial = flat_;
  r.setRenderTarget(l.paper);
  r.clear();
  r.render(scene, c);
  r.setRenderTarget(null);
  scene.overrideMaterial = null;
  r.shadowMap.autoUpdate = true;
}
// The ground and the words change together: text flips between white and ink at the moment both read equally well.
const css = (v) => `rgb(${v.map((x) => Math.round(x * 255)).join(" ")})`,
  inkOn = (v) => {
    const f = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4),
      L = 0.2126 * f(v[0]) + 0.7152 * f(v[1]) + 0.0722 * f(v[2]);
    return 1.05 / (L + 0.05) > (L + 0.05) / 0.057 ? "#fff" : "#14141a";
  };
let gk = "";
function ground() {
  const g = U.uPg.value.toArray(),
    n = css(g);
  if (n !== gk) {
    gk = n;
    const d = document.documentElement.style;
    d.setProperty("--g", n);
    d.setProperty("--t", inkOn(g));
  }
  // While a sheet is moving, each word of a heading, and each block of text, takes its colour from the paper actually behind it.
  if (pulls.length) {
    tinted = true;
    const tint = (e, x, y) => {
      let c = g;
      for (const p of pulls)
        if (p.at && p.dir * (H - y - p.at(x)) < 0) c = rgb(p.c);
      e.style.color = inkOn(c);
    };
    for (const q of rects) {
      tint(q[5], (q[0] + q[2]) / 2, (q[1] + q[3]) / 2);
      for (const w of q[5].querySelectorAll("[data-word]")) {
        const b = w.getBoundingClientRect();
        tint(w, (b.left + b.right) / 2, (b.top + b.bottom) / 2);
      }
    }
  } else if (tinted) {
    tinted = false;
    for (const e of [
      ...HD,
      ...BH,
      ...TX.flat(),
      ...document.querySelectorAll("[data-word]"),
    ])
      e.style.color = "";
  }
}
// Runs every frame, before the scene is drawn.
function stageLive(dt, yaw) {
  const sy = yaw + TURN.v;
  SET.uYaw.value = sy;
  const sx = Math.sin(sy),
    cz = Math.cos(sy);
  // The wall stands close, so the shadow is big; it backs off just ahead of anything that rolls or swings towards it.
  let need = 0;
  const lo = [99, 99, 99],
    hi = [-99, -99, -99],
    keep = (x, y, z, r) => {
      const b = -(x * sx + z * cz),
        k = RAD - Math.min(y, RAD),
        q = (RAD - r) ** 2 - k * k;
      need = Math.max(need, b - Math.sqrt(Math.max(0, q)));
    };
  for (let i = 0; i < 64; i++) {
    const x = data[i * 4],
      y = data[i * 4 + 1],
      z = data[i * 4 + 2];
    keep(x, y, z, 1);
    [x, y, z].forEach((v, a) => {
      lo[a] = Math.min(lo[a], v);
      hi[a] = Math.max(hi[a], v);
    });
  }
  for (const m of crew) if (m.up) keep(m.g.position.x, 0, m.g.position.z, 0.9);
  const rest = Math.max(goal.sc === 1 ? 9 : 4, need);
  bend +=
    (rest - bend) *
    (first || still ? 1 : 1 - Math.exp(-dt * (rest > bend ? 7 : 2)));
  first = false;
  bend = Math.max(bend, need);
  SET.uBend.value = bend;
  // History is a day: the lamp starts high and sinks as the years pass, so each job throws a longer shadow than the last.
  const [, p] = where();
  years +=
    ((goal.sc === 5 ? p : 0) - years) * (still ? 1 : 1 - Math.exp(-dt * 3));
  let az = LT.az + LO.az + years * 8,
    el = LT.el + LO.el - years * 10,
    az2 = LT.az2;
  if (!still) {
    const j = Math.sin(time * 41) * shake.v * 7;
    az += j;
    el -= j * 0.4;
    if (goal.sc === 6 && goal.sub === 1) {
      const w = Math.sin(time * 0.8) * 3;
      az += w;
      az2 += w;
    }
  }
  SET.uK.value[0].set(...[KB.x, KB.y, KB.z].map((v) => 1 - (1 - v) * LO.w));
  sun.intensity = key.v * (0.25 + 0.75 * LO.w);
  mid3.set((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
  place(
    sun,
    0,
    az,
    Math.max((Math.asin((0.5 - V.ty) / LT.d) * 180) / Math.PI, el),
    LT.d,
    LT.z * LO.z,
    yaw,
  );
  place(sun2, 1, az2, LT.el2, LT.d2, LT.z2, yaw);
  const top = findS(1),
    gut =
      ((small ? 9 : SC[beat(Math.max(0, goal.sc), goal.sub)].h || 22) / W) * 2;
  SET.uEd.value.set(edge(top, gut - 1 - TURN.l), edge(top, 1 - gut + TURN.r));
  const k = r.getPixelRatio(),
    lo_ = pulls.length ? findS(-1.7) : 0,
    hi_ = pulls.length ? findS(1.4) : 0;
  for (let i = 0; i < 3; i++) {
    const q = pulls[i];
    if (!q) {
      U.uLy.value[i].set(0, 0, 0);
      SET.uPull.value[i].set(0, 0, 0);
      continue;
    }
    const s = q.dir > 0 ? lo_ + (hi_ - lo_) * q.p : hi_ + (lo_ - hi_) * q.p;
    const P = [-5, 5].map((l) => {
        setPt(s, v3, l).project(cam);
        return [((v3.x + 1) / 2) * W * k, ((v3.y + 1) / 2) * H * k];
      }),
      g = (P[1][1] - P[0][1]) / (P[1][0] - P[0][0] || 1);
    q.at = (x) => (P[0][1] + g * (x * k - P[0][0])) / k;
    U.uLc.value[i].set(...rgb(q.c));
    U.uLy.value[i].set(-g * q.dir, q.dir, (P[0][1] - g * P[0][0]) * q.dir);
    SET.uPull.value[i].set(s, q.dir, Math.sin(Math.PI * q.p));
  }
  ground();
}
// ---- The crew: four small machines that live under the floor.
r.localClippingEnabled = true;
const clip = [new T.Plane(new T.Vector3(0, 1, 0), 0)],
  cm = (c, o = {}) =>
    soft(
      new T.MeshStandardMaterial({
        color: c,
        roughness: 0.55,
        clippingPlanes: clip,
        clipShadows: true,
        ...o,
      }),
    ),
  bone = cm("#f7f2e8"),
  inkM = cm("#1b1b25"),
  eyeM = cm("#9ff3ff", { emissive: "#6fe3ff", emissiveIntensity: 0.9 }),
  yel = cm("#ffc233"),
  red = cm("#f4532e"),
  navy = cm("#24307e"),
  box1 = new T.BoxGeometry(1, 1, 1),
  disc = new T.CylinderGeometry(1, 1, 1, 20);
const crew = ["#f4532e", "#ffc233", "#1f9a86", "#f58fb3"].map((col, n) => {
  const g = new T.Group(),
    hd = new T.Group(),
    add = (p, geo, m, x, y, z, a, b, c) => {
      const q = new T.Mesh(geo, m);
      q.position.set(x, y, z);
      q.scale.set(a, b, c);
      q.castShadow = q.receiveShadow = true;
      q.layers.enable(2);
      p.add(q);
      return q;
    },
    cM = cm(col);
  for (const x of [-0.15, 0.15])
    add(g, box1, inkM, x, 0.09, 0, 0.13, 0.18, 0.17);
  hd.position.y = 0.18;
  g.add(hd);
  add(hd, box1, cM, 0, 0.25, 0, 0.66, 0.5, 0.54);
  add(hd, box1, inkM, 0, 0.27, -0.29, 0.36, 0.26, 0.06);
  add(hd, box1, bone, 0, 0.33, -0.325, 0.22, 0.035, 0.03);
  add(hd, box1, bone, 0, 0.23, -0.325, 0.22, 0.035, 0.03);
  add(hd, box1, inkM, 0, 0.29, 0.275, 0.5, 0.25, 0.03);
  const eyes = [-0.12, 0.12].map((x) =>
    add(hd, box1, eyeM, x, 0.29, 0.295, 0.08, 0.12, 0.02),
  );
  add(hd, box1, inkM, 0, 0.57, 0, 0.035, 0.15, 0.035);
  add(hd, box1, bone, 0, 0.68, 0, 0.12, 0.12, 0.12);
  const hatch = new T.Mesh(
    disc,
    soft(new T.MeshBasicMaterial({ color: "#0c0c1c" })),
  );
  hatch.position.y = -0.004;
  hatch.scale.set(0.01, 0.02, 0.01);
  g.position.y = -1.4;
  scene.add(g, hatch);
  const kit = {},
    wear = (b, f) => {
      const k = new T.Group();
      k.visible = false;
      hd.add(k);
      for (const i of [].concat(b)) kit[i] = k;
      f((...a) => add(k, ...a), k);
    };
  let prop;
  wear(2, (a) => {
    a(disc, yel, 0, 0.53, 0, 0.42, 0.05, 0.42);
    a(disc, yel, 0, 0.62, 0, 0.31, 0.17, 0.31);
    a(box1, bone, 0, 0.71, 0, 0.12, 0.05, 0.5);
  });
  wear(3, (a, k) => {
    a(disc, cM, 0, 0.55, 0, 0.3, 0.1, 0.3);
    prop = new T.Group();
    prop.position.y = 0.8;
    k.add(prop);
    add(prop, box1, yel, 0.17, 0, 0, 0.34, 0.03, 0.1);
    add(prop, box1, red, -0.17, 0, 0, 0.34, 0.03, 0.1);
  });
  wear([4, 5], (a) => {
    a(box1, navy, 0, 0.56, -0.02, 0.62, 0.13, 0.5);
    a(box1, inkM, 0, 0.51, 0.3, 0.5, 0.04, 0.2);
    a(box1, yel, 0, 0.57, 0.24, 0.12, 0.09, 0.02);
  });
  wear(6, (a) => {
    a(box1, red, 0, -0.03, 0.29, 0.1, 0.09, 0.05);
    a(box1, red, -0.11, -0.03, 0.29, 0.13, 0.13, 0.04);
    a(box1, red, 0.11, -0.03, 0.29, 0.13, 0.13, 0.04);
  });
  wear(7, (a) => {
    a(box1, inkM, 0, 0.08, 0.36, 0.34, 0.2, 0.14);
    const l = a(disc, bone, 0, 0.08, 0.46, 0.08, 0.08, 0.08);
    l.rotation.x = Math.PI / 2;
    a(box1, yel, 0.11, 0.2, 0.36, 0.08, 0.05, 0.08);
  });
  wear(8, (a) => {
    a(box1, navy, 0, 0.55, 0, 0.8, 0.07, 0.12);
    for (const x of [-0.37, 0.37]) {
      a(box1, navy, x, 0.42, 0, 0.07, 0.3, 0.12);
      const c = a(disc, red, x, 0.25, 0, 0.15, 0.1, 0.15);
      c.rotation.z = Math.PI / 2;
    }
  });
  wear(9, (a) => {
    a(box1, cM, 0, 0.5, -0.02, 0.76, 0.2, 0.64);
    a(box1, bone, 0, 0.605, -0.02, 0.2, 0.03, 0.64);
    a(box1, inkM, 0, 0.47, 0.31, 0.6, 0.05, 0.1);
    for (const x of [-0.36, 0.36]) a(box1, bone, x, 0.5, -0.02, 0.05, 0.1, 0.3);
  });
  wear(10, (a) => {
    a(box1, bone, 0, 0.0, 0.36, 0.42, 0.27, 0.04);
    a(box1, red, 0, 0.02, 0.385, 0.09, 0.09, 0.01);
  });
  return {
    g,
    hd,
    eyes,
    hatch,
    kit,
    prop,
    spin: 0,
    joy: 0,
    n,
    up: false,
    yaw: 0,
    next: 1 + n * 0.9,
    blink: 2 + n,
  };
});
function crewDown() {
  crew.forEach((c, i) => {
    if (!c.up) return;
    c.up = false;
    animate(c.g, { y: -1.4, duration: 200, delay: i * 30, ease: "inQuad" });
    animate(c.hatch, {
      scaleX: 0.01,
      scaleZ: 0.01,
      duration: 160,
      delay: 200 + i * 30,
      ease: "inQuad",
    });
  });
}
// A spot is good if it is on the paper, on screen and not under any words.
function clear(x, z) {
  const w = SET.uYaw.value,
    l = x * Math.cos(w) - z * Math.sin(w);
  return (
    l > SET.uEd.value.x + 0.8 &&
    l < SET.uEd.value.y - 0.8 &&
    [0, 0.9].every((y) => {
      v3.set(x, y, z).project(cam);
      const a = ((v3.x + 1) / 2) * W,
        b = ((1 - v3.y) / 2) * H,
        m = small ? 28 : 57,
        o = small ? 28 : 76;
      return (
        a > o &&
        a < W - o &&
        b > 70 &&
        b < H - m * 0.7 &&
        !(a > W - (small ? 170 : 250) && b > H - (small ? 100 : 135)) &&
        rects.every(
          (q) =>
            a < q[0] - m ||
            a > q[2] + m ||
            b < q[1] - m * 0.6 ||
            b > q[3] + m * 0.6,
        )
      );
    })
  );
}
function hello(m) {
  if (still) {
    knock(0.8, 2.1);
    return;
  }
  m.joy = time + 1.3;
  m.next = time + 3;
  animate(m, { spin: [0, 6.2832], duration: 720, ease: "inOut(2)" });
  animate(m.g, {
    y: [
      { to: 1.25, duration: 300, ease: "outQuad" },
      { to: 0, duration: 420, ease: "outBounce" },
    ],
  });
  ring(m.g.position.x, m.g.position.z, 0.7, 5);
  puff(m.g.position.x, m.g.position.z, 5, 0.7);
  knock(0.8, 2.1);
  setTimeout(() => knock(0.8, 2.8), 110);
}
const crewAt = (x, y) => {
  ndc.set((x / W) * 2 - 1, 1 - (y / H) * 2);
  ray.setFromCamera(ndc, cam);
  let b = null,
    d = 1e9;
  for (const m of crew)
    if (m.up) {
      const h = ray.intersectObject(m.g, true)[0];
      if (h && h.distance < d) {
        d = h.distance;
        b = m;
      }
    }
  return b;
};
function crewUp() {
  const sc = goal.sc,
    bt = beat(sc, goal.sub),
    c = SC[bt];
  if (sc === 1 || (small && sc === 5)) return;
  const low = [];
  for (let i = 0; i < 64; i++) {
    const [p] = poseAt(M, Math.round(S.T), i);
    if (p[1] < 2.6) low.push([p[0], p[2]]);
    if (bt === 0 || bt === 10)
      for (let k = 1; k < 4; k++)
        low.push([p[0] + M.key[0] * k, p[2] + M.key[2] * k]);
  }
  const put = [];
  crew.forEach((m, i) => {
    const a =
      c.y +
      (bt === 0 && !small
        ? [-1.3, -0.92, 1.02, 1.4]
        : [-0.95, 0.3, 1.05, -0.35])[i];
    let q = 2.4,
      x,
      z;
    for (; q < 13; q += 0.2) {
      x = Math.sin(a) * q;
      z = Math.cos(a) * q;
      if (
        low.every((l) => Math.hypot(l[0] - x, l[1] - z) > 1.45) &&
        put.every((l) => Math.hypot(l[0] - x, l[1] - z) > 1.5) &&
        clear(x, z)
      )
        break;
    }
    put.push([x, z]);
    m.g.position.x = m.hatch.position.x = x;
    m.g.position.z = m.hatch.position.z = z;
    if (q >= 13) {
      m.g.position.y = -1.4;
      m.hatch.scale.set(0.01, 0.02, 0.01);
      return;
    }
    for (const k in m.kit) m.kit[k].visible = false;
    if (m.kit[bt]) m.kit[bt].visible = true;
    m.up = true;
    m.next = time + 1.6 + i * 0.8;
    m.yaw = Math.atan2(-x, -z);
    if (still) {
      m.g.position.y = 0;
      m.hatch.scale.set(0.6, 0.02, 0.6);
      return;
    }
    animate(m.hatch, {
      scaleX: [0.01, 0.6],
      scaleZ: [0.01, 0.6],
      duration: 240,
      delay: 120 + i * 170,
      ease: "outBack",
    });
    animate(m.g, {
      y: [
        { from: -1.4, to: 0.55, duration: 300, ease: "outQuad" },
        { to: 0, duration: 260, ease: "outBounce" },
      ],
      delay: 260 + i * 170,
    });
  });
}
const gp = new T.Plane(new T.Vector3(0, 1, 0), -0.6),
  aim = new T.Vector3();
let aimAt = -9;
function crewLive(dt) {
  let seen = false;
  if (mx >= 0 || time - aimAt < 2.5) {
    ndc.set((px / W) * 2 - 1, 1 - (py / H) * 2);
    ray.setFromCamera(ndc, cam);
    seen =
      !!ray.ray.intersectPlane(gp, aim) &&
      aim.length() < 40 &&
      time - aimAt < 2.5;
  }
  crew.forEach((m, i) => {
    m.hatch.visible = m.hatch.scale.x > 0.03;
    if (!m.up || still) {
      if (m.up) m.g.rotation.y = m.yaw + 2.4;
      return;
    }
    const p = m.g.position,
      want = seen
        ? Math.atan2(aim.x - p.x, aim.z - p.z)
        : Math.floor(time / 3.2 + i * 0.6) % 3
          ? V.y + (i - 1.5) * 0.28
          : Math.atan2(-p.x, -p.z);
    let d = want - m.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    m.yaw += d * (1 - Math.exp(-dt * 6));
    m.g.rotation.y = m.yaw + m.spin;
    if (m.prop) m.prop.rotation.y = time * 14 + i;
    m.hd.rotation.x +=
      ((seen ? 0.02 : -0.1) - m.hd.rotation.x) * (1 - Math.exp(-dt * 5));
    m.eyes.forEach(
      (e) =>
        (e.scale.y =
          m.joy > time ? 0.045 : (time + i * 1.3) % 3.7 < 0.11 ? 0.015 : 0.12),
    );
    if (time > m.next && p.y < 0.001) {
      m.next = time + 2.2 + Math.random() * 4;
      animate(m.g, {
        y: [
          { to: 0.42, duration: 170, ease: "outQuad" },
          { to: 0, duration: 190, ease: "inQuad" },
        ],
      });
    }
  });
}
const lamp = new T.PointLight("#ffffff", 0, 18, 1.6);
scene.add(lamp);
$("tools").onpointerover = (e) => {
  const b = e.target.dataset?.b;
  if (b) focusB(+b);
};
$("tools").onpointerleave = () => focusB(-1);
let fromList = -1;
const focusB = (b) => {
  fromList = b;
};
const py_ = new Float32Array(64),
  vel = new Float32Array(64),
  hits = [],
  MINT = lin("#6df0b2");
let was = 0,
  lastHit = 0,
  alarmed = 0,
  px = 0,
  py = 0;
const beam = new T.Mesh(
  new T.PlaneGeometry(2, 3).rotateY(Math.PI / 2),
  new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.3,
    side: T.DoubleSide,
    depthWrite: false,
  }),
);
beam.position.set(0, 2.5, 0);
beam.visible = false;
scene.add(beam);
const m4 = new T.Matrix4(),
  ray = new T.Raycaster(),
  ndc = new T.Vector2(),
  bx = new T.Box3(
    new T.Vector3(-0.49, -0.49, -0.49),
    new T.Vector3(0.49, 0.49, 0.49),
  ),
  q4 = new T.Quaternion(),
  v3 = new T.Vector3(),
  one = new T.Vector3(1, 1, 1),
  lr = new T.Ray(),
  hitp = new T.Vector3();
// Where the words are on screen right now.
const rg = document.createRange(),
  HD = [document.querySelector("header>a"), document.querySelector("nav")],
  BH = [...document.querySelectorAll("#behind div")],
  TX = secs.map((s) => [
    ...s.querySelectorAll("h1,h2:not(.sr),p,.row,summary,details ul,#tools,ol"),
  ]);
let rects = [];
const box = (e) => {
  const w = e.querySelectorAll("[data-word]");
  if (!w.length) {
    rg.selectNodeContents(e);
    return rg.getBoundingClientRect();
  }
  let l = 1e9,
    t = 1e9,
    R = 0,
    b = 0;
  for (const x of w) {
    const q = x.getBoundingClientRect();
    l = Math.min(l, q.left);
    t = Math.min(t, q.top);
    R = Math.max(R, q.right);
    b = Math.max(b, q.bottom);
  }
  return { left: l, top: t, right: R, bottom: b, width: R - l };
};
function mask() {
  rects = [];
  const add = (e, a) => {
    if (
      e.tagName === "UL" &&
      e.parentNode.tagName === "DETAILS" &&
      !e.parentNode.open
    )
      return;
    const b = box(e);
    if (b.width > 2 && b.bottom > 0 && b.top < H)
      rects.push([b.left, b.top, b.right, b.bottom, a, e]);
  };
  HD.forEach((e) => add(e, 1));
  BH.forEach((e) => e.style.visibility === "visible" && add(e, 1));
  secs.forEach(
    (s, i) =>
      s.op > 0.03 && TX[i].forEach((e) => add(e, Math.min(1, s.op * 1.4))),
  );
  const k = r.getPixelRatio();
  U.uMs.value = (small ? 20 : 34) * k;
  for (let i = 0; i < 12; i++) {
    const b = rects[i];
    U.uMa.value[i] = b ? b[4] : 0;
    if (b)
      U.uM.value[i].set(
        ((b[0] + b[2]) / 2) * k,
        (H - (b[1] + b[3]) / 2) * k,
        ((b[2] - b[0]) / 2) * k + 6 * k,
        ((b[3] - b[1]) / 2) * k,
      );
  }
}
function pick(x, y) {
  ndc.set((x / W) * 2 - 1, 1 - (y / H) * 2);
  ray.setFromCamera(ndc, cam);
  let b = -1,
    bd = 1e9;
  for (let i = 0; i < 64; i++) {
    m4.compose(
      v3.set(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]),
      q4.fromArray(data, 256 + i * 4),
      one,
    );
    const o = v3.setFromMatrixPosition(m4).distanceTo(ray.ray.origin);
    if (o > bd + 2) continue;
    lr.copy(ray.ray).applyMatrix4(m4.invert());
    if (lr.intersectBox(bx, hitp)) {
      const d = hitp.distanceTo(lr.origin);
      if (d < bd) {
        bd = d;
        b = i;
      }
    }
  }
  return b;
}
function frame(t) {
  if (window.hold) {
    last = t;
    requestAnimationFrame(frame);
    return;
  }
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  clock += dt;
  if (!still) time += dt;
  U.uT.value = time;
  const [sc, p] = where(),
    sub =
      sc === 1
        ? Math.min(6, Math.floor(p * 7))
        : sc === 4
          ? p > 0.48
            ? 1
            : 0
          : sc === 6
            ? Math.min(2, Math.floor(p * 3))
            : 0,
    bt = beat(sc, sub);
  if (sc !== goal.sc || sub !== goal.sub) {
    goal.sc = sc;
    goal.sub = sub;
    enter(sc, sub);
    if (sc) {
      pop.v = 0;
    }
  }
  const want =
    sc === 0
      ? 0
      : sc === 1
        ? Math.min(6, sub + 1)
        : sc < 7
          ? 5 + bt
          : placed || p > 0.62
            ? 16
            : 15;
  if (want !== goal.T) travel(want);
  drive(dt);
  for (const e of secs) {
    const b = e.getBoundingClientRect(),
      i = secs.indexOf(e);
    e.op = e.firstElementChild.style.opacity = Math.min(
      i ? cl(1 - (b.top - H * 0.08) / (H * 0.34)) : 1,
      cl(1 - (H * 0.92 - b.bottom) / (H * 0.34)),
    );
  }
  mask();
  const role = sc === 5 ? Math.min(3, Math.floor(p * 4.4)) : -1;
  [...$("roles").children].forEach((e, i) =>
    e.classList.toggle("on", i === role),
  );
  const l = S.leg,
    n = Math.floor(S.T),
    f = l ? S.f : S.T - n,
    A = stops[l ? l.A : n],
    Bc = stops[l ? Math.max(l.B, 0) : Math.min(16, n + 1)],
    flying = !!l,
    mid = flying ? Math.sin(Math.PI * cl((f - 0.12) / 0.88)) : 0,
    rest = !l && S.T === goal.T,
    since = time - settled,
    fig = rest ? FIGS[S.T - 7] : null,
    crew_ = M.work[fig];
  if (crew_ && !still) mv.phase += dt;
  const dip =
    l && l.inv ? Math.min(1, 0.46 + 0.54 * (Math.abs(f - SW) / 0.05) ** 2) : 1;
  let alarm = 0;
  const falling = flying && f < FALL && f > was;
  was = f;
  const cc = [0, 0, 0];
  let ncc = 0;
  for (let i = 0; i < 64; i++) {
    const [p0, q] = l
        ? legAt(l.L, l.inv && f >= SW ? l.inv[i] : i, f)
        : poseAt(M, S.T, i),
      o = i * 4,
      x = fx[i],
      pp =
        pop.v && grid[i] === LK && S.T < 0.01
          ? p0.map((v, a) => v + M.key[a] * pop.v)
          : p0;
    data.set(q, 256 + o);
    const wk =
      (crew_ || mv.phase > 0) &&
      (M.work[FIGS[Math.floor(S.T + 1e-6) - 7]] || 0)[i];
    let wu = -1;
    if (wk) {
      const w = working(FIGS[Math.floor(S.T + 1e-6) - 7], wk, mv.phase);
      pp[0] = w.p[0];
      pp[1] = w.p[1];
      pp[2] = w.p[2];
      data[o + 3] = w.s * mv.amt * x.sq;
      wu = w.u;
    } else data[o + 3] = x.sq * dip;
    if (fig && !wk) pp[1] += safe.v * (crew_ ? 0 : 1);
    if (fig === "lock" && M.tags.lock[i] === "shackle") pp[1] += lift.v;
    data[o] = pp[0];
    data[o + 1] = pp[1];
    data[o + 2] = pp[2];
    if (falling && pp[1] < 1.25) {
      const vy = (pp[1] - py_[i]) / Math.max(dt, 0.004);
      if (vel[i] < -4.5 && vy > -1.5) hits.push([pp[0], pp[2], -vel[i]]);
      vel[i] = vy;
    } else vel[i] = (pp[1] - py_[i]) / Math.max(dt, 0.004);
    py_[i] = pp[1];
    const k = l
      ? l.inv
        ? +(f >= SW)
        : cl((f - FALL - 0.06) / 0.32)
      : cl((f - 0.3) / 0.4);
    let g = x.gl + A[i][3] + (Bc[i][3] - A[i][3]) * k;
    // Small payoffs once a build has settled.
    let R0, G0, B0;
    const tint = (h, q) => {
      R0 = h[0];
      G0 = h[1];
      B0 = h[2];
      g = q;
    };
    if (fig) {
      const tg = M.tags[fig][i];
      if (!still) {
        if (tg === "eye" && time % 3.4 < 0.13) g = -0.4;
        if (tg === "screen")
          g =
            0.25 +
            0.75 *
              (Math.sin(time * 5 + pp[0] * 2.1) * 2.2 + 5.5 > pp[1] ? 1 : 0);
        if (tg === "lens") g = 0.6;
        if (tg === "button")
          g = Math.sin(time * 6 + pp[0] * 2) > 0.4 ? 0.8 : 0.1;
        if (tg === "lamp")
          g =
            since % 5 < 0.12 || (since % 5 > 0.24 && since % 5 < 0.36)
              ? 0.2
              : 1;
      }
      if (tg === "key") {
        const h = lin("#2b2b3a").map((v, a) => v + (MINT[a] - v) * shut.v);
        tint(h, 0.9 * shut.v);
      }
      if (wu >= 0 && fig === "gate") {
        const bad = wk.k % 3 === 1,
          inn = wu > 0.415 && wu < 0.585;
        if (inn && bad) alarm = 1;
        if (inn) tint(bad ? RED : MINT, 0.8);
        else if (wu >= 0.585) tint(MINT, 0.12);
      }
      if (tg === "monitor" && alarmed) tint(RED, 0.9);
    }
    if (sc === 5 && rest) {
      const tg = M.tags.spiral[i];
      if (tg === "s" + role) g += 0.38;
    }
    if (i === hot || i === fromList) g += 0.55;
    for (let a = 0; a < 3; a++)
      data[512 + o + a] = A[i][a] + (Bc[i][a] - A[i][a]) * k;
    if (R0 !== undefined) {
      data[512 + o] = R0;
      data[513 + o] = G0;
      data[514 + o] = B0;
    }
    data[512 + o + 3] = g;
    if (sc === 1 && grid[i] === order[sub]) {
      cc[0] += pp[0];
      cc[1] += pp[1];
      cc[2] += pp[2];
      ncc++;
    }
  }
  tex.needsUpdate = true;
  if (hits.length) {
    hits.sort((a, b) => b[2] - a[2]);
    if (time - lastHit > 0.07) {
      lastHit = time;
      const h = hits[0],
        e_ = cl(h[2] / 14, 0.3, 1);
      ring(h[0], h[1], e_, 5 + 7 * e_);
      puff(h[0], h[1], 4, e_);
      jolt(0.1 * e_);
      knock(e_, 0.7 + Math.random() * 0.5);
    }
    hits.length = 0;
  }
  alarmed = alarm;
  beam.visible = fig === "gate" && !still;
  if (beam.visible) {
    beam.material.color.set(alarm ? "#f4532e" : "#6df0b2");
    beam.material.opacity = 0.26 + 0.1 * Math.sin(time * 9);
  }
  crewLive(dt);
  const all = sc === 1 && sub === 6,
    c = all ? { ...SC[1], b: [23, 13, 1.5] } : SC[bt],
    ar = all
      ? small
        ? [0.5, 0.73, 1.1, 0.5]
        : [0.62, 0.69, 0.72, 0.6]
      : small
        ? c.m
        : c.d,
    fv = 2 * Math.tan((11 * Math.PI) / 180),
    dist =
      Math.max(c.b[1] / (fv * ar[3]), c.b[0] / (fv * cam.aspect * ar[2])) *
      (1 + mid * 0.28),
    e = still ? 1 : 1 - Math.exp(-dt * 3.6),
    to = (k, v) => {
      V[k] += (v - V[k]) * (last && V.on ? e : 1);
    };
  let ty0 = c.y + (sc ? (p - 0.5) * 0.7 : 0);
  if (sc === 1) {
    ty0 = sub < 6 && ncc ? Math.atan2(cc[0], cc[2]) + (c.o ?? 0.8) : 0.6;
    ty0 = V.y + Math.atan2(Math.sin(ty0 - V.y), Math.cos(ty0 - V.y));
  } else ty0 += Math.round((V.y - ty0) / 6.2832) * 6.2832;
  to("y", ty0);
  to("p", c.p);
  to("d", dist);
  to("cx", ar[0]);
  to("cy", ar[1]);
  to("tx", ncc ? cc[0] / ncc : 0);
  to("ty", ncc ? cc[1] / ncc : c.b[2]);
  to("tz", ncc ? cc[2] / ncc : 0);
  V.on = true;
  if (!down) {
    dy *= Math.exp(-dt * 1.6);
    dp *= Math.exp(-dt * 1.6);
  }
  const yy = V.y - dy + intro.y + (still ? 0 : Math.sin(time * 0.3) * 0.07),
    pt = cl(V.p + dp, 0.04, 1.35),
    D = V.d * intro.d;
  cam.position.set(
    V.tx + Math.sin(yy) * Math.cos(pt) * D,
    V.ty + Math.sin(pt) * D,
    V.tz + Math.cos(yy) * Math.cos(pt) * D,
  );
  cam.lookAt(V.tx, V.ty, V.tz);
  cam.setViewOffset(
    W,
    H,
    (0.5 - V.cx) * W + Math.sin(time * 71) * shake.v * 26,
    (0.5 - V.cy) * H + Math.cos(time * 83) * shake.v * 34,
    W,
    H,
  );
  cam.updateMatrixWorld();
  stageLive(dt, yy);
  // Labels only exist in the toolkit, where a block means a tool. Elsewhere hovering changes nothing but the cursor.
  const pal = mx >= 0 && !down && crewAt(mx, my),
    over = mx >= 0 && !down ? pick(mx, my) : -1;
  hot = sc === 1 && rest ? over : -1;
  $("c").style.cursor =
    pal || (over >= 0 && (sc === 0 || sc > 1)) ? "pointer" : "";
  $("tag").style.opacity = hot < 0 ? 0 : 1;
  if (hot >= 0) {
    const h = `<b>${name[hot]}</b>${M.names[grid[hot]].name}`;
    if ($("tag").dataset.h !== h) {
      $("tag").dataset.h = h;
      $("tag").innerHTML = h;
    }
    $("tag").style.transform =
      `translate(${Math.min(mx + 18, W - 260)}px,${Math.max(8, my - 70)}px)`;
  }
  if (sc === 1)
    for (const l of $("tools").children)
      l.classList.toggle(
        "on",
        +l.dataset.b === hot || +l.dataset.b === fromList,
      );
  r.render(scene, cam);
  window.ready = true;
  requestAnimationFrame(frame);
}
$("c").onpointerdown = (e) => {
  down = [e.clientX, e.clientY];
  moved = 0;
  $("c").setPointerCapture(e.pointerId);
};
addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") {
    mx = e.target === $("c") ? e.clientX : -1;
    my = e.clientY;
  }
  px = e.clientX;
  py = e.clientY;
  aimAt = time;
  if (!down) return;
  const x = e.clientX - down[0],
    y = e.clientY - down[1];
  moved += Math.abs(x) + Math.abs(y);
  dy += x * 0.007;
  dp = cl(dp + y * 0.005, -0.7, 0.9);
  down = [e.clientX, e.clientY];
});
addEventListener("pointerup", (e) => {
  if (!down) return;
  down = null;
  if (moved > 8) return;
  const pal = crewAt(e.clientX, e.clientY);
  if (pal) {
    hello(pal);
    return;
  }
  const i = pick(e.clientX, e.clientY);
  if (i < 0) return;
  const g = grid[i];
  if (goal.sc === 0 && S.T < 0.01 && g === LK) {
    animate(pop, {
      v: pop.v > 0.5 ? 0 : 2.4,
      duration: still ? 1 : 760,
      ease: "outExpo",
    });
    knock(1, 1.3);
  } else if (goal.sc === 7 && S.T === 15 && M.legs.at(-1).loose[i])
    placed = true;
  else if (S.T >= 7 && S.T <= 14 && S.T === goal.T) kick();
  else {
    wave(i, 0.45, 24);
    knock(0.7, 0.8);
  }
});
addEventListener("pointercancel", () => (down = null));
window.test = {
  SC,
  pulls: () => pulls,
  LT,
  SET,
  TURN,
  relight: (b, o) => {
    Object.assign(SC[b], o);
    light(SC[b], 1);
  },
  flash: () => SET.uFlash.value,
  S,
  goal,
  data,
  kick,
  busy: () => kicked || sliding || !!S.leg,
  rects: () => rects,
  crewSpots: () =>
    crew
      .filter((m) => m.up)
      .map((m) => {
        v3.copy(m.g.position)
          .setY(m.g.position.y + 0.4)
          .project(cam);
        return [((v3.x + 1) / 2) * W, ((1 - v3.y) / 2) * H];
      }),
  spot: (own) => {
    let b = 0,
      z = -1e9;
    for (let i = 0; i < 64; i++) {
      if (own && grid[i] !== order[goal.sub]) continue;
      v3.set(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]).applyMatrix4(
        cam.matrixWorldInverse,
      );
      if (v3.z > z) {
        z = v3.z;
        b = i;
      }
    }
    v3.set(data[b * 4], data[b * 4 + 1], data[b * 4 + 2]).project(cam);
    return [((v3.x + 1) / 2) * W, ((1 - v3.y) / 2) * H];
  },
  crew,
  still,
  go: (i, p) => scrollTo(0, secs[i].offsetTop + (secs[i].offsetHeight - H) * p),
  parts,
  info: () => ({ ...r.info.render }),
  pop,
  loose: () => {
    const i = grid.findIndex((g, j) => g === LK && M.home[j][1] > 2);
    v3.set(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]).project(cam);
    return [((v3.x + 1) / 2) * W, ((1 - v3.y) / 2) * H];
  },
};
requestAnimationFrame(frame);
document.fonts.ready.then(() => {
  if (!still) {
    animate(intro, { d: 1, y: 0, duration: 2100, ease: "outExpo" });
    setTimeout(() => {
      if (S.T === 0 && goal.T === 0) {
        wave([0.5, 1, 0.5], 0.5, 40);
        crewUp();
      }
    }, 1100);
  } else crewUp();
});
