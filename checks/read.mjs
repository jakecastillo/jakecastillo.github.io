// Can it be read? Compares every piece of text with the pixels really behind it, while a build falls and once it stands. Then checks headings against their ground.
import {
  comes,
  finish,
  launch,
  rulers,
  screens,
  together,
  visit,
} from "./page.mjs";
const b = await launch(),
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
  // Most pixels share a few colours.
  const known = {};
  return items.map((i) => {
    const d = g.getImageData(
        Math.max(0, i.x * k),
        Math.max(0, i.y * k),
        Math.max(1, i.w * k),
        Math.max(1, i.h * k),
      ).data,
      v = [];
    for (let q = 0; q < d.length; q += 4)
      v.push(
        (known[[...i.c, d[q], d[q + 1], d[q + 2]]] ??= window.contrast(
          i.c,
          d.subarray(q, q + 3),
        )),
      );
    v.sort((a, b) => a - b);
    // One pixel in two hundred may be dust.
    return { ...i, m: v[Math.floor(v.length / 200)] };
  });
};
const look = async (p, where) => {
  // Words still fading in are not to be read yet, and their board may not be in the picture taken a moment later.
  if (!(await comes(p, () => test.shown(), null, 3000)))
    bad.push(`${where}: the words do not come up`);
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
  ["desktop", "phone"].flatMap((screen) =>
    Array.from({ length: lanes }, (_, k) => async () => {
      const p = await visit(b, screens[screen], (e) =>
        bad.push(`${screen}: ${e}`),
      );
      await p.evaluate(rulers);
      // The first picture has the same words, and they would count as the ground.
      await p.waitForFunction(() => !document.getElementById("first"));
      const all = await p.evaluate(() => test.ids());
      for (const i of all.filter((_, n) => n % lanes === k)) {
        await p.evaluate((i) => test.go(i), i);
        await p.waitForTimeout(1150);
        await look(p, `${screen} ${i} moving`);
        await p.waitForFunction(() => test.settled(), null, { timeout: 12000 });
        await p.waitForTimeout(700);
        const stacks = i === "toolkit" && screen === "desktop",
          // Its button changes colour, and that must not happen between the reading and the picture.
          group = async (g) => {
            if (
              !(await comes(
                p,
                (g) => test.leaf().open === g && test.leaf().there === 1,
                g,
              ))
            )
              bad.push(`no names beside group ${g + 1}`);
          };
        // The first group of the toolkit opens about now.
        if (stacks) await group(0);
        await look(p, `${screen} ${i} built`);
        // The names of the last group stand on the other side, on other light.
        if (stacks) {
          await p.locator("[data-shelf]").last().click();
          await group(6);
          await look(p, `${screen} ${i}, last group`);
        }
        const head = await p.evaluate(() => {
          const rgb = (h) =>
              [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)),
            { lay, c } = test.goal.s;
          return Math.min(
            ...[c.g, c.f].map((h) => window.contrast(rgb(lay.ink), rgb(h))),
          );
        });
        if (!(head >= 3))
          bad.push(`${screen} ${i}: heading ${head.toFixed(2)}`);
        for (let n = 1; n < (await p.evaluate((i) => test.steps(i), i)); n++) {
          const was = await p.evaluateHandle(() => test.sign().letters);
          await p.evaluate(([i, n]) => test.go(i, n), [i, n]);
          await p.waitForTimeout(650);
          if (!(await p.evaluate((was) => test.sign().letters === was, was)))
            bad.push(`${screen} ${i}, step ${n}: the heading is set again`);
          await look(p, `${screen} ${i}, step ${n}`);
        }
      }
      await p.close();
    }),
  ),
);
await b.close();
console.log(
  `${n} text checks, worst ${worst.m.toFixed(2)} "${worst.t}" (${worst.where})`,
);
finish("read", bad);
