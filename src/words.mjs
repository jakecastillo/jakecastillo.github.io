// The signs: headings are solid letters standing on a plank that names the topic. Below it the page's own HTML is painted on the bare ground or laid over small boards, one for each fact.
// A sign always faces the camera at one unit for each CSS pixel, so its text is as sharp and as large as the style sheet asks for.
import * as T from "three";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { animate, spring, stagger } from "animejs";
import FACE from "./data/letters.json";

// Lines of a heading are this far apart, in em. The flat letters shown while the page loads keep to it too.
export const LEAD = 1.06;
const font = new FontLoader().parse(FACE),
  shapes = {},
  DEEP = 0.12,
  THICK = 20,
  // Solid letters need more room between them than flat ones.
  TRACK = 0.018,
  box = new T.BoxGeometry(1, 1, 1);
const advance = (ch) => FACE.glyphs[ch].ha / FACE.resolution + TRACK;
const width = (text) => [...text].reduce((w, ch) => w + advance(ch), 0);
const shape = (ch) =>
  (shapes[ch] ||= new TextGeometry(ch, {
    font,
    size: 1,
    depth: DEEP,
    curveSegments: 6,
    bevelEnabled: true,
    bevelSize: 0.006,
    bevelThickness: 0.012,
    bevelSegments: 2,
  }));
// Cutting a letter into triangles takes a moment, so those of the later headings are made while nothing else is going on, one at a time.
export const warm = (text) => {
  const left = [...new Set(text)].filter((c) => c !== " " && !shapes[c]),
    idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 60)),
    next = () => {
      if (!left.length) return;
      shape(left.shift());
      idle(next);
    };
  idle(next);
};

// The largest setting of a heading that fits, trying every way to break it into up to four lines.
export function fit(
  parts,
  wide,
  tall,
  most,
  // least: below this size a stranded short word is the smaller evil.
  { free = false, edge = false, least = 0, floor = 0 } = {},
) {
  const words = parts.join(" ").split(" "),
    n = words.length;
  let best = null,
    loose = null,
    rough = null;
  for (let cut = 0; cut < 1 << (n - 1); cut++) {
    const lines = [[words[0]]];
    for (let i = 1; i < n; i++)
      if (cut & (1 << (i - 1))) lines.push([words[i]]);
      else lines.at(-1).push(words[i]);
    if (lines.length > 4) continue;
    const text = lines.map((l) => l.join(" ")),
      w = text.map(width),
      size = Math.min(
        most,
        wide / Math.max(...w),
        tall / (lines.length * LEAD - 0.27 + (edge ? 0.23 : 0.14)),
      ),
      // At equal size, prefer lines that break where the sentence does.
      sense = parts.every((p, i) => {
        const at =
          parts
            .slice(0, i + 1)
            .join(" ")
            .split(" ").length - 1;
        return at === n - 1 || cut & (1 << at);
      }),
      // and avoid a short word stranded on a line of its own.
      even = Math.min(...w) / Math.max(...w),
      score =
        size *
        (sense ? 1.12 : 1) *
        (1 - (free ? 0 : 0.12) * Math.max(0, lines.length - parts.length)),
      it = { score, size, lines: text, w: w.map((v) => v * size) };
    // Where one sentence ends and the next begins, there has to be a new line.
    if (
      parts.some(
        (p, i) =>
          /[.?!]$/.test(p) &&
          i < parts.length - 1 &&
          !(
            cut &
            (1 <<
              (parts
                .slice(0, i + 1)
                .join(" ")
                .split(" ").length -
                1))
          ),
      )
    ) {
      // Even then, no line may end in the middle of a sentence.
      if (text.slice(0, -1).some((l) => !/[.?!]$/.test(l))) continue;
      if (!rough || score > rough.score) rough = it;
      continue;
    }
    // Among those with stranded words, the fewer the better.
    const short = w.filter((v) => v < 0.42 * Math.max(...w)).length,
      rank = size * 0.82 ** short * 0.95 ** (lines.length - parts.length);
    if (!loose || rank > loose.rank) loose = { ...it, rank };
    it.score *= even < 0.42 ? 0.72 : 1;
    if (!best || it.score > best.score) best = it;
  }
  // One line per phrase is worth a good deal of size.
  const worth = best?.lines.length === parts.length ? 1.25 : 1.1;
  if (best && best.size < least && loose.size > best.size * worth) best = loose;
  // Only where that would make the letters too small may sentences share a line.
  if (rough && (!best || (best.size < floor && rough.size > best.size)))
    best = rough;
  // The letters stand on a strip along the top of the board. Tails need a higher one where they would vanish against the board.
  best.rise =
    best.size * (edge || /[gjpqy,]/.test(best.lines.at(-1)) ? 0.3 : 0.12);
  return best;
}
export const headHeight = (f) =>
  f.size * (f.lines.length * LEAD - 0.27) + f.rise;

// Words that are not on screen wait, too small to see, at the place in the page where their step begins. Searching the page or tabbing to a link then scrolls to that step. They keep their size, so nothing has to be laid out again.
export const park = (b) => {
  b.now = false;
  b.el.classList.remove("now");
  Object.assign(b.el.style, {
    opacity: 0,
    pointerEvents: "none",
    transform: `translateY(${Math.round(b.wait)}px) scale(0.002)`,
  });
};
const v3 = new T.Vector3();
// The boards of a step where every entry has a place of its own, as [left, top, right, bottom] on the screen.
export const places = (lay, k) => {
  const left = lay.x - lay.w / 2,
    top = lay.foot - lay.h;
  return lay.flow[k]
    .filter((p) => p.w)
    .map(({ x, y, w, h }) => [left + x, top + y, left + x + w, top + y + h]);
};
export class Sign {
  constructor(scene, still) {
    this.still = still;
    this.g = new T.Group();
    this.g.visible = false;
    this.type = new T.Group();
    this.g.add(this.type);
    this.front = new T.MeshStandardMaterial({
      roughness: 1,
      envMapIntensity: 0,
    });
    // One flat colour without light or shadow: like this it is a clean edge and not a blur.
    this.side = new T.MeshBasicMaterial();
    this.trim = new T.MeshStandardMaterial({
      roughness: 1,
      envMapIntensity: 0,
    });
    this.strip = this.part(this.g, this.trim);
    // One small board for each fact, hinged at its top edge.
    this.slabs = [];
    this.show = 0;
    this.hold = 0;
    this.lay = null;
    scene.add(this.g);
  }
  part(to, material) {
    const m = new T.Mesh(box, material);
    // No shadow on the floor: that of words is a smudge there, and that of a post a stray line.
    m.receiveShadow = true;
    to.add(m);
    return m;
  }
  slab(n) {
    if (this.slabs[n]) return this.slabs[n];
    const g = new T.Group(),
      face = new T.MeshStandardMaterial({ roughness: 0.85 });
    this.g.add(g);
    const m = this.part(g, face);
    m.renderOrder = 1;
    return (this.slabs[n] = { g, face, m });
  }
  // lay: {w, h, fit, bits, boards, flow, ink, side, wood, trim}. h is the room kept for the words, w its width; flow says for each step what stands where.
  set(lay, wait = 0, k = 0, first = false) {
    // Whatever this sign showed before is over, however far it was.
    for (const b of this.lay?.bits ?? []) if (b.now) park(b);
    this.lay = lay;
    this.live = true;
    this.g.visible = true;
    this.hold = this.still ? 0 : wait / 1000;
    this.side.color.set(lay.side);
    const lit = this.lit;
    lit(this.front, lay.ink, lay.night ? 0.9 : 0.5);
    lit(this.trim, lay.trim, lay.night ? 0.8 : 0.55);
    this.long = lay.w + 2 * lay.out;
    this.strip.scale.set(this.long, lay.fit.rise, THICK);
    this.strip.position.set(0, lay.h + lay.fit.rise / 2, 0);
    for (const s of this.slabs) s.g.visible = false;
    lay.boards.forEach((b, n) => {
      // Beside the build the cards reach to where the robots stood a moment ago. Until those are out of the way, they are seen behind the card and never in front of its words.
      this.slab(n).face.depthFunc = lay.edge ? T.LessEqualDepth : T.AlwaysDepth;
      b.v = 0;
    });
    // When the page opens its words are there from the first picture on.
    for (const b of lay.bits) b.v = +first;
    lay.small = +(k > 0);
    this.step(k, true);
    this.type.clear();
    this.letters = [];
    this.rows = [];
    const { size, lines, w } = lay.fit,
      deep = size * DEEP;
    lines.forEach((text, row) => {
      const y =
        // Round letters reach a little below their line.
        lay.h +
        1 +
        size * 0.03 +
        lay.fit.rise +
        (lines.length - 1 - row) * size * LEAD;
      let x = -lay.w / 2 + (lay.pad || 0);
      this.rows.push({ y, end: x + w[row] });
      for (const ch of text) {
        if (ch !== " ") {
          const m = new T.Mesh(shape(ch), [this.front, this.side]);
          m.scale.setScalar(size);
          m.receiveShadow = true;
          this.type.add(m);
          this.letters.push({
            m,
            ch,
            row,
            x,
            y,
            z: THICK / 2 - deep * 0.55,
            dy: 0,
            tilt: 0,
            lean: 0,
            size: 1,
            w: advance(ch) * size,
          });
        }
        x += advance(ch) * size;
      }
    });
    this.show = +(this.still || first);
    if (this.still) return;
    this.letters.forEach((l) => {
      l.dy = lay.fall;
      l.size = 0;
    });
    animate(this.letters, {
      size: { to: 1, duration: 60, ease: "linear" },
      dy: 0,
      ease: "outExpo",
      duration: 340,
      delay: stagger(4, { start: wait, from: "random" }),
    });
  }
  // Part of the light comes from the sign itself, so the words read the same at noon and at night.
  lit(m, c, glow) {
    m.color.set(c).multiplyScalar(0.42);
    m.emissive.set(c).multiplyScalar(glow);
  }
  // Which words stand in step k, and where. "now": without the way there.
  step(k, now = false) {
    const { bits, boards, flow } = this.lay;
    this.k = k;
    // What goes is gone before anything new comes in its place.
    this.swap = now || this.still ? 0 : 0.07;
    boards.forEach((b, n) => {
      const on = b.turn === k;
      this.lit(
        this.slab(n).face,
        on ? b.warm : b.cold,
        this.lay.night ? 0.8 : 0.55,
      );
      for (const q of bits) if (q.board === b) q.el.style.color = b.inks[+on];
      b.due = on;
    });
    for (const b of bits)
      if (b.lead) b.el.style.color = k ? this.lay.pale : this.lay.ink;
    for (const b of [...bits, ...boards]) b.on = false;
    for (const { of: b, x, y, h, w } of flow[k]) {
      // Measuring takes the large type off again, so only the page itself knows what is set.
      const big = !!this.lay.focus && b.board?.turn === k;
      if (b.board && b.el.classList.contains("big") !== big) {
        b.el.classList.toggle("big", big);
        // In its new size it comes in again, so nobody sees it jump.
        if (!now) b.v = 0;
      }
      b.on = true;
      b.to = { x, y, h, ...(w && { wide: w }) };
      if (now || this.still || !b.v) Object.assign(b, { wide: w }, b.to);
      if (this.still) b.v = 1;
    }
  }
  // The scene is taken down. Two signs with the same words would fade them in and out at once when it comes back.
  drop() {
    this.live = false;
    this.lay = null;
    this.g.visible = false;
    this.show = 0;
  }
  leave() {
    if (!this.live) return;
    this.live = false;
    for (const b of [...this.lay.bits, ...this.lay.boards]) b.on = false;
    if (this.still) {
      this.g.visible = false;
      this.show = 0;
      for (const b of this.lay.bits) b.v = 0;
      return;
    }
    const token = (this.gone = {});
    animate(this.letters, {
      dy: -60,
      tilt: () => Math.random() * 2 - 1,
      size: { to: 0, ease: "inQuad" },
      duration: 130,
      ease: "inQuad",
      onComplete: () => {
        if (this.gone === token && !this.live) this.g.visible = false;
      },
    });
  }
  // Where the sign stands: "at" is its foot, "scale" the size of one pixel there.
  stand({ at, yaw, lean, scale }) {
    this.g.position.copy(at);
    this.g.rotation.set(-lean, yaw, 0, "YXZ");
    this.g.scale.setScalar(scale);
    this.g.updateMatrixWorld();
  }
  // Three corners of the heading's front, as the visitor sees it: where it begins at the top of the letters, where its first line ends, and one em down.
  corners() {
    const { fit, w, pad } = this.lay,
      z = THICK / 2 + fit.size * DEEP * 0.45,
      x = -w / 2 + (pad || 0),
      y = this.rows[0].y;
    return [
      [x, y],
      [x + fit.w[0], y],
      [x, y - fit.size],
    ].map(([a, b]) => [a, b, z]);
  }
  world(x, y, z = 0) {
    return v3.set(x, y, z).applyMatrix4(this.g.matrixWorld);
  }
  update(dt) {
    if (!this.g.visible) {
      this.show = 0;
      // After a long frame the letters can be gone before the last words have faded.
      for (const b of this.lay?.bits ?? []) b.v = 0;
      return;
    }
    this.hold = Math.max(0, this.hold - dt);
    this.swap = Math.max(0, this.swap - dt);
    const { lay } = this,
      size_ = +(this.k > 0) - lay.small;
    lay.small =
      this.still || Math.abs(size_) < 0.002
        ? +(this.k > 0)
        : lay.small + size_ * (1 - Math.exp(-dt * 12));
    {
      // It shrinks towards the place where its last line begins.
      const k = 1 - (1 - lay.less) * lay.small,
        x = -lay.w / 2 + (lay.pad || 0),
        y = lay.h + lay.fit.rise;
      this.type.scale.set(k, k, 1);
      this.type.position.set(x * (1 - k), y * (1 - k), 0);
    }
    // Nothing slides into the place of old words before they have gone.
    const near = this.still ? 1 : this.swap ? 0 : 1 - Math.exp(-dt * 24),
      go = (b, up, down) => {
        const want =
          b.on && !this.hold && this.live && !(this.swap && !b.v && b.el);
        b.v = this.still
          ? +b.on
          : Math.max(0, Math.min(1, b.v + (want ? dt / up : -dt / down)));
        if (b.to && b.on) for (const k in b.to) b[k] += (b.to[k] - b[k]) * near;
      };
    this.lay.boards.forEach((b, n) => {
      go(b, 0.3, 0.13);
      const { g, m } = this.slab(n),
        k =
          (b.w = b.quiet
            ? this.still
              ? +(b.due && b.on)
              : Math.max(
                  0,
                  Math.min(
                    b.v,
                    (b.w ?? 0) + (b.due && b.on ? dt / 0.3 : -dt / 0.13),
                  ),
                )
            : b.v) - 1,
        // It swings down on its hinge, a little too far, and back.
        open = 1 + 2.2 * k * k * k + 1.2 * k * k;
      g.visible = b.w > 0.01;
      // Where every entry has a place of its own, its board is as wide as that place.
      const wide = b.wide ?? this.lay.w;
      g.position.set(
        ((b.x ?? 0) * 2 + wide - this.lay.w) / 2,
        this.lay.h - b.y,
        0,
      );
      g.rotation.x = (1 - open) * 1.5;
      m.scale.set(wide, Math.max(1, b.h), THICK);
      m.position.set(0, -b.h / 2, 0);
    });
    for (const b of this.lay.bits) {
      const { board } = b,
        // Words on a board wait until it hangs, but not longer.
        folded = board && !board.quiet && b.on && board.v < 0.12,
        // Nor do they come while their title is still on its way: it would be printed over them.
        sliding =
          !this.still &&
          !b.v &&
          b.on &&
          board?.to &&
          Math.abs(board.to.y - board.y) > 6;
      if (folded || sliding) b.v = 0;
      else go(b, 0.13, 0.06);
    }
    for (const l of this.letters) {
      const half = l.w / 2;
      l.m.position.set(
        l.x + half - half * Math.cos(l.tilt),
        l.y + l.dy - half * Math.sin(l.tilt),
        l.z,
      );
      l.m.rotation.set(l.lean, 0, l.tilt);
      l.m.scale.setScalar(Math.max(0.0001, l.size) * this.lay.fit.size);
      // While they fall they come out from under the menu, not in front of it.
      l.m.visible =
        l.size > 0.01 &&
        (l.dy < 1 ||
          lay.foot - l.y - l.dy - l.size * lay.fit.size * 0.74 > lay.head);
    }
    const want = this.live && !this.hold ? 1 : 0;
    this.show = this.still
      ? want
      : Math.max(0, Math.min(1, this.show + (want ? dt / 0.14 : -dt / 0.06)));
    // The plank comes when the old one has gone.
    this.strip.visible = this.show > 0.01;
    this.strip.scale.x = this.long * (1 - (1 - this.show) ** 3);
  }
  // Lays the HTML over the sign and returns the areas on screen that belong to words.
  print() {
    const { lay } = this;
    if (!lay) return [];
    const left = lay.x - lay.w / 2,
      top = lay.foot - lay.h;
    for (const b of lay.bits) {
      const c = b.el.style;
      if (b.v) {
        if (!b.now) b.el.classList.add("now");
        b.now = true;
        c.opacity = b.v.toFixed(3);
        c.pointerEvents = b.v > 0.6 && this.live ? "auto" : "none";
        c.transform = `translate(${Math.round(left + b.x)}px,${Math.round(top + b.y)}px)`;
      } else if (b.now) park(b);
    }
    if (!this.live) return [];
    const at = lay.flow[this.k],
      out = [
        [
          left,
          lay.foot - lay.total,
          left + Math.max(...lay.fit.w),
          top - lay.fit.rise,
        ],
        [left - lay.out, top - lay.fit.rise, left + lay.w + lay.out, top],
      ],
      under = at.filter((p) => p.y >= 0);
    if (lay.slots) out.push(...places(lay, this.k));
    else if (under.length)
      out.push([
        left,
        top + Math.min(...under.map((p) => p.y)),
        left + lay.w,
        top + Math.max(...under.map((p) => p.y + p.h)),
      ]);
    return out;
  }
  // Where a robot of this width in pixels can stand on the plank: "from" is where it gets on, clear of all words, and "x" is next to the letters. "side" is where the letters are, seen from there.
  perch(need) {
    const { w, fit, h, out, edge, less } = this.lay,
      y = h + fit.rise,
      // As the heading stands in this step.
      k = this.k > 0 ? less : 1,
      x0 = -w / 2,
      rows = this.rows.map((q) => ({
        y: y + (q.y - y) * k,
        end: x0 + (q.end - x0) * k,
      })),
      { end } = rows.at(-1),
      row = rows.length - 1,
      // Longer lines above are in the way of its head.
      right = Math.max(
        ...rows.filter((q) => q.y < y + need * 1.35).map((q) => q.end),
        end,
      );
    if (!edge) {
      // On the end that the last line leaves free, or not at all.
      const from = w / 2 + out - need * 0.55,
        x = right + need * 0.75;
      return x > from ? null : { from, x, y, row, side: -1 };
    }
    // Along the plank from the edge of the screen.
    const x = right + need * 0.95;
    // Its head must not reach into the menu.
    return x + need * 0.5 > w / 2 + out ||
      this.lay.total - y + this.lay.top - 50 < need * 1.35
      ? null
      : { from: w / 2 + out + need, x, y, row, side: -1, edge: true };
  }
  // Somebody bumped into a line of letters: the ones nearest rock the most.
  bump(row, power = 1, side = -1) {
    const line = this.letters.filter((l) => l.row === row);
    if (side < 0) line.reverse();
    animate(line, {
      tilt: [
        { to: (_, i) => (0.3 * power * -side) / (1 + i * 0.7), duration: 110 },
        { to: 0, ease: spring({ bounce: 0.6, duration: 480 }) },
      ],
      delay: stagger(38),
    });
  }
}
