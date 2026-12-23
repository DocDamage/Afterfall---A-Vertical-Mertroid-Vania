// One metre of out-of-plane depth. Volumes in cubic metres, world Y positive down.
globalThis.Flow = (() => {
  const dt = 1 / 120,
    gravity = 34;
  const viscosity = { blood: 1, slime: 0.59, mud: 0.35 };
  const names = Object.keys(viscosity);
  function bank(slot) {
    if ([3, 9, 16, 29, 37, 44, 48].includes(slot)) return { x: -3, w: 12 };
    if ([2, 4, 8, 10, 17, 28, 30, 38, 45, 49].includes(slot))
      return { x: 4, w: 12 };
    if ([11, 18, 31, 39, 46].includes(slot)) return { x: -4, w: 12 };
    return null;
  }
  function total(b) {
    return b.blood + b.slime + b.mud;
  }
  function material(b) {
    return names.reduce((a, k) => (b[a] >= b[k] ? a : k));
  }
  function frozen(s, r) {
    return r && s.flow?.basins[r.n]?.ice > s.tick;
  }
  function wet(s, r) {
    if (!r || r.kind === "echo") return r;
    const b = s.flow?.basins[r.n];
    if (!b) return r;
    const pool = frozen(s, r) || total(b) < 0.012 * r.w ? null : material(b);
    return pool === r.pool ? r : { ...r, pool };
  }
  function reservoir(s, r) {
    const f = s.flow;
    if (!f.basins[r.n]) {
      const b = {
        n: r.n,
        blood: 0,
        slime: 0,
        mud: 0,
        open: true,
        ice: 0,
        charge: 0,
      };
      if (r.pool) {
        b[r.pool] = r.w * 0.23;
        f.added += total(b);
      }
      f.basins[r.n] = b;
    }
    return f.basins[r.n];
  }
  function pour(s, r, kind, amount, x = r.x) {
    const b = reservoir(s, r);
    b[kind] += amount;
    s.flow.added += amount;
    Fluid.receive(s, { ...r, pool: kind }, x, 10, amount);
  }
  function launch(s, r, kind, amount, x, vx, y, source = false) {
    if (source) s.flow.added += amount;
    const b = s.flow.basins[r.n];
    const debris =
      kind === "blood" && s.tick % 36 === 0 && (source || b.bones > 0);
    if (debris && !source) b.bones--;
    s.flow.drops.push({
      x,
      y,
      vx,
      vy: source ? 2 : 0,
      volume: amount,
      kind,
      from: source ? r.n - 1 : r.n,
      debris,
      charge: b.charge,
    });
  }
  function updateBasin(s, r, b) {
    const source = r.pool;
    if (r.feature === "idol" && b.open && s.tick % 3 === 0) {
      const cracks = s.sites?.[r.n]?.cracks || 0;
      for (const side of [-1, 1]) {
        const diverted = s.sites?.[r.n]?.divert;
        const vx = diverted
          ? -5.5
          : side * (2.3 + cracks * 0.9 + 0.4 * Math.sin(s.tick / 13));
        launch(
          s,
          r,
          "blood",
          0.018 + 0.005 * cracks,
          r.x + side * 0.36,
          vx,
          r.y - 1.72,
          true,
        );
        const jet = s.flow.drops.at(-1);
        jet.vy = -10.6 - 1.8 * Math.sin(s.tick / 21);
        jet.jet = true;
        if (diverted) jet.turbine = r.n;
      }
    }
    if (source && b.open && s.tick % 4 === 0 && !frozen(s, r)) {
      launch(
        s,
        r,
        source,
        0.064 * viscosity[source],
        r.x - 3,
        0,
        r.y - 3.1,
        true,
      );
    }
    if (frozen(s, r) || s.tick % 4 !== 0) return;
    const head = total(b) / r.w;
    const lip = source ? 0.22 : 0.055;
    // Free overflow over a broad crest. The lower lip faces the interior of the shaft.
    const sign = r.x > 0 ? -1 : 1;
    const wave = Fluid.sample(s.fluids?.[r.n], sign === 1 ? 1 : 0);
    const excess = Math.max(0, head - lip - wave * 0.3);
    if (!excess) return;
    const velocity = Math.sqrt(2 * gravity * excess);
    const fraction = Math.min(1, (4 * dt * 3.5 * excess * velocity) / total(b));
    for (const kind of names) {
      const amount = b[kind] * fraction * viscosity[kind] * (1 - (b.clog || 0));
      if (amount < 0.00005) continue;
      b[kind] -= amount;
      launch(
        s,
        r,
        kind,
        amount,
        r.x + (sign * r.w) / 2,
        sign * velocity * viscosity[kind],
        r.y + 0.01,
      );
    }
  }
  function step(s, floor, use) {
    const f = (s.flow ??= { basins: {}, drops: [], added: 0, drained: 0 });
    const n = Math.max(0, Math.floor(s.y / 5));
    const geometry = new Map();
    function row(j) {
      if (!geometry.has(j))
        geometry.set(j, Journey.support(s, Descent.rowAt(j), s.tick, 0));
      return geometry.get(j);
    }
    for (let j = Math.max(0, n - 3); j <= Math.min(5999, n + 2); j++) {
      const r = row(j);
      if (r.pool || r.feature === "idol") reservoir(s, r);
      const b = f.basins[j];
      if (!b) continue;
      if (s.broken.includes(j)) {
        for (const kind of names)
          if (b[kind]) launch(s, r, kind, b[kind], r.x, 0, r.y + 0.01);
        delete f.basins[j];
        continue;
      }
      if (
        use &&
        !s.prev?.flood &&
        (r.pool || r.feature === "idol") &&
        floor?.n === j &&
        !s.back
      )
        b.open = !b.open;
      updateBasin(s, r, b);
    }
    const airborne = [];
    for (const p of f.drops) {
      const previous = p.y;
      p.y += p.vy * dt + (gravity * dt * dt) / 2;
      p.vy += gravity * dt;
      p.x += p.vx * dt;
      if (p.y > s.y + 24 || p.y < s.y - 24 || Math.abs(p.x) > 14) {
        f.drained += p.volume;
        continue;
      }
      if (
        !s.back &&
        Math.abs(s.x - p.x) < 0.42 &&
        p.y > s.y - 1.65 &&
        p.y < s.y
      )
        s.stain = p.kind;
      const j = Math.round(p.y / 5);
      if (j > p.from && j <= 6000 && !s.broken.includes(j)) {
        const r = row(j);
        if (
          previous <= Journey.support(s, Descent.rowAt(j), s.tick - 1, 0).y &&
          p.y >= r.y &&
          Math.abs(p.x - r.x) <= r.w / 2
        ) {
          if (
            ["nadir", "trial", "chapel", "mirror", "return"].includes(r.kind)
          ) {
            f.drained += p.volume;
            continue;
          }
          const b = reservoir(s, r);
          if (p.turbine !== undefined) {
            const wheel = s.sites[p.turbine];
            wheel.work = (wheel.work || 0) + p.volume * p.vy;
            if (wheel.work > 8) wheel.powered = true;
          }
          b[p.kind] += p.volume;
          if (p.kind === "slime" && p.charge > s.tick)
            b.charge = Math.max(b.charge, p.charge);
          if (p.debris) b.bones = Math.min(8, (b.bones || 0) + 1);
          Fluid.receive(s, { ...r, pool: material(b) }, p.x, p.vy, p.volume);
          continue;
        }
      }
      airborne.push(p);
    }
    f.drops = airborne;
    for (const key in f.basins) {
      if (Math.abs(Number(key) - n) > 5) {
        f.drained += total(f.basins[key]);
        delete f.basins[key];
      }
    }
  }
  return { bank, total, material, wet, step, frozen, pour };
})();
