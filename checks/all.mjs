// Every check, one line for each: node checks/all.mjs [names]
// Those that measure speed have the computer to themselves. The others share it, two at a time, because too many at once slow each other down until they fail for no reason.
import { spawn } from "node:child_process";
const life = [
    "find errors hands places reload linked",
    "change start turn menu low graphics",
    "bare paper grow links upset",
    "entries mishaps",
  ],
  alone = [["speed"], ["fast"]],
  shared = [
    ["touch"],
    ...life.map((parts) => ["life", ...parts.split(" ")]),
    ["work"],
    ["names"],
    ["frame"],
    ["crew"],
    ["clear"],
    ["post"],
    ["stay", "40"],
    ["clip"],
    ["even"],
    ["load"],
    ["read"],
    ["other"],
    ["story"],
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
      const label = name === "life" ? `life (${rest[0]} …)` : name;
      console.log(
        `${code ? "FAILED" : "ok    "} ${label}, ${Math.round((Date.now() - from) / 1000)} s`,
      );
      if (code) {
        failed++;
        console.log(said.trim().replace(/^/gm, "       "));
      }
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
