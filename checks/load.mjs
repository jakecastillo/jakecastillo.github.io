// The first moments, on a slow processor: what is on screen before the scene, and how one turns into the other.
import { readFileSync } from "node:fs";
import { finish, flat, hand, launch, screens, together, url } from "./page.mjs";
const b = await launch(),
  bad = [],
  desk = { viewport: { width: 1440, height: 860 } },
  { phone } = screens,
  text = ["skips the picture", "text"],
  // The sizes in between are looked at in seam().
  ways = {
    desktop: [desk],
    phone: [phone],
    calm: [{ ...desk, reducedMotion: "reduce" }],
    "link to games": [desk, "#games"],
    "link to security": [phone, "#security"],
    "text only": [desk, "", text, "plain"],
    "high contrast": [{ ...desk, forcedColors: "active" }, "", text],
    "phone on its side": [
      { ...phone, viewport: { width: 760, height: 360 } },
      "",
      text,
    ],
    "no graphics": [desk, "", ["", "text"], "bare"],
    "script fails": [desk, "", ["", "text"], "fails"],
  };
// Notes down every picture the page shows.
const watch = (kind) => {
  if (kind === "plain") localStorage.setItem("plain", "1");
  window.looks = [];
  const see = (e) => {
      if (
        !e?.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        return null;
      const { x, y, right, bottom } = e.getBoundingClientRect();
      return [x, y, right, bottom];
    },
    look = () => {
      const root = document.documentElement,
        first = document.getElementById("first"),
        cs = getComputedStyle(root);
      if (document.querySelector("main"))
        looks.push({
          t: performance.now(),
          boot: root.classList.contains("boot"),
          live: root.classList.contains("live"),
          there: !!first?.classList.contains("there"),
          first: !!see(first),
          name: see(first?.querySelector("b")),
          cube: see(first?.querySelector("svg")),
          words: !!see(document.querySelector("main .lead")),
          ground: cs.getPropertyValue("--g").trim(),
          menu: see(document.querySelector('#panel a[href="#contact"]')),
        });
      requestAnimationFrame(look);
    };
  requestAnimationFrame(look);
};
const run = async (
  name,
  [options, hash = "", [start, end] = ["", "live"], kind],
) => {
  const c = await b.newContext(options),
    p = await c.newPage(),
    say = (t) => bad.push(`${name}: ${t}`),
    s = await c.newCDPSession(p);
  await s.send("Emulation.setCPUThrottlingRate", { rate: 3 });
  await p.addInitScript(watch, kind);
  if (kind === "bare") await p.addInitScript(flat);
  let to = url;
  if (kind === "fails") {
    to = "http://page.test/";
    // Everything is there but the scene, which breaks.
    await p.route("**/*", (r) =>
      r.request().url() === to
        ? r.fulfill({
            contentType: "text/html; charset=utf-8",
            body: readFileSync(new URL(url), "utf8"),
          })
        : r.fulfill({
            contentType: "text/javascript",
            body: /scene\./.test(r.request().url())
              ? 'throw new Error("on purpose");'
              : "",
          }),
    );
  }
  await p.goto(to + hash);
  await p.waitForFunction(
    () => !document.documentElement.classList.contains("boot"),
  );
  if (end === "live") {
    await p.waitForFunction(() => window.ready);
    await p
      .waitForFunction(() => !document.getElementById("first"), null, {
        timeout: 4000,
      })
      .catch(() => say("the picture of the first moment stays"));
  }
  await p.waitForTimeout(500);
  const l = await p.evaluate(() => looks),
    boot = l.filter((v) => v.boot),
    last = l.at(-1);
  if (last.live !== (end === "live"))
    say(`ends as ${last.live ? "scene" : "text"}`);
  if (end === "text" && (last.first || !last.words))
    say("the words are not there");
  if (start) {
    if (boot.length || l.some((v) => v.first)) say(`no longer ${start}`);
  } else {
    // A script that fails at once can be faster than the first picture: then the words are simply there.
    if (!boot.length && kind !== "fails")
      say("nothing is shown while the page loads");
    if (boot.some((v) => v.words)) say("the text page shows through");
    if (boot.some((v) => !v.first)) say("an empty moment");
    if (!hash && boot.some((v) => !v.name)) say("the name is missing at first");
  }
  if (end === "live") {
    // Between the picture and the scene there is always one of the two.
    if (l.some((v) => !v.boot && !v.first && !v.live))
      say("a gap before the scene");
    if (hash && l.some((v) => v.name))
      say("the name flashes up on the way to a topic");
    const grounds = new Set(boot.map((v) => v.ground));
    if (grounds.size > 1) say("the ground changes while loading");
    const [was, is] = await p.evaluate(
      (v) => {
        const e = document.createElement("i");
        document.body.append(e);
        const out = v.map(
          (c) => ((e.style.color = c), getComputedStyle(e).color),
        );
        e.remove();
        return out;
      },
      [boot[0]?.ground ?? "", last.ground],
    );
    if (was !== is) say(`starts on ${was}, belongs on ${is}`);
    if (!options.isMobile && boot.length) {
      const move = Math.max(
        ...l
          .filter((v) => v.menu)
          .map((v) => Math.abs(v.menu[0] - last.menu[0])),
      );
      if (move > 2) say(`the menu moves by ${Math.round(move)} px`);
    }
  }
  if (name === "phone on its side") {
    // The address bar slides away while the visitor reads: nothing may move.
    await p.evaluate(() => scrollTo(0, 700));
    await p.waitForTimeout(200);
    await p.setViewportSize({ width: 760, height: 410 });
    await p.waitForTimeout(500);
    const y = await p.evaluate(() => scrollY);
    if (Math.abs(y - 700) > 1)
      say(`the text jumps to ${y} px with the address bar`);
  }
  await c.close();
};
// The letters themselves, not only their boxes: stops the picture where it hands over, and compares its pixels with those of the scene. Otherwise the name is seen double for a moment.
const seam = async (width, height, touch) => {
  const p = await b.newPage({
    viewport: { width, height },
    ...(touch && hand),
  });
  await p.addInitScript(watch);
  await p.addInitScript(() => {
    const own = Element.prototype.animate;
    Element.prototype.animate = function (...a) {
      if (this.id !== "first") return own.apply(this, a);
      window.held = true;
      return { finished: new Promise(() => {}) };
    };
  });
  await p.goto(url);
  await p.waitForFunction(() => window.held);
  await p.waitForTimeout(1500);
  const say = (t) => bad.push(`${width}x${height}: ${t}`),
    looks = await p.evaluate(() => looks),
    // Before it is on its way into the scene.
    early = looks.filter((v) => v.first && !v.there),
    there = looks.findLast((v) => v.there);
  if (!early.length) say("the picture of the first moment is never seen");
  if (
    early.some(
      ({ name: a, cube: c }) =>
        a && c && a[0] < c[2] && c[0] < a[2] && a[1] < c[3] && c[1] < a[3],
    )
  )
    say("the blocks lie over the name");
  if (!there) say("no way from the picture into the scene");
  else if (!(there.name?.[2] <= width)) say("the name leaves the screen");
  // One line of the name, and the sentence.
  const clips = await p.evaluate(() =>
      ["b", "p"].map((t, i) => {
        const r = document.querySelector(`#first ${t}`).getBoundingClientRect();
        return {
          x: Math.max(0, r.x - 10),
          y: r.y - (i ? 0 : 10),
          width: Math.min(r.width + 24, innerWidth - Math.max(0, r.x - 10)),
          height: i
            ? r.height
            : parseFloat(
                getComputedStyle(document.querySelector("#first b")).fontSize,
              ) *
                0.95 +
              10,
        };
      }),
    ),
    shots = async () => {
      const out = [];
      for (const clip of clips)
        out.push((await p.screenshot({ clip })).toString("base64"));
      return out;
    },
    before = await shots();
  await p.evaluate(() => document.getElementById("first").remove());
  await p.waitForTimeout(300);
  const solid = await shots(),
    ink = (shot) =>
      p.evaluate(async (d) => {
        const im = new Image();
        im.src = `data:image/png;base64,${d}`;
        await im.decode();
        const c = new OffscreenCanvas(im.width, im.height).getContext("2d");
        c.drawImage(im, 0, 0);
        const a = c.getImageData(0, 0, im.width, im.height).data,
          at = [1e9, 1e9, -1, -1];
        for (let i = 0; i < a.length; i += 4)
          if (Math.min(a[i], a[i + 1], a[i + 2]) > 200) {
            const x = (i / 4) % im.width,
              y = Math.floor(i / 4 / im.width);
            at[0] = Math.min(at[0], x);
            at[1] = Math.min(at[1], y);
            at[2] = Math.max(at[2], x);
            at[3] = Math.max(at[3], y);
          }
        return at;
      }, shot);
  for (const [i, what] of ["name", "sentence"].entries()) {
    const [f, s] = [await ink(before[i]), await ink(solid[i])],
      off = Math.max(...f.map((v, k) => Math.abs(v - s[k])));
    if (off > 3)
      say(`the ${what} is seen double, ${off} px apart (${f} and ${s})`);
  }
  await p.close();
};
// Four at a time: every page has the graphics card and a slowed-down processor to itself, more or less.
process.env.PAGES ??= "4";
await together([
  ...[
    [1000, 620],
    [1024, 600],
    [1280, 640],
    [1440, 860],
    [1920, 1080],
    [820, 1180, true],
    [393, 760, true],
    [360, 640, true],
  ].map(
    (v) => () =>
      seam(...v).catch((e) => bad.push(`${v}: ${e.message.split("\n")[0]}`)),
  ),
  ...Object.entries(ways).map(
    ([name, way]) =>
      () =>
        run(name, way).catch((e) =>
          bad.push(`${name}: ${e.message.split("\n")[0]}`),
        ),
  ),
]);
await b.close();
finish("load", bad, ` (${Object.keys(ways).length} ways to start)`);
