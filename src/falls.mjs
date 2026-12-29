// The recorded falls, as they travel in the page. Every value is what is left after guessing it from the two before it, with the low and the high bytes apart: that compresses to almost half.
// 64 blocks of three coordinates and four numbers for the turn.
const EACH = 64 * 7;
export const pack = (from) => {
  const n = from.length,
    to = new Uint8Array(n * 2);
  let k = 0;
  for (let c = 0; c < EACH; c++) {
    let p = 0,
      q = 0;
    for (let i = c; i < n; i += EACH, k++) {
      // Wrapped to 16 bits, and with the sign in the lowest one.
      const v = ((from[i] - (2 * p - q)) << 16) >> 16,
        z = ((v << 1) ^ (v >> 15)) & 65535;
      to[k] = z & 255;
      to[n + k] = z >> 8;
      q = p;
      p = from[i];
    }
  }
  return to;
};
export const unpack = (text) => {
  const from = atob(text),
    n = from.length / 2,
    to = new Int16Array(n);
  let k = 0;
  for (let c = 0; c < EACH; c++) {
    let p = 0,
      q = 0;
    for (let i = c; i < n; i += EACH, k++) {
      const z = from.charCodeAt(k) | (from.charCodeAt(n + k) << 8);
      to[i] = 2 * p - q + ((z >>> 1) ^ -(z & 1));
      q = p;
      p = to[i];
    }
  }
  return to;
};
