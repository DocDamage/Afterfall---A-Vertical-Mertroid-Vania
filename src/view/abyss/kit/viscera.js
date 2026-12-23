globalThis.Viscera = (() => {
  const ink = {
    blood: "#a70628",
    mud: "#70412a",
    slime: "#96c925",
    fire: "#ff952b",
    acid: "#d1f63c",
    stone: "#aa917c",
    bone: "#efd3a4",
    bolt: "#ff624a",
  };
  const shine = { blood: "#ff715e", mud: "#c29363", slime: "#ebff92" };
  function terrain(c, s, r, w, images, tile, glow, line) {
    const t = s.tick / 120,
      a = s.sites?.[r.n] || {},
      b = s.flow?.basins[r.n];
    const beat = Math.cos(
      (Math.PI * 2 * (s.tick - (s.lastBeat || 0))) /
        Math.max(36, (s.beatAt || 100) - (s.lastBeat || 0)),
    );
    const recoil = a.recoil > s.tick;
    function item(id, x, y, width, height = width * 0.66) {
      tile(c, "viscera", id, x - width / 2, y - height, width, height);
    }
    if (!a.spent)
      switch (r.feature) {
        case "idol": {
          c.save();
          c.translate(42 * (a.shift || 0), 0);
          if (a.shake > s.tick) c.translate(Math.sin(s.tick) * 4, 0);
          tile(c, "idols", r.i, -143, -182, 286, 190);
          if (b?.open) glow(c, 0, -75, 32 + beat * 6, "#ff3136");
          for (let j = 0; j < (a.cracks || 0); j++) {
            const x = (j - 1) * 52;
            line(c, x, -156, x + 14, -119, "#281319", 5);
            line(c, x + 14, -119, x, -88, "#29181b", 4);
            line(c, x, -88, x - 9, -75, "#e95336", 2);
          }
          c.restore();
          break;
        }
        case "wall": {
          const pressure = Math.sin(s.tick / 34);
          for (const side of [-1, 1]) {
            c.save();
            c.scale(-side, 1);
            item(
              0,
              recoil ? -220 : -121 + pressure * 32,
              15,
              245 + pressure * 20,
              204,
            );
            c.restore();
          }
          break;
        }
        case "hive":
          item(1, 0, 6, 185, 110 + beat * 5);
          glow(c, 22, -68, 28 + beat * 10, "#d6ed68");
          break;
        case "bones":
          item(2, 0, 8, 239, 131 + beat * 3);
          break;
        case "vein": {
          const size = 175 + Math.pow(Math.max(0, Math.cos(t * 7)), 5) * 31;
          item(3, 0, 4, size);
          glow(c, 0, -50, 42 + beat * 12, "#ce1122");
          break;
        }
        case "iceHand":
        case "hand": {
          const reach = Math.max(
            0,
            Math.min(
              1,
              ((s.tick % 240) - 74) / 71,
              (240 - (s.tick % 240)) / 40,
            ),
          );
          item(4, 18 * beat, 20, 165, b?.ice > s.tick ? 36 : 48 + reach * 94);
          break;
        }
        case "gut": {
          const squeeze = recoil ? 0 : Math.min(1, (s.tick % 240) / 196);
          item(5, 0, 45, 432 - 135 * squeeze, 248);
          for (const d of [-1, 1])
            line(c, d * 98, -135, d * 98, -95 + beat * 22, "#c5d33d", 4);
          break;
        }
        case "garden": {
          item(6, 0, 12, 312);
          for (let j = 0; j < 22; j++) {
            const f = (j / 22 + t * 1.3) % 1;
            line(
              c,
              50 + 7 * Math.sin(j),
              -116 + f * 110,
              51 + 7 * Math.sin(j),
              -106 + f * 110,
              "#9cf9ef",
              2,
            );
          }
          for (let j = 0; j < 7; j++) {
            const x = Math.sin(t + j * 18) * (a.wash > s.tick ? 191 : 121),
              y = -99 + 45 * Math.cos(t * 2 + j);
            glow(c, x, y, 18, "#60ffec");
            for (const sign of [-1, 1])
              line(
                c,
                x,
                y,
                x + sign * (5 + 4 * Math.sin(t * 20 + j)),
                y - 5,
                "#fffccf",
                3,
              );
          }
          break;
        }
        case "gas":
          item(8, 0, 4, 145);
          for (let j = 0; j < 8; j++)
            glow(
              c,
              32 * Math.sin(j + t),
              -80 - ((t * 43 + j * 12) % 88),
              27,
              a.ignition ? "#ff6022" : "#abc754",
            );
          break;
      }
    if (r.pool) {
      item(7, -126, -113, 135);
      if (b?.open) glow(c, -126, -135, 25 + beat * 6, shine[r.pool]);
    }
    if (!b) return;
    const kind = Flow.material(b);
    const depth = Flow.total(b) / r.w;
    if (depth < 0.006) return;
    c.save();
    c.scale(1, Math.min(1.6, 0.18 + 3.2 * depth));
    if (b.ice > s.tick) {
      const g = c.createLinearGradient(0, -12, 0, 19);
      g.addColorStop(0, "#ecfcff");
      g.addColorStop(0.3, "#8ecce4");
      g.addColorStop(1, "#48182e");
      c.fillStyle = g;
      c.fillRect(-w / 2, -10, w, 28);
      for (let j = -w / 2; j < w / 2 - 18; j += 33)
        line(c, j, -9, j + 16, 16, "#d1f4ff", 2);
    } else
      Pools.draw(
        c,
        kind,
        ((t * { blood: 0.65, slime: 0.45, mud: 0.28 }[kind] + r.n) % 1) *
          Math.PI *
          2,
        w,
        s.fluids?.[r.n],
      );
    c.restore();
    if (b.charge > s.tick) {
      for (let j = 0; j < 32; j++)
        line(
          c,
          w * (j / 32 - 0.5),
          -12 + 13 * Math.sin(j * 8 + s.tick),
          w * ((j + 1) / 32 - 0.5),
          -12 + 13 * Math.sin((j + 1) * 8 + s.tick),
          "#b6fcff",
          4,
        );
    }
    for (let j = 0; j < (b.bones || 0); j++) {
      const x = (w / 2 - 28) * Math.sin(t * 0.6 + j * 12);
      line(c, x, -8, x + 14, beat * 5, ink.bone, 5);
    }
  }
  function actors(c, s, px, screen, images, glow, line, text) {
    c.save();
    c.lineCap = "round";
    const tick = s.tick;
    for (const p of s.flow?.drops || []) {
      const x = px(p.x),
        y = screen(p.y);
      const dx = p.vx * (p.jet ? 1.1 : 1.45),
        dy = p.vy * (p.jet ? 1.1 : 1.45);
      const width = Math.max(2, Math.min(20, 72 * Math.sqrt(p.volume)));
      line(c, x, y, x - dx, y - dy, ink[p.kind], width);
      line(
        c,
        x - 1,
        y,
        x - dx - 1,
        y - dy,
        p.charge > tick ? "#89fcff" : shine[p.kind],
        width * 0.23,
      );
      if (p.debris) line(c, x - 6, y + 4, x + 6, y - 4, ink.bone, 5);
    }
    for (const p of s.fragments || []) {
      const x = px(p.x),
        y = screen(p.y);
      c.globalAlpha = Math.min(1, (110 - p.age) / 22);
      if (["fire", "bolt", "acid"].includes(p.kind))
        glow(c, x, y, 26, ink[p.kind]);
      const length = p.kind === "bone" ? 9 : 4;
      line(
        c,
        x,
        y,
        x + length * Math.cos(p.age * 0.14),
        y + length * Math.sin(p.age * 0.14),
        ink[p.kind],
        6,
      );
    }
    c.globalAlpha = 1;
    for (const f of s.foes || []) {
      const e = Cast[f.id];
      const frame =
        e.frames[f.frame === 1 ? Math.floor(tick / 14) % 2 : f.frame];
      const x = px(f.x),
        y = screen(f.y);
      const size = frame.size * (f.small ? 28 : 52);
      c.save();
      c.translate(x, y + Math.sin(tick / 16 + e.id) * 3);
      c.scale(f.dir, 1);
      if (f.gold) c.filter = "sepia(1) saturate(4) brightness(1.5)";
      if (f.surfing) line(c, -32, 2, 32, 2, "#fffbd5", 4);
      if (f.trapped) glow(c, 0, -10, 40, "#875325");
      if (f.frame === 2)
        glow(
          c,
          0,
          -44,
          52 + 8 * Math.sin(tick * 0.3),
          f.stun ? "#81deff" : "#ff592d",
        );
      c.rotate(f.stun ? 0.24 : f.frame === 3 ? 0.12 : 0);
      c.drawImage(
        images[e.sheet],
        ...frame.rect,
        -size * frame.pivot[0],
        -size * frame.pivot[1],
        size,
        size,
      );
      c.restore();
      if (
        !f.small &&
        Math.abs(f.y - s.y) < 2 &&
        (!f.hunter || !s.foes.some((q) => q !== f && Math.abs(q.x - f.x) < 3))
      )
        text(c, e.name, x, y - size - 6, 17);
    }
    c.restore();
  }
  const costume = document.createElement("canvas");
  costume.width = costume.height = 256;
  const cloth = costume.getContext("2d");
  function courier(c, s, images) {
    const moving = Math.abs(s.vx) > 1;
    const age = 26 - s.attack;
    let image = images.idle,
      index = 20 + (Math.floor(s.tick / 18) % 6);
    if (s.attack) {
      image = images.iri;
      index = age < 7 ? 42 : age < 20 ? 43 : 47;
    } else if (s.on === null) {
      image = images.air;
      index = s.v < 0 ? 2 : 6;
    } else if (moving) {
      image = images.iri;
      index = 30 + (Math.floor(s.tick / 7) % 6);
    }
    cloth.clearRect(0, 0, 256, 256);
    cloth.drawImage(
      image,
      (index % 8) * 256,
      Math.floor(index / 8) * 256,
      256,
      256,
      0,
      0,
      256,
      256,
    );
    if (s.stain) {
      cloth.save();
      cloth.globalCompositeOperation = "source-atop";
      cloth.fillStyle = ink[s.stain];
      cloth.globalAlpha = 0.7;
      cloth.fillRect(0, 195, 256, 61);
      cloth.fillRect(0, 45, 105, 95);
      cloth.fillRect(151, 75, 105, 120);
      for (let j = 0; j < 75; j++) {
        const x = 128 + 85 * Math.sin(j * 17.2),
          y = 162 + 52 * Math.cos(j * 4.5);
        cloth.beginPath();
        cloth.arc(x, y, 1 + (j % 5), 0, Math.PI * 2);
        cloth.fill();
      }
      cloth.restore();
    }
    c.drawImage(costume, -65, -117, 130, 130);
  }
  return { terrain, actors, courier };
})();
