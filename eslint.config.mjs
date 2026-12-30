// The rules that have caught real mistakes here: names that do not exist, code that is never reached, and names used before they are set.
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
export default defineConfig([
  globalIgnores(["out/**"]),
  js.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      "no-use-before-define": ["error", { functions: false, variables: false }],
      "no-unused-vars": ["error", { args: "after-used", caughtErrors: "none" }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    // These run inside the page as well, where the build puts its test hooks.
    files: ["checks/**", "plan/first.mjs", "plan/brand.mjs"],
    languageOptions: {
      globals: Object.fromEntries(
        [
          "test",
          "skip",
          "show",
          "ready",
          "looks",
          "held",
          "log",
          "keep",
          "lose",
          "long",
          "ts",
          "each",
          "seen",
          "box",
          "blockBox",
          "depth",
          "leave",
          "over",
        ].map((n) => [n, "readonly"]),
      ),
    },
  },
]);
