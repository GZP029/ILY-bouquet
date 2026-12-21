const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { visit } = require("./browser.cjs");

const pixels = () => {
  const c = document.querySelector("#flower");
  return c.width * c.height;
};

test("a large sharp display stays within the pixel budget", () =>
  visit(
    async (page) => {
      const count = await page.evaluate(pixels);
      assert.ok(count <= 5_000_000 && count > 4_500_000, `${count}`);
    },
    { viewport: { width: 3840, height: 2160 }, scale: 2 },
  ));

const pace = (page, cost, count) =>
  page.evaluate(
    ([cost, count]) => {
      const canvas = document.querySelector("#flower");
      const full = innerWidth * 2;
      const frame = new Function("share", "i", `return ${cost}`);
      let low = 1;
      for (let i = 0; i < count; i++) {
        skip(frame(canvas.width / full, i) / 1000);
        low = Math.min(low, canvas.width / full);
      }
      return { low, end: canvas.width / full };
    },
    [cost, count],
  );

test("a slow graphics chip trades sharpness for speed, down to half at most", () =>
  visit(async (page) => {
    await page.mouse.click(20, 20);
    const some = await pace(page, "45 * share * share", 400);
    assert.ok(some.end < 0.85 && some.end > 0.55, JSON.stringify(some));
    const most = await pace(page, "90 * share * share", 600);
    assert.ok(Math.abs(most.end - 0.5) < 0.01 && most.low > 0.49, JSON.stringify(most));
    await page.setViewportSize({ width: 1000, height: 700 });
    await page.waitForFunction(() => document.querySelector("#flower").width === 2000, null, { polling: 20 });
  }));

for (const [name, cost] of [
  ["a 50 Hz display", "20 + 0.2 * Math.sin(i * 7)"],
  ["a battery saver at 30 fps", "33.3"],
])
  test(`${name} ends up at full sharpness`, () =>
    visit(async (page) => {
      await page.mouse.click(20, 20);
      const { end } = await pace(page, cost, 700);
      assert.equal(end, 1);
    }));

test("smooth frames keep the full resolution", () =>
  visit(async (page) => {
    await page.mouse.click(20, 20);
    const [before, after] = await page.evaluate(() => {
      const canvas = document.querySelector("#flower");
      const before = canvas.width;
      for (let i = 0; i < 200; i++) skip(1 / 60);
      return [before, canvas.width];
    });
    assert.equal(after, before);
  }));

test("the single file works offline from disk", async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "ily-"));
  try {
    const python = process.platform === "win32" ? "python" : "python3";
    execFileSync(python, [path.join(__dirname, "..", "bundle.py")], { cwd: folder });
    const outside = [];
    await visit(
      async (page) => {
        await page.mouse.click(20, 20);
        assert.equal((await page.evaluate(() => play(62))).phase, "alive");
        assert.ok((await page.evaluate(() => lit())).count > 5000);
        assert.deepEqual(outside, []);
      },
      { url: pathToFileURL(path.join(folder, "ILY.html")).href, outside },
    );
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
