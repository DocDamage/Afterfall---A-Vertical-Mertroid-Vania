// Stateless rendering. The schedule consumes no gameplay random numbers.
globalThis.Spirits = (() => {
  const names = [
    "Veiled bride",
    "Drowned knight",
    "Lamp bearer",
    "Mourner",
    "Glass stag",
    "Many masks",
    "Keener",
    "Raven soul",
    "Lost queen",
  ];
  const reactions = ["Look up", "Flinch", "Reach"];
  function sample(s) {
    if (s.noGhosts) return null;
    const demo = s.spiritDemo,
      period = demo != null ? 600 : 1480;
    const cycle = Math.floor(s.tick / period);
    const seed =
      (Math.imul((s.seed ?? 19) + cycle, 1664525) + 1013904223) >>> 0;
    const id = demo ?? (seed >>> 9) % 9,
      dir = seed & 4 ? 1 : -1;
    const age = (s.tick % period) - (demo != null ? 0 : 60 + (seed % 650));
    if (age < 0 || age > 599) return null;
    const u = age / 600,
      meet = demo != null || seed % 4 === 1;
    const turn = seed & 16 ? 1 : -1;
    const z = turn > 0 ? u : 1 - u,
      scale = 0.46 + 1.34 * z * z;
    const x = 720 + dir * (u - 0.5) * 2140;
    const y =
      284 +
      Math.sin(u * 9 + id) * 61 +
      Math.cos(u * 17) * 18 +
      (z - 0.5) * 120 +
      Math.sin(s.y * 0.04) * 35 * (1 - z);
    const player = 720 + s.x * 42 * Journey.scale(s);
    const reaction = Math.max(0, 1 - Math.abs(player - x) / 315);
    return {
      age,
      id,
      dir,
      x,
      y,
      z,
      scale,
      meet,
      layer: Math.min(3, Math.floor(z * 4)),
      reaction: Math.sin(reaction * 1.57),
      kind: id % 3,
      u,
    };
  }
  function draw(c, g, art, pass) {
    if (!g || g.layer !== pass) return;
    const { x, y, dir, scale, id, u, meet } = g;
    const t = u * Math.PI * 2;
    c.save();
    c.globalAlpha = Math.min(0.9, u * 6, (1 - u) * 6) * (0.78 + g.z * 0.22);
    c.translate(x, y);
    c.scale(dir * scale, scale);
    c.globalCompositeOperation = "lighter";
    art.glow(c, 44, -19, 112, "#74ccee");
    for (let i = 0; i < 36; i++) {
      const f = (i / 36 + t * 0.2) % 1;
      art.glow(
        c,
        -60 - f * 205,
        22 * Math.sin(t * 4 + i * 0.6) + f * 42,
        1 + 5 * (1 - f),
        "#9adfff",
      );
    }
    c.globalCompositeOperation = "source-over";
    c.rotate(0.11 * Math.sin(t * 3));
    art.tile(c, "spirits", id, -168, -112, 336, 224);
    if (meet) {
      // The lamp bearer lights a short-lived trail of votives along the passing ledge.
      if (id === 2 || id === 8) {
        for (let j = 0; j < 5; j++) {
          const q = (u * 10 - j * 0.3) % 1;
          if (q < 0) continue;
          art.glow(c, -64 * j, 90 - q * 25, 19 * (1 - q), "#ffae4e");
        }
      }
      const a = t * 1.65;
      c.save();
      c.translate(100 * Math.cos(a), 100 * Math.sin(a));
      c.scale(-0.4, 0.4);
      art.tile(c, "spirits", (id + 3) % 9, -168, -112, 336, 224);
      c.restore();
      const f = Math.min(1, Math.max(0, (u - 0.32) * 3));
      art.glow(
        c,
        78 * (1 - f) + 100 * Math.cos(a) * f,
        -42 * (1 - f) + 100 * Math.sin(a) * f,
        15 + 6 * Math.sin(t * 4),
        "#ffdaa1",
      );
    }
    c.restore();
  }
  function courier(c, s, images, g) {
    if (
      !g ||
      s.attack ||
      s.on === null ||
      s.secret ||
      s.crossing ||
      g.reaction <= 0
    ) {
      Viscera.courier(c, s, images);
      return;
    }
    const a = g.reaction,
      k = g.kind;
    c.save();
    if (Math.abs(s.vx) > 1) {
      c.rotate(-0.06 * a);
      Viscera.courier(c, s, images);
    } else {
      // Use Iri's existing look, threat, brace and reach exposures, grounded at the feet.
      const frame = [
        [0, 1, 2],
        [0, 12, 15],
        [0, 13, 14],
      ][k][a > 0.72 ? 2 : a > 0.33 ? 1 : 0];
      const turn =
        g.x !== undefined &&
        (g.x - 720 - s.x * 42) * s.face < 0 &&
        g.age !== undefined;
      if (turn) c.scale(-1, 1);
      c.rotate([-0.08, -0.11, 0.045][k] * a);
      c.translate(0, -1.5 * Math.sin(s.tick * 0.065) * a);
      c.drawImage(
        images.quiet,
        (frame % 6) * 320,
        Math.floor(frame / 6) * 320,
        320,
        320,
        -140,
        -198.8,
        280,
        280,
      );
    }
    c.restore();
  }
  return { names, reactions, sample, draw, courier };
})();
