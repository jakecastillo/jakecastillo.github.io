// Shared by the checks: a browser that uses the real GPU, and the address of the built page.
import { AsyncLocalStorage } from "node:async_hooks";
import { chromium } from "playwright";

export const url = new URL("../out/index.html", import.meta.url).href;
export const launch = () =>
  chromium.launch({
    args:
      process.platform === "darwin"
        ? ["--use-angle=metal", "--enable-gpu"]
        : ["--enable-gpu"],
  });
export const hand = { isMobile: true, hasTouch: true };
export const screens = {
  desktop: { viewport: { width: 1440, height: 900 } },
  // The narrower the window, the less floor there is beside the words.
  narrow: { viewport: { width: 1000, height: 620 } },
  phone: { viewport: { width: 393, height: 760 }, ...hand },
};
// Tells about everything that goes wrong in a page. A robot that fails at its work says so on the console only.
export const listen = (p, say) => {
  p.on("pageerror", (e) => say(e.message));
  p.on("console", (m) => m.type() === "error" && say(m.text().slice(0, 200)));
};
// Opens the page and waits until the scene is ready. "before" gets the page before it loads, "seed" gives it a clock and luck of its own (see warp), "to" is what follows the address, and "plain" is for pages that may never get a scene.
export const visit = async (
  b,
  options,
  say,
  { before, seed, to = "", plain } = {},
) => {
  const p = await b.newPage(options);
  mine.getStore()?.push(p);
  listen(p, say);
  if (seed) await p.addInitScript(warp, seed);
  if (before) await before(p);
  await p.goto(url + to);
  const ready = p.waitForFunction(() => window.ready, null, {
    timeout: plain ? 8000 : 30000,
  });
  await (plain ? ready.catch(() => {}) : ready);
  return p;
};
// Goes to a section and waits until its build stands.
export const go = async (p, id, k = 0) => {
  await p.evaluate(([id, k]) => test.go(id, k), [id, k]);
  await p.waitForTimeout(120);
  await p.waitForFunction(() => test.settled(), null, { timeout: 15000 });
};
// Whether something comes true in time.
export const comes = (p, what, arg, timeout = 5000) =>
  p.waitForFunction(what, arg, { timeout }).then(
    () => true,
    () => false,
  );
// Runs in the page before it loads: a browser without WebGL.
export const flat = () => {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (k, ...a) {
    return /webgl/.test(k) ? null : get.call(this, k, ...a);
  };
};
// Runs in the page: how deep turned boxes are in each other, and the contrast of two colours.
export const rulers = () => {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross = (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ],
    // Of a colour from 0 to 255.
    light = (c) =>
      [0.2126, 0.7152, 0.0722].reduce((s, part, n) => {
        const v = c[n] / 255;
        return (
          s + part * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        );
      }, 0);
  // From its place, its turn and half its size on each side.
  window.box = (p, [x, y, z, w], h) => ({
    p,
    h,
    a: [
      [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
      [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
      [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
    ],
  });
  window.blockBox = (i) => {
    const { data } = test;
    return window.box(
      [...data.slice(i * 4, i * 4 + 3)],
      [...data.slice(256 + i * 4, 260 + i * 4)],
      Array(3).fill(data[i * 4 + 3] * 0.49),
    );
  };
  // Separating axes: 0 or less means apart.
  window.depth = (A, B) => {
    const d = A.p.map((v, i) => v - B.p[i]);
    if (dot(d, d) > 3.07) return -1;
    let least = 9;
    for (const n of [
      ...A.a,
      ...B.a,
      ...A.a.flatMap((a) => B.a.map((c) => cross(a, c))),
    ]) {
      const l = Math.hypot(...n);
      if (l < 0.01) continue;
      let s = -Math.abs(dot(d, n));
      for (let i = 0; i < 3; i++)
        s +=
          Math.abs(dot(A.a[i], n)) * A.h[i] + Math.abs(dot(B.a[i], n)) * B.h[i];
      least = Math.min(least, s / l);
      if (least <= 0) break;
    }
    return least;
  };
  window.contrast = (a, b) => {
    const [x, y] = [light(a), light(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  // The blocks that robots hold right now. While builds change, two can trade places, so the page says which one is drawn there.
  window.held = () =>
    new Set([...test.crew.loads.values()].map((l) => l.at ?? l.id));
};
// The pages of the job that is running. All of them close with it: a dozen open scenes would leave the graphics chip no time for the next one.
const mine = new AsyncLocalStorage();
// Runs all jobs of a check, or those named on the command line.
export const run = async (name, jobs, bad) => {
  const wanted = process.argv.slice(2);
  await together(
    Object.entries(jobs)
      .filter(([k]) => !wanted.length || wanted.includes(k))
      .map(([k, f]) => async () => {
        const pages = [];
        await mine
          .run(pages, f)
          .catch((e) => bad.push(`${k}: ${e.message.split("\n")[0]}`));
        await Promise.all(pages.map((p) => p.close()));
      }),
  );
  // A name that fits no test must not look like a pass.
  for (const k of wanted)
    if (!jobs[k]) bad.push(`there is no test called "${k}"`);
  finish(name, bad);
};
// The result of a check, each fault once. The note says what could not be tested.
export const finish = (name, faults, note = "") => {
  const bad = [...new Set(faults)].sort();
  console.log(bad.length ? bad.join("\n") : `${name}: all good${note}`);
  process.exitCode = bad.length ? 1 : 0;
};
// Does everything at once, or a few at a time on a slow or busy computer: PAGES=2 node checks/crew.mjs
export const together = async (jobs) => {
  const left = [...jobs];
  await Promise.all(
    Array.from({ length: +process.env.PAGES || left.length }, async () => {
      while (left.length) await left.shift()();
    }),
  );
};
// Runs before the page: frames come from here, and most of them are not drawn.
export const warp = (seed) => {
  let t = 0,
    fast = false,
    mute = false,
    id = 0,
    q = new Map();
  const real = requestAnimationFrame.bind(window),
    now = performance.now.bind(performance),
    tick = (n) => {
      const all = [...q.values()];
      q.clear();
      for (const f of all) f(n);
    };
  performance.now = () => (fast ? t : now());
  window.requestAnimationFrame = (f) => (q.set(++id, f), id);
  window.cancelAnimationFrame = (i) => q.delete(i);
  (function loop() {
    if (!fast) tick(now());
    real(loop);
  })();
  window.skip = (n, each) => {
    if (!fast) t = now();
    fast = mute = true;
    while (n--) {
      tick((t += 1000 / 60));
      each();
    }
    mute = false;
  };
  // One more moment, drawn in full, for a picture.
  window.show = () =>
    new Promise((done) =>
      real(() => {
        tick((t += 1000 / 60));
        real(done);
      }),
    );
  for (const k of ["drawElements", "drawArrays", "drawElementsInstanced"]) {
    const draw = WebGL2RenderingContext.prototype[k];
    WebGL2RenderingContext.prototype[k] = function (...a) {
      if (!mute) draw.apply(this, a);
    };
  }
  Math.random = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
};
