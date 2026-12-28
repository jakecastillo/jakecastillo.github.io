// The magnifying glass on the laptop. It waits behind the screen, where nobody sees it, until the words are about it. Then its blocks climb over the top one row after the other and put it together in front of the result.
const cl = (v) => Math.max(0, Math.min(1, v)),
  sm = (t) => t * t * (3 - 2 * t);
// From its place behind the screen to its place in front.
export const FRONT = [2.25, 1.45, 2.2];
// Above the upper edge of the screen.
const TOP = 7.15,
  // How far it steps back first, so that it gets past the rows above it. The glass leans like the screen, and so does this step.
  BACK = -2.1,
  LEAN = 0.2126,
  // What share of the time one block needs. The lowest rows go first.
  ONE = 0.42,
  LOW = 1.15,
  HIGH = 4.35;
// Where a block that waits at p is after this share of the way of the whole glass, as a distance from p.
export function climb(p, u) {
  const late = (1 - ONE) * cl((p[1] - LOW) / (HIGH - LOW)),
    t = cl((u - late) / ONE),
    lift = TOP - p[1],
    back = sm(cl(t / 0.16)),
    rise = sm(cl((t - 0.08) / 0.42)),
    over = sm(cl((t - 0.38) / 0.3)),
    down = sm(cl((t - 0.6) / 0.4));
  return [
    FRONT[0] * over,
    LEAN * BACK * back * (1 - rise) + lift * rise - (lift - FRONT[1]) * down,
    BACK * back * (1 - over) + FRONT[2] * over,
  ];
}
