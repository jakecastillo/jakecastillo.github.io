// Bundles src/ and inlines it into index.html, so dist/index.html opens straight from disk.
//   node build.mjs [--open]
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";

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
      .map((t) => `<li data-t="${escape(t)}">${escape(t)}</li>`)
      .join("");
    return `<section data-b="cube" data-tone="tools" data-g="${i}"${i === motion.slides.length ? ' data-alone=""' : ""}><span class="was" id="skills-${were[k]}"></span><div class="in"><h2>${head}</h2><div class="copy"><ul class="tools" role="list">${list}</ul></div></div></section>`;
  })
  .join("\n    ");
const face = (path, stretch, range) =>
  `@font-face{font-family:Archivo;src:url(${path}) format("woff2");font-weight:450 830;font-stretch:${stretch};font-display:swap;${range}}`;
const fills = {
  __CSS__: await text("page.css"),
  __FONT__:
    face(
      await inline("src/data/archivo.woff2", "font/woff2"),
      "100% 125%",
      "",
    ) +
    face(
      await inline("src/data/archivo-ext.woff2", "font/woff2"),
      "100% 125%",
      "unicode-range:U+100-101,U+112-113,U+12A-12B,U+14C-14D,U+16A-16B",
    ),
  __TOOLS__: tools,
  __FACE__: await inline("../../public/portrait/jake-320.webp", "image/webp"),
  __JS__: script,
};
let page = await text("index.html");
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
