const tulip = (() => {
  const { tau, clamp, smooth, mix, random, hex } = math;
  const { sin, cos, pow, abs, exp, PI } = Math;

  const versions = {
    flame: {
      base: "#e10b07", band: "#f03c0a", body: "#f3ae0c", edge: "#facf0b",
      reach: 0.68, width: 0.8, ragged: 0.14, rim: 0.26, tip: 0.94,
    },
    sunset: {
      base: "#d95926", band: "#c73642", body: "#d95926", edge: "#f2b44e",
      reach: 1.1, width: 0.45, ragged: 0.03, rim: 0.36, tip: 0.8,
    },
    peony: {
      base: "#e30d61", band: "#ef3b85", body: "#f55ea1", edge: "#eebad5",
      reach: 0.8, width: 0.62, ragged: 0.06, rim: 0.5, tip: 0.86, rise: 0.84, inner: 8,
    },
    ivory: {
      base: "#bbc49a", band: "#efe8d8", body: "#f1ebde", edge: "#f8f4ea",
      reach: 1, width: 0.5, ragged: 0, rim: 0.3, tip: 0.76,
    },
  };

  const blend = (a, b, t) => a.map((c, i) => clamp(mix(c, b[i], t)));

  function petalColor(version, id, pale) {
    const [base, band, body, edge] = [version.base, version.band, version.body, version.edge].map(hex);
    const phase = random(id + 5) * tau;
    return (u, v) => {
      const side = abs(u);
      const rough = version.ragged * (sin(u * 13 + phase) + 0.6 * sin(u * 29 - phase));
      const middle =
        smooth((version.width + rough * 0.5 - side) / 0.28) * smooth((version.reach + rough - v) / 0.2);
      let color = blend(body, band, middle);
      color = blend(color, base, smooth((0.24 + rough - v) / 0.2));
      const rim = Math.max(smooth((side - 1 + version.rim) / version.rim), smooth((v - 0.86) / 0.14));
      return blend(color, edge, clamp(rim * smooth(v * 4) + pale));
    };
  }

  function petal(version, { id, angle, size, rise, half, delay, lift = 0, pale = 0, give = 1 }) {
    const phase = random(id + 31) * tau;
    const jitter = random(id + 17) - 0.5;
    return {
      id,
      kind: "petal",
      grid: [18, 26],
      give,
      words: size > 0.8 ? [5, 25] : [3, 18],
      delay,
      color: petalColor(version, id, pale),
      position(u, v, open) {
        const edge = u * u;
        const s = v * (1 - 0.27 * pow(abs(u), 2.5) - 0.03 * abs(u));
        const high = clamp((s - 0.45) / 0.55);
        const neck = s < 0.45 ? sin((PI / 2) * pow(s / 0.45, 0.72)) : 1;
        const tip = mix(0.2, version.tip + 0.05 * jitter, open);
        const body = mix(0.25, 0.455 + 0.018 * jitter, open);
        const wave = (sin(u * 4 + phase) + 0.5 * sin(u * 9 - phase)) * pow(s, 4);
        const crease = exp(-pow(u / 0.14, 2)) * sin(PI * clamp(s));
        const r =
          size * body * neck * (high ? mix(1, tip, high * high) : 1) +
          0.02 * u * s +
          0.012 * wave * open -
          0.014 * crease * open -
          0.02 * edge * high;
        const width = half * (0.82 + 0.18 * sin(PI * clamp(s * 1.1))) * (1 - 0.3 * pow(s, 4));
        const a = angle + u * width;
        const y = lift + rise * mix(0.94, 1 + 0.03 * jitter, open) * pow(s, 1.28) + 0.01 * wave * open;
        return [r * sin(a), y, r * cos(a)];
      },
    };
  }

  const length = 1.5;
  const thick = 0.0404;
  const sway = (v) => 0.085 * sin(PI * v) * (1 - 0.35 * v);
  function stem(id) {
    const [low, high] = [hex("#5c8a3c"), hex("#7fae55")];
    return {
      id,
      kind: "stem",
      grid: [20, 48],
      words: [8, 5],
      along: true,
      delay: 0,
      color: (u, v) => blend(low, high, v),
      position(u, v) {
        const r = thick * (1.06 - 0.1 * v + 0.35 * pow(v, 24));
        const a = PI * u + 2.6 * v;
        return [sway(v) + r * sin(a), (v - 1) * length, r * cos(a)];
      },
    };
  }

  function leaf(id, angle, size, reach) {
    const [low, high] = [hex("#3f7a34"), hex("#79b457")];
    return {
      id,
      kind: "leaf",
      grid: [10, 30],
      words: [3, 5],
      along: true,
      delay: 0,
      color: (u, v) => blend(low, high, clamp(0.25 + 0.5 * v + 0.3 * abs(u))),
      position(u, v) {
        const a = angle + 0.5 * v * Math.sign(angle);
        const out = thick * 0.8 + reach * (0.3 * v + 0.7 * pow(v, 2.4));
        const half = 0.15 * size * pow(sin(PI * pow(v * 0.97 + 0.015, 0.85)), 0.9);
        const fold = abs(u) * half * 0.55;
        const side = angle * 0.4 - 0.3 * v * Math.sign(angle);
        return [
          sin(a) * (out - fold) + cos(side) * u * half,
          -length * 0.97 + size * (1.2 * v - 0.3 * pow(v, 4)) + fold * 0.3,
          cos(a) * (out - fold) - sin(side) * u * half,
        ];
      },
    };
  }

  function thread(id, angle, distance, height, thickness, color) {
    const tone = hex(color);
    return {
      id,
      kind: "center",
      grid: [8, 8],
      words: [1, 4],
      delay: 0.2,
      color: () => tone,
      position(u, v, open) {
        const r = thickness * (0.75 + 0.5 * smooth((v - 0.6) / 0.3)) * (v === 1 ? 0.2 : 1);
        const out = distance * (0.4 + 0.6 * v) * (0.5 + 0.5 * open);
        const a = PI * u;
        return [sin(angle) * out + r * sin(a), 0.03 + height * v, cos(angle) * out + r * cos(a)];
      },
    };
  }

  function parts(name) {
    const version = versions[name];
    const list = [];
    for (let i = 0; i < 6; i++) {
      const inner = i > 2;
      list.push(
        petal(version, {
          id: i,
          angle: (i % 3) * (tau / 3) + (inner ? tau / 6 : 0) + 0.1 * (random(i + 3) - 0.5),
          size: inner ? 0.9 : 1,
          rise: (version.rise || 1) * (inner ? 1 : 0.97),
          half: inner ? 1.02 : 1.08,
          delay: inner ? 0.12 : 0,
        }),
      );
    }
    for (let i = 0; i < (version.inner || 0); i++) {
      const deep = i > 4;
      list.push(
        petal(version, {
          id: 6 + i,
          angle: i * 2.4 + 0.3 * random(i + 60),
          size: deep ? 0.5 : 0.76,
          rise: (deep ? 0.82 : 0.86) + 0.08 * random(i + 70),
          half: deep ? 1.1 : 0.85,
          delay: deep ? 0.3 : 0.22,
          lift: 0.02,
          pale: deep ? 0.5 : 0.3,
          give: deep ? 0.25 : 0.4,
        }),
      );
    }
    list.push(stem(20), leaf(21, 1.15, 0.64, 0.27), leaf(22, -1.2, 0.52, 0.25), leaf(23, 2.7, 0.44, 0.2));
    list.push(thread(24, 0, 0, 0.36, 0.034, "#b9c46a"));
    if (!version.inner)
      for (let i = 0; i < 6; i++) list.push(thread(25 + i, (i * tau) / 6 + 0.2, 0.13, 0.3, 0.02, "#c9a23a"));
    return list;
  }

  return { versions, parts, length, thick };
})();
