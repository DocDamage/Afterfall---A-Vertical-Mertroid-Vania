globalThis.Spectacle = (() => {
  const tau = Math.PI * 2;
  function sprite(c, art, id, x, y, w, h = w * 0.66, key = "relicArt") {
    art.tile(c, key, id, x - w / 2, y - h, w, h);
  }
  function eye(c, x, y, size, s, target = s.x * 42 + 720) {
    c.save();
    c.translate(x, y);
    const open = Math.max(0.03, Math.min(1, (s.tick % 620) / 130));
    c.scale(size / 80, (size / 80) * open);
    c.beginPath();
    c.ellipse(0, 0, 80, 35, 0, 0, tau);
    const wash = c.createRadialGradient(0, 0, 6, 0, 0, 72);
    wash.addColorStop(0, "#ffebaf");
    wash.addColorStop(0.52, "#b8a284");
    wash.addColorStop(1, "#3b1422");
    c.fillStyle = wash;
    c.fill();
    c.clip();
    c.translate(Math.max(-46, Math.min(46, (target - x) * 0.1)), 0);
    for (const [radius, color] of [
      [33, "#9d3629"],
      [21, "#2e1420"],
      [13, "#080914"],
    ]) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(0, 0, radius, 0, tau);
      c.fill();
    }
    for (let j = 0; j < 38; j++) {
      const phase = j * 2.4;
      c.strokeStyle = j % 2 ? "#d08b4f99" : "#381318b0";
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(Math.cos(phase) * 18, Math.sin(phase) * 18);
      c.lineTo(Math.cos(phase) * 31, Math.sin(phase) * 31);
      c.stroke();
    }
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(-9, -9, 6, 0, tau);
    c.fill();
    c.restore();
  }
  function backdrop(c, s, n, art, event) {
    const { tile, images, glow, px, line } = art;
    const r = Descent.rowAt(event.start),
      i = r.i,
      t = s.tick / 120;
    const a = s.sites?.[r.n] || {};
    const age = s.tick - (a.start ?? s.tick);
    const phase = age % 360;
    c.save();
    c.globalAlpha = Math.min(1, (11 - Math.abs(event.offset)) / 4);
    tile(
      c,
      "epics",
      i,
      0,
      -98 + 28 * Math.sin(s.y * 0.03) + (i === 0 ? 44 * (a.tide || 0) : 0),
      1440,
      972,
    );
    c.fillStyle = "#05092359";
    c.fillRect(0, 0, 1440, 810);
    const prop = (id, x, y, w) => sprite(c, art, id, x, y, w);
    switch (i) {
      case 0:
        for (let j = 0; j < 4; j++)
          prop(
            0,
            138 + 385 * j,
            360 + (j % 2) * 180 + 60 * (a.tide || 0) + 12 * Math.sin(t + j),
            334,
          );
        for (let j = 0; j < 52; j++)
          glow(
            c,
            (j * 661) % 1430,
            815 - ((j * 83 + t * 88) % 860),
            6,
            "#b0fcff",
          );
        break;
      case 1:
        for (let j = 0; j < 7; j++) {
          const angle = (j * tau) / 7 + t * 0.58;
          const x = 720 + 540 * Math.sin(angle),
            y = 415 + 215 * Math.cos(angle);
          c.save();
          c.translate(x, y);
          c.rotate(0.45 * Math.sin(angle));
          prop(1, 0, 0, 265 + 96 * Math.cos(angle));
          c.restore();
          if (a.silk) line(c, x, y, 720, 390, "#ffbed1", 4);
        }
        break;
      case 2:
        for (let j = 0; j < 3; j++)
          prop(2, 225 + j * 493, 556 + 73 * Math.sin(t + j), 410);
        for (const sign of [-1, 1]) {
          c.save();
          c.translate(720 + sign * (592 + 65 * Math.sin(t * 3)), 0);
          sprite(c, art, 0, 0, 893, 895, 986, "viscera");
          c.restore();
        }
        if (!a.cut)
          for (let j = 0; j < 22; j++)
            glow(
              c,
              720 + 55 * Math.sin(j * 31),
              ((t * 380 + j * 39) % 900) - 40,
              25,
              "#b1ef33",
            );
        break;
      case 3:
        prop(3, 1095, 368 + 113 * Math.sin(t * 1.5), 309);
        for (let j = 0; j < 95; j++) {
          const f = (t * 0.6 + j * 0.17) % 1;
          glow(
            c,
            1540 - f * 1570 + Math.sin(j) * 195,
            f * 802 + 74 * Math.sin(j * 18),
            24,
            "#ffc13a",
          );
        }
        break;
      case 4:
        for (const side of [-1, 1]) {
          const advance = a.wreck && s.tick - a.wreck < 95 ? 190 : phase * 1.94;
          c.save();
          c.translate(720 + side * (765 - advance), 447 + 23 * Math.sin(t * 3));
          c.scale(-side, 1);
          c.rotate(0.15 * side * Math.cos(t));
          prop(4, 0, 0, 585);
          for (let j = 0; j < 6; j++)
            glow(
              c,
              185 + ((t * 250 + j * 80) % 600),
              -120 + 15 * j,
              18,
              "#ffaf4a",
            );
          c.restore();
        }
        break;
      case 5:
        c.save();
        c.translate(720, phase * 1.15 - 210);
        c.rotate(Math.PI);
        prop(8, 0, 0, 700);
        c.restore();
        for (let j = 0; j < 48; j++)
          sprite(
            c,
            art,
            7,
            165 + ((j * 241) % 1170),
            (s.tick * 2 + j * 111) % 923,
            53,
            91,
            "organic",
          );
        if (!(a.rubble >= 3))
          for (const side of [-1, 1])
            prop(5, 720 + side * (505 - phase * 0.55), 645, 564);
        break;
      case 6:
        for (let j = 0; j < 6; j++) {
          const sign = j % 2 ? 1 : -1;
          c.save();
          c.translate(
            720 + sign * (660 - 195 * Math.sin(t * (1 + s.rage * 0.1) + j)),
            252 + 90 * j,
          );
          c.scale(-sign, 1);
          prop(6, 0, 0, 440 + Math.min(300, s.rage * 21));
          c.restore();
        }
        break;
      case 7:
        for (let j = 0; j < 6; j++) {
          const x = 160 + j * 222,
            y = 430 + 14 * Math.sin(t * 2 + j);
          const f = Math.min(1, (s.tick - (a.reveal ?? s.tick)) / 85);
          c.save();
          c.globalAlpha = 1 - f;
          prop(1, x, y, 154);
          c.globalAlpha = f;
          sprite(c, art, 7, x, y, 171, 120, "beasts");
          c.restore();
        }
        break;
      case 8:
        c.save();
        c.globalAlpha = 0.77;
        c.translate(px(a.follower ?? s.x), 544);
        c.scale(2.6, 1.4);
        art.wild(c, 8, t);
        c.restore();
        eye(c, px(a.follower ?? s.x), 514, 82, s);
        c.fillStyle = "#7aeaff39";
        c.fillRect(0, 389, 1440, 290);
        for (let j = 0; j < Math.min(34, (a.fracture || 0) / 2); j++)
          line(
            c,
            px(s.x),
            391,
            px(s.x) + Math.sin(j) * j * 8,
            399 + j * 6,
            "#d9fcff",
            2,
          );
    }
    c.restore();
  }
  function background(c, s, n, art) {
    const r = Descent.rowAt(n),
      t = s.tick / 120,
      event = Journey.epic(n);
    const { images, tile, glow, line } = art;
    const plane = Journey.lane(s);
    c.save();
    if (s.crossing)
      c.filter =
        "blur(" + 3 * Math.sin((Math.PI * s.crossing.age) / 84) + "px)";
    if (plane) {
      c.globalAlpha = 0.86;
      if (plane === 2) tile(c, "chapels", r.i, -100, -145, 1640, 1093);
      else
        c.drawImage(
          images[Descent.worlds[r.i][0] + "-middle"],
          -100,
          -145,
          1640,
          1093,
        );
      c.fillStyle = ["#30161988", "", "#08272577", "#100f3088"][plane + 1];
      c.fillRect(0, 0, 1440, 810);
      for (let j = 0; j < 3; j++)
        sprite(
          c,
          art,
          plane === -1 ? 3 : plane === 1 ? 2 : 8,
          175 + j * 561,
          579 + Math.sin(t + j) * 44,
          550,
        );
    } else if (Math.abs(event.offset) <= 10)
      event.id >= 0
        ? Theatre.scene(c, s, art, event)
        : backdrop(c, s, n, art, event);
    else if (event.offset >= -56 && event.offset < -10) {
      // The camera travels past the ribs, face and finally the eye over 230 metres.
      const v = s.y - event.start * 5;
      c.globalAlpha = 0.78;
      for (let j = 0; j < 16; j++) {
        const y = 340 + (-279 + j * 15 - v) * 24;
        if (y < -430 || y > 1330) continue;
        for (const side of [-1, 1]) {
          c.save();
          c.translate(720 + side * (390 + Math.sin(t * 1.3 + j) * 34), y);
          c.scale(-side, 1);
          sprite(c, art, 0, 0, 235, 1230, 527, "viscera");
          c.restore();
        }
      }
      const head = 380 + (-105 - v) * 15;
      if (head > -810 && head < 1540) {
        sprite(c, art, r.i, 720, head + 655, 1960, 1310, "beasts");
        eye(c, 720, head, 175, s);
      }
      if (event.offset >= -18)
        for (let j = 0; j < 224; j++) {
          const x = (j * 421 + 120 * Math.sin(t + j) + 1440) % 1440;
          const y = 910 - ((s.tick * (2 + (j % 4)) + j * 123) % 990);
          const f = Cast[r.i * 6 + (j % 6)].frames[(j + Math.floor(t * 7)) % 2];
          const size = 24 + (j % 34);
          c.drawImage(
            images[Cast[r.i * 6 + (j % 6)].sheet],
            ...f.rect,
            x,
            y,
            size,
            size,
          );
        }
    }
    if (!plane && n >= 200 && n % 200 < 5) {
      const k = Math.floor(n / 200);
      sprite(c, art, k % 9, 720, 590 - (s.y % 1000) * 16, 863);
    }
    if (!plane && Math.abs(event.offset) > 10 && n % 60 < 14) {
      c.globalAlpha = 0.62;
      for (const d of [-1, 1])
        sprite(
          c,
          art,
          (r.biome + r.i) % 9,
          720 + d * 510,
          650 - (s.y % 300) * 7,
          467,
        );
    }
    if (!plane && Math.abs(event.offset) > 10 && n % 60 >= 46 && n % 60 < 54) {
      c.globalAlpha = 0.86;
      sprite(c, art, 2, 720, 671, 860);
      for (let j = 0; j < 30; j++)
        glow(c, 280 + 31 * j, 450 + 90 * Math.sin(t + j), 10, "#aaffef");
    }
    c.restore();
  }
  function surface(c, s, r, w, art) {
    const { tile, images, line, glow, text } = art;
    const a = s.sites?.[r.n] || {},
      t = s.tick / 120;
    const plane = Journey.lane(s);
    if (plane) {
      const site = s.routes?.[plane + "/" + r.n];
      if (r.kind === "trial" || r.kind === "nadir") return;
      if (plane === -1) {
        if (!site?.broken)
          sprite(
            c,
            art,
            3,
            0,
            -190 + 168 * Math.max(0, Math.min(1, ((s.tick % 180) - 60) / 84)),
            214,
          );
        sprite(c, art, 7, 120, site?.cage ? -98 : 6, 129);
      } else if (r.n % 3 === 0) {
        sprite(c, art, plane === 1 ? 2 : 8, 0, 0, 295);
        if (site?.hosted || site?.temple) glow(c, 0, -92, 112, "#98fffd");
      } else if (site?.hp !== 0) {
        const x = ((site?.x ?? r.x + 2) - r.x) * 42;
        sprite(
          c,
          art,
          plane === 2 ? 5 : 1,
          x,
          Math.sin(t * 5) * 6,
          plane === 2 ? 238 : 147,
        );
        if (s.tick % 135 > 80) glow(c, x, -80, 55, "#ff793a");
      }
      return;
    }
    if (Matter.active(r.n)) Theatre.surface(c, s, r, w, art);
    else if (r.matter !== null) {
      const m = r.matter;
      const h = Math.min(225, w * 0.65);
      if (m !== 9) {
        c.save();
        if (m === 7 && a.open) c.globalAlpha = 0.3;
        sprite(c, art, m, 0, h * 0.57, w, h, "organic");
        if (m === 2) {
          c.translate(
            0,
            -110 -
              58 * Math.cos((tau * ((s.tick % 225) - 191)) / 225 + Math.PI),
          );
          c.scale(1, -1);
          sprite(c, art, 2, 0, h * 0.57, w, h, "organic");
        }
        c.restore();
      } else if (!a.clot) {
        for (let j = 0; j < 9; j++)
          glow(c, w * (j / 10 - 0.4), -9 + Math.sin(t + j) * 5, 42, "#991428");
      }
      if (m === 3)
        for (let j = 0; j < 6; j++)
          line(
            c,
            20 + j * 6,
            0,
            24 + j * 6 + 44 * Math.sin(t),
            -210,
            "#a76346",
            5,
          );
      if (m === 4 && a.burst && s.tick - a.burst < 235)
        for (let j = 0; j < 11; j++)
          glow(c, 127 * Math.sin(j + t), -48 - j * 9, 66, "#c7d44a");
      if (m === 6)
        eye(c, 0, 0, 63, {
          ...s,
          tick: Math.max(1, Math.sin(s.tick / 65) * 140),
        });
      if (m === 7 && a.wick) {
        if (a.open) sprite(c, art, 5, 0, 0, 132);
        else glow(c, 0, -75, 88, "#ffac39");
      }
    }
    if (a.shock > s.tick)
      for (let j = -5; j <= 5; j++)
        line(
          c,
          34 * j,
          0,
          34 * j + 32,
          Math.sin(s.tick + j) * 40,
          "#ffca7d",
          5,
        );
    if (a.burn && s.tick - a.burn < 470)
      for (let j = 0; j < 15; j++)
        glow(c, (j - 7) * 22, -32 - 31 * Math.sin(t * 7 + j), 46, "#ff7722");
    if (r.feature === "wall") {
      const breath =
        1 +
        0.06 * Math.sin(t * 3) +
        0.06 * Math.exp(-Math.max(0, s.tick - (s.lastBeat || 0)) / 14);
      c.save();
      c.scale(breath, 1 / breath);
      for (const [color, width] of [
        ["#311622", 28],
        ["#90504b", 13],
        ["#ce9276", 3],
      ]) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(-130, 8);
        c.bezierCurveTo(-130, -145, -88, -127, 0, -190);
        c.bezierCurveTo(88, -127, 130, -145, 130, 8);
        c.stroke();
      }
      c.restore();
      eye(c, 75, -99, 29, s, (s.x - r.x) * 42);
      if (s.tick % 320 < 65) sprite(c, art, 7, -89, -43, 117, 96, "beasts");
    }
    if ((r.n - Descent.starts[r.i]) % 50 === 23 && !a.cut)
      for (let j = -2; j <= 2; j++) {
        const edge = (j === 0 ? 1 : Math.sign(j)) * 328 - r.x * 42;
        line(c, edge, -38, j * 31, 0, "#a0d738", 7);
      }
    if (r.event) {
      const reach = Math.max(0, 1 - Math.abs((s.tick % 240) - 184) / 65);
      if (!(a.repulse > s.tick))
        sprite(c, art, 6, -453 + 455 * reach, 32, 222 + reach * 161);
    }
    if (r.feature === "idol" && a.divert) {
      c.save();
      c.translate(-135, -32);
      c.rotate((a.work || 0) * 0.35);
      for (let j = 0; j < 8; j++) {
        line(c, 0, 0, 52, 0, "#ebbb6a", 7);
        c.rotate(Math.PI / 4);
      }
      c.restore();
    }
    if (a.steam > s.tick)
      for (let j = 0; j < 8; j++)
        glow(c, -140 + j * 43, -((s.tick * 3 + j * 32) % 100), 18, "#ff5923");
    if (a.steam > s.tick)
      for (let j = 0; j < 14; j++)
        glow(c, 120 * Math.sin(j), -((s.tick + j * 9) % 130), 47, "#ffe6c8");
    if (a.stoneUntil > s.tick) line(c, -w / 2, -6, w / 2, -6, "#89828a", 22);
    if (a.breach || a.hidden) sprite(c, art, 8, -143, 0, 180);
    if (a.corrosion)
      for (let j = 0; j < 14; j++)
        glow(
          c,
          w * 0.45 * Math.sin(j * 43),
          -3 - ((j * 12 + s.tick) % 76),
          17,
          "#abfd44",
        );
    if (r.feature === "gut" && s.broken.includes(r.n))
      sprite(c, art, 8, 0, 0, 280);
    if (a.flood || a.breach) {
      if (!a.breach) {
        sprite(c, art, 3, -w / 2, 0, 230);
        const fill = Flow.total(s.flow.basins[r.n]) / r.w;
        for (let k = 0; k < Math.floor(10 * fill); k++) {
          const x = -w / 2 + 18 * Math.cos(k * 3),
            y = -143 + k * 10;
          line(
            c,
            x,
            y,
            -w / 2 + 18 * Math.cos((k + 1) * 3),
            y + 10,
            "#ffc5ac",
            3,
          );
        }
      } else
        for (let j = 0; j < 14; j++) {
          const d = Math.min(1, (s.tick - a.breach) / 90);
          glow(
            c,
            -w / 2 + Math.sin(j) * 132 * d,
            -22 + 310 * d * d - 155 * d,
            13 * (1 - d) + 1,
            "#ffcf9b",
          );
        }
    }
    if (r.anchor && r.vision < 0 && r.i === 1 && a.silk)
      for (let j = 0; j < 6; j++)
        line(c, -w / 2, j * 4, w / 2, Math.sin(j + t) * 14, "#ed9dbe", 7);
    function waveFill(height, color, edge) {
      c.save();
      const g = c.createLinearGradient(0, -height, 0, 75);
      g.addColorStop(0, edge);
      g.addColorStop(0.1, color + "ca");
      g.addColorStop(0.52, color + "98");
      g.addColorStop(1, color + "00");
      c.beginPath();
      for (let j = 0; j <= 64; j++) {
        const u = j / 64,
          x = (u - 0.5) * w;
        c.lineTo(
          x,
          -height * (0.42 + 0.58 * Math.sin(u * Math.PI)) +
            Math.sin(25 * u + 4 * t) * 4 +
            Math.cos(54 * u - 6 * t) * 2,
        );
      }
      c.strokeStyle = edge;
      c.lineWidth = 2;
      c.stroke();
      c.lineTo(w / 2, 76);
      c.lineTo(-w / 2, 76);
      c.closePath();
      c.fillStyle = g;
      c.fill();
      c.clip();
      for (let j = 0; j < 31; j++)
        glow(
          c,
          Math.cos(12 * j + 0.3 * t) * w * 0.5,
          34 - ((t * 33 + 89 * j) % (height + 54)),
          5,
          edge,
        );
      c.restore();
    }
    if (r.anchor && r.vision < 0 && r.i === 3 && a.gold) {
      waveFill(a.gold * 72, "#d88508", "#ffe695");
    }
    if (r.anchor && r.vision < 0 && r.i === 0) {
      waveFill((a.tide || 0) * 87, "#157998", "#bceae0");
    }
    const b = s.flow?.basins[r.n];
    if (b && Flow.total(b) / r.w > 0.48) {
      c.fillStyle = {
        blood: "#a50c3ca8",
        slime: "#88be1eaa",
        mud: "#663d2ece",
      }[Flow.material(b)];
      const level = (Flow.total(b) / r.w) * 67;
      waveFill(
        level,
        { blood: "#a50c3c", slime: "#88be1e", mud: "#663d2e" }[
          Flow.material(b)
        ],
        "#ffd797",
      );
    }
  }
  function middle(c, s, n, art) {
    const { px, screen, images, glow, line } = art;
    if (s.crossing) {
      const x = px(s.x),
        y = screen(s.y);
      const j = s.crossing.link;
      if (j === 0)
        line(c, px(s.crossing.x), screen(s.crossing.y), x, y, "#f2c985", 15);
      if (j === 1)
        for (let k = 0; k < 22; k++) {
          c.strokeStyle = "#cea666";
          c.lineWidth = 4;
          c.beginPath();
          c.ellipse(x, y - k * 20, 8, 15, 0, 0, tau);
          c.stroke();
        }
      if (j === 2) sprite(c, art, 7, x, y, 235);
      if (j === 3) glow(c, x, y - 50, 136, "#9dedff");
      if (j === 4)
        sprite(c, art, Descent.circle(n), x, y + 132, 374, 211, "wild");
    }
    if (s.back) return;
    for (const corpse of s.corpses || []) {
      if (!corpse.meat || Math.abs(corpse.n - n) > 3) continue;
      const y = screen(corpse.n * 5);
      sprite(c, art, 2, px(corpse.x), y, 87, 42, "viscera");
      for (let j = 0; j < 3; j++)
        sprite(
          c,
          art,
          2,
          px(corpse.scout) + j * 12,
          y + 5 * Math.sin(j + s.tick * 0.16),
          48,
          35,
          "wild",
        );
    }
    for (const p of s.tracks || [])
      line(
        c,
        px(p.x),
        screen(p.n * 5),
        px(p.x) + 8,
        screen(p.n * 5) - 3,
        "#211411",
        6,
      );
    const t = s.tick / 120;
    if (n % 60 >= 32 && n % 60 <= 38) {
      const echo = s.reflections?.[0];
      if (echo) {
        c.save();
        c.globalAlpha = 0.55;
        c.translate(px(echo.x), 508);
        c.scale(-echo.face, -1);
        Viscera.courier(c, { ...s, vx: echo.v }, images);
        c.restore();
      }
    }
    if (s.lost?.length && s.flow)
      for (const b of Object.values(s.flow.basins)) {
        const x = px(Descent.rowAt(b.n).x) + Math.sin(t + s.lost.at(-1)) * 114;
        if (!Flow.total(b)) continue;
        const y = screen(b.n * 5) - 10;
        for (let j = 0; j < 9; j++) {
          const py = (k) => y + Math.sin(t * 4 + k * 0.7) * 5;
          line(c, x + j * 7, py(j), x + 7 + j * 7, py(j + 1), "#b62536", 10);
          line(
            c,
            x + j * 7,
            py(j) - 4,
            x + 7 + j * 7,
            py(j + 1) - 4,
            "#fa9574",
            2,
          );
        }
        glow(c, x, y, 15, "#fbc873");
      }
    if (!s.back && n % 60 < 6 && Math.abs(Journey.epic(n).offset) > 10) {
      for (let j = 1; j < 6; j++) {
        const x = 80 + 95 * j,
          y = 680 - 40 * j + Math.sin(t * 2 + j) * 34;
        c.save();
        c.translate(x, y);
        c.rotate(Math.sin(t * 1.4 + j * 0.29) * 0.65);
        art.ledge(c, Descent.circle(n), t, 112);
        c.restore();
      }
    }
  }
  function hint(s) {
    if (s.done || s.secret) return "";
    if (s.crossing)
      return (
        Journey.links[s.crossing.link] +
        "  ·  " +
        Journey.planes[s.crossing.to + 1]
      );
    if (s.on === null || s.on === s.gate) return "";
    const r = Descent.rowAt(s.on);
    const l = Journey.lane(s);
    if (l === -1)
      return "X  Break the press   ·   E  Raise the cage   ·   F  Return";
    if (l)
      return r.n % 3 === 0
        ? (l === 1 ? "E  Visit the village" : "E  Explore the temple") +
            "   ·   Q  Move closer"
        : "X  Fight   ·   Q  Move closer";
    if (r.vision >= 0) return Abyss.hint(s, r);
    if (r.anchor) return Journey.instructions[r.i];
    const tip = Omens.hint(s, r) || Matter.hint(s, r);
    if (tip) return tip;
    if (s.sites?.[r.n]?.openRoute)
      return "Pressure wall broken   ·   E  Take the spillway";
    if (r.matter !== null)
      return (
        Journey.materials[r.matter] + "   ·   " + Journey.actions[r.matter]
      );
    const slot = (r.n - Descent.starts[r.i]) % 50;
    if (slot === 2)
      return "V  Divert jets to the wheel   ·   E  Valve   ·   X  Fracture";
    if (slot === 13) return "E  Release acid   ·   X  Stop the contraction";
    if (slot === 37) return "E  Pour lava and form a stone bridge";
    if (slot === 23) return "X  Cut the stretching slime";
    if ([3, 9, 16].includes(slot)) return Life.hint(s) + "   ·   V  Flood";
    return "";
  }
  return { background, surface, middle, hint };
})();
