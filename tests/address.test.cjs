const test = require("node:test");
const assert = require("node:assert/strict");
const { visit } = require("./browser.cjs");

for (const [address, body] of [
  ["/?flower=tulip", "#f55ea1"],
  ["/?flower=tulip&version=flame", "#f3ae0c"],
  ["/?flower=tulip&version=toString", "#f55ea1"],
  ["/?flower=lily&version=midnight", "#4b1a45"],
  ["/?flower=lily", "#e8609c"],
  ["/?flower=lily&version=flame", "#e8609c"],
  ["/?flower=hydrangea&version=ocean", "#7fb0ee"],
  ["/?flower=hydrangea", "#e02c6c"],
])
  test(`${address} picks the right colors`, () =>
    visit(
      async (page) => assert.equal(await page.evaluate(() => version.body ?? version.edge), body),
      { address },
    ));
