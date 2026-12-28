// Writes data so that people can read it, and so that a change shows up as a few lines: the same layout as `npm run format`.
import { writeFileSync } from "node:fs";
import { format } from "prettier";
export const save = async (path, data) =>
  writeFileSync(path, await format(JSON.stringify(data), { parser: "json" }));
