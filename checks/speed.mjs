// Frame times and start-up, on a computer and on a phone slowed down four times. Run it on its own: anything else using the GPU skews it.
import { finish, launch, screens, visit } from "./page.mjs";
const b = await launch(),
  bad = [];
for (const [name, options, rate] of [
  ["desktop", screens.desktop, 1],
  ["phone, 4x slower", { ...screens.phone, deviceScaleFactor: 2 }, 4],
]) {
  let t;
  const p = await visit(b, options, (e) => bad.push(`${name}: ${e}`), {
      before: async (p) => {
        const c = await p.context().newCDPSession(p);
        await c.send("Emulation.setCPUThrottlingRate", { rate });
        t = Date.now();
      },
    }),
    start = Date.now() - t;
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    window.ts = [];
    const f = (t) => (ts.push(t), requestAnimationFrame(f));
    requestAnimationFrame(f);
  });
  for (const i of ["work", "ai-work", "lead-work", "skills-ai", "cars"]) {
    await p.evaluate((i) => test.go(i), i);
    await p.waitForTimeout(4200);
  }
  const { p95, worst } = await p.evaluate(() => {
    const d = ts
      .slice(1)
      .map((v, i) => v - ts[i])
      .sort((a, b) => a - b);
    return {
      p95: +d[Math.floor(d.length * 0.95)].toFixed(1),
      worst: +d.at(-1).toFixed(0),
    };
  });
  console.log(
    `${name}: ready after ${start} ms, 1 frame in 20 takes ${p95} ms, the longest ${worst} ms`,
  );
  if (p95 > (rate > 1 ? 40 : 22))
    bad.push(`${name}: 1 frame in 20 takes ${p95} ms`);
  if (worst > (rate > 1 ? 260 : 90))
    bad.push(`${name}: a frame takes ${worst} ms`);
  await p.close();
}
await b.close();
finish("speed", bad);
