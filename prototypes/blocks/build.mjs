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
const [before, after] = (await readFile(at("index.html"), "utf8")).split(
  "__JS__",
);
const page = before + script + after;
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
