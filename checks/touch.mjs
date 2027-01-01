// Uses the page the way visitors do: clicks, taps, drags, the keyboard and reduced motion.
import * as T from "three";
import { build } from "../src/gr86.mjs";
import {
  comes,
  go,
  hand,
  launch,
  rulers,
  run,
  screens,
  url,
  visit,
} from "./page.mjs";
const { desktop, phone } = screens,
  b = await launch(),
  bad = [];
const say = (what) => bad.push(what),
  need = (ok, what) => ok || say(what),
  open = (options, more) => visit(b, options, say, more);
// Runs in the page before it loads: goes somewhere on the fast clock, and lets time pass until something is true, or for so many seconds.
const quick = () => {
  window.until = (done, secs) => {
    for (let n = 0; n < secs * 60; n++) {
      if (done()) return true;
      skip(1, () => {});
    }
    return false;
  };
  window.reach = (id, frames = 0) => {
    test.go(id);
    dispatchEvent(new Event("scroll"));
    skip(5 + frames, () => {});
    return !!frames || window.until(test.settled, 20);
  };
};
// A page on the fast clock.
const swift = () =>
  open(desktop, { seed: 7, before: (p) => p.addInitScript(quick) });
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
    const p = await swift();
    for (const [id, after] of [
      ["contact", "security"],
      ["contact", "lead-work"],
    ])
      need(
        await p.evaluate(
          ([id, after]) =>
            window.reach(id) &&
            window.until(
              () => [...test.crew.loads.values()].some((l) => l.crew && l.up),
              90,
            ) &&
            test.kick() &&
            (skip(4, () => {}), window.reach(after)) &&
            test.mode().live,
          [id, after],
        ),
        `knocking over section ${id} while two robots work and scrolling on loses the scene, or nobody works`,
      );
  },
  // A robot that is clicked on while it carries a block still brings it home. They carry some when a build that was knocked over is put up again.
  async greet() {
    const p = await swift();
    for (const id of ["delivery", "contact"]) {
      const [met, home] = await p.evaluate((id) => {
        window.reach(id);
        test.kick();
        const met = window.until(() => {
          const l = [...test.crew.loads.values()].find((l) => l.up && l.by);
          if (l) test.crew.greet(l.by);
          return !!l;
        }, 10);
        return [
          met,
          window.until(() => !test.busy() && !test.crew.loads.size, 12),
        ];
      }, id);
      need(met, `no robot carries a block in section ${id}`);
      need(home, `a greeted robot keeps its block in section ${id}`);
    }
  },
  // The words change while one robot rides on another: both are free again, and nobody works with a rider on its head.
  async ride() {
    const p = await swift();
    const [up, free, laden] = await p.evaluate(() => {
      // Not where all of them have a part in the story.
      window.reach("contact");
      const c = test.crew;
      // Nobody mounts where it would end up in front of the words, so the first pair that may do so is taken.
      const mount = () => {
        for (const a of c.all)
          for (const b of c.all) {
            if (a === b) continue;
            for (const m of c.all) c.stop(m);
            c.next = 1e9;
            a.job = c.ride(a, b);
            window.until(() => !a.job || a.on, 4.5);
            if (a.on) return true;
          }
        return false;
      };
      if (!mount()) return [false];
      c.next = 0;
      let laden = false;
      const look = () => {
        for (const l of c.loads.values())
          laden ||= !!l.up && !!l.by && c.all.some((m) => m.rides === l.by);
        return false;
      };
      test.go("ai-work");
      dispatchEvent(new Event("scroll"));
      const free = window.until(() => {
        look();
        return (
          test.id() === "ai-work" &&
          c.all.every((m) => !m.rides && !(m.busy && !m.job))
        );
      }, 6);
      window.until(look, 6);
      return [true, free, laden];
    });
    need(up, "no robot rides on another");
    if (!up) return;
    need(free, "a ride goes on after the words have changed");
    need(!laden, "a robot carries a block with a rider on its head");
  },
  // A press takes a picture with something on it, and it goes with its section. Everybody rides along when the car goes sideways, and gets out again.
  async hobbies() {
    const p = await swift();
    const got = await p.evaluate(() => {
      const print = document.getElementById("print"),
        film = print.firstElementChild;
      window.reach("away");
      const early = print.hidden;
      document.getElementById("shoot").click();
      const taken = window.until(() => !print.hidden, 3),
        px = film.getContext("2d").getImageData(0, 0, 9, 9).data;
      window.reach("cars");
      const gone = print.hidden;
      document.getElementById("rev").click();
      // Where everybody is, seen from the car, as long as they are off the floor.
      const { car } = test.garage,
        seen = [],
        watch = (done) => () => {
          const { x, z, a, roll, pitch } = car.at,
            c = Math.cos(a),
            s = Math.sin(a);
          for (const m of crew)
            if (m.on || m.fly) {
              const far = m.x + 0.3 - car.driven - x,
                l = far * c - (m.z - z) * s,
                w = far * s + (m.z - z) * c;
              seen.push([l - 0.3, m.y + w * roll - l * pitch, w]);
            }
          return done();
        };
      const crew = test.crew.all,
        aboard = window.until(
          watch(() => crew.every((m) => m.on)),
          9,
        ),
        sideways = window.until(
          watch(() => car.at.a > 6),
          6,
        ),
        out = window.until(
          watch(() => !car.drift && crew.every((m) => !m.on && !m.fly)),
          6,
        );
      // Whoever leaves in the middle of it leaves nobody hanging in the air.
      document.getElementById("rev").click();
      window.until(() => test.garage.car.at.a > 3, 15);
      window.reach("contact");
      const safe =
        !test.garage.car.drift &&
        window.until(() => crew.every((m) => m.y < 0.05 || m.on), 4);
      // Asked for before the car stands, it goes as soon as it does. The text page ends it.
      const rev = document.getElementById("rev");
      test.go("cars");
      window.until(() => test.goal.s.el.id === "cars", 5);
      const rising = test.S.T !== test.goal.T || test.busy();
      rev.click();
      const waits = rising && !test.crew.aboard,
        later = window.until(() => car.at.a > 3, 20),
        down = rev.hasAttribute("aria-disabled");
      document.getElementById("plain").click();
      const ended = !test.crew.aboard && !car.drift;
      document.getElementById("plain").click();
      return {
        early,
        taken,
        filled: px[3] === 255,
        gone,
        aboard,
        sideways,
        out,
        safe,
        waits,
        later,
        down,
        ended,
        seen,
      };
    });
    // Nobody goes through the car on the way up, during the ride or on the way down.
    const { seen, ...rest } = got,
      kit = build(T),
      down = new T.Vector3(0, -1, 0),
      ray = new T.Raycaster(),
      tops = {},
      top = (x, z) => {
        const at = [x.toFixed(1), z.toFixed(1)];
        return (tops[at] ??= (() => {
          ray.set(new T.Vector3(+at[0], 9, +at[1]), down);
          return ray.intersectObject(kit, true)[0]?.point.y ?? 0;
        })());
      };
    kit.updateMatrixWorld(true);
    const deep = Math.max(...seen.map(([x, y, z]) => top(x, z) - y));
    need(seen.length > 100, `the drift: only ${seen.length} looks at the crew`);
    need(
      deep < 0.2,
      `the drift: somebody is ${deep.toFixed(2)} inside the car`,
    );
    for (const k in rest) need(rest[k], `the picture or the drift: not ${k}`);
  },
  // On a phone, too, the car goes when it is tapped, and the pressed button does not move the page.
  async tapped() {
    const p = await open(phone);
    await go(p, "cars");
    await p.waitForTimeout(1500);
    const tall = () =>
        p.evaluate(
          () => document.getElementById("rev").parentElement.offsetHeight,
        ),
      before = await tall();
    await p.tap("#rev");
    await p.waitForTimeout(300);
    need((await tall()) === before, "a pressed button moves the words");
    need(
      await comes(p, () => test.garage.car.at.a > 1, null, 9000),
      "the car does not go when it is tapped on a phone",
    );
  },
  // On the smallest phone the bar leads on from every chapter, a card opens wherever it is tapped, and the picture goes when the phone is turned.
  async small() {
    const p = await open({ ...phone, viewport: { width: 360, height: 640 } });
    await p.tap("#cue");
    need(
      await comes(p, () => test.goal.s.el.id === "work"),
      "the words in the bar lead nowhere",
    );
    await go(p, "work");
    // The cards fade in.
    await p.waitForTimeout(500);
    const card = await p.locator("#work .fact").last().boundingBox();
    await p.touchscreen.tap(card.x + card.width - 14, card.y + card.height - 9);
    need(
      await comes(p, () => test.goal.s.el.id === "lead-work"),
      "a card opens only at its title",
    );
    const missing = await p.evaluate(async () => {
      const out = [],
        edge = document.getElementById("menu").getBoundingClientRect().left;
      for (const s of test.secs) {
        test.go(s.el.id);
        dispatchEvent(new Event("scroll"));
        await new Promise((done) => setTimeout(done, 200));
        const next = document
          .querySelector("#marks a[aria-current] + a")
          ?.getBoundingClientRect();
        if (next && (next.top > innerHeight - 20 || next.right > edge))
          out.push(s.el.id);
      }
      return out;
    });
    need(!missing.length, `the bar does not lead on from ${missing}`);
    await go(p, "away");
    await p.tap("#shoot");
    const shown = () => !document.getElementById("print").hidden;
    need(await comes(p, shown), "no picture on a phone");
    need(await p.textContent("#say"), "nobody says that a picture is taken");
    await p.setViewportSize({ width: 640, height: 360 });
    need(
      await comes(p, () => document.getElementById("print").hidden, null, 2000),
      "the picture lies over the text page",
    );
  },
  // Before the scene has arrived the heading fits, and the menu opens.
  async early() {
    const p = await b.newPage(phone);
    await p.route(/scene\.\w+\.js/, () => {});
    await p.goto(url);
    for (const width of [360, 393, 430]) {
      await p.setViewportSize({ width, height: 850 });
      const right = await p.evaluate(() => {
        const r = document.createRange();
        r.selectNodeContents(document.querySelector("#first b"));
        return Math.max(...[...r.getClientRects()].map((q) => q.right));
      });
      need(
        right <= width - 8,
        `the first heading ends at ${right} of ${width}`,
      );
    }
    await p.tap("#menu");
    need(
      await p.locator('#panel a[href="#contact"]').isVisible(),
      "the menu waits for the scene",
    );
    await p.close();
  },
  // One press, one fall, also if it comes before the build stands.
  async push() {
    const p = await swift();
    for (const early of [false, true]) {
      const [stood, n] = await p.evaluate((early) => {
        window.reach("security");
        window.reach("games", early ? 10 : 0);
        const stood = test.settled();
        document.getElementById("push").click();
        let n = 0,
          was = null;
        // A second fall can begin in the frame the first one ends.
        window.until(() => {
          const { leg } = test.S;
          if (leg?.kick && leg !== was) {
            n++;
            was = leg;
          }
          return false;
        }, 9);
        return [stood, n];
      }, early);
      need(stood !== early, "the button is not pressed at the right moment");
      need(
        n === 1,
        `"Knock the build over", pressed ${early ? "too early" : "on a finished build"}: ${n} falls`,
      );
    }
  },
  async mouse() {
    const p = await open(desktop);
    await go(p, "architecture");
    await p.waitForTimeout(400);
    await p.mouse.click(...(await block(p)));
    await p.waitForTimeout(500);
    need(
      await p.evaluate(() => test.busy()),
      "clicking a build does not knock it over",
    );
    await p.waitForFunction(() => !test.busy(), null, { timeout: 12000 });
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
  },
  // A thumb goes up in an arc from the corner of the screen. That scrolls, and nothing turns before. A move to the side does turn it.
  async thumb() {
    const p = await open(phone),
      cdp = await p.context().newCDPSession(p),
      touch = (type, at) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: at ? [{ x: at[0], y: at[1] }] : [],
        }),
      // Along a way in steps of a frame. Says how far the scene has turned and the page has scrolled.
      draw = async (way) => {
        await go(p, "architecture");
        await p.waitForTimeout(700);
        const from = await p.evaluate(() => scrollY);
        let most = 0;
        for (let n = 0; n <= 24; n++) {
          await touch(n ? "touchMove" : "touchStart", way(n / 24));
          await p.waitForTimeout(16);
          most = Math.max(most, await p.evaluate(() => test.turned()));
        }
        await touch("touchEnd");
        await p.waitForTimeout(300);
        return [most, (await p.evaluate(() => scrollY)) - from];
      },
      // The joint of the thumb is in the corner, and the thumb swings round it.
      arc = (joint, r, a, b) => (t) => {
        const w = ((a + (b - a) * t) * Math.PI) / 180;
        return [joint[0] + r * Math.cos(w), joint[1] - r * Math.sin(w)];
      };
    for (const [who, way] of [
      ["right thumb", arc([400, 740], 200, 165, 100)],
      ["left thumb", arc([-7, 740], 200, 15, 80)],
      ["flat right thumb", arc([420, 760], 260, 170, 125)],
      ["straight finger", (t) => [200, 700 - 260 * t]],
      ["slanted finger", (t) => [330 - 110 * t, 700 - 220 * t]],
    ]) {
      const [turned, scrolled] = await draw(way);
      need(
        turned < 0.01,
        `${who}: the scene turns by ${turned.toFixed(2)} while scrolling`,
      );
      need(scrolled > 60, `${who}: the page scrolls by ${scrolled} px only`);
    }
    const [turned, scrolled] = await draw((t) => [320 - 220 * t, 640 - 8 * t]);
    need(turned > 0.3, `a swipe to the side does not turn the scene`);
    need(Math.abs(scrolled) < 5, "a swipe to the side scrolls the page");
  },
  // A link on a board in the scene can be hit.
  async links() {
    const p = await open(desktop);
    await go(p, "work");
    await p
      .locator(".on .now a", { hasText: "Technical leadership" })
      .first()
      .click({ timeout: 2500 });
    need(
      await comes(p, () => test.id() === "lead-work"),
      "the link to Technical leadership leads somewhere else",
    );
  },
  // The groups of the whole toolkit open and close, and the address names the place on screen.
  async shelf() {
    const p = await open(desktop);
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
        (await names()).some((t) => t.includes("Fastify")),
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
    const p = await open(desktop),
      seen = [];
    for (let k = 0; k < 80; k++) {
      await p.keyboard.press("Tab");
      // A new topic is in place after about a quarter of a second. On a busy computer it takes longer.
      await p.waitForTimeout(400);
      const there = await comes(
        p,
        () => {
          const e = document.activeElement,
            at = e?.closest("section"),
            r = e?.getBoundingClientRect();
          return (
            !e ||
            e === document.body ||
            ((!at || at.classList.contains("on")) &&
              r.top >= 0 &&
              r.left >= 0 &&
              r.right <= innerWidth + 1 &&
              r.bottom <= innerHeight + 1)
          );
        },
        null,
        2000,
      );
      const s = await p.evaluate(() => {
        const e = document.activeElement;
        if (!e || e === document.body) return null;
        const c = getComputedStyle(e);
        return {
          t: e.textContent.trim().slice(0, 24),
          ring: c.outlineStyle !== "none" && parseFloat(c.outlineWidth) > 0,
        };
      });
      if (!s) break;
      seen.push(s.t);
      need(
        there,
        `keyboard focus on "${s.t}" is off the screen, or in a section that is not shown`,
      );
      need(s.ring, `keyboard focus on "${s.t}" has no visible ring`);
    }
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
    const p = await open(desktop);
    await p.evaluate(rulers);
    for (const i of await p.evaluate(() => test.ids())) {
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
        const best = await p.evaluate(async (png) => {
          const im = await createImageBitmap(
              await (await fetch("data:image/png;base64," + png)).blob(),
            ),
            g = new OffscreenCanvas(9, 6).getContext("2d");
          g.drawImage(im, 0, 0, 9, 6);
          const at = (x) => g.getImageData(x, 3, 1, 1).data;
          return Math.max(
            ...[3, 4, 5].map((x) => window.contrast(at(x), at(0))),
          );
        }, png.toString("base64"));
        need(
          best >= 3,
          `the focus ring around "${at.t}" at ${i} is hard to see (contrast ${best.toFixed(1)})`,
        );
      }
    }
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
      const p = await open({ viewport: { width, height: 760 }, ...hand });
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
    const p = await open(phone);
    await go(p, "architecture");
    await p.waitForTimeout(400);
    await p.touchscreen.tap(...(await block(p)));
    need(
      await comes(p, () => test.busy(), null, 1000),
      "tapping a build on a phone does nothing",
    );
    // Fingers cannot hover, so a tap shows the name.
    await go(p, "skills-cloud");
    await p.waitForTimeout(500);
    const [x, y] = await p.evaluate(() => {
      const i = [...test.grid.keys()].find((i) =>
        test.goal.s.groups.includes(test.grid[i]),
      );
      return test.toPx([...test.data.slice(i * 4, i * 4 + 3)]);
    });
    await p.touchscreen.tap(x, y);
    need(
      await comes(
        p,
        () => getComputedStyle(document.getElementById("tag")).opacity === "1",
        null,
        1500,
      ),
      "tapping a toolkit block on a phone shows no name",
    );
  },
  async copy() {
    const p = await open({
      ...desktop,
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
    const p = await open({ ...desktop, reducedMotion: "reduce" });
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
    // It stays awake for five seconds, and a busy computer draws only a few pictures in one.
    const awake = await drawn(4000);
    need(
      asleep <= 2 && awake > 10,
      `reduced motion: ${asleep} pictures in a second at rest, ${awake} in four after a movement of the mouse`,
    );
    // Coming back to a section must not show what was left of its words the first time.
    for (const i of ["top", "ai-work", "skills-ai", "cars", "ai-work"]) {
      await go(p, i);
      await p.waitForTimeout(500);
      const a = await p.screenshot();
      await p.waitForTimeout(600);
      need(
        !Buffer.compare(a, await p.screenshot()),
        `reduced motion: section ${i} still moves`,
      );
      need(
        await p.evaluate(() => test.shown()),
        `reduced motion: section ${i} does not show its own words alone`,
      );
    }
    // Every entry shows how it ends: the padlocks are shut in the first one, and in the second only the good change is inside.
    const lock = async (k) => {
      await go(p, "security", k);
      await p.waitForTimeout(400);
      return p.evaluate(() => {
        const at = (tag) => {
          const [i] = test.part("lock", tag);
          return [...test.data.slice(i * 4, i * 4 + 3)];
        };
        return {
          top: Math.max(
            ...test.part("lock", "shackle").map((i) => test.data[i * 4 + 1]),
          ),
          good: at("good")[2],
          bad: at("bad")[2],
        };
      });
    };
    const [one, two] = [await lock(0), await lock(1)];
    need(
      one.top < 5.6 && two.top < 5.6,
      `reduced motion: a padlock is open at ${Math.max(one.top, two.top).toFixed(2)}`,
    );
    need(
      one.good > 0.4 && two.good < -0.4 && two.bad > 0.4,
      `reduced motion: the changes are at ${JSON.stringify([one, two])}`,
    );
    await go(p, "games");
    need(
      !(await p.evaluate(
        () => document.querySelector(".hint.tap").offsetHeight,
      )),
      "reduced motion still offers knocking things over",
    );
    // A story shows how the entry one has scrolled to ends, without the way there.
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
        u.every((v, n) => Math.abs(v - +(n <= k)) < 0.01),
        `reduced motion: ${id}, entry ${k + 1} at ${part} shows ${u}`,
      );
    }
  },
};
await run("touch", jobs, bad);
await b.close();
