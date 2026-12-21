const overlay = document.querySelector("#words");
const pen = overlay.getContext("2d");
const { clamp, smooth, mix, random } = math;

const opening = [
  ["en", 0.5, 0.5, 0.5, 0.5, 0.142, 1],
  ["es", 0.245, 0.204, 0.214, 0.192, 0.063, 0.93],
  ["fr", 0.783, 0.284, 0.753, 0.305, 0.064, 0.96],
  ["ja", 0.558, 0.13, 0.658, 0.107, 0.036, 0.74],
  ["it", 0.346, 0.807, 0.307, 0.795, 0.06, 0.91],
  ["ar", 0.854, 0.612, 0.807, 0.652, 0.052, 0.89],
  ["pt", 0.126, 0.548, 0.2, 0.355, 0.05, 0.71],
  ["ko", 0.674, 0.763, 0.712, 0.859, 0.039, 0.79],
];
const type = (px, script = false) =>
  script ? px + "px Love, serif" : "italic " + px + "px Cormorant, Scripts, serif";
const entries = opening.map(([code]) => phrases.find((p) => p[0] === code));
for (let i = 0; i < phrases.length; i++) {
  const entry = phrases[(i * 97) % phrases.length];
  if (!opening.some(([code]) => code === entry[0])) entries.push(entry);
}

const flowers = {
  bouquet: [bouquet, "mixed"],
  tulip: [tulip, "peony"],
  lily: [lily, "stargazer"],
  hydrangea: [hydrangea, "picotee"],
};
const address = new URLSearchParams(location.search);
const pick = (choices, name, fallback) => (Object.hasOwn(choices, name) ? name : fallback);
const [flower, usual] = flowers[pick(flowers, address.get("flower"), "bouquet")];
const versionName = pick(flower.versions, address.get("version"), usual);
const version = flower.versions[versionName];
const night = address.get("scene") === "night";

let w, h, words, brush, show;
let visitors = null;
let heart = null;
let kissedAt = null;
let land = null;
let guests = null;
let startedAt = null;
let elapsed = 0;

function makeWord(start, i) {
  const text = entries[i][2];
  const portrait = h > w * 1.1;
  const size = Math.min(h, w * (portrait ? 1.44 : 0.97));
  const x = w * start[portrait ? 3 : 1];
  const y = h * start[portrait ? 4 : 2];
  pen.font = type(100, i === 0);
  const m = pen.measureText(text);
  const ratio = m.width / 100;
  const offset = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 200;
  const room = Math.min(x, w - x) - 0.055 * Math.min(w, h);
  const font = Math.min(size * start[5] * 0.576, (room * 1.86) / ratio);
  return { i, text, x, y, font, light: start[6], offset, depart: i * 0.06, arrive: 2.4 + i * 0.12 };
}

const landscape = "A meadow with flowers and fireflies at night, by the ocean, under the moon and stars.";

function openNight() {
  const canvas = document.querySelector("#flower");
  brush = gardenBrush.create(canvas);
  if (!brush) return;
  canvas.setAttribute("aria-label", landscape);
  document.querySelector("#begin").remove();
  show = garden.create(brush, { still: calm });
  startedAt = elapsed;
  cleared = true;
}

function prepare() {
  try {
    if (night) openNight();
    else brush = renderer.create(document.querySelector("#flower"), letters.atlas(entries, type, wrap.message));
  } catch (error) {
    console.error(error);
  }
  if (!brush) {
    document.querySelector("#message").hidden = false;
    document.querySelector("#begin").remove();
    return;
  }
  if (night) return;
  const parts = flower.parts(versionName);
  brush.setParts(parts);
  brush.setSwarm(swarm.flights(parts, scene.window, entries.length, 2400));
  show = scene.create(brush, parts, flower, { still: calm });
  if (flower !== bouquet) return;
  visitors = insects.create(parts, { still: calm });
  visitors.draw = insectBrush.create(document.querySelector("#flower"), visitors).draw;
  heart = kiss.create({ still: calm, kissed });
  heart.draw = insectBrush.create(document.querySelector("#flower"), heart).draw;
  const button = document.querySelector("#kiss");
  button.addEventListener("click", heart.press);
  for (const [name, on] of [["pointerenter", true], ["focus", true], ["pointerleave", false], ["blur", false]])
    button.addEventListener(name, () => heart.hover(on));
  prepareChange(parts);
}

let turnInto = null;
function prepareChange(parts) {
  const canvas = document.querySelector("#flower");
  const ground = gardenBrush.create(canvas);
  const flying = changeBrush.create(canvas, brush.atlas);
  land = garden.create(ground, { still: calm, paced: false });
  turnInto = {
    draw: flying.draw,
    resize: ground.resize,
    layout() {
      land.layout(w, h);
      flying.setFlights(change.flights(parts, land.items, entries.length), land.place.unit);
    },
  };
}

function kissed() {
  kissedAt = elapsed;
  const { view } = show;
  const carried = visitors.guests.map((guest) => meadow.carry(guest, view, visitors.cell(guest, view.scale)));
  guests = meadow.create([...carried, ...heart.guests], { still: calm });
  heart.guests.length = 0;
  guests.draw = insectBrush.create(document.querySelector("#flower"), guests).draw;
  document.querySelector("#flower").setAttribute("aria-label", landscape);
}

function drawChange(dt, page) {
  const since = calm ? change.done + 1 : elapsed - kissedAt;
  for (const group of garden.groups) land.reveal[group] = change.reveal(group, since);
  land.update(since, dt);
  land.draw();
  show.view.undone = since;
  if (since < change.bare) show.draw(true);
  turnInto.draw(since, show.view, page);
  guests.update(since, dt, land.place, page);
  guests.draw(flat, page);
}

const budget = 5e6;
const sharpness = () => Math.min(2, Math.sqrt(budget / (w * h)) * 0.999);
let quality, recent, slow, limited;
function resetPace() {
  quality = 1;
  recent = [];
  slow = null;
  limited = false;
}
resetPace();

function keepPace(ms) {
  recent.push(ms);
  if (recent.length < 60) return;
  const median = recent.sort((a, b) => a - b)[30];
  recent = [];
  if (limited || median <= 22) return;
  if (quality === 0.5) {
    if (median < slow * 0.9) return;
    quality = 1;
    limited = true;
  } else {
    slow ??= median;
    quality = Math.max(0.5, quality * 0.8);
  }
  resize(sharpness() * quality);
}

function resize(ratio) {
  brush.resize(w, h, ratio);
  if (turnInto) turnInto.resize(w, h, ratio);
}

function layout() {
  w = overlay.clientWidth;
  h = overlay.clientHeight;
  const ratio = sharpness();
  overlay.width = Math.round(w * ratio);
  overlay.height = Math.round(h * ratio);
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  words = opening.map(makeWord);
  if (!show) return;
  resize(ratio * quality);
  show.layout(w, h);
  if (turnInto) turnInto.layout();
}

function drift(i, time) {
  const phase = time * (0.56 + 0.22 * random(i + 34));
  const range = Math.min(w, h) * (i === 0 ? 0.019 : 0.046);
  return {
    x: range * Math.sin(phase) * (i % 2 ? 1 : -1),
    y: range * Math.sin(phase * 1.38) * (i % 3 ? -1 : 1),
    tilt: 0.035 * Math.sin(phase * 0.91),
  };
}

const green = [112, 232, 114];

function drawWord(word, time) {
  const { i, x, y, font, light, text, depart, arrive } = word;
  const u = clamp((time - depart) / (arrive - depart));
  if (u === 1) return;
  const progress = smooth(u);
  const from = drift(i, elapsed);
  const end = u ? show.foot() : [0, 0];
  const wave = Math.sin(progress * Math.PI);
  const size = mix(font, show ? show.view.scale * 0.03 : font, progress);
  pen.save();
  pen.globalAlpha = 1 - smooth((u - 0.8) / 0.2);
  pen.translate(
    mix(x + from.x, end[0], progress) + (i % 2 ? 1 : -1) * wave * w * 0.12,
    mix(y + from.y, end[1], progress),
  );
  pen.rotate(from.tilt + (i % 2 ? 1 : -1) * wave * 0.3);
  pen.font = type(size, i === 0);
  pen.textAlign = "center";
  pen.fillStyle = "rgb(" + green.map((c) => Math.round(mix(255 * light, c, smooth(u / 0.6)))).join(",") + ")";
  pen.fillText(text, 0, size * word.offset);
  pen.restore();
}

const flat = { origin: [0, 0], scale: 1, lean: 0, flat: true };

function placeButton() {
  const button = document.querySelector("#kiss");
  if (button.hidden === heart.ready) button.hidden = !heart.ready;
  if (!heart.ready) return;
  const { x, y, w, h } = heart.box;
  button.style.width = `${Math.round(w)}px`;
  button.style.height = `${Math.round(h)}px`;
  button.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

let cleared = false;
function render(dt = 0) {
  const time = startedAt === null ? null : elapsed - startedAt;
  if (!cleared) {
    pen.clearRect(0, 0, w, h);
    for (const word of words) drawWord(word, time ?? 0);
    cleared = time !== null && words.every((word) => word.arrive < time);
  }
  if (!show) return;
  show.update(time, dt);
  const page = { w, h };
  if (kissedAt !== null) drawChange(dt, page);
  else show.draw();
  if (!visitors) return;
  if (kissedAt === null) {
    visitors.update(time === null ? null : time - show.settled, dt, show.view, page);
    visitors.draw(show.view, page);
  }
  heart.update(time === null ? null : time - show.settled, dt, page);
  heart.draw(flat, page);
  placeButton();
}

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

let wanted = false;
function begin() {
  wanted = true;
  if (startedAt !== null || !show) return;
  startedAt = elapsed - (calm ? show.settled : 0);
  document.querySelector("#begin").remove();
}

function followPointer() {
  if (!show) return;
  let lastX = null;
  const move = (event) => {
    show.pointer(event.clientX, event.clientY);
    if (kissedAt !== null) land.pointer(event.clientX, event.clientY);
    if (lastX === null) return;
    show.drag(event.clientX - lastX);
    lastX = event.clientX;
  };
  addEventListener("pointermove", move);
  addEventListener("pointerdown", (event) => {
    lastX = event.clientX;
    show.grab();
    move(event);
  });
  const up = () => {
    lastX = null;
    show.letGo();
  };
  addEventListener("pointerup", (event) => {
    up();
    if (event.pointerType !== "mouse") release();
  });
  const release = () => (show.release(), land?.release());
  addEventListener("pointercancel", () => (up(), release()));
  addEventListener("blur", () => (up(), release()));
  document.documentElement.addEventListener("pointerleave", release);
}

async function start() {
  document.querySelector("#begin").addEventListener("click", begin);
  addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") begin();
  });
  await Promise.allSettled([...document.fonts].map((f) => f.load()));
  prepare();
  followPointer();
  layout();
  if (wanted) begin();
  render();
  addEventListener("resize", () => {
    resetPace();
    layout();
    render();
  });
  let previous;
  document.addEventListener("visibilitychange", () => {
    previous = undefined;
  });
  function frame(now) {
    const dt = previous === undefined || document.hidden ? 0 : Math.min(0.1, (now - previous) / 1000);
    elapsed += dt;
    if (dt && startedAt !== null) keepPace(now - previous);
    previous = now;
    render(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
start();
