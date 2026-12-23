# Blocks prototype

A working prototype of a new design for the portfolio. It is not part of the site build: nothing here is imported by `app/`, exported to `out/` or deployed.

![Blocks collapsing and rebuilding between sections](preview/clip.webp)

The 64 toolkit items on the site are 64 blocks. They sit in seven interlocking pieces, one per toolkit group, that form a 4×4×4 cube. Each section knocks the current build down and rebuilds the same blocks into something else. Everything stands on a sheet of coloured paper under one lamp, so the only backdrop is the shadow each build casts.

## Run it

```bash
cd prototypes/blocks
npm install
npm start        # builds dist/index.html and opens it
```

The page loads its typeface from Google Fonts, so it needs a connection to look right.

## How it works

| Path                                 | What it does                                                            |
| ------------------------------------ | ----------------------------------------------------------------------- |
| `index.html`                         | The words, the layout and the CSS                                       |
| `src/main.mjs`                       | The scene: blocks, paper, lamp, robots, camera and scrolling            |
| `src/motion.mjs`                     | Where every block is at any moment. Shared by the page and the planners |
| `src/data/`                          | Recorded motion. Generated, so do not edit by hand                      |
| `plan/plan.mjs`                      | Records the collapses with Rapier physics and plans the rebuilds        |
| `plan/direct.mjs`                    | Plans a route from each build to any other, for fast scrolling          |
| `plan/solve.mjs`, `plan/puzzle.json` | Finds how the cube splits into seven pieces that slide apart            |

Physics runs only in `plan/`. The page plays back the recording, so every visitor sees the same collapse and no physics engine is shipped. `npm run plan` regenerates `src/data/` exactly, in a minute or two, and reports any moment where two blocks overlap.

## Check it

```bash
npx playwright install chromium   # once
npm run check
```

- `checks/fast.mjs` scrolls very fast and reports builds that were cut short. It times out if the page never settles.
- `checks/touch.mjs` clicks, hovers, uses the menu, and repeats a jump with reduced motion on.
- `checks/read.mjs` measures the contrast of the page's text against the pixels behind it while blocks fall, fly and rest. It prints `LOW` for anything under WCAG AA, and skips text that is fading or partly off screen.

Findings are printed and do not fail the command; only a crash or a timeout does. The checks are not part of CI.

## Not done yet

- It needs JavaScript and WebGL. The real site must keep working without either.
- Some content from the live site is missing: technical leadership, the working principles, the portrait, the LinkedIn link, and the note that the toolkit spans a career and is not an employer's stack.
- The typeface must be self-hosted.
- It has not been tried on a real phone.
