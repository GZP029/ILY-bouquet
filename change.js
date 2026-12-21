const change = (() => {
  const { clamp, mix, random } = math;

  const appears = {
    grass: [4, 10.5],
    flowers: [7.5, 16],
    ocean: [10.5, 16.5],
    moon: [15, 18],
    sky: [15.5, 20],
    fireflies: [16, 20],
  };
  const done = 20;
  const reveal = (group, time) => clamp((time - appears[group][0]) / (appears[group][1] - appears[group][0]));
  const lands = ({ group, when }) => mix(...appears[group], (when + 0.08) / 1.16);

  function leaving(part) {
    if (part.kind === "ribbon") return [0.6, 3.4];
    if (part.kind === "paper") return [2.2, 6.6];
    const start = 4.6 + 0.8 * (8 - (part.flower ?? 0));
    return part.kind === "stem" || part.kind === "leaf" ? [start + 0.6, start + 3.8] : [start, start + 3.2];
  }
  const bare = 4.6 + 0.8 * 8 + 3.8;

  const calm = 2;
  const left = (part, time, span) => {
    const [from, to] = leaving(part);
    return (span + calm) * (1 - clamp((time - from) / (to - from)));
  };
  const departs = (part, order, span) => {
    const [from, to] = leaving(part);
    return to - ((to - from) * span * order) / (span + calm);
  };

  const shares = { grass: 1500, flowers: 2700, ocean: 1000, moon: 450, sky: 350 };
  const soonest = 1.6;

  function gone(list, time) {
    let [low, high] = [0, list.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (list[middle].depart < time) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  function flights(parts, items, count) {
    const sources = { green: [], paper: [], petal: [], blue: [], ribbon: [] };
    const pool = { stem: "green", leaf: "green", paper: "paper", ribbon: "ribbon" };
    parts.forEach((part, at) => {
      const [from, to] = scene.window(part);
      const kind = pool[part.kind] ?? "petal";
      for (const cell of swarm.cells(part, 1, count)) {
        const source = { ...cell, part: at, depart: departs(part, cell.order, to - from) };
        sources[kind].push(source);
        if (kind === "petal" && source.color[2] > source.color[0] + 0.08) sources.blue.push(source);
      }
    });
    if (!sources.blue.length) sources.blue = sources.petal;
    for (const list of Object.values(sources)) list.sort((a, b) => a.depart - b.depart);
    const { green, paper, petal, blue, ribbon } = sources;
    const pools = { grass: [paper, green], flowers: [petal], ocean: [blue], moon: [ribbon], sky: [ribbon] };
    const trips = [];
    const used = new Set();
    let dice = 1;
    for (const [group, share] of Object.entries(shares)) {
      const all = items.filter((i) => i.group === group);
      const step = Math.max(1, all.length / share);
      for (let n = 0; n < all.length; n += step) {
        const item = all[Math.floor(n)];
        const land = lands(item);
        const ready = pools[group].map((list) => [list, gone(list, land - soonest)]).filter(([, free]) => free);
        if (!ready.length) continue;
        const [list, free] = ready[Math.floor(random(dice++) * ready.length)];
        let best = null;
        let least = Infinity;
        for (let k = 0; k < (group === "flowers" ? 14 : 1); k++) {
          const word = list[Math.floor(random(dice++) * free)];
          const far = Math.hypot(...word.color.map((c, i) => c - item.color[i]));
          if (far < least) [best, least] = [word, far];
        }
        trips.push({ ...best, item, land, seed: random(dice++), copy: used.has(best) });
        used.add(best);
      }
    }
    return trips;
  }

  return { flights, leaving, left, reveal, done, bare };
})();
