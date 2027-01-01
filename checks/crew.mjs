// Watches the robots while they work: nobody stands in front of words, names or signs, everybody stays in view, whatever they start they also finish, carried blocks touch nothing, and one of them shows the part the open entry is about.
// On a clock of its own, so the load of the computer does not matter: node checks/crew.mjs [walk|stays|leaves]
import {
  comes,
  launch,
  rulers,
  run,
  screens,
  together,
  visit,
} from "./page.mjs";
const b = await launch(),
  bad = [],
  // Robots leave the first picture and the driving car alone on purpose, and where all of them have a part in the story nobody works beside it.
  busy = ["ai-work", "security", "lead-work", "history", "approach", "contact"];
// Runs in the page. each() looks at every frame, and over() hands out the faults since the last time.
const watch = () => {
  const { crew } = test,
    long = {};
  let was = null,
    calm = 0,
    looks = 0,
    seen = {},
    works = false,
    since = 0,
    // The words of the section before, and who was in front of them already.
    last = null;
  // A fault in more than this share of the looks counts, and the last place it was seen at is told.
  const note = (what, where = "", most = 0, few = 0) => {
      const o = (seen[what] ??= { n: 0, most, few });
      o.n++;
      o.where = where;
    },
    // Something that goes on for longer than it should.
    lasts = (key, is, secs, what) => {
      long[key] = is ? (long[key] || 0) + 1 : 0;
      if (long[key] === Math.round(secs * 60)) note(`${what} for ${secs} s`);
    },
    at = (m) =>
      `at ${[m.x, m.y, m.z].map((v) => v.toFixed(1))}${m.busy ? " busy" : ""}${m.job ? " job" : ""}${m.path ? " on its path" : ""}${m.down ? " falling" : ""}${m.hidden ? " in its hatch" : ""}`,
    within = (x, y, areas) =>
      areas.some((w) => x > w[0] && x < w[2] && y > w[1] && y < w[3]),
    // Does the picture of a robot meet one of these areas? As wide and as high as the names take it to be, down to the floor.
    meets = (m, areas) => {
      const e =
          (0.39 * crew.big * innerHeight) / (2 * Math.tan(0.192) * test.V.d),
        [x, y] = test.toPx([m.x, m.y + 0.45, m.z]),
        top = y - 1.3 * e,
        low = Math.min(y + 1.2 * e, test.toPx([m.x, 0, m.z])[1]);
      return (
        low - top > 2 &&
        areas.some(
          (w) => x + e > w[0] && x - e < w[2] && low > w[1] && top < w[3],
        )
      );
    };
  // Every frame: words, and whatever may go on for a moment only.
  const quick = (still) => {
    const sign = test.sign(),
      fresh = sign !== last?.sign && sign.show > 0.1 ? test.words() : [],
      old = sign !== last?.sign && last?.sign.show > 0.1 ? last : null,
      held = [...crew.loads.values()],
      now = test.data.slice(0, 256);
    calm = still ? calm + 1 : 0;
    since++;
    if (calm > 60)
      for (let i = 0; i < 64; i++) {
        if (crew.fixed?.[i]) continue;
        const [x, y, z] = [0, 1, 2].map((k) => now[i * 4 + k] - was[i * 4 + k]),
          // On its way with a robot under the floor nobody can see it move.
          below = [now, was].every((v) => v[i * 4 + 1] < -0.6);
        if (Math.hypot(x, y, z) > 0.8 && !below) note(`block ${i} jumps`);
      }
    was = now;
    // Either a block is out, or somebody is on the way to the part the open entry is about.
    works ||=
      still &&
      (held.some((l) => l.crew) ||
        !!(crew.topic?.size && crew.tended === crew.zone));
    lasts("loads", still && held.length, 30, "a block is out");
    if (held.some((l) => l.up && l.by?.hidden && l.by.y < -1.6 && l.p[1] > 0.3))
      note("a block stays above while its robot goes down");
    for (const m of crew.all) {
      const { n } = m,
        gap = m.hatch.visible && m.hatch.scale.x > 0.05,
        carries = held.some((l) => l.by === m || l.crew?.includes(m));
      // Up on the heading it belongs there. Once the camera rests, slow() asks for less than a brush with the elbow.
      // Known and let through: on the way back to the opening somebody can be in front of its words for up to a second.
      if (
        !m.on &&
        since < 72 &&
        test.id() !== "top" &&
        (meets(m, fresh) ||
          (old && !old.had.includes(m) && meets(m, old.words)))
      )
        // A twentieth of a second cannot be seen.
        note(`robot ${n} over the words on the way`, at(m), 0, 3);
      lasts("hatch" + n, gap, 1, `the hatch of robot ${n} stays open`);
      lasts("under" + n, still && m.hidden, 6, `robot ${n} is under the floor`);
      lasts(
        "arms" + n,
        still && m.reach > 0.5 && !carries && !m.letter && !m.on && !m.fly,
        1,
        `robot ${n} holds up empty hands`,
      );
      for (const q of crew.all)
        if (q.n > n)
          lasts(
            n + "in" + q.n,
            still &&
              ![m, q].some((r) => r.hidden || r.on || r.fly) &&
              Math.abs(m.y - q.y) < 0.5 &&
              Math.hypot(m.x - q.x, m.z - q.z) < 0.45 * crew.big,
            1.5,
            `robots ${n} and ${q.n} stand inside each other`,
          );
    }
  };
  // Every fifth frame: whatever takes more work to find out.
  const slow = (still) => {
    const all = Array.from({ length: 64 }, (_, i) => blockBox(i)),
      mine = held(),
      words = test.shown() ? test.words() : [],
      leaf = test.leaf(),
      k = crew.big;
    looks++;
    for (const id of mine)
      all.forEach((c, i) => {
        const d = i === id ? 0 : depth(all[id], c);
        if (d > 0.04)
          note(
            "a carried block is inside another",
            `${id} in ${i} at ${c.p.map((v) => v.toFixed(2))}, ${d.toFixed(2)} deep`,
          );
      });
    for (const m of crew.all) {
      // A hatch never opens in the middle of the words.
      const { x: hx, z: hz } = m.hatch.position;
      if (
        m.hatch.visible &&
        m.hatch.scale.x > 0.05 &&
        within(...test.toPx([hx, 0, hz]), words)
      )
        note(`the hatch of robot ${m.n} opens in the words`);
      if (m.hidden) continue;
      const me = box(
          [m.x, m.y + 0.5 * k, m.z],
          [0, Math.sin(m.yaw / 2), 0, Math.cos(m.yaw / 2)],
          [0.36 * k, 0.4 * k, 0.3 * k],
        ),
        [x, y] = test.toPx([m.x, m.y + 0.5, m.z]),
        foot = test.toPx([m.x, m.y, m.z])[1],
        head = test.toPx([m.x, m.y + 0.8 * k, m.z])[1],
        half = 0.45 * (foot - head);
      // Brushing an edge while turning round (a tenth of a block at most) cannot be seen.
      // A block under a shaped piece has shrunk to nothing: nobody can be inside it.
      const hit = all.findIndex(
        (c, i) =>
          !mine.has(i) && test.data[i * 4 + 3] > 0.05 && depth(me, c) > 0.15,
      );
      if (still && hit >= 0)
        note(`robot ${m.n} is inside a block`, `${hit}, ${at(m)}`, 0.05);
      // Nor in front of the names beside the stacks of the toolkit.
      if (
        leaf.there &&
        leaf.boxes.some(
          (w) =>
            x + half > w[0] && x - half < w[2] && foot > w[1] && head < w[3],
        )
      )
        note(`robot ${m.n} in front of a name`, at(m));
      if (within(x, y, words) && !crew.behind(m.x, m.z))
        note(`robot ${m.n} over the words`, at(m));
      // Walking back into view is fine; standing out there is not.
      if (
        still &&
        !m.job &&
        (x < 0 || x > innerWidth || y < 40 || y > innerHeight)
      )
        note(`robot ${m.n} out of view`, at(m), 0.08);
    }
  };
  let n = 0;
  window.each = () => {
    const still =
      !test.busy() && test.S.T === test.goal.T && test.here() === test.goal.s;
    quick(still);
    if (++n % 5 === 0) slow(still);
  };
  window.leave = (id, k) => {
    const words = test.words();
    last = {
      sign: test.sign(),
      words,
      // Whoever sits on the old heading or walks past the old words can do nothing about it in the three frames these still have.
      had: crew.all.filter((m) => m.on || meets(m, words)),
    };
    since = 0;
    test.go(id, k);
    dispatchEvent(new Event("scroll"));
  };
  window.over = () => {
    const faults = Object.entries(seen)
        .filter(([, o]) => o.n > Math.max(o.few, o.most * looks))
        .map(([what, o]) => `${what} (${o.n} times) ${o.where}`),
      worked = works;
    seen = {};
    looks = 0;
    works = false;
    return { faults, worked };
  };
};
// Runs in the page: is a robot posted next to the part the open card is about, with a pennant in the colour of the card that covers nothing?
const look = () => {
  const { crew, goal, data, V } = test,
    card = goal.s.boards.find((b) => b.entry?.at === goal.b.k);
  // Where all of them have a part in the story nobody is posted, and everybody is at the place the story has for them.
  if (test.cast().includes(goal.s.el.id)) {
    const off = crew.all.filter((m) => !m.on).map((m) => m.n);
    return { late: off.length && `robots ${off} are not at their places` };
  }
  if (!crew.hue || !crew.topic || !card || crew.aboard) return null;
  const m = crew.all.find((m) => m.keeps === crew.zone);
  // Where a pennant would cover something wherever it is, nobody is posted.
  if (!m)
    return crew.all.some((m) => crew.beside(m, crew.part()))
      ? { late: "nobody is posted" }
      : { full: true };
  const near = Math.min(
    ...[...crew.topic].map((i) =>
      Math.hypot(crew.blocks[i][0][0] - m.x, crew.blocks[i][0][2] - m.z),
    ),
  );
  if (near > 2.75)
    return { late: `robot ${m.n} stands ${near.toFixed(1)} away` };
  if (m.flown < 1) return { late: "it holds up no pennant" };
  // The pennant, as it is drawn.
  const px = [],
    p = crew.v.clone();
  m.pole.updateWorldMatrix(true, true);
  const q = m.pole.children[1];
  q.geometry.computeBoundingBox();
  const { min, max } = q.geometry.boundingBox;
  for (const x of [min.x, max.x])
    for (const y of [min.y, max.y])
      for (const z of [min.z, max.z])
        px.push(
          test.toPx(p.set(x, y, z).applyMatrix4(q.matrixWorld).toArray()),
        );
  const [xs, ys] = [0, 1].map((a) => px.map((v) => v[a])),
    [left, top, right, foot] = [
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs),
      Math.max(...ys),
    ],
    e = (0.3 * innerHeight) / (2 * Math.tan(0.192) * V.d),
    hue = m.dye.color.clone().set(card.warm),
    meets = (areas) =>
      areas.some(
        (w) =>
          right > w[0] + 1 &&
          left < w[2] - 1 &&
          foot > w[1] + 1 &&
          top < w[3] - 1,
      );
  if (
    Math.abs(m.dye.emissive.r - hue.r * 0.55) > 0.01 ||
    Math.abs(m.dye.emissive.b - hue.b * 0.55) > 0.01
  )
    return { why: "the pennant has another colour than the card" };
  if (meets(test.words())) return { why: "the pennant covers the words" };
  if (
    meets(test.names().map(({ box: q }) => [q.left, q.top, q.right, q.bottom]))
  )
    return { why: "the pennant covers a name" };
  if (
    meets(
      [...crew.topic]
        .filter((i) => test.sign_(i))
        .map((i) => {
          const [x, y] = test.toPx([...data.slice(i * 4, i * 4 + 3)]);
          return [x - e, y - e, x + e, y + e];
        }),
    )
  )
    return { why: "the pennant covers a sign" };
  if (left < 0 || right > innerWidth) return { why: "the pennant is cut off" };
  return {};
};
const open = async (screen, seed) => {
  const p = await visit(
    b,
    screens[screen],
    (e) => bad.push(`${screen}: ${e}`),
    {
      seed,
    },
  );
  // The picture shown while the page loads goes on real time, and the camera comes in only after it.
  if (!(await comes(p, () => !document.getElementById("first"))))
    throw new Error(`${screen}: the first picture stays`);
  await p.evaluate(rulers);
  await p.evaluate(watch);
  await p.evaluate(() => skip(150, () => {}));
  return p;
};
// What was seen, and where.
const found = [];
// Goes to a step and watches the change, and then for so many frames more once the build stands.
const stay = async (p, screen, id, k, frames, list = found) => {
  const { stands, faults, worked } = await p.evaluate(
    async ([id, k, frames]) => {
      leave(id, k);
      for (let n = 0; n < 400 && (n < 5 || !test.settled()); n++) skip(1, each);
      const stands = test.settled(),
        q = test.beats().find((o) => o.s.el.id === id);
      for (let g = 0; g < 10; g++) {
        // The scroll goes through all groups of the toolkit meanwhile, and the stacks move.
        if (id === "toolkit") {
          scrollTo(0, q.from + ((q.to - q.from) * (g + 0.5)) / 10);
          dispatchEvent(new Event("scroll"));
        }
        skip(frames / 10, each);
      }
      return { stands, ...over() };
    },
    [id, k, frames],
  );
  if (!stands) bad.push(`${screen} ${id} ${k}: the build is not there in time`);
  list.push(...faults.map((what) => ({ screen, id, k, frames, what })));
  return worked;
};
// The robots do as they like, so once in a while two things meet by chance. What is wrong with the site happens again with other luck: every place with a fault is played twice more. The rest is only told, as long as it stays rare.
const again = async (most) => {
  const all = found.splice(0),
    kind = (o) => o.what.replace(/ \(.*/, "").replace(/\d+/g, "#"),
    places = [
      ...new Map(all.map((o) => [`${o.screen} ${o.id} ${o.k}`, o])).values(),
    ];
  await together(
    places.flatMap((o) =>
      [101, 102].map((seed) => async () => {
        const p = await open(o.screen, seed),
          own = [];
        // It may have been on the way there that something went wrong.
        await stay(
          p,
          o.screen,
          o.id === "work" ? "history" : "work",
          0,
          60,
          [],
        );
        await stay(p, o.screen, o.id, o.k, Math.max(600, o.frames / 4), own);
        const kinds = new Set(own.map(kind));
        for (const q of all)
          if (
            q.screen === o.screen &&
            q.id === o.id &&
            q.k === o.k &&
            kinds.has(kind(q))
          )
            bad.push(`${o.screen} ${o.id} ${o.k}, again and again: ${q.what}`);
        await p.close();
      }),
    ),
  );
  for (const o of all)
    console.log(`by chance: ${o.screen} ${o.id} ${o.k}: ${o.what}`);
  if (all.length > most)
    bad.push(`${all.length} faults by chance are too many`);
};
// Through all sections and back.
const walk = async () => {
  const worked = new Set();
  await together(
    Object.keys(screens).map((screen, n) => async () => {
      const p = await open(screen, 21 + n),
        stops = await p.evaluate(() =>
          test.secs.flatMap((s) =>
            Array.from({ length: s.n }, (_, k) => [s.el.id, k]),
          ),
        ),
        late = [];
      let looks = 0,
        full = 0;
      for (const [id, k] of stops) {
        if (await stay(p, screen, id, k, 600)) worked.add(id);
        const s = await p.evaluate(look);
        if (!s) continue;
        looks++;
        if (s.full) full++;
        if (s.late) late.push(`${screen} ${id} ${k}: ${s.late}`);
        if (s.why) bad.push(`${screen} ${id} ${k}: ${s.why}`);
      }
      for (const [id, k] of stops.reverse()) await stay(p, screen, id, k, 60);
      console.log(
        `${screen}: ${looks} looks, late ${late.length}, no room ${full}`,
      );
      // Somebody can still be on the way or be pushed aside just then, but it should be the exception.
      if (!looks || late.length > looks / 5)
        bad.push(
          ...late,
          `${screen}: nobody in place in ${late.length} of ${looks}`,
        );
      // The narrower the window, the less floor there is beside the words.
      if (full > looks / (screen === "desktop" ? 10 : 4))
        bad.push(`${screen}: no room for a pennant in ${full} of ${looks}`);
      await p.close();
    }),
  );
  await again(8);
  for (const id of busy)
    if (!worked.has(id)) bad.push(`${id}: nobody works on the build`);
};
// Two minutes in each section, for whatever goes wrong only now and then.
const stays = async () => {
  await together(
    [
      ["desktop", 5, "skills-cloud", "ai-work", "history", "away"],
      ["desktop", 6, "security", "engineer", "architecture", "cars"],
      ["phone", 7, "history", "skills-cloud", "ai-work", "contact"],
      ["phone", 8, "away", "security", "lead-work", "architecture"],
    ].map(([screen, seed, ...stops]) => async () => {
      const p = await open(screen, seed);
      for (const id of stops) await stay(p, screen, id, 0, 7200);
      await p.close();
    }),
  );
  await again(6);
};
// Away again and again just when somebody has a block in its hands, to anywhere: whatever becomes of that block, it never goes through another.
const leaves = async () => {
  await together(
    [
      ["desktop", 1],
      ["phone", 3],
      ["phone", 4],
      ["narrow", 5],
    ].map(([screen, seed]) => async () => {
      const p = await open(screen, 500 + seed);
      const { carried, clips } = await p.evaluate(() => {
        const { crew } = test,
          stops = test.secs
            .filter((s) => s.el.id !== "toolkit")
            .flatMap((s) =>
              Array.from({ length: s.n }, (_, k) => [s.el.id, k]),
            ),
          // Builds that tell a story stay whole, so most visits go to the one where pairs still take blocks out.
          loose = stops.filter(([id]) => /^contact$/.test(id)),
          any = (list) => list[Math.floor(Math.random() * list.length)],
          clips = [];
        let carried = 0;
        const see = () => {
          for (const l of crew.loads.values()) {
            // Only what is on its way: in the rubble blocks lie on each other.
            if (l.at === undefined || !(l.by || l.trip)) continue;
            carried++;
            const me = blockBox(l.at);
            for (let i = 0; i < 64; i++) {
              const d = i === l.at ? 0 : depth(me, blockBox(i));
              if (d > 0.04)
                clips.push(
                  `${l.at} in ${i}, ${d.toFixed(2)} deep, on the way to ${test.goal.s.el.id}`,
                );
            }
          }
        };
        for (let n = 0; n < 60; n++) {
          leave(...any(Math.random() < 0.6 ? loose : stops));
          const least = Math.random() * 120,
            most = 60 + Math.random() * 700;
          for (let t = 0; t < most; t++) {
            skip(1, see);
            if (crew.loads.size && t > least && Math.random() < 0.02) break;
          }
        }
        return { carried, clips };
      });
      if (carried < 300)
        bad.push(`${screen} ${seed}: only ${carried} moments with a block`);
      if (clips.length > 2)
        bad.push(`${screen} ${seed}: ${clips.length} times, first ${clips[0]}`);
      console.log(
        `${screen} ${seed}: ${carried} moments, ${clips.length} clips`,
      );
      await p.close();
    }),
  );
};
await run("crew", { walk, stays, leaves }, bad);
await b.close();
