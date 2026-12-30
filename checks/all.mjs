// Every check, one line for each: node checks/all.mjs [names]
// Those that measure speed have the computer to themselves. The others share it, two at a time, because too many at once slow each other down until they fail for no reason.
import { spawn } from "node:child_process";
const life = [
    "find errors next places linked",
    "change start turn mishaps menu graphics",
    "bare paper grow links upset",
  ],
  alone = [["speed"], ["fast"]],
  shared = [
    ["crew", "walk"],
    ["touch"],
    ...life.map((parts) => ["life", ...parts.split(" ")]),
    ["crew", "stays"],
    ["crew", "leaves"],
    ["frame"],
    ["names"],
    ["read"],
    ["clip"],
    ["load"],
    ["story"],
    ["other"],
    ["site"],
  ],
  only = process.argv.slice(2),
  wanted = ([name]) => !only.length || only.includes(name);
let failed = 0;
const run = ([name, ...rest]) =>
  new Promise((done) => {
    const from = Date.now(),
      p = spawn(process.execPath, [`checks/${name}.mjs`, ...rest], {
        env: { PAGES: "2", ...process.env },
      });
    let said = "";
    for (const s of [p.stdout, p.stderr]) s.on("data", (d) => (said += d));
    p.on("close", (code) => {
      const label = rest.length
        ? `${name} (${rest[0]}${rest[1] ? " …" : ""})`
        : name;
      console.log(
        `${code ? "FAILED" : "ok    "} ${label}, ${Math.round((Date.now() - from) / 1000)} s`,
      );
      if (code) failed++;
      // What could not be tested is said even when all the rest is fine.
      if (code || /not tested|by chance/i.test(said))
        console.log(said.trim().replace(/^/gm, "       "));
      done();
    });
  });
for (const c of alone.filter(wanted)) await run(c);
const left = shared.filter(wanted);
await Promise.all(
  [0, 1].map(async () => {
    while (left.length) await run(left.shift());
  }),
);
console.log(failed ? `${failed} failed` : "all good");
process.exitCode = failed ? 1 : 0;
