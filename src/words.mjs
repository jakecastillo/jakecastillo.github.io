// The signs: headings are solid letters stacked on the edge of a board, and the text below is the page's own HTML laid over the face of a board in the scene.
// Everything on a sign is measured in CSS pixels, so the text is always the size the style sheet asks for.
import * as T from "three";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { animate, spring, stagger } from "animejs";
import FACE from "./data/letters.json";

const font = new FontLoader().parse(FACE),
  shapes = {},
  LEAD = 1.06,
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

// The largest setting of a heading that fits, trying every way to break it into up to four lines.
export function fit(
  parts,
  wide,
  tall,
  most,
  // same: the letters have the colour of the board. least: below this size a stranded short word is the smaller evil.
  { free = false, same = false, edge = false, least = 0, floor = 0 } = {},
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
    best.size *
    (edge || (same && /[gjpqy,]/.test(best.lines.at(-1))) ? 0.23 : 0.12);
  return best;
}
export const headHeight = (f) =>
  f.size * (f.lines.length * LEAD - 0.27) + f.rise;

// Maps a flat w by h element onto four corners on the screen.
function homography(w, h, [a, b, c, d]) {
  const sx = a[0] - b[0] + c[0] - d[0],
    sy = a[1] - b[1] + c[1] - d[1],
    dx1 = b[0] - c[0],
    dx2 = d[0] - c[0],
    dy1 = b[1] - c[1],
    dy2 = d[1] - c[1],
    den = dx1 * dy2 - dx2 * dy1,
    g = (sx * dy2 - dx2 * sy) / den,
    k = (dx1 * sy - sx * dy1) / den;
  return `matrix3d(${[
    (b[0] - a[0] + g * b[0]) / w,
    (b[1] - a[1] + g * b[1]) / w,
    0,
    g / w,
    (d[0] - a[0] + k * d[0]) / h,
    (d[1] - a[1] + k * d[1]) / h,
    0,
    k / h,
    0,
    0,
    1,
    0,
    a[0],
    a[1],
    0,
    1,
  ]
    .map((v) => +v.toFixed(7))
    .join(",")})`;
}

const v3 = new T.Vector3();
export class Sign {
  constructor(scene, still) {
    this.still = still;
    this.g = new T.Group();
    this.g.visible = false;
    this.flap = new T.Group();
    this.type = new T.Group();
    this.frame = new T.Group();
    this.g.add(this.flap, this.type, this.frame);
    this.front = new T.MeshStandardMaterial({
      roughness: 1,
      envMapIntensity: 0,
    });
    this.side = new T.MeshStandardMaterial({ roughness: 0.6 });
    this.face = new T.MeshStandardMaterial({ roughness: 0.85 });
    this.wood = new T.MeshStandardMaterial({ roughness: 0.8 });
    this.trim = new T.MeshStandardMaterial({ roughness: 0.7 });
    this.board = this.part(this.flap, this.face);
    this.strip = this.part(this.flap, this.trim);
    this.plank = new T.MeshStandardMaterial({ roughness: 0.6 });
    this.bars = [this.wood, this.wood, this.plank].map((m) =>
      this.part(this.frame, m),
    );
    this.letters = [];
    this.turn = { v: 0 };
    this.show = 0;
    this.lay = null;
    scene.add(this.g);
  }
  part(to, material) {
    const m = new T.Mesh(box, material);
    m.castShadow = m.receiveShadow = true;
    to.add(m);
    return m;
  }
  // lay: {w, h, fit, copy, ink, side, board, wood}
  set(lay, wait = 0) {
    this.lay = lay;
    this.live = true;
    this.g.visible = true;
    this.side.color.set(lay.side);
    // Part of the light comes from the sign itself, so the words read the same at noon and at night.
    for (const [m, c, glow] of [
      [this.face, lay.board, lay.night ? 0.8 : 0.55],
      [this.front, lay.ink, lay.night ? 0.9 : 0.5],
    ]) {
      m.color.set(c).multiplyScalar(0.42);
      m.emissive.set(c).multiplyScalar(glow);
    }
    this.wood.color.set(lay.wood);
    this.trim.color.set(lay.trim);
    this.strip.scale.set(lay.w, lay.fit.rise, THICK);
    this.strip.position.set(0, (lay.h + lay.fit.rise) / 2, 0);
    this.board.scale.set(lay.w, lay.h, THICK);
    this.board.position.set(0, 0, 0);
    this.flap.position.set(0, lay.h / 2, 0);
    this.type.clear();
    this.letters = [];
    this.rows = [];
    const { size, lines, w } = lay.fit,
      deep = size * DEEP;
    lines.forEach((text, row) => {
      const y =
        lay.h + 1 + lay.fit.rise + (lines.length - 1 - row) * size * LEAD;
      let x = -lay.w / 2 + (lay.pad || 0);
      this.rows.push({ y, end: x + w[row] });
      for (const ch of text) {
        if (ch !== " ") {
          const m = new T.Mesh(shape(ch), [this.front, this.side]);
          m.scale.setScalar(size);
          m.castShadow = m.receiveShadow = true;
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
    this.ledge(null);
    const on = this.still;
    this.turn.v = on ? 0 : 1.5;
    this.show = +on;
    if (on) return;
    animate(this.turn, {
      v: 0,
      duration: 420,
      delay: wait,
      ease: "outBack(1.4)",
    });
    this.letters.forEach((l) => {
      l.dy = lay.fall;
      l.size = 0;
    });
    animate(this.letters, {
      size: { to: 1, duration: 120, ease: "linear" },
      dy: 0,
      ease: "outExpo",
      duration: 620,
      delay: stagger(13, { start: wait, from: "random" }),
    });
  }
  // Posts carry the board when it hangs above the floor.
  posts(up) {
    if (!this.lay) return;
    [0, 1].forEach((k) => {
      const b = this.bars[k];
      b.visible = up > 1;
      b.scale.set(10, up, 8);
      b.position.set((k ? 1 : -1) * this.lay.w * this.lay.legs, -up / 2, -4);
    });
  }
  // A plank in the robot's own colour slides out next to a line just before it lands there.
  ledge(place, out, colour) {
    const b = this.bars[2];
    if (!place) {
      b.visible = false;
      return;
    }
    const wide = place.need * 1.05,
      deep = Math.max(7, place.need * 0.14);
    if (colour) this.plank.color.copy(colour);
    b.visible = out > 0.01 && !place.top;
    b.scale.set(Math.max(0.01, wide * out), deep, THICK);
    b.position.set(
      place.x - wide / 2 + (wide * out) / 2,
      place.y - deep / 2,
      -2,
    );
  }
  leave() {
    if (!this.live) return;
    this.live = false;
    if (this.still) {
      this.g.visible = false;
      this.show = 0;
      this.lay.copy.style.opacity = 0;
      this.lay.copy.style.pointerEvents = "none";
      return;
    }
    const token = (this.gone = {});
    animate(this.turn, { v: -1.5, duration: 200, ease: "inQuad" });
    animate(this.letters, {
      dy: -60,
      tilt: () => Math.random() * 2 - 1,
      size: { to: 0, ease: "inQuad" },
      duration: 210,
      ease: "inQuad",
      delay: stagger(3, { from: "random" }),
      onComplete: () => {
        if (this.gone === token && !this.live) this.g.visible = false;
      },
    });
  }
  // Where the sign stands: "at" is its foot, "up" how far the board hangs above the floor, "scale" the size of one pixel there.
  stand({ at, yaw, lean, scale, up }) {
    this.g.position.copy(at);
    this.g.rotation.set(-lean, yaw, 0, "YXZ");
    this.g.scale.setScalar(scale);
    this.posts(up / scale);
    this.g.updateMatrixWorld();
  }
  world(x, y, z = 0) {
    return v3.set(x, y, z).applyMatrix4(this.g.matrixWorld);
  }
  update(dt) {
    if (!this.g.visible) {
      this.show = 0;
      return;
    }
    this.flap.rotation.x = this.turn.v;
    this.flap.visible = Math.abs(this.turn.v) < 1.49;
    const spread = 1 - Math.min(1, Math.abs(this.turn.v) / 1.5);
    this.frame.scale.y = Math.max(0.001, spread);
    for (const l of this.letters) {
      if (l.held) continue;
      const half = l.w / 2;
      l.m.position.set(
        l.x + half - half * Math.cos(l.tilt),
        l.y + l.dy - half * Math.sin(l.tilt),
        l.z,
      );
      l.m.rotation.set(l.lean, 0, l.tilt);
      l.m.scale.setScalar(Math.max(0.0001, l.size) * this.lay.fit.size);
      l.m.visible = l.size > 0.01;
    }
    const want = this.live && Math.abs(this.turn.v) < 0.7 ? 1 : 0;
    this.show = this.still
      ? want
      : Math.max(0, Math.min(1, this.show + (want ? dt / 0.14 : -dt / 0.06)));
  }
  // Lays the HTML over the board and returns the areas on screen that belong to words.
  print(project) {
    const { lay } = this;
    if (!lay) return [];
    const c = lay.copy.style;
    c.opacity = this.show.toFixed(3);
    c.pointerEvents = this.show > 0.6 ? "auto" : "none";
    // Words nobody can see lie flat: a sign seen edge-on would stretch them across half the page.
    if (!this.g.visible || !this.show) {
      c.transform = "none";
      if (!this.live) return [];
    }
    this.flap.updateMatrixWorld(true);
    const { w, h } = lay,
      corner = (x, y, z, m) => project(v3.set(x, y, z).applyMatrix4(m)),
      z = THICK / 2 + 0.6,
      q = [
        [-w / 2, h / 2],
        [w / 2, h / 2],
        [w / 2, -h / 2],
        [-w / 2, -h / 2],
      ].map(([x, y]) => corner(x, y, z, this.flap.matrixWorld));
    if (this.show) c.transform = homography(w, h, q);
    if (!this.live) return [];
    const wide = Math.max(...lay.fit.w),
      top = this.rows[0].y + lay.fit.size * 0.74,
      t = [
        [-w / 2, top],
        [-w / 2 + wide, top],
        [-w / 2 + wide, h],
        [-w / 2, h],
      ].map(([x, y]) => corner(x, y, z, this.g.matrixWorld)),
      bound = (p) => [
        Math.min(...p.map((v) => v[0])),
        Math.min(...p.map((v) => v[1])),
        Math.max(...p.map((v) => v[0])),
        Math.max(...p.map((v) => v[1])),
      ];
    return [bound(q), bound(t)];
  }
  // Free places beside the lines, for a robot of this width in pixels. Whoever stands there must not reach into the letters above.
  // On a phone the way up would lead across the line below, so there it has to end earlier.
  perches(need, tight) {
    const right = Math.max(-this.lay.w / 2 + Math.max(...this.lay.fit.w), 0),
      tall = need * 1.35,
      out = [];
    this.rows.forEach((row, i) => {
      const edge = i === this.rows.length - 1 ? this.lay.w / 2 : right,
        above = this.rows.filter((q) => q.y > row.y && q.y < row.y + tall),
        from = Math.max(row.end, ...above.map((q) => q.end)),
        free = edge - from,
        top = i === this.rows.length - 1;
      if (tight && this.rows.some((q) => q.y < row.y && q.end > from)) return;
      if (free > need * 1.2)
        out.push({
          x: from + need * 0.62,
          to: edge - need * 0.4,
          // The last line has the strip along the board to stand on.
          y: top ? this.lay.h + this.lay.fit.rise : row.y,
          need,
          row: i,
          top,
          free: top ? free + need : free,
        });
    });
    return out.sort((a, b) => b.free - a.free);
  }
  // Somebody bumped into a line of letters: the ones nearest rock the most.
  bump(row, power = 1) {
    const line = this.letters.filter((l) => l.row === row).reverse();
    animate(line, {
      tilt: [
        { to: (_, i) => (0.3 * power) / (1 + i * 0.7), duration: 110 },
        { to: 0, ease: spring({ bounce: 0.6, duration: 480 }) },
      ],
      delay: stagger(38),
    });
  }
}
