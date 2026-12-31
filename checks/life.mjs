// The page's life outside a tidy first visit: reloading, going back, rotating, printing, losing the graphics, and browsers that cannot show the scene.
import {
  comes,
  flat,
  go,
  hand,
  launch,
  run,
  screens,
  url,
  visit,
} from "./page.mjs";
const desk = { viewport: { width: 1280, height: 800 } },
  { phone, desktop } = screens,
  b = await launch(),
  bad = [];
const say = (what) => bad.push(what),
  need = (ok, what) => ok || say(what),
  open = (options, more) => visit(b, options, say, more),
  // For pages that break on purpose.
  breaks = (options, more) => visit(b, options, () => {}, more),
  // Pages that may never get a scene. three.js reports missing graphics as an error.
  bare = async (options, before, to = "") => {
    const p = await b.newPage(options);
    if (before) await p.addInitScript(before);
    await p.goto(url + to);
    await p.waitForTimeout(700);
    return p;
  };
// Goes there without waiting for the build.
const jump = async (p, id) => {
  await p.evaluate((id) => test.go(id), id);
  await p.waitForTimeout(500);
};
const live = (p) => p.evaluate(() => test.mode().live);
// The scene, the section and all of its words are there. On a busy computer it may take longer, and the page may still be changing over. How fast the words come is measured in fast.mjs.
const stands = (id) =>
  window.ready && test.mode().live && test.id() === id && test.shown();
const still = async (p, id, what) => {
  await p.waitForTimeout(700);
  if (await comes(p, stands, id)) return;
  const [scene, at] = await p.evaluate(() => [test.mode().live, test.id()]);
  say(
    `${what}: ${id} does not come back with its words (${scene ? "scene" : "text page"}, at ${at})`,
  );
};
const contact = (p) => p.locator("#panel nav > a", { hasText: "Contact" });
const swipe = async (p, x, y, yDistance, speed) =>
  (await p.context().newCDPSession(p)).send("Input.synthesizeScrollGesture", {
    x,
    y,
    yDistance,
    speed,
    gestureSourceType: "touch",
  });
const jobs = {
  // Searching the page has to bring up the section the words are in, with the words visible.
  async find() {
    const p = await open(desktop);
    for (const words of [
      "Fujifilm",
      "integration with their vendors",
      "Kubernetes",
      "GR86",
      "Sound Voltex",
      "Python",
      "live streams and binary protocols",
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
    // Every way of leaving a sign keeps the page as long as it was.
    let tall = 0;
    for (const ms of [620, 740])
      for (const id of await p.evaluate(() =>
        test.ids().filter((id) => /^skills|toolkit/.test(id)),
      )) {
        await p.evaluate((id) => test.go(id), id);
        await p.waitForTimeout(ms);
        tall = Math.max(
          tall,
          await p.evaluate(() => document.documentElement.scrollHeight),
        );
      }
    const long = await p.evaluate(() => test.beats().at(-1).to + innerHeight);
    need(tall <= long + 2, `the page grows from ${long} to ${tall} px`);
  },
  // Errors of other scripts leave the scene alone; its own lead to the plain page, with a way back.
  async errors() {
    const p = await breaks(desk);
    await jump(p, "ai-work");
    await p.evaluate(() => {
      const s = document.createElement("script");
      s.textContent = "someoneElsesFunction()";
      document.body.append(s);
    });
    await p.waitForTimeout(300);
    need(await live(p), "an error in another script removes the scene");
    await p.evaluate(() => {
      window.keep = test.crew.update;
      test.crew.update = () => {
        throw new Error("on purpose");
      };
    });
    need(
      (await comes(p, () => !test.mode().live)) &&
        (await p.locator("#plain").isVisible()),
      "an error in the scene leaves no plain page or no way back",
    );
    await p.evaluate(() => (test.crew.update = keep));
    await p.click("#plain");
    await still(p, "ai-work", "back after an error");
  },
  // The link at the end of the row says where it leads, and leads to what comes next. The row stays on one line, and its topics stay where they are.
  async next() {
    for (const width of [1440, 1180, 1102, 1024]) {
      const p = await open({ viewport: { width, height: 800 } }),
        ids = (await p.evaluate(() => test.ids())).slice(1, -1),
        rows = {};
      for (const i of ids) {
        await jump(p, i);
        const row = await p.evaluate(() => {
          const marks = document.getElementById("marks"),
            all = [...marks.querySelectorAll("a:not(.was)")].map((a) => {
              const r = a.querySelector("span, em").getBoundingClientRect();
              return [Math.round(r.left), Math.round(r.top)];
            }),
            menu = document.querySelectorAll("#panel nav [aria-current]");
          return {
            lines: new Set(all.map(([, y]) => y)).size,
            at: all.slice(0, -1).join(" "),
            key: menu[0]?.hash,
            // Those who listen hear where they are, once in the menu and once in the row.
            marked:
              menu.length === 1 &&
              (marks.hidden ||
                marks.querySelectorAll("a[aria-current]").length === 1),
          };
        });
        need(row.marked, `${width} px: the menu or the row does not mark ${i}`);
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
      await p.close();
    }
  },
  // Back and forward, across both kinds of page and from another one.
  async places() {
    const p = await open(desktop);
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
    await p.locator("#panel nav > a", { hasText: "Career" }).click();
    await p.waitForTimeout(250);
    await contact(p).click();
    await p.waitForTimeout(250);
    await p.goBack();
    await p.waitForTimeout(250);
    await p.click("#plain");
    await p.waitForTimeout(400);
    await p.goForward();
    await still(p, "contact", "forward to Contact");
    await jump(p, "games");
    await p.goto("about:blank");
    await p.goBack();
    await p.waitForFunction(() => window.ready);
    await still(p, "games", "back from another page");
  },
  // Links to a phrase, as search engines make them, links to one entry and links from before the redesign open the right section at the right entry.
  async linked() {
    for (const [to, id, k] of [
      // The phrase counts, not the section that happened to be in the address when it was copied.
      ["work:~:text=Fujifilm", "away", 0],
      [":~:text=Cars", "cars", 0],
      [":~:text=Prisma", "skills", 0],
      [":~:text=known%20cases", "ai-work", 1],
      ["exp", "history", 0],
      ["engineer", "history", 1],
      ["beginning", "history", 2],
      ["skills-cloud", "skills-cloud", 0],
    ]) {
      const p = await open(desk, { to: `#${to}` });
      await p.waitForTimeout(600);
      const at = await p.evaluate(
        () => test.mode().live && `${test.id()}:${test.goal.b.k}`,
      );
      need(at === `${id}:${k}`, `the link #${to} opens ${at}, not ${id}:${k}`);
      await p.close();
    }
    // On a busy computer the browser goes to the phrase only after the scene is up. That must not win, but the visitor must.
    const p = await open(desk, {
      to: "#:~:text=Photography",
      before: (p) =>
        p.addInitScript(() => {
          const look = () => {
            if (!document.documentElement.classList.contains("live"))
              return requestAnimationFrame(look);
            scrollTo(0, scrollY - innerHeight * 1.4);
            window.went = true;
          };
          requestAnimationFrame(look);
        }),
    });
    await p.waitForFunction(() => window.went);
    await still(p, "away", "a late scroll by the browser");
    await p.mouse.move(600, 400);
    await p.mouse.wheel(0, -2000);
    await p.waitForTimeout(500);
    need(
      (await p.evaluate(() => test.id())) !== "away",
      "a linked phrase holds the visitor back",
    );
    const q = await bare(
      desk,
      () => localStorage.setItem("plain", "1"),
      "#beginning",
    );
    const y = await q.evaluate(
      () => document.getElementById("beginning").getBoundingClientRect().top,
    );
    need(y > 40 && y < 400, `on the text page #beginning is at ${y | 0} px`);
  },
  // Settings that change while the page is open.
  async change() {
    const p = await open(desk);
    await jump(p, "ai-work");
    await p.waitForFunction(() => test.saved() === "ai-work");
    await p.emulateMedia({ reducedMotion: "reduce" });
    need(
      await comes(
        p,
        () => window.ready && test.still && test.id() === "ai-work",
        null,
        8000,
      ),
      "switching to less motion does not take effect in the same place",
    );
    // The cube of the overview is pulled apart, also without a journey to it, each time in its own way, and closed before and after.
    for (const [id, way] of [
      ["top", null],
      ["work", "floors"],
      ["security", null],
      ["work", "floors"],
      ["top", null],
    ]) {
      await p.evaluate((id) => test.go(id), id);
      need(
        await comes(
          p,
          ([id, way]) =>
            test.id() === id &&
            ["all", "floors"].every(
              (w) => test.apart[w] > 0.01 === (w === way),
            ),
          [id, way],
        ),
        `with less motion the cube is ${way ? "closed" : "open"} in section ${id}`,
      );
    }
    const q = await open(desk),
      c = await q.context().newCDPSession(q);
    await c.send("Emulation.setDeviceMetricsOverride", {
      ...desk.viewport,
      deviceScaleFactor: 2,
      mobile: false,
    });
    need(
      await comes(
        q,
        () => document.getElementById("c").width > innerWidth * 1.5,
      ),
      "the picture stays coarse on a sharper screen",
    );
  },
  // In every section: to the text page and back, and then the page is loaded again.
  async start() {
    const lane = async (from) => {
      const p = await open(desk),
        all = await p.evaluate(() => test.ids());
      for (const id of all.filter((_, k) => k % 2 === from)) {
        await jump(p, id);
        const plain = () =>
          p.evaluate(() => document.getElementById("plain").click());
        await plain();
        await p.waitForTimeout(120);
        const off = await p.evaluate(
          (id) => document.getElementById(id).getBoundingClientRect().top,
          id,
        );
        need(
          Math.abs(off) < 400,
          `Text only loses the place in ${id} (${off | 0} px away)`,
        );
        await plain();
        await still(p, id, "text page and back");
        need(
          await comes(p, (id) => test.saved() === id, id),
          `the place ${id} is not remembered`,
        );
        await p.reload();
        need(
          await comes(p, stands, id, 15000),
          `reloading section ${id} does not open it with its words`,
        );
      }
    };
    await Promise.all([lane(0), lane(1)]);
  },
  async turn() {
    const t = await open({ viewport: { width: 820, height: 1180 }, ...hand });
    for (const i of ["architecture", "skills-cloud", "away"]) {
      await t.setViewportSize({ width: 820, height: 1180 });
      await t.waitForTimeout(500);
      await jump(t, i);
      await t.setViewportSize({ width: 1180, height: 820 });
      await still(t, i, "tablet turned");
    }
    const p = await open(phone);
    for (const i of ["credentials", "approach"]) {
      await jump(p, i);
      await p.setViewportSize({ width: 760, height: 393 });
      await p.waitForTimeout(600);
      need(!(await live(p)), "a phone on its side should show the plain page");
      need(
        await p.locator("#plain").isHidden(),
        "Text only is offered where it does nothing",
      );
      await p.setViewportSize({ width: 393, height: 760 });
      await still(p, i, "phone turned and back");
    }
    // The menu has to fit there as well.
    await p.setViewportSize({ width: 740, height: 330 });
    await p.waitForTimeout(600);
    await p.tap("#menu");
    await contact(p).tap();
    await p.waitForTimeout(300);
    need(
      await p.evaluate(() => {
        const r = document.querySelector("#contact h2").getBoundingClientRect();
        return r.top < innerHeight && r.bottom > 0;
      }),
      "the menu does not reach Contact on a phone on its side",
    );
    const d = await open(desk);
    // A window that was too short gets the scene back when only its height changes.
    await d.setViewportSize({ width: 1280, height: 400 });
    need(
      await comes(d, () => !test.mode().live),
      "a short window keeps the scene",
    );
    for (const [i, h] of [
      ["skills-cloud", 1000],
      ["credentials", 700],
    ]) {
      await d.setViewportSize(desk.viewport);
      need(
        await comes(d, () => test.mode().live),
        "a taller window does not bring the scene back",
      );
      await d.waitForTimeout(400);
      await jump(d, i);
      await d.setViewportSize({ width: 1280, height: h });
      await still(d, i, `window ${h} px high`);
    }
  },
  // Things that come at a bad moment: a click on the last build, a jump while the window changes, an error while the page is laid out.
  async mishaps() {
    const p = await open(desk);
    const built = async (id, what) =>
      need(
        await comes(
          p,
          (id) =>
            test.mode().live &&
            test.id() === id &&
            test.settled() &&
            document.querySelector("section.on")?.id === id,
          id,
          12000,
        ),
        `${what}: ${id} does not come to stand`,
      );
    for (const i of ["contact", "cars"]) {
      await p.evaluate((i) => test.go(i), i);
      await built(i, "before the knock");
      await p.evaluate(() => test.kick());
      await p.waitForTimeout(300);
      await built(i, "knocked over");
    }
    await p.evaluate(() => (test.go("contact"), test.kick()));
    await p.waitForTimeout(500);
    await p.evaluate(() => test.go("games"));
    await built("games", "left in the middle of a knock");
    await p.evaluate(() => test.go("lead-work"));
    await built("lead-work", "before the window changes");
    await p.setViewportSize({ width: 1200, height: 780 });
    await p.evaluate(() =>
      document.querySelector('a[href="#contact"]').click(),
    );
    await built("contact", "a link while the window changes");
    // The row that leads back from Contact exists in small windows only.
    const row = () =>
      p.evaluate(() => !document.getElementById("marks").hidden);
    await p.setViewportSize(phone.viewport);
    await p.waitForTimeout(600);
    need(await row(), "no way back from Contact after the window got small");
    await p.setViewportSize(desk.viewport);
    await p.waitForTimeout(600);
    need(!(await row()), "a row of topics on Contact in a large window");
    // The whole toolkit opened by a link is as open as when one scrolls there.
    const q = await breaks(phone, { to: "#toolkit" });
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
    await jump(r, "cars");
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
      let off = 0;
      for (let n = 0; n < 8; n++) {
        await new Promise(requestAnimationFrame);
        off += test.crew.all.filter(
          (m) => m.down || m.hidden || m.y < -0.01,
        ).length;
      }
      return off;
    });
    need(!off, `robots come back in the air or in the floor (${off} looks)`);
  },
  async menu() {
    for (const size of [
      phone,
      { ...hand, viewport: { width: 360, height: 640 } },
    ]) {
      const p = await open(size),
        shown = () => p.locator("#panel nav").isVisible();
      for (let k = 0; k < 9; k++) {
        await swipe(p, 180, 500, -420, 1200);
        await p.waitForTimeout(260);
        const at = await p.evaluate(() => `${test.id()}:${test.step()}`);
        if (!k) need(at !== "top:0", "an ordinary first swipe changes nothing");
        if (k % 3 < 2) continue;
        await p.tap("#menu");
        await p.waitForTimeout(250);
        const [w, x, right] = await p.evaluate(() => [
          innerWidth,
          document.getElementById("menu").getBoundingClientRect().right,
          document.getElementById("panel").getBoundingClientRect().right,
        ]);
        need(
          w === size.viewport.width && x <= w && right <= w,
          `the menu widens the page to ${w} px at ${at}`,
        );
        await p.tap("#menu");
      }
      // Tapping next to it and scrolling on both close the menu, and the tap does nothing else.
      await go(p, "work");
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
      await swipe(p, 12, 560, -300, 1600);
      await p.waitForTimeout(200);
      need(!(await shown()), "scrolling on leaves the phone menu open");
      await p.tap("#menu");
      await contact(p).tap();
      need(
        (await comes(p, () => test.id() === "contact")) && !(await shown()),
        "the phone menu does not lead to Contact, or stays open",
      );
    }
  },
  async graphics() {
    const p = await open(desk);
    await jump(p, "work");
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
      !(await live(p)) && (await p.locator("#work h2").isVisible()),
      "lost graphics do not lead to the plain page",
    );
    await p.evaluate(() => lose.restoreContext());
    await p.waitForTimeout(1500);
    await still(p, "work", "graphics lost and back");
    await p.waitForTimeout(2500);
    const after = await board();
    need(
      Math.abs(before - after) < 6,
      `the light changed with the graphics (${before} to ${after})`,
    );
  },
  async bare() {
    const p = await bare(phone, flat);
    await p.tap("#menu");
    need(await contact(p).isVisible(), "without WebGL the phone menu is dead");
    await contact(p).tap();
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
    const q = await bare({ ...phone, javaScriptEnabled: false });
    need(
      (await contact(q).isVisible()) &&
        (await q.locator("#contact .mail a").isVisible()) &&
        (await q.locator("#menu").isHidden()) &&
        (await q.locator("#copy").isHidden()),
      "without JavaScript the phone page has no links, no email address or dead buttons",
    );
  },
  async paper() {
    const p = await open(desk);
    // The lengths of the scene and of the paper differ most at the end.
    for (const id of ["ai-work", "contact"]) {
      await jump(p, id);
      const pages = (await p.pdf())
        .toString("latin1")
        .match(/\/Type\s*\/Page\b/g).length;
      need(pages > 5 && pages < 16, `printing gives ${pages} pages`);
      await still(p, id, "printing");
    }
  },
  async grow() {
    const p = await open(desk);
    await jump(p, "architecture");
    await p.addStyleTag({
      content:
        "*{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important}p{margin-bottom:2em!important}",
    });
    await p.waitForTimeout(900);
    const [scene, tall, board] = await p.evaluate(() => [
      test.mode().live,
      ...test.goal.s.bits
        .map((b) => [
          b.el.offsetHeight,
          b.tall[+b.el.classList.contains("big")],
        ])
        .sort((a, b) => Math.abs(b[0] - b[1]) - Math.abs(a[0] - a[1]))[0],
    ]);
    need(
      !scene || Math.abs(tall - board) < 3,
      `text grew to ${tall} px where ${board} are free`,
    );
  },
  async links() {
    const p = await open(desk);
    // Every link inside the page leads to the section it names, and the entry of the menu says so to those who listen.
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
      need(
        await comes(
          p,
          (id) => {
            const entry = document.querySelector(
              `#panel nav > a[href="#${id}"]`,
            );
            return test.shows(id) && (!entry || entry.ariaCurrent === "true");
          },
          id,
          2500,
        ),
        `the link to #${id} ends up at ${await p.evaluate(() => test.id())}, or is not marked`,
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
  },
  // Text only at bad moments.
  async upset() {
    const p = await open(desk);
    await go(p, "ai-work");
    await p.evaluate(() => test.kick());
    await p.waitForTimeout(600);
    await p.click("#plain");
    await p.waitForTimeout(300);
    await p.reload();
    await p.waitForFunction(() => window.test);
    await p.waitForTimeout(700);
    need(!(await live(p)), "Text only is forgotten after a reload");
    await p.click("#plain");
    await p.waitForTimeout(500);
    await p.evaluate(() => test.kick());
    await p.waitForTimeout(500);
    await p.click("#plain");
    await p.click("#plain");
    await go(p, "delivery").catch(() =>
      say("the scene is stuck after Text only during a fall"),
    );
    const [x, y] = await p.evaluate(() => test.toPx([0, 1.5, 0]));
    await p.mouse.click(x, y, { button: "right" });
    await p.waitForTimeout(400);
    need(
      !(await p.evaluate(() => test.busy())),
      "a right-click knocks the build over",
    );
    // In the middle of a rebuild it must not leave anybody with empty hands in the air.
    await p.evaluate(() => test.kick());
    need(
      await comes(p, () => test.crew.all.some((m) => m.load)),
      "no robot picks up a block",
    );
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
    // Nothing of the scene stays marked on the text page.
    await go(p, "skills");
    await p.waitForSelector(".copy .hot", { state: "attached" });
    await p.click("#plain");
    need(
      !(await p.locator("main .hot").count()),
      "a tool stays underlined on the text page",
    );
  },
};
await run("life", jobs, bad);
await b.close();
