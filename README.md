# Jake Castillo

The source of [jakecastillo.github.io](https://jakecastillo.github.io): a page where the tools I work with are blocks, and four robots build with them what I talk about.

![So, what’s the actual problem? A cube of blocks with the logos of tools, and robots beside it](public/og.png)

The 64 toolkit items on the site are 64 blocks. They sit in seven interlocking pieces, one per toolkit group, that form a 4×4×4 cube. Each topic knocks the current build down and rebuilds the same blocks into something else. Four robots do the work: they get out of the way of the rubble, carry blocks, look after the finished build in pairs, and climb the headings.

The words are part of the scene. Every heading is solid lettering standing on a board, and the board carries the real HTML text, so it can still be selected, searched, zoomed and read aloud.

## Run it

Node.js 22 and npm.

```bash
npm ci
npm start        # builds the site into out/ and opens it
```

`out/index.html` holds all the words, fonts and pictures, and `out/scene.<hash>.js` the scene. Nothing is loaded from other sites, and nothing is stored about visitors.

## Release

A push to `master` checks the site, builds it and puts it on GitHub Pages (`.github/workflows/deploy.yml`). Other branches are only checked. To go back, put the older files on `master` again.

The title and the description are in the head of `index.html`. `build.mjs` copies them into the link preview and the facts for search engines, and writes the site map. `npm run brand` draws the icons and the share picture again after a change to `public/icon.svg` or to the opening.

Everything in this repository is public, and so is its history. `npm run check:privacy` looks for private documents and secrets, but it cannot judge what a text gives away.

## How it works

| Path                                 | What it does                                                                                                                          |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `index.html`                         | All the words, in order, as a plain page                                                                                              |
| `page.css`                           | What both views share, and the layout of the scene (`.live`)                                                                          |
| `text.css`                           | The text page: a poster in the colours of the scene                                                                                   |
| `draw.mjs`                           | Draws the builds as flat pictures for the text page, from the same data                                                               |
| `src/main.mjs`                       | Layout, camera, scrolling, looks, and the movement from build to build                                                                |
| `src/page.mjs`                       | The parts that work without the scene: menu, copying the address, dates                                                               |
| `src/words.mjs`                      | The boards and the solid letters, and how headings break to fit                                                                       |
| `src/crew.mjs`                       | The robots: finding their way, and their jobs                                                                                         |
| `src/cats.mjs`                       | What the four robots look like: four cats                                                                                             |
| `src/car.mjs`, `src/gr86.mjs`        | The car: how it snaps together, drives and smokes; its model, brick by brick                                                          |
| `src/drift.mjs`                      | The drift, worked out from the forces on the car before it starts                                                                     |
| `src/flank.mjs`                      | The names beside the open stack of the toolkit, and the room for them                                                                 |
| `src/looks.mjs`                      | The colours, light and camera of every topic. The text page gets its grounds from here, too                                           |
| `src/builds.mjs`                     | What the builds are made of and what their parts are called; no graphics                                                              |
| `src/stage.mjs`, `src/blocks.mjs`    | Renderer, light, floor; the block models                                                                                              |
| `src/motion.mjs`                     | Where every block is at any moment. Shared by the page and the planners                                                               |
| `src/falls.mjs`                      | Packs the recorded collapses for the download, and unpacks them in the page                                                           |
| `src/404.html`                       | The page for addresses that do not exist                                                                                              |
| `src/light.mjs`, `plan/light.mjs`    | The light of the room, made once by the planner and unpacked in the page. Run `node plan/light.mjs` again after an update of Three.js |
| `src/pause.mjs`                      | Lets the page breathe between two steps of the start                                                                                  |
| `plan/brand.mjs`                     | Draws the icons and the share picture                                                                                                 |
| `src/data/`                          | Recorded motion, fonts and letter outlines. Generated: do not edit by hand                                                            |
| `plan/plan.mjs`                      | Records the collapses with Rapier physics and plans the rebuilds                                                                      |
| `plan/direct.mjs`                    | Plans a route from each build to any other, for fast scrolling                                                                        |
| `plan/solid.mjs`                     | Whether blocks touch, and which block goes where. Both planners use it                                                                |
| `plan/figures.json`                  | Builds that were drawn block by block: the laptop, the padlocks, the gate, the lighthouse, the car and the table                      |
| `plan/solve.mjs`, `plan/puzzle.json` | Finds how the cube splits into seven pieces that slide apart in the order of the jobs                                                 |
| `plan/face.py`                       | Cuts the fonts and letter outlines from Mona Sans (SIL Open Font License)                                                             |

**Physics** runs only in `plan/`. The page plays back the recording, so every visitor sees the same collapse and no physics engine is shipped. `npm run plan` regenerates the motion exactly, in a minute or two, and reports any moment where two blocks overlap.

**The start** never leaves the visitor in front of a page that stands still. `out/index.html` shows a flat picture of the opening at once and only then fetches the scene. The scene measures its layout in steps, has the graphics driver build the shaders beside the page, and draws one thing of each kind on a point nobody sees. Then the picture slides into the scene. If the scene fails or takes too long, the plain page is there.

**One place for each fact.** The colours of a topic, the order of the stacks, the colours of the robots and the rule for dark or light words are each written once. `build.mjs` takes them from there for the text page. Checks open their pages and report through `checks/page.mjs`, which also hears what a robot says on the console when its work fails.

**Stories** are what a finished build does while the visitor scrolls through its entries. The whole way through one is a single line, so it can stop, turn round and run back anywhere, and nothing jumps at the border of two entries. `story()` in `src/motion.mjs` says where each block is at any point of it, and the planner checks all of it before it plans anything else. When the topic changes, the story runs back the same way before the build falls.

**Sections** each own one screen of scrolling, but are three screens tall and overlap, so the active one always stands still. The words change half-way between two sections. Words that are not on screen wait at the place where their section begins, so the browser's own search lands on the right one.

**Your place** is kept in the history entry, not left to the browser: the scene and the plain page have different lengths, and reloading, going back, rotating, printing and "Text only" should all keep you where you were.

**The plain page** is what you get without JavaScript or WebGL, on screens where the words would not fit, in forced-colours mode, on paper, on computers that draw without a graphics chip, after an error, and when "Text only" is pressed. The scene is added on top of it, never instead of it.

## Check it

```bash
npx playwright install chromium   # once
npm run check                     # every check, in about a quarter of an hour
node checks/all.mjs load story    # only these
```

| Check              | What must hold                                                                                                                                                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `checks/site.mjs`  | The built site as visitors, search engines and link previews get it. The only one that CI runs                                                                                                                                                                                  |
| `checks/load.mjs`  | The first moments: a picture of the scene at once, never the unfinished page, and a smooth way into the scene                                                                                                                                                                   |
| `checks/story.mjs` | What the scenes say: a failed change does not ship, no block jumps between two entries, and the letter reaches the seat of the visitor                                                                                                                                          |
| `checks/fast.mjs`  | However fast you scroll, no build is cut short or skipped, the words are up at once, and the page settles when the scrolling stops                                                                                                                                              |
| `checks/touch.mjs` | Mouse, touch, keyboard, deep links, "Text only", reduced motion, no JavaScript, no WebGL                                                                                                                                                                                        |
| `checks/life.mjs`  | Starting in any section, links to phrases and old sections, reloading, rotating, printing, settings, lost graphics                                                                                                                                                              |
| `checks/names.mjs` | Every name on a build points at a part that can be seen, and covers neither words nor another name                                                                                                                                                                              |
| `checks/clip.mjs`  | No block stands inside another one, in every build and through the movements that follow the scroll                                                                                                                                                                             |
| `checks/crew.mjs`  | Robots stay in view, off the words and out of the blocks, start work soon, finish what they start, never get stuck, and one of them shows what the open entry is about. A fault counts when it happens again with other luck. On a clock of its own, so a busy computer is fine |
| `checks/frame.mjs` | Every build fits its part of seven different screens                                                                                                                                                                                                                            |
| `checks/read.mjs`  | Every piece of text has a contrast of at least 4.5:1 with the pixels behind it, also while blocks fly                                                                                                                                                                           |
| `checks/speed.mjs` | Frame times on a computer, and on a phone slowed down four times. Run it on its own                                                                                                                                                                                             |
| `checks/other.mjs` | The page in Firefox and in WebKit, the engine of Safari: starts, shows words and builds, opens the menu, no errors                                                                                                                                                              |
| `checks/look.mjs`  | Takes pictures: `node checks/look.mjs <folder> <desktop, phone, small or WxH> [sections] [wait in ms]`                                                                                                                                                                          |

`npm run format` lays out code, styles, text and data the same way everywhere, and `npm run lint` finds names that do not exist or are not used. The files in `src/data` are generated: the scripts in `plan/` write them so that they can be read, and GitHub folds them in reviews.

A failed check prints what it saw and exits with an error. They need a quiet computer: with a lot going on, or with the display asleep, the ones that wait a fixed time can fail. `PAGES=2` makes `crew`, `load` and `read` open fewer pages at once, and `life` and `touch` take the names of the jobs to run. CI has no graphics chip, so it runs only `checks/site.mjs`: files, metadata, the 404 page, and the words without the scene.

The scene was tried on an iPhone by hand. The checks look at Safari only briefly: the WebKit build that Playwright uses loses its graphics after a while.
