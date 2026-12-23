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
