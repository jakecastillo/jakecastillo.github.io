// A small white coupe of bricks: flat outlines seen from the top T (x,z), the side S (x,y), the front F or back B (z,y).
// Nose at +x. Bricks are given for z > 0 and mirrored; "mid" ones span the middle.
const { abs, max, min, cos, sin, hypot, ceil, PI } = Math;
const arc = ([cx, a, b], n = ceil(abs(a - b) / 15)) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = ((a + ((b - a) * i) / n) * PI) / 180;
    return [cx + 0.95 * cos(t), 0.85 + 0.95 * sin(t)];
  });
// Outlines are "x,y x,y ..."; "@x,from,to" is a wheel arch round an axle, in degrees.
const P = (s) =>
  s.split
    ? s
        .split(" ")
        .flatMap((q) =>
          q[0] === "@" ? arc(P(q.slice(1))[0]) : [q.split(",").map(Number)],
        )
    : s;
const pw =
  (s, p = P(s)) =>
  (x) => {
    // lines through points
    const i = p.findIndex((q, i) => (i && x <= q[0]) || i > p.length - 2),
      [[a, c], [b, d]] = [p[i - 1], p[i]];
    return c + (d - c) * min(1, max(0, (x - a) / (b - a)));
  };

// The outline, from photos.
const W = pw(
  "-4.95,2.1 -4.24,2.33 -2.5,2.34 -1.9,2.2 1.7,2.2 2.46,2.32 4.2,2.32 4.98,2.12",
); // half width
const lean = pw("1.92,0 2.2,-.08 2.5,-.32 2.8,-.6"),
  side = (x, y) => W(x) + lean(y);
const H = pw("2.17,2.47 3.33,2.36 4.25,2.19 5.55,1.58"); // bonnet
const R = pw(
  "-5.5,2.62 -4.33,2.8 -3.2,3.17 -2.33,3.41 -.87,3.54 .3,3.38 2.1,2.47",
); // boot, roof, screen
const roof = (x, z) => R(x) - 0.185 * max(0, abs(z) - 0.7);
const cab = (x, y) => 1.9 - 0.6 * (y - 2.5) - 0.07 * max(0, -1.9 - x),
  rim = (x) => cab(x, R(x) - 0.12); // cabin side
const deck = (x, z) => R(x) - 0.36 * max(0, abs(z) - 1.05);
const nose = pw("0,5.7 1.45,5.56 1.8,5.3 2.12,4.98"),
  noseY = pw("1.25,0 1.55,-.15"),
  front = (z, y) => nose(abs(z)) + noseY(y);
const tail = pw("0,5.55 1.05,5.49 1.65,5.28 2.1,4.85"),
  tailY = pw(".42,-.12 1.1,.15 1.6,.15 2.4,0 2.65,-.08"),
  back = (z, y) => -tail(abs(z)) - tailY(y);
const lamp = (x, z) => 7.785 - 1.004 * x - 0.6445 * z,
  fold = (x) => (lamp(x, 0) - H(x)) / 0.6445; // headlight slope, its edge
const dome = (x) => H(x) + 0.05 * min(1, (5.15 - x) / 0.9),
  crest = (x) => H(x) + 0.06 * min(1, max(0, 4.25 - x) / 0.9);

export const build = (T) => {
  const M = {
    white: "#d1d2d3",
    black: "#212128",
    glass: "#23262e",
    tyre: "#151519",
    bronze: "#806a47",
    light: "#ffffff",
    red: "#c0211d",
    steel: "#9a9ea5",
  };
  for (const m in M)
    M[m] = new T.MeshStandardMaterial({
      color: M[m],
      roughness: 0.75,
      metalness: 0,
      emissive: m === "light" ? "#807b70" : 0,
    });
  const PAIR =
      /wing|haunch|light|mirror|pillar|exhaust|wheel|door|sill|vent|intake|window/,
    car = new T.Group(),
    bins = {},
    groups = {};
  let name; // of the piece
  // Collects triangles by piece and colour, mirrored; the far one of a PAIR is its own piece.
  const put = (m, tris, { one, at = [0, 0, 0], key = name } = {}) => {
    const add = (k, t, pos) =>
      (bins[k + m] ??= { k, name, m, pos, v: [] }).v.push(...t.flat(2));
    add(key, tris, at);
    if (!one)
      add(
        PAIR.test(name) ? key + "'" : key,
        tris.map(([a, b, c]) => [a, c, b].map(([x, y, z]) => [x, y, -z])),
        [at[0], at[1], -at[2]],
      );
  };
  const area = (p) =>
    p.reduce((s, [x, y], i) => {
      const [a, b] = p[(i + 1) % p.length];
      return s + x * b - a * y;
    }, 0);
  const inset = (p, d) =>
    p.map((q, i) => {
      // edges move in by d
      const n = (s, e) => {
        const l = hypot(e[0] - s[0], e[1] - s[1]);
        return [(s[1] - e[1]) / l, (e[0] - s[0]) / l];
      };
      const s = n(p[(i || p.length) - 1], q),
        e = n(q, p[(i + 1) % p.length]),
        k = d / max(0.25, 1 + s[0] * e[0] + s[1] * e[1]);
      return [q[0] + (s[0] + e[0]) * k, q[1] + (s[1] + e[1]) * k];
    });
  // The brick: its face lies at f(u, v) + up, t thick, gap g to its neighbours, chamfer c.
  const brick =
    (wall, face) =>
    (
      m,
      ps,
      { f = face, up = 0, t = 0.3, g = 0.014, c = 0.03, mid, ...o } = {},
    ) => {
      for (let p of ps.split ? ps.split(" | ").map(P) : [ps]) {
        if (mid)
          p = [
            ...p,
            ...p.map(([u, v]) => (wall === "T" ? [u, -v] : [-u, v])).reverse(),
          ];
        if (area(p) < 0) p = [...p].reverse();
        const s = wall === "B" ? -1 : 1,
          tris = [],
          add = (a, b, d) =>
            tris.push(/T|F/.test(wall) ? [a, d, b] : [a, b, d]);
        const ring = (q, d) =>
          q.map(([u, v]) => {
            const h = f(u, v) + s * (up - d);
            return wall === "T"
              ? [u, h, v]
              : wall === "S"
                ? [u, v, h]
                : [h, v, u];
          });
        const q = inset(p, g),
          i = inset(p, g + c),
          low = ring(q, t),
          rim = ring(q, c),
          top = ring(i, 0);
        for (const [q, s] of [
          [low, rim],
          [rim, top],
        ])
          q.forEach((a, j) => {
            const k = (j + 1) % q.length;
            add(a, q[k], s[k]);
            add(a, s[k], s[j]);
          });
        for (let [a, b, d] of T.ShapeUtils.triangulateShape(
          i.map((q) => new T.Vector2(...q)),
          [],
        )) {
          if (area([i[a], i[b], i[d]]) < 0) [b, d] = [d, b];
          add(top[a], top[b], top[d]);
          add(low[a], low[d], low[b]);
        }
        put(m, tris, { one: mid, ...o });
      }
    };
  // A round brick, turned about z or (tail) x.
  const round = (m, prof, n, o) => {
    const [x, y, z] = o.tail || [],
      at = ([r, d], j) => {
        const a = r * cos((j / n) * 2 * PI),
          b = r * sin((j / n) * 2 * PI);
        return o.tail
          ? [x - d - b * o.slant * max(0, d), y + b, z + a]
          : [a, b, d];
      };
    P(prof).forEach((q, i, p) => {
      for (let j = 0; i && j < n; j++) {
        const s = p[i - 1],
          [a, b, c, d] = [at(s, j), at(s, j + 1), at(q, j + 1), at(q, j)];
        put(m, [...(s[0] ? [[a, b, c]] : []), ...(q[0] ? [[a, c, d]] : [])], o);
      }
    });
  };
  const w = "white",
    b = "black",
    S = brick("S", side),
    F = brick("F", front),
    B = brick("B", back),
    C = brick("S", cab),
    mid = { mid: 1 };
  const [BON, WING, NOSE, LAMP, ROOF, DECK] = [
    dome,
    crest,
    H,
    lamp,
    roof,
    deck,
  ].map((f) => brick("T", f));
  // A course: bricks side by side between two edges.
  const on = (f, x) => (f.call ? f(x) : f),
    course = (put, m, cuts, lo, hi, o) =>
      cuts.slice(1).forEach((b, i) => {
        const a = cuts[i];
        put(
          m,
          [
            [a, on(lo, a)],
            [b, on(lo, b)],
            [b, on(hi, b)],
            [a, on(hi, a)],
          ],
          o,
        );
      });

  // Chassis: closes all behind the seams.
  const slab = brick("T");
  name = "chassis";
  S(b, "-5.2,.45 5.3,.45 5.3,1.4 4.7,1.8 2.2,2.3 -4.4,2.6 -5.2,2.45", {
    f: () => 1.4,
    t: 1.4,
  });
  S(
    b,
    "-2.48,.38 2.48,.38 2.48,2.4 -2.48,2.4 | @3.43,180,0 4.63,1.8 2.43,2.15 | @-3.45,0,180 -4.65,2.1 -2.45,2.45",
    { up: -0.2, t: 0.7, g: 0 },
  );
  slab(b, "5.35,1.3 4.75,1.95 4.4,2 4.4,1.3", { f: () => 1.4, t: 1, mid: 1 });
  slab(b, "-5.25,1.3 -4.7,1.9 -4.4,2 -4.4,1.3", {
    f: () => 2.25,
    t: 1.8,
    mid: 1,
  });
  C(b, "2,2.3 -4.4,2.3 -4.3,2.6 -3.2,2.95 -2.3,3.2 -.8,3.32 .2,3.18", {
    up: -0.15,
    t: 1.2,
  });

  // Front bumper; grille of small staggered tiles.
  name = "bumper";
  F(w, "1.22,1.25 1.2,1.55", mid);
  F(
    w,
    "1.34,.5 1.45,.5 1.45,1.25 1.22,1.25 1.42,.66 | 1.45,.5 1.8,.5 1.8,1.02 1.5,1.17 1.45,1.25 | 1.8,.5 2.12,.5 1.94,.95 1.8,1.02 | " +
      "1.22,1.25 1.45,1.25 1.45,1.43 1.2,1.55 | 1.45,1.25 1.8,1.25 1.8,1.45 1.45,1.43 | 1.8,1.25 2.12,1.25 2.12,1.53 1.8,1.45",
  );
  name = "lip";
  F(w, "1.45,.33 1.45,.5", { mid: 1, up: 0.07 });
  course(F, w, [1.45, 1.8, 2.12], 0.33, 0.5, { up: 0.07 });
  name = "grille";
  F("tyre", "1.34,.5 1.42,.66 1.22,1.26", { mid: 1, up: -0.14, g: 0 });
  for (let r = 0; r < 5; r++)
    for (let j = -5; j < 6; j++) {
      const y = 0.52 + r * 0.147,
        a = 1.44 - max(0, y - 0.55) * 0.36,
        m = (j + (r % 2) / 2) * 0.28,
        z = max(-a, m - 0.14),
        e = min(a, m + 0.14);
      if (e - z > 0.08)
        F(
          b,
          [
            [z, y],
            [e, y],
            [e, y + 0.147],
            [z, y + 0.147],
          ],
          { one: 1, up: -0.05, t: 0.12, g: 0.018, c: 0.015 },
        );
    }
  name = "intake";
  F(
    b,
    "1.5,1.17 1.8,1.02 1.8,1.25 1.45,1.25 | 2.12,.5 2.12,1.25 1.8,1.25 1.8,1.02 1.94,.95",
    { up: 0.03 },
  );
  S(b, "4.72,.42 4.97,.42 4.97,1.27 4.8,1.27");

  // Wings, vent, sill, door and haunches.
  const wing = pw("2.2,1.55 3.33,1.5 4.25,1.4"),
    glow = { up: 0.035, t: 0.1, g: 0, c: 0.02 };
  name = "wing";
  course(WING, w, [1.75, 2.46, 3.33, 4.25], wing, (x) => side(x, crest(x)));
  course(S, w, [1.7, 2.46, 3.43], 1.92, 2.2);
  course(S, w, [1.7, 2.46, 3.43], 2.2, crest);
  S(
    w,
    "@3.43,27,-27 4.72,.42 4.8,1.27 | @3.43,90,36 4.2,1.92 3.43,1.92 | @3.43,36,27 4.96,1.27 4.83,1.55 4.44,1.92 4.2,1.92 | @3.43,90,180 2.48,1.92 3.43,1.92 | " +
      "@3.43,180,207 2.06,.42 2.48,1.55 | 3.43,1.92 4.44,1.92 4.25,2.1 4.25,2.2 3.43,2.2 | 3.43,2.2 4.25,2.2 3.43,2.4 | 2.3,1.86 2.48,1.86 2.48,1.92 1.7,1.92 1.7,.62 1.78,.62",
  );
  name = "vent";
  S("tyre", "2.48,1.86 2.3,1.86 1.78,.62 2.08,.62 2.48,1.55", { up: -0.06 });
  S(
    b,
    "1.86,.8 2.14,.75 2.16,.83 1.9,.9 | 1.97,1.06 2.25,1.01 2.27,1.09 2.01,1.16 | 2.08,1.32 2.36,1.27 2.38,1.35 2.12,1.42 | 2.18,1.56 2.46,1.51 2.48,1.59 2.22,1.66",
    { ...glow, up: -0.02 },
  );
  name = "sill";
  course(
    S,
    b,
    [2.08, 0.5, -1.25, -1.9, -2.52],
    0.36,
    pw("-2.5,1 -1.9,.84 -1.25,.62"),
    { up: 0.01 },
  );
  name = "door";
  const edge = pw(".62,-1.27 1.25,-1.69 1.92,-1.87"); // its rear edge
  for (const [y, e, ...cuts] of [
    [0.62, 1.25, 1.67, 0.33, -0.67],
    [1.25, 1.92, 1.67, 1, -0.33, -1.2],
    [1.92, 2.2, 1.67, 0.33, -1],
    [2.2, 2.5, 1.67, 0.6, -0.7],
  ])
    cuts.forEach((x, i) =>
      S(w, [
        [x, y],
        [cuts[i + 1] ?? edge(y), y],
        [cuts[i + 1] ?? edge(e), e],
        [x, e],
      ]),
    );
  S(w, "-1.62,1.98 -1.06,1.98 -1.06,2.12 -1.62,2.12", { up: 0.07, t: 0.2 });
  name = "haunch";
  course(S, w, [-1.9, -2.5, -3.45, -4.24], 1.92, 2.2);
  course(S, w, [-1.9, -2.5, -3.2, -4.24], 2.2, 2.5);
  S(
    w,
    "-1.34,.65 -1.9,.86 -1.9,1.92 -1.76,1.25 | -1.9,.86 -2.5,1.02 -2.5,1.92 -1.9,1.92 | @-3.45,8,90 -3.45,1.92 -2.5,1.92 | @-3.45,90,146 -4.24,1.92 -3.45,1.92 | " +
      "@-3.45,146,207 -4.6,.42 -4.98,1.1 -4.98,1.6 -4.9,1.92 -4.24,1.92 | -4.24,1.92 -4.9,1.92 -4.9,1.98 -4.24,2.2 | -4.24,2.4 -4.85,2.4 -4.24,2.5",
  );
  course(
    brick("T", (x, z) => 3.21 - z * 0.35),
    w,
    [-1.9, -3.2, -4.33],
    pw("-4.33,1.55 -1.9,1.85"),
    (x) => side(max(x, -4.24), 2.5),
  );
  DECK(w, "-4.3,1.05 -5.45,1.05 -5.2,1.65 -4.78,2.02 -4.33,2.02");
  B(w, "1.05,2.4 1.65,2.4 1.65,2.46 1.05,2.62");

  // Bonnet with its dome, nose and headlights.
  const ridge = pw("2.2,1.05 4.25,.87 5.15,.75");
  name = "bonnet";
  course(BON, w, [2.2, 3.33, 4.25, 5.15], (x) => -ridge(x), ridge, { one: 1 });
  course(NOSE, w, [2.2, 3.33, 4.25], ridge, wing);
  course(NOSE, w, [4.25, 5.15], ridge, fold);
  name = "nose";
  NOSE(w, "5.43,1.2 5.15,1.31", mid);
  name = "headlight";
  LAMP(b, "5.41,1.22 5.15,1.78 4.83,2.13 4.25,2.22 4.25,2.06 5.15,1.31");
  LAMP(
    "light",
    "5.36,1.32 5.12,1.76 4.84,2.08 4.36,2.17 4.8,1.98 5.02,1.7 5.27,1.33",
    glow,
  );
  LAMP(
    "steel",
    "5.12,1.47 4.98,1.7 4.86,1.72 4.94,1.54 | 4.86,1.8 4.72,1.94 4.58,1.95 4.72,1.76",
    glow,
  );

  // Cabin.
  const glass = pw("-4.28,1.38 -2.33,1.12"),
    xs = [-2.33, -3.2, -4.28];
  name = "cowl";
  slab(b, "2.2,1.85 1.98,1.85", { f: () => 2.48, mid: 1 });
  name = "screen";
  ROOF("glass", "2.02,1.68 .3,1.17", mid);
  name = "rear glass";
  course(ROOF, "glass", xs, (x) => -glass(x), glass, { one: 1 });
  name = "pillar";
  course(ROOF, w, [0.3, 2.02], pw(".3,1.17 2.02,1.68"), rim);
  course(ROOF, w, xs, glass, rim);
  C(
    w,
    "2.05,2.38 .3,3.26 -.1,3.24 1.5,2.5 2.05,2.5 | .3,3.26 -.87,3.42 -.87,3.3 -.1,3.24 | -.87,3.42 -2.33,3.29 -2.33,3.05 -1.7,3.25 -.87,3.3 | " +
      "-2.33,3.29 -3.2,3.05 -3.2,2.52 -2.4,2.52 -2.95,2.82 -2.33,3.05 | -3.2,3.05 -4.33,2.68 -4.33,2.52 -3.2,2.52",
  );
  name = "roof";
  course(ROOF, w, [0.3, -0.87, -2.33], -0.75, 0.75, { one: 1 });
  course(ROOF, w, [0.3, -0.87, -2.33], 0.75, rim);
  name = "window";
  C(
    b,
    "1.5,2.5 -.1,3.24 -.87,3.3 -1.7,3.25 -2.33,3.05 -2.95,2.82 -2.4,2.52 -1.9,2.5",
    { up: -0.02 },
  );
  C(
    "glass",
    "1.22,2.56 -.1,3.17 -.87,3.23 -1.6,3.19 -1.6,2.56 | -1.7,3.17 -2.3,2.98 -2.78,2.81 -2.38,2.6 -1.7,2.57",
    { up: 0.015, t: 0.1 },
  );
  name = "mirror";
  slab(b, "1,1.8 .9,2.2 .65,2.2 .65,1.8", { f: () => 2.55, t: 0.12 });
  slab(b, "1.12,2.05 .98,2.5 .6,2.6 .5,2.1", {
    f: (x) => 2.93 - x * 0.15,
    t: 0.36,
    c: 0.07,
  });

  // Boot, rear bumper, diffuser and lamps.
  name = "boot";
  DECK(w, "-4.3,1.05 -5.2,1.05", mid);
  DECK(w, "-5.2,1.05 -5.5,1.05", { mid: 1, up: 0.035 });
  B(w, "1.05,2.42 1.05,2.62 | 1.05,1.62 1.05,2.32", mid);
  B(b, "1.05,2.32 1.05,2.42", mid);
  name = "tail";
  B(w, "1.05,1.1 1.05,1.6 | .88,.84 1.05,1.1", mid);
  B(
    w,
    "1.05,1.1 1.65,1.1 1.65,1.6 1.05,1.6 | 1.65,1.1 2.1,1.1 2.1,1.6 1.65,1.6 | 1.65,1.1 2.1,.55 2.1,1.1 | 1.05,1.6 1.65,1.6 1.65,1.9 1.05,1.9 | 1.65,1.6 2.1,1.6 2.1,1.98 1.65,1.9",
  );
  name = "diffuser";
  B(b, ".42,1.14 .42,1.46 | 1.05,.4 1.05,1.1 .88,.84", { mid: 1, up: 0.03 });
  B(
    b,
    "1.05,.4 1.65,.4 1.65,1.12 1.05,1.12 | 1.65,.4 2.1,.4 2.1,.55 1.65,1.12",
    { up: 0.03 },
  );
  B("red", ".18,.6 .18,.76", { mid: 1, up: 0.06 });
  B("steel", ".2,.6 .62,.6 .62,.76 .2,.76", { up: 0.06 });
  const wrap = (x, y) => W(x) + 0.96 - y * 0.5,
    pipe = { tail: [-5.2, 0.78, 1.29], slant: 0.9 };
  name = "taillight";
  B(
    b,
    "1.05,1.9 1.65,1.9 1.65,2.4 1.05,2.4 | 1.65,1.9 2.1,1.98 2.1,2.4 1.65,2.4",
    { t: 0.1 },
  );
  S(b, "-4.9,1.98 -4.85,2.4 -4.24,2.4 -4.24,2.2", { f: wrap });
  S("red", "-4.88,2.05 -4.84,2.35 -4.5,2.35 -4.5,2.22", { ...glow, f: wrap });
  B(
    "red",
    "1.12,2.27 1.65,2.27 1.65,2.36 1.12,2.36 | 1.18,1.95 1.65,1.95 1.65,2.08 1.16,2.06 | 1.65,1.95 2.08,2.03 2.08,2.36 1.65,2.36 1.65,2.27 1.88,2.27 1.88,2.11 1.65,2.08",
    glow,
  );
  B("light", "1.16,2.1 1.62,2.12 1.62,2.24 1.14,2.24", glow);
  // One large tip on each side: the pipe flares out into it, its end is cut at a slant, with a second wall inside.
  name = "exhaust";
  round(
    "steel",
    ".13,-.5 .15,-.25 .27,.02 .29,.4 .27,.44 .235,.42 .225,.1",
    20,
    pipe,
  );
  round("black", ".235,.16 .2,.16", 20, pipe);
  round("steel", ".2,.1 .2,.33 .18,.33 .175,.1", 20, pipe);
  round("tyre", ".19,.1 0,.1", 20, pipe);

  // What leads to them: two mufflers in a wide V that meet low in the middle, to be seen under the bumper, and from each a pipe back and up. Every point has its own radius.
  const tube = (m, way, n = 18) => {
    const minus = (a, b) => a.map((v, i) => v - b[i]),
      unit = (a) => a.map((v) => v / hypot(...a)),
      cross = ([a, b, c], [d, e, f]) => [
        b * f - c * e,
        c * d - a * f,
        a * e - b * d,
      ],
      rings = way.map((p, i) => {
        const on = unit(
            minus(way[min(i + 1, way.length - 1)], way[max(i - 1, 0)]).slice(
              0,
              3,
            ),
          ),
          out = unit(cross(on, [0.3, 1, 0])),
          up = cross(out, on);
        return Array.from({ length: n }, (_, j) => {
          const t = (j / n) * 2 * PI;
          return p
            .slice(0, 3)
            .map((v, k) => v + p[3] * (out[k] * cos(t) + up[k] * sin(t)));
        });
      });
    rings.slice(1).forEach((q, i) =>
      q.forEach((_, j) => {
        const k = (j + 1) % n,
          p = rings[i];
        put(m, [
          [p[j], q[k], p[k]],
          [p[j], q[j], q[k]],
        ]);
      }),
    );
  };
  tube("steel", [
    [-3.92, 0.33, 0, 0.12],
    [-4.02, 0.34, 0.16, 0.12],
    [-4.08, 0.345, 0.25, 0.13],
    [-4.09, 0.345, 0.26, 0.2],
    [-4.11, 0.35, 0.29, 0.225],
    [-4.6, 0.43, 0.98, 0.225],
    [-4.62, 0.435, 1.01, 0.2],
    [-4.63, 0.435, 1.02, 0.13],
    [-4.74, 0.47, 1.15, 0.12],
    [-4.88, 0.57, 1.25, 0.12],
    [-5.05, 0.7, 1.29, 0.12],
    [-5.3, 0.78, 1.29, 0.12],
  ]);
  // The seams at both ends of a muffler.
  for (const [x, y, z] of [
    [-4.14, 0.355, 0.33],
    [-4.57, 0.425, 0.94],
  ])
    tube("bronze", [
      [x + 0.012, y - 0.002, z - 0.017, 0.232],
      [x - 0.012, y + 0.002, z + 0.017, 0.232],
    ]);
  tube("steel", [
    [-3.2, 0.36, 0, 0.12],
    [-3.7, 0.33, 0, 0.12],
    [-3.95, 0.33, 0, 0.14],
  ]);

  // Wheels: six spokes that each split in two.
  name = "wheel";
  for (const x of [3.43, -3.45]) {
    const o = { key: "wheel" + x, at: [x, 0.85, 1.87] },
      r = (m, p, n = 28) => round(m, p, n, o);
    r("tyre", "0,-.4 .78,-.4 .85,-.32 .85,.32 .8,.4 .62,.4");
    r("bronze", ".64,.4 .6,.42 .56,.36 .52,.05");
    r("tyre", ".55,.05 0,.05");
    r("steel", ".36,.04 .36,.1 0,.1", 16);
    r("bronze", ".14,.1 .14,.34 .1,.4 0,.4", 12);
    for (let t = PI / 6; t < 6; t += PI / 3)
      S(
        "bronze",
        P(
          ".1,-.06 .3,-.06 .54,-.21 .58,-.12 .38,0 .58,.12 .54,.21 .3,.06 .1,.06",
        ).map(([q, s]) => [q * cos(t) - s * sin(t), q * sin(t) + s * cos(t)]),
        {
          ...o,
          f: (u, v) => 0.33 + hypot(u, v) * 0.08,
          t: 0.14,
          g: 0,
          c: 0.02,
        },
      );
  }

  for (const { k, name, m, pos, v } of Object.values(bins)) {
    const g = (groups[k] ??= Object.assign(new T.Group(), { name })),
      geo = new T.BufferGeometry().setAttribute(
        "position",
        new T.Float32BufferAttribute(v, 3),
      );
    geo.computeVertexNormals();
    g.position.set(...pos);
    car.add(g.add(new T.Mesh(geo, M[m])));
  }
  return car;
};
