// What the scenes say, not only that they move: a change that fails its check does not ship, the AI result gets its tick once somebody has looked, the requirements become the release on the boat, the bridge stands without what was only assumed, the first break is the loudest, and the last build shows that it is made of the same tools.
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
// Goes to a share of an entry and lets everything come to rest there.
const stand = (p, id, k, part, n = 260) =>
  p.evaluate(
    ([id, k, part, n]) => {
      const s = test.secs.find((s) => s.el.id === id).steps[k];
      scrollTo(0, s.from + (s.to - s.from) * part);
      skip(n, () => {});
      // Every block of a part of the build, as [x, y, z], and its sign.
      test.blocks = (fig, tag) =>
        test
          .part(fig, tag)
          .map((i) => ({
            at: [...test.data.slice(i * 4, i * 4 + 3)],
            sign: test.sign_(i),
            light: test.data[512 + i * 4],
          }))
          .sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1]);
    },
    [id, k, part, n],
  );
// Straight to the last entry of a section: its story is played, not skipped, and does not take long. "seen" is looked at in every picture.
const hurry = async (p, say, { from, id, seen, most }) => {
  await stand(p, from, 0, 0.3);
  const o = await p.evaluate(
    ([id, seen]) => {
      const { steps } = test.secs.find((s) => s.el.id === id),
        q = steps.at(-1),
        look = new Function(`return ${seen}`)(),
        out = { up: 0, end: 0, n: 0 };
      scrollTo(0, q.from + (q.to - q.from) * 0.98);
      skip(700, () => {
        if (test.goal.b !== q || test.busy() || test.S.T !== test.goal.T)
          return;
        out.n++;
        if (look()) out.up++;
        if (!out.end && test.settled()) out.end = out.n;
      });
      return out;
    },
    [id, String(seen)],
  );
  if (o.up < 6) say(`${id}: whoever jumps to its end does not see its story`);
  if (!o.end || o.end > most * 60)
    say(`${id}: its story takes ${o.end} pictures after a jump to its end`);
  return `${id} told in ${(o.end / 60).toFixed(1)} s, ${o.up} pictures of it`;
};
// Slowly over every border between two entries, there and back: no block may jump.
const borders = async (p, say, id) => {
  let most = 0;
  for (const [k, way] of [
    [1, 1],
    [1, -1],
    [2, 1],
    [2, -1],
  ]) {
    await stand(p, id, way > 0 ? k - 1 : k, way > 0 ? 0.8 : 0.2);
    const far = await p.evaluate(
      ([id, k, way]) => {
        const y = test.secs.find((s) => s.el.id === id).steps[k].from,
          held = () => new Set([...test.crew.loads.values()].map((l) => l.id));
        let was = null,
          had = new Set(),
          far = 0,
          n = 0;
        // Going back, an entry closes this far behind its border.
        const past = 0.075 * innerHeight;
        scrollTo(0, y - way * past);
        skip(90, () => {});
        skip(200, () => {
          const at = test.data.slice(0, 256),
            has = held();
          if (was)
            for (let i = 0; i < 64; i++)
              if (!has.has(i) && !had.has(i))
                far = Math.max(
                  far,
                  Math.hypot(
                    ...[0, 1, 2].map((a) => at[i * 4 + a] - was[i * 4 + a]),
                  ),
                );
          was = at;
          had = has;
          scrollTo(0, y + way * Math.min(past, ++n - past));
        });
        return far;
      },
      [id, k, way],
    );
    most = Math.max(most, far);
  }
  if (most > 0.15)
    say(`${id}: a block jumps ${most.toFixed(2)} at the border of two entries`);
};
const near = (a, b, by = 0.01) => a.every((v, i) => Math.abs(v - b[i]) < by);
// Where the blocks of some parts are, all in one list.
const spots = (p, fig, tags) =>
  p.evaluate(
    ([fig, tags]) => tags.flatMap((t) => test.blocks(fig, t)),
    [fig, tags],
  );
const parts = {
  async bridge(p, say, kind) {
    const id = "approach",
      pier = ["pierA", "pierB", "pierC", "pierD"],
      moves = [...pier, "span", "swapA", "swapB"],
      all = (tags) => spots(p, "bridge", tags),
      level = async (when) => {
        for (const { at } of await all(["deck", "span", "swapA", "swapB"]))
          if (
            Math.abs(at[1] - 2.52) > 0.01 ||
            Math.abs(Math.abs(at[2]) - 0.5) > 0.01
          )
            say(
              `the bridge is not whole ${when}: a block at ${at.map((v) => v.toFixed(2))}`,
            );
      };
    await stand(p, id, 0, 0.01, 400);
    const start = await all(moves);
    if ((await all(pier)).some(({ at }) => Math.hypot(at[0], at[2]) > 0.8))
      say("the pier does not stand under the middle");
    await stand(p, id, 0, 0.99);
    for (const { at, sign } of await all(pier)) {
      if (Math.abs(at[0]) < 1.5 && at[1] < 2)
        say("the pier still stands under the span");
      if (sign !== "question") say(`the pier says ${sign}`);
    }
    if ((await all(["span"])).some((b) => b.sign !== "warning"))
      say("no warning on the span without a pier");
    await level("without its pier");
    // The load goes all the way over it. The ticks come when it has left the span, and no name is in its way.
    for (const part of [
      0.02, 0.2, 0.36, 0.45, 0.53, 0.62, 0.8, 0.98, 0.45, 0.2,
    ]) {
      await stand(p, id, 1, part, 150);
      const load = await all(["pierB", "pierD"]),
        span = await all(["span"]),
        x = load[0].at[0],
        low = Math.min(...span.map((b) => b.at[1])),
        ok = span.filter((b) => b.sign === "check").length;
      // On the way back they stay a moment longer.
      if (x > 1.5 ? ok < 8 : x < 1.2 && ok)
        say(`${ok} ticks on the span with the load at ${x.toFixed(1)}`);
      if (part === 0.36 && low > 2.2) say("the span does not give way");
      if (Math.abs(x) > 1.6 && low < 2.51) say("the span stays bent");
      const hit = await p.evaluate(() => {
        const own = [
          ...test.part("bridge", "pierB"),
          ...test.part("bridge", "pierD"),
        ].map((i) => test.toPx([...test.data.slice(i * 4, i * 4 + 3)]));
        return test
          .names()
          .filter(({ box: b }) =>
            own.some(
              ([x, y]) =>
                x > b.left && x < b.right && y > b.top && y < b.bottom,
            ),
          )
          .map((n) => n.text);
      });
      if (hit.length) say(`"${hit}" covers the load at ${part}`);
    }
    await stand(p, id, 2, 0.24);
    const [out] = await all(["swapA"]);
    if (out.at[2] < 1.1 || out.sign !== "file-text")
      say("the first section does not come out with its note");
    await stand(p, id, 2, 0.99);
    await level("at the end");
    await stand(p, id, 0, 0.01);
    for (const [i, { at }] of (await all(moves)).entries())
      if (!near(start[i].at, at)) say(`block ${i} is not back in its place`);
    await borders(p, say, id);
    return `${kind}: ${await hurry(p, say, {
      from: "history",
      id,
      seen: () =>
        ["pierA", "pierB", "pierC", "pierD"].some((t) => {
          const [i] = test.part("bridge", t);
          return (
            Math.abs(test.data[i * 4 + 2]) > 1.5 ||
            (t === "pierB" &&
              Math.abs(test.data[i * 4]) < 3 &&
              test.data[i * 4 + 1] > 3)
          );
        }),
      most: 2.8,
    })}`;
  },
  async boat(p, say, kind) {
    const all = () =>
      p.evaluate(() => {
        const o = {};
        for (const t of ["boat", "sail", "need1", "need2", "need3", "app"])
          o[t] = test.blocks("lighthouse", t);
        return { ...o, file: test.blocks("lighthouse", "bandA") };
      });
    await stand(p, "lead-work", 0, 0.01, 400);
    const start = await all();
    if (start.need3[0].at[0] > -2 || start.need2[0].at[2] < 1.4)
      say("the requirements do not lie at the foot of the tower");
    await stand(p, "lead-work", 0, 0.99);
    const built = await all(),
      // How high the stair is over each block of the hull.
      over = built.boat.map(
        ({ at: [x] }) =>
          [...built.sail, ...built.need1, ...built.need2, ...built.need3]
            // The crooked one leans out, but stands over the same block.
            .filter(({ at }) => Math.abs(at[0] - x) < 0.1).length,
      );
    if (`${over}` !== "1,2,3,0,0") say(`the boat carries ${over}`);
    if (built.need2[0].at[2] - built.sail[0].at[2] < 0.4)
      say("nothing stands out before the review");
    await stand(p, "lead-work", 1, 0.6);
    const mid = await all();
    if (mid.need2[0].sign !== "x") say("the review finds nothing");
    await stand(p, "lead-work", 1, 0.99);
    const seen = await all(),
      load = [...seen.sail, ...seen.need1, ...seen.need2, ...seen.need3];
    if (load.some((b) => b.sign !== "check"))
      say(`after the review the signs are ${load.map((b) => b.sign)}`);
    if (load.some((b) => Math.abs(b.at[2] - seen.sail[0].at[2]) > 0.01))
      say("a block still stands out after the review");
    const floors = seen.file
      .filter((b) => b.sign === "file-text")
      .map((b) => b.at[1].toFixed(1))
      .sort();
    if (`${floors}` !== "1.5,3.5,5.5") say(`documents on floors ${floors}`);
    await stand(p, "lead-work", 2, 0.03);
    const wait = await all();
    await stand(p, "lead-work", 2, 0.99);
    const end = await all();
    for (const [i, b] of end.app.entries()) {
      if (Math.abs(b.at[2] - 1.3) > 0.01)
        say(`application ${i + 1} does not take the release`);
      if (Math.abs(b.light - wait.app[i].light) < 0.02)
        say(`application ${i + 1} is not lit by the release`);
    }
    if (Math.abs(end.boat[0].at[0] - start.boat[0].at[0] - 2.36) > 0.01)
      say("the boat does not reach the applications");
    await stand(p, "lead-work", 0, 0.01);
    const again = await all();
    for (const t in start)
      for (const [i, b] of start[t].entries()) {
        const { at } = again[t][i];
        // The boat goes up and down with the water.
        if (!near([b.at[0], b.at[2]], [at[0], at[2]]))
          say(`${t} ${i} is not back in its place`);
      }
    await borders(p, say, "lead-work");
    return `${kind}: ${await hurry(p, say, {
      from: "security",
      id: "lead-work",
      seen: () =>
        ["need1", "need2", "need3"].some((t) => {
          const [i] = test.part("lighthouse", t);
          return test.data[i * 4 + 1] > 2.9 && test.data[i * 4] < 0.9;
        }),
      most: 2.8,
    })}`;
  },
  async gate(p, say) {
    const seen = await p.evaluate(() => {
      test.go("delivery");
      skip(260, () => {});
      const crate = test.failing(),
        lights = test.part("gate", "light"),
        out = { crate, n: 0, late: 0, app: 0, lamp: 0, cross: 0, big: 0 };
      let steady = 0,
        was = null;
      // Once round the belt, and a little more.
      skip(2300, () => {
        const u = test.belt(),
          size = test.data[crate * 4 + 3],
          alarm = u > 0.54 && u < 0.57,
          calm = u < 0.51 || u > 0.6;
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
    Object.entries(parts).map(([, run]) => async () => {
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
