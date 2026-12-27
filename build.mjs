// Bundles src/ and inlines it into index.html, so dist/index.html opens straight from disk.
//   node build.mjs [--open]
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
import { icon, sheet } from "./icons.mjs";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const { outputFiles } = await build({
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
const motion = JSON.parse(await text("src/data/motion.json"));
const escape = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
// What the groups are called in links to the site as it was before.
const were = "cloud ai languages fullstack backend delivery security".split(
  " ",
);
// One section per toolkit group, in the order the pieces leave the cube.
const tools = [...motion.slides.map((s) => s.k), motion.last]
  .map((k, i) => {
    const { name, items } = motion.names[k];
    const words = name.split(" ");
    const cut = Math.ceil(words.length / 2);
    const head = [words.slice(0, cut), words.slice(cut)]
      .filter((w) => w.length)
      .map((w) => `<span>${escape(w.join(" "))}</span>`)
      .join(" ");
    const list = items
      .map((t) => `<li data-t="${escape(t)}">${icon(t)}${escape(t)}</li>`)
      .join("");
    return `<section id="skills-${were[k]}" data-b="cube" data-tone="tools" data-g="${i}"${i === motion.slides.length ? ' data-alone=""' : ""}><div class="in"><h2>${head}</h2><div class="copy"><ul class="tools" role="list">${list}</ul></div></div></section>`;
  })
  .join("\n    ");
const face = async (path, weight) =>
  `@font-face{font-family:"Blocks Sans";src:url(${await inline(path, "font/woff2")}) format("woff2");font-weight:${weight};font-display:swap}`;
const fills = {
  __CSS__: await text("page.css"),
  __FONT__:
    (await face("src/data/text.woff2", "440 750")) +
    (await face("src/data/sign.woff2", "850")),
  __TOOLS__: tools,
  __FACE__: await inline("../../public/portrait/jake-320.webp", "image/webp"),
  __JS__: script,
};
// {icon:name} in the page becomes that icon. All of them together are one sheet of symbols.
let page = (await text("index.html")).replace(/\{icon:([\w-]+)\}/g, (_, n) =>
  icon(n),
);
fills.__ICONS__ = sheet();
for (const [mark, value] of Object.entries(fills)) {
  const [before, after, more] = page.split(mark);
  if (after === undefined || more !== undefined)
    throw new Error(`${mark} must appear once in index.html`);
  page = before + value + after;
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
