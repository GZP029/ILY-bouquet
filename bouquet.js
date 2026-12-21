const bouquet = (() => {
  const { tau } = math;
  const { sin, cos } = Math;
  const kinds = { tulip, lily, hydrangea };
  const length = 1.5;

  const blooms = { tulip: 0.75, lily: 1, hydrangea: 1 };

  const slots = [
    ["lily", 0, 0, 0.86, 0.52],
    ["hydrangea", 5.5, 0.33, 0.8, 0.28],
    ["lily", 4.71, 0.54, 0.8, 0.34],
    ["tulip", 3.94, 0.33, 0.88, 0.2],
    ["tulip", 3.14, 0.54, 0.84, 0.2],
    ["hydrangea", 2.37, 0.33, 0.8, 0.28],
    ["lily", 1.57, 0.54, 0.8, 0.34],
    ["tulip", 0.8, 0.33, 0.88, 0.2],
    ["hydrangea", 0, 0.54, 0.78, 0.32],
  ];

  function shuffle(list, random) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function placer(toward, lean, size, longer, turn, foot) {
    const d = [sin(toward), cos(toward)];
    return ([x, y, z]) => {
      const tx = x * cos(turn) + z * sin(turn);
      const tz = z * cos(turn) - x * sin(turn);
      const up = (y + length) * size + longer * Math.min(1, Math.max(0, (y + length) / length));
      const along = (tx * d[0] + tz * d[1]) * size;
      const side = (tx * d[1] - tz * d[0]) * size;
      const rise = up * cos(lean) - along * sin(lean);
      const out = along * cos(lean) + up * sin(lean);
      return [
        foot[0] + out * d[0] + side * d[1],
        -length + rise,
        foot[1] + out * d[1] - side * d[0],
      ];
    };
  }

  function tuck([x, y, z]) {
    const squeeze = Math.min(1, wrap.room(y) / (Math.hypot(x, z) || 1));
    return [x * squeeze, y, z * squeeze];
  }

  function parts(name, random = Math.random) {
    const order = Object.fromEntries(Object.keys(kinds).map((k) => [k, shuffle(Object.keys(kinds[k].versions), random)]));
    const used = { tulip: 0, lily: 0, hydrangea: 0 };
    const flowers = slots.flatMap(([type, toward, lean, size, longer], flower) => {
      const version = order[type][used[type]++];
      const turn = random() * tau;
      const foot = [0.05 * cos(toward), 0.05 * sin(toward)];
      const place = placer(toward, lean, size, longer, turn, foot);
      const bloom = blooms[type];
      return kinds[type].parts(version).map((part) => ({
        ...part,
        id: part.id + 200 * flower,
        flower,
        type,
        version,
        position: (u, v, open) => {
          const own = part.position(u, v, open);
          const head = part.kind === "petal" || part.kind === "center";
          const point = place(head ? own.map((c) => c * bloom) : own);
          return part.kind === "leaf" ? tuck(point) : point;
        },
      }));
    });
    return [...flowers, ...wrap.parts()];
  }

  const versions = { mixed: {} };
  const toward = slots.map((slot) => slot[1]);
  return { versions, parts, length, toward, lean: 0.5, frame: { zoom: 0.83, focus: -0.64, wide: 1.55 }, reach: 1.6 };
})();
