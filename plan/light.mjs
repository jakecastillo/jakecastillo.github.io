// Makes src/data/light.bin, the light of the room around the scene. Run it again after an update of Three.js.
//   node plan/light.mjs
import { writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { launch } from "../checks/page.mjs";
import { HIGH, WIDE, pack, unpack } from "../src/light.mjs";
const { outputFiles } = await build({
  stdin: {
    contents: `import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
window.light = (w, h) => {
  const r = new T.WebGLRenderer(),
    t = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04),
    out = new Uint16Array(w * h * 4);
  r.readRenderTargetPixels(t, 0, t.height - h, w, h, out);
  return [...out];
};`,
    resolveDir: import.meta.dirname,
  },
  bundle: true,
  write: false,
});
const b = await launch(),
  p = await b.newPage();
await p.addScriptTag({ content: outputFiles[0].text });
const all = Uint16Array.from(
  await p.evaluate(([w, h]) => window.light(w, h), [WIDE, HIGH]),
);
await b.close();
const packed = pack(all),
  back = unpack(packed);
if (!all.some((v) => v) || all.some((v, i) => i % 4 < 3 && v !== back[i]))
  throw new Error("the light does not survive packing");
await writeFile(new URL("../src/data/light.bin", import.meta.url), packed);
