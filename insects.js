const insects = (() => {
  const { tau, clamp, smooth, mix, hex } = math;
  const { glyphs } = ascii;
  const { colorings } = creatures;
  const { sin, cos, hypot } = Math;

  const add = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => {
    const l = hypot(...a) || 1;
    return a.map((c) => c / l);
  };

  const spun = ([x, y, z], spin) => [x * cos(spin) + z * sin(spin), y, z * cos(spin) - x * sin(spin)];
  const leaned = ([x, y, z], lean) => [x, y * cos(lean) - z * sin(lean), y * sin(lean) + z * cos(lean)];
  const seen = (p, spin, lean) => leaned(spun(p, spin), lean);

  function slope(n) {
    const z = Math.max(0.55, n[2]);
    return [-n[0] / z, -n[1] / z];
  }

  const looks = 24;
  const reach = 0.2;

  function seats(parts, lean = 0.5) {
    const cloud = [];
    const found = new Map();
    const steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);
    for (const part of parts) {
      if (part.kind === "stem" || part.kind === "ribbon") continue;
      const floret = part.type === "hydrangea" && part.kind === "petal";
      const [cols, rows] = floret ? [4, 2] : part.kind === "paper" ? [30, 20] : [8, 10];
      for (const u of steps(cols)) for (const v of steps(rows)) cloud.push([...part.position(2 * u - 1, v, 1), part.flower]);
      if (part.kind !== "petal") continue;
      if (!found.has(part.flower)) found.set(part.flower, []);
      const heights = part.type === "lily" ? [0.3, 0.4, 0.5, 0.6] : [0.5, 0.65, 0.8];
      const spots = floret ? [[0, 0.05]] : heights.flatMap((v) => [-0.35, 0, 0.35].map((u) => [u, v]));
      for (const [u, v] of spots) {
        const between = floret
          ? [[0, 0.9], [1, 0.9], [0.5, 0.9], [-0.5, 0.9]]
          : [[u + 0.15, v], [u - 0.15, v], [u, v + 0.1], [u, v - 0.1]];
        const [a, b, c, d] = between.map(([s, t]) => part.position(s, t, 1));
        found.get(part.flower).push({
          flower: part.flower,
          type: part.type,
          part,
          v,
          at: part.position(u, v, 1),
          normal: unit(cross(add(a, b, -1), add(c, d, -1))),
          color: part.color(u, floret ? 0.6 : v),
        });
      }
    }
    const good = [];
    for (const list of found.values()) {
      const average = (what) => list.reduce((sum, s) => add(sum, s[what], 1 / list.length), [0, 0, 0]);
      const [middle, color] = [average("at"), average("color")];
      const facing = list.filter((s) => {
        const out = unit(add(s.at, middle, -1));
        s.color = color;
        if (dot(s.normal, out) + s.normal[1] < 0) s.normal = s.normal.map((c) => -c);
        const [x, y, z] = s.normal;
        const outward = (x * s.at[0] + z * s.at[2]) / (hypot(s.at[0], s.at[2]) || 1);
        return y > 0.05 && (outward > 0.1 || y > 0.75);
      });
      const every = Math.max(1, facing.length / 18);
      for (let i = 0; i < facing.length; i += every) good.push(facing[Math.floor(i)]);
    }
    for (const seat of good)
      seat.clear = Array.from({ length: looks }, (_, k) => inView(seat, cloud, (k / looks) * tau, lean));
    return good.filter((s) => s.clear.some(Boolean));
  }

  function inView(seat, cloud, spin, lean) {
    const n = seen(seat.normal, spin, lean);
    if (n[2] < 0.35) return false;
    const [x0, y0, z0] = seen(seat.at, spin, lean);
    const [sx, sy] = slope(n);
    const [c, s, m, l] = [cos(spin), sin(spin), cos(lean), sin(lean)];
    const third = (d) => Math.min(2, Math.floor(((d + reach) / reach) * 1.5));
    let covered = 0;
    let held = 0;
    for (const [x, y, z, flower] of cloud) {
      const dx = x * c + z * s - x0;
      if (dx > reach || dx < -reach) continue;
      const deep = z * c - x * s;
      const dy = y * m - deep * l - y0;
      if (dy > reach || dy < -reach) continue;
      const above = y * l + deep * m - z0 - dx * sx - dy * sy;
      const square = 1 << (third(dx) + 3 * third(dy));
      if (above > 0.07) covered |= square;
      else if (above > -0.12 && flower === seat.flower) held |= square;
      if (covered & 16) return false;
    }
    const count = (squares) => [...squares.toString(2)].filter((bit) => bit === "1").length;
    return count(covered) <= 2 && count(held) >= (seat.type === "lily" ? 5 : 6);
  }

  const cast = [
    { kind: "butterfly", coloring: "morpho", comes: 0.6, side: -1, speed: 0.95, rests: [8, 15] },
    { kind: "bee", comes: 4.6, side: 1, speed: 1.55, rests: [4, 8] },
    { kind: "butterfly", coloring: "monarch", comes: 8.2, side: 1, speed: 0.85, rests: [9, 16] },
  ];
  const cells = { butterfly: [0.019, 3.2], bee: [0.0185, 3.2] };
  const stand = 0.06;

  const trails = {
    butterfly: { marks: ". * ~ ' + : ,".split(" "), gap: 0.08, life: 2.4, cell: 0.052, stray: 0.028 },
    bee: { marks: "- . - '".split(" "), gap: 0.105, life: 2.2, cell: 0.052, stray: 0.006 },
  };
  const trailLimit = 64;

  function beat(guest, still = false) {
    const { clock, rested } = guest;
    const flying = guest.mode === "flying";
    if (guest.kind === "bee") {
      const busy = flying || (!still && clock % 3.3 < 0.4);
      guest.flap = busy ? 0.4 + 0.6 * sin(clock * tau * 11) : 0.12;
    } else if (flying) guest.flap = 0.3 + 0.8 * sin(clock * tau * 4.4);
    else guest.flap = still ? 0.3 : 0.12 + 1.15 * (0.5 - 0.5 * cos((rested * tau) / 3.6)) ** 1.5;
  }

  function create(parts, { random = Math.random, still = false } = {}) {
    const places = seats(parts);
    const between = ([a, b]) => mix(a, b, random());
    const guests = cast.map((role, i) => {
      const { marks, ...trail } = trails[role.kind];
      const tones =
        role.kind === "bee" ? ["#ffd21f", "#ffb21f"] : ["margin", "mid", "mid"].map((k) => colorings[role.coloring][k]);
      return {
        ...role,
        model: role.kind === "bee" ? creatures.bee() : creatures.butterfly(role.coloring),
        mode: "away",
        seat: null,
        flight: null,
        rested: 0,
        stay: 0,
        at: [0, 0, 0],
        pose: { ahead: [-role.side, 0, 0], back: [0, 0.7, 0.7] },
        heading: [0, 1, 0],
        flap: 0.3,
        hidden: 0,
        faces: -role.side,
        clock: i * 1.7,
        trail: { ...trail, glyphs: marks.map((m) => glyphs.indexOf(m)), colors: tones.map(hex) },
        marks: Array.from({ length: trailLimit }, () => ({ age: Infinity, at: [0, 0, 0], glyph: 0, color: null, tilt: 0 })),
        next: 0,
        since: 0,
      };
    });
    let turning = tau / 24;
    let lastSpin = null;
    let lastPointer = null;

    function inSight(seat, spin) {
      const k = Math.round((spin / tau) * looks) % looks;
      return seat.clear[k < 0 ? k + looks : k];
    }

    function choose(guest, { spin, lean }, delay) {
      const landing = spin + (still ? 0 : clamp(turning / 0.27) * 0.27 * delay);
      const others = guests.filter((g) => g !== guest && g.seat);
      let best = null;
      let most = -Infinity;
      const fancy = Array.from({ length: 9 }, () => 5 * random());
      for (const seat of places) {
        if (others.some((g) => g.seat.flower === seat.flower)) continue;
        let score = fancy[seat.flower] + random();
        if (guest.seat?.flower === seat.flower) score -= 30;
        let lasts = 0;
        while (lasts < 5 && inSight(seat, landing + (lasts * tau) / looks)) lasts++;
        score += lasts ? (still ? 6 * seen(seat.normal, landing, lean)[2] : lasts) : -40;
        const [x, y] = seen(seat.at, landing, lean);
        for (const g of others) {
          const [a, b] = seen(g.seat.at, landing, lean);
          score -= 12 * smooth(1.6 - hypot(a - x, b - y) / 0.45);
        }
        const own = guest.trail.colors[1];
        score -= 9 * smooth(1.5 - hypot(...own.map((c, i) => c - seat.color[i])) / 0.45);
        if (score > most) [best, most] = [seat, score];
      }
      return best;
    }

    const perch = (seat, spin) => spun(add(seat.at, seat.normal, stand), spin);

    function takeOff(guest, view, frame) {
      const { spin, lean, scale, origin } = view;
      const from = guest.seat;
      const seat = choose(guest, view, 3.5);
      if (!seat) return;
      const left = -origin[0] / scale;
      const right = (frame.w - origin[0]) / scale;
      const top = origin[1] / scale;
      const bottom = (origin[1] - frame.h) / scale;
      const place = (x, y, depth) => [x, y * cos(lean) + depth * sin(lean), depth * cos(lean) - y * sin(lean)];
      const pull = (x, y) =>
        place(Math.min(right - 0.3, Math.max(left + 0.3, x)), Math.min(top - 0.1, Math.max(bottom + 0.4, y)), 2);
      const [x1, y1] = seen(seat.at, spin, lean);
      const flight = { seat, from, start: null, time: 0, seed: 50 * random(), loop: 0, way: guest.faces };
      if (from) {
        const [x0, y0] = seen(from.at, spin, lean);
        if (random() < 0.7) {
          const side = x0 + x1 < 0 ? -1 : 1;
          const far = (side < 0 ? -left : right) - 0.3;
          const x = side * Math.min(far, mix(1.75, 2.1, random())) * 1.33;
          const turn = random() < 0.5 ? -0.8 : 0.8;
          flight.one = place(x, y0 + turn, 2);
          flight.two = place(x, y1 - turn, 2);
        } else {
          const swing = (x1 < x0 ? -1 : 1) * mix(0.7, 1.2, random());
          flight.one = pull(x0 - swing * 0.8, y0 + mix(0.5, 0.95, random()));
          flight.two = pull(x1 + swing, y1 + mix(0.35, 0.8, random()));
        }
      } else {
        const x0 = guest.side < 0 ? left - 0.45 : right + 0.45;
        const y0 = mix(bottom, top, mix(0.45, 0.8, random()));
        flight.start = place(x0, y0, 1.4);
        flight.one = pull(mix(x0, x1, 0.45), y0 + (random() < 0.5 ? -0.7 : 0.7));
        flight.two = pull(x1 - guest.side * 0.45, y1 + 0.75);
      }
      if (guest.kind === "bee") flight.loop = mix(0.17, 0.22, random());
      let long = tau * flight.loop;
      for (let i = 1, last = curve(flight, 0, spin); i <= 12; i++) {
        const p = curve(flight, i / 12, spin);
        long += hypot(...leaned(add(p, last, -1), lean).slice(0, 2));
        last = p;
      }
      flight.span = Math.min(6.5, Math.max(2.2, 0.7 + long / guest.speed));
      guest.flight = flight;
      guest.seat = seat;
      guest.heading = headFor(seat);
      guest.mode = "flying";
      guest.since = 0;
    }

    function curve(flight, t, spin) {
      const a = flight.start ?? perch(flight.from, spin);
      const d = perch(flight.seat, spin);
      const r = 1 - t;
      const [i, j, k, l] = [r * r * r, 3 * r * r * t, 3 * r * t * t, t * t * t];
      return [0, 1, 2].map((n) => a[n] * i + flight.one[n] * j + flight.two[n] * k + d[n] * l);
    }

    function along(guest, time, { spin, lean }) {
      const { flight, kind } = guest;
      const u = clamp(time / flight.span);
      const t = flight.from ? mix(u, smooth(u), 0.55) : 1 - (1 - u) ** 1.35;
      const p = leaned(curve(flight, t, spin), lean);
      const [ahead] = curve(flight, Math.min(1, t + 0.03), spin);
      if (Math.abs(ahead - p[0]) > 0.02) guest.faces = ahead < p[0] ? -1 : 1;
      const free = smooth(u * 5) * smooth((1 - u) * 4);
      const s = time + flight.seed;
      if (kind === "butterfly") {
        p[0] += free * (0.09 * sin(s * 2.7) + 0.035 * sin(s * 6.1));
        p[1] += free * (0.075 * sin(s * 3.9 + 1) + 0.03 * sin(s * 9.3));
      } else {
        p[0] += free * 0.012 * sin(s * 11);
        p[1] += free * 0.014 * sin(s * 13.7);
      }
      if (!flight.loop) return p;
      const from = flight.from ? 0.3 : 0.12;
      if (u < from) flight.way = guest.faces;
      const round = tau * smooth((u - from) / 0.3);
      p[0] += flight.way * flight.loop * sin(round);
      p[1] += flight.loop * (1 - cos(round));
      return p;
    }

    function leave(guest, from, to, lean) {
      const { gap, stray, glyphs: kinds, colors } = guest.trail;
      const far = hypot(to[0] - from[0], to[1] - from[1]);
      let at = gap - guest.since;
      for (; at <= far; at += gap) {
        const [x, y, z] = [0, 1, 2].map((i) => mix(from[i], to[i], at / far));
        const [a, b] = [x + stray * (2 * random() - 1), y + stray * (2 * random() - 1)];
        const mark = guest.marks[guest.next % trailLimit];
        mark.age = 0;
        mark.at = [a, b * cos(lean) + z * sin(lean), z * cos(lean) - b * sin(lean)];
        mark.glyph = kinds[guest.next % kinds.length];
        mark.color = colors[guest.next % colors.length];
        mark.tilt = guest.kind === "bee" ? Math.atan2(to[1] - from[1], to[0] - from[0]) : 0;
        guest.next++;
      }
      guest.since = far - (at - gap);
    }

    function sit(guest, view, dt) {
      const { seat } = guest;
      const p = leaned(perch(seat, view.spin), view.lean);
      const [x, y] = view.bend(seat.part);
      const far = 0.25 * seat.v * seat.v;
      guest.at = [p[0] + x * far, p[1] - y * far, p[2]];
      const [ahead, back] = [guest.heading, seat.normal].map((v) => seen(v, view.spin, view.lean));
      creatures.aim(guest.pose, ahead, back, still ? 1e6 : 6, still ? 1 : dt);
    }

    function headFor(seat) {
      const n = seat.normal;
      const up = unit([0, 1, 0].map((c, i) => c - n[1] * n[i] + 1e-3));
      const aside = cross(n, up);
      const turned = mix(-0.9, 0.9, random());
      return up.map((c, i) => c * cos(turned) + aside[i] * sin(turned));
    }

    function rest(guest) {
      guest.mode = "resting";
      guest.flight = null;
      guest.rested = 0;
      guest.hidden = 0;
      guest.stay = between(guest.rests);
    }

    function fly(guest, dt, view) {
      const { flight } = guest;
      const start = flight.time;
      flight.time = Math.min(flight.span, start + dt);
      const before = guest.at;
      const pieces = Math.max(1, Math.ceil((flight.time - start) * 40));
      for (let i = 1; i <= pieces; i++) {
        const at = along(guest, mix(start, flight.time, i / pieces), view);
        leave(guest, guest.at, at, view.lean);
        guest.at = at;
      }
      const landing = smooth((flight.time / flight.span - 0.8) / 0.2);
      const way = add(guest.at, before, -1);
      if (dt && hypot(...way) > 0.1 * dt) {
        const [x, y, z] = unit(way);
        const [ahead, back] = [guest.heading, flight.seat.normal].map((v) => seen(v, view.spin, view.lean));
        const toward = (free, seated) => free.map((c, i) => mix(c, seated[i], landing));
        creatures.aim(guest.pose, toward([x, y * 0.8, z * 0.6], ahead), toward([-0.35 * x, 0.75, 0.7], back), 5, dt);
      }
      if (flight.time >= flight.span) rest(guest);
    }

    function touched(guest, { glow, pointer, origin, scale }) {
      if (glow < 0.3 || pointer === lastPointer || guest.rested < 1) return false;
      const [x, y] = [origin[0] + scale * guest.at[0], origin[1] - scale * guest.at[1]];
      return hypot(x - pointer[0], y - pointer[1]) < 0.11 * scale;
    }

    function move(guest, dt, view, frame) {
      for (const mark of guest.marks) mark.age += dt;
      guest.clock += dt;
      guest.rested += dt;
      if (guest.mode === "flying") fly(guest, dt, view);
      else {
        sit(guest, view, dt);
        guest.hidden = inSight(guest.seat, view.spin) ? 0 : guest.hidden + dt;
        const away = seen(guest.seat.normal, view.spin, view.lean)[2] < -0.05;
        if (away || guest.hidden > 2.4 || guest.rested > guest.stay || touched(guest, view)) takeOff(guest, view, frame);
      }
      beat(guest);
    }

    function update(since, dt, view, frame) {
      if (since === null || since < -1e-6) return;
      if (dt && lastSpin !== null) turning += ((view.spin - lastSpin) / dt - turning) * (1 - Math.exp(-3 * dt));
      lastSpin = view.spin;
      for (const guest of guests) {
        if (guest.mode !== "away") {
          if (still) sit(guest, view, 0);
          else move(guest, dt, view, frame);
        } else if (still) {
          guest.seat = choose(guest, view, 0);
          if (!guest.seat) continue;
          guest.heading = headFor(guest.seat);
          rest(guest);
          sit(guest, view, 0);
          beat(guest, still);
        } else if (since >= guest.comes) {
          takeOff(guest, view, frame);
          if (guest.flight) guest.at = along(guest, 0, view);
        }
      }
      lastPointer = view.pointer;
    }

    const cell = ({ kind }, scale) => Math.max(cells[kind][0], cells[kind][1] / scale);

    return { update, guests, seats: places, cell };
  }

  return { create, beat, seen, trailLimit };
})();
