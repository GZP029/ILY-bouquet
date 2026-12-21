const creatures = (() => {
  const { tau, clamp, smooth, mix, hex } = math;
  const { sin, cos, sqrt, hypot, PI } = Math;

  const colorings = {
    morpho: { root: "#5a55f0", mid: "#38a5ff", margin: "#d8f3ff", rim: "#4a6fe0", body: "#c9d4ff" },
    monarch: { root: "#ff5a1c", mid: "#ffa01f", margin: "#fff0c0", rim: "#d8541a", body: "#ffe0b8" },
    ruby: { root: "#c4122f", mid: "#ff2b45", margin: "#ffd0c4", rim: "#c01a3a", body: "#ffd8cc" },
  };

  const fields = 11;
  function cloud(add) {
    const list = [];
    add((side, x, y, z, normal, color, tone, part) => list.push(side, x, y, z, ...normal, ...color, tone + part * 2));
    return { dots: new Float32Array(list), count: list.length / fields };
  }

  function wing(put, { from, to, root, reach, look, part, steps = [22, 30] }) {
    for (let i = 0; i <= steps[0]; i++)
      for (let j = 1; j <= steps[1]; j++) {
        const t = i / steps[0];
        const r = j / steps[1];
        const angle = mix(from, to, t);
        const long = reach(t) * r;
        const [x, z] = [root[0] + cos(angle) * long, root[1] + sin(angle) * long];
        const { color, tone } = look(t, r);
        for (const side of [-1, 1]) put(side, x, 0.05 * sin(PI * r), z, [0, 1, 0], color, tone, part + (side > 0 ? 1 : 0));
      }
  }

  function ball(put, { middle, size, look, part, steps = [16, 14] }) {
    for (let i = 0; i <= steps[0]; i++)
      for (let j = 0; j < steps[1]; j++) {
        const v = i / steps[0];
        const [round, around] = [sin(v * PI), (j / steps[1]) * tau];
        const n = [cos(around) * round, sin(around) * round, -cos(v * PI)];
        const { color, tone } = look(v, around);
        const facing = n.map((c, k) => c / size[k]);
        const long = hypot(...facing) || 1;
        put(0, ...n.map((c, k) => middle[k] + c * size[k]), facing.map((c) => c / long), color, tone, part);
      }
  }

  const blend = (a, b, t) => a.map((c, i) => mix(c, b[i], clamp(t)));

  function butterfly(coloring) {
    const c = Object.fromEntries(Object.entries(colorings[coloring]).map(([k, v]) => [k, hex(v)]));
    const look = (veins) => (t, r) => {
      if (r > 0.82) return Math.cos(t * veins * PI) > 0.1 ? { color: c.margin, tone: 1 } : { color: c.rim, tone: 0.45 };
      const vein = Math.abs(((t * veins) / 2) % 1 - 0.5) < 0.09 && r > 0.25;
      return { color: blend(c.root, c.mid, smooth((r - 0.15) / 0.5)), tone: vein ? 0.4 : 0.62 + 0.3 * r };
    };
    const model = cloud((put) => {
      wing(put, { from: -1.32, to: 0.02, root: [0.05, -0.06], part: 0, look: look(8), reach: (t) => 0.86 * sin(PI * mix(0.2, 0.86, t)) ** 0.7 });
      wing(put, { from: 0.12, to: 1.16, root: [0.05, 0.1], part: 2, look: look(8), reach: (t) => 1.24 * mix(0.66, 1, smooth(t / 0.62)) * (1 - 0.34 * smooth((t - 0.66) / 0.34)) });
      ball(put, { middle: [0, 0.03, -0.08], size: [0.075, 0.075, 0.5], part: 4, look: () => ({ color: c.body, tone: 0.9 }) });
      ball(put, { middle: [0, 0.05, 0.47], size: [0.09, 0.09, 0.09], part: 4, steps: [6, 8], look: () => ({ color: c.body, tone: 1 }) });
      for (const side of [-1, 1])
        for (let i = 0; i <= 14; i++) {
          const v = i / 14;
          put(0, side * (0.05 + 0.3 * v * v), 0.06 + 0.12 * v, 0.5 + 0.42 * v, [0, 0.8, 0.6], c.body, v > 0.9 ? 1 : 0.3, 6 + side);
        }
    });
    return { ...model, reach: 1.25, ratio: 12.4 };
  }

  function bee() {
    const [gold, amber, dark, fur, glass, eye] = ["#ffd21f", "#ff9d1f", "#7a4520", "#ffe08a", "#cfe9ff", "#fff6d8"].map(hex);
    const model = cloud((put) => {
      ball(put, {
        middle: [0, 0, -0.42], size: [0.34, 0.32, 0.56], part: 0, steps: [34, 30],
        look: (v) => (v < 0.1 ? { color: dark, tone: 0.5 } : Math.floor(v * 7) % 2 ? { color: dark, tone: 0.3 } : { color: gold, tone: 1 }),
      });
      ball(put, { middle: [0, 0.03, 0.2], size: [0.29, 0.29, 0.28], part: 1, steps: [20, 24], look: () => ({ color: fur, tone: 0.72 }) });
      ball(put, { middle: [0, 0, 0.58], size: [0.22, 0.2, 0.18], part: 2, steps: [14, 18], look: () => ({ color: amber, tone: 0.8 }) });
      for (const side of [-1, 1]) {
        ball(put, { middle: [side * 0.15, 0.07, 0.65], size: [0.08, 0.1, 0.09], part: 3, steps: [6, 8], look: () => ({ color: eye, tone: 1 }) });
        for (let i = 0; i <= 10; i++) put(0, side * (0.06 + 0.02 * i), 0.14 + 0.012 * i, 0.72 + 0.026 * i, [0, 0.8, 0.6], fur, 0.3, 4);
      }
      const clear = (t, r) => ({ color: glass, tone: r > 0.85 ? 0.75 : 0.32 + 0.2 * ((Math.floor(t * 5) + Math.floor(r * 5)) % 2) });
      wing(put, { from: -0.62, to: 0.12, root: [0.12, 0.2], part: 5, look: clear, steps: [12, 24], reach: (t) => 0.95 * sin(PI * mix(0.2, 0.85, t)) ** 0.6 });
      wing(put, { from: -1.15, to: -0.55, root: [0.12, 0.08], part: 7, look: clear, steps: [10, 18], reach: (t) => 0.66 * sin(PI * mix(0.2, 0.85, t)) ** 0.6 });
    });
    return { ...model, reach: 1.15, ratio: 9.5 };
  }

  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => {
    const l = hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };

  function aim(pose, ahead, back, rate, dt) {
    const t = 1 - Math.exp(-rate * dt);
    const toward = (a, b) => {
      const goal = unit(b);
      const next = a.map((c, i) => mix(c, goal[i], t));
      return hypot(...next) < 0.05 ? [next[0] + 0.1, next[1], next[2] + 0.1] : next;
    };
    pose.back = unit(toward(pose.back, back));
    const next = toward(pose.ahead, ahead);
    const lean = next.reduce((sum, c, i) => sum + c * pose.back[i], 0);
    pose.ahead = unit(next.map((c, i) => c - lean * pose.back[i]));
  }

  const lamp = unit([-0.4, 0.55, 0.75]);
  const sheet = ascii.raster(72, 48);

  function draw(model, { ahead, back }, flap, cell, each) {
    const right = cross(ahead, back);
    const size = model.ratio;
    const [lift, open] = [sin(flap), cos(flap)];
    const { dots, count } = model;
    const [midX, midY] = [sheet.cols / 2, sheet.rows / 2];
    for (let n = 0, i = 0; n < count; n++, i += fields) {
      const side = dots[i];
      let [x, y, z] = [dots[i + 1], dots[i + 2], dots[i + 3]];
      let [a, b, c] = [dots[i + 4], dots[i + 5], dots[i + 6]];
      if (side) {
        const out = x;
        x = side * (out * open - y * lift);
        y = out * lift + y * open;
        a = -side * lift;
        b = open;
      }
      const px = right[0] * x + back[0] * y + ahead[0] * z;
      const py = right[1] * x + back[1] * y + ahead[1] * z;
      const pz = right[2] * x + back[2] * y + ahead[2] * z;
      let facing = (right[0] * a + back[0] * b + ahead[0] * c) * lamp[0]
        + (right[1] * a + back[1] * b + ahead[1] * c) * lamp[1]
        + (right[2] * a + back[2] * b + ahead[2] * c) * lamp[2];
      facing = side ? Math.abs(facing) : Math.max(0, facing);
      const look = dots[i + 10];
      const part = Math.floor(look / 2 + 1e-6);
      const tone = look - part * 2;
      sheet.dot(midX + px * size, midY - (py * size) / ascii.tall, pz, tone * (0.45 + 0.6 * facing), dots[i + 7], dots[i + 8], dots[i + 9], part);
    }
    sheet.finish((col, row, z, glyph, color) =>
      each((col - midX) * cell, (midY - row) * cell * ascii.tall, z * size * cell, glyph, color));
  }

  return { butterfly, bee, aim, draw, colorings };
})();
