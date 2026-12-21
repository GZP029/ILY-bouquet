const swarm = (() => {
  const { clamp, mix, random } = math;

  const phrase = ({ id, says, words }, row, col, count) =>
    says ? count + says[(row * words[0] + col) % says.length] : (id * 71 + row * 37 + col * 29) % count;
  const reach = ({ rim = 1 }, u) => mix(rim, 1, (1 - Math.abs(u)) ** 1.15);
  const landing = (height, index) => 0.04 + 0.8 * height + 0.14 * (((index * 53) % 97) / 97);

  function hub(stem, height) {
    if (!stem) return [0, 0];
    const [low, high] = [stem.position(0, 0, 1)[1], stem.position(0, 1, 1)[1]];
    const [x, , z] = stem.position(0, clamp((height - low) / (high - low)), 1);
    return [x, z];
  }

  function cells(part, open, count) {
    const [cols, rows] = part.words;
    const list = [];
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const across = (col + 0.5) / cols;
        const rise = (row + 0.5) / rows;
        const u = part.along ? 1 - 2 * rise : 2 * across - 1;
        const v = part.along ? across : rise;
        const du = part.along ? 1 / rows : 1 / cols;
        const dv = part.along ? 0.5 / cols : 0.5 / rows;
        const half = (a, b) => b.map((c, i) => (c - a[i]) / 2);
        const side = half(part.position(u - du, v, open), part.position(u + du, v, open));
        const climb = half(part.position(u, v - dv, open), part.position(u, v + dv, open));
        const index = phrase(part, row, col, count);
        list.push({
          u,
          v,
          index,
          order: landing(v * reach(part, u), index),
          target: part.position(u, v, open),
          right: part.along ? climb : side,
          up: part.along ? side.map((c) => -c) : climb,
          normal: [
            side[1] * climb[2] - side[2] * climb[1],
            side[2] * climb[0] - side[0] * climb[2],
            side[0] * climb[1] - side[1] * climb[0],
          ],
          along: !!part.along,
          color: part.color(u, v),
        });
      }
    return list;
  }

  function flights(parts, windowOf, count, limit = Infinity) {
    const list = [];
    const stems = new Map(parts.filter((p) => p.kind === "stem" && p.flower != null).map((p) => [p.flower, p]));
    parts.forEach((part, at) => {
      const [from, to] = windowOf(part);
      const wraps = part.after != null;
      for (const cell of cells(part, 0, count)) {
        const arrive = mix(from, to, cell.order);
        const flight = {
          ...cell,
          part: at,
          arrive,
          wraps,
          hub: hub(stems.get(part.flower), cell.target[1]),
          petal: part.kind === "petal",
        };
        for (let copy = 0; copy < (part.crowd || 1); copy++) {
          const seed = random(list.length + 900);
          list.push({ ...flight, seed, copy, depart: Math.max(0, arrive - (wraps ? 2.4 + 2.4 * seed : 3 + 3.5 * seed)) });
        }
      }
    });
    return [false, true].flatMap((wraps) => {
      const group = list.filter((f) => f.wraps === wraps);
      if (group.length <= limit) return group;
      const step = group.length / limit;
      return Array.from({ length: limit }, (_, i) => group[Math.floor(i * step)]);
    });
  }
  return { flights, cells };
})();
