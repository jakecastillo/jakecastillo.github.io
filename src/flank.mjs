// The whole toolkit on a wide screen: the names of the open stack stand beside its blocks, and the other stacks step aside for them. Only the arithmetic is in here, no page and no graphics.

// Between a name and whatever stands next to it, and between a name and its own block, in pixels.
const AIR = 8,
  NEXT = 4,
  // Around the letters of a name.
  PAD = [5, 2],
  LINE = 1.2,
  // The room this needs changes a little while the stage turns with the scroll.
  SPARE = 14;

export class Flank {
  // "words" has the name of every block, "stacks" the blocks of every stack from left to right, and "seat" where each block stands: [across, up].
  constructor({ words, stacks, seat }) {
    Object.assign(this, { words, stacks, seat });
    this.on = false;
    // The widest step to the side that any of the groups asks for, in blocks.
    this.most = 0;
    // Where the names of all groups stand on the screen. Nobody walks in front of them or behind them.
    this.put = [];
    this.middle = stacks.map((own) => {
      const x = own.map((i) => seat[i][0]);
      return (Math.min(...x) + Math.max(...x)) / 2;
    });
    this.high = stacks.map((own) => Math.max(...own.map((i) => seat[i][1])));
  }
  left(i, g) {
    return this.seat[i][0] < this.middle[g];
  }
  // Where the name of a block begins: just outside its side, at half its height. From here a stack leans a little and shows some of its depth, so the corner that sticks out furthest counts.
  anchor(i, g, at, by = 0) {
    const [x, y] = this.seat[i],
      way = this.left(i, g) ? -1 : 1,
      side = x + by + way * 0.5,
      ends = [-0.5, 0.5].flatMap((h) =>
        [-0.5, 0.5].map((z) => way * at(side, y + h, z)[0]),
      );
    return [way * (Math.max(...ends) + NEXT), at(side, y, 0.5)[1]];
  }
  // A name on one line, and broken in two where that makes it narrowest.
  sizes(text, type, wide) {
    const box = (lines) => ({
        text: lines.join("\n"),
        w: Math.ceil(Math.max(...lines.map(wide))) + 2 * PAD[0],
        h: Math.ceil(lines.length * type * LINE) + 2 * PAD[1],
      }),
      parts = text.split(" "),
      two = parts
        .slice(1)
        .map((_, k) =>
          box([parts.slice(0, k + 1).join(" "), parts.slice(k + 1).join(" ")]),
        )
        .sort((a, b) => a.w - b.w)[0];
    return [box([text]), two ?? box([text])];
  }
  // Every row of a stack and the button on top of it, as [left, top, right, bottom].
  boxes(j, at) {
    const x = this.middle[j],
      own = this.stacks[j].map((i) => this.seat[i]),
      all = [];
    for (let y = 0.5; y <= this.high[j]; y++) {
      const row = own.filter((s) => s[1] === y).map((s) => s[0]),
        px = [Math.min(...row) - 0.5, Math.max(...row) + 0.5].flatMap((a) =>
          [y - 0.5, y + 0.5].flatMap((b) =>
            [-0.5, 0.5].map((z) => at(a, b, z)),
          ),
        ),
        [a, b] = [0, 1].map((n) => px.map((p) => p[n]));
      all.push([
        Math.min(...a),
        Math.min(...b),
        Math.max(...a),
        Math.max(...b),
      ]);
    }
    const [a, b] = at(x, this.high[j] + 0.5, 0.5),
      { wide, tall } = this.caps[j];
    all.push([a - wide / 2, b - 8 - tall, a + wide / 2, b - 8]);
    return all;
  }
  // Where everything is as long as no stack has stepped aside.
  look(g, at) {
    return {
      ends: this.stacks[g].map((i) => this.anchor(i, g, at)),
      all: this.stacks.map((_, j) => this.boxes(j, at)),
      // As wide as a block is where the stacks look smallest.
      unit: Math.min(
        ...this.middle.map((x) => at(x + 1, 1, 0)[0] - at(x, 1, 0)[0]),
      ),
    };
  }
  // How far every stack steps aside for the names of stack "g", in blocks. All on one side go the same way together, so no gap between two of them ever gets smaller, also on the way from one group to the next. "spare" is the room left over, in pixels.
  steps(g, { ends, all, unit }, lay = this.lay[g]) {
    const names = this.stacks[g].map((i, n) => {
        const [x, y] = ends[n],
          { w, h } = lay[n],
          left = this.left(i, g);
        return {
          left,
          box: [left ? x - w : x, y - h / 2, left ? x : x + w, y + h / 2],
        };
      }),
      need = [0, 0];
    let l = Math.min(...all[g].map((b) => b[0]), ...names.map((n) => n.box[0])),
      r = Math.max(...all[g].map((b) => b[2]), ...names.map((n) => n.box[2]));
    all.forEach((own, j) => {
      const side = +(j > g);
      if (j !== g)
        for (const { left, box } of names)
          for (const b of own)
            if (left === !side && b[1] < box[3] + 3 && b[3] > box[1] - 3)
              need[side] = Math.max(
                need[side],
                AIR + (side ? box[2] - b[0] : b[2] - box[0]),
              );
    });
    all.forEach((own, j) => {
      if (j < g) l = Math.min(l, ...own.map((b) => b[0] - need[0]));
      if (j > g) r = Math.max(r, ...own.map((b) => b[2] + need[1]));
    });
    // Then all of them together, so that everything stays between the margins.
    const { from, to } = this,
      by = l < from ? from - l : Math.min(0, to - r);
    return {
      // The names, where they stand in the end.
      put: names.map(({ box: [a, b, c, d] }) => [a + by, b, c + by, d]),
      spare: to - from - (r - l),
      // Two names on one side stand clear of each other.
      free: names.every((a, n) =>
        names.every(
          (b, k) =>
            k <= n ||
            a.left !== b.left ||
            a.box[3] < b.box[1] ||
            b.box[3] < a.box[1],
        ),
      ),
      by: Float32Array.from(
        this.stacks,
        (_, j) => (by - (j < g ? need[0] : 0) + (j > g ? need[1] : 0)) / unit,
      ),
    };
  }
  // Breaks as few names as possible in this size of type, so that every group has room. Says whether it could.
  fit(at, { from, to, caps, type, wide }) {
    Object.assign(this, { from, to, caps, type, most: 0, put: [] });
    const sizes = this.words.map((t) => this.sizes(t, type, wide));
    this.lay = [];
    for (const [g, own] of this.stacks.entries()) {
      const now = this.look(g, at),
        all = own.map((i) => sizes[i]),
        // The longest are broken first.
        widths = all.map(([one]) => one.w).sort((a, b) => b - a);
      for (const most of [...new Set([...widths, 0])]) {
        const lay = all.map(([one, two]) => (one.w > most ? two : one)),
          { spare, free, by, put } = this.steps(g, now, lay);
        if (!free || spare < SPARE) continue;
        this.lay[g] = lay;
        this.put.push(...put);
        this.most = Math.max(this.most, ...by.map(Math.abs));
        break;
      }
      if (!this.lay[g]) return (this.on = false);
    }
    return (this.on = true);
  }
}
