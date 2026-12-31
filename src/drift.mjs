// A drift, worked out once from how a car with driven rear wheels slides, and then played back.
// The car has its own axes: x to the nose, and "left" across. It moves with u forward and v to the left, and turns with w (radians a second, to the left).
// Everything else follows from those three: where the front wheels point, how fast each wheel turns, what slides, how the body leans.
const STEP = 1 / 120,
  // Where the axles are, seen from the middle of the car, and the size of a wheel.
  FRONT = 3.45,
  REAR = -3.45,
  WHEEL = 0.86,
  // Full lock of the steering.
  LOCK = 0.72;
export const AXLES = { FRONT, REAR, WHEEL };
const ease = (t) => t * t * (3 - 2 * t),
  // A line through points [time, value], soft at every one of them.
  line = (points) => (t) => {
    if (t <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      const [t1, v1] = points[i],
        [t0, v0] = points[i - 1];
      if (t < t1) return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0));
    }
    return points.at(-1)[1];
  };
// The way through it, if the slide is held for so many seconds.
function course(held) {
  const loose = 1.55,
    grip = loose + held,
    end = grip + 1.75;
  return {
    end,
    // A flick to the right first, so that the weight swings over; then round to the left; caught again with a small wag of the tail.
    w: line([
      [0.15, 0],
      [0.5, -0.55],
      [0.82, 0],
      [loose, 3.15],
      [grip, 3.15],
      [grip + 0.75, 0],
      [grip + 1, -0.32],
      [grip + 1.3, 0.12],
      [end - 0.2, 0],
    ]),
    // The point the car turns about, along its length. With grip that is level with the rear axle, which cannot slide. Sliding, it moves out past the front axle: the tail swings wide, and the front wheels have to point out of the turn to keep rolling.
    about: line([
      [0.8, REAR],
      [loose, 4.15],
      [grip, 4.15],
      [grip + 0.7, REAR],
    ]),
    u: line([
      [0, 0],
      [0.6, 3.4],
      [loose, 7],
      [grip, 7],
      [grip + 0.8, 2.6],
      [end - 0.25, 0],
    ]),
    // How far the pedal is down. It breaks the rear wheels loose and keeps them so.
    gas: line([
      [0, 0.35],
      [0.7, 0.45],
      [0.95, 1],
      [grip - 0.1, 0.85],
      [grip + 0.45, 0],
    ]),
  };
}
const turned = (held) => {
  const { w, end } = course(held);
  let a = 0;
  for (let t = 0; t < end; t += STEP) a += w(t) * STEP;
  return a;
};
// All moments of a drift that goes round so many times and ends as it began, one for every 120th of a second.
export function plan(rounds = 2) {
  // How long it has to be held for that.
  let lo = 0,
    hi = 4 * rounds;
  while (hi - lo > 1e-5) {
    const mid = (lo + hi) / 2;
    if (turned(mid) < rounds * 2 * Math.PI) lo = mid;
    else hi = mid;
  }
  const way = course(lo),
    all = [];
  let x = 0,
    z = 0,
    a = 0,
    steer = 0,
    front = 0,
    rear = 0,
    roll = 0,
    rolls = 0,
    pitch = 0,
    dips = 0,
    was = [0, 0];
  for (let t = 0; t <= way.end; t += STEP) {
    const w = way.w(t),
      u = way.u(t),
      gas = way.gas(t),
      v = -w * way.about(t),
      c = Math.cos(a),
      s = Math.sin(a),
      // The same speed over the floor.
      vx = u * c - v * s,
      vz = -u * s - v * c,
      // What pulls it sideways and forward, in its own axes.
      ax = (vx - was[0]) / STEP,
      az = (vz - was[1]) / STEP,
      ahead = ax * c - az * s,
      across = -ax * s - az * c;
    was = [vx, vz];
    // The front wheels are not driven: they roll the way that end of the car is really going.
    const vf = v + w * FRONT,
      going = Math.hypot(u, vf),
      want = going > 0.4 ? Math.atan2(vf, Math.max(u, 0.01)) : 0;
    steer +=
      (Math.max(-LOCK, Math.min(LOCK, want)) - steer) *
      (1 - Math.exp(-STEP * 14));
    front += ((u * Math.cos(steer) + vf * Math.sin(steer)) / WHEEL) * STEP;
    // The rear wheels turn as fast as the engine makes them, once they have let go.
    const slide = Math.abs(v + w * REAR),
      free = Math.min(1, slide / 6) * gas,
      spin = u + free * 17;
    rear += (spin / WHEEL) * STEP;
    // The body on its springs: it leans out of the turn, sits down at the back under power and dips its nose when it brakes. Stiff ones, but not that stiff.
    rolls +=
      (170 * (0.085 * Math.tanh(across / 42) - roll) - 15 * rolls) * STEP;
    dips +=
      (170 * (0.04 * Math.tanh(ahead / 40) + gas * 0.014 - pitch) - 15 * dips) *
      STEP;
    roll += rolls * STEP;
    pitch += dips * STEP;
    all.push({
      x,
      z,
      a,
      steer,
      front,
      rear,
      roll,
      pitch,
      gas,
      vx,
      vz,
      slip: Math.hypot(slide, spin - u),
    });
    x += vx * STEP;
    z += vz * STEP;
    a += w * STEP;
  }
  // It ends where it began. What is missing is made up over the whole way, too slowly to be seen.
  const last = all.at(-1),
    off = [last.x, last.z, last.a - rounds * 2 * Math.PI];
  all.forEach((m, i) => {
    const k = ease(i / (all.length - 1));
    m.x -= off[0] * k;
    m.z -= off[1] * k;
    m.a -= off[2] * k;
  });
  return { all, secs: way.end, step: STEP, off };
}
