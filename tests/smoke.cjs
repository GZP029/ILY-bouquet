const assert = require("node:assert/strict");
const { visit } = require("./browser.cjs");

visit(async (page) => {
  assert.equal((await page.evaluate(() => play(3))).phase, "waiting");
  await page.mouse.click(12, 12);
  assert.equal((await page.evaluate(() => play(7))).phase, "growing");
  assert.equal((await page.evaluate(() => play(8))).phase, "blooming");
  const bloomed = await page.evaluate(() => play(10));
  assert.equal(bloomed.phase, "alive");
  assert.equal(bloomed.open, 1);
  const [x, y] = await page.evaluate(() => [show.view.origin[0], show.view.origin[1] - show.view.scale / 2]);
  await page.mouse.move(x, y);
  assert.ok((await page.evaluate(() => play(0.5))).bend > 0.5);
  await page.mouse.move(8, 8);
  assert.ok((await page.evaluate(() => play(1))).bend < 0.02);
  console.log("Words, growth, bloom, spin and pointer passed.");
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
