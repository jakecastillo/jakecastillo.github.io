// The page's life outside a tidy first visit: reloading, going back, rotating, printing, losing the graphics, and browsers that cannot show the scene.
import { launch, together, url } from "./page.mjs";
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
const at = (p) => p.evaluate(() => test.id());
const still = async (p, i, what) => {
  await p.waitForTimeout(700);
  // On a busy computer it may take longer, and the page may still be changing over. How fast the words come is measured in fast.mjs.
  for (let i = 0, good = 0; i < 14 && good < 2; i++) {
    const ok = await p.evaluate(() => {
      const all = [...document.querySelectorAll(".bit.now")];
      return (
        !test.mode().live ||
        (all.length > 0 &&
          all.every((e) => +getComputedStyle(e).opacity > 0.99))
      );
    });
    good = ok ? good + 1 : 0;
    await p.waitForTimeout(250);
  }
  const now = await at(p);
  need(now === i, `${what}: section ${i} became ${now}`);
  // The words have to be there as well, not only the section.
  const [n, least] = await p.evaluate(() => {
    const all = [...document.querySelectorAll(".bit.now")].map(
      (e) => +getComputedStyle(e).opacity,
    );
    return test.mode().live ? [all.length, Math.min(...all)] : [1, 1];
  });
  need(n && least > 0.99, `${what}: the words of ${i} are not all there`);
};
const jobs = {
  // Searching the page has to bring up the section the words are in, with the words visible.
  async find() {
    const p = await open(desk);
    for (const words of [
      "Fujifilm",
      "with their vendors",
      "Kubernetes",
      "GR86",
      "Sound Voltex",
      "Python",
      "across languages",
      "Multi-agent",
    ]) {
      const [found, shown] = await p.evaluate(async (words) => {
        getSelection().removeAllRanges();
        find(words, false, false, true);
        const at = getSelection().anchorNode?.parentElement.closest("section");
        // How fast the words come up is for fast.mjs to say.
        for (let k = 0; k < 30; k++) {
          await new Promise((r) => setTimeout(r, 100));
          if (k > 5 && test.goal.s.el === at && test.shown()) break;
        }
        return [at?.id, test.shown() && test.id()];
      }, words);
      need(
        found && found === shown,
        `searching "${words}": it is in section ${found}, the page shows ${shown}`,
      );
    }
    // Every way of leaving a sign keeps the page as long as it was, and Contact readable at the end of it.
    const q = await open({ viewport: { width: 1440, height: 900 } });
    let tall = 0;
    for (const ms of [620, 740])
      for (const i of await q.evaluate(() =>
        test.ids().filter((i) => /^skills|toolkit/.test(i)),
      )) {
        await q.evaluate((i) => test.go(i), i);
        await q.waitForTimeout(ms);
        tall = Math.max(
          tall,
          await q.evaluate(() => document.documentElement.scrollHeight),
        );
      }
    const long = await q.evaluate(() => test.beats().at(-1).to + innerHeight);
    need(tall <= long + 2, `the page grows from ${long} to ${tall} px`);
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
    await go(p, "ai-work");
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
    await p
      .waitForFunction(() => !test.mode().live, null, { timeout: 3000 })
      .catch(() => {});
    need(
      !(await p.evaluate(() => test.mode().live)) &&
        (await p.locator("#plain").isVisible()),
      "an error in the scene leaves no plain page or no way back",
    );
    await p.evaluate(() => (test.crew.update = keep));
    await p.click("#plain");
    await still(p, "ai-work", "back after an error");
    need(
      await p.evaluate(() => test.mode().live),
      "the scene cannot be switched on again after an error",
    );
  },
  // The link at the end of the row says where it leads, and leads to what comes next. The row stays on one line, and its topics stay where they are.
  async next() {
    for (const width of [1440, 1180, 1102, 1024]) {
      const p = await open({ viewport: { width, height: 800 } }),
        ids = (await p.evaluate(() => test.ids())).slice(1, -1),
        rows = {};
      for (const i of ids) {
        await go(p, i);
        const row = await p.evaluate(() => {
          const all = [...document.querySelectorAll("#marks a:not(.was)")].map(
            (a) => {
              const r = a.querySelector("span, em").getBoundingClientRect();
              return [Math.round(r.left), Math.round(r.top)];
            },
          );
          return {
            lines: new Set(all.map(([, y]) => y)).size,
            at: all.slice(0, -1).join(" "),
            key: document.querySelector("#panel nav [aria-current]").hash,
          };
        });
        need(row.lines === 1, `${width} px, ${i}: the row of topics breaks`);
        // Below 1100 px it slides.
        if (width > 1100)
          need(
            (rows[row.key] ??= row.at) === row.at,
            `${width} px, ${i}: the topics in the row move`,
          );
        if (width !== 1440) continue;
        const says = (await p.locator("#marks .then").innerText())
          .replace(/^\s*Next:\s*/, "")
          .trim();
        await p.locator("#marks .then").click();
        await p.waitForTimeout(400);
        const [to, names] = await p.evaluate(() => {
          const h = test.here().el.querySelector("h1,h2"),
            tab = [
              "#marks [aria-current] > span",
              "#panel nav [aria-current]",
            ].map((q) => document.querySelector(q)?.textContent);
          return [test.id(), [h.textContent.trim(), ...tab]];
        });
        need(
          to === ids.concat("contact")[ids.indexOf(i) + 1],
          `"Next: ${says}" in ${i} leads to ${to}`,
        );
        need(
          names.includes(says),
          `"Next: ${says}" in ${i} leads to "${names[0]}"`,
        );
      }
      await p.context().close();
    }
  },
  async hands() {
    const p = await open(desk);
    // Text only in the middle of a rebuild must not leave anybody with empty hands in the air.
    await go(p, "delivery");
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
    for (const i of ["contact", "games", "away", "lead-work"]) {
      await go(p, i);
      await p.click("#plain");
      await p.waitForTimeout(250);
      await p.click("#plain");
      await still(p, i, "Text only and back");
      await p.pdf();
      await still(p, i, "printing");
    }
    // Back and forward across both kinds of page.
    await go(p, "top");
    await p.locator(".on .now a", { hasText: "See what I do" }).click();
    await p.waitForTimeout(400);
    await p.click("#plain");
    await p.waitForTimeout(250);
    await p.goBack();
    await p.waitForTimeout(400);
    need(
      (await p.evaluate(() => scrollY)) < 300,
      "Back does nothing on the plain page",
    );
    for (const name of ["Career", "Contact"]) {
      await p.locator("#panel nav > a", { hasText: name }).click();
      await p.waitForTimeout(250);
    }
    await p.goBack();
    await p.waitForTimeout(250);
    await p.click("#plain");
    await p.waitForTimeout(400);
    await p.goForward();
    await still(p, "contact", "forward to Contact");
  },
  async reload() {
    const p = await open(desk);
    for (const i of ["contact", "security"]) {
      await go(p, i);
      await p.waitForFunction((i) => test.saved() === i, i);
      await p.reload();
      await p.waitForFunction(() => window.ready);
      await still(p, i, "reload");
    }
    await go(p, "games");
    await p.goto("about:blank");
    await p.goBack();
    await p.waitForFunction(() => window.ready);
    await still(p, "games", "back from another page");
    const q = await open(desk);
    await q.locator(".on .now a", { hasText: "See what I do" }).click();
    await q.waitForTimeout(500);
    await go(q, "toolkit");
    await q.reload();
    await q.waitForFunction(() => window.ready);
    await still(q, "toolkit", "reload with #work in the address");
  },
  // Links to a phrase, as search engines make them, and links from before the redesign open the right section.
  async linked() {
    const left = [
      [":~:text=Honolulu", "top"],
      [":~:text=infrastructure%20and%20integrations", "work"],
      [":~:text=evaluation%20tools", "ai-work"],
      [":~:text=Security%20feedback%20every%20day", "security"],
      [":~:text=Prisma", "skills"],
      [":~:text=Prove%20the%20unknown", "approach"],
      [":~:text=Photography", "away"],
      [":~:text=Fujifilm", "away"],
      [":~:text=Cars", "cars"],
      // The phrase counts, not the section that happened to be in the address when it was copied.
      ["work:~:text=Fujifilm", "away"],
      ["platforms", "architecture"],
      ["applied-ai", "ai-work"],
      ["leadership-detail", "lead-work"],
      ["exp", "history"],
      ["about", "work"],
      ["existing", "architecture"],
      ["person", "approach"],
      ["skills-cloud", "skills-cloud"],
    ];
    const lane = async () => {
      while (left.length) {
        const [to, i] = left.shift(),
          p = await (await b.newContext(desk)).newPage();
        await p.goto(`${url}#${to}`);
        await p.waitForFunction(() => window.ready);
        await p.waitForTimeout(400);
        const at = await p.evaluate(() => test.mode().live && test.id());
        need(at === i, `the link #${to} opens section ${at} and not ${i}`);
        await p.context().close();
      }
    };
    await Promise.all([lane(), lane()]);
    // On a busy computer the browser goes to the phrase only after the scene is up. That must not win, but the visitor must.
    const p = await (await b.newContext(desk)).newPage();
    await p.addInitScript(() => {
      window.when = [];
      addEventListener("scroll", () =>
        when.push(`${performance.now() | 0}: ${scrollY | 0}`),
      );
      const look = () => {
        if (!document.documentElement.classList.contains("live"))
          return requestAnimationFrame(look);
        when.push(`late at ${performance.now() | 0}`);
        scrollTo(0, scrollY - innerHeight * 1.4);
        window.late = true;
      };
      requestAnimationFrame(look);
    });
    await p.goto(`${url}#:~:text=Photography`);
    await p.waitForFunction(() => window.ready && window.late);
    need(
      await p
        .waitForFunction(() => test.id() === "away", null, { timeout: 3000 })
        .then(
          () => true,
          () => false,
        ),
      `a late scroll by the browser wins (${await p.evaluate(() => `${test.id()}, loaded ${performance.getEntriesByType("navigation")[0].loadEventEnd | 0}, ${when.join(", ")}`)})`,
    );
    await p.waitForTimeout(300);
    need((await at(p)) === "away", "a late scroll by the browser wins later");
    await p.mouse.move(600, 400);
    await p.mouse.wheel(0, -2000);
    await p.waitForTimeout(500);
    need((await at(p)) !== "away", "a linked phrase holds the visitor back");
  },
  // Settings that change while the page is open.
  async change() {
    const p = await open(desk);
    await go(p, "ai-work");
    await p.waitForFunction(() => test.saved() === "ai-work");
    await p.emulateMedia({ reducedMotion: "reduce" });
    need(
      await p
        .waitForFunction(
          () => window.ready && test.still && test.id() === "ai-work",
          null,
          { timeout: 8000 },
        )
        .then(
          () => true,
          () => false,
        ),
      "switching to less motion does not take effect in the same place",
    );
    // The cube of the overview is pulled apart, also without a journey to it, each time in its own way, and closed before and after.
    for (const [i, open_] of [
      ["top", false],
      ["work", "floors"],
      ["security", false],
      ["work", "floors"],
      ["top", false],
    ]) {
      await p.evaluate((i) => test.go(i), i);
      await p.waitForFunction((i) => test.id() === i, i);
      need(
        await p
          .waitForFunction(
            ([i, open_]) =>
              test.id() === i &&
              ["all", "floors"].every(
                (way) => test.apart[way] > 0.01 === (way === open_),
              ),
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
      const all = await p.evaluate(() => test.ids());
      for (const i of all.filter((_, k) => k % 2 === from)) {
        await p.evaluate((i) => test.go(i), i);
        await p
          .waitForFunction((i) => test.saved() === i, i, {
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
    for (const i of ["architecture", "skills-cloud", "away"]) {
      await t.setViewportSize({ width: 820, height: 1180 });
      await t.waitForTimeout(500);
      await go(t, i);
      await t.setViewportSize({ width: 1180, height: 820 });
      await still(t, i, "tablet turned");
    }
    const p = await open(hand);
    for (const i of ["credentials", "approach"]) {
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
      ["skills-cloud", 1000],
      ["credentials", 700],
    ]) {
      await d.setViewportSize({ width: 1280, height: 800 });
      await d.waitForTimeout(400);
      await go(d, i);
      await d.setViewportSize({ width: 1280, height: h });
      await still(d, i, `window ${h} px high`);
    }
  },
  // Links to one entry or to a phrase open that entry, not only its section.
  async entries() {
    for (const [to, i, k] of [
      ["beginning", "history", 2],
      ["engineer", "history", 1],
      [":~:text=evaluation%20tools", "ai-work", 1],
    ]) {
      const p = await (await b.newContext(desk)).newPage();
      await p.goto(`${url}#${to}`);
      await p.waitForFunction(() => window.ready);
      await p.waitForTimeout(600);
      const at = await p.evaluate(() => `${test.id()}:${test.goal.b.k}`);
      need(at === `${i}:${k}`, `the link #${to} opens ${at}, not ${i}:${k}`);
      await p.context().close();
    }
    const p = await (await b.newContext(desk)).newPage();
    await p.addInitScript(() => localStorage.setItem("plain", "1"));
    await p.goto(`${url}#beginning`);
    await p.waitForFunction(
      () => window.test && !document.documentElement.matches(".boot"),
    );
    await p.waitForTimeout(400);
    const y = await p.evaluate(
      () => document.getElementById("beginning").getBoundingClientRect().top,
    );
    need(y > 40 && y < 400, `on the text page #beginning is at ${y | 0} px`);
    // Nothing of the scene stays marked on the text page.
    const q = await open(desk);
    await go(q, "skills");
    await q.waitForSelector(".copy .hot", { state: "attached" });
    await q.click("#plain");
    need(
      !(await q.locator("main .hot").count()),
      "a tool stays underlined on the text page",
    );
  },
  // Things that come at a bad moment: a click on the last build, a jump while the window changes, an error while the page is laid out.
  async mishaps() {
    const p = await open(desk),
      errors = [];
    p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    const stands = (i, what) =>
      p
        .waitForFunction(
          (i) =>
            test.mode().live &&
            test.id() === i &&
            test.S.T === test.goal.s.T &&
            test.settled() &&
            document.querySelector("section.on")?.id === i,
          i,
          { timeout: 12000 },
        )
        .catch(() => need(false, `${what}: ${i} does not come to stand`));
    for (const i of ["contact", "cars"]) {
      await p.evaluate((i) => test.go(i), i);
      await stands(i, "before the knock");
      await p.evaluate(() => test.kick());
      await p.waitForTimeout(300);
      await stands(i, "knocked over");
    }
    await p.evaluate(() => (test.go("contact"), test.kick()));
    await p.waitForTimeout(500);
    await p.evaluate(() => test.go("games"));
    await stands("games", "left in the middle of a knock");
    await p.evaluate(() => test.go("lead-work"));
    await stands("lead-work", "before the window changes");
    await p.setViewportSize({ width: 1200, height: 780 });
    await p.evaluate(() =>
      document.querySelector('a[href="#contact"]').click(),
    );
    await stands("contact", "a link while the window changes");
    // The row that leads back from Contact exists in small windows only.
    const row = () =>
      p.evaluate(() => !document.getElementById("marks").hidden);
    await p.setViewportSize({ width: 393, height: 760 });
    await p.waitForTimeout(600);
    need(await row(), "no way back from Contact after the window got small");
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.waitForTimeout(600);
    need(!(await row()), "a row of topics on Contact in a large window");
    need(!errors.length, `errors: ${errors.join(" | ").slice(0, 300)}`);
    // The whole toolkit opened by a link is as open as when one scrolls there.
    const q = await (await b.newContext(hand)).newPage();
    await q.goto(`${url}#toolkit`);
    await q.waitForFunction(() => window.ready);
    await q.waitForTimeout(3000);
    const open_ = await q.evaluate(() => test.apart.all);
    need(
      Math.abs(open_ - 0.3) < 0.02,
      `the toolkit opened by a link is open by ${open_}`,
    );
    // Whatever goes wrong while the page is laid out, the text page is still there.
    await q.evaluate(() => {
      test.crew.offSign = () => {
        throw new Error("on purpose");
      };
    });
    await q.setViewportSize({ width: 380, height: 740 });
    await q.waitForTimeout(700);
    need(
      await q.evaluate(
        () =>
          !test.mode().live &&
          !document.documentElement.classList.contains("live"),
      ),
      "an error while laying out leaves an empty scene",
    );
    // Robots are on the floor when the scene comes back, wherever they were.
    const r = await open(desk);
    await go(r, "cars");
    await r.evaluate(() => {
      const [a, c] = test.crew.all;
      a.y = 3;
      c.y = -1.5;
      c.hidden = true;
    });
    await r.click("#plain");
    await r.waitForTimeout(300);
    const off = await r.evaluate(async () => {
      document.getElementById("plain").click();
      const all = [];
      for (let n = 0; n < 8; n++) {
        await new Promise(requestAnimationFrame);
        all.push(
          ...test.crew.all.filter((m) => m.down || m.hidden || m.y < -0.01),
        );
      }
      return all.length;
    });
    need(!off, `robots come back in the air or in the floor (${off} looks)`);
    // With less motion the padlocks are open in the first entry, and shut in the second.
    const c = await open({ ...desk, reducedMotion: "reduce" });
    const top = async (k) => {
      await c.evaluate((k) => test.go("security", k), k);
      await c.waitForTimeout(500);
      return c.evaluate(() =>
        Math.max(...Array.from({ length: 64 }, (_, i) => test.data[i * 4 + 1])),
      );
    };
    const [up, down] = [await top(0), await top(1)];
    need(
      up - down > 0.9,
      `with less motion the padlocks are ${(up - down).toFixed(2)} higher when open`,
    );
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
      const shown = () => p.locator("#panel nav").isVisible();
      await go(p, "work");
      await p.waitForTimeout(5000);
      await p.tap("#menu");
      need(await shown(), "the phone menu does not open");
      await p.touchscreen.tap(12, 420);
      await p.waitForTimeout(200);
      need(!(await shown()), "a tap next to the phone menu leaves it open");
      need(
        !(await p.evaluate(() => test.busy())),
        "the tap that closes the menu knocks the build over",
      );
      await p.tap("#menu");
      await c.send("Input.synthesizeScrollGesture", {
        x: 12,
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
      need(
        (await at(first)) !== "top",
        "an ordinary first swipe changes nothing",
      );
    }
  },
  async low() {
    const p = await open({ ...hand, viewport: { width: 740, height: 330 } });
    await p.tap("#menu");
    await p.locator("#panel nav > a", { hasText: "Contact" }).tap();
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
    await go(p, "work");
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
    await still(p, "work", "graphics lost and back");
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
      await p.locator("#panel nav > a", { hasText: "Contact" }).isVisible(),
      "without WebGL the phone menu is dead",
    );
    await p.locator("#panel nav > a", { hasText: "Contact" }).tap();
    await p.waitForTimeout(200);
    need(
      await p.evaluate(() =>
        /year|month/.test(document.getElementById("tenure").textContent),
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
      (await q.locator("#panel nav > a", { hasText: "Contact" }).isVisible()) &&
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
    await go(p, "ai-work");
    const pages = (await p.pdf())
      .toString("latin1")
      .match(/\/Type\s*\/Page\b/g).length;
    need(pages > 5 && pages < 16, `printing gives ${pages} pages`);
    await p.waitForTimeout(500);
    need(
      await p.evaluate(() => test.mode().live),
      "the scene does not return after printing",
    );
    await still(p, "ai-work", "printing");
    // To the text page and back, on every topic.
    for (const i of await p.evaluate(() => test.ids())) {
      await go(p, i);
      for (let k = 0; k < 2; k++) {
        await p.evaluate(() => document.getElementById("plain").click());
        await p.waitForTimeout(120);
      }
      await still(p, i, "text page and back");
    }
    const f = await open({ ...desk, forcedColors: "active" });
    need(
      !(await f.evaluate(() => test.mode().live)),
      "high contrast does not get the plain page",
    );
  },
  async grow() {
    const p = await open(desk);
    await go(p, "architecture");
    await p.addStyleTag({
      content:
        "*{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important}p{margin-bottom:2em!important}",
    });
    await p.waitForTimeout(900);
    const [live, tall, board] = await p.evaluate(() => [
      test.mode().live,
      ...test.goal.s.bits
        .map((b) => [
          b.el.offsetHeight,
          b.tall[+b.el.classList.contains("big")],
        ])
        .sort((a, b) => Math.abs(b[0] - b[1]) - Math.abs(a[0] - a[1]))[0],
    ]);
    need(
      !live || Math.abs(tall - board) < 3,
      `text grew to ${tall} px where ${board} are free`,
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
        .waitForFunction((id) => test.shows(id), id, {
          timeout: 2500,
        })
        .catch(() => {});
      need(
        await p.evaluate((id) => test.shows(id), id),
        `the link to #${id} ends up at ${await p.evaluate(() => test.id())}`,
      );
    }
    const calm = await open({ ...desk, reducedMotion: "reduce" });
    for (const q of [p, calm])
      for (const i of [
        "work",
        "security",
        "skills-cloud",
        "security",
        "work",
        "ai-work",
      ]) {
        await q.evaluate((i) => test.go(i), i);
        await q.waitForTimeout(1100);
        const n = await q.evaluate(
          () =>
            new Set(
              [...document.querySelectorAll(".bit.now")].map((e) =>
                e.closest("section"),
              ),
            ).size,
        );
        need(
          n === 1,
          `${q === calm ? "reduced motion" : "motion"}: ${n} texts at once in section ${i}`,
        );
      }
    for (const i of (await p.evaluate(() => test.ids())).slice(1)) {
      await p.evaluate((i) => test.go(i), i);
      await p.waitForTimeout(90);
      need(
        (await p.locator("#panel nav [aria-current]").count()) === 1,
        `the menu does not show section ${i}`,
      );
      // Chapters with several topics show which one it is.
      need(
        await p.evaluate(() => {
          const m = document.getElementById("marks");
          return m.hidden || m.querySelectorAll("a[aria-current]").length === 1;
        }),
        `the marks do not show section ${i}`,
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
    await go(t, "skills-cloud");
    await t.waitForFunction(() => test.settled(), null, { timeout: 12000 });
    await t.waitForTimeout(500);
    const [x, y] = await t.evaluate(() => {
      const c = [...test.grid.keys()].filter((i) =>
        test.goal.s.groups.includes(test.grid[i]),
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
        test.go("games");
        return document.querySelector(".hint.tap").offsetHeight;
      })),
      "reduced motion still offers knocking things over",
    );
  },
  async upset() {
    const p = await open(desk);
    await go(p, "ai-work");
    await p.waitForFunction(() => test.settled(), null, { timeout: 12000 });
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
    await go(p, "delivery");
    await p
      .waitForFunction(() => test.settled(), null, {
        timeout: 12000,
      })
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
await together(
  // "node checks/life.mjs start places" runs only those.
  Object.entries(jobs)
    .filter(([k]) => process.argv.length < 3 || process.argv.includes(k))
    .map(
      ([k, f]) =>
        () =>
          f().catch((e) => bad.push(`${k}: ${e.message.split("\n")[0]}`)),
    ),
);
// A name that fits no test must not look like a pass.
for (const k of process.argv.slice(2))
  if (!jobs[k]) bad.push(`there is no test called "${k}"`);
await b.close();
console.log(bad.length ? [...new Set(bad)].join("\n") : "life: all good");
process.exitCode = bad.length ? 1 : 0;
