const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { visit } = require("./browser.cjs");
const address = "/?scene=night";

const look = (page) =>
  page.evaluate(() => {
    skip(0);
    const canvas = document.querySelector("#flower");
    const gl = canvas.getContext("webgl2");
    const { width, height } = canvas;
    const data = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
    const bands = Array(10).fill(0);
    let sum = 0;
    for (let p = 0; p < width * height; p++) {
      const top = Math.max(data[4 * p], data[4 * p + 1], data[4 * p + 2]);
      sum = (sum * 31 + top) % 1000000007;
      if (top > 90) bands[9 - Math.floor((Math.floor(p / width) / height) * 10)]++;
    }
    return { bands, sum, width, height, error: gl.getError() };
  });

test("the landscape grows from the bottom up, without a tap", () =>
  visit(
    async (page) => {
      assert.equal(await page.locator("#begin").count(), 0);
      const empty = await look(page);
      assert.ok(empty.bands.every((n) => n === 0), `${empty.bands}`);
      await page.evaluate(() => play(4));
      const early = await look(page);
      assert.ok(early.bands[8] > 500 && early.bands[1] === 0, `${early.bands}`);
      await page.evaluate(() => play(14));
      const { bands, error } = await look(page);
      assert.equal(error, 0);
      assert.ok(bands[1] > 300 && bands[6] > 100 && bands[8] > 2000, `${bands}`);
      assert.equal(await page.evaluate(() => show.state().phase), "alive");
    },
    { address },
  ));

test("the scene fits the window again after a resize", () =>
  visit(
    async (page) => {
      await page.evaluate(() => play(18));
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForFunction(() => document.querySelector("#flower").width === 780, null, { polling: 20 });
      const { bands } = await look(page);
      assert.ok(bands[8] > 1000 && bands[1] > 50, `${bands}`);
      assert.ok(await page.evaluate(() => show.items.every((i) => i.x > -60 && i.x < 450)));
    },
    { address },
  ));

test("a lost graphics context comes back with the same picture", () =>
  visit(
    async (page) => {
      const before = await look(page);
      await page.evaluate(async () => {
        const canvas = document.querySelector("#flower");
        const lose = canvas.getContext("webgl2").getExtension("WEBGL_lose_context");
        const heard = (name) => new Promise((resolve) => canvas.addEventListener(name, resolve, { once: true }));
        const lost = heard("webglcontextlost");
        lose.loseContext();
        await lost;
        skip(0);
        const back = heard("webglcontextrestored");
        setTimeout(() => lose.restoreContext(), 50);
        await back;
      });
      const after = await look(page);
      assert.ok(before.bands[8] > 1000);
      assert.deepEqual(after.bands, before.bands);
    },
    { address, calm: true },
  ));

test("under reduced motion it is finished at once and holds still", () =>
  visit(
    async (page) => {
      const before = await look(page);
      assert.ok(before.bands[1] > 300);
      await page.mouse.move(600, 700);
      await page.evaluate(() => play(30));
      assert.equal((await look(page)).sum, before.sum);
    },
    { address, calm: true },
  ));

test("grass near the cursor parts", () =>
  visit(
    async (page) => {
      await page.evaluate(() => play(18));
      await page.mouse.move(600, 720);
      await page.evaluate(() => play(1));
      assert.ok(await page.evaluate(() => show.touch.strength > 0.9));
      await page.evaluate(() => (dispatchEvent(new Event("blur")), play(2)));
      assert.ok(await page.evaluate(() => show.touch.strength < 0.1));
    },
    { address },
  ));

test("the usual page and unknown scenes still open with the words", async () => {
  for (const other of ["/", "/?scene=day"])
    await visit(
      async (page) => {
        assert.equal(await page.locator("#begin").count(), 1);
        assert.equal((await page.evaluate(() => play(1))).phase, "waiting");
        assert.equal(await page.evaluate(() => show.items), undefined);
      },
      { address: other },
    );
});

test("the single file shows it too, offline", async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "ily-"));
  try {
    const python = process.platform === "win32" ? "python" : "python3";
    execFileSync(python, [path.join(__dirname, "..", "bundle.py")], { cwd: folder });
    const outside = [];
    await visit(
      async (page) => {
        await page.evaluate(() => play(18));
        assert.ok((await look(page)).bands[8] > 1000);
        assert.deepEqual(outside, []);
      },
      { url: pathToFileURL(path.join(folder, "ILY.html")).href + "?scene=night", outside },
    );
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
