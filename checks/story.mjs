// What nobody sees by scrolling through once: no block jumps where one entry ends and the next begins, the blocks of a story are home when the build falls, whoever jumps to the end still sees the story, a change that fails its check does not ship and comes back, the scan lets in only what is good, and the letter reaches the visitor without going through anything.
import { launch, rulers, run, screens, visit } from "./page.mjs";
import { ARCADE, STAIR, arcade } from "../src/motion.mjs";
const b = await launch(),
  bad = [];
const open = async (say) => {
  const p = await visit(b, screens.desktop, say, { seed: 7 });
  await p.evaluate(rulers);
  await p.evaluate(() => skip(120, () => {}));
  return p;
};
// Goes to a share of an entry and lets everything come to rest there.
const stand = (p, id, k, part, n = 260) =>
  p.evaluate(
    ([id, k, part, n]) => {
      const s = test.secs.find((s) => s.el.id === id).steps[k];
      scrollTo(0, s.from + (s.to - s.from) * part);
      skip(n, () => {});
    },
    [id, k, part, n],
  );
// Straight to the last entry of a section: its story is played, not skipped, and does not take long. "seen" is looked at in every picture.
const hurry = async (p, say, from, id, seen) => {
  await stand(p, from, 0, 0.3);
  const { up, start, end } = await p.evaluate(
    ([id, seen]) => {
      const q = test.secs.find((s) => s.el.id === id).steps.at(-1),
        look = new Function(`return ${seen}`)();
      let up = 0,
        first = "",
        start = 0,
        end = 0,
        n = 0;
      scrollTo(0, q.from + (q.to - q.from) * 0.98);
      skip(700, () => {
        if (test.goal.b !== q || test.busy() || test.S.T !== test.goal.T)
          return;
        n++;
        if (look()) up++;
        const tale = JSON.stringify(test.tale());
        first ||= tale;
        if (!start && tale !== first) start = n;
        if (!end && test.settled()) end = n;
      });
      return { up, start, end };
    },
    [id, String(seen)],
  );
  if (up < 6) say("whoever jumps to its end does not see its story");
  // It may wait 1.6 seconds for a robot in its way, but no longer. Once it has begun it goes straight on: what was skipped in about a second, and the last entry at the pace at which somebody jumps and walks.
  if (!start || start > 1.7 * 60)
    say(`its story begins ${start} pictures after a jump to its end`);
  if (!end || end - start > 3.7 * 60)
    say(`its story takes ${end - start} pictures after a jump to its end`);
};
// Slowly over every border between two entries, there and back: no block may jump.
// "limit" is how far one may come in one picture: what is thrown is faster than what is pushed.
const borders = async (p, say, id, limit = 0.15) => {
  let most = 0;
  const n = await p.evaluate((id) => test.steps(id), id);
  for (const [k, way] of Array.from({ length: n - 1 }, (_, i) => [
    [i + 1, 1],
    [i + 1, -1],
  ]).flat()) {
    await stand(p, id, way > 0 ? k - 1 : k, way > 0 ? 0.8 : 0.2);
    const far = await p.evaluate(
      ([id, k, way]) => {
        const y = test.secs.find((s) => s.el.id === id).steps[k].from,
          // Going back, an entry closes this far behind its border.
          past = 0.075 * innerHeight;
        let was = null,
          had = new Set(),
          far = 0,
          n = 0;
        scrollTo(0, y - way * past);
        skip(90, () => {});
        skip(200, () => {
          const at = test.data.slice(0, 256),
            has = held();
          if (was)
            for (let i = 0; i < 64; i++)
              // Who has gone at one end of the belt begins again at the other.
              if (!has.has(i) && !had.has(i) && at[i * 4 + 3] > 0.05)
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
  if (most > limit)
    say(`a block jumps ${most.toFixed(2)} at the border of two entries`);
};
// The story has moved the blocks far from their places. They have to be back when the build begins to fall.
const home = async (p, say, id) => {
  const last = await p.evaluate((id) => test.steps(id) - 1, id);
  await stand(p, id, last, 0.98, 420);
  const lost = await p.evaluate((id) => {
    const all = test.ids(),
      // How far each block goes in one picture.
      way = (to, from) =>
        [...Array(64).keys()].map((i) =>
          [0, 1, 2].map((a) => to[i * 4 + a] - from[i * 4 + a]),
        );
    let was = test.data.slice(0, 256),
      first = null,
      lost = null;
    test.go(all[all.indexOf(id) - 1]);
    skip(300, () => {
      if (lost) return;
      const now = test.data.slice(0, 256),
        far = way(now, was);
      // Whoever is hit hard falls fast from the first picture on, and goes on like that. Whoever was not at home jumps once.
      if (first)
        lost = [...Array(64).keys()].filter((i) =>
          [0, 1, 2].some(
            (a) =>
              Math.abs(first[i][a]) > 0.5 &&
              Math.abs(first[i][a] - far[i][a]) > 0.25,
          ),
        );
      else if (test.S.f) first = far;
      was = now;
    });
    return lost;
  }, id);
  if (!lost) say("the build never falls");
  else if (lost.length)
    say(`blocks ${lost} are not in their places when the build falls`);
};
const tale = (from, id, seen, limit) => async () => {
  const say = (t) => bad.push(`${id}: ${t}`),
    p = await open(say);
  await borders(p, say, id, limit);
  await home(p, say, id);
  await hurry(p, say, from, id, seen);
};
// Wherever the scroll stays, everybody stands on something, and a jump takes as long as a jump does, however fast somebody scrolls.
const stops = (half) => async () => {
  const say = (t) => bad.push(t),
    p = await open(say);
  for (const id of (await p.evaluate(() => test.cast())).filter(
    (_, n) => n % 2 === half,
  )) {
    const { hang, steps, times } = await p.evaluate((id) => {
      const q = test.secs.find((s) => s.el.id === id).steps,
        { all } = test.crew,
        hang = [],
        steps = [],
        times = [],
        to = (k, u) => scrollTo(0, q[k].from + (q[k].to - q[k].from) * u);
      to(0, 0.005);
      skip(620, () => {});
      const since = [0, 0, 0, 0],
        look = () =>
          test.air().forEach((k, n) => {
            if (k > 0 && k < 1) since[n]++;
            else if (since[n]) {
              times.push([n, since[n] / 60]);
              since[n] = 0;
            }
          });
      for (let k = 0; k < q.length; k++)
        for (let u = 0.02; u < 0.99; u += 0.05) {
          to(k, u);
          // The last moments are for the knees. At the beginning of an entry there may be a long way to walk first.
          skip(u < 0.05 ? 150 : 70, look);
          test.air().forEach((v, n) => {
            if (v < 1 || Math.abs(all[n].squash - 1) > 0.01)
              hang.push(`${n} at ${k + 1}/${u.toFixed(2)}`);
          });
          steps.push([k, u, all[3].y]);
        }
      // The same in one go.
      to(0, 0.005);
      skip(400, () => {});
      since.fill(0);
      for (let k = 0; k < q.length; k++) {
        to(k, 0.98);
        skip(200, look);
      }
      return { hang, steps, times };
    }, id);
    if (hang.length) say(`${id}: robots stop in a jump: ${hang}`);
    for (const [n, secs] of times)
      if (secs < 0.16 || secs > 1)
        say(`${id}: robot ${n} jumps for ${secs.toFixed(2)} seconds`);
    // On the stair everybody stands on a step, once the belts are behind them.
    if (id === "history" || id === "credentials")
      for (const [k, u, y] of steps) {
        if (id === "history" && !k && u < 0.85) continue;
        const off = Math.min(
          ...Array.from({ length: 16 }, (_, n) => Math.abs(STAIR.top(n) - y)),
        );
        if (off > 0.03)
          say(
            `${id}: at ${k + 1}/${u.toFixed(2)} somebody floats ${off.toFixed(2)} above a step`,
          );
      }
  }
};
await run(
  "story",
  {
    // The weight on its way over the bridge.
    bridge: tale("history", "approach", () => {
      const [i] = test.part("bridge", "load"),
        x = test.data[i * 4];
      return x < 3 && x > -3;
    }),
    // The other company sinks until its plug fits.
    cloud: tale("work", "architecture", () => {
      const [i] = test.part("cloud", "plug"),
        y = test.data[i * 4 + 1];
      return y > 7.7 && y < 8.5;
    }),
    // The robot of the career is there and puts the page on the screen of the first job.
    stairs: tale("lead-work", "history", () => {
      const u = test.tale().u[3];
      return test.crew.all[3].on && u > 0.05 && u < 0.7;
    }),
    // Jobs and Credentials are one story: the second goes on where the first ends, there and back, and whoever comes to it directly sees the same.
    async credentials() {
      const say = (t) => bad.push(`credentials: ${t}`),
        p = await open(say),
        look = () =>
          p.evaluate(() => {
            const out = ["@2020-12", "@2023-8/1", "@2023-9/0"].map((name) =>
                [...test.secs.find((s) => s.el.id === "credentials").boards]
                  .filter((b) => b.el.dataset.lit === name)
                  .flatMap((b) => [...b.lit])
                  .map((i) => +(test.data[i * 4 + 2] - 0.51).toFixed(2)),
              ),
              m = test.crew.all[3];
            return { out: out.flat(), x: m.x, on: !!m.on, u: test.tale().u };
          });
      await stand(p, "history", 0, 0.3, 700);
      await stand(p, "history", 3, 0.98, 700);
      const end = await look();
      if (!end.on || Math.abs(end.x + 7.85) > 0.1)
        say(
          `after the first job the robot is not at the bottom: ${JSON.stringify(end)}`,
        );
      if (end.out.length !== 4 || end.out.some((z) => z > 0.02))
        say(`a step is open before its time: ${end.out}`);
      // Over the border and back.
      for (const way of [1, -1]) {
        const far = await p.evaluate((way) => {
          const steps = (id) => test.secs.find((s) => s.el.id === id).steps,
            q = way > 0 ? steps("credentials")[0] : steps("history")[3];
          let was = null,
            robots = 0,
            blocks = 0,
            least = 9;
          scrollTo(0, q.from + (q.to - q.from) * (way > 0 ? 0.02 : 0.9));
          skip(260, () => {
            const at = [
              ...test.crew.all.map((m) => [m.x, m.y, m.z]),
              ...Array.from({ length: 64 }, (_, i) => [
                ...test.data.slice(i * 4, i * 4 + 3),
              ]),
            ];
            was?.forEach((o, i) => {
              const d = Math.hypot(...o.map((v, a) => v - at[i][a]));
              if (i < 4) robots = Math.max(robots, d);
              else blocks = Math.max(blocks, d);
            });
            was = at;
            least = Math.min(least, test.tale().u[2]);
          });
          return { robots, blocks, least };
        }, way);
        if (far.robots > 0.3 || far.blocks > 0.15)
          say(`something jumps at the border: ${JSON.stringify(far)}`);
        if (far.least < 1) say("the story starts again at the border");
      }
      await stand(p, "credentials", 0, 0.98, 500);
      const done = await look();
      if (done.out.some((z) => Math.abs(z - 0.5) > 0.02))
        say(`not everything that was earned comes out: ${done.out}`);
      // Straight from another build.
      await stand(p, "approach", 0, 0.3, 500);
      const first = await p.evaluate(() => {
        const q = test.secs.find((s) => s.el.id === "credentials").steps[0];
        let least = 9,
          high = -9;
        scrollTo(0, q.from + (q.to - q.from) * 0.02);
        skip(700, () => {
          if (test.goal.b !== q || test.busy() || test.S.T !== test.goal.T)
            return;
          least = Math.min(least, test.tale().u[3]);
          const m = test.crew.all[3];
          if (m.on) high = Math.max(high, m.x);
        });
        return { least, high };
      });
      if (first.least < 1 || first.high > -5)
        say(`it does not begin where the jobs end: ${JSON.stringify(first)}`);
    },
    // The wheelhouse on its way from the quay to the ship.
    boat: tale("security", "lead-work", () => {
      const x = Math.min(
        ...test.part("lighthouse", "house").map((i) => test.data[i * 4]),
      );
      return x > -3.7 && x < -1.6;
    }),
    // Where robots have a part in a story they are all there, never jump, and stand on the floor again once the build is gone.
    async cast() {
      const say = (t) => bad.push(t),
        p = await open(say);
      for (const id of await p.evaluate(() => test.cast())) {
        const { away, far, high } = await p.evaluate((id) => {
          const { all } = test.crew,
            away = [],
            q = test.secs.find((s) => s.el.id === id).steps;
          let far = 0,
            was = null;
          test.go(id);
          skip(620, () => {});
          for (let n = 0; n <= 60; n++) {
            const u = (n > 30 ? 60 - n : n) / 30,
              k = Math.min(q.length - 1, Math.floor(u * q.length)),
              part = Math.min(0.98, u * q.length - k);
            scrollTo(0, q[k].from + (q[k].to - q[k].from) * part);
            skip(22, () => {
              const at = all.map((m) => [m.x, m.y, m.z]);
              if (was)
                for (const m of all)
                  far = Math.max(
                    far,
                    Math.hypot(...at[m.n].map((v, a) => v - was[m.n][a])),
                  );
              was = at;
            });
            if (!all.every((m) => m.on)) away.push(n);
          }
          // To the section before it that has another build.
          const all_ = test.secs.map((s) => [s.el.id, s.look]),
            at = all_.findIndex(([i]) => i === id);
          test.go(
            all_.slice(0, at).findLast(([, look]) => look !== all_[at][1])[0],
          );
          skip(420, () => {});
          // Somebody may just be jumping there, so only who never lands within a second counts.
          let up = all.filter((m) => !m.on && !m.fly);
          skip(60, () => (up = up.filter((m) => m.y > 0.05)));
          return { away, far, high: up.length };
        }, id);
        if (away.length)
          say(`${id}: robots miss their part at moments ${away}`);
        if (far > 0.3)
          say(`${id}: a robot jumps ${far.toFixed(2)} in one picture`);
        if (high) say(`${id}: ${high} robots stay in the air afterwards`);
      }
    },
    // In two halves, because it takes its time.
    stops: stops(0),
    stops2: stops(1),
    // The last entry, with the hole that is found and the arrow that says no.
    laptop: tale("security", "ai-work", () => {
      const [, , c] = test.tale().u;
      return c > 0.1 && c < 0.9;
    }),
    // One flash when the button goes down, by the scroll or by the button beside the words, and the print comes up after it. Going back there is none.
    async shot() {
      const say = (t) => bad.push(`away: ${t}`),
        p = await open(say),
        got = await p.evaluate(() => {
          const s = test.secs.find((s) => s.el.id === "away").steps[0],
            to = (u, n, each) => {
              scrollTo(0, s.from + (s.to - s.from) * u);
              let up = 0,
                was = test.flare.v;
              skip(n, () => {
                // It is there at once and then only gets weaker.
                if (test.flare.v > was + 0.3) up++;
                was = test.flare.v;
                each?.();
              });
              return up;
            },
            [who, ...group] = test.crew.all,
            // The lens looks along z: -1 is a face turned to it.
            faces = () => group.map((m) => Math.cos(m.yaw)),
            out = {};
          to(0.02, 700);
          out.posing = test.crew.all.every((m) => m.on);
          out.early = to(0.08, 120);
          const high = [];
          let was = 0;
          out.lens = true;
          const look = () => {
            // In the moment of the flash everybody looks into the lens.
            if (test.flare.v > was + 0.3)
              out.lens &&= faces().every((c) => c < -0.97);
            was = test.flare.v;
          };
          // Whoever stops scrolling in the middle of the jump sees all of it, and nobody hangs in the air.
          out.first = to(0.2, 240, () => {
            high.push(who.y);
            look();
          });
          const lands = high.at(-1);
          const { hidden } = document.getElementById("print");
          document.getElementById("shoot").click();
          out.midway = to(0.2, 240, look);
          out.print = hidden && !document.getElementById("print").hidden;
          out.stands = Math.abs(who.y - lands) < 0.01;
          for (let u = 0.1; u < 1; u += 0.03) {
            to(u, 90);
            out.stands &&= Math.abs(who.y - lands) < 0.01;
          }
          to(0.95, 120);
          out.turned = faces().every((c) => c > 0.9);
          out.jumps = Math.max(...high) - high.at(-1);
          out.still = to(0.95, 600);
          out.back = to(0.05, 240);
          document.getElementById("shoot").click();
          out.asked = to(0.05, 240);
          // And whoever did it is back beside the button.
          out.home = Math.abs(who.z + 0.62) < 0.01;
          // The same at the end, where they have turned round to the visitor already.
          to(0.95, 400);
          document.getElementById("shoot").click();
          out.again = to(0.95, 240, look);
          out.turned &&= faces().every((c) => c > 0.9);
          return out;
        });
      for (const [k, want] of [
        ["posing", true],
        ["early", 0],
        ["first", 1],
        ["midway", 1],
        ["stands", true],
        ["still", 0],
        ["back", 0],
        ["asked", 1],
        ["again", 1],
        ["lens", true],
        ["turned", true],
        ["print", true],
        ["home", true],
      ])
        if (got[k] !== want) say(`${k} is ${got[k]} and not ${want}`);
      if (got.jumps < 0.3) say("nobody jumps on the button");
    },
    // Whenever something reaches the line, its robot is on the right button or turns the right knob to the right side, and only then do the next lights go on.
    async song() {
      const say = (t) => bad.push(`games: ${t}`),
        p = await open(say),
        { log, high, back, alone, again } = await p.evaluate(() => {
          const s = test.secs.find((s) => s.el.id === "games").steps[0],
            log = [],
            look = () => {
              if (test.goal.s.el.id !== "games" || test.busy()) return;
              const [right, wide, left, square] = test.crew.all;
              log.push({
                t: test.tale(),
                lit: test.lit().map((v) => v > 0.5),
                square: [square.x, square.y, square.z],
                wide: [wide.x, wide.y, wide.z],
                left: left.yaw,
                right: right.yaw,
              });
            };
          scrollTo(0, s.from + 4);
          skip(500, look);
          for (let u = 0; u < 0.98; u += 0.003) {
            scrollTo(0, s.from + (s.to - s.from) * u);
            skip(3, look);
          }
          skip(60, look);
          // Wherever the scroll stays, nobody hangs in the air between two buttons.
          const high = [];
          // Back to the start first, which takes as long as the song.
          scrollTo(0, s.from);
          skip(300, () => {});
          for (let u = 0.01; u < 1; u += 0.03) {
            scrollTo(0, s.from + (s.to - s.from) * u);
            skip(70, () => {});
            high.push(test.crew.all.map((m) => m.y));
          }
          // All the way: the first step into the entry already brings the next note.
          scrollTo(0, s.from);
          skip(300, () => {});
          const back = test.lit().filter((v) => v > 0.5).length;
          // Knocked over at the end of its entry, it is played again from the start, and by everybody.
          scrollTo(0, s.from + (s.to - s.from) * 0.97);
          skip(400, () => {});
          document.getElementById("push").click();
          let alone = 0,
            again = 0;
          skip(780, () => {
            if (test.busy()) return;
            again = test.lit().filter((v) => v > 0.5).length;
            if (again && !test.crew.all.every((m) => m.on)) alone++;
          });
          return { log, high, back, alone, again };
        }),
        { SQUARES, WIDES, TAPS, HOLD, LINES, TURN } = ARCADE,
        // The first picture after this beat, and how much is on then.
        at = (b) => log.find(({ t }) => arcade(t).v >= b) ?? log.at(-1),
        on = (b) => at(b).lit.filter(Boolean).length,
        stands = (who, [x, z], b, what) => {
          const [X, y, Z] = at(b)[who];
          if (Math.hypot(X - x, Z - z) > 0.15 || y > 3.7)
            say(
              `${what} is met by nobody (${[X, y, Z].map((v) => v.toFixed(2))})`,
            );
        };
      if (on(TAPS[0][1] - 0.1)) say("a light is on before the first note");
      for (const [lane, b] of TAPS) {
        stands("square", SQUARES[lane], b, `the white note of beat ${b}`);
        if (on(b + 0.3) <= on(b - 0.02)) say(`beat ${b} lights nothing`);
      }
      for (let b = HOLD[0]; b < HOLD[1]; b += 0.25)
        stands("wide", WIDES[1], b, `the long note at beat ${b.toFixed(2)}`);
      // As far as its line goes, and the way a clock turns when that goes to the right.
      for (const [who, [, [from], [to]], way] of [
        ["left", LINES[0], -1],
        ["right", LINES[1], 1],
      ]) {
        const turned = at(to + 0.2)[who] - at(from)[who],
          before = at(from)[who] - at(from - 1)[who];
        if (Math.abs(turned - way * TURN) > 0.2 || Math.abs(before) > 0.02)
          say(
            `the ${who} knob turns ${turned.toFixed(2)}, before ${before.toFixed(2)}`,
          );
        if (on(to + 0.4) <= on(from)) say(`the ${who} knob lights nothing`);
      }
      // Nothing goes off again, and at the end all of it shines.
      if (
        log.some(
          ({ lit }, n) => n && lit.some((v, i) => !v && log[n - 1].lit[i]),
        )
      )
        say("a light goes off on the way");
      if (!log.at(-1).lit.every(Boolean))
        say("not all lights are on at the end");
      for (const n of [0, 1, 2, 3]) {
        const ys = high.map((y) => y[n]);
        if (Math.max(...ys) - Math.min(...ys) > 0.13)
          say(
            `robot ${n} hangs in the air: ${ys.map((y) => y.toFixed(2)).join(" ")}`,
          );
      }
      if (back > 2) say(`${back} lights are still on after going back`);
      if (alone) say("after a fall the song is played without its robots");
      if (again < log[0].lit.length)
        say("after a fall the song is not played to its end");
    },
    // Every piece of data goes into the laptop, one after the other, and comes out again on the way back.
    async data() {
      const say = (t) => bad.push(`ai-work: ${t}`),
        p = await open(say),
        inside = () =>
          p.evaluate(() =>
            ["dataA", "dataB", "dataC"].map((tag) => {
              const [i] = test.part("laptop", tag);
              return test.data[i * 4] > -3.2;
            }),
          );
      for (const [part, want] of [
        [0.01, 0],
        [0.3, 1],
        [0.6, 2],
        [0.95, 3],
        [0.3, 1],
      ]) {
        await stand(p, "ai-work", 0, part);
        const now = await inside();
        if (now.some((v, n) => v !== n < want))
          say(`at ${part} of its entry the data inside is ${now}`);
      }
    },
    // The second application comes to share the load.
    load: tale(
      "ai-work",
      "delivery",
      () => {
        const [i] = test.part("gate", "spare");
        return test.data[i * 4 + 2] > 0.7;
      },
      0.3,
    ),
    // The robot gets down from its padlock, and the change with the crack goes to its place.
    lock: tale("ai-work", "security", () => {
      const [i] = test.part("lock", "bad");
      return test.data[i * 4] > -1.6;
    }),
    // The scan stops one change and lets the other one in, and the old crack holds up nobody. On the way back everything is as it was.
    async scan() {
      const say = (t) => bad.push(`security: ${t}`),
        p = await open(say),
        now = () =>
          p.evaluate(() => {
            const [b, g] = ["bad", "good"].map((n) => test.part("lock", n)[0]),
              up = test
                .part("lock", "shackle")
                .map((i) => test.data[i * 4 + 1]);
            return {
              shut: Math.max(...up) < 5.6,
              bad: test.sign_(b),
              good: test.sign_(g),
              out: test.data[b * 4 + 2] > 0.4,
              in:
                test.data[g * 4 + 2] < -0.4 && Math.abs(test.data[g * 4]) < 0.1,
            };
          });
      for (const [k, part, want] of [
        [0, 0.01, { shut: false, bad: null, good: null, out: true, in: false }],
        [0, 0.98, { shut: true, bad: null, good: null, out: true, in: false }],
        [1, 0.3, { shut: true, bad: "x", good: null, out: true, in: false }],
        [1, 0.98, { shut: true, bad: "x", good: "check", out: true, in: true }],
        [0, 0.5, { shut: false, bad: null, good: null, out: true, in: false }],
      ]) {
        await stand(p, "security", k, part);
        const is = await now();
        if (JSON.stringify(is) !== JSON.stringify(want))
          say(`entry ${k + 1} at ${part}: ${JSON.stringify(is)}`);
      }
    },
    // A change that fails goes in white, gets its cross in the gate, is never small, never goes on to production, and comes back to the start of the belt. Only there it loses the cross, and then it passes. On the way back everything is as it was.
    async gate() {
      const say = (t) => bad.push(`delivery: ${t}`),
        p = await open(say),
        // Slowly through the first entry: what the change looks like, and where it is.
        walk = (from, to) =>
          p.evaluate(
            ([from, to]) => {
              const s = test.secs.find((s) => s.el.id === "delivery").steps[0],
                crate = test.failing(),
                seen = [];
              for (let n = 0; n <= 600; n++) {
                scrollTo(
                  0,
                  s.from + (s.to - s.from) * (from + ((to - from) * n) / 600),
                );
                skip(1, () =>
                  seen.push([
                    ...test.data.slice(crate * 4, crate * 4 + 4),
                    test.sign_(crate),
                  ]),
                );
              }
              return seen;
            },
            [from, to],
          );
      await stand(p, "history", 0, 0.3);
      await p.evaluate(() => test.go("delivery"));
      // It is white until it is in the gate.
      const first = await p.evaluate(() => {
        const crate = test.failing(),
          signs = new Set();
        skip(700, () => {
          if (test.S.T === test.goal.T && !test.S.leg)
            signs.add(test.sign_(crate));
        });
        return [...signs];
      });
      if (!first.includes("git-commit"))
        say(`the change that fails comes with the signs ${first}`);
      await stand(p, "delivery", 0, 0.01);
      const there = await walk(0.01, 0.98),
        back = await walk(0.98, 0.01);
      for (const [way, seen] of [
        ["forwards", there],
        ["backwards", back],
      ]) {
        const least = Math.min(...seen.map((v) => v[3])),
          far = Math.max(
            ...seen
              .slice(1)
              .map((v, n) =>
                Math.hypot(...[0, 1, 2].map((a) => v[a] - seen[n][a])),
              ),
          ),
          off = seen.filter((v) => v[2] > 0.1);
        if (least < 0.85)
          say(`${way}: the change that fails shrinks to ${least.toFixed(2)}`);
        if (far > 0.3)
          say(`${way}: the change that fails jumps ${far.toFixed(2)}`);
        if (!off.length) say(`${way}: nobody carries the change back`);
        if (off.some((v) => v[4] !== "x"))
          say(`${way}: it has no cross while it is carried`);
      }
      const red = there.findLastIndex((v) => v[4] === "x"),
        [x, y] = there[red],
        end = there.at(-1);
      if (Math.abs(x + 5.5) > 0.05 || Math.abs(y - 1.52) > 0.05)
        say(`it loses its cross at ${x.toFixed(1)}, ${y.toFixed(1)}`);
      if (there.slice(0, red).some((v) => v[4] === "app-window"))
        say("a change that failed its check ships");
      if (end[4] !== "app-window" || end[0] < 0.3)
        say("it does not pass the second time");
      // All four have passed, and stay where they are for the monitor.
      for (const k of [0, 1]) {
        await stand(p, "delivery", k, 0.97, 500);
        const out = await p.evaluate(
          () =>
            test
              .part("gate", "item")
              .filter(
                (i) => test.data[i * 4] > 0.3 && test.sign_(i) === "app-window",
              ).length,
        );
        if (out !== 4)
          say(`only ${out} changes have passed after entry ${k + 1}`);
      }
    },
    // The letter goes to the seat of the visitor, touches nothing, and stays there.
    async letter() {
      const say = (t) => bad.push(`contact: ${t}`),
        p = await open(say),
        there = () =>
          p.evaluate(() => {
            const [l] = test.part("table", "letter");
            return test.sign_(l) === "check" && test.data[l * 4] >= 0.7;
          }),
        end = (n) =>
          p.evaluate((n) => (scrollTo(0, 1e7), skip(n, () => {})), n);
      await end(420);
      if (await there()) say("the letter is with the visitor too early");
      const hits = await p.evaluate(() => {
        const [l] = test.part("table", "letter"),
          at = (i) => [...test.data.slice(i * 4, i * 4 + 3)];
        document.dispatchEvent(new Event("copied"));
        let n = 0;
        skip(60, () => {
          const a = at(l);
          for (let i = 0; i < 64; i++)
            if (i !== l && at(i).every((v, k) => Math.abs(v - a[k]) < 0.96))
              n++;
        });
        return n;
      });
      if (hits) say(`the letter goes through another block (${hits} looks)`);
      await end(200);
      if (!(await there())) say("the letter does not go to the visitor");
      await p.evaluate(() => (test.go("cars"), skip(300, () => {})));
      await end(420);
      if (!(await there()))
        say("the letter is back in the middle after a while");
    },
  },
  bad,
);
await b.close();
