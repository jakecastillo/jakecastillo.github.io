// Pictures of the page: node checks/look.mjs <folder> [desktop|phone|small|WxH] [sections, such as top,work,ai] [wait in ms]
import { mkdirSync } from "node:fs";
import { hand, launch, screens, visit } from "./page.mjs";
const [, , out, kind = "desktop", list = "", wait = "5200"] = process.argv,
  [width, height] = kind.split("x").map(Number),
  size = {
    desktop: screens.desktop,
    phone: { ...screens.phone, deviceScaleFactor: 2 },
    small: {
      viewport: { width: 360, height: 640 },
      ...hand,
      deviceScaleFactor: 2,
    },
  }[kind] ?? { viewport: { width, height } },
  say = (t) => console.log("error", t),
  b = await launch(),
  probe = await visit(b, size, say),
  n = await probe.evaluate(() => test.ids()),
  all = list ? list.split(",") : n,
  lanes = 4;
await probe.close();
mkdirSync(out, { recursive: true });
await Promise.all(
  Array.from({ length: lanes }, async (_, k) => {
    const mine = all.filter((_, i) => i % lanes === k);
    if (!mine.length) return;
    const p = await visit(b, size, say);
    for (const i of mine) {
      await p.evaluate((i) => test.go(i), i);
      await p.waitForTimeout(+wait);
      await p.screenshot({
        path: `${out}/${kind}-${String(n.indexOf(i)).padStart(2, "0")}-${i}.png`,
      });
    }
  }),
);
await b.close();
