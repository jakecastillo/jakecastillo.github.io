// Clicks, hovers and drags through the page the way a visitor would, then repeats a jump with reduced motion on.
import { launch, url } from "./page.mjs";
const b = await launch(),
  size = { viewport: { width: 1440, height: 900 } };
const main = async () => {
  const p = await b.newPage(size);
  p.on("pageerror", (e) => console.log("pageerror", e.message));
  await p.goto(url);
  await p.waitForFunction(() => window.ready);
  await p.waitForTimeout(2500);
  const tag = () =>
    p.evaluate(() => [
      getComputedStyle(document.getElementById("tag")).opacity,
      document.getElementById("tag").innerText.replace("\n", " / "),
      document.querySelector("#tools li.on")?.innerText,
    ]);
  const [x, y] = await p.evaluate(() => test.loose());
  await p.mouse.move(x, y);
  await p.waitForTimeout(200);
  console.log("hero hover label shown?", (await tag())[0]);
  await p.mouse.click(x, y);
  await p.waitForTimeout(900);
  console.log("loose piece slid by", await p.evaluate(() => test.pop.v));
  await p.mouse.move(700, 480);
  await p.mouse.down();
  await p.mouse.move(960, 520, { steps: 10 });
  await p.mouse.up();
  await p.evaluate(() => test.go(1, 0.36));
  await p.waitForFunction(
    () => test.goal.sc === 1 && test.S.T === test.goal.T && !test.busy(),
  );
  await p.waitForTimeout(2200);
  await p.mouse.move(...(await p.evaluate(() => test.spot(true))));
  await p.waitForTimeout(300);
  console.log("toolkit hover:", await tag());
  const li = p.locator("#tools li").nth(1);
  await li.hover();
  await p.waitForTimeout(300);
  await p.click("nav a:nth-child(4)");
  await p.waitForTimeout(8500);
  console.log("contact from nav, build step", await p.evaluate(() => test.S.T));
  await p.click("header a");
  await p.waitForTimeout(8500);
  console.log("back to top, build step", await p.evaluate(() => test.S.T));
  await p.click("h1", { trial: true, timeout: 500 }).catch(() => {});
  await p.evaluate(() => document.getElementById("snd").click());
  await p.evaluate(() => test.go(2, 0.3));
  await p.waitForFunction(
    () => test.goal.sc === 2 && test.S.T === test.goal.T && !test.busy(),
  );
  await p.waitForTimeout(900);
  await p.click("#work summary");
  await p.waitForTimeout(300);
  console.log(
    "work details open:",
    await p.evaluate(() => document.querySelector("#work details").open),
  );
  {
    const s = (await p.evaluate(() => test.crewSpots()))[1];
    await p.mouse.click(...s);
    await p.waitForTimeout(260);
    console.log(
      "robot hop: height",
      (
        await p.evaluate(() =>
          Math.max(...test.crew.map((c) => c.g.position.y)),
        )
      ).toFixed(2),
      "build still standing:",
      await p.evaluate(() => !test.S.leg),
    );
    await p.waitForTimeout(700);
  }
  console.log(
    "sound button:",
    await p.evaluate(() => document.getElementById("snd").textContent),
  );
};
const calm = async () => {
  const r = await b.newPage({ ...size, reducedMotion: "reduce" });
  await r.goto(url);
  await r.waitForFunction(() => window.ready);
  await r.waitForTimeout(400);
  const a = await r.screenshot();
  await r.waitForTimeout(600);
  const same = !Buffer.compare(a, await r.screenshot());
  await r.evaluate(() => test.go(3, 0.5));
  await r.waitForTimeout(300);
  console.log(
    "reduced motion: still?",
    same,
    "jumps straight to build",
    await r.evaluate(() => test.S.T),
  );
  const landed = await r.screenshot();
  await r.waitForTimeout(400);
  await r.mouse.click(...(await r.evaluate(() => test.crewSpots()))[1]);
  await r.waitForTimeout(250);
  console.log(
    "reduced motion after a jump and a click on a robot: still?",
    !Buffer.compare(landed, await r.screenshot()),
  );
  await r.evaluate(() => test.go(1, 0.4));
  await r.waitForTimeout(300);
  console.log(
    "reduced motion: robots left standing in the toolkit",
    await r.evaluate(() => test.crewSpots().length),
  );
};
await Promise.all([main(), calm()]);
await b.close();
