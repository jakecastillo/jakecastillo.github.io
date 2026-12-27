// Frame times and start-up, on a computer and on a phone slowed down four times. Run it on its own: anything else using the GPU skews it.
import { launch, url } from "./page.mjs";
const b = await launch(),
  bad = [];
for (const [name, options, slow] of [
  ["desktop", { viewport: { width: 1440, height: 900 } }, 1],
  [
    "phone, 4x slower",
    {
      viewport: { width: 393, height: 760 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    },
    4,
  ],
]) {
  const p = await b.newPage(options),
    c = await p.context().newCDPSession(p);
  await c.send("Emulation.setCPUThrottlingRate", { rate: slow });
  const t = Date.now();
  await p.goto(url);
  await p.waitForFunction(() => window.ready);
  const start = Date.now() - t;
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    window.ts = [];
    window.long = [];
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => long.push(Math.round(e.duration))),
    ).observe({ entryTypes: ["longtask"] });
    const f = (t) => (ts.push(t), requestAnimationFrame(f));
    requestAnimationFrame(f);
  });
  for (const i of ["work", "ai-work", "lead-work", "skills-ai", "cars"]) {
    await p.evaluate((i) => test.go(i), i);
    await p.waitForTimeout(4200);
  }
  const r = await p.evaluate(() => {
    const d = ts
        .slice(1)
        .map((v, i) => v - ts[i])
        .sort((a, b) => a - b),
      q = (k) => +d[Math.floor(d.length * k)].toFixed(1);
    return {
      fps: Math.round((1000 * d.length) / (ts.at(-1) - ts[0])),
      typical: q(0.5),
      p95: q(0.95),
      p99: q(0.99),
      worst: +d.at(-1).toFixed(0),
      long: long.sort((a, b) => b - a).slice(0, 6),
      draws: test.info(),
    };
  });
  console.log(name, `ready after ${start} ms`, JSON.stringify(r));
  if (r.p95 > (slow > 1 ? 40 : 22))
    bad.push(`${name}: 1 frame in 20 takes ${r.p95} ms`);
  if (r.worst > (slow > 1 ? 260 : 90))
    bad.push(`${name}: a frame takes ${r.worst} ms`);
  await p.close();
}
await b.close();
console.log(bad.length ? bad.join("\n") : "speed: all good");
process.exitCode = bad.length ? 1 : 0;
