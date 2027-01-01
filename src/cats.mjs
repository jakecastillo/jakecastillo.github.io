// The four robots are four cats: what each of them looks like, and the parts that make a robot one.
import * as T from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// In the order of the crew. "back" is the darker fur along the back, "side" the stripes on the flanks, "ring" the tail from the root to the tip.
export const CATS = [
  // Soba: grey-brown with bold black stripes, a tan nose, white chin, chest and socks, and a thick dark tail.
  {
    coat: "#857767",
    back: "#62574b",
    limb: "#74675a",
    paw: "#ffffff",
    bib: "#ffffff",
    face: "#c49a70",
    chin: "#ffffff",
    dark: "#1d1917",
    side: "#1d1917",
    eye: "#c3cc4e",
    nose: "#a8583c",
    inner: "#d0a392",
    ears: 1.15,
    brow: [-0.15, -0.05, 0.05, 0.15],
    flank: [-0.19, -0.1, -0.01, 0.08, 0.17],
    bands: 3,
    thick: 0.115,
    ring: ["#5a5046", "#1d1917", "#5a5046", "#1d1917", "#1d1917", "#141110"],
  },
  // Yume: sandy with a greyer back, fine stripes, very large ears, and a slim pale tail with thin rings.
  {
    coat: "#c29f70",
    back: "#8d7757",
    limb: "#ad8b60",
    paw: "#dcc096",
    bib: "#efd6a8",
    face: "#e6cfa6",
    chin: "#f8eedb",
    dark: "#40332a",
    side: "#7d6548",
    eye: "#d3bb35",
    nose: "#a9675a",
    inner: "#e2a596",
    ears: 1.4,
    brow: [-0.1, 0, 0.1],
    flank: [-0.18, -0.08, 0.02, 0.12],
    bands: 2,
    thick: 0.082,
    ring: ["#b39a75", "#c9b794", "#c9b794", "#d3c4a5", "#c9b794", "#1e1917"],
    rings: "#40332a",
  },
  // Tofu: a dark face, ears, paws and tail, a brown back, a cream chest, and a collar with a bell.
  {
    coat: "#d8c0a0",
    back: "#8f7056",
    limb: "#46332b",
    paw: "#382822",
    bib: "#f6ead6",
    face: "#4a362d",
    chin: "#8b6f5c",
    dark: "#3a2a24",
    eye: "#a5dcff",
    nose: "#0f0c0b",
    inner: "#b08f84",
    ears: 1,
    mask: true,
    bell: true,
    bands: 0,
    thick: 0.1,
    ring: ["#5a443a", "#46332b", "#3a2a24", "#3a2a24", "#33251f", "#33251f"],
  },
  // Tora: long apricot fur, a lighter ruff, a white chin, a plume with a white tip, and a nick in the right ear.
  {
    coat: "#dd9f60",
    back: "#c27f3e",
    limb: "#d59655",
    paw: "#e6b27a",
    bib: "#f8e3c2",
    face: "#f0cb9d",
    chin: "#fffaf0",
    dark: "#a8642c",
    side: "#b87336",
    eye: "#d9a437",
    nose: "#df8d82",
    inner: "#f2bfb0",
    ears: 1,
    nick: true,
    fur: "#edbd86",
    brow: [-0.1, 0, 0.1],
    flank: [-0.16, -0.03],
    bands: 1,
    thick: 0.17,
    ring: ["#c98a48", "#d99a58", "#e2a868", "#edbd86", "#f6dcb8", "#ffffff"],
  },
];

// One side of an ear, round at the tip. Its outer edge is the steeper one.
const ear = (wide, high, side, nick, depth) => {
  const s = new T.Shape(),
    tip = 0.3 * side * wide,
    // A point on the way from a corner to the tip.
    on = (from, k) => [from + (tip - from) * k, high * k],
    first = on(wide, 0.84),
    last = on(-wide, 0.84);
  s.moveTo(-wide, 0);
  s.lineTo(wide, 0);
  s.lineTo(...first);
  if (nick) {
    s.lineTo(tip + 0.05 * wide, 0.66 * high);
    s.lineTo(...on(-wide, 0.78));
  } else s.quadraticCurveTo(tip, high, ...last);
  s.closePath();
  return mergeVertices(
    new T.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 4 }),
  );
};
// "add" puts a piece into a group: group, shape, colour, place, size. How far out the ears stand depends on what is between them.
export function ears(cat, add, group, out = 0.215) {
  const wide = 0.13,
    high = 0.19 * cat.ears;
  for (const side of [-1, 1]) {
    const put = (w, h, colour, up, z, depth, nick) => {
      const q = add(
        group,
        ear(w, h, side, nick, depth),
        colour,
        out * side,
        up,
        z,
        1,
        1,
        1,
      );
      q.rotation.z = -0.18 * side;
    };
    put(
      wide,
      high,
      cat.mask ? cat.dark : cat.coat,
      0,
      -0.03,
      0.07,
      cat.nick && side < 0,
    );
    put(0.64 * wide, 0.7 * high, cat.inner, 0.014, 0.04, 0.01);
    // Long fur grows out of them.
    if (cat.fur) put(0.5 * wide, 0.34 * high, cat.chin, 0.01, 0.046, 0.012);
  }
}
// Two parts, so that the tip comes after the root: [root, tip], both standing where they bend.
export function tail(cat, add, root, tip) {
  const lean = [-1.2, -0.75, -0.35, 0, 0.15, -0.1],
    plume = [0.6, 0.85, 1, 1.05, 0.95, 0.68];
  let at = [0, 0, 0];
  cat.ring.forEach((colour, i) => {
    if (i === 3) {
      tip.position.set(...at);
      at = [0, 0, 0];
    }
    const group = i < 3 ? root : tip,
      wide = cat.thick * (cat.fur ? plume[i] : 1 - 0.03 * i),
      a = lean[i],
      [dy, dz] = [0.11 * Math.cos(a), 0.11 * Math.sin(a)],
      put = (shape, c, k, w, long) => {
        const q = add(
          group,
          shape,
          c,
          0,
          at[1] + dy * k,
          at[2] + dz * k,
          w,
          long,
          w,
        );
        q.rotation.x = a;
      };
    put("knob", colour, 0.5, wide, 0.135);
    if (cat.rings && i && i < 5) put("knob", cat.rings, 0.5, 1.1 * wide, 0.045);
    at = [0, at[1] + dy, at[2] + dz];
  });
}
// What is painted on the body, and the face around the screen.
export function coat(cat, add, body) {
  const put = (colour, ...at) => add(body, "cube", colour, ...at),
    soft = (colour, ...at) => add(body, "knob", colour, ...at);
  // The back, and down the flanks from there.
  add(body, "trunk", cat.back, 0, 0.349, -0.049, 1.012, 0.62, 0.84);
  for (const x of cat.brow ?? []) {
    put(cat.dark, x, 0.456, 0.262, 0.03, 0.066, 0.025);
    put(cat.dark, x, 0.502, 0.12, 0.03, 0.016, 0.26);
  }
  for (const side of [-1, 1])
    (cat.flank ?? []).forEach((z, n) =>
      put(
        cat.side,
        0.332 * side,
        n % 2 ? 0.3 : 0.26,
        z,
        0.016,
        0.3,
        cat.bands > 2 ? 0.036 : 0.024,
      ),
    );
  // It goes up over the forehead and ends between the ears.
  if (cat.mask) add(body, "trunk", cat.dark, 0, 0.342, 0.139, 0.9, 0.66, 0.51);
  // Chest, chin, muzzle and nose.
  soft(cat.bib, 0, 0.07, 0.272, cat.bell ? 0.5 : 0.3, 0.14, 0.03);
  soft(cat.chin, 0, 0.155, 0.286, 0.13, 0.06, 0.045);
  soft(cat.face, 0, 0.196, 0.288, 0.2, 0.07, 0.045);
  put(cat.nose, 0, 0.222, 0.308, 0.06, 0.036, 0.03);
  if (cat.fur) {
    // The ruff goes round the face, and the fur hangs down at the sides.
    for (const side of [-1, 1]) {
      soft(cat.fur, 0.33 * side, 0.17, 0.17, 0.08, 0.24, 0.2);
      soft(cat.fur, 0.25 * side, 0.1, 0.275, 0.17, 0.18, 0.055);
      soft(cat.fur, 0.33 * side, 0.06, -0.02, 0.07, 0.15, 0.17);
      soft(cat.coat, 0.325 * side, 0.05, -0.18, 0.07, 0.14, 0.17);
    }
    soft(cat.bib, 0, 0.055, 0.285, 0.34, 0.16, 0.065);
  }
  if (cat.bell) {
    put("#20242e", 0, 0.125, 0, 0.68, 0.028, 0.57);
    soft("#dfe4ec", 0, 0.088, 0.302, 0.058, 0.062, 0.06);
  }
}
// Stripes round a limb: round the arms, or the shorter legs.
export function bands(cat, add, limb, leg) {
  const at = leg ? [-0.05, -0.095] : [-0.06, -0.13, -0.2];
  for (const y of at.slice(0, cat.bands))
    add(
      limb,
      "cube",
      cat.side,
      0,
      y,
      0,
      ...(leg ? [0.138, 0.022, 0.178] : [0.1, 0.028, 0.13]),
    );
}
