// The page's life outside a tidy first visit: reloading, going back, rotating, printing, losing the graphics, and browsers that cannot show the scene.
import { launch, url } from "./page.mjs";
const touch = { isMobile: true, hasTouch: true },
  desk = { viewport: { width: 1280, height: 800 } },
  hand = { viewport: { width: 393, height: 760 }, ...touch },
  b = await launch(),
  bad = [];
const need = (ok, what) => {
  if (!ok) bad.push(what);
};
const open = async (options, before) => {
  const p = await (await b.newContext(options)).newPage();
  p.on("pageerror", (e) =>
    bad.push(`error: ${e.stack.replace(/file:\S+html/g, "").slice(0, 300)}`),
  );
  if (before) await before(p);
  await p.goto(url);
  await p
    .waitForFunction(() => window.ready, null, { timeout: 8000 })
    .catch(() => {});
  return p;
};
const go = async (p, i) => {
  await p.evaluate((i) => test.go(i), i);
  await p.waitForTimeout(500);
};
const at = (p) => p.evaluate(() => test.here().i);
const still = async (p, i, what) => {
  await p.waitForTimeout(700);
  const now = await at(p);
  need(now === i, `${what}: section ${i} became ${now}`);
};
const jobs = {
  // Searching the page has to bring up the section the words are in, with the words visible.
  async find() {
    const p = await open(desk);
    for (const words of [
      "Fujifilm",
      "external vendors",
      "Kubernetes",
      "GR86",
      "Sound Voltex",
      "Python",
      "authoring shared",
      "Complex systems",
    ]) {
      const [found, shown] = await p.evaluate(async (words) => {
        getSelection().removeAllRanges();
        find(words, false, false, true);
        const at = getSelection().anchorNode?.parentElement.closest("section");
        // How fast the words come up is for fast.mjs to say.
        for (let k = 0; k < 30; k++) {
          await new Promise((r) => setTimeout(r, 100));
          if (
            k > 5 &&
            test.goal.s.el === at &&
            +getComputedStyle(test.goal.s.copy).opacity > 0.9
          )
            break;
        }
        return [
          test.secs.findIndex((s) => s.el === at),
          +getComputedStyle(test.goal.s.copy).opacity > 0.9
            ? test.goal.s.i
            : -1,
        ];
      }, words);
      need(
        found >= 0 && found === shown,
        `searching "${words}": it is in section ${found}, the page shows ${shown}`,
      );
    }
    // Every way of leaving a sign keeps the page as long as it was, and Contact readable at the end of it.
    const q = await open({ viewport: { width: 1440, height: 900 } });
    let tall = 0;
    for (const ms of [620, 740])
      for (let i = 17; i < 25; i++) {
        await q.evaluate((i) => test.go(i), i);
        await q.waitForTimeout(ms);
        tall = Math.max(
          tall,
          await q.evaluate(() => document.documentElement.scrollHeight),
        );
      }
    need(tall <= 32 * 900 + 2, `the page grows to ${tall} px`);
    await q.evaluate(() => scrollTo(0, 1e6));
    await q.waitForTimeout(900);
    need(
      await q.evaluate(() => {
        const r = document
          .querySelector("#contact .mail a")
          .getBoundingClientRect();
        return r.top > 0 && r.bottom < innerHeight;
      }),
      "the end of the page does not show the email address",
    );
  },
  // Errors of other scripts leave the scene alone; its own lead to the plain page, with a way back.
  async errors() {
    const p = await (await b.newContext(desk)).newPage();
    await p.goto(url);
    await p.waitForFunction(() => window.ready);
    await go(p, 7);
    await p.evaluate(() => {
      const s = document.createElement("script");
      s.textContent = "someoneElsesFunction()";
      document.body.append(s);
    });
    await p.waitForTimeout(300);
    need(
      await p.evaluate(() => test.mode().live),
      "an error in another script removes the scene",
    );
    await p.evaluate(() => {
      window.keep = test.crew.update;
      test.crew.update = () => {
        throw new Error("on purpose");
      };
    });
    await p.waitForTimeout(300);
    need(
      !(await p.evaluate(() => test.mode().live)) &&
        (await p.locator("#plain").isVisible()),
      "an error in the scene leaves no plain page or no way back",
    );
    await p.evaluate(() => (test.crew.update = keep));
    await p.click("#plain");
    await still(p, 7, "back after an error");
    need(
      await p.evaluate(() => test.mode().live),
      "the scene cannot be switched on again after an error",
    );
  },
  // Knocking things over while a robot has the full stop must not cost the heading its full stop.
  async stop() {
    const p = await open(desk);
    await go(p, 9);
    await p.waitForFunction(() => test.S.T === test.goal.T && !test.busy());
    await p.evaluate(() => {
      const m = test.crew.all.find((m) => !m.hidden && !m.on);
      test.crew.stop(m);
      m.job = test.crew.fetch(m, test.sign());
    });
    await p.waitForTimeout(500);
    need(
      await p.evaluate(() => test.sign().letters.at(-1).held),
      "the robot does not fetch the full stop",
    );
    await p.evaluate(() => test.kick());
    await p.waitForTimeout(900);
    need(
      !(await p.evaluate(() => test.sign().letters.at(-1).held)),
      "the full stop stays on the floor",
    );
    // Text only in the middle of a rebuild must not leave anybody with empty hands in the air.
    await go(p, 10);
    await p.waitForTimeout(1500);
    await p.click("#plain");
    await p.click("#plain");
    await p.waitForTimeout(1500);
    need(
      await p.evaluate(() =>
        test.crew.all.every(
          (m) => !m.load || [...test.crew.loads.values()].includes(m.load),
        ),
      ),
      "a robot holds a block that no longer exists",
    );
  },
  async places() {
    const p = await open({ viewport: { width: 1440, height: 900 } });
    for (const i of [31, 29, 28, 12]) {
      await go(p, i);
      await p.click("#plain");
      await p.waitForTimeout(250);
      await p.click("#plain");
      await still(p, i, "Text only and back");
      await p.pdf();
      await still(p, i, "printing");
    }
    // Back and forward across both kinds of page.
    await go(p, 0);
    await p.locator(".on .copy a", { hasText: "Explore my work" }).click();
    await p.waitForTimeout(400);
    await p.click("#plain");
    await p.waitForTimeout(250);
    await p.goBack();
    await p.waitForTimeout(400);
    need(
      (await p.evaluate(() => scrollY)) < 300,
      "Back does nothing on the plain page",
    );
    for (const name of ["Work history", "Contact"]) {
      await p.locator("nav a", { hasText: name }).click();
      await p.waitForTimeout(250);
    }
    await p.goBack();
    await p.waitForTimeout(250);
    await p.click("#plain");
    await p.waitForTimeout(400);
    await p.goForward();
    await still(p, 31, "forward to Contact");
  },
  async reload() {
    const p = await open(desk);
    for (const i of [31, 9]) {
      await go(p, i);
      await p.waitForFunction((i) => history.state?.place?.i === i, i);
      await p.reload();
      await p.waitForFunction(() => window.ready);
      await still(p, i, "reload");
    }
    await go(p, 29);
    await p.goto("about:blank");
    await p.goBack();
    await p.waitForFunction(() => window.ready);
    await still(p, 29, "back from another page");
    const q = await open(desk);
    await q.locator(".on .copy a", { hasText: "Explore my work" }).click();
    await q.waitForTimeout(500);
    await go(q, 25);
    await q.reload();
    await q.waitForFunction(() => window.ready);
    await still(q, 25, "reload with #work in the address");
  },
  // Links to a phrase, as search engines make them, and links from before the redesign open the right section.
  async linked() {
    const left = [
      [":~:text=Complex%20systems", 0],
      [":~:text=Community%20Innovation", 2],
      [":~:text=multi%2Dagent%20development", 7],
      [":~:text=by%20design", 9],
      [":~:text=Terraform", 24],
      [":~:text=handing%20over", 26],
      [":~:text=Photography", 28],
      [":~:text=Fujifilm", 28],
      [":~:text=Cars", 30],
      // The phrase counts, not the section that happened to be in the address when it was copied.
      ["work:~:text=Fujifilm", 28],
      ["platforms", 6],
      ["applied-ai", 7],
      ["leadership-detail", 12],
      ["exp", 13],
      ["skills-cloud", 24],
    ];
    const lane = async () => {
      while (left.length) {
        const [to, i] = left.shift(),
          p = await (await b.newContext(desk)).newPage();
        await p.goto(`${url}#${to}`);
        await p.waitForFunction(() => window.ready);
        await p.waitForTimeout(400);
        const at = await p.evaluate(() =>
          test.mode().live ? test.here().i : -1,
        );
        need(at === i, `the link #${to} opens section ${at} and not ${i}`);
        await p.context().close();
      }
    };
    await Promise.all([lane(), lane()]);
    // On a busy computer the browser goes to the phrase only after the scene is up. That must not win, but the visitor must.
    const p = await (await b.newContext(desk)).newPage();
    await p.addInitScript(() => {
      const look = () => {
        if (!document.documentElement.classList.contains("live"))
          return requestAnimationFrame(look);
        scrollTo(0, scrollY - innerHeight * 1.4);
        window.late = true;
      };
      requestAnimationFrame(look);
    });
    await p.goto(`${url}#:~:text=Photography`);
    await p.waitForFunction(() => window.ready && window.late);
    await p.waitForTimeout(300);
    need((await at(p)) === 28, "a late scroll by the browser wins");
    await p.mouse.move(600, 400);
    await p.mouse.wheel(0, -2000);
    await p.waitForTimeout(500);
    need((await at(p)) < 28, "a linked phrase holds the visitor back");
  },
  // Settings that change while the page is open.
  async change() {
    const p = await open(desk);
    await go(p, 8);
    await p.waitForFunction(() => history.state?.place?.i === 8);
    await p.emulateMedia({ reducedMotion: "reduce" });
    need(
      await p
        .waitForFunction(
          () => window.ready && test.still && test.here().i === 8,
          null,
          { timeout: 8000 },
        )
        .then(
          () => true,
          () => false,
        ),
      "switching to less motion does not take effect in the same place",
    );
    // The cube of section 2 is pulled apart, also without a journey to it, and closed in its neighbours.
    for (const [i, open_] of [
      [1, false],
      [2, true],
      [3, false],
      [9, false],
      [2, true],
      [1, false],
    ]) {
      await p.evaluate((i) => test.go(i), i);
      await p.waitForFunction((i) => test.here().i === i, i);
      need(
        await p
          .waitForFunction(
            ([i, open_]) =>
              test.goal.s.i === i && test.apart.v > 0.01 === open_,
            [i, open_],
            { timeout: 3000 },
          )
          .catch(() => false),
        `with less motion the cube is ${open_ ? "closed" : "open"} in section ${i}`,
      );
    }
    const q = await open(desk),
      c = await q.context().newCDPSession(q);
    await c.send("Emulation.setDeviceMetricsOverride", {
      ...desk.viewport,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await q.waitForTimeout(900);
    need(
      await q.evaluate(
        () => document.getElementById("c").width > innerWidth * 1.5,
      ),
      "the picture stays coarse on a sharper screen",
    );
  },
  // The page can open anywhere: by reloading.
  async start() {
    const lane = async (from) => {
      const p = await open(desk);
      let said = "";
      p.on("console", (m) => (said = m.text().slice(0, 160)));
      p.on("pageerror", (e) => (said = e.message.slice(0, 160)));
      for (let i = from; i < 32; i += 2) {
        await p.evaluate((i) => test.go(i), i);
        await p
          .waitForFunction((i) => history.state?.place?.i === i, i, {
            timeout: 5000,
          })
          .catch(() => bad.push(`the place ${i} is not remembered`));
        await p.waitForTimeout(150);
        await p.reload();
        const ok = await p
          .waitForFunction(() => window.ready && test.mode().live, null, {
            timeout: 15000,
          })
          .then(
            () => true,
            () => false,
          );
        need(ok, `the scene does not start in section ${i} (${said})`);
        if (!ok) return;
        need(
          (await at(p)) === i,
          `reloading section ${i} opens ${await at(p)}`,
        );
      }
    };
    await Promise.all([lane(0), lane(1)]);
  },
  async turn() {
    const t = await open({ viewport: { width: 820, height: 1180 }, ...touch });
    for (const i of [5, 20, 28]) {
      await t.setViewportSize({ width: 820, height: 1180 });
      await t.waitForTimeout(500);
      await go(t, i);
      await t.setViewportSize({ width: 1180, height: 820 });
      await still(t, i, "tablet turned");
    }
    const p = await open(hand);
    for (const i of [14, 27]) {
      await go(p, i);
      await p.setViewportSize({ width: 760, height: 393 });
      await p.waitForTimeout(600);
      need(
        !(await p.evaluate(() => test.mode().live)),
        "a phone on its side should show the plain page",
      );
      need(
        await p.locator("#plain").isHidden(),
        "Text only is offered where it does nothing",
      );
      await p.setViewportSize({ width: 393, height: 760 });
      await still(p, i, "phone turned and back");
    }
    const d = await open(desk);
    for (const [i, h] of [
      [20, 1000],
      [14, 700],
    ]) {
      await d.setViewportSize({ width: 1280, height: 800 });
      await d.waitForTimeout(400);
      await go(d, i);
      await d.setViewportSize({ width: 1280, height: h });
      await still(d, i, `window ${h} px high`);
    }
  },
  async menu() {
    for (const size of [
      hand,
      { ...hand, viewport: { width: 360, height: 640 } },
    ]) {
      const p = await open(size),
        c = await p.context().newCDPSession(p);
      for (let k = 0; k < 9; k++) {
        await c.send("Input.synthesizeScrollGesture", {
          x: 180,
          y: 500,
          yDistance: -420,
          speed: 1600,
          gestureSourceType: "touch",
        });
        await p.waitForTimeout(260);
        if (k % 3 < 2) continue;
        await p.tap("#menu");
        await p.waitForTimeout(250);
        const [w, x, shown] = await p.evaluate(() => [
          innerWidth,
          document.getElementById("menu").getBoundingClientRect().right,
          document.getElementById("panel").getBoundingClientRect().right,
        ]);
        need(
          w === size.viewport.width && x <= w && shown <= w,
          `the menu widens the page to ${w} px at section ${await at(p)}`,
        );
        await p.tap("#menu");
      }
      // Tapping next to it and scrolling on both close the menu, and the tap does nothing else.
      const shown = () => p.locator("nav").isVisible();
      await go(p, 4);
      await p.waitForTimeout(5000);
      await p.tap("#menu");
      need(await shown(), "the phone menu does not open");
      await p.touchscreen.tap(size.viewport.width / 3, 420);
      await p.waitForTimeout(200);
      need(!(await shown()), "a tap next to the phone menu leaves it open");
      need(
        !(await p.evaluate(() => test.busy())),
        "the tap that closes the menu knocks the build over",
      );
      await p.tap("#menu");
      await c.send("Input.synthesizeScrollGesture", {
        x: 100,
        y: 560,
        yDistance: -300,
        speed: 1600,
        gestureSourceType: "touch",
      });
      await p.waitForTimeout(200);
      need(!(await shown()), "scrolling on leaves the phone menu open");
      const first = await open(size);
      await (
        await first.context().newCDPSession(first)
      ).send("Input.synthesizeScrollGesture", {
        x: 180,
        y: 500,
        yDistance: -420,
        speed: 1200,
        gestureSourceType: "touch",
      });
      await first.waitForTimeout(300);
      need((await at(first)) >= 1, "an ordinary first swipe changes nothing");
    }
  },
  async low() {
    const p = await open({ ...hand, viewport: { width: 740, height: 330 } });
    await p.tap("#menu");
    await p.locator("nav a", { hasText: "Contact" }).tap();
    await p.waitForTimeout(300);
    need(
      await p.evaluate(() => {
        const r = document.querySelector("#contact h2").getBoundingClientRect();
        return r.top < innerHeight && r.bottom > 0;
      }),
      "the menu does not reach Contact on a phone on its side",
    );
  },
  async graphics() {
    const p = await open(desk);
    await go(p, 4);
    await p.waitForTimeout(5000);
    const board = () => p.evaluate(() => test.light());
    const before = await board();
    await p.evaluate(() => {
      window.lose = document
        .getElementById("c")
        .getContext("webgl2")
        .getExtension("WEBGL_lose_context");
      lose.loseContext();
    });
    await p.waitForTimeout(400);
    need(
      !(await p.evaluate(() => test.mode().live)) &&
        (await p.locator("#work h2").isVisible()),
      "lost graphics do not lead to the plain page",
    );
    await p.evaluate(() => lose.restoreContext());
    await p.waitForTimeout(1500);
    need(
      await p.evaluate(() => test.mode().live),
      "the scene does not return with the graphics",
    );
    await still(p, 4, "graphics lost and back");
    await p.waitForTimeout(2500);
    const after = await board();
    need(
      Math.abs(before - after) < 6,
      `the light changed with the graphics (${before} to ${after})`,
    );
  },
  async bare() {
    const none = (p) =>
      p.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (k, ...a) {
          return /webgl/.test(k) ? null : get.call(this, k, ...a);
        };
      });
    const p = await (await b.newContext(hand)).newPage();
    await none(p);
    await p.goto(url);
    await p.waitForTimeout(700);
    await p.tap("#menu");
    need(
      await p.locator("nav a", { hasText: "Contact" }).isVisible(),
      "without WebGL the phone menu is dead",
    );
    await p.locator("nav a", { hasText: "Contact" }).tap();
    await p.waitForTimeout(200);
    need(
      await p.evaluate(() =>
        /6\+|7\+/.test(document.getElementById("years").textContent),
      ),
      "without WebGL the dates are not worked out",
    );
    need(
      await p.locator("#plain").isHidden(),
      "without WebGL, Text only is still offered",
    );
    const q = await (
      await b.newContext({ ...hand, javaScriptEnabled: false })
    ).newPage();
    await q.goto(url);
    need(
      (await q.locator("nav a", { hasText: "Contact" }).isVisible()) &&
        (await q.locator("#menu").isHidden()) &&
        (await q.locator("#copy").isHidden()),
      "without JavaScript the phone page has no links or has dead buttons",
    );
    const old = await (await b.newContext(desk)).newPage();
    await old.addInitScript(() => delete Array.prototype.findLast);
    await old.goto(url);
    await old.waitForTimeout(900);
    need(
      await old.locator("h1").isVisible(),
      "an older browser gets a blank page",
    );
    // The same for a browser that has neither the newer list functions nor the units the scene needs, opened by a link into the page.
    const older = await (await b.newContext(desk)).newPage();
    await older.addInitScript(() => {
      delete Array.prototype.findLast;
      delete Array.prototype.findLastIndex;
      const can = CSS.supports.bind(CSS);
      CSS.supports = (...a) => !/lvh/.test(a.join()) && can(...a);
    });
    await older.goto(`${url}#:~:text=Photography`);
    await older.waitForTimeout(900);
    need(
      await older.evaluate(
        () =>
          !document.documentElement.classList.contains("boot") &&
          !document.documentElement.classList.contains("live"),
      ),
      "an older browser is left in the colours of the start",
    );
  },
  async paper() {
    const p = await open(desk);
    await go(p, 7);
    const pages = (await p.pdf())
      .toString("latin1")
      .match(/\/Type\s*\/Page\b/g).length;
    need(pages > 5 && pages < 16, `printing gives ${pages} pages`);
    await p.waitForTimeout(500);
    need(
      await p.evaluate(() => test.mode().live),
      "the scene does not return after printing",
    );
    await still(p, 7, "printing");
    const f = await open({ ...desk, forcedColors: "active" });
    need(
      !(await f.evaluate(() => test.mode().live)),
      "high contrast does not get the plain page",
    );
  },
  async grow() {
    const p = await open(desk);
    await go(p, 6);
    await p.addStyleTag({
      content:
        "*{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important}p{margin-bottom:2em!important}",
    });
    await p.waitForTimeout(900);
    const [live, tall, board] = await p.evaluate(() => [
      test.mode().live,
      test.secs[6].copy.offsetHeight,
      test.secs[6].lay.h,
    ]);
    need(
      !live || Math.abs(tall - board) < 3,
      `text grew to ${tall} px on a board of ${board}`,
    );
  },
  async links() {
    const p = await open(desk);
    // Every link inside the page leads to the section it names, and the menu always shows where you are.
    const links = await p.evaluate(() =>
      [...document.querySelectorAll('main a[href^="#"], nav a')].map((a) =>
        a.hash.slice(1),
      ),
    );
    for (const id of new Set(links)) {
      await p.evaluate(
        (id) => document.querySelector(`a[href="#${id}"]`).click(),
        id,
      );
      await p
        .waitForFunction((id) => test.goal.s.el.id === id, id, {
          timeout: 2500,
        })
        .catch(() => {});
      need(
        (await p.evaluate(() => test.goal.s.el.id)) === id,
        `the link to #${id} ends up at ${await p.evaluate(() => test.goal.s.el.id || test.goal.s.i)}`,
      );
    }
    const calm = await open({ ...desk, reducedMotion: "reduce" });
    for (const q of [p, calm])
      for (const i of [3, 9, 19, 9, 3, 8]) {
        await q.evaluate((i) => test.go(i), i);
        await q.waitForTimeout(1100);
        const n = await q.evaluate(
          () =>
            [...document.querySelectorAll(".copy")].filter((c) => {
              const s = getComputedStyle(c);
              return s.visibility !== "hidden" && +s.opacity > 0.02;
            }).length,
        );
        need(
          n === 1,
          `${q === calm ? "reduced motion" : "motion"}: ${n} texts at once in section ${i}`,
        );
      }
    for (let i = 1; i < 32; i++) {
      await p.evaluate((i) => test.go(i), i);
      await p.waitForTimeout(90);
      need(
        (await p.locator("nav [aria-current]").count()) === 1,
        `the menu does not show section ${i}`,
      );
    }
    for (const width of [764, 900]) {
      const n = await open({ viewport: { width, height: 900 } });
      need(
        await n.evaluate(
          () =>
            document.querySelector("header").offsetHeight < 80 &&
            document.querySelector("header").scrollWidth <= innerWidth,
        ),
        `the menu does not fit at ${width} px`,
      );
    }
    const t = await open(hand);
    await go(t, 20);
    await t.waitForFunction(
      () =>
        test.here() === test.goal.s && test.S.T === test.goal.T && !test.busy(),
      null,
      { timeout: 12000 },
    );
    await t.waitForTimeout(500);
    const [x, y] = await t.evaluate(() => {
      const c = [...test.grid.keys()].filter(
        (i) => test.grid[i] === test.goal.s.group,
      );
      return test.toPx([
        test.data[c[0] * 4],
        test.data[c[0] * 4 + 1],
        test.data[c[0] * 4 + 2],
      ]);
    });
    await t.touchscreen.tap(x, y);
    await t.waitForTimeout(300);
    need(
      (await t.evaluate(
        () => +getComputedStyle(document.getElementById("tag")).opacity,
      )) === 1,
      "tapping a toolkit block on a phone shows no name",
    );
    const c = await open({ ...desk, reducedMotion: "reduce" });
    need(
      !(await c.evaluate(() => {
        test.go(4);
        return document.querySelector(".hint.tap").offsetHeight;
      })),
      "reduced motion still offers knocking things over",
    );
  },
  async upset() {
    const p = await open(desk);
    await go(p, 7);
    await p.waitForFunction(
      () =>
        test.here() === test.goal.s && test.S.T === test.goal.T && !test.busy(),
      null,
      { timeout: 12000 },
    );
    await p.evaluate(() => test.kick());
    await p.waitForTimeout(600);
    await p.click("#plain");
    await p.waitForTimeout(300);
    await p.reload();
    await p.waitForTimeout(700);
    need(
      !(await p.evaluate(() => test.mode().live)),
      "Text only is forgotten after a reload",
    );
    await p.click("#plain");
    await p.waitForTimeout(500);
    await p.evaluate(() => test.kick());
    await p.waitForTimeout(500);
    await p.click("#plain");
    await p.click("#plain");
    await go(p, 10);
    await p
      .waitForFunction(
        () =>
          test.here() === test.goal.s &&
          test.S.T === test.goal.T &&
          !test.busy(),
        null,
        {
          timeout: 12000,
        },
      )
      .catch(() =>
        bad.push("the scene is stuck after Text only during a fall"),
      );
    const [x, y] = await p.evaluate(() => test.toPx([0, 1.5, 0]));
    await p.mouse.click(x, y, { button: "right" });
    await p.waitForTimeout(400);
    need(
      !(await p.evaluate(() => test.busy())),
      "a right-click knocks the build over",
    );
  },
};
await Promise.all(
  // "node checks/life.mjs start places" runs only those.
  Object.entries(jobs)
    .filter(([k]) => process.argv.length < 3 || process.argv.includes(k))
    .map(([k, f]) =>
      f().catch((e) => bad.push(`${k}: ${e.message.split("\n")[0]}`)),
    ),
);
await b.close();
console.log(bad.length ? [...new Set(bad)].join("\n") : "life: all good");
process.exitCode = bad.length ? 1 : 0;
