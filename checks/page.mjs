// Shared by the checks: a browser that uses the real GPU, and the address of the built page.
import { chromium } from "playwright";

export const url = new URL("../dist/index.html", import.meta.url).href;
export const launch = () =>
  chromium.launch({
    args:
      process.platform === "darwin"
        ? ["--use-angle=metal", "--enable-gpu"]
        : ["--enable-gpu"],
  });
// Tells about everything that goes wrong in a page. A robot that fails at its work says so on the console only.
export const listen = (p, say) => {
  p.on("pageerror", (e) => say(e.message));
  p.on("console", (m) => m.type() === "error" && say(m.text().slice(0, 200)));
};
// The result of a check, each fault once.
export const finish = (name, faults) => {
  const bad = [...new Set(faults)].sort();
  console.log(bad.length ? bad.join("\n") : `${name}: all good`);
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
