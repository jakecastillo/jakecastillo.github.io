// Pictures of the page: node checks/look.mjs <folder> [desktop|phone|small|WxH] [sections, such as 0,4,8] [wait in ms]
import { mkdirSync } from "node:fs";
import { launch, url } from "./page.mjs";
const [, , out, kind = "desktop", list = "", wait = "5200"] = process.argv,
  touch = { isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  size = {
    desktop: { viewport: { width: 1440, height: 900 } },
    phone: { viewport: { width: 393, height: 760 }, ...touch },
    small: { viewport: { width: 360, height: 640 }, ...touch },
  }[kind] ?? {
    viewport: { width: +kind.split("x")[0], height: +kind.split("x")[1] },
  };
mkdirSync(out, { recursive: true });
const b = await launch(),
  probe = await b.newPage(size);
await probe.goto(url);
await probe.waitForFunction(
  () => window.ready || !document.documentElement.classList.contains("live"),
  null,
  { timeout: 8000 },
);
const n = await probe.evaluate(() => test.secs.length);
console.log(
  kind,
  "sections",
  n,
  "live",
  await probe.evaluate(() =>
    document.documentElement.classList.contains("live"),
  ),
);
await probe.close();
const all = list ? list.split(",").map(Number) : [...Array(n).keys()],
  lanes = 4;
await Promise.all(
  Array.from({ length: lanes }, async (_, k) => {
    const mine = all.filter((_, i) => i % lanes === k);
    if (!mine.length) return;
    const p = await b.newPage(size);
    p.on("pageerror", (e) => console.log("pageerror", e.message));
    p.on(
      "console",
      (m) =>
        m.type() === "error" && console.log("error", m.text().slice(0, 300)),
    );
    await p.goto(url);
    await p.waitForFunction(() => window.ready);
    for (const i of mine) {
      await p.evaluate((i) => test.go(i), i);
      await p.waitForTimeout(+wait);
      await p.screenshot({
        path: `${out}/${kind}-${String(i).padStart(2, "0")}.png`,
      });
    }
    await p.close();
  }),
);
await b.close();
