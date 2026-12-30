// Finds an overlap-free route from every build straight to every other one, so fast scrolling never has to queue builds.
//   node plan/direct.mjs   Splits the search across processes and writes src/data/direct.json.
import { fork } from "node:child_process";
import { readFileSync } from "node:fs";
import { save } from "./save.mjs";
import { assign, clash, size } from "./solid.mjs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import {
  FALL,
  aa,
  rot,
  legAt,
  fallAt,
  directLeg,
  poseAt,
} from "../src/motion.mjs";
if (!process.send) {
  const of = Math.min(6, availableParallelism()),
    parts = await Promise.all(
      [...Array(of).keys()].map(
        (shard) =>
          new Promise((resolve, reject) => {
            let routes;
            fork(fileURLToPath(import.meta.url), [shard, of])
              .on("message", (m) => (routes = m))
              .on("exit", (code) =>
                code || !routes
                  ? reject(new Error(`shard ${shard} failed`))
                  : resolve(routes),
              );
          }),
      ),
    );
  const routes = Object.assign({}, ...parts);
  await save(new URL("../src/data/direct.json", import.meta.url), routes);
  console.log("routes", Object.keys(routes).length);
  process.exit();
}
const M = JSON.parse(
    readFileSync(new URL("../src/data/motion.json", import.meta.url)),
  ),
  [shard, of] = process.argv.slice(2).map(Number),
  ids = [...Array(64).keys()],
  dec = (b) => {
    const u = Uint8Array.from(Buffer.from(b, "base64"));
    return new Int16Array(u.buffer);
  };
for (const L of M.legs) L.fall = dec(L.fall);
M.fall0.fall = dec(M.fall0.fall);
M.fall9.fall = dec(M.fall9.fall);

size(0.49);
const pairs = [],
  // The closed cube at both ends of the toolkit, then every build.
  stops = [0, ...Array.from({ length: M.legs.length + 1 }, (_, i) => i + 6)];
for (const A of stops)
  for (const B of stops)
    if (A !== B && !(A >= 6 && B === A + 1) && A + B !== 6) pairs.push([A, B]);
const out = {};
let worst = 0,
  checked = 0;
pairs.forEach(([A, B], n) => {
  if (n % of !== shard) return;
  const F = A ? (M.legs[A - 6] ?? M.fall9) : M.fall0,
    target = ids.map((i) =>
      B > 6 ? legAt(M.legs[B - 7], i, 1) : poseAt(M, B, i),
    ),
    rub = ids.map((i) => fallAt(F, i, 1));
  let ok = null;
  search: for (const s of [2, 2.4, 2.8, 3.3])
    for (const D of [0.3, 0.12, 0])
      for (const th of [1.9, -1.9, 1.3, -1.3, 2.6])
        for (const seed of [7, 91]) {
          const un = aa(0, 1, 0, -th),
            perm = assign(
              rub.map((c) => c[0]),
              target.map((t) => rot(un, t[0])),
            ),
            r = { s, D, th, seed, perm },
            L = directLeg(F, target, r),
            at = (t) => clash((i) => legAt(L, i, FALL + (1 - FALL) * t)) > 0;
          let bad = false;
          for (let t = 1; t < 40 && !bad; t += 2) bad = at(t / 40);
          for (let t = 0; t <= 420 && !bad; t++) bad = at(t / 420);
          if (!bad) {
            size(0.488);
            for (let t = 0; t <= 1 && !bad; t += 1 / 997)
              bad = clash((i) => legAt(L, i, t)) > 0;
            size(0.49);
          }
          if (!bad) {
            ok = r;
            break search;
          }
        }
  if (!ok) throw Error(`no clean direct route from ${A} to ${B}`);
  const L = directLeg(F, target, ok);
  size(0.488);
  for (let t = 0; t <= 1; t += 1 / 997) {
    worst = Math.max(
      worst,
      clash((i) => legAt(L, i, t)),
    );
    checked++;
  }
  size(0.49);
  out[A + "-" + B] = ok;
});
console.log({
  shard,
  routes: Object.keys(out).length,
  momentsChecked: checked,
  overlaps: worst,
});

if (worst) throw Error("blocks overlap on a direct route");
process.send(out, () => process.exit());
