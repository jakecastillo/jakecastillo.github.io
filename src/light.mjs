// The light of the room around the scene, as the blurred pictures that Three.js reads for rough surfaces. Making them takes a phone more than a second, and they are always the same: plan/light.mjs has done it.
// The sharpest ones are left out. Only the smallest lenses are shiny enough to miss them.
export const WIDE = 336,
  HIGH = 128;
const SIZE = WIDE * HIGH;
// Red, green and blue one after the other. Every value is what is left after guessing it from its neighbours, with the low and the high bytes apart: that compresses to a fifth.
export const pack = (from) => {
  const to = new Uint8Array(SIZE * 6);
  for (let c = 0; c < 3; c++)
    for (let i = 0; i < SIZE; i++) {
      const at = (n) => from[n * 4 + c] ?? 0,
        v = ((at(i) - at(i - 1) - at(i - WIDE) + at(i - WIDE - 1)) << 16) >> 16,
        z = ((v << 1) ^ (v >> 15)) & 65535;
      to[c * SIZE + i] = z & 255;
      to[(c + 3) * SIZE + i] = z >> 8;
    }
  return to;
};
export const unpack = (from) => {
  const to = new Uint16Array(SIZE * 4);
  for (let c = 0; c < 3; c++)
    for (let i = 0, n = c; i < SIZE; i++, n += 4) {
      const z = from[c * SIZE + i] | (from[(c + 3) * SIZE + i] << 8);
      to[n] =
        ((z >>> 1) ^ -(z & 1)) +
        (i ? to[n - 4] : 0) +
        (i < WIDE ? 0 : to[n - WIDE * 4]) -
        (i > WIDE ? to[n - WIDE * 4 - 4] : 0);
    }
  // One, as a half float.
  for (let n = 3; n < to.length; n += 4) to[n] = 0x3c00;
  return to;
};
