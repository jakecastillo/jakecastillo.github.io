// Can it be read? Compares every piece of text with the pixels really behind it, while a build falls and once it stands. Then checks headings against their ground.
import { launch, together, url } from "./page.mjs";
const touch = { isMobile: true, hasTouch: true },
  b = await launch(),
  bad = [],
  worst = { m: 99 };
let n = 0;
const items = () => {
  const range = document.createRange(),
    out = [];
  for (const e of document.querySelectorAll(
    "header a, header button, .on .now:not(h1, h2), .on .now :is(p, li, h3, a, button), #flank .on",
  )) {
    if (
      !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
      !e.textContent.trim() ||
      // Links and buttons inside have a colour of their own and are looked at one by one.
      ![...e.childNodes].some((c) => c.nodeType === 3 && c.data.trim())
    )
      continue;
    const c = getComputedStyle(e),
      // Only the letters: a logo between them has a ground of its own.
      words = document.createTreeWalker(e, NodeFilter.SHOW_TEXT),
      rects = [];
    while (words.nextNode()) {
      const { currentNode: t } = words;
      if (
        !t.data.trim() ||
        t.parentElement.closest("a, button, li, h3, p, #flank .on") !== e
      )
        continue;
      // Without the spaces at either end: the edge of a logo may reach into them.
      range.setStart(t, t.data.search(/\S/));
      range.setEnd(t, t.data.trimEnd().length);
      rects.push(...range.getClientRects());
    }
    for (const r of rects) {
      if (r.width < 3) continue;
      out.push({
        t: e.textContent.trim().slice(0, 30),
        x: r.x,
        y: r.y + r.height * 0.15,
        w: r.width,
        h: r.height * 0.7,
        c: c.color.match(/[\d.]+/g).map(Number),
        size: r.height,
        off: r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight,
      });
    }
  }
  return out;
};
const compare = async ([png, items]) => {
  const im = await createImageBitmap(
      await (await fetch("data:image/png;base64," + png)).blob(),
    ),
    k = im.width / innerWidth,
    g = new OffscreenCanvas(im.width, im.height).getContext("2d");
  g.drawImage(im, 0, 0);
  const lum = (r, g, b) => {
    const f = (v) =>
      (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  return items.map((i) => {
    const d = g.getImageData(
        Math.max(0, i.x * k),
        Math.max(0, i.y * k),
        Math.max(1, i.w * k),
        Math.max(1, i.h * k),
      ).data,
      T = lum(...i.c),
      v = [];
    for (let q = 0; q < d.length; q += 4) {
      const B = lum(d[q], d[q + 1], d[q + 2]);
      v.push((Math.max(T, B) + 0.05) / (Math.min(T, B) + 0.05));
    }
    v.sort((a, b) => a - b);
    // One pixel in two hundred may be dust.
    return { ...i, m: v[Math.floor(v.length / 200)] };
  });
};
const look = async (p, where) => {
  // Words still fading in are not to be read yet, and their board may not be in the picture taken a moment later.
  await p
    .waitForFunction(() => test.shown(), null, { timeout: 3000 })
    .catch(() => bad.push(`${where}: the words do not come up`));
  const list = await p.evaluate(items),
    css = await p.addStyleTag({
      content:
        "header *,.copy .bit,.copy .bit *{color:transparent!important;text-decoration-color:transparent!important;transition:none!important}.copy img{visibility:hidden}",
    }),
    png = (await p.screenshot()).toString("base64");
  await css.evaluate((e) => e.remove());
  for (const r of await p.evaluate(compare, [png, list])) {
    n++;
    if (r.m < worst.m) Object.assign(worst, { m: r.m, t: r.t, where });
    if (r.m < 4.5) bad.push(`${where}: "${r.t}" ${r.m.toFixed(2)}`);
    if (r.off) bad.push(`${where}: "${r.t}" is cut off`);
  }
};
const lanes = 3;
await together(
  [
    ["desktop", { viewport: { width: 1440, height: 900 } }],
    ["phone", { viewport: { width: 393, height: 760 }, ...touch }],
  ].flatMap(([screen, options]) =>
    Array.from({ length: lanes }, (_, k) => async () => {
      const p = await b.newPage(options);
      p.on("pageerror", (e) => bad.push(`${screen}: ${e.message}`));
      await p.goto(url);
      await p.waitForFunction(() => window.ready);
      const all = await p.evaluate(() => test.ids());
      for (const i of all.filter((_, n) => n % lanes === k)) {
        await p.evaluate((i) => test.go(i), i);
        await p.waitForTimeout(1150);
        await look(p, `${screen} ${i} moving`);
        await p.waitForFunction(() => test.settled(), null, { timeout: 12000 });
        await p.waitForTimeout(700);
        // The first group of the toolkit opens about now. Its button changes colour, and that must not happen between the reading and the picture.
        if (i === "toolkit" && screen === "desktop")
          await p
            .waitForFunction(() => test.leaf().there === 1, null, {
              timeout: 3000,
            })
            .catch(() => bad.push("no group of the toolkit opens"));
        await look(p, `${screen} ${i} built`);
        // The names of every group beside its blocks.
        for (let g = 0; g < 7 && i === "toolkit" && screen === "desktop"; g++) {
          await p.locator("[data-shelf]").nth(g).click();
          await p
            .waitForFunction(() => test.leaf().there === 1, null, {
              timeout: 3000,
            })
            .catch(() => bad.push(`no names beside group ${g + 1}`));
          const was = n;
          await look(p, `${screen} ${i}, group ${g + 1}`);
          if (n < was + 10) bad.push(`the names of group ${g + 1} are missing`);
        }
        const head = await p.evaluate(() => {
          const L = (h) => {
              const [r, g, b] = [1, 3, 5]
                .map((k) => parseInt(h.slice(k, k + 2), 16) / 255)
                .map((v) =>
                  v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
                );
              return 0.2126 * r + 0.7152 * g + 0.0722 * b;
            },
            { ink } = test.goal.s.lay,
            { g, f } = test.goal.s.c;
          return Math.min(
            ...[g, f].map(
              (h) =>
                (Math.max(L(ink), L(h)) + 0.05) /
                (Math.min(L(ink), L(h)) + 0.05),
            ),
          );
        });
        for (let n = 1; n < (await p.evaluate((i) => test.steps(i), i)); n++) {
          const was = await p.evaluateHandle(() => test.sign().letters);
          await p.evaluate(([i, n]) => test.go(i, n), [i, n]);
          await p.waitForTimeout(650);
          if (!(await p.evaluate((was) => test.sign().letters === was, was)))
            bad.push(`${screen} ${i}, step ${n}: the heading is set again`);
          await look(p, `${screen} ${i}, step ${n}`);
        }
        if (head < 3) bad.push(`${screen} ${i}: heading ${head.toFixed(2)}`);
      }
      await p.close();
    }),
  ),
);
await b.close();
console.log(
  `${n} text checks, worst ${worst.m.toFixed(2)} "${worst.t}" (${worst.where})`,
);
console.log(bad.length ? bad.sort().slice(0, 40).join("\n") : "read: all good");
process.exitCode = bad.length ? 1 : 0;
