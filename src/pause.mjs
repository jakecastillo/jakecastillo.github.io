// The start is a lot of work for a phone. Between its steps the browser gets its turn, so that the opening moves and a tap is answered.
export const pause = () =>
  globalThis.scheduler?.yield?.() ?? new Promise((done) => setTimeout(done));
