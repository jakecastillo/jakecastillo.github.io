// Builds with shaped pieces of their own. As with the car, the blocks come first: once they stand the pieces snap on over them, and before they fall the pieces are gone again.
import { cl, sm } from "./motion.mjs";
import { scene, soft } from "./stage.mjs";
import * as laptop from "./desk.mjs";
import * as lighthouse from "./harbour.mjs";
import * as bridge from "./bridge.mjs";
import * as cloud from "./sky.mjs";
export const SETS = { cloud, laptop, lighthouse, bridge };
const on = {},
  snap = (t) => 1 + 2.3 * (t - 1) ** 3 + 1.3 * (t - 1) ** 2;
for (const [name, { root }] of Object.entries(SETS)) {
  on[name] = 0;
  root.visible = false;
  root.traverse((m) => {
    if (m.material && !m.material.transparent) soft(m.material);
  });
  scene.add(root);
}
// How much of a block is still to be seen under them.
export const bare = (fig, tag) =>
  on[fig] && SETS[fig].hides.test(tag) ? 1 - sm(cl((on[fig] - 0.4) / 0.3)) : 1;
export const whole = (fig) => on[fig] === 1;
// "there" is the build that stands, "t" how far its story is.
export function dress(there, t, { dt, time, still, high, bob }) {
  for (const [name, set] of Object.entries(SETS)) {
    const here = there === name;
    on[name] = still ? +here : cl(on[name] + (here ? dt / 0.95 : -dt / 0.2));
    const k = on[name];
    set.root.visible = k > 0;
    if (!k) continue;
    set.root.position.y = high;
    if (t) set.show(t, { k, time, still, bob });
    set.grow.forEach((g, i) => {
      const v = here
        ? cl((k * 1.55 - (i / set.grow.length) * 0.55 - 0.3) / 0.6)
        : k;
      g.scale.setScalar(Math.max(0.001, here && v ? snap(v) : v));
    });
  }
}
