const hydrangea = (() => {
  const { tau, clamp, smooth, mix, random, hex } = math;
  const { sin, cos, pow, abs, acos, PI } = Math;

  const versions = {
    picotee: {
      colors: ["#fbeef3", "#f8e4ec"], pale: "#fffafc", paleShare: 0, edge: "#e02c6c", rim: 0.5,
      heart: "#f3dde4", core: "#8f5a68", double: true,
    },
    violet: {
      colors: ["#6b5fe0", "#7f6cf0", "#8e62e6", "#b23aa6", "#c04cb4"], pale: "#e6d8f2", paleShare: 0.04,
      edge: "#9a8af4", rim: 0.2, heart: "#eef2f6", core: "#3e2f6e", double: false,
    },
    ocean: {
      colors: ["#3a7ad6", "#4a8ae0", "#5c9ae6", "#3270cc"], pale: "#eef3f8", paleShare: 0.13,
      edge: "#7fb0ee", rim: 0.25, heart: "#dfeaf6", core: "#28507e", double: false,
    },
  };

  const blend = (a, b, t) => a.map((c, i) => clamp(mix(c, b[i], t)));
  const add = (a, b, k = 1) => a.map((c, i) => c + b[i] * k);
  const unit = (a) => {
    const l = Math.hypot(...a) || 1;
    return a.map((c) => c / l);
  };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  const middle = [0, 0.34, 0];
  const ball = 0.36;
  const dome = 0.4;
  const reach = (105 * PI) / 180;
  const count = 100;

  function core(version) {
    const [dark, light] = [hex(version.core), hex("#5d8a3e")];
    return {
      id: 30,
      kind: "center",
      grid: [24, 16],
      words: [10, 6],
      delay: 0,
      color: (u, v) => blend(light, dark, smooth(v * 1.6)),
      position(u, v) {
        const polar = PI * (0.02 + 0.96 * (1 - v));
        const a = PI * u;
        return add(middle, [sin(polar) * sin(a), cos(polar), sin(polar) * cos(a)], ball);
      },
    };
  }

  const lobe = (a) => 0.55 + 0.45 * pow(abs(cos(2 * a)), 0.6);
  const outline = (a, double) => (double ? Math.max(lobe(a), 0.78 * lobe(a + PI / 4)) : lobe(a));

  function floret(version, k) {
    const id = 40 + k;
    const polar = acos(1 - (1 - cos(reach)) * ((k + 0.5) / count));
    const around = k * 2.39996;
    const n = [sin(polar) * sin(around), cos(polar), sin(polar) * cos(around)];
    const side = unit(cross(abs(n[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0], n));
    const across = cross(n, side);
    const turn = random(id + 3) * tau;
    const lift = 0.012 * random(id + 5);
    const size = 0.087 * (0.9 + 0.2 * random(id + 9));
    const center = add(middle, n, dome + lift);
    const low = polar / reach;
    const pale = random(id + 7) < version.paleShare;
    const tone = hex(version.colors[Math.floor(random(id + 11) * version.colors.length)]);
    const body = pale ? hex(version.pale) : tone;
    const [edge, heart] = [hex(version.edge), hex(version.heart)];
    return {
      id,
      kind: "petal",
      grid: [32, 4],
      words: [4, 1],
      give: 0.07,
      cup: 0.1,
      delay: 0.3 * (1 - low),
      when: [8.6 + 2.4 * (1 - low), 10.2 + 2.4 * (1 - low)],
      color(u, v) {
        let color = blend(heart, body, smooth((v - 0.08) / 0.2));
        color = blend(color, pale ? blend(body, edge, 0.35) : edge, smooth((v - 1 + version.rim) / version.rim));
        return color;
      },
      position(u, v, open) {
        const a = PI * u + turn;
        const grown = mix(0.3, 1, open);
        const d = size * grown * (0.12 + 0.88 * v) * outline(a, version.double);
        const h = (1 - open) * 0.02 * pow(v, 1.5) + open * 0.008 * v * v;
        return add(add(add(center, side, d * cos(a)), across, d * sin(a)), n, h);
      },
    };
  }

  const length = 1.5;
  const thick = 0.042;
  const sway = (v) => 0.06 * sin(PI * v) * (1 - 0.3 * v);
  function stem(id) {
    const [low, high] = [hex("#5a7f36"), hex("#7a9c48")];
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
    const [low, high] = [hex("#2f6a2c"), hex("#5e9a44")];
    const R = [sin(angle), 0, cos(angle)];
    const S = [cos(angle), 0, -sin(angle)];
    return {
      id,
      kind: "leaf",
      at,
      grid: [10, 24],
      words: [3, 3],
      along: true,
      delay: 0,
      color: (u, v) => blend(low, high, clamp(0.3 + 0.4 * v + 0.3 * abs(u))),
      position(u, v) {
        const teeth = 1 + 0.06 * sin(v * 46);
        const half = 0.3 * size * pow(sin(PI * pow(v * 0.96 + 0.02, 0.8)), 0.7) * teeth;
        const out = thick * 0.8 + size * v;
        const up = size * (0.4 * v - 0.35 * v * v);
        const fold = abs(u) * half * 0.25;
        const base = [sway(at), (at - 1) * length, 0];
        return [0, 1, 2].map((i) => base[i] + R[i] * out + S[i] * u * half + (i === 1 ? up + fold : 0));
      },
    };
  }

  function parts(name) {
    const version = versions[name] ?? versions.picotee;
    const list = [];
    for (let k = 0; k < count; k++) list.push(floret(version, k));
    list.push(core(version), stem(20));
    [
      [0.3, 0.4, 0.3],
      [0.55, 0.4 + PI / 2, 0.27],
      [0.78, 0.4, 0.22],
    ].forEach(([at, angle, size], i) => {
      list.push(leaf(21 + 2 * i, at, angle, size), leaf(22 + 2 * i, at, angle + PI, size));
    });
    return list;
  }

  return { versions, parts, length, thick, lean: 0.5 };
})();
