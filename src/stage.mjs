// The renderer, the light, the shared shaders and the round floor.
import * as T from "three";
import { parts, FQ, name, SIGNS } from "./blocks.mjs";
import { idOf } from "./iconid.mjs";
import { HIGH, WIDE, unpack } from "./light.mjs";
import light from "./data/light.bin";
import { pause } from "./pause.mjs";
// ---- Drawing
// The page has had a worker wake the graphics chip.
const chip = await window.chip;
export const r = new T.WebGLRenderer({
  canvas: document.getElementById("c"),
  antialias: true,
  alpha: true,
  // No graphics chip means no scene: the plain page is the better page there.
  failIfMajorPerformanceCaveat: true,
});
// Whoever asks the graphics driver anything waits until it has done all its work. So Three.js asks nothing in the first picture: this it knows from now on, and prepare() looks for errors before there is anything to wait for.
r.capabilities.getMaxAnisotropy();
chip?.terminate();
r.debug.checkShaderErrors = false;
await pause();
const wait = (ms) => new Promise((done) => setTimeout(done, ms)),
  // Until the graphics chip has done all it was told so far. The page goes on meanwhile.
  drawn = async () => {
    const g = r.getContext(),
      t = performance.now(),
      end = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0);
    g.flush();
    while (
      !g.isContextLost() &&
      g.getSyncParameter(end, g.SYNC_STATUS) !== g.SIGNALED &&
      performance.now() - t < 5000
    )
      await wait();
    const done = g.getSyncParameter(end, g.SYNC_STATUS) === g.SIGNALED;
    g.deleteSync(end);
    return done;
  };
// Some browsers draw on the processor without saying so, and would freeze for half a minute. A small sum tells them apart.
const slow = async () => {
  const g = r.getContext(),
    make = (kind, code) => {
      const s = g.createShader(kind);
      g.shaderSource(s, `#version 300 es\nprecision highp float;${code}`);
      g.compileShader(s);
      return s;
    },
    p = g.createProgram();
  g.attachShader(
    p,
    make(
      g.VERTEX_SHADER,
      "void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}",
    ),
  );
  g.attachShader(
    p,
    make(
      g.FRAGMENT_SHADER,
      "out vec4 c;void main(){float a=gl_FragCoord.x*.001;for(int i=0;i<200;i++)a=sin(a*1.3+float(i));c=vec4(a);}",
    ),
  );
  g.linkProgram(p);
  const beside = g.getExtension(
    "KHR_parallel_shader_compile",
  )?.COMPLETION_STATUS_KHR;
  while (beside && g.getProgramParameter(p, beside) === false) await wait(4);
  g.useProgram(p);
  const cost = async (size) => {
    const t = performance.now();
    g.viewport(0, 0, size, size);
    g.drawArrays(g.TRIANGLES, 0, 3);
    await drawn();
    return performance.now() - t;
  };
  await cost(8);
  let big = 1e9;
  for (let i = 0; i < 3 && big > 120; i++) big = Math.min(big, await cost(256));
  // A busy graphics chip makes everything wait equally; a processor takes far longer for more pixels.
  const is =
    big > 120 &&
    Math.min(await cost(16), await cost(16), await cost(16)) < big / 8;
  g.deleteProgram(p);
  r.resetState();
  return is;
};
// A computer that is busy for a moment looks the same, so nobody loses the scene over one bad result. Meanwhile the plain page is there to read.
// In a tab that is not looked at, everything is slow. The scene starts when somebody comes.
while (document.hidden)
  await new Promise((done) =>
    document.addEventListener("visibilitychange", done, { once: true }),
  );
for (let n = 0; await slow(); n++) {
  if (n > 1) throw new Error("This browser draws without a graphics chip.");
  document.documentElement.classList.remove("boot");
  await wait(1500);
}
await pause();
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFShadowMap;
export const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(22, 1, 1, 400);
scene.environment = Object.assign(
  new T.DataTexture(
    unpack(light),
    WIDE,
    HIGH,
    T.RGBAFormat,
    T.HalfFloatType,
    T.CubeUVReflectionMapping,
  ),
  {
    magFilter: T.LinearFilter,
    minFilter: T.LinearFilter,
    needsUpdate: true,
  },
);
scene.environmentIntensity = 0.62;
export const sun = new T.DirectionalLight("#fff4e4", 2.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 4;
sun.shadow.normalBias = 0.03;
sun.shadow.bias = -0.0006;
Object.assign(sun.shadow.camera, {
  left: -19,
  right: 19,
  top: 20,
  bottom: -18,
  near: 1,
  far: 80,
});
scene.add(sun, sun.target);
export const data = new Float32Array(64 * 4 * 4),
  tex = new T.DataTexture(data, 64, 4, T.RGBAFormat, T.FloatType),
  U = {
    uD: { value: tex },
    uT: { value: 0 },
    uM: { value: Array.from({ length: 12 }, () => new T.Vector4()) },
    uMa: { value: Array(12).fill(0) },
    uMs: { value: 30 },
    uS: { value: 8 },
    uFl: { value: new T.Vector3() },
    // The colour the floor had, and where the new one spreads from, and how far it has come.
    uFo: { value: new T.Vector3() },
    uSp: { value: new T.Vector3(0, 0, 1e3) },
    uBg: { value: new T.Vector3() },
    uR: { value: [0, 1, 2].map(() => new T.Vector4(0, 0, 0, 0)) },
  };
// Blocks on their way past a sign dissolve before they reach it, so words always stay on their own plain board.
const gob = `uniform vec4 uM[12];uniform float uMa[12];uniform float uMs;float mist(){float m=0.;for(int i=0;i<12;i++){vec2 d=abs(gl_FragCoord.xy-uM[i].xy)-uM[i].zw;m=max(m,uMa[i]*(1.-smoothstep(0.,uMs,length(max(d,0.)))));}return m;}
float grain(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
`,
  head = `attribute vec3 aPos,aScl;attribute vec4 aFQ,aCol,aAn;attribute vec4 aMis;uniform highp sampler2D uD;uniform float uT;varying vec3 vC;varying vec3 vX;varying vec3 vWP;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}vec3 ty(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
vec3 blk(vec3 p,bool n){int i=int(aMis.x+.5);p=n?p/aScl:p*aScl;if(aAn.x>2.5&&aAn.x<3.5&&!n)p.x=(p.x+.5*aScl.x)*(.3+.7*abs(sin(uT*aAn.y+aAn.w)))-.5*aScl.x;p=ty(p,aMis.y);if(!n){p+=aPos;if(aAn.x>1.5&&aAn.x<2.5)p.y-=aAn.z*pow(max(0.,sin(uT*aAn.y+aAn.w)),12.);}if(aAn.x>.5&&aAn.x<1.5)p=ty(p,uT*aAn.y);vec4 d=texelFetch(uD,ivec2(i,0),0);if(!n){vX.z=p.y;if(aFQ.w<1.5)p.y=p.y*.86+.35;}if(aFQ.w<1.5)p=qr(aFQ,p);p=qr(texelFetch(uD,ivec2(i,1),0),p);return n?normalize(p):p*d.w+d.xyz;}
`,
  xf = `vec3 transformed=blk(position,false);vWP=transformed;`;
const FADE = "if(mist()>grain()*.96+.02)discard;";
// Very bright places keep their colour instead of burning out to white, on the blocks and on every shaped piece alike.
const BRIGHT =
  "vec3 o_=outgoingLight;vec3 a_=mix(o_,.8+.2*(1.-exp((.8-o_)*5.)),step(.8,o_));float pk=max(o_.r,max(o_.g,o_.b));vec3 h_=o_*(max(a_.r,max(a_.g,a_.b))/max(pk,.001));outgoingLight=mix(a_,h_,.4);\n#include <opaque_fragment>";
export const soft = (m) => {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", gob + "void main() {" + FADE)
      .replace("#include <opaque_fragment>", BRIGHT);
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
        FADE +
          "if(vWP.y<0.002)discard;diffuseColor.rgb=vC*mix(.62,1.,smoothstep(0.,.075,vX.z))*mix(.8,1.,smoothstep(0.,.45,vWP.y));",
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor=vX.x;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "totalEmissiveRadiance+=vC*vX.y;",
      )
      .replace("#include <opaque_fragment>", BRIGHT);
  };
  return m;
};
const mat = inject(new T.MeshStandardMaterial({ metalness: 0 })),
  // The shadow of a block is that of a full cube: its core, as large as the whole block. Between core and frame light would fall through.
  dep = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
dep.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader
    .replace("#include <common>", "#include <common>\n" + head)
    .replace(
      "#include <begin_vertex>",
      xf.replace("blk(position,false)", "blk(position*1.394,false)"),
    );
};
// Where a turned shape touches its axis, one of the two triangles of each piece has no area. The graphics chip need not see those.
const solid = (g) => {
  const from = g.attributes.position.array,
    [a, b, c] = [0, 1, 2].map(() => new T.Vector3()),
    keep = [];
  for (let i = 0; i < from.length; i += 9) {
    [a, b, c].forEach((v, n) => v.fromArray(from, i + n * 3));
    if (b.sub(a).cross(c.sub(a)).length() > 1e-9)
      keep.push(...from.subarray(i, i + 9));
  }
  return new T.BufferGeometry().setAttribute(
    "position",
    new T.Float32BufferAttribute(keep, 3),
  );
};
// The frame of a block, open on all six sides. Its edges and corners are round, like those of a toy, and catch the light.
function frame() {
  const HALF = 0.488,
    OPEN = 0.4,
    ROUND = 0.05,
    RIM = 0.022,
    STEPS = 3,
    FLAT = HALF - ROUND,
    at = [],
    normal = [],
    // Four corners, each with a normal of its own, seen from outside.
    face = (p, n) => {
      const [a, b, c] = p.map((v) => new T.Vector3(...v)),
        out =
          b
            .sub(a)
            .cross(c.sub(a))
            .dot(new T.Vector3(...n[0])) > 0;
      for (const i of out ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
        at.push(...p[i]);
        normal.push(...n[i]);
      }
    };
  for (let a = 0; a < 3; a++) {
    // The same for all three directions: "to" puts what lies along one of them, and across it, into place.
    const to = (x, y, z) => {
      const v = [];
      v[a] = x;
      v[(a + 1) % 3] = y;
      v[(a + 2) % 3] = z;
      return v;
    };
    for (const s of [-1, 1]) {
      for (const [c, d] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]) {
        // One side of the opening: "far" from its middle, "deep" along the way in.
        const line = (far, deep) =>
            [-1, 1].map((e) =>
              to(s * deep, c * far + d * e * far, d * far + c * e * far),
            ),
          strip = (p, q, n) => {
            const [k, l] = line(...p),
              [m, o] = line(...q);
            face([k, l, o, m], Array(4).fill(n));
          };
        strip([FLAT, HALF], [OPEN + RIM, HALF], to(s, 0, 0));
        strip(
          [OPEN + RIM, HALF],
          [OPEN, HALF - RIM],
          to(s * Math.SQRT1_2, -c * Math.SQRT1_2, -d * Math.SQRT1_2),
        );
        strip([OPEN, HALF - RIM], [OPEN, OPEN], to(0, -c, -d));
      }
      for (const u of [-1, 1]) {
        const turn = (k) => (k / STEPS) * (Math.PI / 2),
          // The edge along this direction, and the corner at its end.
          edge = (k) => [0, u * Math.cos(turn(k)), s * Math.sin(turn(k))],
          tip = (k, l, e) => [
            e * Math.sin(turn(l)),
            u * Math.cos(turn(l)) * Math.cos(turn(k)),
            s * Math.cos(turn(l)) * Math.sin(turn(k)),
          ],
          on = (n, e) =>
            to(
              e * FLAT + n[0] * ROUND,
              u * FLAT + n[1] * ROUND,
              s * FLAT + n[2] * ROUND,
            );
        for (let k = 0; k < STEPS; k++) {
          const n = [edge(k), edge(k + 1)];
          face(
            [on(n[0], -1), on(n[0], 1), on(n[1], 1), on(n[1], -1)],
            [n[0], n[0], n[1], n[1]].map((v) => to(...v)),
          );
          // All eight corners once.
          if (!a)
            for (const e of [-1, 1])
              for (let l = 0; l < STEPS; l++) {
                const all = [
                  tip(k, l, e),
                  tip(k + 1, l, e),
                  tip(k + 1, l + 1, e),
                  tip(k, l + 1, e),
                ];
                face(
                  all.map((v) => on(v, e)),
                  all.map((v) => to(...v)),
                );
              }
        }
      }
    }
  }
  return new T.BufferGeometry()
    .setAttribute("position", new T.Float32BufferAttribute(at, 3))
    .setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
}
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
    frame: frame(),
    box: new T.BoxGeometry(1, 1, 1),
    core: new T.BoxGeometry(1, 1, 1),
    cyl: solid(lathe.toNonIndexed()),
    ring: ringG.toNonIndexed(),
  };
shapes.cyl.computeVertexNormals();
shapes.ring.computeVertexNormals();
for (const k in parts) {
  const L = parts[k],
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
  const m = new T.Mesh(g, mat);
  m.frustumCulled = false;
  m.receiveShadow = true;
  m.castShadow = k === "core";
  if (m.castShadow) m.customDepthMaterial = dep;
  scene.add(m);
}
// Every block is a tool: a plate with its logo can come forward on five of its sides. The fourth row of the data says how far.
const CELL = 256,
  // Eight rows of tools, and the signs below them.
  ROWS = 8 + Math.ceil(SIGNS.length / 8),
  logos = () => {
    const c = document.createElement("canvas"),
      x = c.getContext("2d");
    c.width = CELL * 8;
    c.height = CELL * ROWS;
    [...name, ...SIGNS].forEach((n, i) => {
      const s = document.getElementById(idOf(n));
      if (!s) return;
      const { x: l, y: t, width: w, height: h } = s.viewBox.baseVal,
        k = (CELL * 0.72) / Math.max(w, h);
      x.save();
      x.translate(((i % 8) + 0.5) * CELL, (Math.floor(i / 8) + 0.5) * CELL);
      x.scale(k, k);
      x.translate(-l - w / 2, -t - h / 2);
      x.fill(new Path2D(s.querySelector("path").getAttribute("d")));
      x.restore();
    });
    const m = new T.CanvasTexture(c);
    m.anisotropy = 8;
    m.generateMipmaps = true;
    m.minFilter = T.LinearMipmapLinearFilter;
    // The graphics chip has it now. After a lost context it is drawn again.
    m.onUpdate = () => {
      c.width = c.height = 1;
      m.onUpdate = null;
    };
    return m;
  };
{
  const g = new T.InstancedBufferGeometry(),
    box = new T.BoxGeometry(1, 1, 1),
    all = name.flatMap((_, b) => [0, 1, 2, 4, 5].map((f) => ({ b, f }))),
    A = (n, s, f) =>
      g.setAttribute(
        n,
        new T.InstancedBufferAttribute(new Float32Array(all.flatMap(f)), s),
      );
  g.index = box.index;
  g.setAttribute("position", box.attributes.position);
  g.setAttribute("normal", box.attributes.normal);
  A("aPos", 3, () => [0, 0.0835, 0]);
  // A little wider than its opening: two sides in the same place would flicker.
  A("aScl", 3, () => [0.828, 0.13, 0.828]);
  A("aFQ", 4, ({ f }) => FQ[f]);
  // The colour of the block, a little lighter than its frame.
  A("aCol", 4, () => [1.12, 0, 0, 0]);
  A("aAn", 4, () => [0, 0, 0, 0]);
  A("aMis", 4, ({ b }) => [b, 0, 0.6, 0]);
  // Which way is right and which is up on this side, seen from outside.
  A("aWay", 4, ({ f }) => {
    const q = new T.Quaternion(...FQ[f]),
      out = new T.Vector3(0, 1, 0).applyQuaternion(q),
      up =
        Math.abs(out.y) > 0.5
          ? new T.Vector3(0, 0, -1)
          : new T.Vector3(0, 1, 0),
      right = up.clone().cross(out),
      back = q.invert();
    right.applyQuaternion(back);
    up.applyQuaternion(back);
    return [right.x, right.z, up.x, up.z];
  });
  g.instanceCount = all.length;
  const m = inject(new T.MeshStandardMaterial({ metalness: 0 })),
    blocks_ = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    blocks_(s);
    s.uniforms.uLogo = { value: logos() };
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 aWay;varying vec3 vL;",
      )
      .replace(
        "vec3 transformed=blk(position,false);",
        "float on=texelFetch(uD,ivec2(int(aMis.x+.5),3),0).x;vec3 flat_=position;flat_.y=(flat_.y+.5)*on-.5;flat_.xz*=on;vec3 transformed=on<.01?vec3(0.,-9.,0.):blk(flat_,false);vL=vec3(dot(aWay.xy,position.xz),dot(aWay.zw,position.xz),texelFetch(uD,ivec2(int(aMis.x+.5),3),0).y);",
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vL;uniform sampler2D uLogo;",
      )
      .replace(
        "diffuseColor.rgb=vC*",
        // The sign is dark, and light on a dark block.
        `vec2 cell=vec2(mod(vL.z+.01,8.),floor((vL.z+.01)/8.));cell=floor(cell);vec2 at=(cell+vec2(vL.x+.5,.5-vL.y))/vec2(8.,${ROWS.toFixed(1)});float ink=vL.z<-.5?0.:texture2D(uLogo,vec2(at.x,1.-at.y)).a*clamp((fract(vL.z)-.05)/.9,0.,1.);diffuseColor.rgb=mix(vC,dot(vC,vec3(.21,.72,.07))<.12?vec3(.95,.93,.88):vec3(.011,.011,.021),ink)*`,
      );
  };
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  scene.add(mesh);
}
export const shade = new T.Mesh(
  new T.PlaneGeometry(300, 300).rotateX(-Math.PI / 2),
  (() => {
    const m = new T.ShadowMaterial({ color: "#0a0a24", opacity: 0.3 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.fragmentShader = s.fragmentShader
        .replace("void main() {", gob + "void main() {")
        .replace(
          "#include <fog_fragment>",
          "#include <fog_fragment>\nif(gl_FragColor.a>0.)gl_FragColor.a*=1.-mist();",
        );
    };
    return m;
  })(),
);
shade.receiveShadow = true;
// As large as the stage, which changes: draw() sees to that. Beyond it there is nothing to draw.
export const pegs = new T.Mesh(
  new T.CircleGeometry(1, 64).rotateX(-Math.PI / 2),
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: U,
    vertexShader:
      "varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}",
    fragmentShader: `varying vec3 v;uniform vec4 uR[3];uniform float uS;uniform vec3 uFl,uFo,uSp;${gob}void over(inout vec4 c,vec3 k,float a){c=vec4(mix(c.rgb,k,a/max(a+c.a*(1.-a),.0001)),a+c.a*(1.-a));}
void main(){vec2 id=floor(v.xz)+.5;float R=length(v.xz),wave=0.;for(int i=0;i<3;i++){float d=length(id-uR[i].xy)-uR[i].z;wave+=uR[i].w*exp(-d*d*.55);}wave=clamp(wave,0.,1.);
float px=fwidth(R),d=length(v.xz-id),w=fwidth(v.x)+fwidth(v.z),rad=.085+.2*wave;float gone=length(v.xz-uSp.xy)-uSp.z;vec3 fl=mix(uFl,uFo,smoothstep(-px,px,gone));vec4 c=vec4(fl,0.);vec3 ink=vec3(.02,.02,.1);
over(c,fl,1.-smoothstep(uS-px,uS+px,R));
over(c,ink,(1.-smoothstep(rad,rad+w,d))*(1.-smoothstep(uS-1.6,uS-.6,length(id)))*(.13+.42*wave)*(1.-mist()));gl_FragColor=c;}`,
  }),
);
pegs.position.y = 0.001;
pegs.frustumCulled = false;
pegs.renderOrder = -1;
scene.add(shade, pegs);
// Everything the graphics chip needs for the first picture, one thing after the other. All at once it would hold up the whole browser, and the opening would stand still.
export const prepare = async () => {
  const g = r.getContext(),
    all = [],
    // The shadows have programs of their own.
    cast = new T.Scene(),
    onto = new T.WebGLRenderTarget(1, 1),
    plain = new T.MeshDepthMaterial({ side: T.BackSide });
  scene.traverse((o) => {
    if (o.isMesh) all.push(o);
    if (!o.isMesh || !o.castShadow) return;
    const m = o.customDepthMaterial ?? plain;
    m.side = T.BackSide;
    cast.add(
      o.isInstancedMesh
        ? new T.InstancedMesh(o.geometry, m, 1)
        : new T.Mesh(o.geometry, m),
    );
  });
  // The driver builds its programs beside the page as long as nobody asks for one that is not finished.
  r.compile(scene, cam);
  r.setRenderTarget(onto);
  r.compile(cast, cam, scene);
  r.setRenderTarget(null);
  onto.dispose();
  while (!g.isContextLost() && !r.info.programs.every((p) => p.isReady()))
    await wait(4);
  if (g.isContextLost()) return;
  for (const p of r.info.programs) {
    if (g.getProgramParameter(p.program, g.LINK_STATUS) === false)
      throw new Error(`${p.name}: ${g.getProgramInfoLog(p.program)}`);
    // Three.js would ask for these in the middle of the first picture.
    p.getUniforms();
    p.getAttributes();
  }
  // Some of the work is only done when something is drawn. So one thing of each kind is, on a single point that nobody sees.
  const kinds = new Map(
      all.map((o) => [
        `${o.material.type} ${o.material.onBeforeCompile} ${o.material.vertexColors} ${o.castShadow} ${o.isInstancedMesh}`,
        o,
      ]),
    ),
    masks = all.map((o) => o.layers.mask);
  r.setScissorTest(true);
  r.setScissor(0, 0, 1, 1);
  for (const o of kinds.values()) {
    const whole = o.frustumCulled;
    for (const other of all) other.layers.mask = other === o ? 1 : 0;
    o.frustumCulled = false;
    r.render(scene, cam);
    o.frustumCulled = whole;
    all.forEach((other, n) => (other.layers.mask = masks[n]));
    // Where the graphics chip is that busy, waiting for it does not help.
    if (!(await drawn())) break;
  }
  r.setScissorTest(false);
};
