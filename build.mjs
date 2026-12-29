// Bundles src/ and inlines it into index.html, so dist/index.html opens straight from disk.
//   node build.mjs [--open]
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build, transform } from "esbuild";
import { picture } from "./draw.mjs";
import { icon, sheet } from "./icons.mjs";
import {
  GROUPS,
  INK,
  M as motion,
  OWN,
  SHELVES,
  paintOf,
  reads,
} from "./src/builds.mjs";
import { LOOK, lookOf } from "./src/looks.mjs";
import { pack, unpack } from "./src/falls.mjs";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
// The recorded falls are most of the page. They are packed on the way into it, and the files of the planners stay as they are.
const falls = {
  name: "falls",
  setup: (b) =>
    b.onLoad({ filter: /data[\\/]motion\.json$/ }, async ({ path }) => {
      const all = JSON.parse(await readFile(path, "utf8"));
      for (const leg of [...all.legs, all.fall0, all.fall9]) {
        const raw = Uint8Array.from(Buffer.from(leg.fall, "base64")),
          text = Buffer.from(pack(new Int16Array(raw.buffer))).toString(
            "base64",
          );
        if (Buffer.compare(raw, new Uint8Array(unpack(text).buffer)))
          throw new Error("a recorded fall does not survive packing");
        leg.fall = text;
      }
      return { contents: JSON.stringify(all), loader: "json" };
    }),
};
const { outputFiles } = await build({
  plugins: [falls],
  entryPoints: [at("src/main.mjs")],
  bundle: true,
  minify: true,
  format: "esm",
  write: false,
  logLevel: "warning",
});
// "</script" inside the bundle would end the inline script early.
const script = outputFiles[0].text.replaceAll("</script", "<\\/script");
const text = (path) => readFile(at(path), "utf8");
const inline = async (path, type) =>
  `data:${type};base64,${(await readFile(at(path))).toString("base64")}`;
const escape = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
// The list of all tools, one line for each group.
const tools = SHELVES.map((k) => {
  const { name, items } = motion.names[k];
  // In four columns. Long names take two, and the name of the group stands next to all lines.
  const long = (t) => t.length > 13;
  let at = 0;
  for (const t of items) {
    if (long(t) && at % 4 === 3) at++;
    at += long(t) ? 2 : 1;
  }
  return `<p class="row g${k}" style="--n:${Math.ceil(at / 4)}"><b>${escape(name)}</b> ${items.map((t) => `<span${long(t) ? ' class="long"' : ""} data-t="${escape(t)}">${icon(t)}${escape(t)}</span>`).join(" ")}</p>`;
}).join("");
// The same list for the scene: the groups as buttons, and the tools of the one that is open.
const shelf =
  SHELVES.map(
    (k) =>
      `<button type="button" class="g${k}" data-shelf="${k}" aria-pressed="false">${escape(motion.names[k].name)}</button>`,
  ).join(" ") +
  `<p aria-live="polite"><span data-of="-1">Pick a group to read its names, or <span class="mouse">point at</span><span class="finger">tap</span> a block.</span>${SHELVES.map((k) => `<span data-of="${k}">${motion.names[k].items.map(escape).join(", ")}</span>`).join("")}</p>`;
const face = async (path, weight) =>
  `@font-face{font-family:"Blocks Sans";src:url(${await inline(path, "font/woff2")}) format("woff2");font-weight:${weight};font-display:block}`;
// The pictures of the page without the scene.
const pics = {
  top: ["cube", { yaw: 0.62, tip: 0.36 }],
  architecture: ["cloud", { yaw: -0.5, tip: 0.2 }],
  "ai-work": ["laptop", { yaw: 0.42, tip: 0.17 }],
  delivery: ["gate", { yaw: 0.98, tip: 0.4 }],
  security: ["lock", { yaw: 0.42, tip: 0.2 }],
  "lead-work": ["lighthouse", { yaw: 0.36, tip: 0.18 }],
  history: ["stairs", { yaw: -0.16, tip: 0.2 }],
  skills: ["cube", { yaw: 0.5, stage: 4 }],
  "skills-cloud": ["cube", { yaw: 0.5, stage: 1 }],
  "skills-ai": ["cube", { yaw: 0.5 }],
  approach: ["bridge", { yaw: 0.5, tip: 0.26 }],
  away: ["camera", { yaw: 0.25, tip: 0.14 }],
  games: ["arcade", { yaw: -0.35, tip: 0.16 }],
  cars: ["car", { yaw: 0.9, tip: 0.2 }],
  contact: ["table", { yaw: 0.42, tip: 0.26 }],
};
// Plates have the colour of their part of the build, in the scene and here.
const plates = (html) =>
  [...new Set([...html.matchAll(/data-paint="([^"]+)"/g)].map((m) => m[1]))]
    .map((p) => {
      const c = paintOf(...p.split(" "));
      return `[data-paint="${p}"]{--p:${c};--q:${reads(c)}}`;
    })
    .join("");
// So does the ground of every chapter. The overview of the text page has a dark one of its own, and the toolkit the ground of the page.
const grounds = (html) =>
  [...html.matchAll(/<section\s([^>]+)>/g)]
    .map(([, all]) => {
      const { id, ...of } = Object.fromEntries(
          [...all.matchAll(/(?:data-)?(id|b|n|tone)="([^"]+)"/g)].map((m) =>
            m.slice(1),
          ),
        ),
        { g } = LOOK[lookOf(of)];
      return id === "work" || of.tone === "tools"
        ? ""
        : `#${id}{--b:${g};${reads(g) === INK ? "" : "--i:var(--cream);"}}`;
    })
    .join("");
// And the names of the groups. The first one is lighter there: its own colour is the ground of the toolkit.
const groups = GROUPS.map((c, k) => (k ? `.g${k}{--c:${c}}` : "")).join("");
const flat = async (css) =>
  (
    await transform(css, {
      loader: "css",
      minify: true,
      target: ["chrome105", "safari15.4", "firefox110"],
    })
  ).code;
// The picture while the page loads: 64 blocks of three sides each. They come from below upwards.
const opening = JSON.parse(await text("src/data/first.json")),
  first = `<svg viewBox="0 0 ${opening.size.join(" ")}">${opening.blocks
    .map(({ g, level, sides }, i) => {
      const n = level * 9 + ((i * 7) % 9);
      return `<g style="--n:${n}">${sides
        .map(
          (q, k) =>
            `<path fill="${opening.fills[g][k]}" d="M${q.map((v) => v.join(" ")).join("L")}z"/>`,
        )
        .join("")}</g>`;
    })
    .join("")}</svg>`;
const fills = {
  __FIRST__: first,
  __GROUNDS__: JSON.stringify(
    opening.grounds ?? { ids: {}, all: [["#2440e0", "#fffaf0"]] },
  ),
  __CSS__:
    (await text("page.css")) +
    groups +
    (await flat(
      (await text("text.css")).replace(
        "@grounds;",
        grounds(await text("index.html")),
      ),
    )) +
    plates(await text("index.html")),
  __FONT__:
    (await face("src/data/text.woff2", "440 750")) +
    (await face("src/data/sign.woff2", "850")),
  __TOOLS__: tools,
  __SHELF__: shelf,
  __FACE__: await inline("../../public/portrait/jake-320.webp", "image/webp"),
  __JS__: script,
};
// {icon:name} in the page becomes that icon. All of them together are one sheet of symbols.
const told = [];
let page = (await text("index.html"))
  .replace(/\{icon:([\w-]+)\}/g, (_, n) => icon(n))
  // {tool:name} is a tool in a sentence, with its logo on the colour of its group.
  .replace(/\{tool:([^}]+)\}(,?)/g, (_, raw, comma) => {
    const t = raw.replace(/\s+/g, " ");
    told.push(t);
    const k = motion.names.findIndex((g) => g.items.includes(t));
    // The comma stays on the line of its tool.
    return `<span class="item"><span class="tool g${k}" data-t="${escape(t)}">${icon(t)}${escape(t)}</span>${comma}</span>`;
  });
for (const [id, [name, view]] of Object.entries(pics)) {
  const at_ =
      page.indexOf(`<section id="${id}"`) + 1 ||
      page.search(new RegExp(`<section\\s+id="${id}"`)) + 1,
    end = page.indexOf("</section>", at_),
    last = page.lastIndexOf("</div>", end);
  if (!at_) throw new Error(`no section ${id}`);
  page =
    page.slice(0, last) +
    `<div class="pic" aria-hidden="true">${picture(name, view)}</div>` +
    page.slice(last);
}
{
  const all = motion.names.flatMap((g) => g.items);
  // The list of the whole toolkit has all of them. The topics before it name the main ones, each once.
  for (const t of told)
    if (!all.includes(t) || told.indexOf(t) !== told.lastIndexOf(t))
      throw new Error(`"${t}" is unknown or named twice`);
  // Where a topic leaves tools of its groups out, it says that there are more.
  for (const [, groups, words] of page.matchAll(
    /data-groups="([\d ]+)"([\s\S]*?)<\/section>/g,
  )) {
    const own = groups.split(" ").flatMap((k) => motion.names[k].items),
      left = own.some((t) => !words.includes(`data-t="${escape(t)}"`));
    if (left !== /More in the whole toolkit/.test(words))
      throw new Error(`the link to the whole toolkit is wrong in ${groups}`);
  }
}
// The signs on the parts of the builds: data-signs="step|parts|icon,icon".
for (const [, all] of page.matchAll(/data-signs="([^"]+)"/g))
  for (const part of all.replace(/\s+/g, " ").split(";"))
    for (const n of part.split("|")[2].split(",")) if (n.trim()) icon(n.trim());
for (const n of OWN) icon(n);
fills.__ICONS__ = sheet();
for (const [mark, value] of Object.entries(fills)) {
  // The portrait stands at the opening and beside the address.
  const parts = page.split(mark);
  if (parts.length !== (mark === "__FACE__" ? 3 : 2))
    throw new Error(`${mark}: found ${parts.length - 1} times in index.html`);
  page = parts.join(value);
}
await mkdir(at("dist"), { recursive: true });
await writeFile(at("dist/index.html"), page);
const kb = (bytes) => Math.round(bytes / 1024);
console.log(
  `dist/index.html: ${kb(Buffer.byteLength(page))} KB, ${kb(gzipSync(page).length)} KB compressed`,
);
if (process.argv.includes("--open")) {
  const opener = { darwin: "open", win32: "explorer" }[process.platform];
  execFile(opener ?? "xdg-open", [at("dist/index.html")]);
}
