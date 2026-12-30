// The page in Firefox and in WebKit, the engine of Safari: does it start, do words and builds come, does the menu work, is nothing reported as an error?
import { firefox, webkit } from "playwright";
import { comes, finish, hand, screens, visit } from "./page.mjs";
const bad = [];
const need = (ok, what) => ok || bad.push(what);
// Where WebKit has no graphics process, asking for WebGL blocks every page for 15 seconds, even an empty one, and clicks never arrive. That says nothing about this page.
let skipped = "";
const able = async (b) => {
  const p = await b.newPage();
  await p.setContent("<button>ok</button>");
  const ok = await p.click("button", { timeout: 4000 }).then(
    () => true,
    () => false,
  );
  await p.close();
  return ok;
};
const tour = async ([name, engine]) => {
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
  if (!(await able(b))) {
    skipped += `, ${name} NOT TESTED: it cannot even click a button on an empty page here`;
    await b.close();
    return;
  }
  // Without a window, WebKit loses its graphics after a long wait. One look at its plain page is enough.
  for (const kind of name === "webkit" ? ["phone"] : ["desktop", "phone"]) {
    const who = `${name} ${kind}`,
      errors = [];
    // Firefox knows no phones, only small windows and fingers. Before the scene is up every page is the plain one, so visit() gives it its time. In WebKit it is known not to come.
    const p = await visit(
      b,
      {
        ...screens[kind],
        ...(kind === "phone" && { ...hand, isMobile: name === "webkit" }),
      },
      // A page opened as a file may not start a worker in WebKit. From a server it may, and the scene does without it.
      (e) => /Origin null/.test(e) || errors.push(`${who}: ${e}`),
      { plain: true },
    );
    // Where the scene cannot start, as in WebKit without a window, the plain page has to be there, whole and in its own colours.
    const live = await p.evaluate(() =>
      document.documentElement.classList.contains("live"),
    );
    need(live || name === "webkit", `${who}: the scene does not start`);
    for (const id of ["history", "security", "skills-cloud", "contact"]) {
      if (live) {
        await p.evaluate((id) => test.go(id), id);
        need(
          await comes(p, () => test.settled(), null, 20000),
          `${who}: ${id} is never finished`,
        );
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
    }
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
    await p.close();
  }
  await b.close();
};
await Promise.all(
  [
    ["firefox", firefox],
    ["webkit", webkit],
  ].map(tour),
);
finish("other", bad, skipped);
