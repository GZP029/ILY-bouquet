const lily = (() => {
  const { tau, clamp, smooth, mix, random, hex } = math;
  const { sin, cos, pow, abs, PI } = Math;

  const versions = {
    stargazer: {
      throat: "#e9e4a0", body: "#e8609c", band: "#d0246e", edge: "#fbe8f0", tip: "#fbe8f0",
      throatReach: 0.16, bandWidth: 0.5, bandReach: 0.85, rim: 0.48, tipFrom: 0.93,
      spot: "#8a0c44", spots: 0.6, spotTo: 0.7,
      anther: "#b5521c", filament: "#d9e0a8", pistil: "#cfd98e",
    },
    white: {
      throat: "#e2ead0", body: "#f4f3ee", band: "#f8f8f4", edge: "#ffffff", tip: "#ffffff",
      throatReach: 0.22, bandWidth: 0.4, bandReach: 0.9, rim: 0.3, tipFrom: 1,
      spot: "#f4f3ee", spots: 0, spotTo: 0,
      anther: "#d9a020", filament: "#e8e8c8", pistil: "#9ab868",
    },
    orange: {
      throat: "#f8a020", body: "#f5800f", band: "#f37210", edge: "#f78e1c", tip: "#f5800f",
      throatReach: 0.3, bandWidth: 0.5, bandReach: 0.8, rim: 0.2, tipFrom: 1,
      spot: "#8a2a08", spots: 0.32, spotTo: 0.55,
      anther: "#4e1c0c", filament: "#f0a040", pistil: "#e8a040",
    },
    ember: {
      throat: "#f26a1e", body: "#f04a16", band: "#ea3c14", edge: "#f25820", tip: "#f04a16",
      throatReach: 0.25, bandWidth: 0.5, bandReach: 0.8, rim: 0.2, tipFrom: 1,
      spot: "#701808", spots: 0.55, spotTo: 0.36,
      anther: "#1c0a06", filament: "#f07030", pistil: "#f08040",
    },
    blush: {
      throat: "#f5ead6", body: "#f2d6d4", band: "#f8f0e4", edge: "#e4508a", tip: "#e4508a",
      throatReach: 0.3, bandWidth: 0.3, bandReach: 0.75, rim: 0.3, tipFrom: 0.3,
      spot: "#9a4030", spots: 0.25, spotTo: 0.45,
      anther: "#6b3418", filament: "#f0d8c8", pistil: "#e8d0b0",
    },
    midnight: {
      throat: "#f2e28a", body: "#4b1a45", band: "#3c143a", edge: "#ef6a18", tip: "#f07a1c",
      throatReach: 0.2, bandWidth: 0.5, bandReach: 0.65, rim: 0.22, tipFrom: 0.7,
      spot: "#b04a18", spots: 0.4, spotTo: 0.35,
      anther: "#c66a1e", filament: "#e8c070", pistil: "#e0b050",
    },
  };

  const blend = (a, b, t) => a.map((c, i) => clamp(mix(c, b[i], t)));

  function spotted(u, v, density, seed) {
    const x = (u + 1) * 3.5;
    const y = v * 13;
    let most = 0;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const cx = Math.floor(x) + i;
        const cy = Math.floor(y) + j;
        const n = cx * 131 + cy * 17 + seed * 7;
        if (random(n) > density) continue;
        const d = Math.hypot(x - cx - 0.2 - 0.6 * random(n + 1), (y - cy - 0.2 - 0.6 * random(n + 2)) * 0.8);
        most = Math.max(most, smooth((0.42 - d) / 0.16));
      }
    return most;
  }

  function petalColor(version, id) {
    const [throat, body, band, edge, tip, spot] = ["throat", "body", "band", "edge", "tip", "spot"].map((k) =>
      hex(version[k]),
    );
    return (u, v) => {
      const side = abs(u);
      let color = blend(body, tip, smooth((v - version.tipFrom) / (1.02 - version.tipFrom)));
      color = blend(color, band, smooth((version.bandWidth - side) / 0.25) * smooth((version.bandReach - v) / 0.15));
      color = blend(color, edge, smooth((side - 1 + version.rim) / version.rim) * smooth(v * 5));
      color = blend(color, throat, smooth((version.throatReach - v) / 0.12));
      const inside = smooth((v - 0.06) / 0.06) * smooth((version.spotTo - v) / 0.1) * smooth((0.8 - side) / 0.15);
      if (version.spots) color = blend(color, spot, inside * spotted(u, v, version.spots, id));
      return color;
    };
  }

  const reach = 0.84;
  function petal(version, { id, angle, inner, delay }) {
    const width = inner ? 0.17 : 0.14;
    const curl = inner ? 2.35 : 2.5;
    const phase = random(id + 31) * tau;
    const R = [sin(angle), 0, cos(angle)];
    const S = [cos(angle), 0, -sin(angle)];
    const known = new Map();
    function middle(v, open, spread) {
      const key = v + "," + open;
      if (known.has(key)) return known.get(key);
      const lean = (s) => mix(0.55 - 1.15 * s, 0.85 + (curl - 0.85) * pow(s, 1.8), spread);
      const steps = Math.max(1, Math.ceil(v * 32));
      let r = 0.028;
      let y = 0;
      for (let k = 0; k < steps; k++) {
        const a = lean(((k + 0.5) / steps) * v);
        r += (reach * v * sin(a)) / steps;
        y += (reach * v * cos(a)) / steps;
      }
      const result = [r, y, lean(v)];
      if (known.size < 4000) known.set(key, result);
      return result;
    }
    return {
      id,
      kind: "petal",
      grid: [28, 72],
      give: 1,
      cup: 0.15,
      words: [6, 10],
      along: true,
      delay,
      color: petalColor(version, id),
      position(u, v, open) {
        const spread = smooth(open);
        const [r, y, a] = middle(v, open, spread);
        const half = Math.min(
          width * pow(sin(PI * pow(v * 0.98 + 0.01, 0.72)), 0.75),
          r * Math.tan((24 * PI) / 180),
        );
        const N = [-cos(a) * R[0], sin(a), -cos(a) * R[2]];
        const lift = half * (0.4 * u * u + 0.05 * sin(u * 5 + phase + v * 9) * spread);
        const flat = [0, 1, 2].map((i) => [r * R[i], y, r * R[i]][i] + S[i] * u * half + N[i] * lift);
        const around = angle + u * (PI / 6) * 1.12;
        const wrapped = Math.max(r, 0.004) * (inner ? 0.9 : 1);
        const closed = [wrapped * sin(around), y, wrapped * cos(around)];
        const flatten = smooth((open - 0.05) / 0.6);
        return closed.map((c, i) => mix(c, flat[i], flatten));
      },
    };
  }

  const length = 1.5;
  const thick = 0.036;
  const sway = (v) => 0.05 * sin(PI * v) * (1 - 0.3 * v);
  function stem(id) {
    const [low, high] = [hex("#4f7d34"), hex("#76a64c")];
    return {
      id,
      kind: "stem",
      grid: [20, 48],
      words: [8, 5],
      along: true,
      delay: 0,
      color: (u, v) => blend(low, high, v),
      position(u, v) {
        const r = thick * (1.05 - 0.1 * v + 0.3 * pow(v, 24));
        const a = PI * u + 2.6 * v;
        return [sway(v) + r * sin(a), (v - 1) * length, r * cos(a)];
      },
    };
  }

  function leaf(id, at, angle, size) {
    const [low, high] = [hex("#3f7a34"), hex("#7ab458")];
    const R = [sin(angle), 0, cos(angle)];
    const S = [cos(angle), 0, -sin(angle)];
    return {
      id,
      kind: "leaf",
      at,
      grid: [6, 16],
      words: [2, 2],
      along: true,
      delay: 0,
      color: (u, v) => blend(low, high, clamp(0.2 + 0.6 * v + 0.2 * abs(u))),
      position(u, v) {
        const half = 0.054 * size * pow(sin(PI * pow(v * 0.97 + 0.015, 0.7)), 0.8);
        const out = thick * 0.8 + size * (0.5 * v + 0.35 * v * v);
        const up = size * (0.85 * v - 0.3 * v * v);
        const fold = abs(u) * half * 0.35;
        const base = [sway(at), (at - 1) * length, 0];
        return [0, 1, 2].map((i) => base[i] + R[i] * out + S[i] * u * half + (i === 1 ? up + fold : 0));
      },
    };
  }

  function thread(id, angle, spread, height, droop, thickness, colors) {
    const [stalk, end] = colors.map(hex);
    const R = [sin(angle), 0, cos(angle)];
    return {
      id,
      kind: "center",
      grid: [8, 16],
      words: [1, 5],
      delay: 0.2,
      color: (u, v) => (v > 0.86 ? end : stalk),
      position(u, v, open) {
        const out = (0.012 + spread * pow(v, 1.15)) * mix(0.15, 1, smooth(open));
        const y = 0.02 + height * mix(0.85, 1, open) * v - droop * open * pow(v, 3);
        const r = thickness * (v > 0.86 ? 2.6 : 1) * (v === 1 ? 0.3 : 1);
        const a = PI * u;
        return [R[0] * out + r * sin(a), y + 0.4 * r * cos(a) * (v > 0.86), R[2] * out + r * cos(a)];
      },
    };
  }

  function parts(name) {
    const version = versions[name] ?? versions.stargazer;
    const list = [];
    for (let i = 0; i < 6; i++) {
      const inner = i % 2 === 1;
      const angle = (i * tau) / 6 + 0.05 * (random(i + 3) - 0.5);
      list.push(petal(version, { id: i, angle, inner, delay: inner ? 0.12 : 0 }));
    }
    list.push(stem(20));
    for (let k = 0; k < 8; k++) list.push(leaf(21 + k, 0.14 + 0.085 * k, k * 2.4 + 0.5, 0.3 - 0.018 * k));
    list.push(thread(30, 0.4, 0.03, 0.5, 0.02, 0.016, [version.pistil, version.pistil]));
    for (let i = 0; i < 6; i++)
      list.push(thread(31 + i, (i * tau) / 6 + PI / 6, 0.26, 0.44, 0.08, 0.008, [version.filament, version.anther]));
    return list;
  }

  return { versions, parts, length, thick, lean: 0.7 };
})();
