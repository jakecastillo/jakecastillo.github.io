// The first moments, on a slow processor: what is on screen before the scene, and how one turns into the other.
import { readFileSync } from "node:fs";
import { launch, url, together } from "./page.mjs";
const b = await launch(),
  bad = [],
  desk = { viewport: { width: 1440, height: 860 } },
  phone = {
    viewport: { width: 393, height: 760 },
    isMobile: true,
    hasTouch: true,
  },
  tablet = {
    viewport: { width: 820, height: 1180 },
    isMobile: true,
    hasTouch: true,
  },
  text = ["skips the picture", "text"],
  ways = {
    desktop: [desk],
    laptop: [{ viewport: { width: 1280, height: 640 } }],
    "small window": [{ viewport: { width: 1024, height: 600 } }],
    "large screen": [{ viewport: { width: 1920, height: 1080 } }],
    phone: [phone],
    "small phone": [{ ...phone, viewport: { width: 360, height: 640 } }],
    tablet: [tablet],
    calm: [{ ...desk, reducedMotion: "reduce" }],
    ...Object.fromEntries(
      ["work", "security", "ai-work", "toolkit", "games", "contact"].map(
        (id, i) => [`link to ${id}`, [i % 2 ? phone : desk, `#${id}`]],
      ),
    ),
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
  if (kind === "bare") {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, ...a) {
      return /webgl/.test(t) ? null : get.call(this, t, ...a);
    };
  }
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
          veil: first ? +getComputedStyle(first).opacity : 0,
          name: see(first?.querySelector("b")),
          cube: see(first?.querySelector("svg")),
          words: !!see(document.querySelector("main .lead")),
          ground: cs.getPropertyValue("--g").trim(),
          menu: see(document.querySelector('#panel a[href="#contact"]')),
          sign: window.test?.mode?.().live ? test.words()[0] : null,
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
  let to = url;
  if (kind === "fails") {
    to = "http://page.test/";
    const whole = readFileSync(new URL(url), "utf8"),
      broken = whole.replace(
        '<script type="module">',
        '<script type="module">throw new Error("on purpose");',
      );
    if (broken === whole) say("nothing to break");
    await p.route("**/*", (r) =>
      r.fulfill({ contentType: "text/html; charset=utf-8", body: broken }),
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
    if (!boot.length) say("nothing is shown while the page loads");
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
    if (!hash && options.reducedMotion !== "reduce") {
      const there = l.filter((v) => v.there && v.veil === 1 && v.sign).at(-1);
      if (!there) say("no way from the picture into the scene");
      else {
        const off = Math.hypot(
          there.name[0] - there.sign[0],
          there.name[1] - there.sign[1],
        );
        if (off > 6)
          say(
            `the name is ${Math.round(off)} px off when the scene takes over`,
          );
        if (there.name[2] > options.viewport.width)
          say("the name leaves the screen");
      }
      for (const v of boot)
        if (v.name && v.cube) {
          const [a, c] = [v.name, v.cube];
          if (a[0] < c[2] && c[0] < a[2] && a[1] < c[3] && c[1] < a[3]) {
            say("the blocks lie over the name");
            break;
          }
        }
    }
  }
  if (name === "desktop") {
    // A window that was too short gets the scene back when only its height changes.
    await p.setViewportSize({ width: 1440, height: 400 });
    await p
      .waitForFunction(() => !test.mode().live, null, { timeout: 4000 })
      .catch(() => say("a short window keeps the scene"));
    await p.setViewportSize({ width: 1440, height: 860 });
    await p
      .waitForFunction(() => test.mode().live, null, { timeout: 4000 })
      .catch(() => say("a taller window does not bring the scene back"));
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
// Four at a time: every page has the graphics card and a slowed-down processor to itself, more or less.
process.env.PAGES ??= "4";
await together(
  Object.entries(ways).map(
    ([name, way]) =>
      () =>
        run(name, way).catch((e) =>
          bad.push(`${name}: ${e.message.split("\n")[0]}`),
        ),
  ),
);
await b.close();
console.log(
  bad.length
    ? bad.join("\n")
    : `load: all good (${Object.keys(ways).length} ways to start)`,
);
process.exitCode = bad.length ? 1 : 0;
