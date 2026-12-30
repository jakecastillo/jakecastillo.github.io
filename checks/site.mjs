// The site as visitors, search engines and link previews get it, from a server like GitHub Pages. Quick, and the only check of the page that needs no graphics, so CI runs it before each release.
//   node checks/site.mjs   After a build.
import { createServer } from "node:http";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import { launch, listen } from "./page.mjs";
const out = fileURLToPath(new URL("../out", import.meta.url)),
  home = "https://jakecastillo.github.io/",
  bad = [],
  must = (ok, what) => ok || bad.push(what),
  read = (path) => readFileSync(`${out}/${path}`, "utf8"),
  types = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".xml": "application/xml",
    ".txt": "text/plain",
    ".webmanifest": "application/manifest+json",
  };
let lost = "";
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, home).pathname);
  let file = out + path,
    status = 200;
  if (existsSync(file) && statSync(file).isDirectory()) file += "/index.html";
  if (path.includes("..") || (lost && path.includes(lost)) || !existsSync(file))
    [file, status] = [`${out}/404.html`, 404];
  res
    .writeHead(status, { "Content-Type": types[extname(file)] ?? "text/plain" })
    .end(readFileSync(file));
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const at = `http://127.0.0.1:${server.address().port}/`,
  html = read("index.html"),
  scene = html.match(/src="(scene\.\w+\.js)"/)?.[1],
  one = (re, what) => {
    const all = [...html.matchAll(re)];
    must(all.length === 1, `${what}: ${all.length} times`);
    return all[0]?.[1] ?? "";
  };
// What search engines read.
must(html.length < 1_900_000, "the page is too long for search engines");
const title = one(/<title>([^<]+)</g, "title"),
  about = one(/name="description"\s+content="([^"]+)"/g, "description");
must(title.length <= 60, `title has ${title.length} characters`);
must(
  about.length >= 70 && about.length <= 160,
  `description has ${about.length} characters`,
);
must(one(/rel="canonical" href="([^"]+)"/g, "canonical") === home, "canonical");
must(!/noindex/.test(html), "the page asks not to be listed");
one(/<h1[\s>]/g, "h1");
const facts = JSON.parse(one(/ld\+json">(.+?)<\/script>/g, "facts"));
for (const type of ["WebSite", "ProfilePage"])
  must(
    facts["@graph"].some((x) => x["@type"] === type),
    `no ${type}`,
  );
must(read("robots.txt").includes(`${home}sitemap.xml`), "robots.txt");
must(read("sitemap.xml").includes(`<loc>${home}</loc>`), "sitemap.xml");
// Every file that is named exists, and pictures have the size that is written beside them.
const named = [
  ...[...html.matchAll(/<link [^>]*href="([^"]+)"/g)].map((m) => m[1]),
  one(/og:image" content="([^"]+)"/g, "og:image"),
  facts["@graph"][1].mainEntity.image,
  ...JSON.parse(read("site.webmanifest")).icons.map((i) => i.src),
].map((path) => path.replace(home, "").replace(/^\//, "") || "index.html");
for (const path of named)
  must(existsSync(`${out}/${path}`), `${path} is missing`);
const wide = (path) => {
  const b = readFileSync(`${out}/${path}`);
  return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`;
};
must(wide("og.png") === "1200x630", "size of og.png");
must(statSync(`${out}/og.png`).size < 600_000, "og.png is too heavy");
for (const i of JSON.parse(read("site.webmanifest")).icons)
  must(wide(i.src) === i.sizes, `size of ${i.src}`);
// Links inside the page lead somewhere.
for (const [, id] of html.matchAll(/href="#([^"]+)"/g))
  must(html.includes(`id="${id}"`), `#${id} leads nowhere`);
const b = await launch(),
  seen = async (p) =>
    p.evaluate(() => {
      const h = document.querySelector("h1").getBoundingClientRect();
      return (
        h.width > 0 &&
        !document.documentElement.classList.contains("boot") &&
        document.querySelector("main").innerText.length > 2000
      );
    });
const open = async (options, path = "", loud = true) => {
  const p = await b.newPage(options);
  if (loud) listen(p, (e) => bad.push(`${path || "/"}: ${e}`));
  await p.goto(at + path);
  return p;
};
await Promise.all([
  (async () => {
    const p = await open({ viewport: { width: 1280, height: 800 } });
    await p.waitForFunction(
      () => !document.documentElement.classList.contains("boot"),
      null,
      { timeout: 20000 },
    );
    must(await seen(p), "no words on the page");
  })(),
  (async () => {
    const p = await open({ javaScriptEnabled: false });
    must(
      (await p.locator("main").innerText()).length > 2000,
      "no words without JavaScript",
    );
  })(),
  // The addresses of earlier versions.
  ...readdirSync(out, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(`${out}/${d.name}/index.html`))
    .map(async ({ name }) => {
      const p = await open({}, `${name}/`);
      await p.waitForURL((u) => u.pathname === "/" && u.hash.length > 1);
      must(
        await p.evaluate(
          () => !!document.getElementById(location.hash.slice(1)),
        ),
        `${name} leads nowhere`,
      );
    }),
  (async () => {
    const p = await open({}, "no/such/page", false);
    must(/missing/.test(await p.locator("h1").innerText()), "no 404 page");
    must(
      await p.evaluate(() => document.images[0].naturalWidth > 0),
      "no logo on the 404 page",
    );
    await p.locator("a").click();
    must(new URL(p.url()).pathname === "/", "no way back from the 404 page");
  })(),
]);
// Just after a release, an old page can ask for a scene that is gone. The words must come at once.
lost = scene;
{
  const p = await open({}, "", false);
  must(
    await p
      .waitForFunction(
        () => !document.documentElement.classList.contains("boot"),
        null,
        { timeout: 3000 },
      )
      .then(
        () => true,
        () => false,
      ),
    "no words when the scene does not arrive",
  );
}
await b.close();
server.close();
console.log(bad.length ? bad.join("\n") : "the site is complete");
process.exitCode = bad.length ? 1 : 0;
