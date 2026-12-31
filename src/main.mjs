import { menu, trouble, whereabouts } from "./page.mjs";
import * as T from "three";
import { animate, createTimeline, cubicBezier, stagger, utils } from "animejs";
import { getInstances } from "animejs/adapters/three";
import {
  poseAt,
  legAt,
  directLeg,
  working,
  FALL,
  aa,
  qm,
  PACE,
  unhurried,
  PAUSES,
  wayTo,
  taleAt,
  asideAt,
  MIDDLE,
  ACROSS,
  story,
  seats,
  rowAt,
  cl,
  out,
  sm,
} from "./motion.mjs";
import ROUTES from "./data/direct.json";
import {
  name,
  SIGNS,
  order,
  FIGS,
  GROUPS,
  INK,
  decode,
  lum,
  reads,
  stops,
  lin,
  paintOf,
  partsOf,
  M,
} from "./blocks.mjs";
import {
  r,
  scene,
  shade,
  cam,
  sun,
  data,
  tex,
  U,
  soft,
  prepare,
  pegs,
} from "./stage.mjs";
import { Sign, LEAD, fit, headHeight, park, places, warm } from "./words.mjs";
import { boxAt, giveWay } from "./apart.mjs";
import { COATS, Crew } from "./crew.mjs";
import * as garage from "./car.mjs";
import { SETS, bare, dress, whole } from "./sets.mjs";
import { climb, FRONT } from "./glass.mjs";
import { unpack } from "./falls.mjs";
import { CREAM, LOOK, WHITE, lookOf } from "./looks.mjs";
import { Flank } from "./flank.mjs";
import { pause } from "./pause.mjs";

for (const L of [...M.legs, M.fall0, M.fall9]) L.fall = unpack(L.fall);
const calm = matchMedia("(prefers-reduced-motion:reduce)"),
  still = calm.matches,
  $ = (i) => document.getElementById(i),
  root = document.documentElement,
  grid = M.grid,
  LK = M.keyPiece,
  ids = [...Array(64).keys()],
  // Steps of the journey: 0 to 6 are the toolkit, then one per build.
  LAST = 6 + FIGS.length;

root.classList.toggle("still", still);

// Cream or ink, whichever reads better there.
const clear = (a, b) => {
  const [p, q] = [lum(a), lum(b)];
  return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05);
};
// Every piece of text that comes and goes on its own.
const leaves = (e) =>
  e.querySelector(".fact,.bit") ? [...e.children].flatMap(leaves) : [e];
// ---- The page: each section is one message, told in steps. A step brings one thing: a new headline with its lead, or one more fact.
const bitsOf = (section) => {
  const boards = [],
    step = (e) => +(e.closest("[data-at]")?.dataset.at ?? 0),
    bits = [...section.querySelector(".copy").children]
      // The table of all tools is for the text page. Here the groups open one by one.
      .filter((el) => !el.matches(".row"))
      .flatMap(leaves)
      .map((el) => {
        const own = el.closest(".fact"),
          { paint, lit } = own?.dataset ?? {},
          hot = paint && paintOf(...paint.split(" "));
        let board = own && boards.find((b) => b.el === own);
        if (own && !board)
          boards.push(
            (board = {
              el: own,
              // An entry in the career has its colour for good, a fact only while its part of the build is meant.
              hot,
              paint: hot && !lit ? hot : CREAM,
              lit: lit && partsOf(section.dataset.b, lit.split(" ")),
            }),
          );
        el.classList.add("bit");
        return {
          el,
          board,
          // Where it comes in when there is not room for everything at once.
          given: step(el),
          // Titles of a longer list stay, their details come and go.
          only: el.dataset.only !== undefined,
          // This one has its moment, even where there is room for it earlier.
          late: el.dataset.wait !== undefined,
          label: el.matches(".label"),
          when: el.matches(".when"),
          lead: el.matches(".lead"),
          // A line over the facts, which goes with them.
          head: el.matches("h3"),
          go: el.matches(".go"),
          v: 0,
          wait: 0,
        };
      });
  // The heading itself stands in the scene as letters; for reading aloud and for searching it is there as text, too.
  bits.push({
    el: section.querySelector("h1,h2"),
    given: 0,
    title: true,
    v: 0,
    wait: 0,
  });
  bits.at(-1).el.classList.add("bit");
  // An entry with details lights its part when they open.
  for (const b of bits)
    if (b.only) {
      b.board.entry = b;
      b.board.lit = partsOf(section.dataset.b, b.el.dataset.lit.split(" "));
    }
  return { bits, boards };
};
const secs = [...document.querySelectorAll("main section")].map((el, i) => {
  const { b, n, tone, groups = "", stage = 0, x, y, p, see } = el.dataset,
    head = el.querySelector("h1,h2"),
    look = lookOf({ b, n, tone });
  return {
    el,
    i,
    look,
    c: LOOK[look],
    head,
    copy: el.querySelector(".copy"),
    ...bitsOf(el),
    parts: [...head.querySelectorAll("span")].map((s) => s.textContent.trim()),
    T:
      b === "cube"
        ? // In the toolkit this many of its seven pieces are still missing.
          +stage
        : 7 + FIGS.indexOf(b),
    // The toolkit groups a section is about.
    groups: groups.split(" ").filter(Boolean).map(Number),
    turn: y === undefined ? undefined : +y,
    tip: p === undefined ? undefined : +p,
    apart: +(x || 0),
    // How the opening cube comes apart here: "floors", or in all directions.
    see,
  };
});
let W = 1,
  H = 1,
  safe = 1,
  small = false,
  bar = 0,
  // Words above the build instead of beside it: phones and upright tablets.
  stack = false,
  live = false,
  mist = [];
const at = $("safe");
// How long frames take. A device that cannot keep up first gets fewer pixels, and in the end the plain page.
const pace = { ms: 16, n: 0, cap: 9, good: 0, tries: 2 };
let grain = 1;
const sharpness = () =>
  Math.min(devicePixelRatio || 1, small ? 2 : 1.75, pace.cap);
function keepUp(ms) {
  if (ms > 500 || document.hidden) return;
  pace.ms += (ms - pace.ms) * 0.05;
  // Perhaps the computer was only busy for a moment: after a good while in peace it gets its pixels back, but not again and again.
  pace.good = pace.cap < 9 && pace.ms < 20 ? pace.good + ms : 0;
  if (pace.good > 8000 && pace.tries > 0 && !S.leg) {
    pace.tries--;
    pace.cap = 9;
    pace.good = pace.n = 0;
    r.setPixelRatio(sharpness());
  }
  if (++pace.n < 90) return;
  // Letters on a phone need more than one pixel per point.
  const least = small ? Math.min(devicePixelRatio || 1, 1.5) : 1;
  if (pace.ms > 40 && pace.cap > least) {
    pace.cap = Math.max(least, r.getPixelRatio() * 0.7);
    pace.n = 0;
    r.setPixelRatio(pace.cap);
  } else if (pace.ms > 150) {
    pace.n = 0;
    trouble.then();
  }
}
const PAD = 16,
  mix = (a, b, k) =>
    `#${new T.Color(a).lerp(new T.Color(b), k).getHexString()}`;
// When each piece comes and goes. Everything at once is best: then scrolling only moves the light from one fact to the next. Where there is no room for that,
//   keep  the lead stays, and the facts take turns below it,
//   list  the lead makes way for the open entry of a list,
//   rows  the same, and closed entries are one line each: company and dates come with the rest,
//   swap  the lead makes way for all facts or all entries,
//   one   and for one fact at a time,
//   lone  as "list", but only the open entry is there at all,
//   focus the lead has its own step, and then one fact after the other is large while the others wait below in small type. On phones "one" does the same without the others.
// Returns false where a way means nothing for this section.
function timing(s, way) {
  const { bits, boards } = s,
    entries = boards.some((b) => b.entry),
    facts = bits.filter((b) => b.board && !b.board.entry && b.given),
    early = way === "all" || way === "keep",
    // Where nothing but the heading would stand first, the facts are there at once, and the first entry is open.
    bare = +!bits.some((b) => !b.given && !b.title && !b.label),
    first = bits.find((b) => b.given && !b.go)?.given - bare;
  if (way === "keep" && facts.length < 2) return false;
  if (/list|rows|lone/.test(way) && !entries) return false;
  s.slim = way === "rows";
  // Only rows without a second line need the short form of employer and years.
  s.el.classList.toggle("slim", s.slim);
  s.bare = bare;
  s.focus = (way === "focus" || way === "one") && facts.length > 1;
  if (way === "focus" && (!s.focus || entries)) return false;
  if (way === "one" && entries) return false;
  if (!early && Number.isNaN(first)) return false;
  for (const b of boards) b.turn = -1;
  for (const b of bits) {
    const g = Math.max(0, b.given - bare),
      own = Math.max(0, bare && entries ? g : g - 1),
      entry = b.board?.entry,
      fact = facts.includes(b);
    b.at = early ? (b.only || b.late ? own : 0) : g;
    b.to_ = b.only ? b.at : Infinity;
    if (way === "keep" && fact) b.at = b.to_ = own;
    if ((way === "list" || way === "rows") && !b.only) b.at = 0;
    // Closed rows say employer and years on the right. The present employer's name is too long for that, so its line stays, where there is room.
    if (
      way === "rows" &&
      entry &&
      b.when &&
      (stack || b.board.el.id !== "current")
    )
      b.at = b.to_ = entry.given - bare;
    if (way === "lone" && entry) b.at = b.to_ = entry.given - bare;
    if (/swap|focus/.test(way) && (fact || (entry && !b.only))) b.at = first;
    if (way === "swap" && entries && b.head) b.at = first;
    if (!early && !g && !b.board && !b.title && !b.label) b.to_ = first - 1;
    if (way === "one" && (g || fact) && !b.head && !b.go)
      b.to_ = Math.min(
        ...bits
          .filter((q) => q.given - bare > g && !q.go && q.board !== b.board)
          .map((q) => q.given - bare - 1),
      );
    if (b.board?.lit && (b.only || !entry)) b.board.turn = early ? own : g;
  }
  s.n = 1 + Math.max(...bits.map((b) => b.at), ...boards.map((b) => b.turn));
  s.lit = [];
  // What the first words of a section are about, where it is not the whole.
  if (s.el.dataset.lit)
    s.lit[0] = { has: partsOf(s.el.dataset.b, s.el.dataset.lit.split(" ")) };
  for (const b of boards)
    if (b.turn >= 0)
      s.lit[b.turn] = {
        // What has its turn together is lit together.
        has: new Set([...(s.lit[b.turn]?.has ?? []), ...b.lit]),
        // and each part keeps the colour of its own board.
        each: new Map([
          ...(s.lit[b.turn]?.each ?? []),
          ...(b.entry ? [] : [...b.lit].map((i) => [i, lin(b.hot)])),
        ]),
        hue: b.entry && b.el.dataset.hue === undefined ? null : lin(b.hot),
      };
  return true;
}
// From the plank to the first card: on a wide screen as far as from one card to the next.
const first = () => (stack ? 14 : 9);
// Where each piece stands in each step, from the top of the words down.
function stackUp(s, h) {
  const flow = [],
    depth = [];
  let deep = 0;
  for (let k = 0; k < s.n; k++) {
    const at = [];
    let y = 0,
      open = null,
      was = null;
    // The margin inside a board. A closed row needs less.
    const air = (b) =>
        s.slim && b.entry && k !== b.entry.given - s.bare ? 6 : 11,
      shut = () => {
        if (!open) return;
        y += air(open.of);
        open.h = y - open.y;
        open = null;
      };
    for (const b of s.bits) {
      if (b.label) continue;
      if (b.title) {
        at.push({ of: b, x: 0, y: -1, h: 0 });
        continue;
      }
      if (k < b.at || k > b.to_) continue;
      if (open?.of !== b.board) shut();
      if (b.board && !open) {
        y += was ? (was.head ? 8 : was.board ? 9 : 16) : first();
        at.push((open = { of: b.board, x: 0, y, h: 0 }));
        y += air(b.board);
      } else if (b.board) y += 2;
      // The first screen has few words and room for them.
      else if (!s.i && was) y += stack ? (b.go ? 14 : 12) : b.go ? 26 : 22;
      else y += was ? (b.head ? 18 : b.go ? 12 : 10) : 14;
      const tall = (s.focus && b.board?.turn === k && h.big.get(b)) || h.get(b);
      at.push({ of: b, x: b.board ? PAD : 0, y, h: tall });
      y += tall;
      was = b;
    }
    shut();
    deep = Math.max(deep, y);
    depth.push(y);
    flow.push(at);
  }
  return { flow, deep, depth };
}
// A note without words is the line from a card to its part.
const line = (n) => !n.a.textContent;
// Where a block is on the screen, and how far it reaches from there: "k" is its size.
const seenAt = (p, k) => {
  const e = (k * H) / (FOV * cam.position.distanceTo(v3.set(...p)));
  return [...toPx(v3), e];
};
// How the stage is turned at the first step of this section, in its middle and at its end.
const turnsOf = (s) => {
  if (still) return [0];
  const kin = secs
    .filter((q) => q.look === s.look)
    .reduce((n, q) => n + q.n, 0);
  return [0, s.n / 2, s.n].map((n) => (n - kin / 2) * STEP * WIDE);
};
// Whether all blocks stay clear of these cards, each [left, top, right, bottom], however far the stage is turned. With "whole" they have to be on the screen as well.
const clearOf = (s, v, turns, cards, k = 0.6, whole = false) =>
  turns.every((turn) => {
    pose(v, turn);
    return posesFor(s).every(([p]) => {
      const [x, y, r] = seenAt(p, k),
        e = r + 14;
      return (
        (!whole || (x + e < W && y + e < H + 14)) &&
        cards.every(
          ([a, b, c, d]) => x + e < a || x - e > c || y + e < b || y - e > d,
        )
      );
    });
  });
// On a wide screen the second entry of Delivery stands on the other side of the gate, above the tower it is about. Where it would come too near to a block, the entries stay below each other.
function part(s, side) {
  const l = s.lay,
    { bits, boards } = s,
    was = [s.c, s.view],
    base = l.base - l.h,
    turns = turnsOf(s),
    // The card at the right is narrower and has a smaller type, so that it stays clear of the gate.
    set = (b, w, type = "") => {
      for (const q of bits)
        if (q.board === b)
          Object.assign(q.el.style, {
            width: w - 2 * PAD + "px",
            fontSize: type,
          });
    },
    // From the edge of the screen to the gate, wherever the stage stands.
    room = (v) => {
      let x0 = 0;
      for (const turn of turns) {
        pose(v, turn);
        for (const [i, [p]] of posesFor(s).entries())
          if (!["belt", "desk", "monitor", "item"].includes(M.tags.gate[i])) {
            const [x, , e] = seenAt(p, 0.6);
            x0 = Math.max(x0, x + e);
          }
      }
      return W - side - x0 - 24;
    };
  if (!s.slim || boards.length !== 2 || W < 1180) return;
  s.c = { ...s.c, wide: false };
  const own = [
      [0, l.w],
      [0, 0],
    ],
    // The words of a card at its width, and the place it takes on the screen.
    lay = (n) => {
      const mine = bits.filter((q) => q.board === boards[n]),
        [x, w] = own[n];
      set(boards[n], w, n ? "0.91em" : "");
      const { flow } = stackUp(
          { ...s, bits: mine },
          new Map(mine.map((q) => [q, q.el.offsetHeight])),
        ),
        deep = Math.max(...flow.flat().map((p) => p.y + p.h));
      return { flow, deep, box: [side + x, base, side + x + w, base + deep] };
    },
    one = lay(0);
  let done = null;
  // As large as possible, and then as far to the left as the first card allows.
  for (let n = 0; n < 98 && !done; n++) {
    const size = 1 - 0.015 * Math.floor(n / 7);
    s.view = [
      0.55 + 0.008 * (n % 7),
      (safe - 8 - (safe - 200) * 0.5 * size) / H,
      0.84 * size,
      ((safe - 200) / H) * size,
    ];
    const v = frameFor(s);
    if (!clearOf(s, v, turns, [one.box])) continue;
    const w = Math.floor(Math.min(room(v), 440));
    if (w < 330) continue;
    own[1] = [W - 2 * side - w, w];
    const two = lay(1);
    if (clearOf(s, v, turns, [two.box])) done = [one, two];
  }
  if (!done) {
    [s.c, s.view] = was;
    for (const b of boards) set(b, l.w);
    return;
  }
  const deep = Math.max(...done.map((c) => c.deep)),
    [x1, w1] = own[1],
    title = bits.find((q) => q.board === boards[1] && q.head).el;
  // Closed, the second card is only as wide as its title and stands over the middle of its tower.
  // While its section is not shown the title is scaled down to almost nothing, and only offsetWidth does not care.
  title.style.width = "max-content";
  const shut = title.offsetWidth + 1 + 2 * PAD;
  title.style.width = shut - 2 * PAD + "px";
  pose(frameFor(s), (turns[0] + turns.at(-1)) / 2);
  const tower = posesFor(s)
      .filter((_, i) => M.tags.gate[i] === "monitor")
      .map(([p]) => toPx(v3.set(...p))[0]),
    mid = (Math.min(...tower) + Math.max(...tower)) / 2 - side,
    place = (n, k) =>
      n && boards[1].turn !== k
        ? [cl(mid - shut / 2, x1, x1 + w1 - shut), shut]
        : own[n];
  Object.assign(l, {
    slots: true,
    stems: line,
    h: deep,
    total: l.total - l.h + deep,
    base: base + deep,
    flow: l.flow.map((at, k) => [
      ...at.filter((p) => p.of.title || p.of.label),
      ...done.flatMap(({ flow }, n) =>
        flow[k].map((p) => ({
          ...p,
          x: p.x + place(n, k)[0],
          ...(p.of === boards[n] && { w: place(n, k)[1] }),
        })),
      ),
    ]),
  });
  for (const b of bits) b.tall = [b.el.offsetHeight, b.el.offsetHeight];
}
// On a wide screen every job stands above its own years: the newest at the top right over the end of the stair, the older ones further down to the left. Where that brings a card too near to a block or to the edge, everything stays as it is.
function arrange(s, side) {
  const l = s.lay,
    { bits } = s,
    set = (list, w) => {
      for (const b of bits)
        if (list.includes(b.board)) b.el.style.width = w - 2 * PAD + "px";
    },
    right = W - side,
    wide = cl(W * 0.41, 520, 620),
    middle = cl(W * 0.3, 400, 500),
    narrow = cl(W * 0.264, 344, 440),
    head = l.total - l.h,
    rest = l.base - l.total,
    // The left edge of the first card.
    x0 = right - wide,
    groups = [
      [[s.boards[0]], x0, wide],
      [[s.boards[1]], x0 - 28 - middle, middle],
      [s.boards.slice(2), side, narrow],
    ].map(([list, x, w]) => {
      set(list, w);
      const own = bits.filter((b) => list.includes(b.board)),
        { flow } = stackUp(
          { ...s, bits: own },
          new Map(own.map((b) => [b, b.el.offsetHeight])),
        );
      // From the upper edge of the first card.
      for (const at of flow) for (const p of at) p.y -= first();
      return {
        list,
        x,
        w,
        flow,
        deep: Math.max(...flow.flat().map((p) => p.y + p.h)),
      };
    }),
    // One group ends before the next one begins, where they stand above each other.
    tops = [first(), 0, 0];
  tops[2] = H - 34 - rest - head - groups[2].deep;
  tops[1] = Math.min(tops[2] - 14 - groups[1].deep, first() + 0.16 * H);
  tops[2] = Math.min(tops[2], tops[1] + groups[1].deep + 14 + 0.02 * H);
  const base = rest + head,
    cards = groups.map(({ x, w, deep }, n) => [
      x,
      base + tops[n],
      x + w,
      base + tops[n] + deep,
    ]),
    was = [s.c, s.view],
    // The stage turns with the scroll: from the first step of the jobs to their end.
    turns = turnsOf(s),
    clear_ = (v) => clearOf(s, v, turns, cards, 0.66, true);
  // In a narrower window the second card would not stand above its steps.
  let ok = tops[1] >= 14 && s.slim && W >= 1180;
  if (ok) {
    s.c = { ...s.c, right: true, wide: false };
    ok = false;
    const from = cards[2][2] + 30,
      over = cards[0][3] + 30;
    for (let room = 1; room > 0.7 && !ok; room -= 0.02) {
      const w = (W - 40 - from) * room,
        h = (safe - 8 - over) * room;
      s.view = [(W - 40 - w / 2) / W, (safe - 8 - h / 2) / H, w / W, h / H];
      ok = clear_(frameFor(s));
    }
  }
  if (!ok) {
    [s.c, s.view] = was;
    set(s.boards, l.w);
    return;
  }
  const deep = Math.max(...groups.map((g, n) => tops[n] + g.deep));
  Object.assign(l, {
    slots: true,
    // The lines from the cards say which years they are about.
    stems: () => true,
    w: Math.round(wide),
    h: deep,
    total: head + deep,
    x: x0 + wide / 2,
    base: base + deep,
    flow: l.flow.map((at, k) => [
      ...at.filter((p) => p.of.title),
      ...groups.flatMap((g, n) =>
        g.flow[k].map((p) => ({
          ...p,
          x: p.x + g.x - x0,
          y: p.y + tops[n],
          ...(p.of.el && g.list.includes(p.of) && { w: g.w }),
        })),
      ),
    ]),
  });
  for (const b of bits) b.tall = [b.el.offsetHeight, b.el.offsetHeight];
}
// Measures every sign for this screen. Returns false when some message cannot fit, and the page then stays plain.
// It lets go after each section: see start().
function* measure() {
  W = root.clientWidth;
  H = $("c").clientHeight;
  small = W <= 760;
  stack = small || (W < 1100 && H > W * 1.15);
  // Up to this width the topics and the menu have a bar at the bottom. Below the words the build ends above it anyway.
  bar = W <= 1100 ? 44 : 0;
  safe = (at.offsetHeight || H) - (stack ? 0 : bar);
  grain = devicePixelRatio;
  r.setDrawingBufferSize(W, H, sharpness());
  cam.aspect = W / H;
  crew.big = small ? 1.28 : 1.06;
  // From 1600 px on, the words grow with the window too.
  const roomy = cl((W - 1600) / 960),
    top = small ? 60 : H > 760 ? 106 : 92,
    // Every heading starts at this height, so the eye finds it without looking. Only the first screen is centred.
    rest = small
      ? 60
      : top +
        // On a low screen just clear of the row of topics, where that is above.
        (H > 760 ? 22 : H > 680 ? 20 : stack || bar ? 0 : 16),
    side = small ? 16 : cl(W * 0.045, 28, 84),
    col = small
      ? W - side * 2
      : stack
        ? Math.min(W - side * 2, 680)
        : // Never narrower than in a smaller window.
          cl(
            Math.max(W * 0.365, Math.min(W * 0.42, 460)),
            330,
            560 + roomy * 160,
          );
  // On a wide screen the whole toolkit stands in seven stacks.
  const rows_ = !stack && W >= 1180 && H >= 690;
  root.classList.toggle("rows", rows_);
  root.classList.toggle("stack", stack);
  for (const s of secs) {
    yield;
    s.c = LOOK[s.look];
    s.rows = rows_ && s.el.id === "toolkit";
    const hero = s.i === 0,
      dark = lum(s.c.g) < 0.2,
      w = Math.round(
        s.rows
          ? (W - 2 * side) * 0.55 - 40
          : !stack && (hero || s.el.id === "toolkit")
            ? cl(W * (hero ? 0.42 : 0.45), 330, 640 + roomy * 160)
            : col,
      ),
      // The plank reaches a little further than the longest heading: there a robot can get on. The cards are as long as the plank. The stair of the jobs climbs right beside its list and needs that room itself.
      long =
        w +
        (stack || s.rows || s.el.id === "history"
          ? 0
          : Math.round(cl(W * 0.045, 52, 88))),
      // Only the lines of the first screen stay as short as they are while the page loads.
      text = hero ? w : long,
      // The words beside the heading.
      beside = s.rows ? Math.round(Math.min((W - 2 * side) * 0.45, 640)) : 0,
      label = s.bits.find((b) => b.label),
      most = small
        ? hero
          ? 60
          : 46
        : hero
          ? 80 + roomy * 26
          : stack
            ? 72
            : s.look === "table"
              ? 104 + roomy * 26
              : cl(W * 0.05, 46, 74 + roomy * 34);
    let found = null;
    const sizes = new Map();
    // Heights of all pieces for one type size.
    const heights = (rem) => {
      if (sizes.has(rem)) return sizes.get(rem);
      s.copy.style.fontSize = `calc(var(--fs) * ${rem})`;
      for (const b of s.bits)
        b.el.style.width =
          b.label || b.title
            ? "auto"
            : (beside || text - (b.board ? 2 * PAD : 0)) + "px";
      for (const b of s.bits) {
        b.el.classList.remove("big");
        b.el.style.fontSize = "";
      }
      const m = new Map(s.bits.map((b) => [b, b.el.offsetHeight])),
        facts = s.bits.filter((b) => b.board && !b.board.entry);
      // The same fact in the large type of its moment.
      for (const b of facts) b.el.classList.add("big");
      m.big = new Map(facts.map((b) => [b, b.el.offsetHeight]));
      for (const b of facts) b.el.classList.remove("big");
      sizes.set(rem, m);
      return m;
    };
    // First everything together at full size. If that leaves the build too little room, the lead makes way for the facts, then each fact for the next, and only then the type gets smaller.
    const good = ["all", "keep", "list"],
      any = [...good, "rows", "swap", "one", "lone"];
    const facts =
      new Set(
        s.boards.filter((b) => !b.entry && b.lit).map((b) => b.el.dataset.at),
      ).size > 1;
    {
      for (const [share, least, ways, rems] of stack
        ? [
            [0.36, 28, facts ? ["one"] : [], [1, 0.94]],
            [0.28, 26, facts ? ["one"] : [], [1, 0.94]],
            [0.42, 30, good, [1, 0.94]],
            [0.36, 28, [...good, "swap"], [1, 0.94]],
            [0.33, 26, ["rows"], [1, 0.94]],
            [0.29, 26, [...good, "swap"], [1, 0.94]],
            [0.26, 26, ["rows"], [1, 0.94]],
            // A list that is whole is worth a smaller build.
            [
              0.24,
              26,
              s.boards.some((b) => b.entry) ? ["swap"] : [],
              [1, 0.94],
            ],
            [0.3, 26, any, [1, 0.94]],
            [0.25, 24, any, [1, 0.94, 0.88]],
            [0.19, 24, any, [1, 0.94, 0.88]],
          ]
        : [
            [0, 46, s.c.wide ? ["rows", "lone"] : [], [1, 0.94]],
            [0, 46, facts ? ["focus"] : [], [1, 0.94]],
            [0, 34, facts ? ["focus"] : [], [1, 0.94, 0.88]],
            [0, 46, ["all"], [1, 0.94]],
            [0, 40, good, [1, 0.94]],
            [0, 36, any, [1, 0.94]],
            [0, 28, any, [0.94, 0.88]],
          ]) {
        for (const rem of rems)
          for (const way of ways) {
            if (found || !timing(s, way)) continue;
            const h = heights(rem),
              tall = label ? h.get(label) + 8 : 0,
              { flow, deep, depth } = stackUp(s, h),
              room = stack
                ? safe - top - safe * share
                : safe - (hero ? top : rest) - 40,
              f = fit(
                s.rows ? [s.parts.join(" ")] : s.parts,
                w + (stack ? 0 : 20),
                Math.max(
                  20,
                  Math.min(
                    room - (beside ? 0 : deep) - tall - 8,
                    stack ? safe * 0.26 : safe * (hero ? 0.5 : 0.36),
                  ),
                ),
                most,
                {
                  free: hero && !stack,
                  least: stack ? 0 : Math.max(56, most * 0.75),
                  floor: small ? 25 : 34,
                },
              );
            if (f.size < Math.min(least, most)) continue;
            // The topic stands on the plank, clear of the tails of the letters above it. On a wide screen all planks with a topic are equally high, whether there are tails or not.
            f.rise =
              tall +
              (tall && !stack && !hero
                ? most * 0.28
                : /[gjpqy,]/.test(f.lines.at(-1))
                  ? f.size * 0.28
                  : tall
                    ? 4
                    : f.size * 0.12);
            found = { rem, way, flow, depth, f, h };
          }
        if (found) break;
      }
    }
    if (!found) return false;
    const { rem, way, flow, depth, f, h } = found;
    timing(s, way);
    heights(rem);
    s.copy.style.fontSize = `calc(var(--fs) * ${rem})`;
    if (label)
      for (const at of flow)
        at.push({ of: label, x: 0, y: -h.get(label) - 4, h: h.get(label) });
    // They begin as high as the heading.
    if (beside) {
      const up = headHeight(f) + 10;
      for (const at of flow)
        for (const p of at)
          if (!p.of.title)
            Object.assign(p, { x: w + 40, y: p.y - up, w: beside });
      depth.forEach((d, k) => (depth[k] = Math.max(0, d - up)));
    }
    const trim =
        // The name is the second thing to be read. White letters hang over its edge, so it is not white.
        hero && !stack
          ? "#ffc233"
          : (s.groups.length === 1 && GROUPS[s.groups[0]]) ||
            // The letters hang over its edge here and there, so it has to stand out from them.
            (dark
              ? // Without a line of text on it, a dark one looked like a seam in the ground.
                (s.c.bars ??
                (label
                  ? mix(s.c.g, "#000000", 0.42)
                  : mix(s.c.g, "#ffffff", 0.3)))
              : s.look === "tools"
                ? WHITE
                : CREAM),
      total = headHeight(f) + Math.max(...depth, 0);
    s.lay = {
      slots: !!beside,
      w: long,
      h: total - headHeight(f),
      // The lower edge of the menu.
      head: small ? 0 : 50,
      get foot() {
        return this.base;
      },
      fit: f,
      total,
      bits: s.bits,
      boards: s.boards,
      focus: s.focus,
      flow,
      top,
      ink: dark ? "#fffaf0" : INK,
      // The edge of the letters: cream on light grounds, so that they stay crisp. A shade of the ink or of the ground looked like a blurred shadow.
      side: dark ? mix(s.c.g, "#000000", 0.5) : CREAM,
      night: s.look === "arcade",
      // How far the plank and its posts reach past the words.
      out: small ? side : 4,
      // Where robots cannot get on at its right end, they come along the plank from the edge of the screen.
      edge: stack || !!beside,
      // On phones the header is right above, so letters drop in from just over their line.
      fall: small ? 20 : 64,
      trim,
    };
    for (const b of s.bits) b.tall = [h.get(b), h.big.get(b)];
    // Facts lie flat in a lighter shade of the ground until it is their turn.
    for (const b of s.boards) {
      // Only the present fact has a board. The others are written on the ground.
      b.quiet = !!b.lit && !b.entry;
      // Closed entries are all in one light shade of the ground. The open one has the colour of its part.
      b.cold = b.quiet
        ? s.c.g
        : b.entry
          ? (s.c.bars ??
            mix(s.c.g, dark ? "#000000" : "#ffffff", dark ? 0.35 : 0.6))
          : b.paint;
      b.warm = b.hot ?? b.cold;
      b.inks = [reads(b.cold), reads(b.warm)];
    }
    // A lead that has been read steps back a little.
    s.lay.pale = s.lay.ink;
    for (let k = 0.02; k < 0.34; k += 0.02) {
      const c = mix(s.lay.ink, s.c.g, k);
      // Never so far that it gets hard to read, neither on the ground nor in the pool of light.
      if (Math.min(...[s.c.g, s.c.f].map((h) => clear(c, h))) < 5.4) break;
      s.lay.pale = c;
    }
    for (const b of s.bits)
      b.el.style.color = b.label
        ? reads(trim)
        : b.board
          ? b.board.inks[0]
          : s.lay.ink;
  }
  // The build gets what is left of the screen, the same in every section that shows it.
  for (const s of secs) {
    s.tight = false;
    const l = s.lay,
      kin = secs.filter(
        (q) =>
          q.T === s.T &&
          q.look === s.look &&
          !q.groups.length === !s.groups.length,
      ),
      total = Math.max(...kin.map((q) => q.lay.total));
    if (stack) {
      const y0 = top + total + 10,
        // The marks of the chapter stand at the bottom edge.
        y1 = safe - 34;
      s.view = [0.5, (y0 + y1 - 14) / 2 / H, 0.9, (y1 - y0 - 20) / H];
      l.x = W / 2;
      l.base = top + l.total;
    } else if (s.rows) {
      const y0 = rest + l.total + 12,
        y1 = safe - 14;
      s.view = [0.5, (y0 + y1) / 2 / H, (W - 2 * side) / W, (y1 - y0) / H];
      l.x = side + l.w / 2;
      l.base = rest + l.total;
    } else if (s.c.wide) {
      // What stands tall in the middle keeps clear of the words.
      const by = s.c.aside ?? 0;
      s.view = [0.5 + by, (H + top) / 2 / H, 0.9 - 2 * by, (H - top - 60) / H];
      l.x = side + l.w / 2;
      l.base = rest + l.total;
    } else {
      const wide = Math.max(l.w + l.out, ...l.fit.w),
        left = !s.c.right,
        x0 = left ? side + wide + 14 : 16,
        x1 = left ? W - 16 : W - side - wide - 14;
      s.view = [
        (x0 + x1) / 2 / W,
        (safe + 20) / 2 / H,
        ((x1 - x0) / W) * 0.97,
        (safe - 224) / H,
      ];
      l.x = left ? side + l.w / 2 : W - side - l.w / 2;
      l.base = Math.min(
        safe - 28,
        s.el.id === "top" ? (safe + top + l.total) / 2 + 6 : rest + l.total,
      );
    }
    if (s.el.id === "history" && !stack) arrange(s, side);
    if (s.el.id === "delivery" && !stack) part(s, side);
  }
  // The names of the blocks are laid out again as soon as the camera knows where to stand.
  flank.fresh = false;
  // The type of the names depends on the window.
  for (const n of [...notes.values()].flat()) n.w = 0;
  for (const b of shelves) {
    b.style.transform = b.at = "";
    if (rows_) [b.wide, b.tall] = [b.offsetWidth, b.offsetHeight];
  }
  return true;
}

// ---- State
const S = { T: 0, f: 0, leg: null },
  goal = { T: 0, s: null, b: null },
  fx = ids.map(() => ({ sq: 1, gl: 0 })),
  pop = { v: 0 },
  // How far the opening cube is open, in each of its ways.
  apart = {
    all: 0,
    floors: 0,
    get v() {
      return Math.max(this.all, this.floors);
    },
  },
  // How far the cube of tools has become seven stacks.
  rows = { v: 0 },
  // What the scroll position turns directly: the stage, and how far through its chapter the visitor is.
  hand = { y: 0, u: 0, c: null },
  // How far each block has stepped back in favour of the part the words are about.
  dim = new Float32Array(64),
  // How small a block has become to make room for the open group of the toolkit.
  shrunk = new Float32Array(64),
  // How far a piece of the toolkit is from being there.
  gone = new Float32Array(64),
  // How much of the colour of the board a block has taken on.
  tone = new Float32Array(64),
  V = { y: 0.7, p: 0.3, d: 60, cx: 0.5, cy: 0.5, tx: 0, ty: 2, tz: 0 },
  goalV = { ...V },
  // The first moment: further away, turned, and the blocks a little apart. The picture shown while the page loads is this one.
  intro = {
    d: still ? 1 : 1.35,
    y: still ? 0 : -1.1,
    from: { d: 1.35, y: -1.1 },
    open: 0.42,
  };
let run = null,
  settled = 0,
  hot = -1,
  mx_ = 0,
  my_ = 0,
  tapped = { i: -1, until: 0, at: [0, 0] },
  mx = -1,
  my = -1,
  dy = 0,
  dp = 0,
  // How fast the hand turns the scene.
  spin = { y: 0, p: 0, at: [0, 0] },
  down = null,
  // Whether this drag turns the scene. As long as that is open: where it began.
  turns = false,
  moved = 0,
  time = 0,
  last = 0,
  px = 0,
  py = 0,
  aimAt = -9;

// ---- Sound: off until asked for. A short wooden knock.
let ac = null,
  sound = false,
  lastK = 0;
$("snd").onclick = () => {
  sound = !sound;
  ac ||= new AudioContext();
  ac.resume();
  $("snd").textContent = sound ? "Turn sound off" : "Turn sound on";
  if (sound) return knock(1);
  // The car goes quiet at once, too.
  roar?.();
  roar = null;
};
// Nobody listens to a tab in the background, where the picture stands still as well.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) ac?.suspend();
  else ac?.resume();
});
function knock(v = 1, p = 1) {
  if (!sound) return;
  const t = ac.currentTime;
  if (t - lastK < 0.028) return;
  lastK = t;
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(340 * p, t);
  o.frequency.exponentialRampToValueAtTime(120 * p, t + 0.07);
  g.gain.setValueAtTime(0.16 * v, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + 0.13);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + 0.14);
}

// ---- Small effects
// A tap on a block: down in four pictures, and slowly up again.
const tapped_ = (sq) => ({
  gl: [
    { to: 0.9, duration: 70 },
    { to: 0, duration: 430 },
  ],
  sq: [
    { to: sq, duration: 70 },
    { to: 1, duration: 430 },
  ],
});
// A wave through the build itself. Anime.js reads each block's live 3D position, so it spreads outward from wherever it starts.
function wave(from, g = 0.5, ms = 30) {
  if (still) return;
  fx.forEach((f, i) => {
    f.x = data[i * 4];
    f.y = data[i * 4 + 1];
    f.z = data[i * 4 + 2];
  });
  animate(fx, {
    gl: [0, g, 0],
    sq: [1, 0.93, 1],
    duration: 460,
    ease: "inOutSine",
    delay: stagger(ms, { grid: true, from, jitter: 10, seed: 3 }),
  });
}
// The ground answers heavy landings: a ring runs outward through the pegs.
let rn = 0;
function ring(x, z, p = 1, reach = 16) {
  if (still) return;
  const u = U.uR.value[rn++ % 3];
  u.set(x, z, 0.5, p);
  animate(u, {
    z: reach,
    w: { to: 0, ease: "inQuad" },
    duration: 90 * reach,
    ease: "outQuad",
  });
}
const dustN = 54,
  dust = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    soft(new T.MeshStandardMaterial({ roughness: 0.9 })),
    dustN,
  );
dust.frustumCulled = false;
dust.castShadow = true;
scene.add(dust);
const chips = getInstances(dust);
utils.set(chips, { scale: 0 });
let dn = 0;
function puff(x, z, n = 6, p = 1) {
  if (still) return;
  const set = [];
  for (let i = 0; i < n; i++) set.push(chips[dn++ % dustN]);
  const an = set.map((_, i) => (i / n) * 6.283 + Math.random()),
    d = set.map(() => (0.9 + Math.random() * 1.5) * p);
  animate(set, {
    x: (_, i) => [
      x + Math.cos(an[i]) * 0.5,
      x + Math.cos(an[i]) * (0.5 + d[i]),
    ],
    z: (_, i) => [
      z + Math.sin(an[i]) * 0.5,
      z + Math.sin(an[i]) * (0.5 + d[i]),
    ],
    y: [
      {
        from: 0.08,
        to: () => 0.35 + Math.random() * 0.9 * p,
        duration: 210,
        ease: "outQuad",
      },
      { to: 0.07, duration: 330, ease: "inQuad" },
    ],
    scale: [
      { from: 0, to: () => 0.1 + Math.random() * 0.13, duration: 90 },
      { to: 0, duration: 360, delay: 260, ease: "inQuad" },
    ],
    rotateX: () => Math.random() * 400,
    rotateY: () => Math.random() * 400,
    duration: 560,
    ease: "outQuad",
  });
}
const shake = { v: 0 },
  lift = { v: 0 },
  drop = { v: 0 },
  shut = { v: 0 },
  lamp = new T.PointLight("#ffffff", 0, 18, 1.6);
scene.add(lamp);
const jolt = (p) =>
  animate(shake, { v: [p, 0], duration: 380, ease: "outQuad" });

await pause();
const drawnAt = (i) => [
  [...data.slice(i * 4, i * 4 + 3)],
  [...data.slice(256 + i * 4, 260 + i * 4)],
];
const crew = new Crew({
    scene,
    still,
    ring,
    puff,
    knock,
    jolt,
    time: () => time,
    glow: (i) => animate(fx[i], { ...tapped_(0.88), ease: "outQuad" }),
    tap: (p) => wave(nearest(p), 0.4, 26),
    // Where a block is now, which may not be its place in the build.
    now: (i) => [...data.slice(i * 4, i * 4 + 3)],
    drawn: () => ids.map(drawnAt),
  }),
  signs = [new Sign(scene, still), new Sign(scene, still)];
await pause();
let sign = signs[0];
const nearest = (p) => {
  let b = 0,
    d = 1e9;
  ids.forEach((i) => {
    const q = Math.hypot(
      data[i * 4] - p[0],
      data[i * 4 + 1] - p[1],
      data[i * 4 + 2] - p[2],
    );
    if (q < d) {
      d = q;
      b = i;
    }
  });
  return b;
};

// ---- Movement. drive() moves one number through each build; Anime.js handles the toolkit slides, the lights and every reaction.
const LEG = 2400,
  // The way up goes a little faster than the fall.
  RISE = 1.7,
  // The fall as recorded, a little faster: it is seen many times.
  FAST = 1.6,
  // From here on the rubble hardly moves any more.
  CALM = FALL * 0.84,
  // Between two topics of one chapter everything goes quicker: the full collapse belongs to a new chapter.
  chapterAt = (T) => {
    const id = secs.find((s) => Math.round(s.T) === Math.round(T))?.el.id;
    return Object.keys(TOPICS).find((c) =>
      TOPICS[c].some((t) => t.indexOf(id) > 0),
    );
  },
  // Without it the blocks would hesitate on their way up and then race across.
  evener = (g) =>
    1 +
    0.5 * Math.exp(-(((g - 0.2) / 0.1) ** 2)) -
    0.25 * Math.exp(-(((g - 0.47) / 0.1) ** 2)),
  haste = (l) =>
    !l.kick && chapterAt(l.A) && chapterAt(l.A) === chapterAt(l.B) ? 2.3 : 1.75,
  mv = { amt: 1, phase: 0, crank: 0 };
let kicked = false,
  // The section whose build should fall as soon as it stands.
  asked = null,
  // And where a ride is asked for before the car stands.
  revved = null,
  show = null,
  clock = 0,
  goalAt = 0,
  sliding = false;
// Moving parts pull in and an opened cube closes before anything falls. Returns how long that takes.
function stand() {
  let ms = 0;
  crew.ready = false;
  if (mv.phase > 0) {
    ms = 230;
    animate(mv, {
      amt: 0,
      duration: 110,
      ease: "inQuad",
      onComplete: () => {
        mv.phase = mv.crank = 0;
        animate(mv, { amt: 1, duration: 110, ease: "outQuad" });
      },
    });
  }
  // What has moved in a story goes home the way it came. draw() takes it there, which needs a little less than this.
  if (tale.w > 0) ms = Math.max(ms, 150);
  // The padlock shuts, and the yellow piece goes back into the cube.
  for (const [v, t] of [
    [lift, 200],
    [drop, 120],
    [pop, 230],
    [ledge, 120],
  ])
    if (v.v > 0.001) {
      ms = Math.max(ms, t + 10);
      animate(v, { v: 0, duration: t, ease: "inQuad" });
    }
  if (apart.v > 0.001) {
    ms = 240;
    animate(apart, { ...openAs(null), duration: 230, ease: "inQuad" });
  }
  // The stacks become the cube again.
  if (rows.v > 0.001) {
    const long = Math.round(700 * rows.v);
    ms = Math.max(ms, long + 10);
    animate(rows, { v: 0, duration: long, ease: "linear" });
  }
  ms = Math.max(ms, crew.recall());
  return ms;
}
// Every pair of builds has its own checked route. All routes out of a build share the same fall, so the destination can change until the rubble settles.
const SW = 0.66,
  DL = {},
  // Copies: the originals are the plan itself and must never change.
  poses = (B) =>
    ids.map((i) => {
      const [p, q] = poseAt(M, B, i);
      return [p.slice(), q];
    });
// Opens the cube: every block away from every other, or every floor from the next.
// Every way only takes blocks further from each other, so while one follows another nothing can touch.
const spread = (p, { all, floors }) => {
  const [x, y, z] = p;
  p[0] += x * all;
  p[2] += z * all;
  p[1] += (y - 0.5) * (all + floors);
  // The second floor stands for two kinds of work, so it comes apart in the middle as well.
  if (Math.floor(y) === 1) p[0] += Math.sign(x) * 0.6 * floors;
};
// The amounts for a section, or for the closed cube.
const openAs = (s) => {
  const to = { all: 0, floors: 0 };
  if (s?.apart && !s.rows) to[s.see || "all"] = s.apart;
  return to;
};
// Whether the piece of a block still lies next to the cube in this step of the toolkit.
const waits = (i, T) => order.slice(0, T).includes(grid[i]);
// The topics of the toolkit name their tools in rows, and the row the scroll is at has its blocks a step out of the cube.
const LEDGE = 0.35,
  // One step takes this long, in seconds, and the last one begins so much later than the first.
  STRIDE = 0.16,
  LATER = 0.1,
  // How far the blocks of this row are out.
  ledge = { v: 0, row: null, full: false },
  // Every row: its tools in the list, and which way the block of each can step. Two that step into the same place would meet there, so each place is taken once. Whoever has nowhere to go stays and glows.
  kits = new Map(
    secs
      .filter((s) => s.groups.length)
      .map((s) => {
        const at = (i, way) => M.home[i].map((v, a) => v + way[a]).join(),
          here = [0, 0, 0],
          full = ids.filter((i) => !waits(i, s.T)).map((i) => at(i, here));
        return [
          s,
          [...s.copy.querySelectorAll(".job p")].map((p) => {
            const taken = new Set(full),
              tools = [...p.querySelectorAll("[data-t]")],
              out = new Map();
            for (const { dataset } of tools) {
              const i = name.indexOf(dataset.t),
                // Towards the visitor, up, or to the side the camera sees.
                way = [
                  [0, 0, 1],
                  [0, 1, 0],
                  [1, 0, 0],
                ].find((w) => !taken.has(at(i, w)));
              if (way) taken.add(at(i, way));
              out.set(i, way ?? null);
            }
            // They step out one after the other, in the order of the list: when each begins, from 0 to 1.
            const turn = new Map(
              [...out.keys()].map((i, n, { length }) => [
                i,
                n / Math.max(1, length - 1),
              ]),
            );
            return { p, tools, out, turn };
          }),
        ];
      }),
  );
// What the robots have to walk around in a section: an opened cube takes more room.
const seat = () =>
    (seat.at ??= seats(
      grid,
      shelves.map((b) => +b.dataset.shelf),
    )),
  // "by" says how far the stack of a block has stepped aside.
  rowPoses = (u, by = () => 0) =>
    ids.map((i) => {
      const [x, y, z] = rowAt(i, u, seat()[i]);
      return [
        [x + by(i, u), y, z],
        [0, 0, 0, 1],
      ];
    });
const posesFor = (s) => {
  if (s.rows) return rowPoses(1);
  const all = poses(Math.round(s.T));
  // Pieces that are not there yet are in nobody's way.
  if (s.groups.length)
    all.forEach(([p], i) => {
      if (waits(i, s.T)) for (const a of [0, 2]) p[a] *= 5;
    });
  if (s.apart) for (const [p] of all) spread(p, openAs(s));
  // The tools of a row step out of their pieces: those places are taken as well.
  for (const { out } of kits.get(s) ?? [])
    for (const [i, way] of out)
      if (way)
        all.push([all[i][0].map((v, a) => v + way[a] * LEDGE), all[i][1]]);
  return all;
};
function route(A, B) {
  if (B === A + 1 && A > 5) return { L: M.legs[A - 6] };
  return (DL[A + "-" + B] ||= (() => {
    const R = ROUTES[A + "-" + B],
      inv = [];
    R.perm.forEach((j, i) => (inv[j] = i));
    return {
      L: directLeg(A ? (M.legs[A - 6] ?? M.fall9) : M.fall0, poses(B), R),
      inv,
      perm: R.perm,
    };
  })());
}
const dest = (A) => {
  const t = goal.T;
  return t < 7 ? (A === 0 || A === 6 ? A : t < 4 ? 0 : 6) : t;
};
const slide = (t, ms, ease = "linear") => {
  sliding = true;
  const a = S.T,
    way = { u: 0 };
  crew.ready = false;
  if (!still) crew.plan((u) => poses(a + (t - a) * u), ms / 1000);
  crew.track = () => way.u;
  run = animate(way, {
    u: 1,
    duration: ms,
    ease,
    onUpdate: () => {
      S.T = a + (t - a) * way.u;
    },
    onComplete: () => {
      S.T = t;
      sliding = false;
      next();
    },
  });
};
// The cube becomes the seven stacks, or a cube again.
let shelving = false;
const stacked = () => +!!goal.s?.rows;
function shelve(to) {
  const from = rows.v,
    hold = apart.v > 0.001 ? 240 : ledge.v ? 130 : 0;
  if (hold) animate(apart, { ...openAs(null), duration: 230, ease: "inQuad" });
  if (ledge.v) animate(ledge, { v: 0, duration: 120, ease: "inQuad" });
  sliding = shelving = true;
  crew.ready = false;
  const ms = (to ? 1050 : 700) * Math.abs(to - from);
  crew.plan((u) => rowPoses(from + (to - from) * u, aside), ms / 1000);
  crew.track = () => (rows.v - from) / (to - from);
  run = animate(rows, {
    v: to,
    duration: ms,
    delay: hold,
    ease: "linear",
    onComplete: () => {
      rows.v = to;
      sliding = shelving = false;
      next();
    },
  });
}
function next() {
  const a = S.T,
    t = goal.T;
  if (!still && !a && !t && Math.abs(rows.v - stacked()) > 0.001) {
    shelve(stacked());
    return;
  }
  if (a === t) {
    finish();
    return;
  }
  // Blocks that are out go back to their places before the build as a whole starts to move.
  if (a <= 6 && (t <= 6 || (a > 0 && a < 6))) {
    const hold = stand();
    if (hold) {
      sliding = true;
      run = animate(
        { v: 0 },
        {
          v: 1,
          duration: hold + 20,
          onComplete: () => {
            sliding = false;
            next();
          },
        },
      );
      return;
    }
  }
  if (a <= 6 && t <= 6) {
    const d = Math.abs(t - a);
    slide(
      t,
      d <= 1.01 ? Math.max(360, 800 * d) : Math.min(1300, 260 + 180 * d),
      d <= 1.01 ? "linear" : "inOut(1.5)",
    );
    return;
  }
  if (a > 0 && a < 6) {
    const e = a < 3 ? 0 : 6;
    slide(e, 260 + 130 * Math.abs(e - a), "inOut(1.5)");
    return;
  }
  S.f = 0;
  const hold = stand();
  crew.stomp();
  S.leg = {
    A: a,
    B: dest(a),
    rate: 0.2,
    wait: Math.max(hold / 1000, 0.1),
    ...route(a, dest(a)),
  };
}
const flight = (L, from, to) => (u) =>
  ids.map((i) => legAt(L, i, from + (to - from) * u));
function drive(dt) {
  const l = S.leg;
  if (!l) return;
  if (l.wait > 0) {
    l.wait -= dt;
    if (l.wait > 0) return;
    // They already know what they will pick up, and jump clear in that direction.
    const wishes = [];
    for (const o of choose(l, ...ends(l), true)) wishes[o.m.n] = o.beside;
    crew.plan(
      flight(l.L, 0, FALL),
      (LEG * FALL) / 1000 / (l.kick ? 1 : FAST * haste(l)),
      {
        wishes,
      },
    );
    crew.track = () => S.f / FALL;
    if (l.kick) l.kick();
  }
  if (l.hold) {
    l.hold -= dt;
    const all = [...crew.loads.values()];
    if (l.hold > 0 && (l.kick || dest(l.A) === l.B) && all.some((o) => !o.up))
      return;
    // Whoever is just lifting may finish; whoever is still on the way is too late.
    if (l.hold > (l.kick ? -0.35 : -0.1) && all.some((o) => o.by && !o.up))
      return;
    l.hold = 0;
    rise(l);
    if (l.kick) l.kick();
  }
  if (l.kick) return;
  const B = dest(l.A),
    q = (dt * 1000) / LEG;
  if (S.f < FALL) {
    const fall = (S.f > CALM ? 2.8 : FAST) * haste(l);
    // Whoever turns back sees the fall slow down, stop and run the other way, not flip in one picture. And once more the same.
    if (B === l.A || l.back) {
      const to = B === l.A ? -1.5 : fall,
        // Before the fall and in the rubble nothing moves yet, or any more.
        now = l.back || (S.f && S.f < CALM ? fall : 0);
      l.back = now + (to - now) * (1 - Math.exp(-dt * 14));
      if (to > 0 && l.back > 0.95 * to) l.back = 0;
    }
    if (B === l.A) {
      S.f = Math.min(FALL - 1e-5, S.f + q * l.back);
      if (S.f <= 0) {
        S.f = 0;
        S.leg = null;
        next();
      }
      return;
    }
    if (B !== l.B) {
      l.B = B;
      l.inv = l.perm = undefined;
      Object.assign(l, route(l.A, B));
    }
    S.f = Math.max(0, S.f + q * (l.back || fall));
    if (S.f >= FALL) {
      if (clock - goalAt < 0.32) S.f = FALL - 1e-5;
      else gather(l);
    }
  } /* still scrolling past sections: the rubble waits */
  else {
    l.rate +=
      ((B === l.B ? 1.06 * RISE * haste(l) : 2.6) - l.rate) *
      (1 - Math.exp(-dt * 12));
    S.f += q * l.rate * evener((S.f - FALL) / (1 - FALL));
    if (S.f >= 1) {
      S.T = l.B;
      S.f = 0;
      S.leg = null;
      next();
    }
  }
}
// The way up for this move: to the next build, or back again if this one was only knocked over.
const way = (l) => (l.kick ? flight(l.L, FALL, 0) : flight(l.L, FALL, 1)),
  ends = (l) => [way(l)(0), way(l)(1)];
// Everything lies still for a moment and the robots each pick up a block.
function gather(l) {
  S.f = FALL;
  const [rubble, fate] = ends(l);
  crew.arrive();
  crew.loads.clear();
  crew.rubble(rubble);
  for (const o of choose(l, rubble, fate)) {
    crew.loads.set(o.traj, o);
    o.m.load = o;
    crew.land(o.m);
    o.m.job = crew.pick(o.m, o);
  }
  // Whoever is left standing in front of the words gets out of the way first.
  for (const m of crew.all)
    if (!m.load && !m.hidden && crew.veil[crew.cell(m.x, m.z)] > 6) {
      crew.ashore(m);
      m.job = crew.walk(m, ...crew.home(m), { pace: 5 });
    }
  // On the way to another topic nobody waits for the robots: whoever is not there in time leaves its block to the others.
  l.hold = !crew.loads.size
    ? 1e-4
    : l.kick
      ? 0.6
      : haste(l) > 1.5
        ? 0.06
        : 0.16;
}
// Where all blocks will be so many seconds from now, if the leg goes on at this pace.
const soon = (l, pace) => {
  const f = S.f,
    seen = new Map();
  return (secs) => {
    if (!seen.has(secs)) seen.set(secs, flight(l.L, cl(f + pace * secs), 0)(0));
    return seen.get(secs);
  };
};
// The rest of the rubble lifts, while the robots carry theirs out of the way. They put them in last.
function rise(l) {
  const secs = l.kick ? 1.5 : (LEG * (1 - FALL)) / 1000 / RISE / haste(l),
    ahead = soon(l, (l.kick ? -FALL : 1 - FALL) / secs);
  for (const o of [...crew.loads.values()])
    if (!o.up && o.by) {
      // Already half-way up: it joins the others from there.
      o.live = inPlan(o);
      crew.toss(o, ahead);
    } else if (!o.up) {
      crew.loads.delete(o.traj);
      o.m.load = null;
    }
  // Whoever stands right under blocks that are about to lift tosses its own in among them.
  for (const o of [...crew.loads.values()]) {
    if (o.gone) continue;
    const [x, y, z] = crew.over(o.m);
    let safe = true;
    for (let k = 0; k < 7 && safe; k++)
      safe = way(l)((k * 0.035) / secs).every(
        ([p], i) =>
          i === o.traj || Math.hypot(p[0] - x, p[1] - y, p[2] - z) > 1.02,
      );
    if (!safe) {
      o.live = inPlan(o);
      crew.toss(o, ahead);
    }
  }
  const N = 28,
    film = Array.from({ length: N + 1 }, (_, k) => way(l)(k / N)),
    wishes = [];
  for (const o of crew.loads.values()) {
    if (o.live) continue;
    for (const f of film)
      f[o.traj] = [
        [99, 0, 99],
        [0, 0, 0, 1],
      ];
    wishes[o.m.n] = o.front || o.stand;
  }
  for (const m of crew.all) if (!m.load) wishes[m.n] = crew.home(m);
  crew.plan((u) => film[Math.round(u * N)], secs, {
    wishes,
    shut: crew.ground,
  });
  crew.track = l.kick ? () => 1 - S.f / FALL : () => (S.f - FALL) / (1 - FALL);
}
// Blocks worth leaving to the robots: one can stand next to it and lift it, and there is a free way into its place. Low ones are set down, higher ones are thrown.
const SIDES = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
  [0, 1, 0],
];
const square = ([x, y, z, w]) =>
  [1 - 2 * (y * y + z * z), 1 - 2 * (x * x + z * z), 2 * (x * y - z * w)].every(
    (v) => Math.min(Math.abs(v), Math.abs(1 - Math.abs(v))) < 0.02,
  );
function choose(l, rubble, fate, early = false) {
  if (still || (!l.kick && l.B < 7)) return [];
  const work = M.work[FIGS[(l.kick ? l.A : l.B) - 7]] || [],
    out = [],
    eye = [Math.sin(goalV.y), 0.3, Math.cos(goalV.y)],
    { high } = crew,
    // The first moments of the lift. A block held up must not be in the way of that.
    start = early
      ? []
      : Array.from({ length: 7 }, (_, k) =>
          way(l)((k * 0.035 * 1000 * RISE * haste(l)) / LEG / (1 - FALL)),
        ),
    solid = crew.floor(rubble, crew.wide),
    fat = crew.floor(fate, 1.42, high + 1),
    far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
    // Roughly how far it is on foot from one spot to another, round the build in the middle.
    around = (a, b) => {
      const p = Math.hypot(...a),
        q = Math.hypot(...b),
        t = Math.atan2(a[0], a[1]) - Math.atan2(b[0], b[1]);
      return (
        Math.abs(p - q) +
        Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) * Math.max(p, q)
      );
    };
  for (let j = 0; j < 64; j++) {
    const id = l.inv ? l.inv.indexOf(j) : j,
      [home, turn] = fate[j],
      [p, q] = rubble[j];
    if (work[id] || p[1] > 1.05) continue;
    // Somewhere to stand beside it, with nothing in the way of lifting it overhead.
    let beside = null,
      near = 40;
    for (let a = 0; a < 12; a++) {
      const f = [
          p[0] + Math.sin(a * 0.5236) * 1.45,
          p[2] + Math.cos(a * 0.5236) * 1.45,
        ],
        c = crew.cell(...f);
      if (Math.max(Math.abs(f[0]), Math.abs(f[1])) > 14 || solid[c]) continue;
      // Never in front of the words. Better not with a block overhead that would be, nor where others are about to lift.
      if (crew.veil[c] > 6) continue;
      let cost =
        crew.veil[c] * 3 +
        (crew.tall[c] > 6 ? 9 : 0) +
        Math.min(...crew.all.map((m) => Math.hypot(f[0] - m.x, f[1] - m.z))) *
          (early ? 0.2 : 1);
      if (cost > near) continue;
      let free = true;
      for (let t = 0.25; t <= 1 && free; t += 0.25) {
        const at = [
          p[0] + (f[0] - p[0]) * t,
          p[1] + (high - p[1]) * Math.sin((t * Math.PI) / 2),
          p[2] + (f[1] - p[2]) * t,
        ];
        free = rubble.every(
          ([b], i) => i === j || far(b, at) > Math.min(1.12, far(b, p) - 0.02),
        );
      }
      if (!free) continue;
      if (
        start.some((all) =>
          all.some(
            ([v], i) =>
              i !== j &&
              Math.hypot(v[0] - f[0], v[1] - high, v[2] - f[1]) < 1.05,
          ),
        )
      )
        cost += 12;
      if (cost > near) continue;
      near = cost;
      beside = f;
    }
    if (!beside) continue;
    const low = home[1] < 1.4;
    let best = null,
      face = -9;
    for (const d of SIDES) {
      const seen = d[0] * eye[0] + d[1] * eye[1] + d[2] * eye[2],
        trip = around(beside, [
          home[0] + d[0] * (low ? 2.15 : 4),
          home[2] + d[2] * (low ? 2.15 : 4),
        ]),
        v = seen - trip * 0.3;
      if (v < face || (low && d[1])) continue;
      // Straight out of its place, far enough to be clear of the neighbours.
      let free = true;
      for (let n = 0.25; n < (low ? 2.6 : 1.4) && free; n += 0.25)
        free = !fate.some(([b, r], i) => {
          if (i === j) return false;
          const gap = d.map((k, x) => Math.abs(b[x] - home[x] - k * n));
          return square(r) && square(turn)
            ? Math.max(...gap) < 0.985
            : Math.hypot(...gap) < 1.36;
        });
      if (!free) continue;
      const gate = home.map((x, i) => x + d[i] * 1.3),
        o = { dir: d, gate };
      if (low) {
        o.front = [home[0] + d[0] * 2.15, home[2] + d[2] * 2.15];
        const c = crew.cell(...o.front);
        if (fat[c] || crew.tall[c] > 2) continue;
      } else {
        // A place to throw from, with a clear arc.
        const a0 = Math.atan2(d[0] || eye[0], d[2] || eye[2]);
        let least = 1e9;
        for (const turn_ of [0, 0.5, -0.5, 0.9, -0.9])
          for (const reach of [4, 5.5]) {
            const x = home[0] + Math.sin(a0 + turn_) * reach,
              z = home[2] + Math.cos(a0 + turn_) * reach,
              c = crew.cell(x, z),
              walk = around(beside, [x, z]) + Math.abs(turn_) + reach * 0.2;
            if (walk > least || Math.max(Math.abs(x), Math.abs(z)) > 14)
              continue;
            if (fat[c] || crew.tall[c] > 0.5) continue;
            const from = [x, high, z],
              rise_ = Math.max(0, gate[1] - high) * 0.22 + 1.1;
            let clear = true;
            for (let t = 0.08; t < 0.97 && clear; t += 0.06) {
              const at = from.map(
                (v, i) =>
                  v +
                  (gate[i] - v) * t +
                  (i === 1 ? 4 * rise_ * t * (1 - t) : 0),
              );
              clear = fate.every(([b], i) => i === j || far(b, at) > 1.54);
            }
            if (clear) {
              least = walk;
              o.stand = [x, z];
              o.high = rise_;
            }
          }
        if (!o.stand) continue;
      }
      face = v;
      best = o;
    }
    if (best)
      out.push({
        ...best,
        traj: j,
        id,
        p: p.slice(),
        q,
        rest: [p.slice(), q],
        home,
        turn,
        beside,
        cost:
          near -
          face * 2 +
          around(beside, best.front || best.stand) * 0.6 -
          (low ? 0 : 0.8),
      });
  }
  out.sort((a, b) => a.cost - b.cost);
  const take = [],
    free = crew.all.filter((m) => !m.hidden);
  let tries = 0;
  for (const o of out) {
    if (take.length > 2 || tries > 9 || !free.length) break;
    if (
      take.some(
        (t) =>
          Math.hypot(t.beside[0] - o.beside[0], t.beside[1] - o.beside[1]) <
            1.3 ||
          far(t.p, o.p) < 1.5 ||
          far(t.home, o.home) < 1.9 ||
          Math.hypot(
            ...(t.front || t.stand).map((v, i) => v - (o.front || o.stand)[i]),
          ) < 1.9,
      )
    )
      continue;
    const gap = (m) => Math.hypot(m.x - o.beside[0], m.z - o.beside[1]);
    free.sort((a, b) => gap(a) - gap(b));
    if (!early) {
      // Close enough to be there in time?
      tries++;
      if (gap(free[0]) > 5) continue;
      const way_ = crew.route(
        crew.cell(free[0].x, free[0].z),
        crew.cell(...o.beside),
      );
      if (way_.blocked || way_.length > 12) continue;
    }
    o.m = free.shift();
    take.push(o);
  }
  return take;
}
// Where the plan has a block at this very moment, for as long as the build is on the move.
// Where the plan has a block now. Once the build stands, that is its place in it.
const inPlan = (o) => () =>
  S.leg ? legAt(S.leg.L, o.traj, S.f) : poseAt(M, S.T, o.id);
function travel(t) {
  if (t !== S.T) perform(null);
  goal.T = t;
  goalAt = clock;
  show?.pause();
  show = null;
  if (still) {
    S.T = t;
    pop.v = 0;
    return;
  }
  if (kicked) {
    run?.pause();
    kicked = false;
    S.leg.kick = 0;
    S.leg.B = -1;
    S.leg.hold = 0;
    S.f = Math.min(S.f, FALL - 1e-5);
    // Blocks in their hands join the others again, wherever those are by now.
    for (const o of crew.loads.values()) {
      // Those taken out of the finished build already know their place.
      if (o.rest) [o.home, o.turn] = o.rest;
      o.gate = o.home;
      o.live = inPlan(o);
    }
    crew.recall(soon(S.leg, 1000 / LEG));
    // The words are new, so the robots plan their way through the rest of the fall again.
    const f0 = S.f,
      left = ((FALL - f0) * LEG) / 1000;
    if (left > 0.35) {
      crew.plan(flight(S.leg.L, f0, FALL), left);
      crew.track = () => (S.f - f0) / (FALL - f0);
    }
    return;
  }
  if (S.leg) return;
  if (sliding) {
    run?.pause();
    sliding = shelving = false;
  }
  next();
}
// The way back up after that: it starts gently, but the last bit still has speed, so that the build closes with the knock everybody hears and feels.
const closing = (t) => {
  const go = (u) => (u < 0.5 ? (2 * u) ** 2.2 / 2 : 1 - (2 - 2 * u) ** 2.2 / 2);
  return go(t * 0.8) / go(0.8);
};
// Click a finished build: the robots stomp, it falls over for real, and they help it back up.
function kick() {
  if (still || stunt || S.leg || sliding || S.T !== goal.T || S.T < 7)
    return false;
  kicked = true;
  asked = null;
  show?.pause();
  show = null;
  const t = S.T,
    hold = stand();
  perform(null);
  crew.stomp();
  S.f = 0;
  S.leg = {
    A: t,
    // It is built again as what it was. The last build has no way on, so it falls as on the way back.
    B: t,
    rate: 1,
    wait: Math.max(0.3, hold / 1000),
    L: M.legs[t - 6] ?? route(t, t - 1).L,
    kick: () => {
      const l = S.leg;
      // Down, a moment to pick things up, and up again.
      l.kick = () => {
        l.kick = () => {};
        run = animate(S, {
          f: 0,
          duration: 1500,
          ease: closing,
          onComplete: () => {
            if (!kicked) return;
            kicked = false;
            S.leg = null;
            S.f = 0;
            finish();
          },
        });
      };
      run = animate(S, {
        f: FALL,
        duration: LEG * FALL,
        ease: "linear",
        onComplete: () => kicked && gather(l),
      });
    },
  };
  return true;
}
// One look at the part the new words are about.
function light(s, k) {
  const lit = s.lit[k];
  if (still || !lit || S.leg || S.T !== goal.T) return;
  const own = [...lit.has];
  animate(
    own.map((i) => fx[i]),
    {
      gl: [
        { to: 0.5, duration: 120 },
        { to: 0, duration: 520 },
      ],
      sq: [
        { to: 1.07, duration: 120 },
        { to: 1, duration: 380, ease: "outBack" },
      ],
      delay: stagger(14),
    },
  );
}
// Which of the three padlocks a block belongs to, from the left.
const LOCK = poses(9).map(([p]) => Math.round(p[0] / 4) + 1),
  // How far this one still has to go: they shut one after the other.
  open_ = (n) => sm(cl((lift.v / 1.05 - 0.29 * (2 - n)) / 0.42));
// The visitor closes the padlocks: they come down while the first entry is read, and are shut with the second.
function clasp() {
  const last = goal.s.n - 1,
    b = goal.s.steps[last],
    a = goal.s.steps[last - 1];
  if (!a) return;
  if (still) {
    shut.on = goal.b.k === last;
    shut.v = +shut.on;
    lift.v = shut.on ? 0 : 1.05;
    return;
  }
  // The last one is shut before the entry ends, for whoever stops right there.
  const want = 1.05 * (1 - cl((scrollY - a.from) / (0.85 * (b.from - a.from))));
  lift.v += (want - lift.v) * 0.3;
  const closed = goal.b.k === last && lift.v < 0.06;
  if (closed && !shut.on) {
    shut.on = true;
    lift.v = 0;
    knock(1.4, 0.55);
    jolt(0.24);
    ring(0, 0, 1, 20);
    wave([0.5, 0.35, 1], 0.7, 34);
    animate(lamp, {
      intensity: [
        { to: 70, duration: 110 },
        { to: 7, duration: 790 },
      ],
      ease: "outQuad",
    });
    animate(shut, { v: 1, duration: 260 });
  } else if (!closed && shut.on && goal.b.k < last) {
    shut.on = false;
    animate(shut, { v: 0, duration: 200 });
  }
}
// Not everything lands equally hard. The work is what counts, the hobbies are lighter, and the table is set down without a sound.
const WEIGHT = { stairs: 0.5, camera: 0.5, car: 0.5, arcade: 0.6, table: 0 },
  weight = (T_) => WEIGHT[FIGS[T_ - 7]] ?? 1,
  // The whole cube breaks twice: into the first piece of work, and into how the work is done.
  breaks = (a, b) => a < 7 && b >= 7,
  force = (l) =>
    l.kick
      ? 1
      : breaks(l.A, l.B)
        ? small
          ? 1.5
          : 2
        : l.B < 7
          ? 0.6
          : 0.5 + 0.5 * weight(l.B),
  loud = { on: false, hit: false };
// Then the new colour of the floor bursts out from where the first block hits it.
const burst = { on: false, by: 0, run: null };
function spill(x, z) {
  if (!burst.on) return;
  burst.on = false;
  U.uSp.value.set(x, z, 0);
  burst.run = animate(U.uSp.value, {
    z: goal.s.c.R * 2 + 4,
    duration: 420,
    ease: "outQuad",
    onComplete: () => (U.uSp.value.z = 1e3),
  });
}
function finish() {
  settled = time;
  tale.w = 0;
  const t = Math.round(S.T),
    s = goal.s,
    c = s.c,
    fig = FIGS[t - 7];
  crew.arrive();
  survey();
  // Nobody pulls out a block that moves by itself in every step. What only moves with its entry is left alone as the topic.
  const go =
    // The steps of the stair are to scale: none may be missing.
    fig === "stairs"
      ? new Set(ids)
      : ["cloud", "car", "laptop"].includes(fig) || PAUSES[fig]
        ? parting(s)
        : fig === "table"
          ? new Set([LETTER])
          : null;
  // Nor one that something stands on at the beginning or the end of an entry.
  if (PAUSES[fig]) for (const i of bearing(s)) go.add(i);
  // Nobody opens a padlock again that has just been shut.
  crew.fixed = M.work[fig] ?? ids.map((i) => +(fig === "lock" || !!go?.has(i)));
  // Nor a block that carries a sign, now or in the next step: it would be missing then.
  const due = new Map();
  for (const { when, all, line, own, list } of tokens.get(s) || [])
    own.forEach((i, n) => {
      if (all || (line && list[n] >= 64))
        due.set(i, [...(due.get(i) ?? []), ...when]);
    });
  crew.signed = (i) =>
    // Nor one that steps out when its row is meant, or the place where it does.
    i > 63 ||
    kits.get(goal.s)?.some(({ out }) => out.has(i)) ||
    wish[i] >= 0 ||
    badge[i] >= 0 ||
    !!due.get(i)?.some((k) => k === goal.b.k || k === goal.b.k + 1);
  crew.hands = loose(s);
  // Where the build itself tells a story nobody takes a piece out of it: that would be part of the story, and a tower without a foot does not stand.
  crew.told = [
    "cloud",
    "laptop",
    "lock",
    "gate",
    "lighthouse",
    "bridge",
  ].includes(fig);
  crew.settle(posesFor(s), sign, fig, blocked(s));
  if (still) return;
  if (s.apart) animate(apart, { ...openAs(s), duration: 900, ease: "outExpo" });
  if (c.k && c.k[1]) animate(lamp, { intensity: c.k[1], duration: 700 });
  if (t < 7) {
    wave("center", 0.3, 26);
    return;
  }
  if (asked === s && kick()) return;
  if (revved === s) {
    revved = null;
    stunt ??= sideways();
  }
  const w = weight(t),
    big = loud.on;
  loud.on = false;
  if (w) {
    const n = big ? 8 : Math.round(5 * w);
    ring(0, 0, w, big ? c.R + 8 : 8 + 10 * w);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI;
      puff(Math.cos(a) * 3, Math.sin(a) * 3, 5, 1.2);
    }
    jolt(big ? 0.32 : 0.16 * w);
    knock(w, 0.7);
  } else knock(0.4, 0.5);
  if (fig === "lock") {
    shut.v = 0;
    shut.on = false;
  } else {
    if (!crew.loads.size)
      animate(drop, {
        v: [
          { from: 0, to: 0.06 * w, duration: 80, ease: "outQuad" },
          { to: 0, duration: 90, ease: "inQuad" },
        ],
      });
    wave([0.5, 0, 0.5], 0.42, 26);
    if (fig === "camera")
      show = createTimeline({ loop: true, loopDelay: 3800 }).add(
        lamp,
        {
          intensity: [
            { to: 110, duration: 70 },
            { to: 0, duration: 620, ease: "outQuad" },
          ],
        },
        900,
      );
  }
}

// ---- A new message
function enter(s, k = 0) {
  const old = goal.s,
    c = s.c,
    dur = still ? 1 : 1100;
  goal.s = s;
  crew.sign = null;
  asked = revved = null;
  tapped.until = 0;
  // A mouse that merely lies there does not point at anything in the new picture.
  mx = -1;
  if (pop.v && s.i) animate(pop, { v: 0, duration: dur / 4, ease: "inQuad" });
  crew.offSign(sign);
  sign.leave();
  sign = signs[signs.indexOf(sign) ^ 1];
  sign.set(s.lay, old ? 160 : 0, k, !old);
  old?.el.classList.remove("on");
  s.el.classList.add("on");
  const near = secs
      .slice(0, s.i + 1)
      .filter((q) => q.el.id in links || q.el.id in PART)
      .at(-1)?.el.id,
    here_ = PART[near] ?? near;
  for (const k in links)
    if (k === here_) links[k].setAttribute("aria-current", "true");
    else links[k].removeAttribute("aria-current");
  $("part").textContent = links[here_]?.textContent ?? "";
  // The folded menu also says which topic it is.
  for (const e of document.querySelectorAll("#panel .subs a"))
    e.classList.toggle("here", e.hash.slice(1) === near);
  marks(s, k, here_);
  dust.material.color.set(c.g).multiplyScalar(lum(c.g) < 0.2 ? 1.6 : 0.8);
  if (old?.c !== c) {
    animate(sun, { color: c.l[0], intensity: c.l[1], duration: dur });
    animate(scene, { environmentIntensity: c.l[2], duration: dur });
    animate(shade.material, { opacity: c.sh ?? 0.3, duration: dur });
    for (const [u, h] of [
      [U.uFl, c.f],
      [U.uBg, c.g],
    ]) {
      const now = u === U.uFl && old && !still && !S.leg && breaks(S.T, s.T);
      if (u === U.uFl) {
        // It has not begun yet: what is on screen is still the old colour.
        if (U.uSp.value.z < 0) u.value.copy(U.uFo.value);
        // What still bursts is done at once when another topic comes.
        burst.run?.cancel();
        burst.run = null;
        burst.on = now;
        U.uSp.value.z = now ? -1 : 1e3;
        if (now) {
          U.uFo.value.copy(u.value);
          burst.by = clock + 0.6;
        }
      }
      fade(u.value, h, still || !old || now ? 0 : 420);
    }
    animate(U.uS, { value: c.R, duration: dur, ease: "outExpo" });
    if (c.k) {
      lamp.color.set(c.k[0]);
      lamp.position.set(c.k[2], c.k[3], c.k[4]);
    }
    animate(lamp, {
      intensity: still && c.k ? c.k[1] : 0,
      duration: still ? 1 : 300,
    });
  }
  crew.hands = loose(s);
  if (loose(s)) crew.recall();
  if (still) {
    Object.assign(apart, openAs(s));
    rows.v = +!!s.rows;
  } else if (
    s.T === 0 &&
    S.T === 0 &&
    !S.leg &&
    !sliding &&
    !s.rows &&
    rows.v < 0.001
  )
    animate(apart, { ...openAs(s), duration: 900, ease: "outExpo" });
}
// One ground turns into the next round the colour wheel. Straight across it would go through grey.
const wheel = (rgb) => {
    const [R, G, B_] = rgb.map(decode),
      l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B_),
      m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B_),
      s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B_),
      a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      c = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      Math.hypot(a, c),
      Math.atan2(c, a),
    ];
  },
  unwheel = ([L, C, h]) => {
    const a = C * Math.cos(h),
      b = C * Math.sin(h),
      l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
      m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
      s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map((v) => {
      const u = cl(v);
      return u <= 0.0031308 ? u * 12.92 : 1.055 * u ** (1 / 2.4) - 0.055;
    });
  },
  fades = new Map();
function fade(to, hex, duration) {
  fades.get(to)?.cancel();
  const n = parseInt(hex.slice(1), 16),
    end = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  if (!duration) {
    to.set(...end);
    return;
  }
  const a = wheel([to.x, to.y, to.z]),
    b = wheel(end),
    way = Math.atan2(Math.sin(b[2] - a[2]), Math.cos(b[2] - a[2])),
    at = { k: 0 },
    // Between opposite colours the way round would show a third one at full strength, which belongs to another topic. They meet in a pale tone instead.
    far = Math.abs(way) > 2.3;
  fades.set(
    to,
    animate(at, {
      k: 1,
      duration,
      ease: "inOutSine",
      onUpdate: () => {
        const { k } = at,
          mid = far ? Math.sin(Math.PI * k) : 0;
        to.set(
          ...unwheel([
            a[0] + (b[0] - a[0]) * k + 0.08 * mid,
            (a[1] + (b[1] - a[1]) * k) * (1 - 0.8 * mid),
            a[2] + (far ? +(k > 0.5) : k) * way,
          ]),
        );
      },
      onComplete: () => to.set(...end),
    }),
  );
}
// The topics of a chapter, with the sections that belong to each. All names are words of the page.
const TOPICS = {
  work: [
    ["Overview", "work"],
    ["Solution design", "architecture", "Design"],
    ["Software & AI", "ai-work", "Code & AI"],
    ["Deployment", "delivery"],
    ["Security", "security"],
    ["Technical leadership", "lead-work", "Leadership"],
  ],
  history: [
    ["Jobs", "history"],
    ["Credentials", "credentials"],
  ],
  skills: [
    ["I build with", "skills"],
    ["I ship with", "skills-cloud"],
    ["AI tools", "skills-ai"],
    ["The whole toolkit", "toolkit", "Whole toolkit"],
  ],
  approach: [
    ["How I work", "approach"],
    ["Photography", "away"],
    ["Video games", "games"],
    ["Cars", "cars"],
  ],
};
let marked = "",
  // The chapter, also where no row is shown for it.
  chapter_,
  // The width of the window the row was measured in, whether it has the short names, and the longest link at its end.
  rowed = 0,
  brief = false,
  rest = 0;
// Where the link at the end of the row can lead: to each topic but the first, and after the last one to the next chapter. A phone has the next topic in its row already.
const onward = (chapter) => {
  const then =
    Object.values(links)[Object.keys(links).indexOf(chapter) + 1] ?? null;
  return [
    ...(small ? [] : (TOPICS[chapter] ?? []).slice(1)),
    then && [then.textContent, then.hash.slice(1)],
  ].filter(Boolean);
};
// The names in the row, and which topic comes next. Each name keeps the room it needs as the present one.
function names_(list, end, next) {
  const say = ([name, , short]) => (brief && short ? short : name);
  list.forEach((t, n) => {
    const e = $("marks").children[n + 1].querySelector("span");
    e.textContent = e.dataset.name = say(t);
  });
  if (!end) return 0;
  end.hash = next[1];
  end.lastChild.data = say(next);
  return end.getBoundingClientRect().width;
}
// A small block for every topic of this chapter. The present one is filled, says its name and shows its steps.
function marks(s, k, chapter) {
  chapter_ = chapter;
  const box = $("marks"),
    // The last chapter has only one topic. Phones still show the way back from it.
    list =
      TOPICS[chapter] ??
      (small && chapter === "contact" ? [["Contact", "contact"]] : null);
  box.hidden = !list;
  if (!list) {
    marked = "";
    box.replaceChildren();
    return;
  }
  const fresh = marked !== chapter;
  if (fresh) {
    marked = chapter;
    box.replaceChildren(
      ...list.map(([name, id]) => {
        const a = document.createElement("a"),
          t = document.createElement("span");
        a.href = "#" + id;
        t.textContent = name;
        const chip = document.createElement("i"),
          g = secs.find((q) => q.el.id === id).groups;
        // In the toolkit the squares have the colours of the pieces, so this row explains the cube.
        if (g.length) {
          chip.style.background = `linear-gradient(90deg, ${g.map((n, k) => `${GROUPS[n]} ${(k * 100) / g.length}% ${((k + 1) * 100) / g.length}%`).join(", ")})`;
          chip.style.setProperty("--of", g.length);
          a.className = "of";
        }
        a.append(chip, t);
        return a;
      }),
    );
    // Phones only have room for the present topic and the next one. After the last topic that is the next chapter.
    const at = Object.keys(links).indexOf(chapter),
      then = Object.values(links)[at + 1];
    // Before the first topic comes the last one of the chapter before. Only phones show it, as an arrow.
    const [name, id] = TOPICS[Object.keys(links)[at - 1]]?.at(-1) ?? [
      "Beginning",
      "top",
    ];
    const was = document.createElement("a"),
      word = document.createElement("span");
    was.href = "#" + id;
    was.className = "was";
    word.textContent = name;
    was.append(document.createElement("i"), word);
    box.prepend(was);
    if (then) {
      const a = document.createElement("a");
      a.href = then.hash;
      a.className = "then";
      const next = document.createElement("em");
      next.textContent = "Next: ";
      a.append(document.createElement("i"), next, then.textContent);
      box.append(a);
    }
  }
  const end = box.querySelector(".then"),
    ways = onward(chapter),
    // The window can change its size while the words of the next chapter are not there yet. Then the first way will do.
    at_ = small
      ? 0
      : Math.max(
          0,
          list.findIndex(([, id]) => id === s.el.id),
        );
  if (fresh || rowed !== W) {
    rowed = W;
    // On one line, whatever comes next: with the short names, where it has to be, and on a phone always.
    for (brief of stack ? [true] : [false, true]) {
      box.style.setProperty("--rest", "0px");
      const all = ways.map((to) => names_(list, end, to));
      rest = Math.max(0, ...all);
      if (end) names_(list, end, ways[all.indexOf(rest)]);
      if (
        box.lastChild.offsetTop - box.children[1].offsetTop < 4 &&
        box.scrollWidth <= box.clientWidth + 1
      )
        break;
    }
  }
  // The link at the end has the room of the longest one, so that the topics stay where they are.
  const own = names_(list, end, ways[at_]);
  box.style.setProperty("--rest", `${rest - own}px`);
  list.forEach(([, id], n) => {
    // The first one is the way back.
    const a = box.children[n + 1],
      on = id === s.el.id;
    if (on) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
    a.querySelector("b")?.remove();
    if (!on) return;
    const b = document.createElement("b");
    b.setAttribute("aria-hidden", "true");
    b.append(...Array.from({ length: s.n }, () => document.createElement("i")));
    a.append(b);
  });
  ticks(k, s);
  // On phones the row is longer than the screen: the present topic comes to the middle.
  const a = box.querySelector("[aria-current]");
  if (a)
    box.scrollTo({
      // It stands at the start of the row, so the next one is there in full.
      left: a.offsetLeft - 16,
      behavior: still ? "instant" : "smooth",
    });
}
function ticks(k, s) {
  const b = $("marks").querySelector("b");
  if (b) [...b.children].forEach((e, n) => e.classList.toggle("on", n <= k));
  // A filled square means "here", in the menu and on the entries.
  for (const e of s.boards)
    if (e.entry) {
      e.el.classList.toggle("here", e.entry.at === k);
      e.knob?.setAttribute("aria-expanded", `${e.entry.at === k}`);
    }
}
// While the scene is up, the title of an entry is a button: it can be reached with the keyboard and says whether it is open.
function knobs(on) {
  for (const s of secs)
    for (const b of s.boards) {
      const h3 = b.entry && b.el.querySelector("h3");
      if (!h3 || on === !!b.knob) continue;
      if (on) {
        b.knob = document.createElement("button");
        b.knob.type = "button";
        b.knob.className = "knob";
        b.knob.setAttribute("aria-expanded", "false");
        b.knob.append(...h3.childNodes);
        h3.append(b.knob);
      } else {
        b.knob.replaceWith(...b.knob.childNodes);
        b.knob = null;
      }
    }
}
// The chapter of every section, and of the entry in the career that has an address of its own.
const PART = {
  beginning: "history",
  ...Object.fromEntries(
    Object.entries(TOPICS).flatMap(([part, list]) =>
      list.flatMap(([, ...own]) => own.map((id) => [id, part])),
    ),
  ),
};
const links = Object.fromEntries(
  [...document.querySelectorAll("nav a")].map((a) => [a.hash.slice(1), a]),
);
// In the folded menu the topics stand under their chapter.
for (const [part, list] of Object.entries(TOPICS)) {
  const box = document.createElement("div");
  box.className = "subs";
  for (const [name, id] of list)
    // The first topic may have the name of its chapter.
    if (id !== part || links[part].textContent !== name) {
      const a = document.createElement("a");
      a.href = "#" + id;
      a.textContent = name;
      box.append(a);
    }
  links[part].after(box);
}
// How much of the page has been seen: one line for all of it.
let shown_ = -1;
function progress() {
  const all =
    Math.round(cl(scrollY / Math.max(1, secs.at(-1).top), 0, 1) * 200) / 200;
  root.classList.toggle("first", here().s.i === 0);
  if (all === shown_) return;
  shown_ = all;
  document.querySelector("header").style.setProperty("--far", all);
}
// Under the open entry a line grows with the scroll: every notch shows, and when it is full the next one opens.
let pressed = false;
let filled = "",
  onto = "";
function fill({ s, k, from, to }) {
  const b = s.boards.findLast((q) => q.entry && q.on && q.entry.at === k),
    l = s.lay;
  let is = "";
  // Before anybody has scrolled there is nothing to show.
  if (!s.i && scrollY < 0.06 * H) is = "opacity:0";
  // On the last step it stays full.
  else if (b && b.entry.v > 0.9 && s.n > 1) {
    const u = cl((scrollY - from) / (to - from), 0, 1);
    is = `opacity:1;color:${b.inks[1]};width:${b.wide ?? l.w}px;transform:translate(${(l.x - l.w / 2 + (b.x ?? 0)).toFixed(1)}px,${(l.foot - l.h + b.y + b.h - 4).toFixed(1)}px) scaleX(${u.toFixed(3)})`;
  } else if (
    l &&
    !s.boards.some((q) => q.entry) &&
    s === goal.s &&
    sign.show > 0.9
  ) {
    // Where nothing opens, the plank under the heading fills.
    const u = to > from ? cl((scrollY - from) / (to - from), 0, 1) : 1;
    is = `opacity:1;color:${l.ink};width:${l.w + 2 * l.out}px;transform:translate(${(l.x - l.w / 2 - l.out).toFixed(1)}px,${(l.foot - l.h - 4).toFixed(1)}px) scaleX(${u.toFixed(3)})`;
  }
  if (is !== filled) $("fill").style.cssText = filled = is;
  // On the last step of a topic the way to the next one fills as well.
  const on =
    k === s.n - 1 ? cl((scrollY - from) / (to - from), 0, 1).toFixed(3) : "0";
  if (on !== onto) $("marks").style.setProperty("--to", (onto = on));
}
// The ground and the words over it change together: they flip between white and ink at the moment both read equally well.
let gk = "",
  tk = "";
const tint = document.querySelector("meta[name=theme-color]"),
  paper = tint.dataset.paper ?? tint.content;
function ground() {
  const g = U.uBg.value,
    n = [g.x, g.y, g.z].map((v) => Math.round(v * 255)).join(" ");
  if (n === gk) return;
  gk = n;
  tint.content = `rgb(${n})`;
  const L = 0.2126 * decode(g.x) + 0.7152 * decode(g.y) + 0.0722 * decode(g.z);
  root.style.setProperty("--g", `rgb(${n})`);
  const t = 1.05 / (L + 0.05) > (L + 0.05) / 0.057 ? "#fff" : INK;
  if (t !== tk) root.style.setProperty("--t", (tk = t));
}

// ---- Camera and signs
const ray = new T.Raycaster(),
  ndc = new T.Vector2(),
  v3 = new T.Vector3(),
  foot = new T.Vector3(),
  FOV = 2 * Math.tan((11 * Math.PI) / 180);
function pose(v, turn = 0, tip = 0, far = 1, jx = 0, jy = 0) {
  const pt = cl(v.p + tip, 0.04, 1.35),
    D = v.d * far,
    yy = v.y + turn;
  cam.position.set(
    v.tx + Math.sin(yy) * Math.cos(pt) * D,
    v.ty + Math.sin(pt) * D,
    v.tz + Math.cos(yy) * Math.cos(pt) * D,
  );
  cam.lookAt(v.tx, v.ty, v.tz);
  cam.setViewOffset(W, H, (0.5 - v.cx) * W + jx, (0.5 - v.cy) * H + jy, W, H);
  cam.updateMatrixWorld();
}
const toPx = (p) => {
  p.project(cam);
  return [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H];
};
// Points the ray at a place on the screen.
const cast = (x, y) => {
  ndc.set((x / W) * 2 - 1, 1 - (y / H) * 2);
  ray.setFromCamera(ndc, cam);
};
// A block lights up for a moment, as if somebody had touched it.
const flash = (i) => animate(fx[i], { ...tapped_(0.9), ease: "outQuad" });
// Finds the place in the scene whose picture is exactly where the layout wants the sign. Beside the build it stands on the floor; above the build it hangs on posts just behind it.
function placeSign(sg, v, turn = 0, tip = 0, l = sg.lay) {
  cast(l.x, l.foot);
  const { origin: o, direction: d } = ray.ray,
    yaw = v.y + turn,
    lean = cl(v.p + tip, 0.04, 1.35),
    ax = Math.sin(yaw),
    az = Math.cos(yaw);
  let t = -o.y / d.y,
    up = 0;
  // From a low camera the floor under the words lies far behind the build, or behind the horizon.
  {
    const back = stack ? 5 : 8,
      t2 =
        ((v.tx - ax * back - o.x) * ax + (v.tz - az * back - o.z) * az) /
        (d.x * ax + d.z * az);
    if (d.y >= 0 || t < 0 || t > t2) {
      t = t2;
      up = o.y + d.y * t;
    }
  }
  foot.copy(d).multiplyScalar(t).add(o);
  cam.getWorldDirection(v3);
  const depth = v3.dot(foot.clone().sub(o)),
    scale = (FOV * depth) / H;

  sg.stand({
    at: foot,
    yaw,
    lean,
    scale,
  });
  return {
    x: foot.x,
    z: foot.z,
    nx: ax,
    nz: az,
    half: (Math.max(l.w, ...l.fit.w) * scale) / 2,
    lean,
    low: up < 1.3,
    scale,
    up: Math.max(0, up),
  };
}
// Where a build across the whole screen does not get below the words, it moves to the side and is smaller: no smaller than it has to be with the margin on that side used up, and then half-way back from there, so that names have room on both sides.
function sidestep(s, w, frame) {
  const [x0, y0, , h] = s.view,
    least = Math.min(0.5, w * 0.8),
    fits = (x) => {
      s.view = [x, y0, w, h];
      frame();
      return !s.over;
    };
  s.tight = true;
  while (!fits(Math.max(x0, 1 - w / 2)) && w > least) w -= 0.005;
  const side = s.view[0];
  let near = x0,
    far = side;
  for (let k = 0; k < 6; k++) {
    const x = (near + far) / 2;
    if (fits(x)) far = x;
    else near = x;
  }
  s.view[0] = (far + side) / 2;
}
// Points the camera so that the build exactly fills the part of the screen the words leave free.
function frameFor(
  s,
  turn = null,
  // The map of all pieces fills an upright screen better from higher up.
  tip = (s.rows ? 0.21 : s.tip) ?? (stack ? s.c.high : null) ?? s.c.p,
  room = s.room ?? 1,
) {
  const [cx0, cy0, w0, h0] = s.view,
    // Some builds come so near that they run off the outer side of the screen. The words keep their distance.
    near = (stack ? s.c.close : s.c.near) ?? 1,
    // On a phone nothing may be cut off at the sides.
    fw = Math.min(w0 * room * near, stack ? 1 - 20 / W : 1),
    fh = h0 * room * near,
    cx = stack ? cx0 : cx0 + ((s.c.right ? -1 : 1) * (fw - w0)) / 2,
    cy = cy0,
    // Of the toolkit cube the camera sees the place where it grows, not the pieces that still lie around it.
    show = [
      ...(s.groups.length ? poses(0) : posesFor(s)),
      // The whole road, not only where the car starts.
      ...((s.look === "car" && !still) || s.look === "laptop" ? swept(s) : []),
      ...raised(s),
    ].map(([p]) => p),
    mid = [0, 1, 2].map((a) => {
      const v = show.map((p) => p[a]);
      return (Math.min(...v) + Math.max(...v)) / 2;
    });
  // The seven stacks are seen almost from the front, whatever turn the scroll adds here.
  const sway =
    s.rows && !still && s.steps
      ? turnAt(s.chapter, (s.steps[0].from + s.steps.at(-1).to) / 2)
      : 0;
  let y =
    turn ??
    (s.rows ? 0.14 - sway : s.turn) ??
    (stack ? s.c.steep : null) ??
    s.c.y;
  if (turn === null) y += Math.round((V.y - y) / 6.2832) * 6.2832;
  const v = {
    y,
    p: tip,
    d: 40,
    cx,
    cy,
    tx: mid[0],
    ty: mid[1],
    tz: mid[2],
  };
  for (let k = 0; k < 7; k++) {
    pose(v, sway);
    let l = 1e9,
      t = 1e9,
      R = -1e9,
      b = -1e9;
    for (const p of show) {
      const [x, q, e] = seenAt(p, 0.78);
      l = Math.min(l, x - e);
      R = Math.max(R, x + e);
      t = Math.min(t, q - e);
      b = Math.max(b, q + e);
    }
    // The shackle rises before the lock shuts.
    if (s.look === "lock") t -= (0.95 * H) / (FOV * v.d);
    // Room for the name of a tool above the pieces.
    if (s.groups.length) t -= small ? 44 : 72;
    // Or for the names of the groups on their stacks.
    if (s.rows) t -= 62;
    // The robots need some floor in front of the build.
    {
      const near = stack ? 4.4 : s.rows ? 3.6 : 5.6,
        [, q] = toPx(
          v3.set(mid[0] + Math.sin(y) * near, 0, mid[2] + Math.cos(y) * near),
        );
      b = Math.max(b, q);
    }
    v.d *= Math.max((R - l) / (fw * W), (b - t) / (fh * H));
    v.cx += cx - (l + R) / 2 / W;
    v.cy += cy - (t + b) / 2 / H;
    // A build across the whole screen passes below the words.
    if (s.c.wide && !stack && k === 6) {
      pose(v, sway);
      const { x, w, base } = s.lay;
      let up = 0,
        end = 0;
      for (const p of show) {
        const [a, q, e] = seenAt(p, 0.7);
        end = Math.max(end, q + e);
        if (a - e < x + w / 2 + s.lay.out + 14)
          up = Math.max(up, base + 14 - (q - e));
      }
      const free = H - (bar || 14) - end;
      s.over = up > free;
      if (s.over && !s.tight) {
        sidestep(s, (R - l) / W, () => frameFor(s, turn, tip, room));
        return frameFor(s, turn, tip, room);
      }
      v.cy += Math.min(up, free) / H;
    }
    // Not under the menu, though.
    if (near > 1 && !stack && k === 6) {
      pose(v, sway);
      const high = Math.min(
        ...show.map((p) => {
          const far = cam.position.distanceTo(v3.set(...p));
          return toPx(v3)[1] - (0.6 * H) / (FOV * far);
        }),
      );
      v.cy += Math.max(0, (s.groups.length ? 178 : 92) - high) / H;
    }
  }
  return v;
}
// While one part is meant, the camera leans towards it, as far as the whole build stays in the picture and off the words.
function lean(s, k, v) {
  // Where every entry stands above its part, it holds still.
  if (s.lay.slots) return v;
  const part = s.T > 6 && s.lit?.[k]?.has;
  // The shackle needs the room above it.
  if (!part?.size || part.size > 48 || s.look === "lock") return v;
  const { x: lx, w: lw, base } = s.lay,
    front = s.look === "laptop" && k === 1 ? swept(s) : raised(s),
    all = [...posesFor(s), ...front].map(([p]) => p),
    own = all.filter((_, i) => part.has(i)),
    c = [0, 1, 2].map((a) => own.reduce((m, p) => m + p[a], 0) / own.length),
    [cx, cy, w, h] = s.view,
    x0 = Math.max(stack ? 8 : 20, (cx - w * 0.53) * W),
    x1 = Math.min(W - (stack ? 8 : 20), (cx + w * 0.53) * W),
    y0 = (cy - h * 0.53) * H,
    // In front of the build there is still some floor for the robots.
    y1 = Math.max((cy + h / 2) * H, safe - (stack ? 74 : 90));
  for (const f of [1, 0.75, 0.5, 0.25]) {
    const q = {
      ...v,
      tx: v.tx + (c[0] - v.tx) * 0.6 * f,
      ty: v.ty + (c[1] - v.ty) * 0.6 * f,
      tz: v.tz + (c[2] - v.tz) * 0.6 * f,
      d: v.d * (1 - 0.24 * f),
    };
    for (let n = 0; n < 3; n++) {
      pose(q);
      let l = 1e9,
        t = 1e9,
        r = -1e9,
        b = -1e9,
        under = 1e9;
      for (const p of all) {
        const [x, y, e] = seenAt(p, 0.72);
        l = Math.min(l, x - e);
        r = Math.max(r, x + e);
        t = Math.min(t, y - e);
        b = Math.max(b, y + e);
        // What passes below the words stays below them.
        if (s.c.wide && !stack && x - e < lx + lw / 2 + 20)
          under = Math.min(under, y - e);
      }
      if (under < base + 14) break;
      if (r - l > x1 - x0 || b - t > y1 - y0) break;
      const dx = Math.max(0, x0 - l) - Math.max(0, r - x1),
        dy_ = Math.max(0, y0 - t) - Math.max(0, b - y1);
      if (Math.abs(dx) + Math.abs(dy_) < 1) return q;
      q.cx += dx / W;
      q.cy += dy_ / H;
    }
  }
  return v;
}
// How the camera steps back while blocks fly, at the point f of a move.
const back = (f, l) =>
    1 +
    Math.sin(Math.PI * cl((f - 0.12) / 0.88)) *
      Math.min(
        small ? 0.36 : 0.3,
        (small ? 0.3 : 0.2) * (0.6 + 0.4 * (l ? force(l) : 1)),
      ),
  // The camera sets off gently, arrives gently and never changes its pace at once: a spring that does not swing over.
  GLIDE = 8.4,
  speed = {},
  // One number that is "gap" away from where it belongs, after "t" seconds: how far it is then, and how fast.
  glide = (gap, v, t, w = GLIDE) => {
    const c = v + w * gap,
      e = Math.exp(-w * t);
    return [(gap + c * t) * e, (v - w * c * t) * e];
  },
  // The scene goes back slower after somebody has turned it by hand.
  BACK = 3.4,
  // From a place on the stage to one on the screen, through the camera as it stands now.
  shot = () => {
    const m = new T.Matrix4().multiplyMatrices(
      cam.projectionMatrix,
      cam.matrixWorldInverse,
    );
    return (p) => {
      p.applyMatrix4(m);
      return [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H];
    };
  };
// The picture t seconds from now, if what the blocks are doing takes "secs". New words are there long before the camera has arrived, so the robots have to know what is in front of them on the way.
crew.later = (t, secs = 1e9) => {
  const l = S.leg,
    end = S.f < FALL ? FALL : 1,
    g = grip(),
    turn = intro.y + g.y,
    was = cam.clone(),
    v = { ...goalV },
    // The turn that the scroll adds is there sooner than the rest, but that of a new chapter comes with the camera.
    late = hand.y - g.y,
    fresh = hand.c && hand.c !== g.c;
  for (const k in v)
    v[k] += glide(
      V[k] + (fresh && k === "y" ? late : 0) - v[k],
      speed[k] ?? 0,
      t,
    )[0];
  if (!fresh) v.y += late * Math.exp(-t / 0.08);
  // And somebody may have turned the scene by hand.
  const [by, tip] = down
    ? [dy, dp]
    : [glide(dy, spin.y, t, BACK)[0], glide(dp, spin.p, t, BACK)[0]];
  v.y -= by;
  v.d = V.d;
  for (let u = 0, pace = speed.d ?? 0; u < t; u += 0.02) {
    const to = goalV.d * (l ? back(S.f + (end - S.f) * cl(u / secs), l) : 1),
      [gap, now] = glide(v.d - to, pace, 0.02);
    v.d = to + gap;
    pace = now;
  }
  pose(v, turn, tip, intro.d);
  const project = shot();
  cam.copy(was);
  return {
    project,
    unit: H / (FOV * v.d),
    // Whether the new words are up by then, and the old ones still.
    up: sign.hold - t < 0.02,
    old: signs[signs.indexOf(sign) ^ 1].show - t / 0.06 > 0.1,
  };
};
// Tells the robots what the settled view will look like.
function survey() {
  const s = goal.s;
  if (s.rows) label(s);
  Object.assign(goalV, lean(s, goal.b?.k ?? 0, frameFor(s)));
  // As it will look in the middle of this step.
  const c = s.chapter,
    b = goal.b ?? s.steps[0],
    turn = still ? 0 : turnAt(c, (b.from + b.to) / 2);
  pose(goalV, turn);
  // The same object for as long as the words are the same: robots remember it.
  crew.sign = Object.assign(
    crew.sign ?? {},
    placeSign(sign, goalV, turn, 0, s.lay),
  );
  const project = shot();
  project.eye = cam.position.clone();
  project.key = [cam.projectionMatrix, cam.matrixWorldInverse]
    .flatMap((m) => m.elements)
    .join();
  const l = s.lay;
  crew.survey(
    project,
    W,
    H,
    [
      [
        l.x - l.w / 2 - l.out,
        l.foot - l.h - l.fit.rise,
        l.x + l.w / 2 + l.out,
        l.foot - l.h,
      ],
      ...(l.slots
        ? places(l, b.k)
        : [
            [
              l.x - l.w / 2 - l.out,
              l.foot - l.h,
              l.x + l.w / 2 + l.out,
              l.foot,
            ],
          ]),
      ...(s.rows && flank.on ? flank.put : []),
      [
        l.x - l.w / 2,
        l.foot - l.total,
        l.x - l.w / 2 + Math.max(...l.fit.w),
        l.foot - l.h,
      ],
    ],
    [...posesFor(s), ...blocked(s)],
    // On the first screen the scroll hint has the bottom edge to itself.
    [70, H - safe + (!s.i ? (stack ? 48 : 76 + bar) : bar || 6)],
  );
}

const py_ = new Float32Array(64),
  vel = new Float32Array(64),
  hits = [],
  CHALK = lin("#efe9dd"),
  // How a signal runs through a part while it is meant: along a direction, as bars that go up and down, or block by block.
  RUN = {
    cloud: [1, 0, 0],
    keys: [1, 0, 0],
    deck: [1, 0, 0],
    drive: [0, 1, 0],
    ring: [1, 1, 0],
    ray: [1, -1, 0],
    bandA: [0, 1, 0],
    bandB: [0, 1, 0],
  },
  // A light runs through the part once, as far as the step has come.
  runs = { of: null, at: new Float32Array(64) },
  signal = (tag, now, i) => {
    if (runs.of !== now) {
      runs.of = now;
      const far = [...now.has].map((j) => {
          const [p] = poseAt(M, goal.T, j),
            way = RUN[M.tags[FIGS[goal.T - 7]]?.[j]] ?? [1, 0.3];
          return [way[0] * p[0] + way[1] * p[1], j];
        }),
        lo = Math.min(...far.map(([v]) => v)),
        hi = Math.max(...far.map(([v]) => v));
      for (const [v, j] of far) runs.at[j] = (v - lo) / Math.max(0.01, hi - lo);
    }
    const off_ = (runs.at[i] - prog.v) / 0.17;
    return 0.5 * Math.exp(-off_ * off_) * Math.sin(Math.PI * prog.v) ** 0.5;
  },
  JOB = new Map(
    secs
      .filter((s) => s.groups.length)
      .map((s) => [
        s,
        { has: new Set(ids.filter((i) => s.groups.includes(grid[i]))) },
      ]),
  ),
  MINT = lin("#6df0b2"),
  RED = lin("#f4532e"),
  KEY = lin("#2b2b3a"),
  NIGHT = lin("#2a3a9c"),
  SCREEN = lin("#2b2b3a"),
  LANE = ["#7cc4ec", "#f58fb3", "#ffc233"].map(lin);
let was = 0,
  lastHit = 0,
  alarmed = 0,
  fromList = -1;
// How much each block of the toolkit is lit because somebody points at it.
const lit_ = new Float32Array(64);
const alarmed_ = { v: 0, red: new T.Color("#f4532e") },
  // One change in four does not pass.
  fails = (wk) => wk.k === 1,
  // Where on the belt the gate begins, where its last check begins, and where it ends.
  GATE = { from: 0.415, last: 0.528, to: 0.585 },
  ROWS = [1, 2, 3].map((n) => partsOf("gate", [`@row${n}`])),
  RESULT = M.tags.laptop.indexOf("ai"),
  KEYS = ids.filter((i) => M.tags.lock[i] === "key"),
  // The last build shows what it is made of: from the letter outwards, the tools appear on the table and its chairs.
  LETTER = M.tags.table.indexOf("letter"),
  kit = {
    v: 0,
    at: (() => {
      const T_ = 7 + FIGS.indexOf("table"),
        [m] = poseAt(M, T_, LETTER),
        d = ids.map((i) =>
          Math.hypot(...poseAt(M, T_, i)[0].map((v, a) => v - m[a])),
        ),
        most = Math.max(...d);
      return d.map((v) => v / most);
    })(),
  },
  // Once somebody writes, the letter lies at their seat, and stays there.
  sent = { on: false, v: 0 },
  plates = { v: 0, ink: 1 },
  // The machines in the blocks are for the falls and flights. In a finished build covers lie over them, so its shape is calm and only signs speak. Only the lens of the camera is never covered.
  covers = new Float32Array(64),
  tagged = new Float32Array(64),
  BARE = new Set(["lens"]),
  acts = new Float32Array(64),
  prog = { v: 0 },
  // Parts move with the scroll, and hardly at all by themselves.
  swing = () => cl(prog.v * 1.08 + 0.03 * Math.sin(time * 1.3)),
  // The same without any life of its own: nothing but the scroll.
  pull = () => cl(prog.v * 1.08),
  // Parts that answer the scroll although no words of their own go with them, and how far each block is turned by it.
  PLAYS = {
    arcade: new Set(["stick", "button"]),
    camera: new Set(["shutter"]),
  },
  twist = new Float32Array(64),
  // What was earned, in the order of its dates: the first is there from the start, the others follow at this point of the way and take this long.
  earned = new Map(
    secs
      .find((s) => s.el.id === "credentials")
      .boards.map((b) => [
        b.lit,
        b.el.dataset.lit.slice(1).split(/[-/]/).map(Number),
      ])
      .sort(([, a], [, b]) => a[0] - b[0] || a[1] - b[1])
      .flatMap(([lit], n) => [...lit].map((i) => [i, n])),
  ),
  DUE = [null, [0.08, 0.2], [0.42, 0.3]],
  // The shutter of the camera is pressed this fast.
  PRESS = 0.06,
  // Whoever asks for a picture presses it, too: how far it has come up for that, and how far down it is.
  trip = { up: 0, down: 0 },
  // How far it comes out of the front of the stair.
  OUT = 0.48;
// Which parts of a build move by themselves, and how far. Robots have to leave room there for the blocks they carry.
const down_ = [0, -0.7, 0],
  // The new service comes in from the front, past the edge of the cloud.
  in_ = [0, 0, -1.5],
  DOCK = {
    app1: down_,
    app2: down_,
    app3: down_,
    svc: in_,
    data: in_,
    tab: in_,
    vendor: [1, 0, 0],
    prong: [1, 0, 0],
  },
  // How far the car goes: across the road, or a little nearer on an upright screen.
  road = () => (stack ? 0.9 : 2);
const moving = (s) => {
  const fig = FIGS[s.T - 7];
  return fig === "laptop"
    ? {
        on: /^(file|ring|handle)$/,
        by: { file: [1.9, -1, 0.4], ring: FRONT, handle: FRONT },
      }
    : fig === "table"
      ? { on: /chairR/, by: [1, 0, 0] }
      : fig === "lighthouse"
        ? { on: /boat|house|load|crate/ }
        : fig === "bridge"
          ? { on: /pier|span|swap/ }
          : fig === "cloud"
            ? { on: /app|vendor|prong|svc|data|tab/, by: DOCK }
            : fig === "car"
              ? { on: /./, by: [road(), 0, 0] }
              : s.el.id === "credentials"
                ? { on: /./, by: [0, 0.25, OUT], only: s.lit[0]?.has }
                : null;
};
// The blocks that do so.
const parting = (s) => {
  const move = moving(s),
    tags = M.tags[FIGS[s.T - 7]];
  return (
    move &&
    new Set(
      ids.filter((i) => move.on.test(tags[i]) && (move.only?.has(i) ?? true)),
    )
  );
};
// The way of the letter: it turns straight and slides next to the cup of the visitor.
const slip = (p, q, t) => {
  const turn = Math.atan(q[1] / q[3]) * (1 - sm(cl(t / 0.4))),
    way = sm(cl((t - 0.2) / 0.8));
  return [
    [p[0] + (0.76 - p[0]) * way, p[1], p[2] + (0.5 - p[2]) * way],
    [0, Math.sin(turn), 0, Math.cos(turn)],
  ];
};
// A block of the finished build at some moment of its story.
const told = (fig, i, t, bob) =>
    story(fig, M.tags[fig][i], poseAt(M, 7 + FIGS.indexOf(fig), i), t, bob),
  // Where the story brings its blocks: one spot for every half block. What is too high to be in anybody's way, the crew leaves out itself.
  trails = {},
  trail = (s) =>
    (trails[s.look] ??= (() => {
      const spots = new Map(),
        end = wayTo(s.look, 2, 1);
      for (let n = 0; n <= 60 * end; n++)
        for (const i of parting(s)) {
          const at = told(s.look, i, taleAt(s.look, n / 60));
          spots.set(at[0].map((v) => Math.round(v * 2)).join(), at);
        }
      return [...spots.values()];
    })());
// The blocks that others are set down on in a story.
const bearing = (s) => {
  const moves = [...parting(s)],
    tops = [0, 1, 2, 3].flatMap((k) =>
      moves.map(
        (i) =>
          told(s.look, i, taleAt(s.look, k ? wayTo(s.look, k - 1, 1) : 0))[0],
      ),
    );
  return ids.filter((i) => {
    const [[x, y, z]] = poseAt(M, s.T, i);
    return tops.some(
      ([a, b, c]) =>
        Math.abs(b - y - 1) < 0.1 && Math.hypot(a - x, c - z) < 0.8,
    );
  });
};
// Beside the words the blocks that are set aside at the end of the bridge need room for the last bit of their way, right below the cards. On a phone there is enough.
const raised = (s) =>
  SETS[s.look]?.seen ??
  (s.look === "bridge" && !stack
    ? ["pierB", "pierD"].map((t) =>
        told("bridge", M.tags.bridge.indexOf(t), taleAt("bridge", asideAt(t))),
      )
    : []);
const swept = (s) => {
  // The stacks become a cube again where the cube was, so nobody stands there. Nor anywhere between them, where they step aside.
  if (s.rows)
    return [
      ...poses(0),
      ...(flank.on ? rowPoses(1).filter(([p]) => p[1] < 1) : []).flatMap(
        ([p, q]) =>
          [-1, -0.5, 0, 0.5, 1].map((k) => [
            [p[0] + k * flank.most, p[1], p[2]],
            q,
          ]),
      ),
    ];
  if (PAUSES[s.look]) return trail(s);
  const { by } = moving(s) ?? {};
  const all = [...(parting(s) ?? [])].map((i) => {
    const [p, q] = poseAt(M, s.T, i),
      way = by[M.tags[FIGS[s.T - 7]][i]] ?? by;
    return [p.map((v, n) => v + way[n]), q];
  });
  if (s.look === "table") all.push(slip(...poseAt(M, s.T, LETTER), 1));
  return all;
};
// Where no robot may stand. The car is larger than the blocks it is built from, wherever it rolls.
const blocked = (s) => {
  if (SETS[s.look]) return [...swept(s), ...SETS[s.look].ground];
  if (s.look !== "car") return swept(s);
  const [far] = moving(s)?.by ?? [0];
  return [
    ...swept(s),
    ...[0, far || 0].flatMap((by) =>
      garage.ground.map(([[x, y, z], q]) => [[x + by, y, z], q]),
    ),
  ];
};
// The parts of the architecture come together one entry after the other, and stay together: each knows from which step on.
const dock = { app1: 0, vendor: 0, svc: 0 },
  WITH = {
    app1: 0,
    app2: 0,
    app3: 0,
    vendor: 1,
    prong: 1,
    svc: 2,
    data: 2,
    tab: 2,
  };
// Nothing drives off before the last block is in its place and nobody stands in the way.
let clear_ = false;
function ready(fig, since) {
  const waits = fig === "cloud" || fig === "car" || !!PAUSES[fig];
  if (!waits) clear_ = false;
  else
    clear_ ||=
      still ||
      (since > 0.35 &&
        ![...crew.loads.values()].some((l) => !l.crew) &&
        // Where the parts move slowly, somebody who dawdles does not hold up the story for long.
        ((PAUSES[fig] && since > 1.6) ||
          crew.all.every(
            (m) => m.hidden || m.on || !crew.solid?.[crew.cell(m.x, m.z)],
          )));
  crew.hush = waits && !clear_;
  return clear_;
}
// Whatever comes its way, a block in somebody's hands or in the air goes round it and never through. Once there is room again it is back on its way.
function keepClear(dt) {
  const held = [...crew.loads.values()].filter((l) => l.by || l.trip);
  if (!held.length) return;
  const boxes = ids.map((i) => boxAt(...drawnAt(i), data[i * 4 + 3] * 0.49));
  for (const l of held) {
    const me = boxes[l.at];
    if (!me || me.half < 0.05) continue;
    const back = Math.exp(-dt * 12),
      aside = (l.aside ?? [0, 0, 0]).map((v) => v * back),
      at = { ...me, p: me.p.map((v, a) => v + aside[a]) },
      more = giveWay(
        at,
        boxes.filter((o, i) => i !== l.at && o.half > 0.05),
      );
    l.aside = aside.map((v, a) => v + more[a]);
    boxes[l.at] = { ...at, p: at.p.map((v, a) => v + more[a]) };
    data.set(boxes[l.at].p, l.at * 4);
  }
}
// The foot on the pedal while the car stands, and when the next cloud is due.
const revs = { v: 0, next: 0 };
let driven = 0,
  smoked = 0;
// Where they ride, all of them on top of it: one on the bonnet, one at the back with the hands on the rear window, and two on the roof as if on a board.
const SEATS = [
    { at: [2.9, 2.48, 0], pose: "cheer" },
    { at: [-3.85, 2.89, 0], pose: "hold", bow: 0.2 },
    { at: [-0.35, 3.48, 0.5], pose: "surf" },
    { at: [-1.75, 3.48, -0.5], pose: "surf" },
  ],
  // The camera goes along with the car, and steps back.
  chase = { x: 0, z: 0, far: 0 };
let stunt = null,
  roar = null;
const held = {};
function press(id, on) {
  if (held[id] === !!on) return;
  held[id] = !!on;
  if (on) {
    $(id).setAttribute("aria-disabled", "true");
    aloud(id);
  } else $(id).removeAttribute("aria-disabled");
}
// Whoever cannot see the scene hears what the words beside the button say.
function aloud(id) {
  $("say").classList.remove("on");
  $("say").textContent = $(id).nextElementSibling.textContent;
}
// The engine and the rear tyres, for whoever has the sound on: they sound as fast as the wheels turn and as loud as they slide. Returns what makes it stop.
function engine() {
  if (!sound) return null;
  const t = ac.currentTime,
    { all, secs, step } = garage.drift(),
    out = ac.createGain(),
    low = ac.createBiquadFilter(),
    parts = [];
  out.gain.setValueAtTime(0.0008, t);
  out.gain.exponentialRampToValueAtTime(0.12, t + 0.12);
  out.gain.setValueAtTime(0.12, t + BLIPS + secs - 0.9);
  out.gain.linearRampToValueAtTime(0.0008, t + BLIPS + secs);
  out.connect(ac.destination);
  low.type = "lowpass";
  low.frequency.value = 560;
  low.connect(out);
  const tone = [
      [0.22, 170],
      [0.45, 80],
      [0.68, 175],
      [BLIPS, 95],
    ],
    squeal = [[BLIPS, 0]];
  for (let i = 12; i < all.length; i += 12) {
    const m = all[i],
      fast = (m.rear - all[i - 12].rear) / (12 * step);
    tone.push([
      BLIPS + i * step,
      62 + 135 * Math.min(1, fast / 26) + 14 * Math.sin(i * 0.11) * m.gas,
    ]);
    squeal.push([BLIPS + i * step, Math.min(1, m.slip / 28)]);
  }
  for (const [type, part] of [
    ["sawtooth", 1],
    ["square", 0.502],
  ]) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(55 * part, t);
    for (const [at, hz] of tone)
      o.frequency.linearRampToValueAtTime(hz * part, t + at);
    o.connect(low);
    parts.push(o);
  }
  const hiss = ac.createBufferSource(),
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate),
    band = ac.createBiquadFilter(),
    g = ac.createGain();
  noise.getChannelData(0).forEach((_, i, all) => {
    all[i] = Math.random() * 2 - 1;
  });
  hiss.buffer = noise;
  hiss.loop = true;
  band.type = "bandpass";
  band.frequency.value = 1150;
  band.Q.value = 9;
  g.gain.setValueAtTime(0, t);
  for (const [at, loud] of squeal) g.gain.linearRampToValueAtTime(loud, t + at);
  hiss.connect(band).connect(g).connect(out);
  parts.push(hiss);
  for (const o of parts) o.start(t);
  return () => {
    const n = ac.currentTime;
    out.gain.cancelScheduledValues(n);
    out.gain.setTargetAtTime(0, n, 0.08);
    for (const o of parts) o.stop(n + 0.5);
  };
}
// Everybody in, twice round, everybody out.
const BLIPS = 0.85;
function* sideways() {
  const all = crew.all,
    jobs = [];
  let t = 0;
  crew.aboard = true;
  try {
    // What they carry flies home first, and whoever is under the floor comes up.
    crew.recall();
    for (const m of all) if (!(m.hidden && m.job)) crew.stop(m);
    // Whoever still stands where the car is now takes the way under the floor.
    for (const m of all)
      if (!m.hidden && !m.down && crew.solid[crew.cell(m.x, m.z)])
        m.job = crew.hide(m, null);
    const waits = (m) => m.hidden || m.down || m.fly || m.load;
    while (crew.loads.size || garage.car.on < 1 || all.some(waits)) {
      for (const m of all)
        if (m.hidden && !m.job && !m.busy) m.job = crew.emerge(m, null);
      if ((t += yield) > 6) return;
    }
    // Every seat goes to whoever stands closest to it.
    const free = [...all],
      ride = () => {
        const { at } = garage.car;
        return { ...at, pull: garage.pull(), slides: at.slip > 4 };
      };
    SEATS.forEach(({ at, ...how }, i) => {
      const [x, , z] = garage.place(at),
        far = (m) => Math.hypot(m.x - x, m.z - z),
        m = free.reduce((a, b) => (far(b) < far(a) ? b : a));
      free.splice(free.indexOf(m), 1);
      crew.stop(m);
      m.busy = true;
      jobs[m.n] = m.job = crew.board(m, () => garage.place(at), ride, {
        ...how,
        // The car gives way under whoever lands on it.
        thud: () => garage.thud(0.5),
        height: garage.height,
        after: 0.15 + i * 0.16,
      });
    });
    for (t = 0; !all.every((m) => m.on);) if ((t += yield) > 3) return;
    roar = engine();
    // Twice on the pedal, as one does.
    animate(revs, {
      v: [
        { to: 1, duration: 220, ease: "outQuad" },
        { to: 0.25, duration: 230 },
        { to: 1, duration: 230, ease: "outQuad" },
        { to: 0, duration: 260 },
      ],
    });
    for (t = 0; t < BLIPS;) t += yield;
    garage.go();
    while (garage.car.drift) yield;
    for (const m of all)
      if (m.job === jobs[m.n])
        jobs[m.n] = m.job = crew.leave(m, m.n * 0.1, garage.height);
    for (t = 0; t < 1.1;) t += yield;
  } finally {
    roar?.();
    roar = null;
    garage.stop();
    crew.aboard = false;
    // Whoever still sits up there when the car goes jumps off.
    for (const m of all) if (m.on && m.job && m.job === jobs[m.n]) crew.stop(m);
  }
}
// How far the story of a build has come. It follows the scroll through all the entries, never faster than one can watch.
const tale = { w: 0, to: 0 };
function tell(fig, k, u, go, dt) {
  if (!PAUSES[fig]) return;
  // Without motion every entry shows how it ends.
  tale.to = wayTo(fig, k, still ? 1 : u);
  const gap = tale.to - tale.w,
    // Whoever has jumped ahead sees it all in short, and the last entry in full.
    most = PACE * dt * Math.max(1, Math.abs(gap)) * unhurried(fig, tale.w);
  if (still || Math.abs(gap) < 0.002) tale.w = tale.to;
  else if (go) tale.w += cl(gap * (1 - Math.exp(-dt / 0.08)), -most, most);
}
// In some builds every robot has a part in the story. Whoever has none yet goes there, and when the build goes they all get off first, to where there is floor.
let playing = null;
function perform(fig) {
  const set = SETS[fig];
  if (!set?.parts) {
    if (!playing) return;
    playing = null;
    crew.aboard = false;
    for (const m of crew.all)
      if (m.part) {
        m.part = null;
        crew.ashore(m);
      }
    return;
  }
  if (!whole(fig) || crew.loads.size) return;
  if (!playing) {
    // Whatever they were about to do can wait.
    playing = crew.aboard = fig;
    for (const m of crew.all)
      if (!m.on && !m.fly && !m.down && !m.hidden) crew.stop(m);
  }
  for (const m of crew.all) {
    const part = () => SETS[fig].parts(taleAt(fig, tale.w))[m.n];
    if (still) crew.pose(m, part);
    else if (m.hidden && !m.job && !m.busy) m.job = crew.emerge(m, null);
    else if (!m.job && !m.on && !m.down && !m.fly && !m.hidden && !m.load)
      m.job = crew.play(m, part, 0.12 * m.n);
  }
}
// The magnifying glass: 0 is behind the screen, 1 in front of it.
let glass = 0;
function looking(fig, k, dt) {
  const look = fig === "laptop" && k === 1;
  glass =
    fig !== "laptop" ? 0 : still ? +look : cl(glass + (look ? dt : -dt) / 1.9);
}
// What comes to the cloud as one piece: an application, the service from outside, the new service.
const docked = (tag) =>
  /app/.test(tag)
    ? "app1"
    : /vendor|prong/.test(tag)
      ? "vendor"
      : /svc|data|tab/.test(tag) && "svc";
function docking(fig, k, dt) {
  for (const n in dock) {
    // First the service from outside plugs in, then the new one lands.
    const want =
      fig === "cloud" &&
      k >= WITH[n] &&
      (n !== "svc" || still || dock.vendor > 0.8);
    dock[n] =
      fig !== "cloud"
        ? 0
        : still
          ? +want
          : cl(dock[n] + (want ? dt : -dt) / 0.7);
  }
  if (stunt) {
    if (fig !== "car" || goal.s.look !== "car" || S.leg) {
      stunt.return();
      stunt = null;
    } else if (stunt.next(dt).done) stunt = null;
  }
  // A button stays down until what it has started is over.
  press("rev", stunt || revved);
  press("push", kicked || asked);
  const ahead = stunt ? 0 : road() * swing();
  driven =
    fig !== "car" || still
      ? 0
      : driven + (ahead - driven) * (1 - Math.exp(-dt * 5));
  // Somebody has the foot down: it smokes out of both pipes.
  if (fig === "car" && revs.v > 0.1 && clock > revs.next) {
    revs.next = clock + 0.13;
    for (const side of [1.35, -1.35]) {
      const [x, , z] = garage.place([-5.9, 0, side]);
      puff(x, z, 2, 0.4 + revs.v * 0.5);
    }
  }
  // Every now and then on the way forward the exhaust lets go of a little cloud.
  if (driven < smoked) smoked = driven;
  else if (driven > smoked + 0.45) {
    smoked = driven;
    puff(driven - 5.9, 1.35, 3, 0.5);
  }
}
// How far each block is from its place in the finished build. When the build goes, that fades instead of jumping.
const off = new Float32Array(192);
function roll(fig, dt) {
  // While it is built or falls, only its blocks are there. Then the pieces go on.
  const there = fig === "car" && !S.leg,
    { car, update } = garage,
    { x, z } = car.at,
    near = small ? 0.95 : 0.75,
    k = 1 - Math.exp(-dt * (small ? 9 : 4.5));
  update(dt, there, driven, still);
  chase.x += (x * near - chase.x) * k;
  chase.z += (z * near - chase.z) * k;
  chase.far += (+!!stunt - chase.far) * (1 - Math.exp(-dt * 2.6));
}
// How far the scroll has moved the parts of the laptop. It goes back by itself when the words move on, so that nothing jumps home.
const past = { file: 0, near: 0, stop: 0 };
function trailing(fig, k, dt) {
  if (fig !== "laptop") return;
  const to = swing(),
    soft = 1 - Math.exp(-dt * 10);
  for (const [n, at] of [
    ["file", 0],
    ["stop", 2],
  ])
    past[n] = still
      ? +(k === at) * to
      : past[n] + cl((k === at ? to : 0) - past[n], -dt / 0.5, dt / 0.5);
  if (k === 1) past.near += (to - past.near) * (still ? 1 : soft);
}
function act(fig, i, p, q, k) {
  const tag = M.tags[fig]?.[i];
  if (tag === "file") {
    // Data goes from the store to the application, over the edge and down, and back.
    const u = past.file,
      over = cl(u / 0.4),
      down = cl((u - 0.4) / 0.6);
    p[0] += 1.9 * over;
    p[1] += 0.25 * Math.sin(Math.PI * over) - down;
    p[2] += 0.4 * over;
  } else if (tag === "ring" || tag === "handle") {
    // In front of the part it looks at, the glass comes closer with the scroll.
    p[2] += 0.45 * past.near * sm(cl(glass * 5 - 4));
  } else if (tag === "stop") {
    // Nothing goes past this key by itself.
    p[2] += 0.35 * past.stop;
  } else if (tag === "chairR") {
    // The seat for the visitor is offered.
    p[0] += cl(prog.v * 2.1) * k;
  } else if (fig === "stairs" && goal.s.el.id === "credentials") {
    // What was earned comes out of the stair, towards the visitor.
    const due = DUE[earned.get(i) ?? 0];
    p[2] += OUT * k * (due ? sm((pull() - due[0]) / due[1]) : 1);
    p[1] += 0.25 * k;
  } else if (tag === "shutter") {
    // The button comes up, and then it is pressed.
    const u = pull();
    const up = sm(cl(u / 0.4)) * (1 - cl((u - 0.5) / PRESS));
    p[1] += 0.34 * k * (up + (1 - up) * trip.up) * (1 - trip.down);
  } else if (tag === "stick") {
    // The knob makes half a turn.
    twist[i] = Math.PI * pull() * k;
  } else if (fig === "arcade" && tag === "button") {
    // One button after the other goes down and comes back.
    const at = cl(pull() * 3 - (Math.round(p[0]) + 1));
    p[1] -= 0.22 * k * Math.sin(Math.PI * at) ** 2;
  }
}
const m4 = new T.Matrix4(),
  bx = new T.Box3(
    new T.Vector3(-0.49, -0.49, -0.49),
    new T.Vector3(0.49, 0.49, 0.49),
  ),
  q4 = new T.Quaternion(),
  one = new T.Vector3(1, 1, 1),
  lr = new T.Ray(),
  hitp = new T.Vector3();
const topbar = [
  ...document.querySelectorAll("header>a,#menu,#part,#panel,#marks"),
];
function mask(areas) {
  mist = areas;
  const k = r.getPixelRatio(),
    all = [...areas];
  for (const e of topbar) {
    const b = e.getBoundingClientRect();
    if (b.width) all.push([b.left, b.top, b.right, b.bottom]);
  }
  U.uMs.value = (small ? 9 : 16) * k;
  for (let i = 0; i < 12; i++) {
    const b = all[i];
    U.uMa.value[i] = !b ? 0 : i < areas.length ? sign.show : 1;
    if (b)
      U.uM.value[i].set(
        ((b[0] + b[2]) / 2) * k,
        (H - (b[1] + b[3]) / 2) * k,
        ((b[2] - b[0]) / 2) * k,
        ((b[3] - b[1]) / 2) * k,
      );
  }
}
function pick(x, y) {
  cast(x, y);
  let b = -1,
    bd = 1e9;
  for (let i = 0; i < 64; i++) {
    // The blocks inside the finished car are still what is clicked.
    const size =
      goal.s.look === "car" && garage.car.on > 0.5 ? 1 : data[i * 4 + 3];
    if (size < 0.05) continue;
    m4.compose(
      v3.set(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]),
      q4.fromArray(data, 256 + i * 4),
      one.setScalar(size),
    );
    const o = v3.setFromMatrixPosition(m4).distanceTo(ray.ray.origin);
    if (o > bd + 2) continue;
    lr.copy(ray.ray).applyMatrix4(m4.invert());
    if (lr.intersectBox(bx, hitp)) {
      const d = hitp.distanceTo(lr.origin) * size;
      if (d < bd) {
        bd = d;
        b = i;
      }
    }
  }
  return b;
}
const crewAt = (x, y) => {
  cast(x, y);
  let b = null,
    d = 1e9;
  for (const m of crew.all) {
    const h = ray.intersectObject(m.g, true)[0];
    if (h && h.distance < d) {
      d = h.distance;
      b = m;
    }
  }
  return b;
};
const letterAt = (x, y) => {
  if (!sign.live) return null;
  cast(x, y);
  const h = ray.intersectObject(sign.type, true)[0];
  return h ? sign.letters.find((l) => l.m === h.object) : null;
};
// The step the visitor is in. Going back it only changes a little later, so that a resting hand on the border does not flip it to and fro.
const SLACK = 0.06,
  // Every step is this much of a screen, whether it opens an entry or starts a rebuild. More than half: the browser's own search puts what it finds in the middle of the screen, and that has to be the same step.
  STEP = 0.53,
  // The very first one is shorter: one ordinary swipe has to show that something happens.
  FIRST = 0.45;
let beats = [];
function lengths() {
  let y = 0,
    chapter = null;
  beats = [];
  secs.forEach((s, i) => {
    const old = secs[i - 1],
      fresh = !old || old.T !== s.T;
    s.top = y;
    if (!old || old.look !== s.look || (fresh && s.look !== "tools")) {
      if (chapter) chapter.to = y;
      chapter = { from: y, n: 0, wide: LOOK[s.look].wide };
    }
    chapter.n += s.n;
    s.chapter = chapter;
    s.steps = Array.from({ length: s.n }, (_, k) => {
      const from = y;
      y += (!i ? FIRST : STEP) * H;
      const b = { s, k, n: beats.length, from, to: y };
      beats.push(b);
      return b;
    });
    s.end = y;
    s.el.style.height = ((s.end - s.top) / H) * 100 + "lvh";
  });
  chapter.to = y;
  // The line at the bottom has a gap wherever a chapter begins. The last one is its end.
  Object.keys(links)
    .slice(0, -1)
    .forEach((id, n) =>
      document
        .querySelector("header")
        .style.setProperty(
          `--c${n}`,
          (secs.find((s) => s.el.id === id).top / secs.at(-1).top).toFixed(4),
        ),
    );
  // The page ends exactly where the last step does.
  secs.at(-1).el.style.height =
    ((secs.at(-1).end - secs.at(-1).top) / H) * 100 + 100 + "lvh";
  for (const s of secs)
    for (const b of s.bits) {
      const last = Math.max(0, Math.min(b.to_ ?? Infinity, s.n - 1));
      b.first = s.steps[b.at].from - s.top + H;
      b.last = s.steps[last].to - s.top;
    }
}
// Words still to come wait below the screen, those that have been wait above it. From there the browser's own search scrolls to the right step.
function wait(now) {
  for (const s of secs)
    for (const b of s.bits) {
      const to = now.from < s.top + b.first - H ? b.first : b.last;
      if (to === b.wait) continue;
      b.wait = to;
      if (!b.now) park(b);
    }
}
function here() {
  let n = beats.length - 1;
  while (n && scrollY + 1 < beats[n].from) n--;
  const now = goal.b;
  if (now && n === now.n - 1 && scrollY + 1 > now.from - SLACK * H) n = now.n;
  return beats[n];
}
// How far through its build the page is, from 0 to 1, and the turn of the stage that goes with it.
const TURN = 0.19,
  // What fills the whole width would leave the screen.
  WIDE = 0.11;
const turnAt = (c, y) =>
  ((y - (c.from + c.to) / 2) / H) * (c.wide ? WIDE : TURN);
function grip() {
  const c = goal.s.chapter,
    y = cl(scrollY, c.from, c.to);
  return { u: (y - c.from) / (c.to - c.from), y: turnAt(c, y), c };
}
const gp = new T.Plane(new T.Vector3(0, 1, 0), -0.6),
  aim = new T.Vector3();

// In the overview one floor after the other answers the scroll, with its card. Until then all are lit.
const tier = { n: -1 };
function floorOf(s, { from, to }) {
  const own = s.see === "floors",
    n = own ? Math.floor(cl((scrollY - from) / (to - from), 0, 0.999) * 6) : 0;
  if (n - 1 !== tier.n) {
    tier.n = n - 1;
    secs
      .find((q) => q.see === "floors")
      .boards.forEach((b, i) => b.el.classList.toggle("lit", i === tier.n));
  }
  const b = own && s.boards[tier.n];
  // Every floor keeps the colour of its card, also while it steps back.
  return b ? { ...s.lit[0], has: b.lit, tiers: true } : null;
}
let loop = 0;
// With less motion nothing changes until the visitor does something, so nothing is drawn either. What they started is over long before this.
let awake = 0;
const wake = () => (awake = performance.now() + 5000);
if (still)
  for (const k of [
    "scroll",
    "resize",
    "pointermove",
    "pointerdown",
    "pointerup",
    "keydown",
    "click",
    "focusin",
    "pageshow",
    "visibilitychange",
  ])
    addEventListener(k, wake, { passive: true, capture: true });
// Everything stands for the first picture, but the graphics chip is not ready yet.
let prepared = false,
  waiting = false;
function frame(t) {
  if (!live) return;
  loop = requestAnimationFrame(frame);
  if (waiting || window.hold || (still && window.ready && t > awake)) {
    last = t;
    return;
  }
  try {
    draw(t);
  } catch (e) {
    console.error(e);
    trouble.then();
  }
}
function draw(t) {
  keepUp(t - last);
  if (!live) return;
  // The window has moved to a screen with finer or coarser pixels.
  if (grain !== devicePixelRatio) {
    grain = devicePixelRatio;
    again();
  }
  const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
  last = t;
  clock += dt;
  if (!still) time += dt;
  U.uT.value = time;
  const at = sized() ? here() : goal.b,
    { s, k } = at,
    changed = s !== goal.s,
    step = !changed && at !== goal.b;
  if (at !== goal.b) wait(at);
  goal.b = at;
  $("cue").classList.toggle("on", s.i === 0 && scrollY < H * 0.2);
  if (step) {
    sign.step(k);
    survey();
    light(s, k);
    ticks(k, s);
  }
  if (changed) {
    enter(s, k);
    // The keyboard goes on from what is on screen, not from a button left behind in another section.
    const left = document.activeElement?.closest?.("main section");
    if (left && left !== s.el) {
      const h = s.el.querySelector("h1,h2");
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
    survey();
    if (s.T !== goal.T) travel(s.T);
    else if (
      !still &&
      !S.leg &&
      !S.T &&
      Math.abs(rows.v - +!!s.rows) > 0.001 &&
      (!sliding || shelving)
    ) {
      if (shelving) run?.pause();
      shelve(+!!s.rows);
    } else if (crew.ready && S.T === goal.T && !S.leg && !sliding) {
      crew.clear();
      crew.settle(posesFor(s), sign, FIGS[S.T - 7], blocked(s));
    }
    if (still) finish();
  }
  // The stage follows the hand closely and always ends exactly where the position says.
  const g_ = grip();
  if (hand.c !== g_.c) {
    // A new chapter has its own middle: the difference goes into the slow glide, so nothing jerks.
    if (hand.c && !still) V.y += hand.y - g_.y;
    Object.assign(hand, g_);
  }
  progress();
  fill(at);
  // How far this step has come. The part the words are about follows it.
  const near = still ? 1 : 1 - Math.exp(-dt / 0.08),
    u_ = at.to > at.from ? cl((scrollY - at.from) / (at.to - at.from)) : 1;
  if (step || changed) prog.v = still ? u_ : 0;
  prog.v += (u_ - prog.v) * near;
  // On the first screen the scroll itself lifts the floors of the cube apart, as far as there is room below the menu. The next stop goes on from there.
  if (!s.i && !still && !S.T && !goal.T && !S.leg && !sliding && !kicked)
    // Most of it comes with the first notch, so that the answer cannot be missed.
    apart.floors +=
      ((stack ? 0.13 : 0.24) * (1 - (1 - u_) ** 2.4) - apart.floors) * near;
  const moved_ = (g_.u - hand.u) * near;
  hand.u += moved_;
  hand.y += (g_.y - hand.y) * near;
  if (still) hand.y = 0;
  // Before the build falls, whatever has moved in its story goes home the same way.
  if (S.leg && tale.w)
    tale.w = Math.max(0, tale.w - (dt / 0.14) * wayTo(FIGS[S.leg.A - 7], 2, 1));
  drive(dt);
  const l = S.leg,
    n = Math.floor(S.T),
    f = l ? S.f : S.T - n,
    A = stops[l ? l.A : n],
    Bc = stops[l ? Math.max(l.B, 0) : Math.min(LAST, n + 1)],
    flying = !!l,
    rest = !l && S.T === goal.T,
    since = time - settled,
    fig = rest ? FIGS[S.T - 7] : null,
    works = M.work[fig],
    // What stands here until it really starts to fall.
    stood = !l || !S.f ? FIGS[S.T - 7] : null;
  // Machines run slowly by themselves; scrolling drives them on, and back.
  if (works && !still) {
    mv.phase += dt * 0.4;
    mv.crank += moved_ * s.chapter.n * 4.4;
  }
  if (fig === "lock") clasp();
  const go = ready(fig, since);
  docking(fig, k, go ? dt : 0);
  tell(fig, k, u_, go, dt);
  looking(fig, k, dt);
  trailing(fig, k, dt);
  roll(fig, dt);
  {
    const on = fig === "table",
      want = on ? cl((prog.v - 0.5) / 0.4) : 0;
    // However fast somebody gets to the end, they see it happen.
    kit.v = still
      ? want
      : kit.v + cl(want - kit.v, -dt / (on ? 0.9 : 0.25), dt / 0.9);
    sent.v = !on || !sent.on ? 0 : still ? 1 : cl(sent.v + dt / 0.55);
    // Work is over then: everybody lines up in front of the table and looks at the visitor.
    const guest = on && kit.v > 0.25;
    if (guest !== !!crew.guest) {
      crew.guest = guest ? {} : null;
      crew.hands = guest || loose(s);
      if (guest) crew.clear();
    }
  }
  leafing(s, rest && rows.v === 1, dt);
  // In the toolkit it is the groups the words are about.
  const lit = JOB.get(s) ?? floorOf(s, at) ?? s.lit[k],
    // One group of the finished toolkit is open at a time.
    racks =
      s.el.id === "toolkit" && shelf >= 0 && S.T === goal.T
        ? { has: RACKS[shelf] }
        : null;
  ajar +=
    (+!!(racks && !l && !s.rows) - ajar) * (still ? 1 : 1 - Math.exp(-dt * 8));
  // To tell what is given from what is only assumed, the blocks move apart.
  // As long as the blocks are a cube they show which tools they are.
  const cube_ = (t) => t <= 6,
    tools_ = +(!l && cube_(S.T) && cube_(goal.T));
  plates.v = still
    ? tools_
    : cl(plates.v + (tools_ > plates.v ? dt / 0.9 : -dt / 0.3));
  // Where the floors of the cube stand for something else, the logos fade.
  plates.ink +=
    (+(goal.s.see !== "floors") - plates.ink) *
    (still ? 1 : 1 - Math.exp(-dt * 7));
  const dip =
    l && l.inv ? Math.min(1, 0.8 + 0.2 * (Math.abs(f - SW) / 0.05) ** 2) : 1;
  let alarm = 0;
  // The gate checks one thing after the other, from the bottom up: which row is at work, and does it find something?
  let row = 0,
    found = false;
  if (S.T === 10 && !l)
    for (const wk of M.work.gate) {
      const u = wk ? working("gate", wk, mv.phase + mv.crank).u : 0;
      if (u <= GATE.from || u >= GATE.to) continue;
      row = 1 + Math.floor((3 * (u - GATE.from)) / (GATE.to - GATE.from));
      found = row === 3 && fails(wk);
    }
  // Stories go on until their build really falls.
  const tale_ = PAUSES[stood] && taleAt(stood, tale.w),
    bob = 0.07 * (1 + Math.sin(time * 1.7));
  const falling = flying && f < FALL && f > was,
    again_ = !!l?.kick && f < was;
  // The build comes in a little high and sets down with the last of its speed, so that dust and shake come when it touches the ground.
  if (l && !l.kick && f > 0.62 && l.B > 6)
    l.high ??= crew.loads.size ? 0 : 0.22 * (0.4 + 0.6 * weight(l.B));
  const hang =
    l && l.high
      ? l.high * sm((f - 0.62) / 0.24) * (1 - cl((f - 0.9) / 0.1) ** 2)
      : 0;
  if (crew.loads.size) crew.trips(dt);
  was = f;
  // Under the pieces of the car no blocks are left.
  const naked = garage.car.on ? garage.bare() : 1,
    skin = FIGS[(l ? l.A : S.T) - 7];
  dress(S.leg ? null : fig, tale_, {
    dt,
    time,
    still,
    bob,
    high: l ? 0 : drop.v,
  });
  for (let i = 0; i < 64; i++) {
    const tr = l && l.inv && f >= SW ? l.inv[i] : i;
    let [p0, q] = l ? legAt(l.L, tr, f) : poseAt(M, S.T, i);
    const o = i * 4,
      x = fx[i];
    let held = false;
    if (crew.loads.size)
      for (const c of crew.loads.values())
        if (l && f >= FALL ? c.traj === tr : c.id === i) {
          p0 = c.p;
          q = c.q;
          c.at = i;
          held = true;
        }
    const pp =
      pop.v && grid[i] === LK && S.T < 0.01
        ? p0.map((v, a) => v + M.key[a] * pop.v)
        : p0.slice();
    if (apart.v && S.T < 0.01) {
      spread(pp, apart);
    }
    const way = ledge.v && !(l && S.f) && !held && ledge.row.out.get(i);
    if (way) {
      const far =
        LEDGE *
        sm(
          (ledge.v * (STRIDE + LATER) - ledge.row.turn.get(i) * LATER) / STRIDE,
        );
      for (const a of [0, 1, 2]) pp[a] += way[a] * far;
    }
    let big = 1;
    if (rows.v && S.T < 0.01 && !(l && S.f)) {
      [pp[0], pp[1], pp[2], big] = rowAt(i, rows.v, seat()[i]);
      pp[0] += aside(i, rows.v);
    }
    {
      const part =
        fig && !still && (lit?.has.has(i) || PLAYS[fig]?.has(M.tags[fig]?.[i]))
          ? 1
          : 0;
      if (fig) twist[i] = 0;
      acts[i] += (part - acts[i]) * (1 - Math.exp(-dt * 3));
      if ((acts[i] > 0.002 || fig === "laptop") && fig)
        act(fig, i, pp, q, acts[i]);
      if (fig === "cloud") {
        const own = docked(M.tags.cloud[i]);
        if (own)
          for (const a of [0, 1, 2])
            pp[a] += DOCK[M.tags.cloud[i]][a] * sm(dock[own]);
      } else if (
        fig === "laptop" &&
        glass &&
        /ring|handle/.test(M.tags.laptop[i])
      )
        climb(p0, glass).forEach((v, a) => (pp[a] += v));
      else if (fig === "car") {
        const { a } = garage.car.at;
        pp.splice(0, 3, ...garage.place(pp));
        twist[i] = Math.atan2(Math.sin(a), Math.cos(a));
      } else if (fig === "table" && i === LETTER && sent.v)
        slip(p0, q, sent.v).forEach((v, n) =>
          n ? (q = v) : pp.splice(0, 3, ...v),
        );
      const now = tale.w && tale_ && told(stood, i, tale_, bob);
      if (now) {
        pp.splice(0, 3, ...now[0]);
        q = now[1];
      }
      for (let a = 0; a < 3; a++)
        if (PAUSES[stood]) off[i * 3 + a] = 0;
        else if (fig) off[i * 3 + a] = pp[a] - p0[a];
        else {
          off[i * 3 + a] *= still ? 0 : Math.exp(-dt * 11);
          pp[a] += off[i * 3 + a];
        }
      if (!fig) twist[i] *= still ? 0 : Math.exp(-dt * 11);
      if (Math.abs(twist[i]) > 1e-4) q = qm(aa(0, 1, 0, twist[i]), q);
    }
    data.set(q, 256 + o);
    const wk =
      (works || mv.phase > 0) &&
      (M.work[FIGS[Math.floor(S.T + 1e-6) - 7]] || 0)[i];
    let wu = -1;
    if (wk) {
      const w = working(
        FIGS[Math.floor(S.T + 1e-6) - 7],
        wk,
        mv.phase + mv.crank,
      );
      pp[0] = w.p[0];
      pp[1] = w.p[1];
      pp[2] = w.p[2];
      data[o + 3] = w.s * mv.amt * x.sq;
      wu = w.u;
      // The change that fails the check does not ship: it turns red inside the gate, and is gone right behind it.
      if (fails(wk)) data[o + 3] *= 1 - sm(cl((wu - GATE.to) / 0.05));
    } else {
      // In the toolkit a piece is only there from the step on that needs it.
      const none = +(goal.s.groups.length > 0 && waits(i, goal.T));
      gone[i] += (none - gone[i]) * (still ? 1 : 1 - Math.exp(-dt * 5));
      // With a group open the others shrink, so that all of its blocks can be seen, also those in the middle.
      shrunk[i] +=
        (+!!(racks && !l && !s.rows && !racks.has.has(i)) - shrunk[i]) *
        (still ? 1 : 1 - Math.exp(-dt * 9));
      data[o + 3] =
        x.sq *
        dip *
        (gone[i] > 0.98 ? 0 : 1 - gone[i]) *
        big *
        (1 - 0.68 * shrunk[i]) *
        naked *
        bare(skin, M.tags[skin]?.[i]);
    }
    if (ajar > 0.001) {
      // All move apart alike, so nothing can touch, and there is something to see behind the ones in front.
      const far = 1 + 0.11 * ajar;
      pp[0] *= far;
      pp[1] = 0.5 - 0.17 * ajar + (pp[1] - 0.5) * far;
      pp[2] *= far;
      data[o + 3] *= 1 - 0.34 * ajar;
    }
    if ((l || shelving) && !still) {
      // On its way past the words a block gets small, so nothing flies behind them.
      const [x_, y_] = toPx(v3.set(pp[0], pp[1], pp[2])),
        e_ = (0.62 * H) / (FOV * V.d);
      for (const [a, b, c, d] of mist) {
        const gap = Math.hypot(
          Math.max(0, a - x_, x_ - c),
          Math.max(0, b - y_, y_ - d),
        );
        // Only as far as the words are there already: until then the old build stands or falls as a whole.
        data[o + 3] *= 1 - sign.show * (1 - cl((gap - e_ * 0.35) / (e_ * 1.5)));
      }
    }
    if (l) pp[1] += hang;
    else if (stood && !M.work[stood]) pp[1] += drop.v;
    if (stood === "lock" && M.tags.lock[i] === "shackle")
      pp[1] += 1.05 * open_(LOCK[i]);
    data[o] = pp[0];
    data[o + 1] = pp[1];
    data[o + 2] = pp[2];
    if (falling && pp[1] < 1.25) {
      const vy = (pp[1] - py_[i]) / Math.max(dt, 0.004);
      if (vel[i] < -4.5 && vy > -1.5) hits.push([pp[0], pp[2], -vel[i]]);
      vel[i] = vy;
    } else vel[i] = (pp[1] - py_[i]) / Math.max(dt, 0.004);
    py_[i] = pp[1];
    const k = l
      ? l.inv
        ? f >= SW
          ? 1
          : cl((f - 0.45) / (SW - 0.47))
        : cl((f - FALL - 0.06) / 0.32)
      : cl((f - 0.3) / 0.4);
    // Just before two blocks trade places, each has already taken on the colour of the other.
    const to = l?.perm && f < SW ? Bc[l.perm[i]] : Bc[i];
    let g = x.gl + A[i][3] + (to[3] - A[i][3]) * k,
      hue = null;
    const own_ = kit.v > 0 ? out(cl(kit.v * 1.6 - 0.6 * kit.at[i])) : 0;
    // Small payoffs once a build has settled.
    if (fig) {
      const tg = M.tags[fig][i];
      if (!still) {
        if (tg === "lens") g = 0.6;
        if (tg === "button")
          g = Math.sin(time * 6 + pp[0] * 2) > 0.4 ? 0.8 : 0.1;
        if (tg === "lamp")
          g =
            since % 5 < 0.12 || (since % 5 > 0.24 && since % 5 < 0.36)
              ? 0.2
              : 1;
      }
      // The chart on the laptop is alive: each column has as many lit blocks as it needs.
      if (tg.startsWith("bar") && !still && lit?.has.has(i)) {
        const n = +tg[3],
          top =
            1.1 +
            (n === 2 ? 3 : n === 3 ? 2 : 1) *
              (0.5 + 0.5 * Math.sin(time * 0.9 + n * 1.9));
        if ((pp[1] - 1.63) / 0.978 > top - 0.5) hue = SCREEN;
      }
      // Notes fall down the screen of the machine, a lane for each button.
      if (fig === "arcade" && tg === "screen") {
        const lane = Math.round(pp[0]) + 1,
          row = Math.round(pp[1] - 4.5),
          note =
            2 - (Math.floor((still ? 1 : time * 3.2) + lane * 2.3) % 4) === row;
        hue = note ? LANE[lane] : NIGHT;
        g = note ? 0.9 : 0.12;
      }
      // Behind the screen the glass is as dark as the screen, so that it does not show through the joints.
      if (fig === "laptop" && glass < 0.12 && /ring|handle/.test(tg))
        hue = SCREEN;
      if (tg === "key") {
        // Red as long as its padlock is still open.
        const warn = shut.on ? 0 : cl(open_(LOCK[i]) * 6),
          safe_ = 1 - warn;
        hue = KEY.map(
          (v, a) =>
            v +
            (MINT[a] + (RED[a] - MINT[a]) * warn - v) * Math.max(warn, safe_),
        );
        g = 0.25 * Math.max(warn, safe_);
      }
      if (wu >= 0 && fig === "gate") {
        const bad = fails(wk) && wu > GATE.last,
          inn = wu > GATE.from && wu < GATE.to;
        if (inn && bad) alarm = 1;
        if (inn || bad) [hue, g] = [bad ? RED : MINT, 0.8];
        else if (wu >= GATE.to) [hue, g] = [MINT, 0.12];
      }
      if (row && ROWS[row - 1].has(i)) [hue, g] = [found ? RED : MINT, 0.8];
      // The monitor answers with light, and keeps the colour of its entry.
      if (tg === "monitor" && alarmed) g = 1.1;
    }
    // The part the words are about has the colour of their board. The others step back a little and keep their colour.
    {
      const now =
          fig || ((s.groups.length || (s.see && S.T < 0.01)) && !l)
            ? lit
            : racks && !l
              ? racks
              : null,
        mine = now?.has.has(i),
        busy_ = wu >= 0 && fig === "gate" && goal.b.k === 0,
        off = !now || mine || busy_ ? 0 : racks ? 0.36 : 0.26,
        soon = still ? 1 : 1 - Math.exp(-dt * 7);
      dim[i] += (off - dim[i]) * soon;
      tone[i] += (+!!((mine || now?.tiers) && now.hue) - tone[i]) * soon;
      if (tone[i] > 0.004 || dim[i] > 0.004)
        hue ??= [0, 1, 2].map((a) => A[i][a] + (to[a] - A[i][a]) * k);
      if (tone[i] > 0.004 && now?.hue) {
        hue = (now.each?.get(i) ?? now.hue).map(
          (v, a) => hue[a] * (1 - tone[i]) + v * tone[i],
        );
        g = Math.max(g * (1 - tone[i]), 0.16 * tone[i]);
        if (fig && !still) {
          // Under a sign it stays calm.
          const lift_ =
            signal(M.tags[fig][i], now, i) * tone[i] * (1 - drawn[i]);
          hue = hue.map((v) =>
            lift_ > 0 ? v + (1 - v) * lift_ : v * (1 + lift_),
          );
          g = Math.max(0, g + lift_ * 0.5);
        }
      }
      if (dim[i] > 0.004) {
        const h = U.uFl.value,
          to_ =
            fig === "stairs"
              ? [h.x, h.y, h.z]
              : // A little of the ground in it, so that they step back into the picture and do not look like stone.
                fig && s.lay.ink === INK
                ? CHALK.map((v, a) => v * 0.55 + [h.x, h.y, h.z][a] * 0.45)
                : CHALK;
        // Mixed as the eye sees it, so that dark blocks do not turn grey at once.
        hue = to_.map(
          (v, a) =>
            (Math.sqrt(Math.max(0, hue[a])) * (1 - dim[i]) +
              Math.sqrt(v) * dim[i]) **
            2,
        );
        g *= 1 - dim[i];
      }
    }
    // Refused is red. In the cloud, where services are red themselves, accepted is green.
    const said =
      token[i] === CROSS
        ? RED
        : token[i] === PASS && fig === "cloud"
          ? MINT
          : null;
    if (said && drawn[i] > 0.004)
      hue = said.map((v, a) => (hue?.[a] ?? v) * (1 - drawn[i]) + v * drawn[i]);
    // Light would wash the sign out.
    if (fig && token[i] >= 0) g *= 1 - 0.8 * drawn[i];
    // A tool stands there in the colour it has in the toolkit.
    if (tagged[i] > 0.004 && badge[i] >= 0) {
      const c = lin(GROUPS[grid[badge[i]]]);
      hue = c.map((v, a) => (hue?.[a] ?? v) * (1 - tagged[i]) + v * tagged[i]);
      g *= 1 - tagged[i];
    }
    lit_[i] +=
      (+(i === hot || i === fromList) - lit_[i]) *
      (still ? 1 : 1 - Math.exp(-dt * 16));
    if (lit_[i] > 0.004) g += 0.55 * lit_[i];
    // A tool of this row that has no room to step out.
    else if (ledge.v && ledge.row.out.get(i) === null) g += 0.3 * ledge.v;
    for (let a = 0; a < 3; a++)
      data[512 + o + a] = hue ? hue[a] : A[i][a] + (to[a] - A[i][a]) * k;
    data[512 + o + 3] = g;
    // On the belt a change goes into the gate, and an application comes out of it.
    if (fig === "gate" && wu >= 0)
      wish[i] =
        wu < GATE.last ? CHANGE : fails(wk) ? CROSS : wu > GATE.to ? APP : PASS;
    // The two lights on top say what the gate has found.
    if (fig === "gate" && M.tags.gate[i] === "light")
      wish[i] = alarmed ? CROSS : PASS;
    if (fig === "table" && i === LETTER && sent.on) wish[i] = PASS;
    // A sign goes before the next one comes to the same block. Without movement nothing goes: they change at once.
    if (token[i] !== wish[i] && (still || drawn[i] < 0.02)) token[i] = wish[i];
    drawn[i] = still
      ? +(wish[i] >= 0)
      : cl(
          drawn[i] +
            (token[i] === wish[i] && token[i] >= 0 ? dt / 0.25 : -dt / 0.12),
          0,
          1,
        );
    // The logos of the tools, one block after the other.
    const logo = out(cl(plates.v * 1.6 - (i % 9) * 0.075)),
      // The covers close on the last bit of the way, so that a build is finished when it stands.
      last_ = !l
        ? fig
        : !S.f || again_
          ? (!S.f || f < 0.16) && FIGS[l.A - 7]
          : f > 0.74 && FIGS[l.B - 7],
      cover = +!!(last_ && !BARE.has(M.tags[last_][i]));
    const signed = +(wish[i] >= 0 && !l),
      pinned = +(badges.s === s && badge[i] >= 0 && !!fig && !l && !signed);
    tagged[i] = still
      ? pinned
      : cl(tagged[i] + (pinned ? dt / 0.3 : -dt / 0.12), 0, 1);
    covers[i] +=
      (Math.max(cover, pinned, signed) - covers[i]) *
      (still ? 1 : 1 - Math.exp(-dt * (l ? 18 : 9)));
    // The whole number says which logo, the rest how strong it is.
    data[769 + o] =
      own_ > 0.01 && wish[i] < 0
        ? i + 0.05 + 0.65 * own_
        : logo > 0.01 && !(goal.s.see && drawn[i] > 0.004)
          ? i +
            0.05 +
            // With one group open, only its logos stay strong. White blocks would not stand out otherwise.
            0.9 * plates.ink * (s.el.id === "toolkit" ? 1 - 1.15 * dim[i] : 1)
          : (fig || goal.s.see) && drawn[i] > 0.004 && token[i] >= 0
            ? token[i] + 0.05 + 0.9 * drawn[i]
            : fig && badge[i] >= 0
              ? badge[i] + 0.05 + 0.9 * tagged[i]
              : -1;
    data[768 + o] = Math.max(logo, covers[i] < 0.02 ? 0 : covers[i]);
  }
  if (crew.loads.size) keepClear(dt);
  tex.needsUpdate = true;
  if (hits.length) {
    hits.sort((a, b) => b[2] - a[2]);
    if (time - lastHit > 0.07) {
      lastHit = time;
      const h = hits[0],
        w = l ? force(l) : 1,
        e_ = cl(h[2] / 14, 0.3, 1) * w,
        first = l && !l.kick && breaks(l.A, l.B) && !loud.hit;
      if (first) loud.hit = loud.on = true;
      ring(h[0], h[1], Math.min(1.2, e_), first ? s.c.R + 2 : 5 + 7 * e_);
      puff(h[0], h[1], 4, Math.min(1.6, e_));
      jolt(Math.min(0.2, 0.1 * e_));
      knock(e_, 0.7 + Math.random() * 0.5);
      spill(h[0], h[1]);
    }
    hits.length = 0;
  }
  if (!l) loud.hit = false;
  if (burst.on && clock > burst.by) spill(0, 0);
  alarmed = alarm;
  if (fig === "gate") {
    alarmed_.v = still ? alarm : cl(alarmed_.v + (alarm ? dt : -dt) / 0.15);
    lamp.color.set(s.c.k[0]).lerp(alarmed_.red, alarmed_.v);
  }
  // Whoever scrolls takes the picture: the flash goes off when the button is down.
  if (fig === "camera") {
    const down = pull() > 0.5 + PRESS;
    if (down !== pressed && down && !still) {
      show?.seek(890);
      const i = M.tags.camera.indexOf("shutter");
      animate(fx[i], { ...tapped_(0.86), ease: "outQuad" });
    }
    pressed = down;
  }
  // Somebody has looked at the result long enough: it gets its tick, and loses it on the way back.
  if (fig === "laptop" && k === 1) {
    if (prog.v > 0.62 && glass > 0.95 && wish[RESULT] !== PASS) {
      wish[RESULT] = PASS;
      if (!still) {
        flash(RESULT);
        const glass = ids.filter((i) => M.tags.laptop[i] === "ring");
        animate(
          glass.map((i) => fx[i]),
          {
            gl: [
              { to: 0.45, duration: 110 },
              { to: 0, duration: 480 },
            ],
            delay: stagger(22),
          },
        );
        knock(0.9, 1.2);
      }
    } else if (prog.v < 0.5 && wish[RESULT] === PASS) wish[RESULT] = SPARK;
  }
  // A repository whose padlock is shut has nothing open any more: its warning becomes a tick.
  if (fig === "lock" && k === 0)
    for (const i of KEYS) {
      const o = open_(LOCK[i]);
      if (still || o > 0.12) wish[i] = WARN;
      else if (o < 0.04 && wish[i] !== PASS) {
        wish[i] = PASS;
        flash(i);
        knock(0.7, 1.1);
      }
    }
  // The camera glides to its place and then holds still, so the words can be read.
  for (const k in goalV) {
    const want = k === "d" ? goalV.d * (l ? back(f, l) : 1) : goalV[k],
      least = k === "d" ? 0.01 : 0.0004,
      [gap, pace_] =
        still || !V.on ? [0, 0] : glide(V[k] - want, speed[k] ?? 0, dt),
      there = Math.abs(gap) < least && Math.abs(pace_) < least * 5;
    V[k] = there ? want : want + gap;
    speed[k] = there ? 0 : pace_;
  }
  V.on = true;
  if (down) {
    // Whoever holds it still for a moment before letting go does not throw it.
    const e = 1 - Math.exp(-dt * 30);
    if (dt) {
      spin.y += (cl((dy - spin.at[0]) / dt, -5, 5) - spin.y) * e;
      spin.p += (cl((dp - spin.at[1]) / dt, -2, 2) - spin.p) * e;
    }
  } else if (still) dy = dp = spin.y = spin.p = 0;
  else {
    // It goes on the way the hand has sent it, slows down and comes back.
    [dy, spin.y] = glide(dy, spin.y, dt, BACK);
    [dp, spin.p] = glide(dp, spin.p, dt, BACK);
    if (Math.abs(dy) < 0.0006 && Math.abs(spin.y) < 0.004) dy = spin.y = 0;
    if (Math.abs(dp) < 0.0006 && Math.abs(spin.p) < 0.004) dp = spin.p = 0;
  }
  spin.at = [dy, dp];
  const other = signs[signs.indexOf(sign) ^ 1],
    turn = (V.turn = intro.y - dy + hand.y);
  // Along with the car. On a narrow screen it needs more room to turn.
  const eye = { ...V, tx: V.tx + chase.x, tz: V.tz + chase.z };
  pose(
    eye,
    turn,
    dp,
    intro.d * (1 + (small ? 0.5 : 0.22) * chase.far),
    Math.sin(time * 71) * shake.v * 20,
    Math.cos(time * 83) * shake.v * 26,
  );
  // Everything on the stage turns and shakes; the words stand still.
  for (const q of signs) if (q.lay) placeSign(q, eye, turn, dp);
  signs.forEach((q) => q.update(dt));
  let see = null;
  if (px && time - aimAt < 2.5) {
    ndc.set((px / W) * 2 - 1, 1 - (py / H) * 2);
    ray.setFromCamera(ndc, cam);
    if (ray.ray.intersectPlane(gp, aim) && aim.length() < 40) see = aim;
  }
  perform(rest && !kicked ? fig : null);
  crew.update(dt, crew.track ? crew.track() : 0, V.y + turn, see);
  // In the middle of the words there is no hole, wherever the camera is on its way: whoever stands there just sinks into the floor.
  for (const { hatch } of crew.all)
    if (hatch.visible) {
      const [x, y] = toPx(v3.set(hatch.position.x, 0, hatch.position.z)),
        e = (hatch.scale.x * H) / (FOV * V.d);
      hatch.visible = !sign
        .print()
        .some(
          (w) =>
            x > w[0] - e &&
            x < w[2] + e &&
            y > w[1] - e / 2 &&
            y < w[3] + e / 2,
        );
    }
  other.print();
  mask(sign.print());
  ground();
  sun.position.set(
    V.tx + Math.sin(V.y + turn - 0.8) * 21,
    V.ty + 26,
    V.tz + Math.cos(V.y + turn - 0.8) * 21,
  );
  sun.target.position.set(V.tx, 2, V.tz);
  // Labels only exist in the toolkit, where a block means a tool. Elsewhere hovering changes nothing but the cursor.
  const pal = mx >= 0 && !down && crewAt(mx, my),
    over = mx >= 0 && !down ? pick(mx, my) : -1,
    tools = s.look === "tools";
  // A tap shows the name for a moment, because fingers cannot hover.
  hot = tools && rest ? (clock < tapped.until ? tapped.i : over) : -1;
  const shown = guide(s, rest, dt);
  if (hot < 0 && shown >= 0) {
    hot = shown;
    [mx_, my_] = toPx(v3.set(...data.slice(shown * 4, shown * 4 + 3)));
  } else if (tapped.until > clock) [mx_, my_] = tapped.at;
  else [mx_, my_] = [mx, my];
  $("c").style.cursor =
    pal ||
    (over >= 0 && !tools) ||
    (mx >= 0 && (letterAt(mx, my) || entryAt(mx, my)))
      ? "pointer"
      : "";
  $("tag").style.opacity = hot < 0 ? 0 : 1;
  $("tag").classList.toggle("tied", hot >= 0 && hot === shown);
  if (rest && crates.has(s)) pin(s);
  else if (badges.s && badges.s !== s && tagged.every((v) => !v)) {
    badge.fill(-1);
    badges.s = null;
  }
  mean(rest ? goal.b : null);
  if (PAUSES[fig]) mark_(fig, k, taleAt(fig, tale.w).u[k]);
  else if (rest && MARKS[fig]?.[k]) mark_(fig, k, swing());
  signpost(
    !rest || stunt
      ? []
      : (notes.get(s) ?? []).filter(
          (n) =>
            n.when.includes(k) &&
            (!n.open || kit.v > 0.5) &&
            (s.lay.slots ? !n.list : !line(n)),
        ),
  );
  if (hot >= 0) {
    // On a phone the group is in the heading right above.
    const h = `<b>${name[hot]}</b>${small && hot === shown ? "" : M.names[grid[hot]].name}`;
    if ($("tag").dataset.h !== h) {
      $("tag").dataset.h = h;
      $("tag").innerHTML = h;
      const c = GROUPS[grid[hot]];
      $("tag").style.background = c;
      $("tag").style.color = reads(c);
      $("tag").tall = $("tag").offsetHeight;
      $("tag").wide = $("tag").offsetWidth;
    }
    const { tall, wide } = $("tag");
    if (hot === shown) {
      // Right above its block, with a short line to a side that can be seen. Which one, is looked up now and then.
      if (tour.on !== shown || clock > (tour.look ?? 0)) {
        tour.on = shown;
        tour.look = clock + 0.4;
        tour.side = [0, 1, 3, 4, 5]
          .filter((n) => seen(shown, n))
          .sort((a, b) => sideAt(shown, b)[1] - sideAt(shown, a)[1])[0];
      }
      if (tour.side !== undefined) [mx_, my_] = sideAt(shown, tour.side);
      const y = Math.max(
          small ? sign.lay.foot + 6 : 106,
          my_ - tall - (0.95 * H) / (FOV * V.d),
        ),
        x = cl(mx_ - wide / 2, 8, W - wide - 8);
      // A block that is hidden altogether gets no line: it would end on another one.
      $("tag").style.setProperty(
        "--line",
        `${tour.side === undefined ? 0 : Math.max(0, my_ - y - tall)}px`,
      );
      $("tag").style.setProperty("--at", `${mx_ - x}px`);
      $("tag").style.transform = `translate(${x}px,${y}px)`;
    } else
      $("tag").style.transform =
        `translate(${Math.min(mx_ + 18, W - wide - 8)}px,${Math.max(8, my_ - 70)}px)`;
  }
  if (s.rows && sign.lay === s.lay) {
    caps(s);
    stick(s);
  }
  // The floor is drawn as far as the stage reaches, and a little further for its soft edge.
  pegs.scale.setScalar(U.uS.value + 1);
  if (!prepared) {
    prepared = true;
    if ($("first")) {
      waiting = true;
      prepare()
        .catch((e) => {
          console.error(e);
          trouble.then();
        })
        .then(() => (waiting = false));
      return;
    }
    // Without the opening in front, waiting would show an empty floor. So it all happens at once, and Three.js looks for errors itself.
    r.debug.checkShaderErrors = true;
  }
  r.render(scene, cam);
  if (snap && clock > snap) develop();
  if (!print.hidden && goal.s.look !== "camera") print.hidden = true;
  crew.warm = false;
  if (!window.ready) {
    window.ready = true;
    wake();
    open();
    warm(secs.flatMap((s) => s.parts).join(""));
  }
}
// What was there while the page was loading turns into the scene: it slides to where the scene has the same things, and then lets it through.
let opened = false;
function open() {
  if (opened) return;
  opened = true;
  const box = $("first"),
    begin = () => {
      if (still) return;
      // Off gently, for the picture has just stood still. The blocks close while the camera comes near, and both come to rest together.
      const way = { duration: 1500, ease: cubicBezier(0.36, 0, 0.12, 1) };
      animate(intro, { d: 1, y: 0, ...way });
      // Whoever is on the way to another build already closes them as part of that.
      if (apart.all && !S.leg && !sliding)
        animate(apart, { all: openAs(live ? goal.s : null).all, ...way });
    },
    leave = (ms) =>
      box
        .animate({ opacity: [1, 0] }, { duration: ms, fill: "forwards" })
        .finished.finally(() => {
          box.remove();
          begin();
        });
  if (!box) return begin();
  const top = live && !goal.b.s.i && !goal.b.k && !still;
  if (!top) {
    leave(still ? 1 : 220);
    return;
  }
  const l = goal.s.lay,
    name_ = box.querySelector("b"),
    lead = box.querySelector("p"),
    who = box.querySelector("em"),
    tag = goal.s.el.querySelector(".name"),
    cube = box.querySelector("svg"),
    own = goal.s.el.querySelector(".lead"),
    all = [];
  for (let i = 0; i < 64; i++)
    for (let n = 0; n < 8; n++)
      all.push(
        toPx(
          v3.set(
            ...[0, 1, 2].map(
              (a) =>
                data[i * 4 + a] +
                (n & (1 << a) ? 1 : -1) * 0.485 * data[i * 4 + 3],
            ),
          ),
        ),
      );
  const [xs, ys] = [0, 1].map((k) => all.map((v) => v[k])),
    from = [name_, lead, cube, who].map((e) => e.getBoundingClientRect());
  // The scene decides where the lines break.
  const rows_ = name_.querySelectorAll("br").length + 1;
  name_.replaceChildren(
    ...l.fit.lines.flatMap((t, i) =>
      i ? [document.createElement("br"), t] : [t],
    ),
  );
  // The solid letters are seen a little from the side: the flat ones are laid exactly over them.
  const { size } = l.fit,
    [o_, r_, d_] = sign.corners().map((c) => [...toPx(sign.world(...c))]),
    pen = new OffscreenCanvas(1, 1).getContext("2d");
  pen.font = `850 ${size}px "Blocks Sans"`;
  const m = pen.measureText("J"),
    asc = m.fontBoundingBoxAscent,
    base = (size * LEAD - asc - m.fontBoundingBoxDescent) / 2 + asc,
    [a, b_, c, d] = [r_, d_].flatMap((q, n) =>
      [0, 1].map((k) => (q[k] - o_[k]) / (n ? size : l.fit.w[0])),
    ),
    lay_ = `matrix(${[a, b_, c, d, o_[0] - c * base, o_[1] - d * base]})`;
  Object.assign(name_.style, {
    left: 0,
    top: 0,
    fontSize: `${size}px`,
    transformOrigin: "0 0",
    transform: lay_,
  });
  const o = own.getBoundingClientRect();
  // The strip with the name lies exactly over the plank, and its words over the words.
  const words_ = document.createRange();
  words_.selectNodeContents(tag.lastChild);
  const t_ = words_.getBoundingClientRect(),
    x_ = l.x - l.w / 2 - l.out,
    y_ = l.foot - l.h - l.fit.rise;
  Object.assign(who.style, {
    left: `${x_}px`,
    top: `${y_}px`,
    width: `${l.w + 2 * l.out}px`,
    height: `${l.fit.rise}px`,
    boxSizing: "border-box",
    padding: `${t_.top - y_}px 0 0 ${t_.left - x_}px`,
    fontSize: getComputedStyle(tag).fontSize,
    lineHeight: `${t_.height}px`,
  });
  Object.assign(lead.style, {
    left: `${o.left}px`,
    top: `${o.top}px`,
    // Only as much more as rounding may take: a whole pixel can move a word to another line.
    width: `${o.width + 0.02}px`,
    fontSize: getComputedStyle(own).fontSize,
    lineHeight: getComputedStyle(own).lineHeight,
  });
  Object.assign(cube.style, {
    left: `${Math.min(...xs)}px`,
    top: `${Math.min(...ys)}px`,
    width: `${Math.max(...xs) - Math.min(...xs)}px`,
    height: `${Math.max(...ys) - Math.min(...ys)}px`,
    transform: "none",
    animation: "none",
  });
  box.classList.add("there");
  let gone = false;
  const go = () => {
    if (gone) return;
    gone = true;
    removeEventListener("scroll", go);
    leave(200);
  };
  // Whoever scrolls already does not wait for this.
  addEventListener("scroll", go, { passive: true, once: true });
  // With one more line the title pushes what stands below it down at once, as in any text. Otherwise it would lie over it for a moment.
  const grown =
    rows_ === l.fit.lines.length
      ? 0
      : name_.getBoundingClientRect().height - from[0].height;
  Promise.all(
    [name_, lead, cube, who].map((e, i) => {
      const to = e.getBoundingClientRect(),
        was = from[i],
        // With other line breaks it starts in the size it will have.
        // The title starts a hair smaller than it was. With the rounding it would be larger, and browsers would take it for new content that came late.
        k =
          i === 3 || (!i && rows_ !== l.fit.lines.length)
            ? 1
            : was.height / to.height;
      const own = i ? "" : lay_;
      return e.animate(
        {
          transformOrigin: ["0 0", "0 0"],
          transform: [
            i
              ? `translate(${was.left - to.left}px,${was.top - to.top + (i === 2 ? 0 : grown)}px) scale(${k})`
              : `translate(${was.left}px,${was.top}px) scale(${k * d * 0.995})`,
            own || "none",
          ],
        },
        { duration: 180, easing: "ease-in-out" },
      ).finished;
    }),
  ).then(go, go);
}

// Once the pieces of a topic have arrived, the scroll goes through its rows: the present one is marked in the list, its blocks step out of the cube, and a flag goes from tool to tool. Nothing moves by itself.
const tour = { s: null, t: 0, li: null };
function guide(s, on, dt) {
  const rows = kits.get(s);
  if (!on || still || !rows) {
    if (tour.s) {
      tour.li?.classList.remove("hot");
      tour.row?.p.classList.remove("hot");
      Object.assign(tour, { s: null, li: null, row: null });
    }
    if (on) ledge.v = cl(ledge.v - dt / (STRIDE + LATER));
    return -1;
  }
  const { from, to } = goal.b,
    u = cl((scrollY - from) / (to - from));
  if (tour.s !== s)
    Object.assign(tour, {
      s,
      t: clock + 0.5,
      own: false,
      // An address leads a little way into its section: that is still the first tool.
      first: u < 1 / 3 ? 0 : u,
    });
  if (clock < tour.t) tour.y = scrollY;
  else if (Math.abs(scrollY - tour.y) > 24) tour.own = true;
  const at = tour.own ? u : tour.first,
    // At the very end all blocks are back in.
    far = rows.length * cl(at / 0.97),
    n = Math.min(rows.length - 1, Math.floor(far)),
    row = rows[n],
    own = row.tools,
    li =
      (clock >= tour.t &&
        fromList < 0 &&
        own[Math.min(own.length - 1, Math.floor((far - n) * own.length))]) ||
      null;
  if (li !== tour.li) {
    tour.li?.classList.remove("hot");
    li?.classList.add("hot");
    tour.li = li;
  }
  if (clock >= tour.t && row !== tour.row) {
    tour.row?.p.classList.remove("hot");
    row.p.classList.add("hot");
    tour.row = row;
  }
  // One row goes in before the next one comes out, and none is left out, however fast it goes. Blocks that are still on their way to the cube come first.
  const out =
    tour.row &&
    at < 0.97 &&
    pop.v < 0.001 &&
    ![...crew.loads.values()].some((o) => !o.crew);
  if (out && !ledge.v && ledge.row !== row) {
    const was = rows.indexOf(ledge.row);
    ledge.row = rows[was < 0 ? n : was + Math.sign(n - was)];
    ledge.full = false;
  }
  if (ledge.v === 1) ledge.full = true;
  const way = out && (ledge.row === row || !ledge.full) ? dt : -dt;
  ledge.v = cl(ledge.v + way / (STRIDE + LATER));
  return li ? name.indexOf(li.dataset.t) : -1;
}
// Some builds have their parts named on them: "0,1|rack|existing applications" says when, where and what.
const notes = new Map(
  secs
    .filter((s) => s.el.dataset.notes)
    .map((s) => [
      s,
      s.el.dataset.notes.split(";").map((n) => {
        const [when, parts, text, how] = n.split("|"),
          a = document.createElement("span"),
          has = partsOf(s.el.dataset.b, parts.split(" ")),
          height = (i) => poseAt(M, s.T, i)[0][1];
        // "small line/large line": on phones there is only room for the small one.
        const [date, title, firm] = text.split("/");
        a.append(date);
        if (title) {
          const b = document.createElement("b");
          b.textContent = title;
          a.append(b);
        }
        if (firm) {
          const i = document.createElement("i");
          i.textContent = firm;
          a.append(i);
        }
        $("names").append(a);
        return {
          a,
          // A column of the chart is not always lit up to its top.
          own: parts.startsWith("bar")
            ? [...has].sort((a, b) => height(a) - height(b)).slice(0, 1)
            : [...has],
          when: when.split(",").map(Number),
          // Only once the tools can be seen.
          open: how === "open",
          // Only where the entries are a list. Where the card stands at its part, it says so itself.
          list: how === "list",
          w: 0,
          h: 0,
        };
      }),
    ]),
);
// The tools a topic names stand on blocks of its build, as in the toolkit. Which blocks, is decided when it stands: they have to be seen.
const crates = new Map(
  secs
    .filter((s) => s.el.dataset.tools)
    .map((s) => [
      s,
      s.el.dataset.tools.split(";").map((t) => {
        const [parts, list] = t.split(":");
        return {
          own: [...partsOf(s.el.dataset.b, parts.split(" "))],
          list: list.split(",").map((n) => name.indexOf(n)),
        };
      }),
    ]),
);
// The signs of a step: what its parts stand for, drawn on them. "all" puts one on every block, otherwise they go where they can be seen.
// The number of a sign. One that is missing would show the logo of some tool instead.
const signed_ = (n) => {
  const i = SIGNS.indexOf(n);
  if (i < 0) throw new Error(`no sign ${n}`);
  return 64 + i;
};
const tokens = new Map(
    secs
      .filter((s) => s.el.dataset.signs)
      .map((s) => [
        s,
        s.el.dataset.signs.split(";").map((t) => {
          const [when, parts, list, all] = t.split("|").map((v) => v.trim()),
            place = (i) => poseAt(M, s.T, i)[0];
          return {
            when: when.split(",").map(Number),
            all: all === "all" || all === "level",
            // One after the other, from the first block on.
            line: all === "line",
            // "level": only on blocks that stand upright, where a sign is not turned with its block.
            own: [...partsOf(s.el.dataset.b, parts.split(" "))]
              .filter(
                (i) =>
                  all !== "level" || Math.abs(poseAt(M, s.T, i)[1][3]) > 0.999,
              )
              .sort((a, b) => {
                const [p, q] = [place(a), place(b)];
                // Row by row from the top, each from left to right.
                return (
                  Math.round(q[1] * 2) - Math.round(p[1] * 2) || p[0] - q[0]
                );
              }),
            list: list
              .split(",")
              .map((n) => (n.trim() ? signed_(n.trim()) : -1)),
          };
        }),
      ]),
  ),
  CROSS = signed_("x"),
  CHANGE = signed_("git-commit"),
  WARN = signed_("warning"),
  EDIT = signed_("pencil-simple"),
  // The middle of the ground on which all applications in the cloud stand.
  SHARED = 20,
  APP = signed_("app-window"),
  PASS = signed_("check"),
  SPARK = signed_("sparkle"),
  // Which sign a block has, which it should have, and how far it is there.
  token = new Int16Array(64).fill(-1),
  wish = new Int16Array(64).fill(-1),
  drawn = new Float32Array(64);
let wished = null;
// Once the address is copied, or the mail is being written, the letter on the table says so.
const send = () => {
  if (sent.on) return;
  sent.on = true;
  if (goal.s?.look === "table") knock(0.8, 1.3);
};
document.addEventListener("copied", send);
document
  .querySelector("#contact .mail a")
  .addEventListener("click", () => send());
function mean(b) {
  if (wished === b) return;
  wished = b;
  wish.fill(-1);
  for (const { when, all, line, own, list } of (b && tokens.get(b.s)) || []) {
    if (!when.includes(b.k)) continue;
    if (all) own.forEach((i, n) => (wish[i] = list[n % list.length]));
    else if (line) list.forEach((t, n) => t >= 64 && (wish[own[n]] = t));
    else
      scatter(
        own.filter((i) => badge[i] < 0 && wish[i] < 0),
        list,
        (i, n) => {
          wish[i] = n;
        },
      );
  }
  // A block that gets a sign while somebody has it goes straight back.
  if (b && S.T === b.s.T && !S.leg)
    for (const l of crew.loads.values())
      if (l.crew && wish[l.id] >= 0) crew.toss(l);
}
// What the signs say while a story goes on, as [block, share of the entry, sign, sign before]. Without a sign before it is the one the page gives it.
const inRow = (fig, tag, a = 0) => {
    const at = (i) => poseAt(M, 7 + FIGS.indexOf(fig), i)[0][a];
    return ids
      .filter((i) => M.tags[fig][i] === tag)
      .sort((i, j) => at(i) - at(j));
  },
  MARKS = {
    cloud: [
      // One project changes and is checked, and the others do not notice. What they share has a review of its own.
      () => [
        ...inRow("cloud", "app1")
          .filter((i) => wish[i] >= 0)
          .flatMap((i) => [
            [i, 0.25, CHANGE],
            [i, 0.45, PASS],
          ]),
        [SHARED, 0.6, CHANGE, -1],
        [SHARED, 0.85, PASS, -1],
      ],
      () => [],
      // Two write at once, each on its own way, and the database refuses one of them.
      () => {
        const [one] = inRow("cloud", "tab"),
          [two] = inRow("cloud", "svc", 1),
          [data_] = inRow("cloud", "data");
        return [
          [one, 0.25, EDIT],
          [two, 0.25, EDIT],
          [one, 0.6, CROSS],
          [two, 0.6, PASS],
          [data_, 0.6, wish[data_]],
        ];
      },
    ],
    lock: [
      () => [],
      // Every pull request is scanned, and only the one with something new in it has to wait.
      () => {
        const [a, b, c] = inRow("lock", "key");
        return [
          [a, 0.25, PASS],
          [c, 0.35, PASS],
          // Its old issue below stays, and holds up nobody.
          [b, 0.45, CROSS],
          [b, 0.78, PASS],
        ];
      },
    ],
    gate: [
      () => [],
      // An alert, a load test, and then the cost.
      () =>
        ids
          .filter(
            (i) => ["desk", "monitor"].includes(M.tags.gate[i]) && wish[i] >= 0,
          )
          .map((i) => [
            i,
            { "bell-ringing": 0.08, gauge: 0.36, coins: 0.68 }[
              SIGNS[wish[i] - 64]
            ],
            wish[i],
            -1,
          ]),
    ],
    laptop: [
      // Data comes in every form: records, something live, something binary.
      () =>
        inRow("laptop", "file").flatMap((i) => [
          [i, 0.4, signed_("broadcast")],
          [i, 0.75, signed_("binary")],
        ]),
    ],
    lighthouse: [
      () => [],
      // The wheelhouse is all right. The crate is not, is put right, and passes then. The third point is the lamp of the ship.
      () => {
        const [crate] = inRow("lighthouse", "crate"),
          front = inRow("lighthouse", "house", 2).filter(
            (i) => poseAt(M, S.T, i)[0][1] < 2,
          );
        return [
          [front.at(-1), 0.22, PASS],
          [crate, 0.3, CROSS],
          [crate, 0.62, PASS],
        ];
      },
      () => [],
    ],
    bridge: [
      () => {
        const bank = inRow("bridge", "bank"),
          at = (i) => poseAt(M, S.T, i)[0][0];
        return [
          // The knock runs through the real constraints, and they stand.
          ...bank.map((i) => [i, at(i) < 0 ? 0.03 : 0.17, wish[i]]),
          // Nothing holds the middle from below any more.
          ...inRow("bridge", "span").map((i) => [i, 0.9, WARN, -1]),
        ];
      },
      () =>
        inRow("bridge", "span").flatMap((i) => [
          // It gives way under the load, and it holds.
          [i, MIDDLE, wish[i]],
          [i, ACROSS, PASS, wish[i]],
        ]),
      () => [],
    ],
  };
let marked_ = { of: null, all: [] };
function mark_(fig, k, u) {
  const fresh = marked_.of !== wished;
  if (fresh)
    marked_ = {
      of: wished,
      all: MARKS[fig][k]().map(([i, at, sign, was = wish[i]]) => ({
        i,
        at,
        sign,
        was,
        on: false,
      })),
    };
  const now = new Map();
  for (const m of marked_.all) {
    // On the way back it goes a little later, so that a resting hand does not flip it.
    const on = u >= m.at - (m.on ? 0.04 : 0);
    if (on && !m.on && !fresh && !still) {
      animate(fx[m.i], { ...tapped_(0.9), ease: "outQuad" });
      knock(0.8, m.sign === CROSS ? 0.6 : 1.2);
    }
    m.on = on;
    if (on || !now.has(m.i)) now.set(m.i, on ? m.sign : m.was);
  }
  for (const [i, sign] of now) wish[i] = sign;
}
const badge = new Int8Array(64).fill(-1),
  badges = { s: null };
function pin(s) {
  if (badges.s === s) return;
  badges.s = s;
  badge.fill(-1);
  for (const { own, list } of crates.get(s) ?? [])
    scatter(own, list, (i, tool) => (badge[i] = tool));
}
// Puts each of a list on a block of its own: as much of it as possible in sight, and as far from the others as possible.
function scatter(own, list, put) {
  const used = new Set(),
    open = own
      .map((i) => {
        let sides = 0;
        for (let n = 0; n < 6; n++) sides += n !== 3 && seen(i, n);
        return { i, sides, at: toPx(v3.set(...data.slice(i * 4, i * 4 + 3))) };
      })
      .filter((o) => o.sides);
  const taken = [];
  for (const tool of list) {
    let best = null,
      most = -1;
    for (const o of open) {
      if (used.has(o.i)) continue;
      const far = Math.min(
          260,
          ...taken.map((t) => Math.hypot(t.at[0] - o.at[0], t.at[1] - o.at[1])),
        ),
        v = far + o.sides * 60;
      if (v > most) {
        most = v;
        best = o;
      }
    }
    if (!best) break;
    used.add(best.i);
    put(best.i, tool);
    taken.push(best);
  }
}
// The group that is open in the list of all tools. The others step back in the cube.
let shelf = -1,
  // How far the cube has moved apart for it.
  ajar = 0;
// While the blocks stand apart nobody takes one of them.
// The first picture stays whole: there the scroll opens the cube.
const loose = (s) => !s.i || !!s.apart || (s.el.id === "toolkit" && shelf >= 0);
const RACKS = GROUPS.map((_, k) => new Set(ids.filter((i) => grid[i] === k)));
const shelves = [...document.querySelectorAll("[data-shelf]")];
// The names of the open group stand beside its blocks, on a wide screen. The stacks around it step aside for them.
const flank = new Flank({
    words: name,
    stacks: shelves.map((b) => [...RACKS[+b.dataset.shelf]]),
    seat: seat(),
  }),
  slot = ids.map((i) => shelves.findIndex((b) => +b.dataset.shelf === grid[i])),
  // How far each stack has stepped aside, in blocks.
  steps = new Float32Array(7),
  halfway = new Float32Array(7),
  // It is back in its place before the blocks start to slide into the cube.
  aside = (i, u) => steps[slot[i]] * sm((u - 0.65) / 0.35),
  spot = (x, y, z) => toPx(v3.set(x, y, z)),
  // The stack that is open, or -1.
  racked = () => shelves.findIndex((b) => +b.dataset.shelf === shelf),
  labels = name.map(() => document.createElement("span")),
  // The group on show: how much of its names is there, since when it is open, and where the visitor was then.
  leaf = { on: false, v: 0, since: 0, y: 0, boxes: [] },
  board = document.createElement("div");
board.id = "flank";
// The list below the buttons says the same.
board.ariaHidden = "true";
board.append(...labels);
shelves[0].parentElement.append(board);
// Lays the names out for this window. Where they need more room, the stacks get a little smaller, and only then the type does. In a window where even that does not help, the names of a group stay in one list above the stacks.
function label(s) {
  if (flank.fresh) return;
  flank.fresh = true;
  const pen = new OffscreenCanvas(1, 1).getContext("2d"),
    rem = parseFloat(getComputedStyle(root).fontSize),
    side = Math.min(Math.round(W * 0.045), 84),
    { from, to } = s.steps[0],
    // On a large screen a little larger, as the words above are.
    types = [cl(W / 1700, 1, 1.13), 0.875].map((k) => Math.round(k * rem)),
    rooms = [1, 0.97, 0.94, 0.91, 0.88, 0.85, 0.82, 0.79, 0.76];
  s.room = 1;
  types.some((type) =>
    rooms.some((room) => {
      s.room = room;
      pose(frameFor(s), still ? 0 : turnAt(s.chapter, (from + to) / 2));
      pen.font = `600 ${type}px "Blocks Sans"`;
      return flank.fit(spot, {
        type,
        from: side,
        to: W - side,
        caps: shelves,
        wide: (text) => pen.measureText(text).width,
      });
    }),
  );
  if (!flank.on) s.room = 1;
  root.classList.toggle("named", flank.on);
  board.style.fontSize = `${flank.type}px`;
  if (flank.on)
    flank.stacks.forEach((own, g) =>
      own.forEach((i, n) => {
        const e = labels[i],
          { text, w } = flank.lay[g][n];
        e.textContent = text;
        e.style.width = `${w}px`;
        e.classList.toggle("left", flank.left(i, g));
      }),
    );
}
// The scroll opens the groups one after the other, and none of them is skipped, however fast it goes. A click on a button holds its group until the visitor scrolls on.
function leafing(s, up, dt) {
  if (!s.rows || !flank.on || !up) {
    if (leaf.on) {
      Object.assign(leaf, { on: false, v: 0 });
      openShelf(-1, false);
    }
    if (!flank.on) steps.fill(0);
    return;
  }
  const { from, to } = goal.b,
    far = 7 * cl((scrollY - from) / (to - from), 0, 0.999),
    n = racked(),
    show_ = (k) => {
      openShelf(+shelves[k].dataset.shelf, false);
      leaf.since = clock;
    };
  if (!leaf.on)
    // The stacks are seen whole first. An address leads a little way into its section: that is still the first group.
    Object.assign(leaf, {
      on: true,
      since: clock + 0.6,
      own: false,
      held: false,
      want: null,
    });
  // Who scrolls on in the meantime gets the group of the place where he stops.
  if (clock < leaf.since)
    Object.assign(leaf, {
      y: scrollY,
      first: far < 7 / 3 ? 0 : Math.floor(far),
    });
  else if (Math.abs(scrollY - leaf.y) > 24) {
    leaf.own = true;
    leaf.held = false;
  }
  const near = n >= 0 && far > n - 0.15 && far < n + 1.15,
    // A resting hand on the border between two groups does not turn them to and fro.
    next_ =
      leaf.held || (leaf.own && near)
        ? n
        : leaf.own
          ? Math.floor(far)
          : leaf.first;
  if (next_ !== n && clock >= leaf.since) {
    if (n < 0 || still) show_(next_);
    // The names go before their stack does.
    else if (clock > leaf.since + 0.22 && !leaf.v)
      show_(n + Math.sign(next_ - n));
  }
  const g = racked(),
    // While the visitor turns the stage by hand, the stacks stay where they are and the names step back.
    calm_ = Math.abs(dy) + Math.abs(dp) < 0.12;
  if (calm_ || !leaf.want)
    leaf.want = g < 0 ? null : flank.steps(g, flank.look(g, spot)).by;
  let gap = 0;
  steps.forEach((v, j) => {
    const to = leaf.want?.[j] ?? 0;
    const k = still ? 1 : 1 - Math.exp(-dt / 0.055);
    halfway[j] += (to - halfway[j]) * k;
    steps[j] = v + (halfway[j] - v) * k;
    gap = Math.max(gap, Math.abs(to - steps[j]));
  });
  const there = g >= 0 && g === next_ && calm_ && gap < 0.1;
  leaf.v = still ? +there : cl(leaf.v + (there ? dt / 0.12 : -dt / 0.1));
}
// Puts the names of the open group at its blocks.
function stick({ lay }) {
  const g = racked(),
    [x0, y0] = corner(lay),
    v = leaf.v.toFixed(2);
  if (board.style.opacity !== v) board.style.opacity = v;
  leaf.boxes = [];
  if (g < 0 || !flank.on) return;
  flank.stacks[g].forEach((i, n) => {
    const { w, h } = flank.lay[g][n],
      [a, b] = flank.anchor(i, g, spot, steps[g]),
      x = Math.round(flank.left(i, g) ? a - w : a),
      y = Math.round(b - h / 2),
      e = labels[i],
      at = `translate(${x - x0}px,${y - y0}px)`;
    leaf.boxes.push([x, y, x + w, y + h]);
    if (at !== e.at) e.style.transform = e.at = at;
  });
}
// Where the list of the groups begins on the screen.
const corner = (lay) => {
  const p = lay.flow[0].find((q) => q.of.el?.matches(".shelf"));
  return [
    Math.round(lay.x - lay.w / 2 + p.x),
    Math.round(lay.foot - lay.h + p.y),
  ];
};
// The name of each group lies on top of its stack.
function caps({ lay }) {
  const [x0, y0] = corner(lay);
  shelves.forEach((b, j) => {
    const [x, y] = spot(flank.middle[j] + steps[j], flank.high[j] + 0.5, 0.5),
      at = `translate(${Math.round(x - b.wide / 2) - x0}px,${Math.round(y - b.tall - 8) - y0}px)`;
    if (at !== b.at) b.style.transform = b.at = at;
  });
  // It comes when the stack is there, and goes before the stack does.
  const there = `${+(rows.v > 0.97)}`,
    { style } = shelves[0].parentElement;
  if (style.getPropertyValue("--there") !== there)
    style.setProperty("--there", there);
}
// The group that was picked by hand. A second click closes it.
let picked = -1;
const openShelf = (k, hand = true) => {
  shelf = k;
  picked = hand ? k : -1;
  if (goal.s) {
    crew.hands = loose(goal.s);
    if (crew.hands) crew.recall();
  }
  for (const b of shelves)
    b.setAttribute("aria-pressed", `${+b.dataset.shelf === k}`);
  for (const i of ids) labels[i].classList.toggle("on", grid[i] === k);
  // Read aloud only when somebody asked for it.
  if (hand)
    for (const p of document.querySelectorAll("[data-of]"))
      p.classList.toggle("on", +p.dataset.of === k);
};
for (const b of shelves)
  b.onclick = () => {
    openShelf(+b.dataset.shelf === picked ? -1 : +b.dataset.shelf);
    Object.assign(leaf, { held: true, y: scrollY, since: clock, v: 0 });
  };
openShelf(-1);
let posted = [];
// Whether two lines, each [x, y, x, y], cross.
const cross = ([a, b, c, d], [e, f, g, h]) => {
    const turn = (x, y) => (c - a) * (y - b) - (d - b) * (x - a),
      back = (x, y) => (g - e) * (y - f) - (h - f) * (x - e);
    return turn(e, f) * turn(g, h) < 0 && back(a, b) * back(c, d) < 0;
  },
  // Or run so close past each other that they look it.
  brush = ([a, b, c, d], [e, f, g, h], least) => {
    const l2 = (g - e) ** 2 + (h - f) ** 2 || 1;
    for (let k = 0; k < 1.01; k += 0.05) {
      const x = a + (c - a) * k,
        y = b + (d - b) * k,
        u = cl(((x - e) * (g - e) + (y - f) * (h - f)) / l2);
      if (Math.hypot(x - e - u * (g - e), y - f - u * (h - f)) < least)
        return true;
    }
    return false;
  },
  // Whether a line runs through a box.
  through = ([a, b, c, d], [l, t, r, u]) => {
    for (let k = 0; k < 1.01; k += 0.04) {
      const x = a + (c - a) * k,
        y = b + (d - b) * k;
      if (x > l && x < r && y > t && y < u) return true;
    }
    return false;
  };
// The middle of a side of a block, on the screen. Sides are numbered -x, +x, -y, +y, -z, +z.
const sideAt = (i, side) => {
  const p = new T.Vector3();
  p.setComponent(side >> 1, (side & 1 ? 0.5 : -0.5) * data[i * 4 + 3])
    .applyQuaternion(new T.Quaternion().fromArray(data, 256 + i * 4))
    .add(new T.Vector3(...data.slice(i * 4, i * 4 + 3)));
  return toPx(p);
};
// Whether this side can really be seen: nothing stands in front of it, and it is not turned away.
const seen = (i, side) => {
  const n = new T.Vector3()
      .setComponent(side >> 1, side & 1 ? 1 : -1)
      .applyQuaternion(new T.Quaternion().fromArray(data, 256 + i * 4)),
    c = new T.Vector3(...data.slice(i * 4, i * 4 + 3)).addScaledVector(n, 0.5);
  if (n.dot(c.subVectors(cam.position, c).normalize()) < 0.12) return false;
  const [x, y] = sideAt(i, side);
  return x > 4 && x < W - 4 && y > 4 && y < H - 4 && pick(x, y) === i;
};
// A block on the screen, as [left, top, right, bottom].
const around = (i, e) => {
  const [x, y] = toPx(v3.set(...data.slice(i * 4, i * 4 + 3)));
  return [x - e, y - e, x + e, y + e];
};
// The blocks the open entry is about, on the screen. A part that is most of the build cannot be kept free.
const topic = () => {
  const has = goal.s.lit[goal.b.k]?.has;
  return S.T === goal.T && !S.leg && has && has.size < 26
    ? [...has].map((i) => around(i, (0.3 * H) / (FOV * V.d)))
    : [];
};
// In front of blocks of its own colour a robot cannot be made out: for each of the four, the blocks that look like it.
const coats = COATS.map(lin);
const twins = () => {
  if (S.T !== goal.T || S.leg) return null;
  const e = (0.4 * H) / (FOV * V.d);
  return coats.map((c) =>
    ids
      .filter(
        (i) =>
          Math.hypot(...[0, 1, 2].map((a) => data[512 + i * 4 + a] - c[a])) <
          0.24,
      )
      .map((i) => around(i, e)),
  );
};
// More than a few pixels away from where the camera will come to rest.
const NEAR = {
    y: 0.015,
    p: 0.015,
    cx: 0.006,
    cy: 0.006,
    tx: 0.1,
    ty: 0.1,
    tz: 0.1,
  },
  gliding = () =>
    Object.keys(goalV).some(
      (k) => Math.abs(goalV[k] - V[k]) > (NEAR[k] ?? 0.012 * V.d),
    );
// In a story a name goes with its part: it is not there while that moves, and finds its place anew when it has come to rest.
const rests = (n) => {
  const at = [0, 1, 2].map(
      (a) => n.own.reduce((t, i) => t + data[i * 4 + a], 0) / n.own.length,
    ),
    // Whoever has not been looked at just now has only just come.
    known = n.look > time - 0.1;
  if (
    !known ||
    Math.hypot(...at.map((v, a) => v - n.was[a])) > 0.6 * (time - n.look)
  ) {
    n.stir = time;
    n.zone = null;
  }
  n.was = at;
  n.look = time;
  return time > n.stir + 0.4;
};
// Names stand at their parts: those of the seven pieces, or what this step has to say about the build.
function signpost(now) {
  // The glass gets its name when it is there.
  if (goal.s.look === "laptop" && goal.b.k === 1 && glass < 1)
    now = now.filter((n) => M.tags.laptop[n.own[0]] !== "ring");
  // Nor does a piece that is still on its way to the cloud: its name would take a place that is wrong once it is there.
  if (goal.s.look === "cloud" && !still)
    now = now.filter((n) => {
      const own = docked(M.tags.cloud[n.own[0]]);
      return !own || dock[own] > 0.98;
    });
  if (PAUSES[goal.s.look] && !still) {
    // After a jump the story has to come to this entry first.
    const [from, to] = [0, 1].map((u) => wayTo(goal.s.look, goal.b.k, u)),
      there = tale.w > from - 0.01 && tale.w < to + 0.01;
    now = now.filter((n) => there && rests(n));
  }
  // A warning that has become a tick is no warning any more.
  if (goal.s.look === "lock" && goal.b.k === 0)
    now = now.filter(
      (n) =>
        !n.own.every((i) => KEYS.includes(i)) ||
        wish[(n.end ?? n.own)[0]] !== PASS,
    );
  if (now.length !== posted.length || now.some((n, i) => n !== posted[i])) {
    for (const n of posted) if (!now.includes(n)) n.a.classList.remove("on");
    for (const n of now) {
      n.a.classList.add("on");
      if (!posted.includes(n)) n.since = time;
    }
    posted = now;
  }
  // In the toolkit every block of the present group has something to show.
  crew.names =
    goal.s.look === "tools" && goal.s.groups.length && S.T === goal.T && !S.leg
      ? ids
          .filter((i) => goal.s.groups.includes(grid[i]))
          .map((i) => around(i, (0.2 * H) / (FOV * V.d)))
      : topic();
  crew.zone = goal.s.i * 10 + goal.b.k;
  // On a phone a pennant would be too small to see.
  crew.hue =
    !stack && goal.s.boards.find((b) => b.entry?.at === goal.b.k)?.warm;
  // The signs of the open entry and the blocks with a name are there to be seen: nobody stands in front of them.
  const said = goal.s.lit[goal.b.k]?.has;
  crew.shown =
    // Nor in front of the lowest row of the stacks.
    goal.s.rows && rows.v > 0.97
      ? [
          ...ids
            .filter((i) => seat()[i][1] < 1)
            .map((i) => around(i, (0.4 * H) / (FOV * V.d))),
          ...leaf.boxes,
        ]
      : S.T === goal.T && !S.leg && goal.s.look !== "tools"
        ? ids
            .filter(
              (i) =>
                (wish[i] >= 0 && said?.has(i)) ||
                now.some((n) => n.end?.[0] === i),
            )
            .map((i) => around(i, (0.3 * H) / (FOV * V.d)))
        : // Nor in front of the row of tools the scroll is at.
          tour.row &&
          [...tour.row.out.keys()].map((i) =>
            around(i, (0.3 * H) / (FOV * V.d)),
          );
  // Where the open entry is about nearly all of it, that would leave them nothing to do.
  const part_ = goal.s.lit[goal.b.k]?.has;
  crew.topic = part_?.size < 26 ? part_ : null;
  crew.twins = twins();
  if (!now.length) return;
  // On a phone a name would cover what it names, and the open entry says it already. For the first cube the line below does.
  if (stack && goal.s.el.id === "top") now = [];
  if (stack) {
    const open = goal.s.boards
      .filter((b) => b.entry?.at === goal.b.k)
      .map((b) => b.el.querySelector("h3")?.textContent.trim().toLowerCase());
    now = now.filter(
      (n) => !open.includes(n.a.textContent.trim().toLowerCase()),
    );
  }
  // On a phone two names are enough, first those of the parts in question. In the career only the open job has its dates there.
  if (stack && ["history", "security"].includes(goal.s.el.id))
    now = now.filter((n) =>
      n.own.some((i) => goal.s.lit[goal.b.k]?.has.has(i)),
    );
  if (stack && now.length > 2)
    now = now
      .map((n) => [
        n,
        n.own.filter((i) => goal.s.lit[goal.b.k]?.has.has(i)).length /
          n.own.length,
      ])
      .sort(([, a], [, b]) => b - a)
      .slice(0, 2)
      .map(([n]) => n);
  for (const n of posted) n.a.classList.toggle("on", now.includes(n));
  // While the camera is still on its way, places are chosen in the picture it will arrive at.
  if (gliding() && now.some((n) => n.zone !== crew.zone || n.wide !== W)) {
    pose(goalV, V.turn);
    place_(now, true);
    pose(V, V.turn, dp, intro.d);
  }
  place_(now, false);
}
// Where a job stands above its years, the name is not needed, only the line: from the edge of the card to the top of its steps.
function stem(n) {
  const l = goal.s.lay,
    b = goal.s.boards.find((q) => q.lit.has(n.own[0])),
    left = l.x - l.w / 2 + b.x,
    top = l.foot - l.h + b.y,
    // The oldest ones stand beside their steps, the others above them.
    over = b.x > Math.min(...goal.s.boards.map((q) => q.x)) + 1,
    // Beside its part the line of a card goes to the nearest side that can be seen, otherwise to the top.
    near = !over && line(n),
    at = (i, side = 3) => sideAt(i, near ? side : 3),
    start = near ? [left + b.wide, top + 20] : [left + b.wide / 2, top],
    far = (p) => Math.hypot(p[0] - start[0], p[1] - start[1]),
    // High up on the stair the tops are hardly to be seen, but their front is.
    face = (i) =>
      near
        ? [0, 1, 3, 5]
            .filter((side) => seen(i, side))
            .sort((a, c) => far(at(i, a)) - far(at(i, c)))[0]
        : [3, 5].find((side) => seen(i, side)),
    // Straight down, where the card is above its part.
    fits = ([x]) => !over || (x > left + 24 && x < left + b.wide - 24);
  if (
    !n.end ||
    n.zone !== crew.zone ||
    !seen(...n.end) ||
    !fits(at(n.end[0]))
  ) {
    n.zone = crew.zone;
    n.end =
      n.own
        .filter((i) => fits(at(i)))
        .map((i) => [i, face(i)])
        .filter(([, side]) => side !== undefined)
        .sort((a, c) => far(at(...a)) - far(at(...c)))[0] ?? null;
  }
  n.a.classList.toggle("on", !!n.end);
  if (!n.end) return;
  const [x, y] = at(...n.end),
    from = over ? [x, top + b.h] : [left + b.wide, top + 20];
  n.at = from;
  n.a.style.transform = `translate(${from[0].toFixed(1)}px,${from[1].toFixed(1)}px)`;
  n.a.style.setProperty(
    "--long",
    `${Math.hypot(x - from[0], y - from[1]).toFixed(1)}px`,
  );
  n.a.style.setProperty(
    "--way",
    `${Math.atan2(y - from[1], x - from[0]).toFixed(3)}rad`,
  );
}
// Where the blocks of a story fly in this entry, on the screen: a name there would hide them.
const flights = () => {
  const fig = goal.s.look;
  if (!PAUSES[fig]) return [];
  const [from, to] = [0, 1].map((u) => wayTo(fig, goal.b.k, u)),
    e = (0.5 * H) / (FOV * V.d),
    out = [];
  for (const i of parting(goal.s)) {
    const [at] = told(fig, i, taleAt(fig, from));
    for (let n = 1; n <= 16; n++) {
      const [p] = told(fig, i, taleAt(fig, from + ((to - from) * n) / 16));
      if (Math.hypot(...p.map((v, a) => v - at[a])) < 0.5) continue;
      const [x, y] = toPx(v3.set(...p));
      out.push([i, [x - e, y - e, x + e, y + e]]);
    }
  }
  return out;
};
function place_(now, ahead) {
  const D = ahead ? goalV.d : V.d,
    put = [];
  for (const n of now) {
    const short = [...n.own].every((i) => goal.s.lit[goal.b.k]?.has.has(i));
    if (n.a.lastChild.nodeType === 1 && short !== n.short) {
      n.a.classList.toggle("short", (n.short = short));
      n.w = 0;
    }
    if (!n.w) [n.w, n.h] = [n.a.offsetWidth, n.a.offsetHeight];
    let l = 1e9,
      R = -1e9,
      t = 1e9,
      b = -1e9;
    for (const i of n.own) {
      const [x, y] = toPx(
        v3.set(data[i * 4], data[i * 4 + 1] + 0.5, data[i * 4 + 2]),
      );
      l = Math.min(l, x);
      R = Math.max(R, x);
      t = Math.min(t, y);
      b = Math.max(b, y);
    }
    const e = (0.5 * H) / (FOV * D);
    put.push({ n, box: [l - e, t, R + e, b + 2.2 * e], mid: (l + R) / 2, e });
  }
  // Above its piece, or below, or beside it: wherever it covers least of the other pieces and names.
  const l_ = goal.s.lay,
    taken = [
      [
        l_.x - l_.w / 2 - 8,
        l_.foot - l_.total - 8,
        l_.x + l_.w / 2 + 8,
        l_.slots ? l_.foot - l_.h : l_.foot + 8,
      ],
      ...(l_.slots ? places(l_, goal.b.k) : []).map(([a, b, c, d]) => [
        a - 8,
        b - 8,
        c + 8,
        d + 8,
      ]),
    ],
    first_ = taken.length,
    // Below the menu. Where a chapter has no topics, the menu is one row only.
    over = stack ? 52 : $("marks").hidden ? 64 : 124,
    // Every block on the screen, so that names stand beside the build and not on it.
    cubes = Array.from({ length: 64 }, (_, i) => {
      const [x, y] = toPx(v3.set(...data.slice(i * 4, i * 4 + 3)));
      return [x, y, (0.6 * H) / (FOV * D)];
    }),
    robots = crew.all
      .filter((m) => !m.hidden)
      .map((m) => {
        const [x, y] = toPx(v3.set(m.x, m.y + 0.45, m.z)),
          e = (0.39 * crew.big * H) / (FOV * D);
        return [x - e, y - e * 1.3, x + e, y + e * 1.2];
      }),
    // Room for the line between a name and its part.
    air = now.some((n) => n.zone !== crew.zone || n.wide !== W || n.bad)
      ? flights()
      : [],
    far = stack ? 16 : 24,
    lines = [];
  for (const p of [...put]) {
    const own = !!l_.stems?.(p.n);
    p.n.a.classList.toggle("stem", own);
    if (!own) continue;
    if (!ahead) stem(p.n);
    put.splice(put.indexOf(p), 1);
  }
  if (!put.length) {
    crew.names = topic();
    return;
  }
  for (const p of put) {
    const { w, h } = p.n,
      [l, t, R, b] = p.box,
      at = [
        [p.mid - w / 2, t - h - far],
        [p.mid - w / 2, b + far],
        [l, t - h - far],
        [R - w, t - h - far],
        [l, b + far],
        [R - w, b + far],
        [l - w - far, (t + b - h) / 2],
        [R + far, (t + b - h) / 2],
        // Further out, where the build is in the way.
        [p.mid - w / 2, t - h - far * 3],
        [p.mid - w / 2, b + far * 3],
        [l - w - far, t - h - far],
        [R + far, t - h - far],
        [l - w - far, b + far],
        [R + far, b + far],
        [l, t - h - far * 3],
        [R - w, t - h - far * 3],
        [l, b + far * 3],
        [R - w, b + far * 3],
        [p.mid - w / 2, t - h - far * 5],
      ];
    // Right at the block it points at, where the others of its kind are far away.
    if (p.n.end) {
      const [a, c, d] = cubes[p.n.end[0]];
      at.push(
        [a - w / 2, c - d - h - far],
        [a - w / 2, c + d + far],
        [a - d - w - far, c - h / 2],
        [a + d + far, c - h / 2],
        [a - w / 2, c - d - h - far * 3],
        [a - w / 2, c + d + far * 3],
      );
    }
    // How bad a place is. What a name must never do counts so much that any other place is better.
    const own = p.n.own.map((i) => cubes[i]),
      signs = cubes.filter((_, i) => wish[i] >= 0 || badge[i] >= 0),
      meet = (x, y, [a, c, d, f]) =>
        Math.max(0, Math.min(x + w, d) - Math.max(x, a)) *
        Math.max(0, Math.min(y + h, f) - Math.max(y, c)),
      on = (x, y, [a, c, e], part) =>
        meet(x, y, [a - e * part, c - e * part, a + e * part, c + e * part]),
      judge = ([x_, y_], k, first) => {
        const x = cl(x_, 24, W - w - 24),
          y = cl(y_, over, H - h - (bar || 10) - 24),
          long =
            Math.min(
              ...(p.n.end ? [cubes[p.n.end[0]]] : own).map((c) =>
                Math.hypot(c[0] - x - w / 2, c[1] - y - h / 2),
              ),
            ) - (stack ? 90 : 150);
        // The words, another name, a sign, its own part: none of these may be covered.
        let wrong =
          taken.reduce((t, b) => t + meet(x, y, b), 0) * 20 +
          signs.reduce((t, c) => t + on(x, y, c, 0.8), 0) * 4 +
          own.reduce((t, c) => t + on(x, y, c, 0.8), 0) * 4 +
          // Nor a robot, when the place is chosen. Later they keep out of its way.
          (first === true
            ? robots.reduce((t, b) => t + meet(x, y, b), 0) * (stack ? 0.5 : 3)
            : 0);
        // A long line would run right through the build.
        let q = Math.min(k, 9) * 40 + (stack ? 12 : 8) * Math.max(0, long);
        for (const c of cubes) q += 0.4 * on(x, y, c, 1);
        if (first === true)
          for (const [i, b] of air)
            if (!p.n.own.includes(i)) q += meet(x, y, b);
        // Nor does its line run over the sign of another part.
        const [ex, ey] = own.reduce((a, c) =>
            Math.hypot(c[0] - x - w / 2, c[1] - y - h / 2) <
            Math.hypot(a[0] - x - w / 2, a[1] - y - h / 2)
              ? c
              : a,
          ),
          mx = x + w / 2,
          my = y + h / 2,
          aside = (c) => {
            const l2 = (ex - mx) ** 2 + (ey - my) ** 2 || 1,
              u = cl(((c[0] - mx) * (ex - mx) + (c[1] - my) * (ey - my)) / l2);
            return Math.hypot(
              c[0] - mx - u * (ex - mx),
              c[1] - my - u * (ey - my),
            );
          };
        for (const c of signs)
          if (!own.includes(c) && aside(c) < c[2] * 0.6) q += 90;
        // Where a story has parts below and behind others, nor over those.
        if (air.length)
          for (const c of cubes)
            if (!own.includes(c) && aside(c) < c[2] * 0.5) q += 25;
        for (const o of put) q += meet(x, y, o.box);
        // Two lines that cross make it hard to see which name belongs to what, and so does a line through another name. A part may still be on its way when the place is chosen, so this is looked at again later.
        const line = [
            mx,
            my,
            ...(p.n.end && p.n.zone === crew.zone
              ? sideAt(...p.n.end)
              : [ex, ey]),
          ],
          mixed =
            lines.some(
              (o) =>
                cross(o, line) ||
                brush(o, line, stack ? 13 : 18) ||
                through(o, [x, y, x + w, y + h]),
            ) || taken.slice(first_).some((b) => through(line, b));
        if (mixed) wrong += 60;
        return {
          x,
          y,
          k,
          wrong,
          hit: taken.some((b) => meet(x, y, b) > 0),
          q: q + wrong + (wrong > 40 ? 4000 : 0),
          line,
        };
      };
    // It is looked for once for every step. From then on it goes with its part, unless something comes in its way for longer.
    const kept_ = p.n.zone === crew.zone && p.n.wide === W && at[p.n.k];
    let place = kept_ && judge(at[p.n.k], p.n.k);
    if (place && (place.wrong <= 40 || gliding())) p.n.bad = 0;
    else if (place) p.n.bad ||= time;
    const fresh =
      !place ||
      (p.n.bad && (place.hit || time > Math.max(p.n.bad + 0.4, p.n.since + 2)));
    if (fresh) {
      place = at
        .map((v, k) => judge(v, k, true))
        .reduce((a, b) => (b.q < a.q ? b : a));
      // It glides over to the new place, if it was to be seen at the old one.
      p.n.off =
        p.n.seen > time - 0.1 && !still && !ahead
          ? [p.n.at[0] - place.x, p.n.at[1] - place.y]
          : [0, 0];
      p.n.zone = crew.zone;
      p.n.wide = W;
      p.n.k = place.k;
      p.n.bad = 0;
      p.n.since = time;
    }
    if (ahead) {
      p.n.full = stack && place.wrong > 40;
      if (!p.n.full) lines.push(place.line);
      if (!p.n.full)
        taken.push([
          place.x - 4,
          place.y - 4,
          place.x + w + 4,
          place.y + h + 4,
        ]);
      continue;
    }
    p.n.seen = time;
    const rest_ = still ? 0 : Math.exp(-(time - p.n.since) * 18),
      x = place.x + p.n.off[0] * rest_,
      y = place.y + p.n.off[1] * rest_;
    p.n.at = [x, y];
    // On a phone there is not always room. The open entry says it anyway.
    if (stack && fresh) p.n.full = place.wrong > 40;
    p.n.a.classList.toggle("on", !p.n.full);
    if (p.n.full) continue;
    taken.push([x - 4, y - 4, x + w + 4, y + h + 4]);
    lines.push(place.line);
    p.n.a.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    // The line ends on the nearest side of its part that can be seen, and stays there while it can.
    const kept = p.n.end && seen(...p.n.end);
    if (!kept || fresh) {
      const long = ([i, side]) => {
        const [a, b] = sideAt(i, side);
        // Rather a longer line to a block with a sign than a short one to a block that shows something else.
        return (
          Math.hypot(a - x - w / 2, (b - y - h / 2) * 1.5) *
          (wish[i] >= 0 ? 0.25 : 1)
        );
      };
      let near = kept ? long(p.n.end) * 0.6 : 1e9;
      if (!kept) p.n.end = null;
      for (const i of p.n.own)
        for (let side = 0; side < 6; side++) {
          const d = long([i, side]);
          if (d < near && seen(i, side)) {
            near = d;
            p.n.end = [i, side];
          }
        }
    }
    // Hidden altogether for a moment: no line rather than a wrong one.
    p.n.a.classList.toggle("loose", !p.n.end);
    // Nor a name while its part is still on its way.
    if (p.n.end) p.n.met = crew.zone;
    else if (p.n.met !== crew.zone && time < p.n.since + 1.5)
      p.n.a.classList.remove("on");
    const tip = p.n.end ? sideAt(...p.n.end) : [x + w / 2, y + h / 2],
      to = [tip[0] - x - w / 2, tip[1] - y - h / 2],
      span = Math.hypot(...to),
      // It ends at the edge of a sign, not on it.
      less =
        p.n.end && wish[p.n.end[0]] >= 0
          ? Math.min(p.e * (p.n.end[1] >> 1 === 1 ? 0.12 : 0.36), span)
          : 0;
    for (const a of [0, 1]) to[a] *= 1 - less / Math.max(span, 1);
    p.n.a.style.setProperty("--long", `${Math.hypot(...to).toFixed(1)}px`);
    p.n.a.style.setProperty(
      "--way",
      `${Math.atan2(to[1], to[0]).toFixed(3)}rad`,
    );
  }
  if (ahead) return;
  // Robots stand neither behind a name, nor in front of the block it points at, nor in front of the part the words are about.
  crew.names = [
    ...topic(),
    ...taken.slice(first_),
    ...put.flatMap(({ n, e }) => (n.end ? [around(n.end[0], e * 0.5)] : [])),
  ];
}

// ---- Hands on
// The closed entry of a list at this place on the screen. A click opens it.
const entryAt = (x, y) => {
  const l = goal.s?.lay;
  if (!l) return null;
  const top = l.foot - l.h,
    left = l.x - l.w / 2;
  return (
    goal.s.boards.find(
      (b) =>
        b.entry &&
        b.on &&
        b.entry.at !== goal.b.k &&
        x > left + (b.x ?? 0) - 4 &&
        x < left + (b.x ?? 0) + (b.wide ?? l.w) + 4 &&
        y > top + b.y &&
        y < top + b.y + b.h,
    ) ?? null
  );
};
const openEntry = (b) => jump({ i: goal.s.i, k: b.entry.at });
// One key, one step. The browser's own page length would skip some.
addEventListener("keydown", (e) => {
  const way =
    e.key === "PageDown" || (e.key === " " && !e.shiftKey)
      ? 1
      : e.key === "PageUp" || e.key === " "
        ? -1
        : 0;
  if (
    !way ||
    !live ||
    e.defaultPrevented ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    (e.key === " " && e.target.closest?.("a, button"))
  )
    return;
  const to = beats[here().n + way];
  const end = root.scrollHeight - innerHeight;
  if (!to && way > 0 && scrollY >= end - 2) return;
  e.preventDefault();
  // The last stop has something at its very end.
  if (!to && way > 0)
    scrollTo({ top: end, behavior: still ? "auto" : "smooth" });
  else if (to) jump({ i: to.s.i, k: to.k });
  else scrollTo(0, 0);
});
// On a phone the words in the bar lead on, like the topics there do later.
$("cue").onclick = () => jump({ i: 1, k: 0 });
$("push").onclick = () => {
  if (kicked || kick()) return;
  // Not up yet: the letters nod, and it falls as soon as it stands.
  asked = goal.s;
  sign.rows.forEach((_, row) => sign.bump(row, 0.5));
};
// A picture for the visitor: the crew poses, and a moment later a second camera stands in front of them.
let snap = 0;
const lens = new T.PerspectiveCamera(),
  print = $("print"),
  film = print.firstElementChild;
print.onanimationend = (e) => {
  if (e.animationName === "print") print.hidden = true;
};
$("shoot").onclick = () => {
  if (snap || still) return;
  print.hidden = true;
  crew.all.forEach((m) => crew.greet(m));
  aloud("shoot");
  const i = M.tags.camera.indexOf("shutter");
  // It comes up, if it is not up already, and the flash goes off when it is down. Then it is again where the scroll has it.
  if (S.T === goal.T && !S.leg) {
    animate(trip, {
      up: [
        { to: 1, duration: 220, ease: "outQuad" },
        { to: 0, duration: 10, delay: 210 },
      ],
      down: [
        { to: 1, duration: 90, delay: 300, ease: "inQuad" },
        { to: 0, duration: 380, delay: 130, ease: "inOutSine" },
      ],
    });
    animate(fx[i], { ...tapped_(0.86), delay: 370, ease: "outQuad" });
  }
  knock(0.7, 2.4);
  snap = clock + 0.4;
};
function develop() {
  snap = 0;
  if (goal.s.look !== "camera") return;
  let who = crew.all.filter((m) => !m.hidden);
  if (!who.length) return;
  const mid = (a) => who.reduce((sum, m) => sum + m[a], 0) / who.length;
  let x, z, far;
  // Whoever stands too far from the others is not in the picture.
  for (;;) {
    x = mid("x");
    z = mid("z");
    const from = (m) => Math.hypot(m.x - x, m.z - z);
    far = Math.max(...who.map(from));
    if (far < 2.4 || who.length < 3) break;
    who = who.filter((m) => from(m) < far);
  }
  // Two at opposite ends do not fit: then it is a portrait.
  if (far > 2.8) {
    who = who.slice(0, 1);
    x = mid("x");
    z = mid("z");
    far = 0.6;
  }
  const yaw = Math.atan2(cam.position.x - x, cam.position.z - z),
    // The middle of the window, in the shape of the print.
    wide = Math.min(W, H * 1.5),
    tall = wide / 1.5,
    half = 0.32,
    d = 3.4 + far * 2.1;
  lens.fov = (Math.atan((half * H) / tall) * 360) / Math.PI;
  lens.aspect = W / H;
  lens.near = 0.5;
  lens.far = 400;
  lens.updateProjectionMatrix();
  lens.position.set(x + Math.sin(yaw) * d, 1.9, z + Math.cos(yaw) * d);
  lens.lookAt(x, 1.05, z);
  // Without the words that stand in the scene, and without the gaps the blocks leave for the words on the page.
  const words = signs.filter((q) => q.g.visible),
    gaps = U.uMa.value;
  for (const q of words) q.g.visible = false;
  U.uMa.value = gaps.map(() => 0);
  r.render(scene, lens);
  U.uMa.value = gaps;
  for (const q of words) q.g.visible = true;
  const c = film.getContext("2d"),
    k = r.getPixelRatio(),
    { width: w, height: h } = film;
  c.fillStyle = getComputedStyle(root).getPropertyValue("--g");
  c.fillRect(0, 0, w, h);
  c.drawImage(
    r.domElement,
    ((W - wide) / 2) * k,
    ((H - tall) / 2) * k,
    wide * k,
    tall * k,
    0,
    0,
    w,
    h,
  );
  // The date in the corner, as cameras used to print it.
  const now = new Date(),
    two = (n) => String(n).padStart(2, "0");
  c.font = "700 27px ui-monospace, Menlo, monospace";
  c.textAlign = "right";
  c.fillStyle = "#ffb13d";
  c.shadowColor = "#c22e00";
  c.shadowBlur = 7;
  c.fillText(
    `’${two(now.getFullYear() % 100)} ${two(now.getMonth() + 1)} ${two(now.getDate())}`,
    w - 24,
    h - 24,
  );
  c.shadowBlur = 0;
  r.render(scene, cam);
  print.hidden = false;
  knock(0.9, 1.6);
}
$("rev").onclick = () => {
  if (stunt || still) return;
  if (!S.leg && S.T === goal.T) {
    stunt = sideways();
    return;
  }
  // Not up yet: the letters nod, and it goes as soon as it stands.
  revved = goal.s;
  sign.rows.forEach((_, row) => sign.bump(row, 0.5));
};
$("c").onpointerdown = (e) => {
  // Two fingers zoom the page.
  if (!e.isPrimary) down = null;
  if (e.button || !e.isPrimary) return;
  down = [e.clientX, e.clientY];
  // A mouse has a wheel to scroll with. A finger does both, so it has to show first what it wants.
  turns = e.pointerType === "mouse" || [...down];
  moved = 0;
  $("c").setPointerCapture(e.pointerId);
};
addEventListener("pointermove", (e) => {
  // Browsers also report a move when only the page has moved.
  if (e.clientX === px && e.clientY === py) return;
  if (e.pointerType === "mouse") {
    mx = e.target === $("c") ? e.clientX : -1;
    my = e.clientY;
  }
  px = e.clientX;
  py = e.clientY;
  aimAt = time;
  if (!down) return;
  const x = e.clientX - down[0],
    y = e.clientY - down[1];
  moved += Math.abs(x) + Math.abs(y);
  down = [e.clientX, e.clientY];
  if (visualViewport?.scale > 1.01) return;
  // A thumb goes up in an arc from the corner of the screen. Only a clear move to the side turns the scene, and whoever has begun to scroll goes on scrolling.
  if (Array.isArray(turns)) {
    const [side, up] = [px - turns[0], py - turns[1]].map(Math.abs);
    if (side > 24 && side > 2 * up) turns = true;
    else if (up > 12) turns = false;
    return;
  }
  if (!turns) return;
  dy += x * 0.006;
  dp = cl(dp + y * 0.004, -0.3, 0.7);
});
addEventListener("pointerup", (e) => {
  if (!down) return;
  down = null;
  if (moved > 8) return;
  const entry = entryAt(e.clientX, e.clientY);
  if (entry) {
    openEntry(entry);
    return;
  }
  const pal = crewAt(e.clientX, e.clientY);
  if (pal) {
    crew.greet(pal);
    return;
  }
  const l = letterAt(e.clientX, e.clientY);
  if (l) {
    if (!still) {
      animate(l, {
        dy: [
          { to: 46, duration: 170, ease: "outQuad" },
          { to: 0, ease: "outBounce", duration: 420 },
        ],
        tilt: { from: 0, to: [0.5, 0], duration: 560 },
      });
      sign.bump(l.row, 0.4);
    }
    knock(0.8, 1.4);
    return;
  }
  const i = pick(e.clientX, e.clientY);
  tapped.until = 0;
  if (i < 0) return;
  if (
    goal.s.T === 0 &&
    S.T < 0.01 &&
    !S.leg &&
    !sliding &&
    grid[i] === LK &&
    !goal.s.apart
  ) {
    animate(pop, {
      v: pop.v > 0.5 ? 0 : 2.4,
      duration: still ? 1 : 760,
      ease: "outExpo",
    });
    knock(1, 1.3);
  } else if (S.T === goal.T && goal.s.look === "table" && i === LETTER)
    // The letter on the table is the same as the button beside it.
    $("copy").click();
  else if (S.T >= 7 && S.T === goal.T) kick();
  else {
    if (e.pointerType !== "mouse" && goal.s.look === "tools")
      tapped = { i, until: clock + 2.4, at: [e.clientX, e.clientY] };
    if (!still) wave(i, 0.45, 24);
    knock(0.7, 0.8);
  }
});
for (const k of ["pointercancel", "contextmenu"])
  addEventListener(k, () => (down = null));
for (const li of document.querySelectorAll("[data-t]")) {
  li.onpointerenter = () => (fromList = name.indexOf(li.dataset.t));
  li.onpointerleave = () => (fromList = -1);
}
for (const s of secs)
  for (const b of s.boards)
    b.el.addEventListener("click", (e) => {
      if (live && b.entry && b.entry.at !== goal.b.k && !e.target.closest("a"))
        openEntry(b);
    });
const bitOf = (e) => secs.flatMap((s) => s.bits).find((b) => b.el.contains(e));
// Moving through the links with the keyboard brings their section along.
document.querySelector("main").addEventListener("focusin", (e) => {
  const to = live && placeOf(e.target),
    b = to && here();
  if (
    !to ||
    (b.s.i === to.i && b.k >= to.k && b.k <= (bitOf(e.target)?.to_ ?? Infinity))
  )
    return;
  jump(to);
});
// ---- Plain or live
let plain = false,
  printing = false,
  // The graphics can be gone before anybody listens.
  lost = r.getContext().isContextLost(),
  broken = false,
  begun = false,
  // The visitor's place: which section, and how far through it.
  mark = null,
  noting = 0,
  wide = 0,
  // Where the plain page was put. Until the visitor scrolls, the known place counts, not what happens to be on screen.
  parked = NaN;
const forced = matchMedia("(forced-colors: active)"),
  keep = (k, v) => {
    try {
      if (v === undefined) return localStorage.getItem(k);
      localStorage.setItem(k, v);
    } catch {
      /* Storage can be switched off. */
    }
  };
plain = keep("plain") === "1";
// The scene took too long, and the visitor is reading the text page by now: it stays, and the button brings the scene.
if (Math.abs(scrollY - (root.dataset.late ?? scrollY)) > 40) plain = true;
const sized = () => root.clientWidth === W && $("c").clientHeight === H,
  // The section being read on the plain page.
  reading = () => {
    let i = secs.length - 1;
    if (scrollY + innerHeight > root.scrollHeight - 3) return i;
    while (i && secs[i].el.getBoundingClientRect().top > innerHeight * 0.4) i--;
    return i;
  };
const note = () => {
  if (live && sized()) {
    const b = here();
    mark = {
      i: b.s.i,
      k: b.k,
      f: cl((scrollY - b.from) / (b.to - b.from), 0, 0.96),
    };
  } else if (
    !live &&
    begun &&
    root.clientWidth === wide &&
    !(Math.abs(scrollY - parked) < 4)
  ) {
    const i = reading();
    parked = NaN;
    mark = { i, k: scrollY - topOf(i), flat: true };
  }
};
const topOf = (i) => secs[i].el.getBoundingClientRect().top + scrollY,
  // Brings a remembered place back, on either kind of page. How far through a section only means something on the kind it came from.
  jump = ({ i, k, f, flat }) => {
    mark = { i, k, f, flat };
    if (live) {
      const b = secs[i].steps[flat ? 0 : Math.min(k, secs[i].n - 1)];
      // A little way in, so that a nudge does not lead straight out again.
      scrollTo(0, Math.ceil(b.from + (b.to - b.from) * (f ?? (b.n ? 0.2 : 0))));
      return;
    }
    if (flat) scrollTo(0, topOf(i) + k);
    else if (i) secs[i].el.scrollIntoView();
    else scrollTo(0, 0);
    parked = scrollY;
  };
// The section a linked phrase is in. The browser may go looking for the phrase only when the scene already stands, and then stops a section too early. Until the visitor does something, such a scroll is not theirs.
let meant = null;
for (const k of ["wheel", "touchstart", "pointerdown", "keydown", "click"])
  addEventListener(k, () => (meant = null), { passive: true, capture: true });
const settleLink = () => {
  // A page opened in the background is only laid out when it is first looked at.
  if (document.hidden)
    document.addEventListener("visibilitychange", settleLink, { once: true });
  else {
    // Three seconds in which pictures are really drawn: while the scene is being prepared a slow computer stands still, and the browser's scroll arrives only after that.
    const from = performance.now();
    let n = 0;
    const count = () => {
      if (++n > 40 && performance.now() - from > 3000) meant = null;
      else if (meant) requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
  }
};
// Only while the size is steady: after a rotation the browser moves the page before we get to see it.
addEventListener(
  "scroll",
  () => {
    if (live && meant && here() !== secs[meant.i].steps[meant.k]) jump(meant);
    clearTimeout(noting);
    noting = setTimeout(remember, 120);
    note();
  },
  { passive: true },
);
const remember = () => {
  note();
  try {
    // The address names the place on screen, so that a copied one leads here.
    if (mark)
      history.replaceState(
        { ...history.state, place: mark },
        "",
        mark.i ? `#${secs[mark.i].el.id}` : location.href.replace(/#.*/, ""),
      );
  } catch {
    /* Not allowed inside some frames. */
  }
};
addEventListener("pagehide", remember);
document.addEventListener("click", (e) => {
  if (e.target.closest?.('a[href^="#"]')) remember();
});
// We restore places ourselves: the browser would do it before the page has its full length, and it does not know about the two kinds of page.
addEventListener("popstate", (e) => {
  const to = e.state?.place ?? named() ?? { i: 0, k: 0 };
  if (!secs[to.i]) return;
  // The page is being laid out in steps: that is where it opens then.
  if (!begun) {
    if (mark) mark = to;
    return;
  }
  jump(to);
  requestAnimationFrame(() => jump(to));
});
// Which step shows this element.
const placeOf = (e) => {
  const s = e && secs.find((q) => q.el.contains(e));
  if (!s) return null;
  const b =
    e === s.el
      ? null
      : s.bits.find(
          (b) => b.el.contains(e) || e.contains(b.el) || b.board?.el === e,
        );
  // An entry in a list is meant with its details.
  const bit = s.bits.find((q) => q.only && q.board?.el === e) ?? b;
  // Before the page is laid out for the first time nothing has a step yet. mode() then asks the piece itself.
  return { i: s.i, k: bit?.at ?? 0, bit };
};
const named = () => placeOf(document.getElementById(location.hash.slice(1)));
// The browser goes to the element itself, which may still be waiting somewhere else in the page.
addEventListener("click", (e) => {
  const a = e.target.closest?.('a[href^="#"]');
  if (!a || !live || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
  setTimeout(() => {
    const to = live && named();
    if (to) jump(to);
  });
});
// Which step a link to a phrase means, if any. The browser cannot always scroll far enough, so where it tells us the phrase, we look for ourselves: first in section i.
function phrase(i) {
  try {
    const [, said] =
        performance
          .getEntriesByType("navigation")[0]
          .name.split(":~:")[1]
          ?.match(/(?:^|&)text=(?:[^&,]*-,)?([^&,]+)/) ?? [],
      plain = (s) => s.toLowerCase().replace(/\s+/g, " "),
      words = said && plain(decodeURIComponent(said)),
      has = (s) => plain(s.el.textContent).includes(words);
    if (!words) return null;
    const s = has(secs[i]) ? secs[i] : secs.find(has),
      b = s?.bits.find((b) => plain(b.el.textContent).includes(words));
    return s ? { i: s.i, k: b?.at ?? 0, bit: b } : null;
  } catch {
    return null;
  }
}
function place() {
  note();
  if (mark) return mark;
  let saved = null;
  try {
    saved = history.state?.place;
  } catch {
    /* As above. */
  }
  if (saved && secs[saved.i]) return saved;
  const to = named();
  // A link to a phrase, as search engines make them: the browser has put the phrase in the middle of the screen. It may name a section as well, but the phrase is what was meant.
  if (!begun) {
    let mid = secs.length - 1;
    while (mid && secs[mid].el.getBoundingClientRect().top > innerHeight / 2)
      mid--;
    const n = phrase(mid);
    if (n) {
      meant = n;
      if (document.readyState === "complete") settleLink();
      else addEventListener("load", settleLink, { once: true });
      return n;
    }
    if (!to && scrollY > 4) return { i: mid, k: 0 };
  }
  if (to) return to;
  return { i: scrollY > 40 ? reading() : 0, k: 0 };
}
function settleDown() {
  // Nobody goes on driving, nor making noise, where the scene is not seen.
  stunt?.return();
  stunt = revved = null;
  // The picture goes with it, instead of lying over the text page.
  print.hidden = true;
  snap = 0;
  // No tool stays underlined on the text page or on paper.
  guide(goal.s, false, 0);
  run?.pause();
  run = null;
  show?.revert?.();
  show = null;
  kicked = sliding = shelving = false;
  rows.v = 0;
  S.leg = null;
  S.f = 0;
  for (const f of fx) f.sq = 1;
  for (const q of signs) q.drop();
  lift.v = drop.v = pop.v = ledge.v = 0;
  Object.assign(apart, openAs(null));
  perform(null);
  for (const m of crew.all) {
    crew.stop(m);
    m.load = null;
  }
  crew.loads.clear();
}
const guard = (f) => {
  try {
    return f();
  } catch (e) {
    console.error(e);
    // The text page is the way out.
    trouble.then();
    return { done: true };
  }
};
let laying = null;
// All at once, when the page is there already.
function mode() {
  const run = (laying = layOut());
  while (!guard(() => run.next()).done);
}
// The first time a phone needs a while, and the opening is in front of it. So it goes on in small steps, unless something else has laid the page out meanwhile.
async function start() {
  if (!root.classList.contains("boot")) return mode();
  const run = (laying = layOut());
  while (!guard(() => run.next()).done) {
    await pause();
    if (laying !== run) return;
  }
}
function* layOut() {
  wake();
  mark = place();
  root.classList.add("live");
  // Before anything is measured: the squares on them take room, too.
  knobs(true);
  let ok = false;
  try {
    ok =
      !plain &&
      !printing &&
      !lost &&
      !broken &&
      !forced.matches &&
      CSS.supports("height", "1lvh") &&
      (yield* measure());
  } catch (e) {
    console.error(e);
  }
  // Now it is known which step a linked piece is in. The mark itself goes into the history, where no element may be.
  const { bit } = mark;
  delete mark.bit;
  if (bit) mark.k = bit.at ?? 0;
  // Without the picture of the first moment there is nothing to turn into the scene. Once it is on its way there, it goes by itself, also when the page is laid out once more in the meantime.
  if (!root.classList.contains("boot") && !(ok && (waiting || opened)))
    $("first")?.remove();
  root.classList.remove("boot");
  try {
    history.scrollRestoration = "manual";
  } catch {
    /* As above. */
  }
  // After a failure the same button brings the scene back.
  $("plain").hidden = forced.matches || (!ok && !plain && !broken);
  // It says what it does, not what is on.
  $("plain").textContent = plain || broken ? "Back to 3D" : "Text only";
  // On the text page it keeps its place, so that the menu does not move away under the pointer.
  $("snd").hidden = forced.matches || (!ok && !plain);
  if (!ok) {
    root.classList.remove("live");
    root.style.removeProperty("--g");
    root.style.removeProperty("--t");
    gk = tk = "";
    tint.content = paper;
    for (const k in links) links[k].removeAttribute("aria-current");
    $("marks").hidden = true;
    if (live) settleDown();
    knobs(false);
    live = false;
    for (const s of secs) {
      s.copy.removeAttribute("style");
      s.el.style.height = "";
      s.el.classList.remove("on");
      for (const b of s.bits) {
        b.el.removeAttribute("style");
        b.el.classList.remove("now");
        b.now = false;
        b.v = 0;
      }
    }
    if (mark.i || mark.k || begun) jump(mark);
    if (bit?.board && !begun) {
      bit.board.el.scrollIntoView();
      mark = { i: mark.i, k: scrollY - topOf(mark.i), flat: true };
      parked = scrollY;
    }
    whereabouts();
    wide = root.clientWidth;
    begun = true;
    return;
  }
  begun = true;
  yield;
  lengths();
  const was = live;
  live = true;
  goal.b = null;
  jump(mark);
  goal.b = here();
  for (const s of secs) for (const b of s.bits) b.wait = NaN;
  wait(goal.b);
  if (!was) {
    // Open where the visitor is, already built.
    const { s, k } = goal.b;
    goal.s = null;
    hand.c = null;
    enter(s, k);
    survey();
    S.T = goal.T = s.T;
    rows.v = +!!s.rows;
    crew.arrive();
    crew.place();
    last = performance.now();
    finish();
    cancelAnimationFrame(loop);
    loop = requestAnimationFrame(frame);
  } else if (goal.b.s === goal.s) {
    // Another section comes with the next draw(), which also goes there.
    crew.offSign(sign);
    if (!sliding && !S.leg && !S.T && !goal.T) {
      rows.v = +!!goal.s.rows;
      Object.assign(apart, openAs(goal.s));
    }
    sign.set(goal.s.lay, 0, goal.b.k);
    marks(goal.s, goal.b.k, chapter_);
    survey();
    if (crew.ready) {
      crew.clear();
      crew.settle(posesFor(goal.s), sign, FIGS[S.T - 7], blocked(goal.s));
    }
  }
}
const again = (() => {
  let wait = 0;
  return () => {
    clearTimeout(wait);
    wait = setTimeout(mode, 120);
  };
})();
trouble.then = () => {
  if (broken) return;
  broken = true;
  mode();
};
$("plain").onclick = () => {
  plain = broken ? false : !plain;
  broken = false;
  Object.assign(pace, { ms: 16, n: 0, cap: 9, good: 0 });
  keep("plain", plain ? "1" : "0");
  // Where the button folds away with the menu, the keyboard goes on from the button that opens it.
  const folded = getComputedStyle($("menu")).display !== "none";
  menu(false);
  mode();
  if (folded) $("menu").focus({ preventScroll: true });
  // One comes up out of the ground colour, instead of cutting from one to the other.
  if (!still)
    for (const e of live ? [$("c")] : [document.querySelector("main")])
      e.animate({ opacity: [0, 1] }, { duration: 260, easing: "ease-out" });
};
// Everything is laid out for one or the other, so the page starts again, in the same place.
calm.addEventListener?.("change", () => {
  if (printing) return;
  remember();
  location.reload();
});
forced.addEventListener?.("change", mode);
addEventListener("beforeprint", () => {
  if (!live) return;
  printing = true;
  mode();
});
addEventListener("afterprint", () => {
  if (!printing) return;
  printing = false;
  mode();
});
$("c").addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  lost = true;
  mode();
});
$("c").addEventListener("webglcontextrestored", () => {
  lost = false;
  mode();
});
window.test = {
  S,
  pick,
  grid,
  goal,
  data,
  kick,
  crew,
  still,
  secs,
  signs,
  V,
  goalV,
  pop,
  apart,
  intro,
  shake,
  garage,
  kit,
  // The sign a block carries, by the name of its icon.
  sign_: (i) => SIGNS[wish[i] - 64] ?? null,
  part: (fig, tag) => ids.filter((i) => M.tags[fig][i] === tag),
  // How far the new colour of the floor has spread.
  spill: () => U.uSp.value.z,
  // Where the change is that does not pass the gate, from 0 to 1 along the belt.
  belt: () => working("gate", { k: 1 }, mv.phase + mv.crank).u,
  // How far the story of the build has come.
  tale: () => taleAt(goal.s.look, tale.w),
  // The sections in which every robot has a part.
  cast: () => secs.filter((s) => SETS[s.look]?.parts).map((s) => s.el.id),
  failing: () => M.work.gate.findIndex((w) => w && fails(w)),
  turned: () => Math.hypot(dy, dp),
  hand,
  beats: () => beats,
  busy: () => kicked || sliding || !!S.leg,
  name: (t) => name.indexOf(t),
  sign: () => sign,
  mist: () => mist,
  here: () => here().s,
  parked: () => parked,
  // Sections by the name in their address, so the checks do not care about the order.
  ids: () => secs.map((s) => s.el.id),
  id: () => here().s.el.id,
  step: () => here().k,
  // Is the step on screen the one this address leads to?
  shows: (id) => {
    const to = placeOf($(id));
    return goal.b.s.i === to.i && goal.b.k === to.k;
  },
  steps: (id) => secs.find((s) => s.el.id === id).n,
  go: (id, k = 0) => {
    const to = placeOf($(id)),
      b = secs[to.i].steps[to.k + k];
    scrollTo(0, Math.ceil(b.n ? b.from + (b.to - b.from) * 0.3 : 4));
  },
  // Everything the words of the section on screen cover, as [left, top, right, bottom].
  words: () => sign.print(),
  // The row of tools the scroll is at, how far its blocks are out, and which way each of them goes.
  row: () => ({
    n: (kits.get(goal.s) ?? []).indexOf(ledge.row),
    out: ledge.v,
    flag: tour.li?.dataset.t ?? null,
    marked: tour.row?.p.textContent.trim().split(/\s/)[0] ?? null,
    ways: [...(ledge.row?.out ?? [])],
  }),
  kits: () =>
    [...kits].map(([s, rows]) => [
      s.el.id,
      rows.map(({ out }) => [...out.values()]),
    ]),
  // The stacks of the toolkit: whether names fit beside them, which one is open, how much of its names is there and where, how far each has stepped aside, and how far it would for each group.
  leaf: () => ({
    on: flank.on,
    open: racked(),
    there: leaf.v,
    boxes: leaf.boxes,
    steps: [...steps],
    all: flank.on
      ? flank.stacks.map((_, g) => [...flank.steps(g, flank.look(g, spot)).by])
      : [],
  }),
  // How many blocks of the open group can be seen, and how many it has.
  rack: () => [
    [...RACKS[shelf]].filter((i) =>
      [0, 1, 2, 3, 4, 5].some((side) => seen(i, side)),
    ).length,
    RACKS[shelf].size,
  ],
  // The names on the build: what they say, where they stand, and whether their line ends on the right part.
  names: () =>
    posted
      .filter((n) => n.a.classList.contains("on"))
      .map((n) => ({
        text: n.a.textContent,
        spot: n.k,
        box: n.a.getBoundingClientRect().toJSON(),
        right: !!n.end && seen(...n.end),
        // From the middle of the name to its part.
        line:
          n.end && !n.a.classList.contains("stem")
            ? [n.at[0] + n.w / 2, n.at[1] + n.h / 2, ...sideAt(...n.end)]
            : null,
      })),
  // Whether two such lines cross or pass each other so closely that nobody can tell which name belongs to what.
  mixed: (a, b) => cross(a, b) || brush(a, b, 8),
  // Whether those words can be read yet.
  shown: () =>
    goal.b === here() &&
    goal.s.bits.every((b) => (b.on ? b.v > 0.99 : !b.v)) &&
    signs.every((q) => q === sign || !q.show),
  settled: () =>
    here() === goal.b &&
    S.T === goal.T &&
    !kicked &&
    !sliding &&
    !S.leg &&
    // The glass is where it belongs.
    (goal.s.look !== "laptop" || glass === +(goal.b.k === 1)) &&
    // And the story has come as far as the scroll.
    (!PAUSES[goal.s.look] || tale.w === tale.to),
  saved: () => secs[history.state?.place?.i]?.el.id,
  mark: () => mark,
  // How bright the sign's board is on screen.
  light: () => {
    r.render(scene, cam);
    const g = r.getContext(),
      k = r.getPixelRatio(),
      l = goal.s.lay,
      px = new Uint8Array(4);
    g.readPixels(
      (l.x + l.w / 2 - 6) * k,
      (H - l.foot + l.h + l.fit.rise / 2) * k,
      1,
      1,
      g.RGBA,
      g.UNSIGNED_BYTE,
      px,
    );
    return px[0];
  },
  mode: () => ({ live, stack, small, lost, broken }),
  toPx: (a) => toPx(v3.set(...a)),
  // What one picture costs, with its shadows: three.js itself starts to count after those.
  info: () => {
    r.info.autoReset = false;
    r.info.reset();
    r.render(scene, cam);
    r.info.autoReset = true;
    return { ...r.info.render, programs: r.info.programs.length };
  },
};
await pause();
document.fonts.ready.then(async () => {
  await start();
  let was = [root.clientWidth, $("c").clientHeight];
  const changed = () => {
    const now = [root.clientWidth, $("c").clientHeight || was[1]];
    if (live ? sized() : now[0] === was[0] && innerHeight === was[2]) return;
    was = [...now, innerHeight];
    again();
  };
  new ResizeObserver(changed).observe(root);
  // A window that was too short for the scene may be tall enough now. On phones only the address bar comes and goes, and whoever chose the text keeps it.
  addEventListener("resize", () => {
    if (!live && !plain && !broken && matchMedia("(pointer: fine)").matches)
      changed();
  });
  // Text that grows after all, for example through a browser extension, gets a bigger board.
  const grown = new ResizeObserver(() => {
    if (
      live &&
      secs.some((s) =>
        s.bits.some(
          (b) =>
            // The fact that has its moment is taller by design.
            Math.abs(
              b.el.offsetHeight - b.tall[+b.el.classList.contains("big")],
            ) > 2,
        ),
      )
    )
      again();
  });
  for (const s of secs) for (const b of s.bits) grown.observe(b.el);
  // At the very start the blocks are still apart. "open" closes them as soon as there is something to see.
  if (!still && live && S.T === 0 && !goal.s.i && !goal.s.apart) {
    // The first section has just asked for a closed cube, and that would win in the next picture.
    utils.remove(apart);
    apart.all = intro.open;
  }
  if (!live) open();
});
