// What nobody sees by scrolling through once: no block jumps where one entry ends and the next begins, the blocks of a story are home when the build falls, whoever jumps to the end still sees the story, a change that fails its check does not ship, and the letter reaches the visitor without going through anything.
import { launch, rulers, run, screens, visit } from "./page.mjs";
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
  // It may wait 1.6 seconds for a robot in its way, but no longer. Once it has begun it goes straight on.
  if (!start || start > 1.7 * 60)
    say(`its story begins ${start} pictures after a jump to its end`);
  if (!end || end - start > 2.4 * 60)
    say(`its story takes ${end - start} pictures after a jump to its end`);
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
    say(`a block jumps ${most.toFixed(2)} at the border of two entries`);
};
// The story has moved the blocks far from their places. They have to be back when the build begins to fall.
const home = async (p, say, id) => {
  await stand(p, id, 2, 0.98, 420);
  const lost = await p.evaluate((id) => {
    const all = test.ids();
    let was = test.data.slice(0, 256),
      lost = null;
    test.go(all[all.indexOf(id) - 1]);
    skip(300, () => {
      if (lost) return;
      const { S, data } = test;
      if (S.f)
        lost = [...Array(64).keys()].filter((i) =>
          [0, 1, 2].some(
            (a) => Math.abs(data[i * 4 + a] - was[i * 4 + a]) > 0.5,
          ),
        );
      was = data.slice(0, 256);
    });
    return lost;
  }, id);
  if (!lost) say("the build never falls");
  else if (lost.length)
    say(`blocks ${lost} are not in their places when the build falls`);
};
const tale = (from, id, seen) => async () => {
  const say = (t) => bad.push(`${id}: ${t}`),
    p = await open(say);
  await borders(p, say, id);
  await home(p, say, id);
  await hurry(p, say, from, id, seen);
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
          const ids = test.ids();
          test.go(ids[ids.indexOf(id) - 1]);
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
    // The last entry, with the hole that is found and the arrow that says no.
    laptop: tale("security", "ai-work", () => {
      const [, , c] = test.tale().u;
      return c > 0.1 && c < 0.9;
    }),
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
    async gate() {
      const say = (t) => bad.push(`delivery: ${t}`),
        p = await open(say),
        seen = await p.evaluate(() => {
          test.go("delivery");
          skip(260, () => {});
          const crate = test.failing(),
            out = { ships: 0, cross: 0, big: 0 };
          // Once round the belt, and a little more.
          skip(2300, () => {
            const u = test.belt(),
              size = test.data[crate * 4 + 3],
              sign = test.sign_(crate);
            if (u > 0.2 && u < 0.6 && size > 0.8) out.big++;
            if (u > 0.54 && u < 0.57 && sign === "x") out.cross++;
            if (
              (u > 0.72 && size > 0.01) ||
              (u > 0.59 && sign === "app-window")
            )
              out.ships++;
          });
          return out;
        });
      if (!seen.big) say("the change that fails is never on the belt");
      if (!seen.cross) say("the change that fails has no cross");
      if (seen.ships) say("a change that failed its check ships");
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
