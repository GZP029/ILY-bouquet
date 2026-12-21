const scene = (() => {
  const { tau, clamp, smooth, mix, spring } = math;
  const growth = [2.2, 9.5];
  const leaves = [4.5, 10];
  const bloom = [13, 20];
  const turning = [2, 5];
  const pullback = [7.4, 13.5];
  const during = ([from, to], time) => clamp((time - from) / (to - from));
  const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);

  const pace = 2.2;
  const gap = 5;
  const begins = (n) => growth[0] + gap * n;
  const own = (part, time) => (part.flower == null ? time : growth[0] + (time - begins(part.flower)) * pace);
  const shared = (part, time) => (part.flower == null ? time : begins(part.flower) + (time - growth[0]) / pace);

  function planned(part) {
    if (part.when) return part.when;
    if (part.kind === "stem") return growth;
    if (part.kind === "leaf" && part.at != null) {
      const start = mix(...growth, 0.04 + 0.8 * part.at + 0.14) + 0.3;
      return [start, start + 1.6];
    }
    if (part.kind === "leaf") return leaves;
    if (part.kind === "center") return [8, 10.5];
    const start = 7.2 + 1.8 * (part.give ?? 1);
    return [start, start + 4];
  }

  const window = (part) =>
    part.after == null
      ? planned(part).map((time) => shared(part, time))
      : part.when.map((time) => begins(part.after) + time);

  function gather([from, to], time) {
    const t = during([from, to], time);
    return (to - from) * (t ** 3 - t ** 4 / 2) + Math.max(0, time - to);
  }

  const spinAt = (time) => (tau / 24) * gather(turning, time);

  function create(brush, parts, flower = tulip, { still = false } = {}) {
    const petals = parts.filter((p) => p.kind === "petal");
    const opening = Math.min(...parts.map((p) => shared(p, bloom[0])));
    const ready = Math.max(...parts.map((p) => shared(p, bloom[1])));
    const stems = parts.filter((p) => p.kind === "stem" && p.flower != null);
    const slowest = Math.max(...parts.map((p) => p.delay));
    const stretch = 6;
    const springs = new Map(petals.map((p) => [p.id, [0, 1].map(() => ({ x: 0, v: 0 }))]));
    const glow = { x: 0, v: 0 };
    let touching = false;
    let now = null;
    const view = {
      spin: 0,
      lean: 0.35,
      scale: 1,
      origin: [0, 0],
      time: -1,
      undone: null,
      mist: 0.55,
      built: (part) => {
        const [from, to] = window(part);
        const since = view.time - from;
        return [view.undone === null ? since : Math.min(since, change.left(part, view.undone, to - from)), to - from];
      },
      pointer: [0, 0],
      glow: 0,
      open: (part) => {
        if (part.folds) return smoother(during(part.folds, view.time - begins(part.after)));
        const from = bloom[0] + part.delay * stretch;
        return now === null ? 0 : smooth((own(part, now) - from) / (bloom[1] - bloom[0] - slowest * stretch));
      },
      bend: (part) => springs.get(part.id).map((s) => s.x),
    };

    let full = { w: 1, h: 1, scale: 1 };
    function layout(w, h) {
      const fit = (w * 0.45) / ((flower.frame && flower.frame.wide) || 0.7);
      full = { w, h, scale: Math.min(h * 0.345 * zoom, w * 0.62 * zoom, fit) };
      film(view.time);
    }

    const { length } = flower;
    const tilt = flower.lean ?? 0.35;
    const { zoom, focus: rest } = flower.frame ?? { zoom: 1, focus: -0.2 };
    function film(time) {
      if (stems.length) return visit(time);
      const { w, h, scale } = full;
      const pull = smoother(during(pullback, time));
      const b = during(growth, time);
      const tip = (b - (1 - Math.exp(-12 * b)) / 12 - 1) * length;
      const breath = still ? 0 : smooth((time - bloom[1]) / 6);
      view.lean = mix(0.1, tilt, pull) + 0.05 * breath * Math.sin((time - bloom[1]) * 0.3);
      view.scale = scale * 2.1 ** (1 - pull) * (1 + 0.02 * breath * Math.sin((time - bloom[1]) * 0.23));
      const focus = mix(tip, rest, pull);
      const line = h * mix(0.54, 0.5, pull);
      view.origin = [w / 2, line + view.scale * focus * Math.cos(view.lean)];
    }

    const last = stems.length - 1;
    const crowns = stems.map((stem) => {
      const [x, y, z] = stem.position(0, 1, 1);
      return { stem, top: [x, y + 0.55, z] };
    });
    const reveal = [begins(last) + 4.8, begins(last) + 11.6];
    function shot(stem, time) {
      const local = own(stem, time);
      const b = during(growth, local);
      const tip = stem.position(0, b - (1 - Math.exp(-12 * b)) / 12, 1);
      const [top, below] = [1, 0.9].map((v) => stem.position(0, v, 1));
      const up = top.map((c, i) => c - below[i]);
      const head = top.map((c, i) => c + (0.18 * up[i]) / Math.hypot(...up));
      const pull = smoother(during(pullback, local));
      return {
        point: tip.map((c, i) => mix(c, head[i], pull)),
        near: mix(1.65, 1.4, pull),
        lean: mix(0.12, 0.3, pull),
        line: mix(0.56, 0.5, pull),
      };
    }
    const blend = (a, b, t, dip = 0.12) => ({
      point: a.point.map((c, i) => mix(c, b.point[i], t)),
      near: a.near ** (1 - t) * b.near ** t * (1 - dip * Math.sin(Math.PI * t)),
      lean: mix(a.lean, b.lean, t),
      line: mix(a.line, b.line, t),
    });
    function visit(time) {
      const { w, h, scale } = full;
      let shown = shot(stems[0], time);
      for (let n = 1; n <= last; n++) {
        const t = smoother(during([begins(n) + 0.8, begins(n) + 3.8], time));
        if (t > 0) shown = blend(shown, shot(stems[n], time), t);
      }
      const whole = { point: [0, rest, 0], near: 1, lean: tilt, line: 0.5 };
      shown = blend(shown, whole, smoother(during(reveal, time)), 0);
      const breath = still ? 0 : smooth((time - ready) / 6);
      view.lean = shown.lean + 0.05 * breath * Math.sin((time - ready) * 0.3);
      view.scale = scale * shown.near * (1 + 0.02 * breath * Math.sin((time - ready) * 0.23));
      const [c, s] = [Math.cos(view.spin), Math.sin(view.spin)];
      const rise = ([x, y, z]) => y * Math.cos(view.lean) - (z * c - x * s) * Math.sin(view.lean);
      const [x, , z] = shown.point;
      const point = rise(shown.point);
      const above = Math.max(
        ...crowns.map(({ stem, top }) => smooth((own(stem, time) - 9) / 6) * (rise(top) - point)),
      );
      const [edge, lowest] = [0.03, Math.max(0.64, shown.line)];
      view.scale = Math.min(view.scale, ((lowest - edge) * h) / Math.max(above, 0.01));
      const line = Math.max(shown.line, edge + (above * view.scale) / h);
      view.origin = [w / 2 - view.scale * (x * c + z * s), h * line + view.scale * point];
    }

    const papers = parts.filter((p) => p.kind === "paper").map(window);
    const papered = [Math.min(...papers.map((w) => w[0])), Math.max(...papers.map((w) => w[1]))];
    function turnAt(time) {
      if (!stems.length) return spinAt(time);
      const slow = Math.PI / 4 / gap;
      const fast = tau / 24;
      const facing = begins(1) + 3.5;
      const extra = papers.length
        ? gather([papered[0], papered[0] + 2.4], time) - gather([papered[1] - 0.8, papered[1] + 2.4], time)
        : 0;
      return -flower.toward[1] + slow * (time - facing) + (fast - slow) * gather(reveal, time) + 1.5 * fast * extra;
    }

    function update(time, dt = 0) {
      now = time;
      const t = time ?? 0;
      view.time = time ?? -1;
      turn(dt, t >= ready);
      view.spin = (still ? resting : turnAt(t)) + twist.x;
      film(view.time);
      if (t >= ready) react(dt);
    }

    const twist = { x: 0, v: 0 };
    let held = false;
    let moved = 0;
    function turn(dt, open) {
      if (!dt) return;
      if (held && open) {
        const step = (moved / view.scale) * 1.5;
        twist.x += step;
        twist.v = mix(twist.v, step / dt, 0.6);
      } else {
        twist.x += twist.v * dt;
        twist.v *= Math.exp(-2.5 * dt);
        if (Math.abs(twist.v) < 1e-4) twist.v = 0;
      }
      moved = 0;
    }
    const grab = () => ((held = true), (moved = 0), (twist.v = 0));
    const drag = (dx) => held && (moved += dx);
    const letGo = () => (held = false);

    const touchPoints = new Map(
      petals.map((p) => [
        p.id,
        [0, -0.6, 0.6].flatMap((u) => [0.6, 0.35, 0.88].map((v) => p.position(u, v, 1))),
      ]),
    );

    function react(dt) {
      spring(glow, touching ? 1 : 0, dt);
      view.glow = glow.x;
      const [hx, hy] = brush.project([0, 0.35, 0], view);
      const away = Math.hypot(hx - view.pointer[0], hy - view.pointer[1]) > ((flower.reach ?? 0.8) + 0.45) * view.scale;
      if (!touching || away) {
        for (const pair of springs.values())
          for (const s of pair) if (Math.abs(s.x) > 1e-4 || Math.abs(s.v) > 1e-4) spring(s, 0, dt);
        return;
      }
      for (const petal of petals) {
        const points = touchPoints.get(petal.id);
        const away = points.map((point) => {
          const [x, y] = brush.project(point, view);
          return [x - view.pointer[0], y - view.pointer[1]];
        });
        const [dx, dy] = away[0];
        const far = Math.hypot(dx, dy) || 1;
        const near = Math.min(...away.map((d) => Math.hypot(...d)));
        const [x, , z] = points[0];
        const facing = (z * Math.cos(view.spin) - x * Math.sin(view.spin)) / Math.hypot(x, z);
        const room = petal.give * mix(0.25, 1, smooth(facing + 0.5));
        const strength = room * smooth(1 - near / (0.45 * view.scale));
        const [across, down] = springs.get(petal.id);
        spring(across, (dx / far) * strength, dt);
        spring(down, (dy / far) * strength, dt);
      }
    }

    function pointer(x, y) {
      touching = true;
      view.pointer = [x, y];
    }

    function release() {
      touching = false;
    }

    function state() {
      const phase = now === null ? "waiting" : now < opening ? "growing" : now < ready ? "blooming" : "alive";
      const open = petals.reduce((sum, p) => sum + view.open(p), 0) / petals.length;
      const bend = Math.max(...petals.map((p) => Math.hypot(...view.bend(p))));
      return { phase, grow: during(growth, view.time), open, spin: view.spin, bend, glow: view.glow };
    }

    const settled =
      1 + Math.max(ready, stems.length ? reveal[1] : 0, ...parts.map((p) => (p.folds ? begins(p.after) + p.folds[1] : 0)));
    const resting = stems.length ? turnAt(Math.max(...parts.map((p) => window(p)[1]))) : 0;

    const foot = () => brush.project([0, -length, 0], view);

    return { layout, update, draw: (over) => brush.draw(view, over), state, foot, pointer, release, grab, drag, letGo, view, settled };
  }
  return { create, window };
})();
