const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load.cjs");
const { visit } = require("./browser.cjs");
const run = load("math.js", "ascii.js", "creatures.js", "insects.js", "kiss.js");
const page = { w: 1280, h: 800 };
const make = (options) => run("kiss").create({ random: () => 0.4, ...options });
const play = (button, from, to, see = () => {}, size = page) => {
  for (let t = from; t <= to + 1e-9; t += 0.05) (button.update(t, 0.05, size), see(t));
};

test("the button waits until the butterflies and the bee have had time to land", () => {
  const button = make();
  play(button, 0, 14, (t) => assert.ok(!button.ready && button.letters.every((l) => l.strength === 0), `${t}`));
  play(button, 14, 20);
  assert.ok(button.ready);
  assert.ok(button.letters.filter((l) => l.part === "words").every((l) => l.strength > 0.9));
});

test("it keeps floating, and stays for as long as nobody presses it", () => {
  const button = make();
  play(button, 0, 25);
  const heights = [];
  play(button, 600, 610, () => heights.push(button.box.y));
  assert.ok(button.ready);
  assert.ok(Math.max(...heights) - Math.min(...heights) > 5);
});

test("a red butterfly flies in without jumps, leaves a trail, and lands on the button", () => {
  const button = make();
  const [guest] = button.guests;
  let last = null;
  let trail = 0;
  play(button, 0, 30, () => {
    if (guest.mode === "away") return;
    if (last) assert.ok(Math.hypot(guest.at[0] - last[0], guest.at[1] - last[1]) < 45, "jump");
    last = [...guest.at];
    trail = Math.max(trail, guest.marks.filter((m) => m.age < guest.trail.life).length);
  });
  assert.equal(guest.mode, "resting");
  const { x, y, w, h } = button.box;
  assert.ok(guest.at[0] > x && guest.at[0] < x + w && -guest.at[1] > y - 20 && -guest.at[1] < y + h);
  assert.ok(trail > 8, `${trail}`);
  const { dots, count } = guest.model;
  let reds = 0;
  for (let i = 0; i < count; i++) reds += dots[i * 11 + 7] > 0.45 && dots[i * 11 + 8] < 0.35 && dots[i * 11 + 9] < 0.4;
  assert.ok(reds > count * 0.4, `${reds} of ${count}`);
});

test("the resting butterfly leaves the words free to read", () => {
  for (const size of [page, { w: 390, h: 844 }]) {
    const button = make();
    const [guest] = button.guests;
    let looked = 0;
    play(button, 0, 34, () => {
      if (guest.mode !== "resting" || guest.rested < 1) return;
      looked++;
      const cell = button.cell();
      const cells = [];
      run("creatures").draw(guest.model, guest.pose, guest.flap, cell, (dx, dy) => cells.push([guest.at[0] + dx, guest.at[1] + dy]));
      const words = button.letters.filter((l) => l.part === "words");
      const hidden = words.filter((l) => cells.some(([x, y]) => Math.abs(x - l.at[0]) < cell && Math.abs(y - l.at[1]) < 1.7 * cell));
      assert.ok(hidden.length <= 2, `${hidden.length} at ${size.w}`);
    }, size);
    assert.ok(looked > 50);
  }
});

test("it fits any screen", () => {
  for (const size of [page, { w: 1920, h: 1080 }, { w: 390, h: 844 }, { w: 800, h: 600 }]) {
    const button = make();
    play(button, 0, 24, () => {}, size);
    const { x, y, w, h } = button.box;
    assert.ok(x > 0 && y > 0 && x + w < size.w && y + h < size.h, JSON.stringify([size, button.box]));
    assert.ok(w > 120, `${w}`);
  }
});

test("pressing it once scatters it, lets go of the butterfly, and tells the show", () => {
  let told = 0;
  const button = make({ kissed: () => told++ });
  button.press();
  assert.equal(told, 0, "not before it is there");
  play(button, 0, 25);
  button.press();
  button.press();
  assert.equal(told, 1);
  const [guest] = button.guests;
  const spot = [...guest.at];
  play(button, 25, 32);
  assert.ok(!button.ready && button.letters.every((l) => l.strength === 0));
  assert.deepEqual([...guest.at], spot);
});

test("with reduced motion the button is there at once and holds still", () => {
  const button = make({ still: true });
  button.update(0, 0.1, page);
  const look = () => JSON.stringify([button.letters, button.guests[0].at, button.box]);
  const first = look();
  button.update(3, 0.1, page);
  assert.ok(button.ready);
  assert.equal(look(), first);
  assert.equal(button.guests[0].mode, "resting");
});

test("on the page it is a real button beside the bouquet, for the mouse and the keyboard", () =>
  visit(
    async (view) => {
      await view.mouse.click(20, 20);
      const before = await view.evaluate(() => (play(64), document.querySelector("#kiss").hidden));
      assert.equal(before, true);
      const spot = await view.evaluate(() => {
        play(26);
        const { x, y, width, height } = document.querySelector("#kiss").getBoundingClientRect();
        const wide = bouquet.parts("mixed").filter((p) => p.kind === "petal");
        const edge = Math.max(...wide.map((p) => brush.project(p.position(0, 0.6, 1), show.view)[0]));
        return { x, y, width, height, edge, told: kissedAt };
      });
      assert.equal(spot.told, null);
      assert.ok(spot.x > spot.edge, JSON.stringify(spot));
      await view.getByRole("button", { name: "Kiss me" }).focus();
      await view.keyboard.press("Enter");
      const after = await view.evaluate(() => (play(8), [kissedAt !== null, document.querySelector("#kiss").hidden]));
      assert.deepEqual(after, [true, true]);
    },
    { address: "/" },
  ));

test("a flower shown alone has no button", () =>
  visit(async (view) => {
    await view.mouse.click(20, 20);
    assert.equal(await view.evaluate(() => (play(60), document.querySelector("#kiss").hidden)), true);
  }));
