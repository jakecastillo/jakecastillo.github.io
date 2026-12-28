// What the scenes say, not only that they move: a change that fails its check does not ship, the AI result gets its tick once somebody has looked, the first break is the loudest, and the last build shows that it is made of the same tools.
import { launch, url, together, warp } from "./page.mjs";
const kinds = {
    desktop: { viewport: { width: 1440, height: 900 } },
    phone: {
      viewport: { width: 393, height: 760 },
      isMobile: true,
      hasTouch: true,
    },
  },
  b = await launch(),
  bad = [];
const parts = {
  async gate(p, say) {
    const seen = await p.evaluate(() => {
      test.go("delivery");
      skip(260, () => {});
      const [crate] = test.part("gate", "item").filter((_, n) => n === 3),
        lights = test.part("gate", "light"),
        out = { crate, n: 0, late: 0, app: 0, lamp: 0, cross: 0, big: 0 };
      let steady = 0,
        was = null;
      // Once round the belt, and a little more.
      skip(2300, () => {
        const u = test.belt(),
          size = test.data[crate * 4 + 3],
          alarm = u > 0.43 && u < 0.57,
          calm = u < 0.4 || u > 0.6;
        out.n++;
        if (u > 0.72 && size > 0.01) out.late++;
        if (u > 0.2 && u < 0.6 && size > 0.8) out.big++;
        if (u > 0.59 && test.sign_(crate) === "app-window") out.app++;
        steady = was === alarm ? steady + 1 : 0;
        was = alarm;
        if (steady > 3 && (alarm || calm))
          for (const i of lights)
            if (test.sign_(i) !== (alarm ? "x" : "check")) out.lamp++;
        if (alarm && test.sign_(crate) === "x") out.cross++;
      });
      return out;
    });
    if (!seen.big) say("the change that fails is never on the belt");
    if (!seen.cross) say("the change that fails has no cross");
    if (seen.late || seen.app) say("a change that failed its check ships");
    if (seen.lamp)
      say(`the lights on the gate say something else (${seen.lamp} looks)`);
  },
  async glass(p, say) {
    for (const [part, sign] of [
      [0.35, "sparkle"],
      [0.8, "check"],
      [0.35, "sparkle"],
    ]) {
      const is = await p.evaluate((part) => {
        const s = test.secs.find((s) => s.el.id === "ai-work").steps[1];
        scrollTo(0, s.from + (s.to - s.from) * part);
        skip(260, () => {});
        return test.sign_(test.part("laptop", "ai")[0]);
      }, part);
      if (is !== sign)
        say(`at ${part} of the step the AI part shows ${is}, not ${sign}`);
    }
  },
  async weight(p, say, kind) {
    const hit = (from, to) =>
      p.evaluate(
        ([from, to]) => {
          test.go(from);
          skip(300, () => {});
          test.go(to);
          let on = 0,
            all = 0,
            two = 0;
          skip(170, () => {
            all = Math.max(all, test.shake.v);
            if (test.settled()) on = Math.max(on, test.shake.v);
            if (test.spill() < 900) two++;
          });
          return { on, all, two };
        },
        [from, to],
      );
    const first = await hit("work", "architecture"),
      work = await hit("ai-work", "delivery"),
      hobby = await hit("games", "cars"),
      last = await hit("cars", "contact"),
      f = (v) => v.toFixed(2);
    if (!(first.on > work.on * 1.6 && work.on > hobby.on * 1.5))
      say(`landings weigh ${f(first.on)}, ${f(work.on)} and ${f(hobby.on)}`);
    if (last.on) say(`the table lands with a shake of ${f(last.on)}`);
    if (first.all > 0.33) say(`a shake of ${f(first.all)}`);
    if (!first.two || first.two > 63)
      say(`two colours on the floor for ${first.two} pictures`);
    if (work.two) say("the floor bursts in an ordinary change");
    return `${kind}: first break ${f(first.on)}, work ${f(work.on)}, hobby ${f(hobby.on)}, table ${f(last.on)}`;
  },
  async table(p, say) {
    const at = (part, n = 200) =>
      p.evaluate(
        ([part, n]) => {
          const s = test.secs.at(-1).steps.at(-1);
          scrollTo(0, part === 1 ? 1e7 : s.from + (s.to - s.from) * part);
          skip(n, () => {});
          const c = test.crew,
            [l] = test.part("table", "letter");
          return {
            open: test.kit.v,
            letter: [...test.data.slice(l * 4, l * 4 + 3)],
            sign: test.sign_(l),
            carried: c.loads.size,
            away: c.all.filter(
              (m) =>
                m.job ||
                m.hidden ||
                Math.abs(
                  Math.atan2(
                    Math.sin(m.yaw - c.viewer),
                    Math.cos(m.yaw - c.viewer),
                  ),
                ) > 0.6,
            ).length,
            names: test.names().map((n) => n.text),
          };
        },
        [part, n],
      );
    const early = await at(0.4, 300),
      end = await at(1, 420);
    if (early.open) say("the tools appear on the table too early");
    if (end.open < 1) say("the tools do not appear on the table");
    if (end.carried) say("a robot still carries a block at the end");
    if (end.away > 1) say(`${end.away} robots do not come to the front`);
    if ((await at(0.4)).open)
      say("the tools stay on the table on the way back");
    // The letter goes to the seat of the visitor, touches nothing, and stays there.
    await at(1);
    const hits = await p.evaluate(() => {
      const [l] = test.part("table", "letter"),
        box = (i) => [...test.data.slice(i * 4, i * 4 + 3)];
      document.dispatchEvent(new Event("copied"));
      let n = 0;
      skip(60, () => {
        const a = box(l);
        for (let i = 0; i < 64; i++)
          if (i !== l && box(i).every((v, k) => Math.abs(v - a[k]) < 0.96)) n++;
      });
      return n;
    });
    if (hits) say(`the letter goes through another block (${hits} looks)`);
    const sent = await at(1);
    if (sent.sign !== "check" || sent.letter[0] < 0.7)
      say("the letter does not go to the visitor");
    await p.evaluate(() => (test.go("cars"), skip(300, () => {})));
    const back = await at(0.4, 300);
    if (back.sign !== "check" || back.letter[0] < 0.7)
      say("the letter is back in the middle after a while");
  },
};
const told = [];
await together(
  Object.entries(kinds).flatMap(([kind, options]) =>
    Object.entries(parts).map(([part, run]) => async () => {
      const p = await b.newPage(options),
        say = (t) => bad.push(`${kind}: ${t}`);
      p.on("pageerror", (e) => say(e.message));
      await p.addInitScript(warp, 7);
      await p.goto(url);
      await p.waitForFunction(() => window.ready);
      await p.evaluate(() => skip(120, () => {}));
      const t = await run(p, say, kind);
      if (t) told.push(t);
      await p.close();
    }),
  ),
);
await b.close();
console.log(told.sort().join("\n"));
console.log(bad.length ? bad.sort().join("\n") : "story: all good");
process.exitCode = bad.length ? 1 : 0;
