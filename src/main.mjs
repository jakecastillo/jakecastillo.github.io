import { menu, trouble } from "./page.mjs";
import * as T from "three";
import { animate, createTimeline, stagger, utils } from "animejs";
import { getInstances } from "animejs/adapters/three";
import {
  poseAt,
  legAt,
  directLeg,
  working,
  FALL,
  cl,
  sm,
  out,
} from "./motion.mjs";
import M from "./data/motion.json";
import ROUTES from "./data/direct.json";
import {
  name,
  order,
  FIGS,
  GROUPS,
  stops,
  lin,
  paintOf,
  partsOf,
} from "./blocks.mjs";
import { r, scene, cam, sun, data, tex, U, soft, relight } from "./stage.mjs";
import { Sign, fit, headHeight, park } from "./words.mjs";
import { Crew } from "./crew.mjs";

for (const L of [...M.legs, M.fall0])
  L.fall = new Int16Array(
    Uint8Array.from(atob(L.fall), (c) => c.charCodeAt(0)).buffer,
  );
const calm = matchMedia("(prefers-reduced-motion:reduce)"),
  still = calm.matches,
  $ = (i) => document.getElementById(i),
  root = document.documentElement,
  grid = M.grid,
  LK = M.keyPiece,
  ids = [...Array(64).keys()],
  // Steps of the journey: 0 to 6 are the toolkit, then one per build, then the closing cube.
  ALMOST = 6 + FIGS.length,
  WHOLE = ALMOST + 1;

root.classList.toggle("still", still);

// ---- Every setting: ground, stage colour and radius, build size [width, height, centre], camera turn and tilt, light, lamp, side of the words, board and text colour
const WHITE = "#fffdf8",
  CREAM = "#f8f1e3",
  INK = "#14141a",
  LOOK = {
    hero: {
      g: "#2440e0",
      f: "#3350ef",
      R: 8.4,
      y: 0.62,
      p: 0.3,
      l: ["#fff1da", 2.6, 0.62],
      tall: 0.62,
    },
    cube: {
      g: "#2440e0",
      f: "#3350ef",
      R: 8.4,
      y: 0.7,
      p: 0.3,
      l: ["#fff1da", 2.6, 0.62],
    },
    tools: {
      g: "#f2ece0",
      f: "#e4dac4",
      R: 14,
      y: 0.5,
      p: 0.3,
      l: ["#fff4e4", 2.4, 0.62],
    },
    all: {
      g: "#f2ece0",
      f: "#e4dac4",
      R: 14,
      y: 0.5,
      p: 0.42,
      l: ["#fff4e4", 2.4, 0.62],
    },
    cloud: {
      g: "#ffbf2b",
      f: "#ffd057",
      R: 9.4,
      y: -0.5,
      p: 0.17,
      l: ["#fff4e4", 2.6, 0.62],
    },
    robot: {
      g: "#f6a9c4",
      f: "#fbc3d6",
      R: 9,
      y: 0.42,
      p: 0.17,
      l: ["#fff0dc", 2.5, 0.62],
      right: true,
    },
    lock: {
      g: "#0e4d40",
      f: "#166152",
      R: 9,
      y: 0.42,
      p: 0.2,
      l: ["#ffe6bd", 1.9, 0.46],
      k: ["#6df0b2", 0, 0, 2, 3],
    },
    gate: {
      g: "#c9b8ff",
      f: "#dbd0ff",
      R: 10,
      y: 0.98,
      p: 0.37,
      l: ["#fff4e4", 2.4, 0.6],
      k: ["#6df0b2", 26, 0, 2.4, 0],
      right: true,
    },
    crane: {
      g: "#ef7a63",
      f: "#f79682",
      R: 9.6,
      y: 0.36,
      p: 0.18,
      l: ["#fff4e4", 2.5, 0.62],
    },
    spiral: {
      g: "#8ccbeb",
      f: "#a9dcf5",
      R: 9,
      y: 0.3,
      p: 0.22,
      l: ["#fff4e4", 2.5, 0.62],
      right: true,
    },
    almost: {
      g: "#b2e695",
      f: "#c7eeb0",
      R: 9.4,
      y: 0.7,
      p: 0.32,
      l: ["#fff4e4", 2.5, 0.62],
    },
    camera: {
      g: "#ff7a45",
      f: "#ff925f",
      R: 8.6,
      y: 0.25,
      p: 0.12,
      l: ["#ffe2b8", 2.6, 0.6],
      k: ["#fff6e0", 0, 1, 3, 6],
      right: true,
      close: 1.06,
    },
    arcade: {
      g: "#1d1544",
      f: "#2a1f60",
      R: 8,
      y: -0.35,
      p: 0.1,
      l: ["#b9c2ff", 1.3, 0.36],
      k: ["#7cc4ec", 60, 0, 5.4, 2.6],
    },
    car: {
      g: "#69d3c6",
      f: "#8cdfd5",
      R: 10,
      y: 0.9,
      p: 0.14,
      l: ["#fff4e4", 2.5, 0.62],
      right: true,
      close: 1.06,
    },
    whole: {
      g: "#2440e0",
      f: "#3350ef",
      R: 9.6,
      y: 0.7,
      p: 0.3,
      l: ["#ffc890", 2.7, 0.5],
    },
  };
// The colours of the seven toolkit pieces, the darkest one a little lighter so that letters stand out from it.
const TRIM = GROUPS;
const lum = (h) => {
  const k = new T.Color(h);
  return k.r * 0.2126 + k.g * 0.7152 + k.b * 0.0722;
};
// Cream or ink, whichever reads better there.
const reads = (h) => (lum(h) > 0.18 ? INK : "#fffaf0");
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
  const { b, n, tone, g, x, y, p, see } = el.dataset,
    head = el.querySelector("h1,h2"),
    look = n || (tone && b === "cube" ? tone : b);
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
      g !== undefined
        ? Math.min(6, +g + 1)
        : b === "cube"
          ? 0
          : b === "all"
            ? 6
            : b === "whole"
              ? WHOLE
              : 7 + FIGS.indexOf(b),
    group: g === undefined ? -1 : order[+g],
    turn: y === undefined ? undefined : +y,
    tip: p === undefined ? undefined : +p,
    apart: +(x || 0),
    // How the opening cube comes apart here: "halves", hardware below and software above, "core", what is inside and what surrounds it, or "floors", one block first and then the plan it belongs to.
    see,
    // The last piece has the stage to itself.
    alone: el.dataset.alone !== undefined,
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
    // Where nothing but the heading would stand first, the facts are there at once.
    bare = +(!entries && !bits.some((b) => !b.given && !b.title && !b.label)),
    first = bits.find((b) => b.given && !b.go)?.given - bare;
  if (way === "keep" && facts.length < 2) return false;
  if (/list|rows|lone/.test(way) && !entries) return false;
  s.slim = way === "rows";
  s.focus =
    (way === "focus" || way === "one") &&
    facts.length > 1 &&
    bits.some((b) => b.lead);
  if (way === "focus" && (!s.focus || entries)) return false;
  if (way === "one" && entries) return false;
  if (!early && Number.isNaN(first)) return false;
  for (const b of boards) b.turn = -1;
  for (const b of bits) {
    const g = Math.max(0, b.given - bare),
      own = Math.max(0, g - 1),
      entry = b.board?.entry,
      fact = facts.includes(b);
    b.at = early ? (b.only || b.late ? own : 0) : g;
    b.to_ = b.only ? b.at : Infinity;
    if (way === "keep" && fact) b.at = b.to_ = own;
    if ((way === "list" || way === "rows") && !b.only) b.at = 0;
    if (way === "rows" && entry && b.when) b.at = b.to_ = entry.given;
    if (way === "lone" && entry) b.at = b.to_ = entry.given;
    if (/swap|focus/.test(way) && (fact || (entry && !b.only))) b.at = first;
    if (way === "swap" && entries && b.head) b.at = first;
    if (!early && !g && !b.board && !b.title && !b.label) b.to_ = first - 1;
    if (way === "one" && g && !b.head && !b.go)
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
        hue: b.entry ? null : lin(b.hot),
      };
  return true;
}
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
    const air = (b) => (s.slim && b.entry && k !== b.entry.given ? 6 : 11),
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
        y += was ? (was.head ? 8 : was.board ? 9 : 16) : 14;
        at.push((open = { of: b.board, x: 0, y, h: 0 }));
        y += air(b.board);
      } else if (b.board) y += 2;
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
// Measures every sign for this screen. Returns false when some message cannot fit, and the page then stays plain.
function measure() {
  W = root.clientWidth;
  H = $("c").clientHeight;
  small = W <= 760;
  stack = small || (W < 1100 && H > W * 1.15);
  // Up to this width the topics and the menu have a bar at the bottom. Below the words the build ends above it anyway.
  bar = W <= 1100 ? 44 : 0;
  safe = (at.offsetHeight || H) - (stack ? 0 : bar);
  grain = devicePixelRatio;
  r.setPixelRatio(sharpness());
  r.setSize(W, H, false);
  cam.aspect = W / H;
  crew.big = small ? 1.28 : 1.06;
  crew.small = small;
  // From 1600 px on, the words grow with the window too.
  const roomy = cl((W - 1600) / 960),
    top = small ? 60 : H > 760 ? 106 : 92,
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
  for (const s of secs) {
    const hero = s.i === 0,
      dark = lum(s.c.g) < 0.2,
      w = Math.round(
        hero && !stack ? cl(W * 0.42, 330, 640 + roomy * 160) : col,
      ),
      label = s.bits.find((b) => b.label),
      last = s.head.textContent.trim().split(/\s+/).at(-1),
      most = small
        ? hero
          ? 60
          : 46
        : hero
          ? 80 + roomy * 26
          : stack
            ? 72
            : s.T === WHOLE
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
          b.label || b.title ? "auto" : w - (b.board ? 2 * PAD : 0) + "px";
      for (const b of s.bits) b.el.classList.remove("big");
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
      s.bits.some((b) => b.lead) &&
      s.boards.filter((b) => !b.entry && b.lit).length > 1;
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
          [0.24, 26, s.boards.some((b) => b.entry) ? ["swap"] : [], [1, 0.94]],
          [0.3, 26, any, [1, 0.94]],
          [0.25, 24, any, [1, 0.94, 0.88]],
          [0.19, 24, any, [1, 0.94, 0.88]],
        ]
      : [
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
            room = stack ? safe - top - safe * share : safe - top - 40,
            f = fit(
              s.parts,
              w + (stack ? 0 : 20),
              Math.max(
                20,
                Math.min(
                  room - deep - tall - 8,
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
          // The topic stands on the plank, clear of the tails of the letters above it.
          f.rise =
            tall +
            (/[gjpqy,]/.test(last) ? f.size * 0.21 : tall ? 4 : f.size * 0.12);
          found = { rem, way, flow, depth, f, h };
        }
      if (found) break;
    }
    if (!found) return false;
    const { rem, way, flow, depth, f, h } = found;
    timing(s, way);
    heights(rem);
    s.copy.style.fontSize = `calc(var(--fs) * ${rem})`;
    if (label)
      for (const at of flow)
        at.push({ of: label, x: 0, y: -h.get(label) - 4, h: h.get(label) });
    const trim =
        TRIM[s.group] ??
        // The letters hang over its edge here and there, so it has to stand out from them.
        (dark
          ? mix(s.c.g, "#000000", 0.55)
          : s.look === "tools"
            ? WHITE
            : CREAM),
      // A heading of several lines has been read after the first step. Then it gets small, and what it said last is large.
      less =
        s.n > 1 && f.lines.length > 1 && !hero
          ? Math.max(0.6, Math.min(1, 25 / f.size))
          : 1,
      // On phones the words move up into the room it leaves.
      shift = stack ? (headHeight(f) - f.rise) * (1 - less) : 0,
      total =
        headHeight(f) +
        Math.max(...depth.map((d, k) => (k ? d - shift : d)), 0);
    s.lay = {
      w,
      h: total - headHeight(f),
      less,
      shift,
      // The lower edge of the menu.
      head: small ? 0 : 50,
      // 0: the heading in full, 1: small.
      small: 0,
      get foot() {
        return this.base - this.shift * this.small;
      },
      fit: f,
      total,
      bits: s.bits,
      boards: s.boards,
      focus: s.focus,
      flow,
      top,
      ink: dark ? "#fffaf0" : INK,
      side: mix(s.c.g, dark ? "#ffffff" : "#000000", dark ? 0.3 : 0.45),
      night: s.look === "arcade",
      // How far the plank and its posts reach past the words.
      out: small ? side : 26,
      // A landing at the end of the plank next to the build. Robots get on there.
      bay: stack ? 0 : cl(W * 0.045, 52, 88),
      inner: s.c.right ? -1 : 1,
      // On phones the header is right above, so letters drop in from just over their line.
      fall: small ? 26 : 260,
      trim,
    };
    for (const b of s.bits) b.tall = [h.get(b), h.big.get(b)];
    // Facts lie flat in a lighter shade of the ground until it is their turn.
    for (const b of s.boards) {
      // Only the present fact has a board. The others are written on the ground.
      b.quiet = !!b.lit && !b.entry;
      b.cold = b.quiet ? s.c.g : b.paint;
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
    const l = s.lay,
      kin = secs.filter((q) => q.T === s.T && q.look === s.look),
      total = Math.max(...kin.map((q) => q.lay.total));
    if (stack) {
      const y0 = top + total + 10,
        // The marks of the chapter stand at the bottom edge.
        y1 = safe - 34;
      s.view = [0.5, (y0 + y1 - 14) / 2 / H, 0.9, (y1 - y0 - 20) / H];
      l.x = W / 2;
      l.base = top + l.total;
    } else {
      const wide = Math.max(l.w + l.out + l.bay, ...l.fit.w),
        left = !s.c.right,
        x0 = left ? side + wide + 14 : 30,
        x1 = left ? W - 30 : W - side - wide - 14;
      s.view = [
        (x0 + x1) / 2 / W,
        (safe + 20) / 2 / H,
        ((x1 - x0) / W) * 0.92,
        (safe - 224) / H,
      ];
      l.x = left ? side + l.w / 2 : W - side - l.w / 2;
      l.base = Math.min(safe - 28, (safe + top + l.total) / 2 + 6);
    }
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
    halves: 0,
    core: 0,
    floors: 0,
    get v() {
      return Math.max(this.all, this.halves, this.core, this.floors);
    },
  },
  // How far the other pieces have stepped back from the last one.
  aside = { v: 0 },
  // What the scroll position turns directly: the stage, and how far through its chapter the visitor is.
  hand = { y: 0, u: 0, c: null },
  // How far each block has stepped back in favour of the part the words are about.
  dim = new Float32Array(64),
  // How much of the colour of the board a block has taken on.
  tone = new Float32Array(64),
  V = { y: 0.7, p: 0.3, d: 60, cx: 0.5, cy: 0.5, tx: 0, ty: 2, tz: 0 },
  goalV = { ...V },
  intro = { d: still ? 1 : 1.35, y: still ? 0 : -1.1 };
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
  down = null,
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
  $("snd").setAttribute("aria-pressed", sound);
  if (sound) knock(1);
};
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

r.localClippingEnabled = true;
const crew = new Crew({
    scene,
    still,
    ring,
    puff,
    knock,
    jolt,
    time: () => time,
    glow: (i) => animate(fx[i], { gl: [0.9, 0], sq: [0.88, 1], duration: 520 }),
    tap: (p) => wave(nearest(p), 0.4, 26),
  }),
  signs = [new Sign(scene, still), new Sign(scene, still)];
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
  FAST = 1.35,
  // From here on the rubble hardly moves any more.
  CALM = FALL * 0.84,
  // Between two topics of one chapter everything goes quicker: the full collapse belongs to a new chapter.
  chapterAt = (T) => {
    const id = secs.find((s) => Math.round(s.T) === Math.round(T))?.el.id;
    return Object.keys(TOPICS).find((c) =>
      TOPICS[c].some((t) => t.indexOf(id) > 0),
    );
  },
  haste = (l) =>
    !l.kick && chapterAt(l.A) && chapterAt(l.A) === chapterAt(l.B) ? 1.55 : 1,
  mv = { amt: 1, phase: 0, crank: 0 };
let kicked = false,
  // The section whose build should fall as soon as it stands.
  asked = null,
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
  // The padlock shuts, and the yellow piece goes back into the cube.
  for (const [v, t] of [
    [lift, 200],
    [drop, 120],
    [pop, 230],
  ])
    if (v.v > 0.001) {
      ms = Math.max(ms, t + 10);
      animate(v, { v: 0, duration: t, ease: "inQuad" });
    }
  if (apart.v > 0.001) {
    ms = 240;
    animate(apart, { ...openAs(null), duration: 230, ease: "inQuad" });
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
// Every piece but the last can step back, straight away from the middle.
const BACK = GROUPS.map((_, g) => {
  const at = ids.filter((i) => grid[i] === g).map((i) => poseAt(M, 6, i)[0]),
    x = at.reduce((s, p) => s + p[0], 0),
    z = at.reduce((s, p) => s + p[2], 0),
    l = Math.hypot(x, z);
  return g === M.last ? null : [(x / l) * 12, (z / l) * 12];
});
const stepBack = (p, i, T, v) => {
  const to = v > 0 && T > 5.5 && T <= 6 && BACK[grid[i]];
  if (!to) return;
  const k = v * sm((T - 5.5) * 2);
  p[0] += to[0] * k;
  p[2] += to[1] * k;
};
const posesAt = (T, v) => {
  const all = poses(T);
  all.forEach(([p], i) => stepBack(p, i, T, v));
  return all;
};
// Opens the cube: every block away from every other, or the upper half from the lower one.
// Every way only takes blocks further from each other, so while one follows another nothing can touch.
const spread = (p, { all, halves, core, floors }) => {
  const [x, y, z] = p,
    // The eight blocks in the middle rise with the shell around them, but stay together.
    inner = Math.max(Math.abs(x), Math.abs(y - 2), Math.abs(z)) < 1;
  p[0] += x * (all + (inner ? 0 : core));
  p[2] += z * (all + (inner ? 0 : core));
  p[1] +=
    (y - 0.5) * (all + floors) +
    (inner ? 1.5 : y - 0.5) * core +
    (y > 2 ? halves * 4.4 : 0);
};
// How far the blocks move apart where constraints are told from assumptions.
const SORT = 0.16;
// The amounts for a section, or for the closed cube.
const openAs = (s) => {
  const to = { all: 0, halves: 0, core: 0, floors: 0 };
  if (s?.apart) to[s.see || "all"] = s.apart;
  return to;
};
// What the robots have to walk around in a section: an opened cube takes more room.
const posesFor = (s) => {
  const all = posesAt(Math.round(s.T), +s.alone);
  if (s.apart) for (const [p] of all) spread(p, openAs(s));
  // This one opens at its first step, and the camera keeps the room for that.
  if (s.el.id === "person")
    for (const [p] of all) spread(p, { ...openAs(null), all: SORT });
  return all;
};
function route(A, B) {
  if (B === A + 1 && A > 5) return { L: M.legs[A - 6] };
  return (DL[A + "-" + B] ||= (() => {
    const R = ROUTES[A + "-" + B],
      inv = [];
    R.perm.forEach((j, i) => (inv[j] = i));
    return {
      L: directLeg(A ? M.legs[A - 6] : M.fall0, poses(B), R),
      inv,
      perm: R.perm,
    };
  })());
}
const dest = (A) => {
  const t = goal.T;
  return t < 7 ? (A === 0 || A === 6 ? A : t < 4 ? 0 : 6) : Math.min(t, ALMOST);
};
const slide = (t, ms, ease = "linear", v = aside.v) => {
  sliding = true;
  const a = S.T,
    b = aside.v,
    way = { u: 0 };
  crew.ready = false;
  if (!still)
    crew.plan((u) => posesAt(a + (t - a) * u, b + (v - b) * u), ms / 1000, {
      from: a,
      to: t,
    });
  crew.track = () => way.u;
  run = animate(way, {
    u: 1,
    duration: ms,
    ease,
    onUpdate: () => {
      S.T = a + (t - a) * way.u;
      aside.v = b + (v - b) * way.u;
    },
    onComplete: () => {
      S.T = t;
      aside.v = t > 5.5 ? v : 0;
      sliding = false;
      next();
    },
  });
};
function next() {
  const a = S.T,
    t = goal.T,
    v = t === 6 ? +goal.s.alone : 0,
    // The same pieces, but the others have to step back or come closer.
    step = a === 6 && t >= 6 && Math.abs(aside.v - v) > 0.001;
  if (a === t && !step) {
    finish();
    return;
  }
  // Blocks that are out go back to their places before the build as a whole starts to move.
  if (a <= 6 ? t <= 6 : a >= ALMOST) {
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
  if (step) {
    slide(6, t > 6 ? 420 : 900, "inOut(2)", v);
    return;
  }
  if (a <= 6 && t <= 6) {
    const d = Math.abs(t - a);
    slide(
      t,
      d <= 1.01 ? Math.max(420, 1500 * d) : Math.min(2400, 900 + 420 * d),
      d <= 1.01 ? "linear" : "inOut(1.5)",
      t === 6 ? v : aside.v,
    );
    return;
  }
  if (a > 0 && a < 6) {
    const e = a < 3 ? 0 : 6;
    slide(e, 260 + 130 * Math.abs(e - a), "inOut(1.5)");
    return;
  }
  if (a >= ALMOST && t >= ALMOST) {
    slide(t, 1500 * Math.abs(t - a) + 200, "inOut(1.6)");
    return;
  }
  if (a > ALMOST && a < WHOLE) {
    slide(WHOLE, 650 * (WHOLE - a) + 60, "inOut(1.6)");
    return;
  }
  // From here the finished cube, or one that is a single piece short, becomes the opening cube again.
  if (a === ALMOST) {
    slide(WHOLE, 700, "inOut(1.6)");
    return;
  }
  if (a === WHOLE) {
    sliding = true;
    crew.stomp();
    let done = 0;
    animate(fx, {
      sq: 0.2,
      duration: 130,
      ease: "inQuad",
      onComplete: () => {
        if (done++) return;
        // Switched to the plain page in the meantime.
        if (!sliding) {
          for (const f of fx) f.sq = 1;
          return;
        }
        S.T = 0;
        sliding = false;
        animate(fx, { sq: 1, duration: 260, ease: "outBack" });
        next();
      },
    });
    return;
  }
  S.f = 0;
  const hold = stand();
  crew.stomp();
  S.leg = {
    A: a,
    B: dest(a),
    rate: RISE,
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
    if (B === l.A) {
      S.f -= q * 1.5;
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
    S.f += q * (S.f > CALM ? 2.8 : FAST) * haste(l);
    if (S.f >= FALL) {
      if (clock - goalAt < 0.32) S.f = FALL - 1e-5;
      else gather(l);
    }
  } /* still scrolling past sections: the rubble waits */
  else {
    l.rate +=
      ((B === l.B ? RISE * haste(l) : 2.6) - l.rate) * (1 - Math.exp(-dt * 8));
    S.f += q * l.rate;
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
      crew.land(m);
      m.job = crew.walk(m, ...crew.home(m), { pace: 5 });
    }
  // On the way to another topic nobody waits for the robots: whoever is not there in time leaves its block to the others.
  l.hold = !crew.loads.size ? 1e-4 : l.kick ? 0.6 : haste(l) > 1 ? 0.06 : 0.16;
}
// The rest of the rubble lifts, while the robots carry theirs out of the way. They put them in last.
function rise(l) {
  for (const o of [...crew.loads.values()])
    if (!o.up && o.by) {
      // Already half-way up: it joins the others from there.
      o.live = inPlan(o.traj);
      crew.toss(o);
    } else if (!o.up) {
      crew.loads.delete(o.traj);
      o.m.load = null;
    }
  // Whoever stands right under blocks that are about to lift tosses its own in among them.
  const secs = l.kick ? 1.5 : (LEG * (1 - FALL)) / 1000 / RISE / haste(l);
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
      o.live = inPlan(o.traj);
      crew.toss(o);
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
  crew.plan((u) => film[Math.round(u * N)], secs, { wishes });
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
  if (still || (!l.kick && (l.B < 7 || l.B >= ALMOST))) return [];
  const work = M.work[FIGS[(l.kick ? l.A : l.B) - 7]] || [],
    out = [],
    eye = [Math.sin(goalV.y), 0.3, Math.cos(goalV.y)],
    high = 0.62 + 0.98 * crew.big,
    // The first moments of the lift. A block held up must not be in the way of that.
    start = early
      ? []
      : Array.from({ length: 7 }, (_, k) =>
          way(l)((k * 0.035 * 1000 * RISE * haste(l)) / LEG / (1 - FALL)),
        ),
    solid = crew.floor(rubble, 0.64 + 0.42 * crew.big),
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
const inPlan = (traj) => () => S.leg && legAt(S.leg.L, traj, S.f);
function travel(t) {
  goal.T = t;
  goalAt = clock;
  show?.pause();
  show = null;
  if (still) {
    S.T = t;
    pop.v = 0;
    aside.v = +goal.s.alone;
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
      o.live = inPlan(o.traj);
    }
    crew.recall();
    // The words are new, so the robots plan their way through the rest of the fall again.
    const f0 = S.f,
      left = ((FALL - f0) * LEG) / 1000;
    if (left > 0.35) {
      crew.plan(flight(S.leg.L, f0, FALL), left);
      crew.track = () => (S.f - f0) / (FALL - f0);
    }
    return;
  }
  if (S.leg || (sliding && S.T === WHOLE)) return;
  if (sliding) {
    run?.pause();
    sliding = false;
  }
  next();
}
// Click a finished build: the robots stomp, it falls over for real, and they help it back up.
function kick() {
  if (still || S.leg || sliding || S.T !== goal.T || S.T < 7 || S.T >= ALMOST)
    return false;
  kicked = true;
  asked = null;
  show?.pause();
  show = null;
  const t = S.T,
    hold = stand();
  crew.stomp();
  S.f = 0;
  S.leg = {
    A: t,
    B: t + 1,
    rate: 1,
    wait: Math.max(0.3, hold / 1000),
    L: M.legs[t - 6],
    kick: () => {
      const l = S.leg;
      // Down, a moment to pick things up, and up again.
      l.kick = () => {
        l.kick = () => {};
        run = animate(S, {
          f: 0,
          duration: 1500,
          ease: "inOut(2.2)",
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
// The visitor closes the padlock: it comes down while the first principle is read, and shuts with the second.
function clasp() {
  const last = goal.s.n - 1,
    b = goal.s.steps[last],
    a = goal.s.steps[last - 1];
  if (!a || still) return;
  const want = 1.05 * (1 - cl((scrollY - a.from) / (b.from - a.from)));
  lift.v += (want - lift.v) * 0.3;
  const closed = goal.b.k === last && lift.v < 0.06;
  if (closed && !shut.on) {
    shut.on = true;
    lift.v = 0;
    knock(1.4, 0.55);
    jolt(0.24);
    ring(0, 0, 1, 20);
    wave([0.5, 0.35, 1], 0.7, 34);
    animate(lamp, { intensity: [70, 7], duration: 900, ease: "outQuad" });
    animate(shut, { v: 1, duration: 260 });
  } else if (!closed && shut.on && goal.b.k < last) {
    shut.on = false;
    animate(shut, { v: 0, duration: 200 });
  }
}
function finish() {
  settled = time;
  const t = Math.round(S.T),
    s = goal.s,
    c = s.c,
    fig = FIGS[t - 7];
  crew.arrive();
  survey();
  crew.fixed = M.work[fig];
  crew.hands = !!s.apart;
  crew.settle(posesFor(s), sign, fig);
  if (still) return;
  if (s.apart) animate(apart, { ...openAs(s), duration: 900, ease: "outExpo" });
  if (c.k && c.k[1]) animate(lamp, { intensity: c.k[1], duration: 700 });
  if (t < 7) {
    wave("center", 0.3, 26);
    return;
  }
  if (asked === s && kick()) return;
  ring(0, 0, 1, 18);
  for (let i = 0; i < 5; i++)
    puff(Math.cos(i * 1.256) * 3, Math.sin(i * 1.256) * 3, 5, 1.2);
  jolt(0.16);
  knock(1, 0.7);
  if (fig === "lock") {
    shut.v = 0;
    shut.on = false;
  } else {
    if (!crew.loads.size)
      animate(drop, { v: [0.22, 0], duration: 520, ease: "outBounce" });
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
let entered = 0;
function enter(s, k = 0) {
  const old = goal.s,
    c = s.c,
    dur = still ? 1 : 1100;
  goal.s = s;
  entered = time;
  crew.sign = null;
  asked = null;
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
  marks(s, k, here_);
  dust.material.color.set(c.g).multiplyScalar(lum(c.g) < 0.2 ? 1.6 : 0.8);
  if (old?.c !== c) {
    animate(sun, { color: c.l[0], intensity: c.l[1], duration: dur });
    animate(scene, { environmentIntensity: c.l[2], duration: dur });
    const s3 = (h) => {
      const n = parseInt(h.slice(1), 16);
      return {
        x: (n >> 16) / 255,
        y: ((n >> 8) & 255) / 255,
        z: (n & 255) / 255,
      };
    };
    for (const [u, h] of [
      [U.uFl, c.f],
      [U.uBg, c.g],
    ])
      animate(u.value, {
        ...s3(h),
        duration: still || !old ? 1 : 420,
        ease: "inOutSine",
      });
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
  crew.hands = !!s.apart;
  if (s.apart) crew.recall();
  if (still) Object.assign(apart, openAs(s));
  else if (s.T === 0 && S.T === 0 && !S.leg && !sliding)
    animate(apart, { ...openAs(s), duration: 900, ease: "outExpo" });
}
// The topics of a chapter, with the sections that belong to each. All names are words of the page.
const TOPICS = {
  about: [
    ["Beyond the screen", "about"],
    ["A computer engineer", "background"],
    ["From implementation to architecture", "experience"],
  ],
  work: [
    ["Experience in practice", "work"],
    ["Architecture", "existing", "architecture"],
    ["AI & apps", "ai", "ai-work"],
    ["Security", "security"],
    ["Delivery", "delivery"],
    ["Leadership", "leadership", "lead-work"],
  ],
  history: [
    ["Work history", "history"],
    ["Technical foundations", "credentials"],
  ],
  skills: secs
    .filter((s) => /^(skills|toolkit)/.test(s.el.id))
    .map((s) => [
      s.i && s.el.id === "skills"
        ? "Tools I work with"
        : s.head.textContent.trim().replace(/\s+/g, " ").replace(/\.$/, ""),
      s.el.id,
    ]),
  approach: [
    ["About me", "approach", "person"],
    ["Photography", "away"],
    ["Video games", "games"],
    ["Cars", "cars"],
  ],
};
let marked = "";
// A small block for every topic of this chapter. The present one is filled, says its name and shows its steps.
function marks(s, k, chapter) {
  const box = $("marks"),
    list = TOPICS[chapter];
  box.hidden = !list;
  if (!list) {
    marked = "";
    return;
  }
  if (marked !== chapter) {
    marked = chapter;
    box.replaceChildren(
      ...list.map(([name, id]) => {
        const a = document.createElement("a"),
          t = document.createElement("span");
        a.href = "#" + id;
        t.textContent = name;
        const chip = document.createElement("i"),
          g = secs.find((q) => q.el.id === id).group;
        // In the toolkit the squares have the colours of the pieces, so this row explains the cube.
        if (g >= 0) {
          chip.style.background = TRIM[g] ?? WHITE;
          a.className = "of";
        }
        a.append(chip, t);
        return a;
      }),
    );
  }
  list.forEach(([, ...ids], n) => {
    const a = box.children[n],
      on = ids.includes(s.el.id);
    if (on) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
    a.querySelector("b")?.remove();
    if (!on) return;
    const own = ids.map((id) => secs.find((q) => q.el.id === id)),
      all = own.reduce((m, q) => m + q.n, 0);
    if (all < 2) return;
    const b = document.createElement("b");
    b.setAttribute("aria-hidden", "true");
    b.append(...Array.from({ length: all }, () => document.createElement("i")));
    b.dataset.from = own.slice(0, own.indexOf(s)).reduce((m, q) => m + q.n, 0);
    a.append(b);
  });
  ticks(k);
  // On phones the row is longer than the screen: the present topic comes to the middle.
  const a = box.querySelector("[aria-current]");
  if (a)
    box.scrollTo({
      // It stands at the start of the row, so the next one is there in full.
      left: a.offsetLeft - 16,
      behavior: still ? "instant" : "smooth",
    });
}
function ticks(k) {
  const b = $("marks").querySelector("b");
  if (b)
    [...b.children].forEach((e, n) =>
      e.classList.toggle("on", n <= +b.dataset.from + k),
    );
}
const PART = {
  architecture: "work",
  ai: "work",
  security: "work",
  delivery: "work",
  leadership: "work",
  "ai-work": "work",
  "lead-work": "work",
  beginning: "history",
  credentials: "history",
  experience: "about",
  background: "about",
  away: "approach",
  person: "approach",
};
const links = Object.fromEntries(
  [...document.querySelectorAll("nav a")].map((a) => [a.hash.slice(1), a]),
);
// How much of the page has been seen: a line under every chapter that fills, and on phones one line for all of it.
let spans = null,
  shown_ = "";
function progress() {
  if (!spans) {
    const first = Object.keys(links)
      .map((id) => [id, secs.find((s) => s.el.id === id)?.top])
      .filter(([, y]) => y !== undefined)
      .sort((a, b) => a[1] - b[1]);
    spans = first.map(([id, y], n) => [
      id,
      y,
      first[n + 1]?.[1] ?? secs.at(-1).end,
    ]);
  }
  const part = (a, b) =>
      Math.round(cl((scrollY - a) / (b - a), 0, 1) * 200) / 200,
    now = spans.map(([, a, b]) => part(a, b)),
    all = part(0, secs.at(-1).top),
    key = now.join() + all;
  if (key === shown_) return;
  shown_ = key;
  spans.forEach(([id], n) => links[id].classList.toggle("done", now[n] === 1));
  document.querySelector("header").style.setProperty("--far", all);
}
// The ground and the words over it change together: they flip between white and ink at the moment both read equally well.
let gk = "";
const tint = document.querySelector("meta[name=theme-color]"),
  paper = tint.content;
function ground() {
  const g = U.uBg.value,
    n = [g.x, g.y, g.z].map((v) => Math.round(v * 255)).join(" ");
  if (n === gk) return;
  gk = n;
  tint.content = `rgb(${n})`;
  const f = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
    L = 0.2126 * f(g.x) + 0.7152 * f(g.y) + 0.0722 * f(g.z);
  root.style.setProperty("--g", `rgb(${n})`);
  root.style.setProperty(
    "--t",
    1.05 / (L + 0.05) > (L + 0.05) / 0.057 ? "#fff" : INK,
  );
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
// Finds the place in the scene whose picture is exactly where the layout wants the sign. Beside the build it stands on the floor; above the build it hangs on posts just behind it.
function placeSign(sg, v, turn = 0, tip = 0, l = sg.lay) {
  ndc.set((l.x / W) * 2 - 1, 1 - (l.foot / H) * 2);
  ray.setFromCamera(ndc, cam);
  const { origin: o, direction: d } = ray.ray,
    yaw = v.y + turn,
    lean = cl(v.p + tip, 0.04, 1.35),
    ax = Math.sin(yaw),
    az = Math.cos(yaw);
  let t = -o.y / d.y,
    up = 0;
  if (stack) {
    const back = 5,
      t2 =
        ((v.tx - ax * back - o.x) * ax + (v.tz - az * back - o.z) * az) /
        (d.x * ax + d.z * az);
    if (d.y >= 0 || t > t2) {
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
    up: Math.max(0, up),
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
// Points the camera so that the build exactly fills the part of the screen the words leave free.
function frameFor(
  s,
  turn = null,
  // The map of all pieces fills an upright screen better from higher up.
  tip = (s.tip ?? s.c.p) + (stack && s.T === 6 && s.group < 0 ? 0.3 : 0),
  room = s.room ?? 1,
) {
  const [cx0, cy0, w0, h0] = s.view,
    // Some builds come so near that they run off the outer side of the screen. The words keep their distance.
    near = (stack ? s.c.close : s.c.near) ?? 1,
    fw = w0 * room * near,
    fh = h0 * room * near,
    cx = stack ? cx0 : cx0 + ((s.c.right ? -1 : 1) * (fw - w0)) / 2,
    cy = cy0 - (s.c.lift ?? 0) * (stack ? 0.5 : 1),
    all = posesFor(s).map(([p]) => p);
  // In the toolkit the piece in question leads, with whatever is left of the cube behind it.
  const show =
      s.group < 0 || s.whole
        ? all
        : all.filter(
            (p, i) =>
              grid[i] === s.group ||
              Math.max(Math.abs(p[0]), Math.abs(p[2])) < 2,
          ),
    lead = s.group < 0 ? show : all.filter((_, i) => grid[i] === s.group),
    mid = [0, 1, 2].map((a) => {
      const v = (s.whole ? all : lead).map((p) => p[a]);
      return (Math.min(...v) + Math.max(...v)) / 2;
    });
  if (turn === null && s.group >= 0 && s.yaw === undefined) {
    Object.assign(s, outlook(s, mid, all));
    return frameFor(s);
  }
  let y = turn ?? (s.group < 0 ? (s.turn ?? s.c.y) : s.yaw);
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
    pose(v);
    let l = 1e9,
      t = 1e9,
      R = -1e9,
      b = -1e9;
    for (const p of show) {
      const [x, q] = toPx(v3.set(...p)),
        e = (0.78 * H) / (FOV * cam.position.distanceTo(v3.set(...p)));
      l = Math.min(l, x - e);
      R = Math.max(R, x + e);
      t = Math.min(t, q - e);
      b = Math.max(b, q + e);
    }
    // The shackle rises before the lock shuts.
    if (s.look === "lock") t -= (0.95 * H) / (FOV * v.d);
    // The robots need some floor in front of the build.
    if (s.group < 0) {
      const near = stack ? 4.4 : 5.6,
        [, q] = toPx(
          v3.set(mid[0] + Math.sin(y) * near, 0, mid[2] + Math.cos(y) * near),
        );
      b = Math.max(b, q);
    }
    v.d *= Math.max((R - l) / (fw * W), (b - t) / (fh * H));
    v.cx += cx - (l + R) / 2 / W;
    v.cy += cy - (t + b) / 2 / H;
    // Not under the menu, though.
    if (near > 1 && !stack && k === 6) {
      pose(v);
      const high = Math.min(
        ...show.map((p) => {
          const far = cam.position.distanceTo(v3.set(...p));
          return toPx(v3)[1] - (0.6 * H) / (FOV * far);
        }),
      );
      v.cy += Math.max(0, 92 - high) / H;
    }
  }
  return v;
}
// Around the toolkit pieces, look from wherever neither the sign nor other pieces get in the way.
function outlook(s, mid, all) {
  const a = Math.atan2(mid[0], mid[2]),
    { x: lx, foot: lf, total, w, fit: f, out, bay, inner } = s.lay,
    x0 = lx - w / 2 - out - (inner < 0 ? bay : 0) - 8,
    x1 = lx - w / 2 + Math.max(w + out + (inner > 0 ? bay : 0), ...f.w) + 8;
  let best = null,
    cost = 1e9;
  // First close to the piece itself, then, if something always gets cut off, with every piece in the picture.
  for (let n = 0; n < 384; n++) {
    s.whole = n > 191;
    // The others have stepped back from the last piece on purpose.
    if (s.whole && s.alone) break;
    const k = (n % 192) >> 3,
      o = ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 12,
      // Seen from lower down, the pieces far behind stay below the menu.
      tip = n & 1 ? 0.44 : 0.3,
      room = [1, 0.84, 0.7, 0.58][(n >> 1) & 3],
      v = frameFor(s, a + o, tip, room);
    pose(v);
    const g = placeSign(signs[0], v, 0, 0, s.lay),
      own = [],
      rest = [];
    let q =
      Math.abs(o) * 0.5 +
      v.d * 0.05 +
      (n & 1) * 0.3 +
      (1 - room) * 1.6 +
      (s.whole ? 3 : 0);
    all.forEach((p, i) => {
      const deep = (p[0] - g.x) * g.nx + (p[2] - g.z) * g.nz,
        side = (p[0] - g.x) * g.nz - (p[2] - g.z) * g.nx,
        far = cam.position.distanceTo(v3.set(...p)),
        [x, y] = toPx(v3.set(...p)),
        e = (0.6 * H) / (FOV * far);
      if (Math.abs(deep) < 1.2 && Math.abs(side) < g.half + 0.8) q += 9;
      if (
        x + e > x0 &&
        x - e < x1 &&
        y - e < lf + 10 &&
        y + e > lf - total - 20
      )
        q += 6;
      // The names of all topics take two lines there.
      if (y - e < (stack ? 70 : 122) && x > 0 && x < W) q += 1.4;
      // Whole pieces are in the picture or out of it, never cut by the edge.
      if (y + e > 0 && y - e < H)
        for (const edge of [0, W])
          if (Math.abs(x - edge) < e)
            q += grid[i] === s.group ? 5 : s.alone ? 6 : stack ? 1.8 : 0.9;
      (grid[i] === s.group ? own : rest).push([x, y, e, far]);
    });
    // The piece in question is the subject: large, and nothing that is still left over looks larger.
    const size = own.reduce((m, o) => m + o[2], 0) / own.length,
      others = rest.filter(([x, y]) => x > 0 && x < W && y > 0 && y < H);
    q += Math.max(0, 0.05 - size / H) * (stack ? 90 : 900);
    q += others.filter((o) => o[2] > size * 1.06).length * 0.12;
    // Nothing should stand in front of the piece itself.
    for (const m of own)
      if (
        rest.some(
          (z) =>
            z[3] < m[3] - 0.5 && Math.hypot(z[0] - m[0], z[1] - m[1]) < z[2],
        )
      )
        q += 1.2;
    if (q < cost) {
      cost = q;
      best = { yaw: a + o, tip, room, whole: s.whole };
    }
  }
  return best;
}
// While one part is meant, the camera leans towards it, as far as the whole build stays in the picture and off the words.
function lean(s, k, v) {
  const part = s.T > 6 && s.lit?.[k]?.has;
  if (!part?.size || part.size > 48) return v;
  const all = posesFor(s).map(([p]) => p),
    own = all.filter((_, i) => part.has(i)),
    c = [0, 1, 2].map((a) => own.reduce((m, p) => m + p[a], 0) / own.length),
    [cx, cy, w, h] = s.view,
    x0 = (cx - w * 0.53) * W,
    x1 = (cx + w * 0.53) * W,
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
        b = -1e9;
      for (const p of all) {
        const [x, y] = toPx(v3.set(...p)),
          e = (0.72 * H) / (FOV * cam.position.distanceTo(v3.set(...p)));
        l = Math.min(l, x - e);
        r = Math.max(r, x + e);
        t = Math.min(t, y - e);
        b = Math.max(b, y + e);
      }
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
// Tells the robots what the settled view will look like.
function survey() {
  const s = goal.s;
  Object.assign(goalV, lean(s, goal.b?.k ?? 0, frameFor(s)));
  // As it will look in the middle of this step.
  const c = s.chapter,
    b = goal.b ?? s.steps[0],
    turn = still ? 0 : turnAt(c, (b.from + b.to) / 2);
  pose(goalV, turn);
  const seen_ = s.lay.small;
  s.lay.small = +(b.k > 0);
  // The same object for as long as the words are the same: robots remember it.
  crew.sign = Object.assign(
    crew.sign ?? {},
    placeSign(sign, goalV, turn, 0, s.lay),
  );
  const vp = new T.Matrix4().multiplyMatrices(
      cam.projectionMatrix,
      cam.matrixWorldInverse,
    ),
    project = (p) => {
      p.applyMatrix4(vp);
      return [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H];
    };
  project.eye = cam.position.clone();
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
        l.foot,
      ],
      [
        l.x - l.w / 2,
        l.foot - l.total,
        l.x - l.w / 2 + Math.max(...l.fit.w),
        l.foot - l.h,
      ],
    ],
    posesFor(s),
    // On the first screen the scroll hint has the bottom edge to itself.
    [70, H - safe + (!s.i ? (stack ? 48 : 76 + bar) : bar || 6)],
  );
  s.lay.small = seen_;
}
crew.cell = (x, z) =>
  Math.max(0, Math.min(60, Math.round((x + 15) * 2))) +
  61 * Math.max(0, Math.min(60, Math.round((z + 15) * 2)));

const py_ = new Float32Array(64),
  vel = new Float32Array(64),
  hits = [],
  CHALK = lin("#efe9dd"),
  // The machine below, and what runs on it above.
  HALVES = {
    has: new Set(ids.filter((i) => poseAt(M, 0, i)[0][1] < 2)),
    hue: lin("#2b2b3a"),
    rest: lin("#7cc4ec"),
  },
  // What is inside, among all that surrounds it.
  CORE = {
    has: new Set(
      ids.filter((i) => {
        const [x, y, z] = poseAt(M, 0, i)[0];
        return Math.max(Math.abs(x), Math.abs(y - 2), Math.abs(z)) < 1;
      }),
    ),
    hue: lin("#ffc233"),
  },
  // First the one block somebody writes, then the whole it belongs to.
  ONE = {
    has: new Set(
      ids
        .map((i) => [i, poseAt(M, 0, i)[0]])
        .sort(
          ([, a], [, b]) =>
            Math.hypot(a[0] + 1.5, a[1] - 2.5, a[2] - 1.5) -
            Math.hypot(b[0] + 1.5, b[1] - 2.5, b[2] - 1.5),
        )
        .slice(0, 1)
        .map(([i]) => i),
    ),
    hue: lin("#ffc233"),
  },
  // How a signal runs through a part while it is meant: along a direction, as bars that go up and down, or block by block.
  RUN = {
    up: [0, 1, 0],
    down: [0, -1, 0],
    rack: [0, 1, 0],
    cloud: [1, 0, 0],
    chest: "bars",
    arm: [1, 1, 0],
    head: [1, 0, 0],
    eye: [1, 0, 0],
    post: [0, 1, 0],
    beam: [0, 1, 0],
    light: [0, 1, 0],
    belt: [1, 0, 0],
    desk: "bars",
    monitor: "bars",
    base: "check",
    weight: "check",
    mast: [0, 1, 0],
    cab: [0, 1, 0],
    jib: [1, 0, 0],
    hook: [1, 0, 0],
    load: [1, 0, 0],
    peak: [1, 0, 0],
  },
  signal = (tag, p, i) => {
    const way = RUN[tag];
    // The belly shows a chart: columns that grow and shrink on a dark screen.
    if (tag === "chest" || tag === "body") {
      const n = Math.round(p[0] + 1.5);
      return p[1] - 2.1 < 1 + 2 * Math.sin(time * 0.6 + n * 1.35) ** 2
        ? 0.08
        : -0.72;
    }
    // What happened runs through the head, column by column, and then once more.
    if (tag === "head" || tag === "eye")
      return Math.floor((time * 2.4) % 6) === Math.round(p[0] + 1.5)
        ? 0.62
        : -0.2;
    if (!way) return 0;
    if (way === "bars") return 0.5 * Math.sin(time * 1.6 + i * 2.1) ** 2;
    if (way === "check") return i % 7 === Math.floor(time * 2) % 7 ? 0.5 : 0;
    const at = way[0] * p[0] + way[1] * p[1];
    return 0.55 * Math.max(0, Math.sin(at * 0.85 - time * 2.6)) ** 5;
  },
  PIECES = GROUPS.map((_, g) => ({
    has: new Set(ids.filter((i) => grid[i] === g)),
    hue: g === 6 ? lin(TRIM[6]) : null,
  })),
  MINT = lin("#6df0b2"),
  RED = lin("#f4532e"),
  KEY = lin("#2b2b3a");
let was = 0,
  lastHit = 0,
  alarmed = 0,
  fromList = -1;
const beam = new T.Mesh(
  new T.PlaneGeometry(2, 3).rotateY(Math.PI / 2),
  new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.3,
    side: T.DoubleSide,
    depthWrite: false,
  }),
);
beam.position.set(0, 2.5, 0);
beam.visible = false;
scene.add(beam);
// The crane really carries its load: a rope from the arm to the hook, and four from there to the stack.
const ropes = new T.Group();
{
  const at = (tag) =>
      ids
        .filter((i) => M.tags.crane[i] === tag)
        .map((i) => poseAt(M, 7 + FIGS.indexOf("crane"), i)[0]),
    [hook] = at("hook"),
    load = at("load"),
    top = Math.max(...load.map((p) => p[1])),
    upper = load.filter((p) => p[1] > top - 0.3),
    xs = upper.map((p) => p[0]),
    m = new T.MeshStandardMaterial({ color: "#2b2b3a", roughness: 0.8 }),
    rope = (a, b) => {
      const d = new T.Vector3().subVectors(b, a),
        q = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, d.length(), 6), m);
      q.position.copy(a).addScaledVector(d, 0.5);
      q.quaternion.setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        d.clone().normalize(),
      );
      q.castShadow = true;
      q.userData.y = q.position.y;
      ropes.add(q);
    },
    v = (x, y, z) => new T.Vector3(x, y, z);
  rope(v(hook[0], hook[1] + 0.45, hook[2]), v(hook[0], hook[1] + 0.9, hook[2]));
  for (const x of [Math.min(...xs) - 0.4, Math.max(...xs) + 0.4])
    for (const z of [-0.4, 0.4])
      rope(
        v(hook[0], hook[1] - 0.45, hook[2]),
        v(x, top + 0.48, upper[0][2] + z),
      );
}
ropes.visible = false;
scene.add(ropes);
// What some parts do while the words are about them: the crane lowers its load and lifts it again, the robot waves, and the last piece is tried in its place.
// Once the cube is rebuilt at the end, other blocks lie in the places of the first one. They take over what belongs there.
const SEAT = ids.map((i) => {
  const p = poseAt(M, WHOLE, i)[0];
  return ids.reduce((a, b) => {
    const far = (j) => Math.hypot(...M.home[j].map((v, n) => v - p[n]));
    return far(b) < far(a) ? b : a;
  });
});
const plates = { v: 0 },
  sort = { all: 0, halves: 0, core: 0, floors: 0 },
  acts = new Float32Array(64),
  HOOK = ids.find((i) => M.tags.crane[i] === "hook"),
  LOOSE = M.legs.at(-1).loose,
  // The foot of the crane, once around.
  ROUND = ids
    .filter((i) => M.tags.crane[i] === "base")
    .map((i) => [poseAt(M, 7 + FIGS.indexOf("crane"), i)[0], i])
    .sort(([a], [b]) => Math.atan2(a[2], a[0]) - Math.atan2(b[2], b[0]))
    .map(([, i]) => i),
  swing = () => 0.5 - 0.5 * Math.cos(time * 1.15);
function act(fig, i, p, q, k) {
  const tag = M.tags[fig]?.[i];
  if (fig === "crane" && (tag === "hook" || tag === "load"))
    p[1] -= 0.8 * swing() * k;
  else if (tag === "base") {
    // One after the other is taken up, looked at and put back.
    const at = (time * 0.9) % ROUND.length;
    if (ROUND[Math.floor(at)] === i)
      p[1] += 0.75 * Math.sin(Math.PI * (at % 1)) ** 2 * k;
  } else if (fig === "spiral" && goal.s.el.id === "credentials") {
    // Steps that were earned come out of the stair.
    const r = Math.hypot(p[0], p[2]) || 1,
      by = 1.3 * k;
    p[0] += (p[0] / r) * by;
    p[2] += (p[2] / r) * by;
  } else if (fig === "almost" && LOOSE[i])
    for (let a = 0; a < 3; a++) p[a] -= M.key[a] * M.gap * 0.86 * swing() * k;
  else if (fig === "robot" && tag === "arm" && p[0] > 0) {
    // Around the shoulder, away from the head.
    const a = -0.32 * swing() * k,
      x = p[0] - 2.9,
      y = p[1] - 4.3;
    p[0] = 2.9 + x * Math.cos(a) - y * Math.sin(a);
    p[1] = 4.3 + x * Math.sin(a) + y * Math.cos(a);
    const [x1, y1, z1, w1] = q,
      s = Math.sin(a / 2),
      c = Math.cos(a / 2);
    q[0] = c * x1 - s * y1;
    q[1] = c * y1 + s * x1;
    q[2] = c * z1 + s * w1;
    q[3] = c * w1 - s * z1;
  }
}
// The slings go with the hook, and the rope above it gets longer.
const hook0 = poseAt(M, 7 + FIGS.indexOf("crane"), HOOK)[0][1];
function reel(y) {
  const [main, ...slings] = ropes.children,
    d = y - hook0;
  main.scale.y = (0.45 - d) / 0.45;
  main.position.y = hook0 + 0.9 - (0.45 - d) / 2;
  for (const r of slings) r.position.y = r.userData.y + d;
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
  ndc.set((x / W) * 2 - 1, 1 - (y / H) * 2);
  ray.setFromCamera(ndc, cam);
  let b = -1,
    bd = 1e9;
  for (let i = 0; i < 64; i++) {
    m4.compose(
      v3.set(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]),
      q4.fromArray(data, 256 + i * 4),
      one,
    );
    const o = v3.setFromMatrixPosition(m4).distanceTo(ray.ray.origin);
    if (o > bd + 2) continue;
    lr.copy(ray.ray).applyMatrix4(m4.invert());
    if (lr.intersectBox(bx, hitp)) {
      const d = hitp.distanceTo(lr.origin);
      if (d < bd) {
        bd = d;
        b = i;
      }
    }
  }
  return b;
}
const crewAt = (x, y) => {
  ndc.set((x / W) * 2 - 1, 1 - (y / H) * 2);
  ray.setFromCamera(ndc, cam);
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
  ndc.set((x / W) * 2 - 1, 1 - (y / H) * 2);
  ray.setFromCamera(ndc, cam);
  const h = ray.intersectObject(sign.type, true)[0];
  return h ? sign.letters.find((l) => l.m === h.object) : null;
};
// The step the visitor is in. Going back it only changes a little later, so that a resting hand on the border does not flip it to and fro.
const SLACK = 0.06,
  // Every step is this much of a screen. One that starts a rebuild gets more, so there is time to see it.
  STEP = 0.55,
  // The very first one is shorter: one ordinary swipe has to show that something happens.
  FIRST = 0.45,
  BUILD = 0.7;
let beats = [];
function lengths() {
  spans = null;
  let y = 0,
    chapter = null;
  beats = [];
  secs.forEach((s, i) => {
    const old = secs[i - 1],
      fresh = !old || old.T !== s.T || old.alone !== s.alone;
    s.top = y;
    if (!old || old.look !== s.look || (fresh && s.look !== "tools")) {
      if (chapter) chapter.to = y;
      chapter = { from: y, n: 0 };
    }
    chapter.n += s.n;
    s.chapter = chapter;
    s.steps = Array.from({ length: s.n }, (_, k) => {
      const from = y;
      const large =
        !k && fresh && !(old?.look === "tools" && s.look === "tools");
      y += (!i ? FIRST : large ? BUILD : STEP) * H;
      const b = { s, k, n: beats.length, from, to: y };
      beats.push(b);
      return b;
    });
    s.end = y;
    s.el.style.height = ((s.end - s.top) / H) * 100 + "lvh";
  });
  chapter.to = y;
  // The page ends exactly where the last step does.
  secs.at(-1).el.style.height =
    ((secs.at(-1).end - secs.at(-1).top) / H) * 100 + 100 + "lvh";
  for (const s of secs)
    for (const b of s.bits) {
      const last = Math.min(b.to_ ?? Infinity, s.n - 1);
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
const TURN = 0.14;
const turnAt = (c, y) => ((y - (c.from + c.to) / 2) / H) * TURN;
function grip() {
  const c = goal.s.chapter,
    y = cl(scrollY, c.from, c.to);
  return { u: (y - c.from) / (c.to - c.from), y: turnAt(c, y), c };
}
const gp = new T.Plane(new T.Vector3(0, 1, 0), -0.6),
  aim = new T.Vector3();

let loop = 0;
function frame(t) {
  if (!live) return;
  loop = requestAnimationFrame(frame);
  if (window.hold) {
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
    // Nobody stands next to a heading that changes its size.
    if (s.lay.less < 1 && !k !== !sign.k) crew.offSign(sign);
    sign.step(k);
    survey();
    light(s, k);
    ticks(k);
  }
  if (changed) {
    enter(s, k);
    survey();
    if (s.T !== goal.T) travel(s.T);
    else if (S.T === 6 && !S.leg && aside.v !== +s.alone) {
      if (still) aside.v = +s.alone;
      else if (sliding) {
        run?.pause();
        sliding = false;
        next();
      } else next();
    } else if (crew.ready && S.T === goal.T && !S.leg && !sliding) {
      crew.clear();
      crew.settle(posesFor(s), sign, FIGS[S.T - 7]);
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
  const near = still ? 1 : 1 - Math.exp(-dt / 0.08),
    moved_ = (g_.u - hand.u) * near;
  hand.u += moved_;
  hand.y += (g_.y - hand.y) * near;
  if (still) hand.y = 0;
  drive(dt);
  const l = S.leg,
    n = Math.floor(S.T),
    f = l ? S.f : S.T - n,
    A = stops[l ? l.A : n],
    Bc = stops[l ? Math.max(l.B, 0) : Math.min(WHOLE, n + 1)],
    flying = !!l,
    mid = flying ? Math.sin(Math.PI * cl((f - 0.12) / 0.88)) : 0,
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
  const lit =
    s.see === "halves"
      ? HALVES
      : s.see === "core"
        ? CORE
        : s.see === "floors"
          ? !still && time - entered < 2.2
            ? ONE
            : null
          : // In the toolkit it is one of the seven pieces.
            (PIECES[s.group] ?? s.lit[k]);
  // To tell what is given from what is only assumed, the blocks move apart.
  const sorting = fig === "almost" && s.el.id === "person" && !k ? SORT : 0;
  sort.all = still
    ? sorting
    : sort.all + (sorting - sort.all) * (1 - Math.exp(-dt * 5));
  // As long as the blocks are a cube they show which tools they are.
  const cube_ = (t) => t <= 6 || t >= WHOLE,
    tools_ = +(!l && cube_(S.T) && cube_(goal.T));
  plates.v = still
    ? tools_
    : cl(plates.v + (tools_ > plates.v ? dt / 0.9 : -dt / 0.3));
  const dip =
    l && l.inv ? Math.min(1, 0.8 + 0.2 * (Math.abs(f - SW) / 0.05) ** 2) : 1;
  let alarm = 0;
  const falling = flying && f < FALL && f > was;
  was = f;
  for (let i = 0; i < 64; i++) {
    const tr = l && l.inv && f >= SW ? l.inv[i] : i;
    let [p0, q] = l ? legAt(l.L, tr, f) : poseAt(M, S.T, i);
    const o = i * 4,
      x = fx[i];
    if (crew.loads.size)
      for (const c of crew.loads.values())
        if (l && f >= FALL ? c.traj === tr : c.id === i) {
          p0 = c.p;
          q = c.q;
        }
    const pp =
      pop.v && grid[i] === LK && S.T < 0.01
        ? p0.map((v, a) => v + M.key[a] * pop.v)
        : p0.slice();
    if (aside.v && !l) stepBack(pp, i, S.T, aside.v);
    if (apart.v && S.T < 0.01) {
      spread(pp, apart);
    }
    if (sort.all > 0.001) spread(pp, sort);
    {
      const part = fig && !still && lit?.has.has(i) ? 1 : 0;
      acts[i] += (part - acts[i]) * (1 - Math.exp(-dt * 3));
      if (acts[i] > 0.002 && fig) act(fig, i, pp, q, acts[i]);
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
    } else {
      // Pieces that step back for the last one get smaller on the way, until nothing of them is left at the edge.
      const gone =
        aside.v && !l && BACK[grid[i]] && S.T > 5.5 && S.T <= 6
          ? sm(cl(aside.v * sm((S.T - 5.5) * 2) * 1.8 - 0.8, 0, 1))
          : 0;
      data[o + 3] = x.sq * dip * (1 - gone);
    }
    if (stood && !M.work[stood]) pp[1] += drop.v;
    if (stood === "lock" && M.tags.lock[i] === "shackle") pp[1] += lift.v;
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
    // Small payoffs once a build has settled.
    if (fig) {
      const tg = M.tags[fig][i];
      if (!still) {
        if (tg === "eye" && time % 3.4 < 0.13) g = -0.4;
        if (tg === "screen")
          g =
            0.25 +
            0.75 *
              (Math.sin(time * 5 + pp[0] * 2.1) * 2.2 + 5.5 > pp[1] ? 1 : 0);
        if (tg === "lens") g = 0.6;
        if (tg === "button")
          g = Math.sin(time * 6 + pp[0] * 2) > 0.4 ? 0.8 : 0.1;
        if (tg === "lamp")
          g =
            since % 5 < 0.12 || (since % 5 > 0.24 && since % 5 < 0.36)
              ? 0.2
              : 1;
      }
      if (tg === "key") {
        // Red while something is still open.
        const warn = goal.b.k === s.n - 2 && !shut.on ? 1 : 0;
        hue = KEY.map(
          (v, a) => v + ((warn ? RED : MINT)[a] - v) * Math.max(warn, shut.v),
        );
        g = 0.9 * Math.max(warn, shut.v);
      }
      if (wu >= 0 && fig === "gate") {
        const bad = wk.k % 3 === 1,
          inn = wu > 0.415 && wu < 0.585;
        if (inn && bad) alarm = 1;
        if (inn) [hue, g] = [bad ? RED : MINT, 0.8];
        else if (wu >= 0.585) [hue, g] = [MINT, 0.12];
      }
      if (tg === "monitor" && alarmed) [hue, g] = [RED, 0.9];
    }
    // The part the words are about has the colour of their board. The others step back: on the stair into the haze, elsewhere they turn to chalk, because a dark block in a washed-out colour looks dirty.
    {
      const now =
          fig || ((s.group >= 0 || (s.see && S.T < 0.01)) && !l) ? lit : null,
        mine = now?.has.has(i),
        busy_ = wu >= 0 && fig === "gate" && goal.b.k === 0,
        off =
          !now || mine || busy_
            ? 0
            : now.rest
              ? 0.85
              : s.group >= 0
                ? 0.72
                : fig !== "spiral"
                  ? 0.8
                  : now.hue
                    ? 0.45
                    : 0.62,
        soon = still ? 1 : 1 - Math.exp(-dt * 7);
      dim[i] += (off - dim[i]) * soon;
      tone[i] += (+!!(mine && now.hue) - tone[i]) * soon;
      if (tone[i] > 0.004 || dim[i] > 0.004)
        hue ??= [0, 1, 2].map((a) => A[i][a] + (to[a] - A[i][a]) * k);
      if (tone[i] > 0.004 && now?.hue) {
        hue = (now.each?.get(i) ?? now.hue).map(
          (v, a) => hue[a] * (1 - tone[i]) + v * tone[i],
        );
        g = Math.max(g * (1 - tone[i]), 0.16 * tone[i]);
        if (fig && !still) {
          const lift_ = signal(M.tags[fig][i], pp, i) * tone[i];
          hue = hue.map((v) =>
            lift_ > 0 ? v + (1 - v) * lift_ : v * (1 + lift_),
          );
          g = Math.max(0, g + lift_ * 0.5);
        }
      }
      if (dim[i] > 0.004) {
        const h = U.uFl.value,
          to_ = now?.rest ?? (fig === "spiral" ? [h.x, h.y, h.z] : CHALK);
        hue = to_.map((v, a) => hue[a] + (v - hue[a]) * dim[i]);
        g *= 1 - dim[i];
      }
    }
    if (i === hot || i === fromList) g += 0.55;
    for (let a = 0; a < 3; a++)
      data[512 + o + a] = hue ? hue[a] : A[i][a] + (to[a] - A[i][a]) * k;
    data[512 + o + 3] = g;
    // The logos of the tools, one block after the other.
    data[769 + o] = S.T >= ALMOST ? SEAT[i] : i;
    data[768 + o] = out(cl(plates.v * 1.6 - (i % 9) * 0.075));
  }
  tex.needsUpdate = true;
  if (hits.length) {
    hits.sort((a, b) => b[2] - a[2]);
    if (time - lastHit > 0.07) {
      lastHit = time;
      const h = hits[0],
        e_ = cl(h[2] / 14, 0.3, 1);
      ring(h[0], h[1], e_, 5 + 7 * e_);
      puff(h[0], h[1], 4, e_);
      jolt(0.1 * e_);
      knock(e_, 0.7 + Math.random() * 0.5);
    }
    hits.length = 0;
  }
  alarmed = alarm;
  ropes.visible = fig === "crane";
  if (ropes.visible) reel(data[HOOK * 4 + 1]);
  beam.visible = fig === "gate" && !still;
  if (beam.visible) {
    beam.material.color.set(alarm ? "#f4532e" : "#6df0b2");
    beam.material.opacity = 0.26 + 0.1 * Math.sin(time * 9);
  }
  // The camera glides to its place and then holds still, so the words can be read.
  const e = still || !V.on ? 1 : 1 - Math.exp(-dt * 4.2);
  for (const k in goalV) {
    const want =
        k === "d" ? goalV.d * (1 + mid * (small ? 0.3 : 0.2)) : goalV[k],
      gap = want - V[k];
    V[k] = Math.abs(gap) < (k === "d" ? 0.01 : 0.0004) ? want : V[k] + gap * e;
  }
  V.on = true;
  if (!down) {
    dy *= Math.exp(-dt * 2.2);
    dp *= Math.exp(-dt * 2.2);
    if (Math.abs(dy) < 0.0006) dy = 0;
    if (Math.abs(dp) < 0.0006) dp = 0;
  }
  const other = signs[signs.indexOf(sign) ^ 1],
    turn = intro.y - dy + hand.y;
  pose(
    V,
    turn,
    dp,
    intro.d,
    Math.sin(time * 71) * shake.v * 20,
    Math.cos(time * 83) * shake.v * 26,
  );
  // Everything on the stage turns and shakes; the words stand still.
  for (const q of signs) if (q.lay) placeSign(q, V, turn, dp);
  signs.forEach((q) => q.update(dt));
  let see = null;
  if (px && time - aimAt < 2.5) {
    ndc.set((px / W) * 2 - 1, 1 - (py / H) * 2);
    ray.setFromCamera(ndc, cam);
    if (ray.ray.intersectPlane(gp, aim) && aim.length() < 40) see = aim;
  }
  crew.update(dt, crew.track ? crew.track() : 0, V.y + turn, see);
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
  const shown = guide(s, rest);
  if (hot < 0 && shown >= 0) {
    hot = shown;
    [mx_, my_] = toPx(v3.set(...data.slice(shown * 4, shown * 4 + 3)));
  } else if (tapped.until > clock) [mx_, my_] = tapped.at;
  else [mx_, my_] = [mx, my];
  $("c").style.cursor =
    pal || (over >= 0 && !tools) || (mx >= 0 && letterAt(mx, my))
      ? "pointer"
      : "";
  $("tag").style.opacity = hot < 0 ? 0 : 1;
  $("tag").classList.toggle("tied", hot >= 0 && hot === shown);
  signpost(rest && s.T === 6 && !s.alone && s.group < 0);
  if (hot >= 0) {
    const h = `<b>${name[hot]}</b>${M.names[grid[hot]].name}`;
    if ($("tag").dataset.h !== h) {
      $("tag").dataset.h = h;
      $("tag").innerHTML = h;
      const c = TRIM[grid[hot]];
      $("tag").style.background = c;
      $("tag").style.color = reads(c);
      $("tag").tall = $("tag").offsetHeight;
      $("tag").wide = $("tag").offsetWidth;
    }
    const { tall, wide } = $("tag");
    if (hot === shown) {
      // Above the whole piece, with a line down to its block, so it covers none of the piece.
      let high = my_;
      for (let i = 0; i < 64; i++)
        if (grid[i] === grid[hot]) {
          const [, y] = toPx(v3.set(...data.slice(i * 4, i * 4 + 3)));
          high = Math.min(high, y - (0.62 * H) / (FOV * V.d));
        }
      const y = Math.max(small ? sign.lay.foot + 6 : 96, high - tall - 14),
        x = cl(mx_ - wide / 2, 8, W - wide - 8);
      $("tag").style.setProperty("--line", `${Math.max(0, my_ - y - tall)}px`);
      $("tag").style.setProperty("--at", `${mx_ - x}px`);
      $("tag").style.transform = `translate(${x}px,${y}px)`;
    } else
      $("tag").style.transform =
        `translate(${Math.min(mx_ + 18, W - wide - 8)}px,${Math.max(8, my_ - 70)}px)`;
  }
  r.render(scene, cam);
  window.ready = true;
}

// Once a piece of the toolkit has arrived, its tools light up one after the other, in the list and on their blocks. Once only, then it is quiet.
const tour = { s: null, t: 0, li: null };
function guide(s, on) {
  if (!on || still || s.group < 0) {
    if (tour.s) {
      tour.li?.classList.remove("hot");
      Object.assign(tour, { s: null, li: null });
    }
    return -1;
  }
  if (tour.s !== s)
    Object.assign(tour, {
      s,
      t: clock + 0.5,
      all: [...s.copy.querySelectorAll("li[data-t]")],
    });
  const n = Math.floor((clock - tour.t) / 0.7),
    li = (fromList < 0 && tour.all[n]) || null;
  if (li !== tour.li) {
    tour.li?.classList.remove("hot");
    li?.classList.add("hot");
    tour.li = li;
  }
  return li ? name.indexOf(li.dataset.t) : -1;
}
// All seven pieces side by side, each with its name. The name leads to its list.
const signs7 = secs
  .filter((s) => s.group >= 0)
  .map((s) => {
    const a = document.createElement("a");
    a.href = "#" + s.el.id;
    // The menu says the same for the keyboard and for screen readers.
    a.tabIndex = -1;
    a.textContent = s.head.textContent.trim().replace(/\s+/g, " ");
    a.style.background = TRIM[s.group] ?? CREAM;
    a.style.color = reads(TRIM[s.group] ?? CREAM);
    $("names").append(a);
    return { a, own: ids.filter((i) => grid[i] === s.group), w: 0, h: 0 };
  });
let posted = false;
function signpost(on) {
  if (on !== posted) $("names").classList.toggle("on", (posted = on));
  if (!on) return;
  const put = [];
  for (const n of signs7) {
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
    const e = (0.5 * H) / (FOV * V.d);
    put.push({ n, box: [l - e, t, R + e, b + 2.2 * e], mid: (l + R) / 2 });
  }
  // Above its piece, or below, or beside it: wherever it covers least of the other pieces and names.
  const taken = [];
  for (const p of put) {
    const { w, h } = p.n,
      [l, t, R, b] = p.box,
      at = [
        [p.mid - w / 2, t - h - 8],
        [p.mid - w / 2, b + 8],
        [l, t - h - 8],
        [R - w, t - h - 8],
        [l, b + 8],
        [R - w, b + 8],
        [l - w - 6, (t + b - h) / 2],
        [R + 6, (t + b - h) / 2],
      ];
    let least = 1e9,
      best = at[0];
    at.forEach(([x, y], k) => {
      x = cl(x, 8, W - w - 8);
      let q = k * 40 + (p.n.k === k ? -160 : 0);
      for (const [a, c, d, f] of [...put.map((o) => o.box), ...taken])
        q +=
          Math.max(0, Math.min(x + w, d) - Math.max(x, a)) *
          Math.max(0, Math.min(y + h, f) - Math.max(y, c));
      if (q < least) {
        least = q;
        best = [x, y, k];
      }
    });
    const [x, y, k] = best;
    p.n.k = k;
    taken.push([x - 4, y - 4, x + w + 4, y + h + 4]);
    p.n.a.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }
}

// ---- Hands on
$("push").onclick = () => {
  if (kicked || kick()) return;
  // Not up yet: the letters nod, and it falls as soon as it stands.
  asked = goal.s;
  sign.rows.forEach((_, row) => sign.bump(row, 0.5));
};
$("c").onpointerdown = (e) => {
  // Two fingers zoom the page.
  if (!e.isPrimary) down = null;
  if (e.button || !e.isPrimary) return;
  down = [e.clientX, e.clientY];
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
  dy += x * 0.006;
  dp = cl(dp + y * 0.004, -0.3, 0.7);
});
addEventListener("pointerup", (e) => {
  if (!down) return;
  down = null;
  if (moved > 8) return;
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
  } else if (S.T >= 7 && S.T < ALMOST && S.T === goal.T) kick();
  else {
    if (e.pointerType !== "mouse" && goal.s.look === "tools")
      tapped = { i, until: clock + 2.4, at: [e.clientX, e.clientY] };
    if (!still) wave(i, 0.45, 24);
    knock(0.7, 0.8);
  }
});
for (const k of ["pointercancel", "contextmenu"])
  addEventListener(k, () => (down = null));
for (const li of document.querySelectorAll("li[data-t]")) {
  li.onpointerenter = () => (fromList = name.indexOf(li.dataset.t));
  li.onpointerleave = () => (fromList = -1);
}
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
  lost = false,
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
    if (mark) history.replaceState({ ...history.state, place: mark }, "");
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
  if (!begun) return;
  const to = e.state?.place ?? named() ?? { i: 0, k: 0 };
  if (!secs[to.i]) return;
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
  const open = s.bits.find((q) => q.only && q.board?.el === e);
  return { i: s.i, k: (open ?? b)?.at ?? 0 };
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
    return s ? { i: s.i, k: b?.at ?? 0 } : null;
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
  run?.pause();
  run = null;
  show?.revert?.();
  show = null;
  kicked = sliding = false;
  S.leg = null;
  S.f = 0;
  for (const f of fx) f.sq = 1;
  lift.v = drop.v = pop.v = 0;
  Object.assign(apart, openAs(null));
  for (const m of crew.all) {
    crew.stop(m);
    m.load = null;
  }
  crew.loads.clear();
}
function mode() {
  mark = place();
  root.classList.add("live");
  let ok = false;
  try {
    ok =
      !plain &&
      !printing &&
      !lost &&
      !broken &&
      !forced.matches &&
      CSS.supports("height", "1lvh") &&
      measure();
  } catch (e) {
    console.error(e);
  }
  root.classList.remove("boot");
  try {
    history.scrollRestoration = "manual";
  } catch {
    /* As above. */
  }
  // After a failure the same button brings the scene back.
  $("plain").hidden = !ok && !plain && !broken;
  $("plain").setAttribute("aria-pressed", plain || broken);
  $("snd").hidden = !ok;
  if (!ok) {
    root.classList.remove("live");
    root.style.removeProperty("--g");
    root.style.removeProperty("--t");
    gk = "";
    tint.content = paper;
    for (const k in links) links[k].removeAttribute("aria-current");
    $("marks").hidden = true;
    if (live) settleDown();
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
    wide = root.clientWidth;
    begun = true;
    return;
  }
  begun = true;
  lengths();
  for (const s of secs) {
    s.yaw = undefined;
    s.whole = false;
  }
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
    aside.v = +s.alone;
    crew.arrive();
    crew.place();
    last = performance.now();
    finish();
    cancelAnimationFrame(loop);
    loop = requestAnimationFrame(frame);
  } else {
    crew.offSign(sign);
    goal.s = goal.b.s;
    sign.set(goal.s.lay, 0, goal.b.k);
    survey();
    if (crew.ready) {
      crew.clear();
      crew.settle(posesFor(goal.s), sign, FIGS[S.T - 7]);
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
  relight();
  lost = false;
  mode();
});
window.test = {
  S,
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
  turned: () => dy,
  hand,
  beats: () => beats,
  busy: () => kicked || sliding || !!S.leg,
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
  // Whether those words can be read yet.
  shown: () =>
    goal.b === here() &&
    goal.s.bits.every((b) => (b.on ? b.v > 0.99 : !b.v)) &&
    signs.every((q) => q === sign || !q.show),
  settled: () =>
    here() === goal.b && S.T === goal.T && !kicked && !sliding && !S.leg,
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
  info: () => ({ ...r.info.render }),
};
document.fonts.ready.then(() => {
  try {
    mode();
  } catch (e) {
    console.error(e);
    trouble.then();
  }
  let was = [root.clientWidth, $("c").clientHeight];
  new ResizeObserver(() => {
    const now = [root.clientWidth, $("c").clientHeight || was[1]];
    if (live ? sized() : now[0] === was[0] && innerHeight === was[2]) return;
    was = [...now, innerHeight];
    again();
  }).observe(root);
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
  if (!still) {
    animate(intro, { d: 1, y: 0, duration: 1700, ease: "outExpo" });
    // At the very start the blocks are still apart, and close to the cube.
    if (live && S.T === 0 && !goal.s.i && !goal.s.apart)
      animate(apart, {
        all: [0.42, 0],
        duration: 1500,
        ease: "inOut(3)",
      });
  }
});
