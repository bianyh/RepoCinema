const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const engine = process.env.BROWSER || "chromium";
if (!["chromium", "firefox", "webkit"].includes(engine))
  throw Error("Unknown BROWSER");
const driver = require("playwright-core")[engine];
const file = (name, raw) => ({
  name,
  mimeType: "text/plain",
  buffer: Buffer.from(raw),
});
async function check(run) {
  const browser = await driver.launch({
    executablePath:
      process.env.BROWSER_PATH ||
      (engine === "chromium" ? process.env.CHROME : undefined),
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 1360, height: 900 },
      locale: "en-US",
    });
    const errors = [];
    p.setDefaultTimeout(15000);
    p.on("pageerror", (err) => errors.push(String(err)));
    const url =
      process.env.TEST_URL ||
      pathToFileURL(path.resolve(__dirname, "../index.html")).href;
    await p.goto(url);
    await p.evaluate(() => document.fonts.ready);
    const download = async (selector) => {
      const [d] = await Promise.all([
        p.waitForEvent("download"),
        p.click(selector),
      ]);
      return require("node:fs").readFileSync(await d.path());
    };
    await run(p, download);
    for (const width of [1280, 768, 390, 320]) {
      await p.setViewportSize({ width, height: 850 });
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
        "horizontal overflow at " + width,
      );
    }
    assert.deepEqual(errors, []);
    console.log(engine + " browser checks passed");
  } finally {
    await browser.close();
  }
}

check(async (p, download) => {
  const sample = JSON.stringify({
    repository: "paper-plane",
    commits: [
      {
        id: "1",
        date: "2026-02-01",
        author: "Sky",
        message: "first",
        files: ["index.ts"],
      },
      {
        id: "2",
        date: "2026-02-02",
        author: "Jules",
        message: "second",
        files: ["app.ts"],
        tags: ["v1"],
      },
      {
        id: "3",
        date: "2026-02-03",
        author: "Sky",
        message: "third",
        files: ["index.ts"],
      },
    ],
  });
  await p.setInputFiles("#input", file("history.json", sample));
  await p.waitForSelector('#source:has-text("paper-plane")');
  await p.click("[data-scene=files]");
  await p.click("[data-theme=abyss]");
  await p.selectOption("#ratio", "portrait");
  assert.equal(await p.locator("#film").getAttribute("width"), "900");
  const still = await download("#still");
  assert.equal(still.readUInt32BE(20), 1600);
  await p.selectOption("#ratio", "wide");
  await p.selectOption("#duration", "10");
  await p.click("[data-tab=range]");
  await p.selectOption("#author", "Sky");
  await p.click("#filter .cta");
  assert.match(await p.innerText("#totals"), /2 commits/);
  await p.click("#clear");
  await p.click("[data-tab=story]");
  await p.fill("#cards textarea:first-of-type", "A new scene");
  await p.selectOption("#filmLanguage", "zh");
  assert.match((await download("#srt")).toString(), /A new scene/);
  await p.click("[data-tab=shots]");
  await p.click('#timeline [data-index="1"]');
  await p.click("#splitShot");
  assert.equal(await p.locator("[data-shot]").count(), 2);
  assert.equal(await p.isChecked("#custom"), true);
  assert.equal(await p.isDisabled("#splitShot"), true);
  assert.equal(await p.isEnabled("#joinShot"), true);
  await p.selectOption("#shotScene", "city");
  await p.selectOption("#motion", "pull");
  await p.selectOption("#transition", "wipe");
  await p.click('#timeline [data-index="2"]');
  await p.click("#splitShot");
  assert.equal(await p.locator("[data-shot]").count(), 3);
  await p.click("#joinShot");
  assert.equal(await p.locator("[data-shot]").count(), 2);
  await p.locator("#cutTime").evaluate((el) => {
    el.value = 5000;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  assert.match(await p.innerText("#shotLabel"), /4\.90/);
  assert.equal(await p.inputValue("#motion"), "pull");
  await p.click("[data-tab=design]");
  await p.selectOption("#duration", "20");
  await p.selectOption("#duration", "10");
  await p.click("[data-tab=story]");
  assert.match((await download("#srt")).toString(), /00:00:08,050/);
  await p.click("[data-tab=shots]");
  await p.click('#timeline [data-index="2"]');
  const frameBefore = await download("#still");

  p.on("dialog", (d) => d.accept());
  const project = await download("#metadata");
  const saved = JSON.parse(project.toString());
  assert.equal(saved.edit.shots[1].enter, "wipe");
  assert.equal(saved.edit.shots[1].tick, 5000);
  assert.equal(saved.edit.zh, true);
  if (process.env.PROJECT_FILE)
    require("node:fs").writeFileSync(process.env.PROJECT_FILE, project);
  await p.click("#demo");
  await p.setInputFiles("#input", file("project.json", project));
  await p.waitForSelector('#source:has-text("paper-plane")');
  assert.equal(
    await p.inputValue("#cards textarea:first-of-type"),
    "A new scene",
  );
  await p.click("[data-tab=shots]");
  assert.equal(await p.isChecked("#custom"), true);
  assert.equal(await p.inputValue("#filmLanguage"), "zh");
  await p.click('#timeline [data-index="2"]');
  assert.equal(await p.inputValue("#transition"), "wipe");
  const frameAfter = await download("#still");
  assert.ok(
    frameBefore.equals(frameAfter),
    "a restored project must produce the same still",
  );
  await p.click("[data-tab=design]");
  await p.check("#anon");
  assert.doesNotMatch(await p.innerText("#timeline"), /Sky/);
  await p.uncheck("#anon");
  const live = !!process.env.REAL_GITHUB;
  if (!live) {
    await p.route("https://api.github.com/**", (route) =>
      route.fulfill({
        json: route.request().url().includes("/tags")
          ? []
          : [
              {
                sha: "def",
                author: { login: "test" },
                commit: {
                  message: "initial",
                  author: { date: "2026-01-01T00:00:00Z" },
                },
              },
            ],
      }),
    );
  }
  await p.fill("#repo", "bianyh/AgentTown");
  await p.click("#load");
  await p.waitForSelector('#source:has-text("bianyh/AgentTown")', {
    timeout: 35000,
  });
  await p.waitForTimeout(200);
  assert.ok((await p.locator("#timeline button").count()) > 0);
  await p.click("#demo");
  await p.click("[data-tab=shots]");
  await p.click('[data-shot="1"]');
  await p.click("[data-tab=design]");
  await p.selectOption("#duration", "10");
  await p.click("#export");
  if (await p.evaluate(() => FrameExport.available())) {
    await p.waitForFunction(
      () => !$("mp4Note").textContent.includes("Checking"),
    );
    if (await p.isEnabled("#renderMp4")) {
      const position = await p.inputValue("#seek");
      await p.click("#renderMp4");
      await p.waitForSelector("#recording:not([hidden])");
      await p.click("#cancel");
      await p.waitForSelector("#recording[hidden]", { state: "attached" });
      assert.equal(await p.inputValue("#seek"), position);
      if (process.env.MP4_FILE) {
        p.setDefaultTimeout(90000);
        await p.click("#export");
        const film = await download("#renderMp4");
        assert.equal(film.subarray(4, 8).toString(), "ftyp");
        assert.ok(film.includes("avc1"));
        const samples = film.indexOf("stsz");
        assert.ok(samples > 0);
        assert.equal(film.readUInt32BE(samples + 12), 300);
        assert.equal(await p.inputValue("#seek"), position);
        require("node:fs").writeFileSync(process.env.MP4_FILE, film);
        p.setDefaultTimeout(20000);
      }
      await p.click("#export");
    } else if (process.env.MP4_FILE)
      assert.fail("No H.264 encoder for MP4_FILE");
  } else if (process.env.MP4_FILE)
    assert.fail("WebCodecs required for MP4_FILE");
  if (await p.isEnabled("#record")) {
    await p.click("#record");
    await p.waitForSelector("#recording:not([hidden])");
    await p.click("#cancel");
    await p.waitForSelector("#recording[hidden]", { state: "attached" });
    if (process.env.MOVIE_FILE) {
      await p.click("#export");
      p.setDefaultTimeout(35000);
      const video = await download("#record");
      assert.ok(video.length > 10000);
      require("node:fs").writeFileSync(process.env.MOVIE_FILE, video);
    }
  } else {
    assert.ok(await p.isVisible("#gif"));
    await p.keyboard.press("Escape");
  }
  await p.click("#export");
  p.setDefaultTimeout(35000);
  const gif = await download("#gif");
  assert.equal(gif.subarray(0, 6).toString(), "GIF89a");
  assert.equal(gif.readUInt16LE(6), 640);
  assert.equal(gif.readUInt16LE(8), 360);
  assert.ok(gif.length > 2000);
  require("./check-gif.cjs")(gif, { frames: 80, milliseconds: 10000 });
  if (process.env.GIF_FILE)
    require("node:fs").writeFileSync(process.env.GIF_FILE, gif);
  p.setDefaultTimeout(12000);
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
