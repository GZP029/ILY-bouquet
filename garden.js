const garden = (() => {
  const { tau, clamp, smooth, mix, hex } = math;
  const { sin, cos, abs, min, max, round, floor, ceil, sqrt, hypot, PI } = Math;
  const { glyphs, number, shade, tall } = ascii;

  const groups = ["grass", "flowers", "fireflies", "ocean", "moon", "sky"];
  const [GRASS, FLOWERS, FIREFLIES, OCEAN, MOON, SKY] = groups.map((_, i) => i);
  const times = { grass: [0.2, 5], flowers: [1.8, 7], fireflies: [5, 9], ocean: [4, 8.5], moon: [7.5, 10.5], sky: [8, 13.5] };
  const settled = 14;
  const flyLimit = 24;

  const blend = (a, b, t) => a.map((c, i) => mix(c, b[i], clamp(t)));
  const lit = (color, light) => color.map((c) => clamp(c * light));
  const shuffled = (list, random) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  function sequence(seed) {
    let a = floor(seed * 4294967296) >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const chance = (c, r) => {
    let n = Math.imul(c + 311, 374761393) ^ Math.imul(r + 173, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };

  function wind(x, time, unit) {
    x /= unit;
    const gust = 0.55 + 0.45 * sin(time * 0.31 - x * 0.0031);
    return gust * (0.62 * sin(time * 0.95 - x * 0.0085) + 0.25 * sin(time * 1.9 - x * 0.021 + 1.3)) + 0.12 * gust;
  }

  const kinds = { tulip, lily, hydrangea };
  const wides = { tulip: 0.9, lily: 1.36, hydrangea: 0.86 };
  const nods = { tulip: 0.22, lily: 0.85, hydrangea: 0.3 };
  const sheet = ascii.raster(150, 130);
  const lamp = [0.35, 0.62, 0.7];

  function plantFlower({ kind, version, size, stem, lean, turn, light, any }) {
    const [footX, footY] = [75, 118];
    const topX = footX + lean * stem * tall;
    const topY = footY - stem;
    const nod = nods[kind];
    const parts = kinds[kind].parts(version).filter((p) => p.kind === "petal" || p.kind === "center");
    parts.forEach((part, n) => {
      const small = kind === "hydrangea" && part.kind === "petal";
      const steps = small ? 5 : part.kind === "center" ? 8 : ceil(size * 1.05) + 3;
      const over = small ? 5 : part.kind === "center" ? 5 : ceil(size * 0.72) + 3;
      const own = kind === "hydrangea" ? 0 : n;
      const grid = [];
      for (let j = 0; j <= steps; j++) for (let i = 0; i <= over; i++) grid.push(part.position((2 * i) / over - 1, j / steps, 1));
      const at = (a, b) => grid[max(0, min(steps, b)) * (over + 1) + max(0, min(over, a))];
      for (let j = 0; j <= steps; j++)
        for (let i = 0; i <= over; i++) {
          const [p, e, w, u, d] = [at(i, j), at(i + 1, j), at(i - 1, j), at(i, j + 1), at(i, j - 1)];
          const [ax, ay, az] = [e[0] - w[0], e[1] - w[1], e[2] - w[2]];
          const [bx, by, bz] = [u[0] - d[0], u[1] - d[1], u[2] - d[2]];
          const [nx, ny, nz] = pose(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
          const long = (hypot(nx, ny, nz) || 1) * (nz < 0 ? -1 : 1);
          const facing = max(0, (nx * lamp[0] + ny * lamp[1] + nz * lamp[2]) / long);
          const [x, y, z] = pose(...p);
          const v = j / steps;
          const bright = (0.3 + 0.64 * facing) * (small ? 0.8 + 0.25 * v : 0.72 + 0.34 * v);
          sheet.dot(topX + x * size, topY - (y * size) / tall, z + 1, bright * light, ...part.color((2 * i) / over - 1, v).map((c) => c * light), own);
        }
    });
    function pose(x, y, z) {
      const [a, b] = [x * cos(turn) + z * sin(turn), z * cos(turn) - x * sin(turn)];
      const [m, l] = [cos(nod), sin(nod)];
      const [up, near] = [y * m - b * l, y * l + b * m];
      return [a + lean * up, up, near];
    }

    const [shadow, green] = [hex("#2f9a50"), hex("#8fe07a")];
    const along = (v) => [mix(footX, topX, v ** 1.6), mix(footY, topY, v)];
    for (let i = 0; i <= stem * 3; i++) {
      const v = i / (stem * 3);
      const [x, y] = along(v);
      const thick = size > 15 ? 0.7 : 0;
      for (const side of [-thick, thick]) sheet.dot(x + side, y, 0, 0.55 + 0.3 * v, ...lit(blend(shadow, green, 0.3 + 0.6 * v), light), 40);
    }
    const leaf = (from, side, long, wide, droop, n) => {
      const [sx, sy] = along(from);
      for (let i = 0; i <= 40; i++) {
        const v = i / 40;
        const x = sx + side * long * (0.25 + 0.75 * droop) * v ** 0.9;
        const y = sy - (long * ((1.15 - droop) * v - droop * 0.75 * v * v)) / tall;
        const half = wide * sin(PI * (0.06 + 0.92 * v ** 0.8));
        for (let k = -4; k <= 4; k++) {
          const u = k / 4;
          const bright = (0.5 + 0.4 * v) * (abs(u) < 0.2 ? 0.6 : u * side > 0 ? 0.8 : 1.15);
          sheet.dot(x + u * half * (1.1 - droop), y + (u * half * droop) / tall + (u * half * 0.3 * side) / tall, -0.2 - 0.05 * n, bright, ...lit(blend(shadow, green, 0.2 + 0.8 * v), light), 41 + n);
        }
      }
    };
    const reach = size * wides[kind];
    if (kind === "tulip") {
      leaf(0.02, -1, reach * 0.95, reach * 0.12, 0.3, 0);
      leaf(0.04, 1, reach * 0.8, reach * 0.11, 0.42, 1);
    } else if (kind === "lily") for (let i = 0; i < 4; i++) leaf(0.12 + 0.17 * i, i % 2 ? 1 : -1, reach * 0.3, reach * 0.045, any(0.4, 0.65), i);
    else {
      leaf(0.62, -1, reach * 0.62, reach * 0.17, 0.72, 0);
      leaf(0.7, 1, reach * 0.6, reach * 0.17, 0.66, 1);
      leaf(0.2, 1, reach * 0.5, reach * 0.13, 0.5, 2);
    }

    const cells = [];
    sheet.finish((c, r, z, glyph, color) => cells.push({ c: c - footX, r: r - footY, glyph, color: color.map((v) => round(255 * v)), high: clamp((footY - r) / stem) }));
    return cells;
  }

  function plant(w, h, random) {
    const any = (from, to) => from + (to - from) * random();
    const one = (list) => list[floor(random() * list.length)];
    const wide = sqrt(max(1, w / h / 1.9));
    const unit = wide * max(0.74, min(2.4, sqrt((min(w, h * 1.6) * h) / 1.024e6)));
    const cols = round(w / max(4.9, 5.8 * unit));
    const cw = w / cols;
    const rows = round(h / (cw * tall));
    const ch = h / rows;
    const sea = round(rows * 0.6);
    const horizon = sea * ch;
    const shore = h * 0.755;
    const deep = h - shore;
    const radius = 0.09 * min(h, w * 1.15);
    const moon = { x: (floor((w * 0.745) / cw) + 0.5) * cw, y: (floor((horizon * (w > h ? 0.3 : 0.22)) / ch) + 0.5) * ch, r: radius };
    const place = { w, h, unit, cols, rows, cw, ch, sea, horizon, shore, moon };

    const cold = [hex("#c9d6ff"), hex("#e8ecff"), hex("#a9bdf5")];
    const warm = [hex("#ffe9c9"), hex("#ffd0c4")];
    const stars = [];
    const area = (w * horizon) / (unit * unit);
    const clearOfMoon = (c, r, far) => hypot((c + 0.5) * cw - moon.x, (r + 0.5) * ch - moon.y) > moon.r * far;
    for (let i = 0; i < area / 1150; i++) {
      const c = floor(any(0, cols));
      const r = floor(sea * (1 - (1 - random()) ** 1.2) * 0.96);
      const light = 0.28 + 0.5 * random() ** 2;
      if (clearOfMoon(c, r, 1.5)) stars.push({ c, r, big: false, light, color: one(cold), sway: random() < 0.3 ? 0.7 : 0.15, phase: random(), mark: number[one("...'`,:")] });
    }
    const bright = [];
    for (let i = 0; i < area / 13000 + 6; i++) {
      const c = floor(any(0.02, 0.98) * cols);
      const r = 2 + floor(sea * 0.84 * random());
      if (!clearOfMoon(c, r, 2.2) || bright.some((s) => hypot((s.c - c) * cw, (s.r - r) * ch) < 70 * unit)) continue;
      bright.push({ c, r, big: random() < 0.45, light: any(0.75, 1), color: random() < 0.3 ? one(warm) : one(cold), sway: any(0.4, 0.7), phase: random(), mark: number["+"] });
    }
    stars.push(...bright);
    for (const s of stars) s.when = clamp(0.72 * (1 - s.r / sea) + 0.28 * random());
    place.stars = stars;

    const cream = hex("#fff3d6");
    const plains = [[-0.34, 0.3, 0.3, 0.8], [-0.02, 0.46, 0.24, 0.65], [0.34, 0.2, 0.2, 0.6], [-0.45, -0.12, 0.26, 0.65], [0.14, -0.02, 0.15, 0.45], [-0.1, -0.52, 0.13, 0.4]];
    place.disc = [];
    const [mc, mr] = [floor(moon.x / cw), floor(moon.y / ch)];
    const fine = ceil((radius / cw) * 1.6);
    for (let j = -fine; j <= fine; j++)
      for (let i = -fine; i <= fine; i++) {
        const [a, b] = [i / fine, j / fine];
        if (a * a + b * b > 1) continue;
        let light = 1;
        for (const [x, y, r, dark] of plains) light -= dark * 0.75 * Math.exp(-(((a - x) ** 2 + (b - y) ** 2) / (r * r)) * 1.2);
        light = max(0.12, light) * mix(1, 0.72, smooth((a * 0.6 - b * 0.8 + 0.2) / 1.2));
        sheet.dot(75 + (a * radius) / cw, 65 - (b * radius) / ch, 0, light, ...blend(hex("#a9a3c4"), cream, light * 1.2), 0);
      }
    sheet.finish((c, r, z, glyph, color) =>
      place.disc.push({ c: mc + c - 75, r: mr + r - 65, glyph, color: color.map((v) => round(255 * v)), when: clamp(0.5 - (0.42 * (r - 65) * ch) / radius + 0.08 * chance(c, r)) }));

    const rise = (x) => {
      const side = abs(x / w - 0.47) * 2;
      return deep * (0.1 * sin((x / w) * 7 + 1) + 0.05 * sin((x / w) * 17) + 0.34 * side ** 2.6);
    };
    const ground = (x, t) => shore + deep * 0.06 - rise(x) * (1 - t) ** 1.3 + deep * 1.02 * t;
    const moonlight = (x) => 0.62 + 0.38 * Math.exp(-(((x - moon.x) / (0.34 * w + 120)) ** 2));
    place.brink = Array.from({ length: cols }, (_, c) => floor((ground((c + 0.5) * cw, 0) + 2) / ch));

    const plants = [];
    const earth = hex("#0f3b30");
    const leafy = [hex("#2f8f55"), hex("#3a9a4c"), hex("#25805a"), hex("#5aa04e")];
    const silver = hex("#c4efd6");
    const layers = 10;
    for (let k = 0; k < layers; k++) {
      const t = (k / (layers - 1)) ** 1.35;
      for (let c = any(0, 1.5); c < cols; c += any(0.7, 1.9) * mix(0.9, 1.25, t)) {
        const x = c * cw;
        const foot = ground(x, t) + any(-0.5, 0.5) * deep * 0.09;
        const tuft = 0.5 + 0.5 * sin(x / (31 * unit) + k * 2.3) * sin(x / (83 * unit) + k);
        const long = (unit * mix(13, 80, t) * (0.5 + 0.8 * tuft * random() + 0.25 * random())) / ch;
        const lean = any(-0.3, 0.3);
        const green = blend(one(leafy), hex("#4f7f8c"), 0.45 * (1 - t));
        const glow = moonlight(x) * any(0.4, 1.1);
        const shadow = mix(1, 0.55, smooth((t - 0.62) / 0.38)) * any(0.6, 1) * mix(0.75, 0.95, t);
        const count = max(1, round(long));
        const colors = Array.from({ length: count }, (_, i) => {
          const s = (i + 0.8) / count;
          const shadeOf = blend(earth, green, 0.15 + 1.05 * s * (0.55 + 0.45 * glow));
          return lit(blend(shadeOf, silver, 0.45 * s ** 3 * glow), shadow).map((v) => round(255 * v));
        });
        plants.push({
          foot, x, c, r: floor(foot / ch), count, lean, curl: any(-0.6, 0.6) + lean, colors, t,
          tip: number[count === 1 ? one("\",;v'") : one("'`,;'")], sway: (unit * mix(13, 80, t) * 0.32) / cw, when: 0.62 * (1 - t), late: 0.08 * random(),
        });
      }
    }

    const decks = {};
    let hand = [];
    const next = () => {
      if (!hand.length) hand = shuffled(Object.keys(kinds), random);
      const kind = hand.pop();
      if (!decks[kind]?.length) decks[kind] = shuffled(Object.keys(kinds[kind].versions), random);
      return { kind, version: decks[kind].pop() };
    };
    const flowers = [];
    const apartEnough = (a) => flowers.every((f) => hypot(f.top[0] - a.top[0], f.top[1] - a.top[1]) > 0.5 * (f.wide + a.wide));
    for (const [t, head, stem, apart] of [[0.86, 132, 92, 236], [0.55, 86, 62, 158], [0.34, 54, 42, 112], [0.24, 0, 24, 74], [0.13, 0, 18, 52], [0.03, 0, 12, 40]]) {
      const gap = apart * unit;
      for (let start = any(0.2, 0.5) * gap; start < w - 0.15 * gap; start += gap * any(0.8, 1.2)) {
        const kind = next();
        let placed = false;
        for (let tries = 0; tries < 8; tries++) {
          const x = start + (tries ? any(-0.5, 0.5) * gap : 0);
          const side = abs(x / w - 0.47) * 2;
          const grown = unit * mix(0.84, 1.16, side ** 1.5) * any(0.9, 1.1);
          const at = clamp(t + any(-0.05, 0.05));
          const width = head * grown * { tulip: 0.76, lily: 1.3, hydrangea: 1 }[kind.kind];
          const f = { ...kind, x, t: at, foot: ground(x, at), wide: head ? width : 15 * unit, lean: any(-0.14, 0.14), shift: 0 };
          f.stem = stem * grown * any(0.75, 1.35);
          f.head = head ? (width / wides[kind.kind]) * 0.8 : 0;
          f.top = [x + f.lean * f.stem, f.foot - f.stem - 0.42 * f.head];
          if (!apartEnough(f)) continue;
          flowers.push(f);
          const light = mix(0.78, 1, at) * mix(0.88, 1.08, moonlight(x));
          const base = { foot: f.foot, x, c: floor(x / cw), r: floor(f.foot / ch), flower: f, sway: (f.stem * 0.085) / cw, t: at };
          const total = f.stem + f.head;
          const cells = head
            ? plantFlower({ ...kind, size: width / wides[kind.kind] / cw, stem: f.stem / ch, lean: f.lean, turn: random() * tau, light, any })
            : dot(kind, f.stem / ch, light, at);
          for (const cell of cells) cell.when = clamp(0.6 * (1 - at) + 0.36 * clamp((-cell.r * ch) / total) + 0.04 * random());
          plants.push({ ...base, cells });
          placed = true;
          break;
        }
        if (!placed) {
          hand.push(kind.kind);
          decks[kind.kind].push(kind.version);
        }
      }
    }

    function dot({ kind, version }, stem, light, t) {
      const c = kinds[kind].versions[version];
      const color = blend(lit(hex(c.body ?? c.colors[0]), light * 1.1), hex("#7f93cf"), 0.2 * (1 - t)).map((v) => round(255 * v));
      const high = max(1, round(stem));
      const cells = [];
      for (let r = 0; r < high; r++) cells.push({ c: 0, r: -r, glyph: number["|"], color: [52, 128, 84], high: r / high });
      const marks = { tulip: t > 0.18 ? "(V)" : "V", lily: t > 0.18 ? ">*<" : "*", hydrangea: t > 0.18 ? "(8)" : "8" }[kind];
      [...marks].forEach((mark, i) => cells.push({ c: i - floor(marks.length / 2), r: -high, glyph: number[mark], color, high: 1 }));
      return cells;
    }
    plants.sort((a, b) => a.foot - b.foot);

    const fireflies = [];
    const wanted = min(flyLimit, max(11, round(w / unit / 58)));
    for (let i = 0; i < wanted; i++) {
      const x = w * ((i + any(0.15, 0.85)) / wanted);
      const y = mix(shore - deep * 0.12, h - 40 * unit, ((i * 0.618) % 1) * 0.85 + 0.1 * random());
      fireflies.push({
        x, y, reach: unit * any(26, 58), paces: [any(0.16, 0.34), any(0.13, 0.3), any(0.4, 0.75)],
        phases: [random() * tau, random() * tau, random() * tau], pace: any(0.75, 1.5), when: clamp(0.8 * (1 - (y - shore) / deep) + 0.2 * random()),
      });
    }

    Object.assign(place, { plants, flowers, fireflies });
    place.data = new Uint8Array(cols * rows * 4);
    place.owner = new Int8Array(cols * rows);
    place.turn = new Float32Array(cols * rows);
    const flies = new Float32Array(flyLimit * 4);
    fireflies.forEach((f, i) => flies.set([f.x, f.y, 1, 0], 4 * i));
    paint(place, { clock: 40, reveal: Object.fromEntries(groups.map((g) => [g, 1])), flies, touch: { x: 0, y: 0, strength: 0 }, meteor: { active: false }, still: false });
    place.items = [];
    for (let i = 0; i < cols * rows; i++) {
      const mark = place.data[4 * i + 3];
      if (!mark) continue;
      const [c, r] = [i % cols, floor(i / cols)];
      place.items.push({
        group: groups[place.owner[i]], glyph: glyphs[mark - 1], x: (c + 0.5) * cw, y: (r + 0.5) * ch, size: cw, tilt: 0, strength: 1,
        color: [0, 1, 2].map((k) => place.data[4 * i + k] / 255), when: place.turn[i],
      });
    }
    return place;
  }

  const waves = { crest: number["~"], double: number["="], flat: number["-"], low: number["_"], drop: number["."], star: number["*"] };
  const [foam, near, far] = ["#a9c8f2", "#2f6bb8", "#4d6ca8"].map((c) => hex(c).map((v) => 255 * v));
  const cream = hex("#ffeec4").map((v) => 255 * v);
  const glow = hex("#ffd35a").map((v) => 255 * v);

  function paint(place, { clock, reveal, flies, touch, meteor, still }) {
    const { cols, rows, cw, ch, unit, sea, moon, data, owner, turn, brink } = place;
    data.fill(0);
    owner.fill(-1);
    const open = groups.map((g) => reveal[g] * 1.16);

    function put(c, r, glyph, red, green, blue, light, group, when) {
      if (c < 0 || r < 0 || c >= cols || r >= rows) return;
      const shown = open[group] - when;
      if (shown <= 0) return;
      const i = r * cols + c;
      const f = light * min(1, shown / 0.16);
      data[4 * i] = min(255, red * f);
      data[4 * i + 1] = min(255, green * f);
      data[4 * i + 2] = min(255, blue * f);
      data[4 * i + 3] = glyph + 1;
      owner[i] = group;
      turn[i] = when;
    }

    if (open[SKY] > 0)
      for (let r = max(0, sea - 6); r < sea; r++)
        for (let c = 0; c < cols; c++) {
          const thick = 1 - (sea - r) / 7;
          const dice = chance(c, r);
          if (dice < 0.5 * thick * thick) put(c, r, dice < 0.12 * thick ? waves.flat : waves.drop, 122, 84, 158, 0.35 + 0.4 * thick, SKY, 0.1 + 0.1 * dice);
        }
    if (open[MOON] > 0) {
      const wide = moon.r * 2.5;
      for (let r = max(0, floor((moon.y - wide) / ch)); r < min(sea, (moon.y + wide) / ch); r++)
        for (let c = max(0, floor((moon.x - wide) / cw)); c < min(cols, (moon.x + wide) / cw); c++) {
          const away = hypot((c + 0.5) * cw - moon.x, (r + 0.5) * ch - moon.y) / moon.r;
          const near = clamp(1 - (away - 1) / 1.5);
          const dice = chance(c + 900, r);
          if (dice < 0.62 * near * near) put(c, r, dice < 0.16 * near ? number[":"] : dice < 0.3 * near ? number["'"] : waves.drop, 118, 128, 205, 0.25 + 0.6 * near * near, MOON, 0.4 + 0.3 * dice);
        }
    }

    for (const s of place.stars) {
      const wink = 0.5 + 0.5 * sin(clock * (0.7 + 2.2 * ((s.phase * 13) % 1)) + s.phase * tau);
      const light = s.light * (1 - s.sway * wink * wink);
      const [r, g, b] = s.color;
      const full = light > 0.62;
      if (s.big && full) {
        const ray = 0.5 * light;
        put(s.c - 1, s.r, waves.flat, 255 * r, 255 * g, 255 * b, ray, SKY, s.when);
        put(s.c + 1, s.r, waves.flat, 255 * r, 255 * g, 255 * b, ray, SKY, s.when);
        put(s.c, s.r - 1, number["'"], 255 * r, 255 * g, 255 * b, ray, SKY, s.when);
        put(s.c, s.r + 1, number["'"], 255 * r, 255 * g, 255 * b, ray, SKY, s.when);
      }
      put(s.c, s.r, s.big ? (full ? waves.star : s.mark) : s.mark, 255 * r, 255 * g, 255 * b, light, SKY, s.when);
    }

    if (meteor.active) {
      const steps = ceil(meteor.length / cw);
      for (let k = steps; k >= 0; k--) {
        const s = k / max(1, steps);
        const x = meteor.x - meteor.dx * k * cw;
        const y = meteor.y - meteor.dy * k * cw;
        const dice = chance(k, floor(clock * 12));
        if (k && dice < s * 0.55) continue;
        const mark = !k ? "*" : s < 0.2 ? "=" : s < 0.5 ? "-" : s < 0.75 ? "~" : ".";
        put(floor(x / cw), floor(y / ch), number[mark], 244, 241, 255, meteor.light * (k ? (1 - s) ** 1.2 : max(0.2, meteor.head)), SKY, 0);
      }
    }

    for (const m of place.disc) put(m.c, m.r, m.glyph, m.color[0], m.color[1], m.color[2], 1, MOON, m.when);

    if (open[OCEAN] > 0) {
      const last = min(rows, ceil(place.shore / ch) + 2);
      for (let r = sea; r < last; r++) {
        const t = (r - sea) / (last - sea);
        const [fine, broad] = [mix(0.5, 0.17, t), mix(0.13, 0.05, t)];
        const roll = r * 2.1 - clock * 0.85;
        const path = (moon.r / cw) * mix(0.45, 1.9, t);
        for (let c = 0; c < cols; c++) {
          if (r > brink[c]) continue;
          const swell = 0.62 * sin(c * broad + roll + 1.4 * sin(c * 0.021 + r * 0.7)) + 0.42 * sin(c * fine - r * 1.3 - clock * 0.6) + 0.2 * sin(c * fine * 2.3 + r * 4.1 + clock * 1.1);
          const dice = chance(c, r);
          const v = swell + 0.35 * (dice - 0.5);
          const when = 0.8 * (1 - t) + 0.2 * dice;
          const shine = Math.exp(-(((c + 0.5 - moon.x / cw) / path) ** 2)) * min(1, open[MOON]);
          const flash = 0.5 + 0.5 * sin(clock * (1.2 + 1.6 * dice) + dice * 90);
          if (shine * (0.35 + 0.65 * flash) + 0.22 * v * shine > 0.52) {
            const bright = shine * (0.4 + 0.6 * flash);
            put(c, r, flash > 0.86 ? waves.star : v > 0.2 ? waves.double : waves.crest, cream[0], cream[1], cream[2], bright, OCEAN, when);
            continue;
          }
          if (v < -0.62) continue;
          const mark = v > 0.72 ? waves.double : v > 0.3 ? waves.crest : v > -0.1 ? waves.flat : v > -0.4 ? waves.low : waves.drop;
          const tone = clamp((v + 0.7) / 1.8);
          const top = v > 0.72 ? 0.5 : 0;
          const light = 0.3 + 0.75 * tone;
          const mixed = (k) => mix(mix(far[k], near[k], t * 1.4 > 1 ? 1 : t * 1.4), foam[k], top + shine * 0.3);
          put(c, r, mark, mixed(0), mixed(1), mixed(2), light, OCEAN, when);
        }
      }
    }

    if (open[GRASS] > 0)
      for (let c = 0; c < cols; c++)
        for (let r = brink[c]; r < rows; r++) {
          const dice = chance(c, r);
          const t = (r - brink[c]) / max(1, rows - brink[c]);
          if (dice < 0.8) put(c, r, number[",.;:\"',;"[floor(dice * 10)]], 24, 74, 56, 0.55 + 0.35 * dice, GRASS, 0.62 * (1 - t));
          else data.fill(0, 4 * (r * cols + c), 4 * (r * cols + c) + 4);
        }

    for (const p of place.plants) {
      let push = still ? 0 : wind(p.x, clock, unit);
      if (touch.strength > 0.01) {
        const [dx, dy] = [p.x - touch.x, p.foot - 0.5 * p.sway * cw - touch.y];
        push += touch.strength * 1.9 * Math.exp(-(dx * dx + dy * dy * 0.5) / (5200 * unit * unit)) * (dx < 0 ? -1 : 1);
      }
      if (p.cells) {
        const full = push * p.sway;
        p.flower.shift = round(full);
        for (const cell of p.cells)
          put(p.c + cell.c + round(full * cell.high * cell.high), p.r + cell.r, cell.glyph, cell.color[0], cell.color[1], cell.color[2], 1, FLOWERS, cell.when);
        continue;
      }
      const { count, colors, lean, curl, sway } = p;
      const at = (i) => {
        const s = i / count;
        return p.c + (lean * s + curl * s * s) * count * 0.8 + push * sway * s * s;
      };
      let x = at(0.5);
      for (let i = 0; i < count; i++) {
        const next = at(i + 1.5);
        const slope = next - x;
        const color = colors[i];
        const mark = i === count - 1 ? p.tip : slope > 0.42 ? number["/"] : slope < -0.42 ? number["\\"] : number["|"];
        put(round(x), p.r - i, mark, color[0], color[1], color[2], 1, GRASS, min(1, p.when + (0.3 * (i + 0.7)) / count + p.late));
        x = next;
      }
    }

    if (open[FIREFLIES] > 0)
      for (let n = 0; n < place.fireflies.length; n++) {
        const light = flies[4 * n + 2] * clamp((open[FIREFLIES] - place.fireflies[n].when) / 0.16);
        if (light <= 0.02) continue;
        const [fc, fr] = [floor(flies[4 * n] / cw), floor(flies[4 * n + 1] / ch)];
        const [across, down] = [ceil((62 * unit) / cw), ceil((62 * unit) / ch)];
        for (let r = max(0, fr - down); r <= min(rows - 1, fr + down); r++)
          for (let c = max(0, fc - across); c <= min(cols - 1, fc + across); c++) {
            const i = r * cols + c;
            if (owner[i] !== GRASS && owner[i] !== FLOWERS) continue;
            const near = 1 - hypot((c - fc) / across, (r - fr) / down);
            if (near <= 0) continue;
            const warm = light * near * near;
            for (let k = 0; k < 3; k++) data[4 * i + k] = min(255, data[4 * i + k] * (1 + 0.9 * warm) + glow[k] * 0.42 * warm);
          }
        const mark = light > 0.7 ? "*" : light > 0.35 ? "+" : ".";
        if (light > 0.7) for (const side of [-1, 1]) put(fc + side, fr, waves.drop, glow[0], glow[1], glow[2], 0.7 * light, FIREFLIES, place.fireflies[n].when);
        put(fc, fr, number[mark], 255, 242, 174, 0.35 + 0.65 * light, FIREFLIES, place.fireflies[n].when);
      }
  }

  function create(brush, { still = false, paced = true, random = Math.random } = {}) {
    const seed = random();
    const reveal = Object.fromEntries(groups.map((g) => [g, 0]));
    const flies = new Float32Array(flyLimit * 4);
    const pulls = new Float32Array(flyLimit * 2);
    const meteor = { active: false, x: 0, y: 0, dx: 1, dy: 0, age: 0, life: 1, length: 0, light: 0, head: 0 };
    const touch = { x: 0, y: 0, strength: 0, on: false };
    let place = null;
    let [w, h] = [1, 1];
    let clock = still ? 40 : 0;
    let wait = settled + mix(1, 6, random());

    function layout(width, height) {
      [w, h] = [width, height];
      place = plant(w, h, sequence(seed));
      brush.plant(place);
      meteor.active = false;
      moveFlies(0);
      seen = -1;
    }

    let [painted, paintedAt] = [0, 0];
    let seen = -1;
    function show() {
      const shown = groups.reduce((sum, g) => sum + reveal[g], 0);
      if (painted && shown === seen && (still || (clock > paintedAt && clock - paintedAt < 0.032))) return;
      seen = shown;
      paint(place, land);
      painted++;
      paintedAt = clock;
    }

    function moveFlies(dt) {
      const ease = 1 - Math.exp(-1.3 * dt);
      const far = 330 * place.unit;
      for (let i = 0; i < place.fireflies.length; i++) {
        const { x, y, reach, paces, phases, pace } = place.fireflies[i];
        const px = x + reach * (sin(clock * paces[0] + phases[0]) + 0.35 * sin(clock * paces[2] + phases[1]));
        const py = y + reach * 0.6 * (sin(clock * paces[1] + phases[2]) + 0.35 * cos(clock * paces[2] + phases[0]));
        const close = touch.on ? smooth(1.3 - hypot(touch.x - px, touch.y - py) / far) : 0;
        const ring = place.unit * (22 + 9 * (i % 5));
        const goalX = close * (touch.x + ring * cos(clock * pace + phases[0]) - px);
        const goalY = close * (touch.y + ring * sin(clock * pace + phases[0]) - py);
        pulls[2 * i] += (goalX - pulls[2 * i]) * ease;
        pulls[2 * i + 1] += (goalY - pulls[2 * i + 1]) * ease;
        flies[4 * i] = px + pulls[2 * i];
        flies[4 * i + 1] = min(h - 6, max(place.horizon * 0.94, py + pulls[2 * i + 1]));
        const pulse = 0.5 + 0.5 * sin(clock * pace + phases[1]);
        flies[4 * i + 2] = still ? 0.45 + 0.55 * pulse : 0.05 + 0.95 * smooth(pulse * 1.35 - 0.12);
      }
    }

    function shoot() {
      const { unit, horizon } = place;
      const way = random() < 0.65 ? 1 : -1;
      const slope = mix(0.2, 0.42, random());
      const flight = min(w * 0.62, mix(360, 620, random()) * unit);
      meteor.active = true;
      meteor.age = 0;
      meteor.life = mix(1.1, 1.7, random());
      meteor.dx = way * cos(slope);
      meteor.dy = sin(slope);
      meteor.fromX = way > 0 ? mix(0.04, 0.42, random()) * w : mix(0.58, 0.96, random()) * w;
      meteor.fromY = mix(0.05, 0.3, random()) * horizon;
      meteor.flight = min(flight, (horizon * 0.74 - meteor.fromY) / meteor.dy);
    }

    function moveMeteor(dt) {
      wait -= dt;
      if (wait <= 0 && reveal.sky === 1) {
        shoot();
        wait = mix(8, 20, random());
      }
      if (!meteor.active) return;
      meteor.age += dt;
      const u = clamp(meteor.age / meteor.life);
      const gone = meteor.flight * (1 - (1 - u) ** 1.7);
      meteor.x = meteor.fromX + meteor.dx * gone;
      meteor.y = meteor.fromY + meteor.dy * gone;
      meteor.length = min(gone, 330 * place.unit);
      const rest = clamp((meteor.age - meteor.life) / 0.9);
      meteor.light = smooth(u * 6) * (1 - smooth(rest));
      meteor.head = 1 - smooth((u - 0.72) / 0.28);
      if (rest === 1) meteor.active = false;
    }

    function update(time, dt) {
      if (paced)
        for (const g of groups) reveal[g] = still ? 1 : time === null ? 0 : clamp((time - times[g][0]) / (times[g][1] - times[g][0]));
      if (still) return;
      clock += dt;
      touch.strength += ((touch.on ? 1 : 0) - touch.strength) * (1 - Math.exp(-4 * dt));
      moveFlies(dt);
      moveMeteor(dt);
    }

    const nothing = () => {};
    const land = {
      update, layout, reveal, flies, meteor, touch, settled, still,
      draw: () => (show(), brush.draw(land)),
      get clock() { return clock; },
      get painted() { return painted; },
      pointer(x, y) {
        if (still) return;
        [touch.x, touch.y, touch.on] = [x, y, true];
      },
      release: () => void (touch.on = false),
      grab: nothing, drag: nothing, letGo: nothing,
      state: () => ({ phase: reveal.sky === 1 ? "alive" : "appearing", reveal: { ...reveal }, count: place.items.length }),
      get items() { return place.items; },
      get count() { return place.fireflies.length; },
      get horizon() { return place.horizon; },
      get moon() { return place.moon; },
      get place() { return place; },
    };
    return land;
  }

  return { create, plant, wind, glyphs, groups, flyLimit };
})();
