const wrap = (() => {
  const { tau, clamp, smooth, mix, hex } = math;
  const { sin, cos, abs, PI } = Math;
  const waist = { y: -1.47, r: 0.26 };
  const front = 5.99;
  const message = ["I will always love you", "I will always", "love you", "I will", "always"];

  const profiles = new Map();
  function profile(distance) {
    const key = distance.toFixed(4);
    if (profiles.has(key)) return profiles.get(key);
    const steps = 24;
    let [out, up] = [0, 0];
    for (let i = 0; i < steps; i++) {
      const s = ((i + 0.5) / steps) * distance;
      const slope = mix(0.93, 0.8, smooth(s / 1.8));
      out += (cos(slope) * distance) / steps;
      up += (sin(slope) * distance) / steps;
    }
    profiles.set(key, [out, up]);
    return [out, up];
  }

  function sheet(id, angle, { half, dip, corner, inset, when, words, color }) {
    return {
      id,
      kind: "paper",
      grid: [60, 24],
      words,
      along: true,
      delay: 0,
      after: 8,
      when,
      rim: dip / corner,
      crowd: 3,
      color,
      position(u, v) {
        const a = angle + u * half;
        const edge = mix(dip, corner, (1 - abs(u)) ** 1.15);
        const [out, up] = profile(v * edge);
        const fold = 0.02 * sin(u * 9 + id) * smooth(v * 3) + 0.012 * sin(u * 23 + id) * (1 - v);
        const r = waist.r + out - inset + 0.022 * u + fold;
        return [r * sin(a), waist.y + up, r * cos(a)];
      },
    };
  }

  function skirt(id, angle, color) {
    return {
      id,
      kind: "paper",
      grid: [36, 12],
      words: [2, 14],
      along: true,
      delay: 0,
      after: 8,
      when: [8.2, 10.4],
      crowd: 3,
      color,
      position(u, v) {
        const a = angle + u * 1.2;
        const low = 1 - v;
        const reach = 0.42 + 0.13 * (1 - abs(u));
        const pleat = 0.022 * sin(u * 12 + id) * low;
        const r = waist.r + 0.2 * low ** 1.3 + 0.018 * u + pleat;
        return [r * sin(a), waist.y - reach * low, r * cos(a)];
      },
    };
  }

  const cream = [hex("#fff3d6"), hex("#dcc08a")];
  const silk = (t) => cream[0].map((c, i) => mix(c, cream[1][i], clamp(t)));

  function tied([x, y, z]) {
    const out = waist.r + 0.045 + z;
    return [out * sin(front) + x * cos(front), waist.y + y, out * cos(front) - x * sin(front)];
  }

  function ribbon(id, name, words, says, grid, when, folds, shape, shade = () => 0.2) {
    return {
      id,
      name,
      kind: "ribbon",
      grid,
      words,
      says,
      crowd: 12,
      along: name !== "band" && name !== "knot",
      delay: 0,
      after: 8,
      when,
      folds,
      color: (u, v) => silk(shade(u, v)),
      position: shape,
    };
  }

  function band(id, side) {
    return ribbon(id, "band", [2, 2], [2, 2, 1, 1], [24, 2], [16.4, 17.6], [16.4, 17.6], (u, v) => {
      const a = front + (side * PI) / 2 + (u * PI) / 2;
      const y = 0.02 - 0.21 * (1 - v);
      const r = waist.r + 0.04 + 0.42 * Math.max(0, -y);
      return [r * sin(a), waist.y + y, r * cos(a)];
    });
  }

  const past = (s, hidden) => hidden * smooth(s / 0.06) + (1 - hidden) * s;
  function round(v) {
    const s = 1 - abs(1 - 2 * v);
    const t = Math.acos(1 - 2 * past(s, 0.24)) / tau;
    return v < 0.5 ? t : 1 - t;
  }

  function loop(id, side) {
    const along = (v) => round(side > 0 ? v : 1 - v);
    return ribbon(
      id,
      "loop",
      [2, 1],
      side > 0 ? [2] : [3],
      [4, 64],
      [17.2, 18.4],
      [18, 19.6],
      (u, v, open) => {
        const t = along(v);
        const size = mix(0.35, 1, open);
        const out = (1 - cos(tau * t)) / 2;
        const half = (0.045 + 0.105 * sin(PI * 0.8 * out)) * size;
        const lift = 0.3 * out - 0.1 * out * out - 0.05 * (1 - cos(PI * t)) * out;
        return tied([side * 0.46 * out * size, lift * size - u * half, 0.03 + 0.11 * sin(tau * t) * size]);
      },
      (u, v) => 0.15 + 0.7 * smooth((along(v) - 0.45) / 0.2),
    );
  }

  function tail(id, side) {
    return ribbon(id, "tail", [1, 1], side > 0 ? [2] : [1], [4, 32], [17.4, 18.8], [18, 20], (u, along, open) => {
      const v = past(along, 0.13);
      const long = 0.58 * mix(0.5, 1, open) * (1 + 0.1 * u * side);
      const half = 0.06 + 0.015 * v;
      return tied([
        side * (0.02 + 0.2 * v ** 0.9 + 0.025 * sin(v * 6)) - u * half,
        -long * v,
        0.05 + 0.2 * v + 0.02 * sin(v * 7 + side),
      ]);
    });
  }

  function knot(id) {
    return ribbon(id, "knot", [1, 1], [4], [10, 6], [18, 18.8], [18, 18.8], (u, v) =>
      tied([0.1 * u, (v - 0.5) * 0.16, 0.11 + 0.035 * (cos((u * PI) / 2) + sin(PI * v) - 1)]),
    );
  }

  function parts() {
    const ruby = hex("#e0203f");
    const [wine, blush] = [hex("#a3123a"), hex("#ffc2cb")];
    const rows = 20;
    const stripes = (u) => (Math.floor(((1 - u) / 2) * rows * 0.9999) % 2 ? wine : blush);
    const four = (build) => [0, 1, 2, 3].map((k) => build(k, tau / 8 + (k * tau) / 4));
    return [
      ...four((k, a) =>
        sheet(2000 + k, a + 0.26, {
          half: 0.98,
          dip: 1.34,
          corner: 2.05,
          inset: 0.05,
          when: [10, 16],
          words: [5, rows],
          color: stripes,
        }),
      ),
      ...four((k, a) =>
        sheet(2010 + k, a, {
          half: 0.98,
          dip: 1.2,
          corner: 1.88,
          inset: 0,
          when: [10.5, 16],
          words: [5, 17],
          color: () => ruby,
        }),
      ),
      ...[0, 1, 2].map((k) => skirt(2020 + k, 0.5 + (k * tau) / 3, () => ruby)),
      band(2030, 1),
      band(2031, -1),
      loop(2032, 1),
      loop(2033, -1),
      tail(2034, 1),
      tail(2035, -1),
      knot(2036),
    ];
  }
  const room = (y) => waist.r - 0.12 + 0.72 * Math.max(0, y - waist.y);
  return { parts, room, message };
})();
