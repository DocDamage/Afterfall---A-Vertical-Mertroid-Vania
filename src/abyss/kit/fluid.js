// Height field at 120 Hz. Positive displacement points down, in metres.
globalThis.Fluid = (() => {
  const last = 48,
    dt = 1 / 120;
  const materials = {
    blood: { wave: 7, drag: 2.6, spring: 12, weight: 7, impact: 0.55 },
    slime: { wave: 3.4, drag: 5, spring: 115, weight: 22, impact: 0.48 },
    mud: { wave: 1.25, drag: 18, spring: 6, weight: 8, impact: 0.28 },
  };
  function sample(field, f) {
    if (!field) return 0;
    const index = Math.max(0, Math.min(last, f * last));
    const left = Math.floor(index);
    return (
      field.h[left] +
      (field.h[Math.min(last, left + 1)] - field.h[left]) * (index - left)
    );
  }
  function touch(s, r) {
    s.fluids ??= {};
    return (s.fluids[r.n] ??= {
      h: Array(last + 1).fill(0),
      v: Array(last + 1).fill(0),
      n: r.n,
      x: r.x,
      y: r.y,
      w: r.w,
      kind: r.pool,
      idle: 0,
    });
  }
  function impulse(field, x, speed) {
    const center = (0.5 + (x - field.x) / field.w) * last;
    for (let j = 0; j <= last; j++) {
      const distance = ((j - center) * field.w) / last;
      const kick = speed * Math.exp(-distance * distance * 4);
      field.v[j] = Math.max(-15, Math.min(15, field.v[j] + kick));
    }
    field.idle = 0;
  }
  function impact(s, r, action) {
    const field = touch(s, r);
    const speed =
      action === "land"
        ? Math.min(30, s.v)
        : action === "jump"
          ? -8
          : action === "strike"
            ? 18
            : Math.abs(s.vx) * 0.6;
    impulse(field, s.x, speed * materials[r.pool].impact);
    if (action === "jump" && r.pool === "slime")
      s.tether = { x: s.x, y: r.y, n: r.n };
    return Math.min(1.4, 0.35 + Math.abs(speed) / 23);
  }
  function advance(field, foot) {
    const { wave, drag, spring, weight } = materials[field.kind];
    const { h, v, w } = field;
    const coupling = ((wave * last) / w) ** 2;
    let mean = 0;
    // Reflect waves at the lips. Update velocities before moving any node.
    for (let j = 0; j <= last; j++) {
      const bend = (h[j - 1] ?? h[j]) + (h[j + 1] ?? h[j]) - 2 * h[j];
      const distance =
        foot === null ? Infinity : (j / last - 0.5) * w + field.x - foot;
      const load = weight * Math.exp(-distance * distance * 5);
      v[j] += dt * (coupling * bend - spring * h[j] - drag * v[j] + load);
      mean += v[j];
    }
    // Spread displaced liquid back across the basin.
    mean /= last + 1;
    let peak = 0;
    for (let j = 0; j <= last; j++) {
      v[j] -= mean;
      h[j] += dt * v[j];
      peak = Math.max(peak, Math.abs(h[j]));
    }
    // Dissipate overdriven waves uniformly to preserve total volume.
    if (peak > 0.65) {
      for (let j = 0; j <= last; j++) {
        h[j] *= 0.65 / peak;
        v[j] *= 0.65 / peak;
      }
    }
  }
  function step(s, r) {
    if (r?.pool) touch(s, r);
    for (const field of Object.values(s.fluids ?? {})) {
      const standing = field.n === r?.n && r.pool;
      field.idle = standing ? 0 : field.idle + 1;
      if (field.idle > 960) {
        delete s.fluids[field.n];
        continue;
      }
      advance(field, standing ? s.x : null);
    }
    if (s.tether) {
      const { x, y, n } = s.tether;
      const dx = s.x - x,
        dy = s.y - y;
      const field = s.fluids[n];
      if (s.on !== null || Math.hypot(dx, dy) > 1.05 || s.v >= 0) {
        impulse(field, x, 5);
        s.tether = null;
      } else {
        s.vx -= 30 * dx * dt;
        s.v -= 34 * dy * dt;
        impulse(field, x, dy * 0.55);
      }
    }
  }
  function depth(s, r, x) {
    if (!r?.pool) return 0;
    return sample(s.fluids?.[r.n], 0.5 + (x - r.x) / r.w);
  }
  function receive(s, r, x, velocity, volume) {
    impulse(touch(s, r), x, Math.min(6, velocity * volume * 0.12));
  }
  return { step, impact, sample, depth, receive };
})();
