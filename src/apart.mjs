// Keeps a block that somebody carries or throws out of all the others, wherever they are at that moment.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
// A block as its centre, its three directions and half its size.
export const boxAt = (p, [x, y, z, w], half = 0.49) => ({
  p,
  half,
  axes: [
    [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
    [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
    [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
  ],
});
// How deep "a" is inside "b", and the shortest way out. Nothing if they are apart: then some direction shows a gap between them.
export function clash(a, b) {
  const d = [a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]];
  if (dot(d, d) > 3 * (a.half + b.half) ** 2) return null;
  let deep = 9,
    out = null;
  const apart = (n) => {
    const long = Math.hypot(...n);
    if (long < 0.05) return false;
    const reach = (o) =>
        o.half * o.axes.reduce((sum, v) => sum + Math.abs(dot(v, n)), 0),
      far = dot(d, n),
      gap = (reach(a) + reach(b) - Math.abs(far)) / long;
    if (gap < deep) {
      deep = gap;
      out = n.map((v) => (far < 0 ? -v : v) / long);
    }
    return gap <= 0;
  };
  if (a.axes.some(apart) || b.axes.some(apart)) return null;
  for (const u of a.axes)
    for (const v of b.axes) if (apart(cross(u, v))) return null;
  return { deep, out };
}
// Neighbours in a build all but touch.
const TOUCH = 0.02;
// Straight up first, then upwards, level and a little downwards in twelve directions.
const ROUND = [
  [0, 1, 0],
  ...[0.7, 0.35, 0, -0.35, -0.7].flatMap((up) =>
    Array.from({ length: 12 }, (_, n) => {
      const a = (n * Math.PI) / 6,
        flat = Math.sqrt(1 - up * up);
      return [Math.sin(a) * flat, up, Math.cos(a) * flat];
    }),
  ),
];
// How far "me" has to give way so that it is in none of the others: always out of the one it is deepest in.
export function giveWay(me, others) {
  const from = me.p,
    near = others.filter(
      (o) => Math.hypot(...o.p.map((v, i) => v - from[i])) < 4,
    );
  const deepest = (box) => {
    let worst = null;
    for (const o of near) {
      const c = clash(box, o);
      if (c && c.deep > (worst?.deep ?? TOUCH)) worst = c;
    }
    return worst;
  };
  let best = from,
    least = 9;
  for (let n = 0; n < 8; n++) {
    const worst = deepest(me);
    if (!worst) return me.p.map((v, i) => v - from[i]);
    if (worst.deep < least) {
      least = worst.deep;
      best = me.p;
    }
    // Never through the floor.
    const p = me.p.map((v, i) => v + worst.out[i] * (worst.deep + 0.005));
    p[1] = Math.max(p[1], Math.min(from[1], 0.49));
    me = { ...me, p };
  }
  // Wedged in between several: the nearest place that is free, all round and above.
  for (let far = 0.1; far < 1.3; far += 0.1)
    for (const way of ROUND) {
      const p = from.map((v, i) => v + way[i] * far);
      p[1] = Math.max(p[1], Math.min(from[1], 0.49));
      const worst = deepest({ ...me, p });
      if (!worst) return p.map((v, i) => v - from[i]);
      if (worst.deep < least) {
        least = worst.deep;
        best = p;
      }
    }
  return best.map((v, i) => v - from[i]);
}
