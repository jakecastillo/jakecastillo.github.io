// node read.mjs <desktop|phone> '[[section,progress],...]'  Worst contrast between each piece of text and the pixels really behind it, at rest and while a build is flying.
import { writeFileSync } from "node:fs";
import { launch, url } from "./page.mjs";
// One stop per build: [section, how far through it].
const EVERY =
  "[[1,0.4],[2,0.4],[3,0.4],[4,0.2],[4,0.8],[5,0.6],[6,0.15],[6,0.5],[6,0.85],[7,0.9],[0,0]]";
const [, , kind = "desktop", stops = EVERY] = process.argv,
  phone = kind === "phone",
  b = await launch();
const p = await b.newPage(
  phone
    ? { viewport: { width: 393, height: 851 }, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 } },
);
p.on("pageerror", (e) => console.log("pageerror", e.message));
await p.goto(url);
await p.waitForFunction(() => window.ready);
await p.evaluate(() => document.fonts.ready);
const measure = async (where) => {
  await p.evaluate(() => {
    window.hold = true;
    return new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
  });
  const items = await p.evaluate(() => {
    const rg = document.createRange(),
      out = [];
    for (const e of document.querySelectorAll(
      "header>a,nav a,#behind div,main h1,main h2:not(.sr),main p,main .row a,main summary,main li b,main li span,#tools li,details li",
    )) {
      let o = 1,
        v = true;
      for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
        const c = getComputedStyle(n);
        o *= +c.opacity;
        if (c.visibility === "hidden" || c.display === "none") v = false;
      }
      if (!v || o < 0.9 || !e.checkVisibility()) continue;
      const ws = [...e.querySelectorAll("[data-word]")].map((w) =>
        w.getBoundingClientRect(),
      );
      rg.selectNodeContents(e);
      const r = ws.length
          ? new DOMRect(
              Math.min(...ws.map((q) => q.left)),
              Math.min(...ws.map((q) => q.top)),
              Math.max(...ws.map((q) => q.right)) -
                Math.min(...ws.map((q) => q.left)),
              Math.max(...ws.map((q) => q.bottom)) -
                Math.min(...ws.map((q) => q.top)),
            )
          : rg.getBoundingClientRect(),
        c = getComputedStyle(e);
      if (r.width < 3 || r.top < 0 || r.bottom > innerHeight) continue;
      out.push({
        t: e.textContent.trim().slice(0, 28),
        x: r.x,
        y: r.y,
        w: r.width,
        h: r.height,
        c: c.color.match(/[\d.]+/g).map(Number),
        big: parseFloat(c.fontSize) >= 24,
      });
    }
    return out;
  });
  await p
    .addStyleTag({
      content:
        "#hide,main *,header *,#behind *{color:transparent!important;text-decoration-color:transparent!important;transition:none!important}ol i,#snd,#tag{visibility:hidden!important}",
    })
    .then((h) => (measure.h = h));
  const png = (await p.screenshot()).toString("base64");
  await measure.h.evaluate((n) => {
    n.remove();
    window.hold = false;
  });
  const res = await p.evaluate(
    async ([png, items]) => {
      const im = await createImageBitmap(
          await (await fetch("data:image/png;base64," + png)).blob(),
        ),
        c = new OffscreenCanvas(im.width, im.height),
        g = c.getContext("2d");
      g.drawImage(im, 0, 0);
      const l = (r, g, b) => {
        const f = (v) =>
          (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      return items.map((i) => {
        const d = g.getImageData(
            Math.max(0, i.x),
            Math.max(0, i.y),
            Math.max(1, Math.min(i.w, im.width - i.x)),
            Math.max(1, i.h),
          ).data,
          T = l(...i.c);
        let m = 99;
        for (let k = 0; k < d.length; k += 4) {
          const B = l(d[k], d[k + 1], d[k + 2]),
            r = (Math.max(T, B) + 0.05) / (Math.min(T, B) + 0.05);
          if (r < m) m = r;
        }
        return { ...i, m };
      });
    },
    [png, items],
  );
  n += res.length;
  for (const r of res) {
    if (r.m < worst.m) worst = { m: r.m, t: r.t, where };
    if (r.m < (r.big ? 3 : 4.5)) {
      console.log(kind, "LOW", where, JSON.stringify(r.t), r.m.toFixed(2));
      saveFrame(png, where);
    }
  }
};
const saveFrame = (png, w) =>
  writeFileSync(
    `dist/low-${kind}-${w.replace(/\W+/g, "_")}.png`,
    Buffer.from(png, "base64"),
  );
let worst = { m: 99 },
  n = 0;
const settle = () =>
  p.waitForFunction(() => test.S.T === test.goal.T && !test.busy(), null, {
    timeout: 12000,
  });
for (const [i, q] of JSON.parse(stops)) {
  await p.evaluate(([i, q]) => test.go(i, q), [i, q]);
  await p.waitForTimeout(1050);
  await measure(`${i}@${q} falling`);
  await p.waitForTimeout(500);
  await measure(`${i}@${q} flying`);
  await settle();
  await p.waitForTimeout(900);
  await measure(`${i}@${q} built`);
}
console.log(
  kind,
  n,
  "text checks, worst",
  worst.m.toFixed(2),
  JSON.stringify(worst.t),
  worst.where,
);
await b.close();
