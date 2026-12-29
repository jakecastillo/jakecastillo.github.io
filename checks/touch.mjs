// Uses the page the way visitors do: clicks, taps, drags, the keyboard, reduced motion, no JavaScript and no WebGL.
import { finish, launch, together, url, listen } from "./page.mjs";
const touch = { isMobile: true, hasTouch: true },
  desk = { viewport: { width: 1440, height: 900 } },
  hand = { viewport: { width: 393, height: 760 }, ...touch },
  b = await launch(),
  bad = [];
const need = (ok, what) => {
  if (!ok) bad.push(what);
};
const open = async (options) => {
  const p = await b.newPage(options);
  if (options.javaScriptEnabled !== false) listen(p, (e) => bad.push(e));
  await p.goto(url);
  if (options.javaScriptEnabled !== false)
    await p.waitForFunction(() => window.ready, null, { timeout: 8000 });
  return p;
};
const go = async (p, i) => {
  await p.evaluate((i) => test.go(i), i);
  await p.waitForTimeout(150);
  await p.waitForFunction(() => test.settled(), null, { timeout: 15000 });
};
// A spot on the screen where a block is in front and no text or robot lies over it.
const block = (p) =>
  p.evaluate(() => {
    const eye = [Math.sin(test.goalV.y), Math.cos(test.goalV.y)];
    const all = [...Array(64).keys()].map((i) =>
      [0, 1, 2].map((n) => test.data[i * 4 + n]),
    );
    all.sort(
      (a, b) =>
        b[0] * eye[0] +
        b[2] * eye[1] +
        b[1] * 0.2 -
        a[0] * eye[0] -
        a[2] * eye[1] -
        a[1] * 0.2,
    );
    for (const q of all) {
      const [x, y] = test.toPx(q);
      if (
        y > 80 &&
        document.elementFromPoint(x, y)?.closest(".now,header") == null &&
        test.crew.all.every(
          (m) =>
            Math.hypot(
              ...test.toPx([m.x, 0.5, m.z]).map((v, i) => v - [x, y][i]),
            ) > 60,
        )
      )
        return [x, y];
    }
  });
const jobs = {
  // The build is knocked over while a pair has a block out of it, and the page scrolls on at once.
  async rush() {
    for (const [i, after] of [
      ["ai-work", "security"],
      ["delivery", "lead-work"],
    ]) {
      const p = await open(desk);
      await go(p, i);
      await p.waitForFunction(
        () => [...test.crew.loads.values()].some((l) => l.crew && l.up),
        null,
        { timeout: 25000, polling: 16 },
      );
      const fell = await p.evaluate(async (after) => {
        const ok = test.kick();
        await new Promise((done) => setTimeout(done, 60));
        test.go(after);
        return ok;
      }, after);
      await p.waitForTimeout(700);
      need(
        fell && (await p.evaluate(() => test.mode().live)),
        `knocking over section ${i} and scrolling on loses the scene`,
      );
      await go(p, after);
      await p.close();
    }
  },
  // A robot that is clicked on while it carries a block still brings it home.
  async greet() {
    for (const [before, i] of [
      ["security", "delivery"],
      ["approach", "away"],
    ]) {
      const p = await open(desk);
      await go(p, before);
      await p.evaluate((i) => test.go(i), i);
      const got = await p
        .waitForFunction(
          () => {
            if (test.here() !== test.goal.s || !(test.S.f > 0.8)) return false;
            const l = [...test.crew.loads.values()].find((l) => l.up && l.by);
            if (l) test.crew.greet(l.by);
            return !!l;
          },
          null,
          { timeout: 9000, polling: 16 },
        )
        .catch(() => null);
      if (got)
        need(
          await p
            .waitForFunction(
              () => !test.busy() && !test.crew.loads.size,
              null,
              { timeout: 12000 },
            )
            .then(
              () => true,
              () => false,
            ),
          `a greeted robot keeps its block in section ${i}`,
        );
      await p.close();
    }
  },
  // The words change while one robot rides on another: both are free again, and nobody works with a rider on its head.
  async ride() {
    const p = await open(desk);
    await go(p, "architecture");
    // Nobody mounts where it would end up in front of the words, so the first pair that may do so is taken.
    const up = await p.evaluate(async () => {
      const c = test.crew;
      for (const a of c.all)
        for (const b of c.all) {
          if (a === b) continue;
          for (const m of c.all) c.stop(m);
          c.next = 1e9;
          a.job = c.ride(a, b);
          for (let t = 0; t < 90 && a.job && !a.on; t++)
            await new Promise((r) => setTimeout(r, 50));
          if (a.on) return true;
        }
      return false;
    });
    need(up, "no robot rides on another");
    if (!up) return;
    await p.evaluate(() => {
      const c = test.crew;
      c.next = 0;
      window.bad = 0;
      const look = () => {
        for (const l of c.loads.values())
          if (l.up && l.by && c.all.some((m) => m.rides === l.by)) window.bad++;
        requestAnimationFrame(look);
      };
      look();
      test.go("ai-work");
    });
    need(
      await p
        .waitForFunction(
          () =>
            test.id() === "ai-work" &&
            test.crew.all.every((m) => !m.rides && !(m.busy && !m.job)),
          null,
          { timeout: 6000 },
        )
        .then(
          () => true,
          () => false,
        ),
      "a ride goes on after the words have changed",
    );
    await p.waitForTimeout(6000);
    need(
      !(await p.evaluate(() => window.bad)),
      "a robot carries a block with a rider on its head",
    );
  },
  // One press, one fall, also if it comes before the build stands.
  async push() {
    const p = await open(desk);
    for (const [wait, when] of [
      [null, "on a finished build"],
      [1500, "too early"],
    ]) {
      await go(p, "security");
      if (wait) {
        await p.evaluate(() => test.go("games"));
        await p.waitForTimeout(wait);
      } else await go(p, "games");
      await p.evaluate(() => {
        const me = (window.falls = { n: 0 });
        let was = null;
        const f = () => {
          if (window.falls !== me) return;
          // A second fall can begin in the frame the first one ends.
          const { leg } = test.S;
          if (leg?.kick && leg !== was) {
            me.n++;
            was = leg;
          }
          requestAnimationFrame(f);
        };
        f();
      });
      await p.locator("#push").click();
      await p.waitForTimeout(9000);
      const n = await p.evaluate(() => window.falls.n);
      need(n === 1, `"Knock the build over", pressed ${when}: ${n} falls`);
    }
  },
  async mouse() {
    const p = await open(desk);
    await go(p, "architecture");
    await p.waitForTimeout(400);
    await p.mouse.click(...(await block(p)));
    await p.waitForTimeout(500);
    need(
      await p.evaluate(() => test.busy()),
      "clicking a build does not knock it over",
    );
    await p.waitForFunction(() => !test.busy(), null, { timeout: 12000 });
    need(
      await p.evaluate(() => test.S.T === test.goal.T),
      "a knocked-over build is not rebuilt",
    );
    await p.mouse.move(700, 850);
    await p.mouse.down();
    await p.mouse.move(900, 850, { steps: 8 });
    const turned = Math.abs(await p.evaluate(() => test.turned()));
    await p.mouse.up();
    need(
      turned > 0.1,
      `dragging does not turn the scene (${turned.toFixed(2)})`,
    );
    await p.waitForTimeout(1600);
    need(
      Math.abs((await p.evaluate(() => test.V.y - test.goalV.y)) % 6.2832) <
        0.08,
      "the scene does not turn back after a drag",
    );
    const m = await p.evaluate(() => {
      // One that stands still, if there is one: a walking robot is gone before the click arrives.
      const seen = test.crew.all.filter(
          (m) => !m.hidden && !m.on && !test.crew.behind(m.x, m.z),
        ),
        m = seen.find((m) => !m.job) ?? seen[0];
      m.busy = false;
      window.pal = m;
      return test.toPx([m.x, 0.55, m.z]);
    });
    await p.mouse.click(...m);
    await p.waitForTimeout(250);
    need(
      await p.evaluate(() => test.crew.all.some((m) => m.joy > 0.5)),
      "robots do not react to a click",
    );
  },
  async links() {
    const p = await open(desk);
    for (const [i, text, hash] of [
      ["work", "Architecture", "architecture"],
      ["work", "Technical leadership", "lead-work"],
      ["top", "See what I do", "work"],
    ]) {
      await go(p, i);
      await p.waitForTimeout(700);
      await p
        .locator(".on .now a", { hasText: text })
        .first()
        .click({ timeout: 2500 })
        .catch((e) =>
          bad.push(
            `link "${text}" cannot be clicked: ${e.message.split("\n")[0]}`,
          ),
        );
      await p.waitForTimeout(900);
      const at = await p.evaluate(() => test.goal.s.el.id);
      need(at === hash, `link "${text}" leads to "${at}"`);
    }
    for (const [text, hash] of [
      ["Contact", "contact"],
      ["Toolkit", "skills"],
      ["Career", "history"],
    ]) {
      await p.locator("#panel nav > a", { hasText: text }).click();
      await p.waitForTimeout(900);
      const [at, mark] = await p.evaluate(() => [
        test.goal.s.el.id,
        document.querySelector("#panel nav [aria-current]")?.textContent,
      ]);
      need(
        at === hash && mark === text,
        `nav "${text}" leads to "${at}", marked "${mark}"`,
      );
    }
    const deep = await b.newPage(desk);
    await deep.goto(url + "#security");
    await deep.waitForFunction(() => window.ready);
    await deep.waitForTimeout(500);
    need(
      (await deep.evaluate(() => test.goal.s.el.id)) === "security",
      "a deep link does not open its section",
    );
  },
  // The groups of the whole toolkit open and close, and the address names the place on screen.
  async shelf() {
    const p = await open(desk);
    await go(p, "toolkit");
    const names = () =>
        p.evaluate(() =>
          [...document.querySelectorAll("[data-of]")]
            .filter((e) => getComputedStyle(e).visibility === "visible")
            .map((e) => e.textContent),
        ),
      data = p.locator("[data-shelf]", { hasText: "Data" });
    await data.click();
    let on = await names();
    need(
      on.length === 1 && on[0].includes("PostgreSQL"),
      `the group Data shows "${on}"`,
    );
    need(
      (await data.getAttribute("aria-pressed")) === "true",
      "an open group does not say so",
    );
    // Whatever the number on the button promises can be seen in the cube, but for a block or two at the back.
    for (const b of await p.locator("[data-shelf]").all()) {
      if ((await b.getAttribute("aria-pressed")) !== "true") await b.click();
      await p.waitForTimeout(1300);
      const [seen, all] = await p.evaluate(() => test.rack());
      need(
        seen >= all - 2,
        `${await b.textContent()}: only ${seen} of ${all} blocks can be seen`,
      );
    }
    await data.click();
    await data.press("Enter");
    on = await names();
    need(on[0]?.startsWith("Pick"), `a closed group still shows "${on}"`);
    await p.waitForTimeout(300);
    need(
      (await p.evaluate(() => location.hash)) === "#toolkit",
      "the address does not follow",
    );
    // The scroll opens groups without a word to those who listen. Whoever picks one hears its names, once.
    await p.evaluate(() => {
      window.told = 0;
      new MutationObserver(() => window.told++).observe(
        document.querySelector("[aria-live].shelf, .shelf [aria-live]"),
        {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        },
      );
    });
    const pressed = () =>
        p.evaluate(() =>
          [...document.querySelectorAll("[data-shelf]")]
            .filter((e) => e.ariaPressed === "true")
            .map((e) => e.textContent)
            .join(),
        ),
      was = await pressed();
    for (let k = 0; k < 4; k++) {
      await p.mouse.wheel(0, k < 2 ? -90 : 90);
      await p.waitForTimeout(700);
    }
    need((await pressed()) !== was, "the scroll opens no group");
    need(
      !(await p.evaluate(() => window.told)),
      "the scroll changes what is read aloud",
    );
    const [first] = await p.locator("[data-shelf]").all();
    await first.focus();
    await p.keyboard.press("Tab");
    await p.keyboard.press("Enter");
    await p.waitForTimeout(100);
    need(
      (await pressed()) === "Frameworks & libraries" &&
        (await names()).some((t) => t.includes("Express")),
      `Enter on the second group opens "${await pressed()}"`,
    );
    // Two parts of the list change: the old names go and the new ones come.
    need(
      (await p.evaluate(() => window.told)) === 1,
      "a pick is not read aloud once",
    );
    await go(p, "top");
    await p.waitForTimeout(300);
    need(
      (await p.evaluate(() => location.hash)) === "",
      "the address at the top still names another place",
    );
  },
  async keys() {
    const p = await open(desk),
      seen = [];
    for (let k = 0; k < 80; k++) {
      await p.keyboard.press("Tab");
      // A new topic is in place after about a quarter of a second.
      await p.waitForTimeout(400);
      // On a busy computer it takes longer.
      await p
        .waitForFunction(
          () => {
            const e = document.activeElement,
              at = e?.closest("section"),
              r = e?.getBoundingClientRect();
            return (
              !at ||
              (at.classList.contains("on") &&
                r.top >= 0 &&
                r.left >= 0 &&
                r.right <= innerWidth + 1 &&
                r.bottom <= innerHeight + 1)
            );
          },
          null,
          { timeout: 2000 },
        )
        .catch(() => {});
      const s = await p.evaluate(() => {
        const e = document.activeElement;
        if (!e || e === document.body) return null;
        const r = e.getBoundingClientRect(),
          c = getComputedStyle(e);
        return {
          t: e.textContent.trim().slice(0, 24),
          ok:
            r.top >= 0 &&
            r.bottom <= innerHeight + 1 &&
            r.left >= 0 &&
            r.right <= innerWidth + 1,
          on:
            !e.closest("section") ||
            e.closest("section").classList.contains("on"),
          ring: c.outlineStyle !== "none" && parseFloat(c.outlineWidth) > 0,
        };
      });
      if (!s) break;
      seen.push(s.t);
      need(s.ok, `keyboard focus on "${s.t}" is off the screen`);
      need(s.on, `keyboard focus on "${s.t}" shows another section`);
      need(s.ring, `keyboard focus on "${s.t}" has no visible ring`);
    }
    console.log(`keyboard: ${seen.length} stops, last "${seen.at(-1)}"`);
    need(
      seen.includes("jakecast@hawaii.edu"),
      "the keyboard never reaches the email address",
    );
    // The titles of the entries are buttons: Enter opens one, and it says so.
    await go(p, "architecture");
    const knob = p.locator("#architecture .knob").nth(2),
      said = () => knob.getAttribute("aria-expanded");
    await knob.focus();
    need((await said()) === "false", "a closed entry says it is open");
    await p.keyboard.press("Enter");
    await p.waitForTimeout(900);
    need(
      (await said()) === "true" &&
        (await p.evaluate(() => test.id())) === "architecture",
      "Enter does not open an entry",
    );
    need(
      (await p.locator("#architecture .knob[aria-expanded=true]").count()) ===
        1,
      "not exactly one entry says it is open",
    );
  },
  // The rings on the tabs of the present chapter and the present topic have to stand out from every ground, in the pixels and not only in the styles.
  async ring() {
    const p = await open(desk),
      grounds = new Set();
    for (const i of await p.evaluate(() =>
      [...document.querySelectorAll("main section")].map((e) => e.id),
    )) {
      await go(p, i);
      await p.keyboard.press("Shift");
      for (const tab of [
        "#panel nav a[aria-current]",
        "#marks [aria-current]",
      ]) {
        const at = await p.evaluate((tab) => {
          const e =
            document.querySelector(tab) ??
            document.querySelector("#panel nav a");
          e.focus({ preventScroll: true });
          const r = e.getBoundingClientRect();
          return {
            x: r.left - 9,
            y: r.top + r.height / 2 - 3,
            t: e.textContent,
          };
        }, tab);
        const png = await p.screenshot({
          clip: { x: at.x, y: at.y, width: 9, height: 6 },
        });
        const [best, ground] = await p.evaluate(async (png) => {
          const im = await createImageBitmap(
              await (await fetch("data:image/png;base64," + png)).blob(),
            ),
            g = new OffscreenCanvas(9, 6).getContext("2d");
          g.drawImage(im, 0, 0, 9, 6);
          const at = (x) => {
            const f = (v) =>
                (v /= 255) <= 0.03928
                  ? v / 12.92
                  : ((v + 0.055) / 1.055) ** 2.4,
              d = g.getImageData(x, 3, 1, 1).data;
            return [
              0.2126 * f(d[0]) + 0.7152 * f(d[1]) + 0.0722 * f(d[2]),
              [...d].slice(0, 3).join(),
            ];
          };
          const [G, name] = at(0);
          return [
            Math.max(
              ...[3, 4, 5].map((x) => {
                const [v] = at(x);
                return (Math.max(v, G) + 0.05) / (Math.min(v, G) + 0.05);
              }),
            ),
            name,
          ];
        }, png.toString("base64"));
        grounds.add(ground);
        need(
          best >= 3,
          `the focus ring around "${at.t}" at ${i} is hard to see (contrast ${best.toFixed(1)})`,
        );
      }
    }
    console.log(`ring: looked at on ${grounds.size} grounds`);
  },
  // On the plain page every word has to be on the screen, however narrow it is. Sections cut off what sticks out, so the width of the page says nothing.
  async narrow() {
    for (const [width, size] of [
      [320, 100],
      [360, 100],
      [393, 100],
      [393, 200],
      [1024, 100],
    ]) {
      const p = await open({ viewport: { width, height: 760 }, ...touch });
      await p.addStyleTag({ content: `html{font-size:${size}%!important}` });
      await p.evaluate(() => document.getElementById("plain").click());
      await p.waitForTimeout(400);
      const out = await p.evaluate(() => {
        const w = document.createTreeWalker(
            document.querySelector("main"),
            NodeFilter.SHOW_TEXT,
          ),
          r = document.createRange(),
          out = [];
        while (w.nextNode()) {
          const t = w.currentNode;
          if (!t.data.trim() || t.parentElement.closest(".sr,script,style"))
            continue;
          if (!t.parentElement.checkVisibility({ visibilityProperty: true }))
            continue;
          r.selectNodeContents(t);
          for (const b of r.getClientRects())
            if (b.width > 1 && (b.right > innerWidth - 3 || b.left < 3)) {
              out.push(`${t.data.trim().slice(0, 30)} (${b.right | 0} px)`);
              break;
            }
        }
        return out;
      });
      need(
        !out.length,
        `plain page, ${width} px at ${size} %: cut off: ${out.join("; ")}`,
      );
      await p.close();
    }
  },
  // The plain page backwards: nothing the keyboard reaches may hide under the bar.
  async back() {
    const p = await open({ viewport: { width: 1280, height: 720 } });
    await p.click("#plain");
    await p.locator("#lead-work").evaluate((e) => {
      e.tabIndex = -1;
      e.focus();
    });
    for (let k = 0; k < 24; k++) {
      await p.keyboard.press("Shift+Tab");
      const s = await p.evaluate(() => {
        const e = document.activeElement;
        return (
          e.closest("main") && [
            e.textContent.trim(),
            e.getBoundingClientRect().top,
            document.querySelector("header").getBoundingClientRect().bottom,
          ]
        );
      });
      if (!s) break;
      need(s[1] >= s[2] - 1, `plain page: focus on "${s[0]}" is under the bar`);
    }
  },
  async phone() {
    const p = await open(hand);
    await p.tap("#menu");
    await p.waitForTimeout(350);
    need(
      await p.locator("#panel nav > a", { hasText: "Contact" }).isVisible(),
      "the menu does not open",
    );
    await p.locator("#panel nav > a", { hasText: "Contact" }).tap();
    await p.waitForTimeout(900);
    need(
      (await p.evaluate(() => test.goal.s.el.id)) === "contact",
      "the menu does not lead to Contact",
    );
    need(
      !(await p.locator("#panel nav > a", { hasText: "Contact" }).isVisible()),
      "the menu stays open after a choice",
    );
    await go(p, "architecture");
    await p.waitForTimeout(400);
    await p.touchscreen.tap(...(await block(p)));
    await p.waitForTimeout(500);
    need(
      await p.evaluate(() => test.busy()),
      "tapping a build on a phone does nothing",
    );
    const small = await p.evaluate(() =>
      [...document.querySelectorAll(".on .now a, header a, header button")]
        .filter(
          (e) =>
            e.checkVisibility({ visibilityProperty: true }) &&
            e.getBoundingClientRect().height < 24,
        )
        .map((e) => e.textContent.trim()),
    );
    if (small.length)
      console.log(
        "phone: links under 24 px high (allowed inside sentences):",
        small.join(", "),
      );
  },
  async plain() {
    const p = await open(desk);
    await go(p, "security");
    await p.click("#plain");
    await p.waitForTimeout(500);
    const s = await p.evaluate(() => ({
      live: document.documentElement.classList.contains("live"),
      pressed: document.getElementById("plain").textContent.trim(),
      wide: document.documentElement.scrollWidth <= innerWidth,
      near: document.getElementById("security").getBoundingClientRect().top,
    }));
    need(
      !s.live && s.pressed === "Show the build",
      "Text only does not switch the scene off",
    );
    need(s.wide, "the plain page scrolls sideways");
    need(
      Math.abs(s.near) < 400,
      `Text only loses your place (${Math.round(s.near)} px away)`,
    );
    await p.screenshot({
      path: process.env.SHOTS
        ? `${process.env.SHOTS}/plain.png`
        : "dist/plain.png",
    });
    await p.click("#plain");
    await p.waitForTimeout(600);
    need(
      await p.evaluate(
        () =>
          document.documentElement.classList.contains("live") &&
          test.goal.s.el.id === "security",
      ),
      "the scene does not come back where you left it",
    );
  },
  async copy() {
    const p = await open({
      ...desk,
      permissions: ["clipboard-read", "clipboard-write"],
    });
    await p.evaluate(() => test.go("contact"));
    await p.waitForFunction(() => test.settled());
    await p.click("#copy");
    await p.waitForTimeout(300);
    need(
      await p.evaluate(
        async () =>
          (await navigator.clipboard.readText()) ===
          document.querySelector("#contact .mail a").textContent.trim(),
      ),
      "the button does not copy the address beside it",
    );
  },
  async calm() {
    const p = await open({ ...desk, reducedMotion: "reduce" });
    // Nothing is drawn while nobody does anything, and the page wakes up for whoever comes back.
    const drawn = (ms) =>
      p.evaluate(async (ms) => {
        const n = test.info().frame;
        await new Promise((done) => setTimeout(done, ms));
        return test.info().frame - n;
      }, ms);
    await p.waitForTimeout(6500);
    const asleep = await drawn(1000);
    await p.mouse.move(300, 300);
    await p.mouse.move(320, 310);
    const awake = await drawn(1000);
    need(
      asleep <= 2 && awake > 10,
      `reduced motion: ${asleep} pictures a second at rest, ${awake} after a movement of the mouse`,
    );
    for (const i of ["top", "ai-work", "skills-ai", "cars"]) {
      await p.evaluate((i) => test.go(i), i);
      await p.waitForFunction(() => test.settled());
      await p.waitForTimeout(500);
      const a = await p.screenshot();
      await p.waitForTimeout(600);
      need(
        !Buffer.compare(a, await p.screenshot()),
        `reduced motion: section ${i} still moves`,
      );
      need(
        await p.evaluate(() => test.S.T === test.goal.T),
        `reduced motion: section ${i} is not built at once`,
      );
    }
    // A story shows the picture of the place one has scrolled to, without the way there.
    for (const [id, k, part] of [
      ["lead-work", 0, 0.5],
      ["lead-work", 2, 0.4],
      ["lead-work", 1, 0.8],
      ["approach", 1, 0.5],
      ["approach", 2, 0.3],
    ]) {
      const u = await p.evaluate(
        async ([id, k, part]) => {
          const s = test.secs.find((s) => s.el.id === id).steps[k];
          scrollTo(0, s.from + (s.to - s.from) * part);
          for (let n = 0; n < 3; n++) await new Promise(requestAnimationFrame);
          return test.tale().u;
        },
        [id, k, part],
      );
      need(
        u.every((v, n) => Math.abs(v - (n < k ? 1 : n > k ? 0 : part)) < 0.01),
        `reduced motion: ${id}, entry ${k + 1} at ${part} shows ${u}`,
      );
    }
  },
  async bare() {
    for (const [name, options] of [
      ["desktop", desk],
      ["phone", hand],
    ]) {
      const p = await b.newPage({ ...options, javaScriptEnabled: false });
      await p.goto(url);
      need(
        (await p.locator("section h1, section h2").count()) ===
          (await p.locator("main section").count()),
        `no JavaScript, ${name}: headings missing`,
      );
      need(
        await p.locator("#contact .mail a").isVisible(),
        `no JavaScript, ${name}: email missing`,
      );
    }
    const p = await b.newPage(desk);
    await p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (k, ...a) {
        return /webgl/.test(k) ? null : get.call(this, k, ...a);
      };
    });
    await p.goto(url);
    await p.waitForTimeout(1500);
    need(
      await p.evaluate(
        () =>
          !document.documentElement.classList.contains("live") &&
          document.querySelector("#contact .mail a").checkVisibility(),
      ),
      "without WebGL the plain page is not shown",
    );
  },
};
await together(
  // "node checks/touch.mjs keys phone" runs only those.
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
finish("touch", bad);
