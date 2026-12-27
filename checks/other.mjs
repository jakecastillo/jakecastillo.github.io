// The page in Firefox and in WebKit, the engine of Safari: does it start, do words and builds come, does the menu work, is nothing reported as an error?
//   node checks/other.mjs [folder for pictures]
import { mkdirSync } from "node:fs";
import { firefox, webkit } from "playwright";
import { url } from "./page.mjs";
const out = process.argv[2];
if (out) mkdirSync(out, { recursive: true });
const bad = [],
  phone = { width: 393, height: 760 },
  desk = { width: 1440, height: 900 };
const need = (ok, what) => ok || bad.push(what);
const visit = async ([name, engine]) => {
  const b = await engine.launch(
    // Without a window, Firefox draws on the processor unless it is told not to.
    name === "firefox"
      ? {
          firefoxUserPrefs: {
            "webgl.force-enabled": true,
            "layers.acceleration.force-enabled": true,
            "gfx.webrender.all": true,
            "webgl.disable-angle": false,
          },
        }
      : {},
  );
  // Without a window, WebKit loses its graphics after a long wait. One look at its plain page is enough.
  for (const [kind, viewport] of name === "webkit"
    ? [["phone", phone]]
    : [
        ["desktop", desk],
        ["phone", phone],
      ]) {
    const who = `${name} ${kind}`,
      p = await b.newPage({
        viewport,
        ...(kind === "phone" ? { hasTouch: true } : {}),
        ...(kind === "phone" && name === "webkit" ? { isMobile: true } : {}),
      });
    const errors = [];
    p.on("pageerror", (e) => errors.push(`${who}: ${e.message}`));
    p.on(
      "console",
      (m) =>
        m.type() === "error" &&
        errors.push(`${who}: ${m.text().slice(0, 200)}`),
    );
    await p.goto(url);
    // Before the scene is up every page is the plain one, so give it its time. In WebKit it is known not to come.
    await p
      .waitForFunction(() => window.ready, null, {
        timeout: name === "webkit" ? 6000 : 20000,
      })
      .catch(() => {});
    // Where the scene cannot start, as in WebKit without a window, the plain page has to be there, whole and in its own colours.
    const live = await p.evaluate(() =>
      document.documentElement.classList.contains("live"),
    );
    need(live || name === "webkit", `${who}: the scene does not start`);
    let fps = 0;
    for (const id of ["history", "security", "skills-cloud", "contact"]) {
      if (live) {
        await p.evaluate((id) => test.go(id), id);
        await p
          .waitForFunction(() => test.settled(), null, { timeout: 20000 })
          .catch(() => bad.push(`${who}: ${id} is never finished`));
        await p.waitForTimeout(500);
        // It may have become the plain page on the way, on a computer that is too slow.
        if (
          await p.evaluate(() =>
            document.documentElement.classList.contains("live"),
          )
        )
          need(
            await p.evaluate((id) => test.shows(id), id),
            `${who}: ${id} does not show its words`,
          );
      } else {
        await p.evaluate(
          (id) => document.getElementById(id).scrollIntoView(),
          id,
        );
        need(
          await p.evaluate((id) => {
            const e = document.querySelector(`#${id} h2`),
              c = getComputedStyle(e);
            return (
              e.getBoundingClientRect().height > 10 &&
              c.color !== "rgba(0, 0, 0, 0)" &&
              c.visibility === "visible"
            );
          }, id),
          `${who}: ${id} is missing on the plain page`,
        );
      }
      if (out && live)
        await p.screenshot({ path: `${out}/${name}-${kind}-${id}.png` });
    }
    if (live)
      fps = await p.evaluate(
        () =>
          new Promise((done) => {
            let n = 0;
            const t0 = performance.now(),
              f = (t) => (
                ++n,
                t - t0 < 2000 ? requestAnimationFrame(f) : done(n / 2)
              );
            requestAnimationFrame(f);
          }),
      );
    if (kind === "phone") {
      await p.click("#menu");
      need(
        await p.locator("#panel nav").isVisible(),
        `${who}: the menu does not open`,
      );
      await p.click('#panel a[href="#skills"]');
      await p.waitForTimeout(600);
      need(
        !(await p.locator("#panel nav").isVisible()),
        `${who}: the menu stays open`,
      );
    }
    const wide = await p.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    need(wide <= 1, `${who}: ${wide} px wider than the screen`);
    if (live) bad.push(...errors);
    console.log(
      who,
      live
        ? `with the scene, ${fps | 0} fps`
        : `plain page (${errors[0]?.slice(who.length + 2, 90) ?? "no reason given"})`,
    );
    await p.close();
  }
  await b.close();
};
await Promise.all(
  [
    ["firefox", firefox],
    ["webkit", webkit],
  ].map(visit),
);
console.log(bad.length ? bad.join("\n") : "other: all good");
process.exitCode = bad.length ? 1 : 0;
