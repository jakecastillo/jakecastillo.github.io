// Shared by the checks: a browser that uses the real GPU, and the address of the built page.
import { chromium } from "playwright";

export const url = new URL("../dist/index.html", import.meta.url).href;
export const launch = () =>
  chromium.launch({
    args:
      process.platform === "darwin"
        ? ["--use-angle=metal", "--enable-gpu"]
        : ["--enable-gpu"],
  });
// Does everything at once, or a few at a time on a slow or busy computer: PAGES=2 node checks/crew.mjs
export const together = async (jobs) => {
  const left = [...jobs];
  await Promise.all(
    Array.from({ length: +process.env.PAGES || left.length }, async () => {
      while (left.length) await left.shift()();
    }),
  );
};
