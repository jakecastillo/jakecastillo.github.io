// Draws the icons from public/icon.svg, and the picture that stands for the page where somebody shares its address.
//   node plan/brand.mjs   After a new build. Writes public/favicon.ico, public/icons/ and public/og.png.
import { readFile, writeFile } from "node:fs/promises";
import { launch, visit } from "../checks/page.mjs";
const at = (path) => new URL(`../public/${path}`, import.meta.url),
  logo = `data:image/svg+xml;base64,${(await readFile(at("icon.svg"))).toString("base64")}`,
  b = await launch();
const draw = async (size, share, ground = "transparent") => {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(
    `<body style="margin:0;height:100vh;display:grid;place-items:center;background:${ground}"><img src="${logo}" width="${Math.round(size * share)}">`,
  );
  await p.waitForFunction(() => document.images[0].complete);
  const png = await p.screenshot({ omitBackground: true });
  await p.close();
  return png;
};
// Search engines and older browsers want this one. It holds a picture for each size.
const sizes = [16, 32, 48],
  pngs = await Promise.all(sizes.map((s) => draw(s, 1))),
  head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
sizes.forEach((s, i) => {
  const e = 6 + 16 * i;
  head.writeUInt8(s, e);
  head.writeUInt8(s, e + 1);
  head.writeUInt16LE(1, e + 4);
  head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(pngs[i].length, e + 8);
  head.writeUInt32LE(
    head.length + pngs.slice(0, i).reduce((n, p) => n + p.length, 0),
    e + 12,
  );
});
await writeFile(at("favicon.ico"), Buffer.concat([head, ...pngs]));
await writeFile(at("icons/icon-192.png"), await draw(192, 1));
await writeFile(at("icons/icon-512.png"), await draw(512, 1));
// Phones cut these to a shape of their own and need a ground.
await writeFile(
  at("icons/apple-touch-icon.png"),
  await draw(180, 0.8, "#f8f1e3"),
);
await writeFile(
  at("icons/icon-512-maskable.png"),
  await draw(512, 0.66, "#f8f1e3"),
);
// The preview of a shared link is small, so it has only the question, the name and the cube, all of them larger than on the page.
const p = await visit(
  b,
  { viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 },
  (e) => console.log(e),
  { seed: 7 },
);
await p.evaluate(async () => {
  skip(400, () => {});
  await show();
});
await p.addStyleTag({
  content: "body>:not(#c),main *{opacity:0!important}",
});
const cube = (
    await p.screenshot({ clip: { x: 640, y: 130, width: 560, height: 370 } })
  ).toString("base64"),
  font = async (name, weight) =>
    `@font-face{font-family:Blocks;font-weight:${weight};src:url(data:font/woff2;base64,${(
      await readFile(new URL(`../src/data/${name}.woff2`, import.meta.url))
    ).toString("base64")})}`;
await p.close();
const card = await b.newPage({ viewport: { width: 1200, height: 630 } });
await card.setContent(`<style>
${await font("text", "440 750")}${await font("sign", "850")}
body{margin:0;height:630px;position:relative;overflow:hidden;background:#2440e0;font-family:Blocks}
img{position:absolute;right:-70px;top:62px;width:860px;-webkit-mask:linear-gradient(90deg,#0000 2%,#000 17%)}
h1{position:absolute;left:64px;top:150px;margin:0;font:850 88px/1.04 Blocks;color:#fffaf0;text-shadow:4px 5px #14249a}
p{position:absolute;left:64px;top:470px;margin:0;padding:16px 26px;background:#ffc233;color:#14141a;font:700 34px/1.2 Blocks}
</style><img src="data:image/png;base64,${cube}"><h1>So, what’s<br>the actual<br>problem?</h1><p>Jake Castillo, software engineer</p>`);
await card.evaluate(() => document.fonts.ready);
await card.screenshot({ path: at("og.png").pathname });
await b.close();
