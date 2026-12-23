globalThis.Theatre = (() => {
  const { sin, cos, PI } = Math;
  function tools(c, art) {
    const { tile, line, glow } = art;
    function prop(key, i, x, y, w, angle = 0, h = w * 0.66) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      tile(c, key, i, -w / 2, -h / 2, w, h);
      c.restore();
    }
    function ring(x, y, r, color, width = 3) {
      c.beginPath();
      c.arc(x, y, r, 0, 2 * PI);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    function drop(x, y, r, color) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, r, 0.72 * r, 0, 0, 7);
      c.fill();
      glow(c, x - r * 0.26, y - r * 0.3, r * 0.43, "#ffeec5");
    }
    function eye(x, y, w, b = 1) {
      c.save();
      c.translate(x, y);
      c.scale(1, Math.max(0.025, b));
      c.fillStyle = "#f4debe";
      c.beginPath();
      c.ellipse(0, 0, w, w * 0.49, 0, 0, 7);
      c.fill();
      drop(0, 0, w * 0.46, "#85232d");
      drop(1, 0, w * 0.24, "#100916");
      c.restore();
    }
    return { prop, ring, drop, eye, line, glow, tile };
  }
  function scene(c, s, art, e) {
    const { prop, ring, drop, eye, line, glow, tile } = tools(c, art);
    const id = e.id,
      a = s.sites?.[e.start] || {},
      p = Abyss.phase(s, e.start),
      u = p / 360,
      t = u * 2 * PI,
      v = sin(t),
      w = cos(t);
    const cx = 720,
      water = "#b71b39",
      gold = "#fbc568",
      ice = "#adf4ff",
      red = "#ff463b";
    c.save();
    c.globalAlpha = Math.min(1, (11 - Math.abs(e.offset)) / 4);
    const img = "vision" + (e.j - 1);
    tile(c, img, e.i, -40, -115 - e.offset * 7, 1520, 1013);
    c.fillStyle = "#08071c59";
    c.fillRect(0, 0, 1440, 810);
    if (a.resolved) {
      glow(c, 720, 355, 290, "#95ffdc");
      c.globalAlpha *= 0.36;
    }
    const each = (count, fn) => {
      for (let j = 0; j < count; j++)
        fn(j, (j * 419) % 1430, (j * 173 + u * 850) % 850);
    };
    const sides = (fn) => {
      for (const d of [-1, 1]) fn(d);
    };
    const chain = (x, y) => {
      line(c, x, 0, x, y, "#563f33", 6);
      for (let k = 0; k < y; k += 20) ring(x, k, 7, gold, 1);
    };
    const rise = (color, n) =>
      each(n, (j, x, y) => glow(c, x, 810 - y, 8 + (j % 13), color));
    const ghost = (i, x, y, z) => prop("spirits", i, x, y, z);
    const blade = (x, y, angle) => prop("angel", 3, x, y, 430, angle);
    switch (id) {
      case 0:
        each(18, (j, x) =>
          eye(
            90 + (j % 6) * 248 + 22 * v,
            112 + Math.floor(j / 6) * 256,
            25,
            0.45 + 0.52 * sin(t + j),
          ),
        );
        break;
      case 1:
        each(13, (j) =>
          ghost(
            2,
            ((j * 141 + u * 280) % 1740) - 120,
            548 + 23 * sin(3 * t + j),
            186,
          ),
        );
        break;
      case 2:
        each(7, (j) => {
          const x = j * 224 + 100 * sin(t + j),
            y = 165 + (j % 3) * 133;
          line(c, j * 224, 0, x, y, gold, 4);
          prop("relicArt", 7, x, y, 190, sin(t + j) * 0.42);
        });
        break;
      case 3:
        each(40, (j, x, y) => {
          c.save();
          c.translate(x, 810 - y);
          c.rotate(t + j);
          c.fillStyle = "#efdfb7bd";
          c.fillRect(-18, -11, 36, 22);
          line(c, -12, 0, 9, 0, "#523641");
          c.restore();
        });
        break;
      case 4:
        if (p < 240)
          each(4, (j) =>
            ring(720, 515, 135 + j * 44 + sin(t * 1.5) * 70, "#d5f5fa6e"),
          );
        break;
      case 5:
        eye(720, 173, 119, p < 260 ? 1 : 0.06);
        rise(gold, 35);
        break;
      case 6:
        sides((d) => {
          prop("viscera", 3, 720 + 350 * d, 269, 284 + 87 * Math.max(0, d * v));
          line(c, 720 + d * 340, 265, 720, 130 + 38 * v, water, 14);
        });
        break;
      case 7:
        each(7, (j) =>
          ghost(
            0,
            720 + 561 * cos(t + j * 0.9),
            380 + 220 * sin(t + j * 0.9),
            150 + 55 * sin(t + j * 0.9),
          ),
        );
        break;
      case 8:
        each(32, (j) =>
          line(
            c,
            105 + j * 40,
            0,
            216 + j * 32 + 90 * sin(t + j * 0.1),
            90 + 530 * u,
            "#fff5e78b",
            3,
          ),
        );
        break;
      case 9:
        sides((d) => {
          for (let j = 0; j < 8; j++)
            line(
              c,
              720 + 660 * d,
              745,
              720 + d * (326 + 92 * sin(t + j)),
              300 + 55 * j,
              "#863139",
              11,
            );
          prop("organic", 2, 720 + 329 * d, 311 + 80 * v, 320, t);
        });
        break;
      case 10:
        sides((d) => {
          const x = 720 + d * (105 + 440 * Math.abs(v));
          chain(x, 341);
          prop("idols", 1, x, 366, 430, d * v * 0.7);
        });
        break;
      case 11:
        each(24, (j, x, y) => glow(c, x + 110 * sin(t + j), y, 127, "#ea77bc"));
        break;
      case 12:
        each(8, (j) =>
          prop("organic", 2, 180 + j * 160, 547 + 35 * sin(3 * t + j), 190),
        );
        break;
      case 13:
        each(53, (j, x, y) =>
          drop(
            720 + sin(j * 43) * y * 0.56,
            175 + (y % 610),
            7 + (j % 9),
            "#abca25",
          ),
        );
        break;
      case 14:
        each(8, (j) => {
          prop(
            "organic",
            2,
            j * 195,
            196 + 91 * sin(2 * t + j * 0.22),
            216,
            PI,
          );
          prop("organic", 2, j * 195, 632 - 77 * sin(2 * t + j * 0.22), 216);
        });
        break;
      case 15:
        each(62, (j, x, y) =>
          prop(
            "wild",
            2,
            (x + u * 1200) % 1440,
            450 + y * 0.32,
            78 + 18 * sin(j + t),
            sin(3 * t + j) * 0.3,
          ),
        );
        break;
      case 16:
        ring(720, 338, 150 + u * 110, "#d3ed698c", 12);
        rise("#c4f452", 56);
        break;
      case 17:
        each(6, (j) => {
          const x =
            ((j * 270 + (a.resolved ? -1 : 1) * u * 530 + 1620) % 1620) - 80;
          chain(x, 170);
          blade(x, 298 + 72 * sin(t + j), 0.35 * v);
        });
        break;
      case 18:
        sides((d) => prop("relicArt", 3, 720 + 340 * d, 160 - 148 * v, 457));
        rise(gold, 50);
        break;
      case 19:
        sides((d) =>
          prop(
            "viscera",
            4,
            720 + d * (600 - 100 * (a.coins || 0)),
            372,
            504,
            d * (1.54 + 0.26 * v),
          ),
        );
        break;
      case 20:
      case 21:
        each(97, (j, x, y) =>
          drop(
            720 + (id === 20 ? 0.38 : 0.87) * (x - 720),
            y,
            4 + (j % 8),
            gold,
          ),
        );
        if (id === 21)
          sides((d) => {
            chain(720 + d * 398, 362 + d * 175 * v);
            prop("relicArt", 7, 720 + d * 398, 362 + d * 175 * v, 255);
          });
        break;
      case 22:
        each(31, (j, x) =>
          line(
            c,
            x,
            728,
            x + sin(j) * 43,
            728 - u * (223 + j * 12),
            gold,
            5 + (j % 14),
          ),
        );
        break;
      case 23:
        each(6, (j) => ghost(5, 152 + j * 220, 220 + 142 * sin(t + j), 147));
        break;
      case 24:
        each(14, (j, x, y) =>
          line(c, x, 260, x + 32 * sin(j), 263 + y * u * 0.6, water, 10),
        );
        break;
      case 25:
        each(6, (j) => {
          const f = (u + j / 6) % 1;
          glow(c, 1440 * f, 450 - 963 * f * (1 - f), 47, red);
          line(
            c,
            1440 * f - 57,
            475 - 963 * f * (1 - f),
            1440 * f,
            450 - 963 * f * (1 - f),
            gold,
            5,
          );
        });
        break;
      case 26:
        sides((d) =>
          blade(720 + d * (246 + 221 * w), 365, d * (0.6 + u * 1.3)),
        );
        break;
      case 27:
        prop("viscera", 4, 720 + 355 * v, 531 + 124 * w, 680, 1.5 * v);
        break;
      case 28:
        ring(720, 372, 287, "#c38c5b", 14);
        each(12, (j) => {
          const q = t + (j * PI) / 6;
          line(
            c,
            720,
            372,
            720 + 287 * cos(q),
            372 + 287 * sin(q),
            "#9d6439",
            7,
          );
          blade(720 + 294 * cos(q), 372 + 294 * sin(q), q - 1.57);
        });
        break;
      case 29:
        each(11, (j, x) => prop("viscera", 4, x, 650 - 111 * sin(t + j), 225));
        break;
      case 30:
        rise("#ffa767", 108);
        prop("idols", 5, 720, 556, 680 * u);
        break;
      case 31:
        each(9, (j) => {
          const x = j * 160 + 82;
          line(c, x, 0, x, 215 + 100 * sin(t + j), "#b47153", 17);
          glow(c, x, 215 + 100 * sin(t + j), 49, gold);
        });
        break;
      case 32:
        each(7, (j) => ring(720, 241, ((j + u * 3) % 7) * 104, ice, 2));
        break;
      case 33:
        rise(red, 69);
        each(6, (j) => ghost(6, j * 233, 611 - 432 * u, 185));
        break;
      case 34:
        each(3, (j) => {
          const x = 310 + j * 410,
            y = 233 + 108 * cos(3 * t + j);
          chain(x, y);
          glow(c, x, y, 178, red);
          drop(x, y, 62, gold);
        });
        break;
      case 35:
        each(Math.min(13, 1 + (s.chronicle?.kills || 0)), (j) =>
          ghost(3, 133 + j * 95, 516 + 54 * sin(t + j), 132),
        );
        break;
      case 36:
        each(60, (j, x, y) =>
          line(
            c,
            x,
            y,
            x + 121 * sin(j),
            y - 113,
            sin(j + t * 4) > 0.68 ? gold : water,
            5,
          ),
        );
        break;
      case 37:
        each(13, (j) =>
          line(
            c,
            j * 125,
            0,
            j * 125 + 74 * sin(t + j),
            810,
            water,
            10 + 7 * cos(t + j),
          ),
        );
        break;
      case 38:
        each(18, (j, x) => prop("viscera", 2, x, 536 + 112 * cos(t + j), 151));
        break;
      case 39:
        prop("viscera", 4, 416 + 365 * u, -177 + 1090 * u * u, 885, t);
        break;
      case 40:
        each(8, (j) => {
          const x = j * 192 + 45 * v;
          chain(x, 130 + 80 * (j % 3));
          prop("viscera", 3, x, 176 + 80 * (j % 3), 157 + 23 * sin(j + t * 4));
        });
        break;
      case 41:
        each(23, (j, x, y) => blade(x, Math.min(582, y), sin(j) * 0.35));
        break;
      case 42:
        each(14, (j) =>
          tile(
            c,
            "vision2",
            7,
            j * 112,
            -711 + u * 913 + 98 * sin(j),
            115,
            734,
          ),
        );
        break;
      case 43:
        each(9, (j) =>
          prop("angel", 5, 114 + j * 151, 197 + 73 * sin(t + j), 142, 0.25 * v),
        );
        break;
      case 44:
        c.save();
        c.translate(720 - 42 * s.x + 65 * sin(t), 390);
        c.scale(-s.face, 1);
        Viscera.courier(c, s, art.images);
        c.restore();
        break;
      case 45:
        sides((d) => {
          chain(720 + 381 * d, 272 + 133 * d * v);
          prop("angel", 5, 720 + 381 * d, 272 + 133 * d * v, 241);
        });
        break;
      case 46:
        each(12, (j) =>
          prop(
            "ledges",
            7,
            120 + j * 109,
            474 - 21 * j + 132 * sin(j * 0.3 + t),
            183,
            0.24 * v,
          ),
        );
        break;
      case 47:
        each(3 - (a.strings || 0), (j) =>
          line(c, 220 + j * 442, 0, art.px(s.x) + 32 * j, 329, ice, 2),
        );
        break;
      case 48:
        each(19, (j, x) =>
          prop("angel", 4, x, 515 + 77 * sin(j), 125, v * 0.5),
        );
        break;
      case 49:
        each(17, (j, x, y) =>
          eye(x + 25 * v, 456 + y * 0.31, 41, 0.56 + 0.45 * cos(t + j * 0.24)),
        );
        break;
      case 50:
        sides((d) => ghost(1, 720 + d * 285 * w, 310 + 55 * d * v, 370));
        break;
      case 51:
        prop("wild", 8, 2000 - 2600 * u, 500 - 116 * v, 1588, 0.11 * v);
        break;
      case 52:
        rise(ice, 87);
        glow(c, 698, 498, 290 * (1 - u), gold);
        break;
      case 53:
        each(6, (j) =>
          prop(
            "relics",
            8,
            130 + j * 258,
            60 + 163 * u + 61 * cos(j + t),
            396,
            PI + 0.1 * v,
          ),
        );
        break;
    }
    c.restore();
  }
  function surface(c, s, r, w, art) {
    const { prop, drop, line, glow } = tools(c, art),
      p = Matter.profile(r.n),
      a = s.sites?.[r.n] || {};
    if (!p) {
      for (let j = 0; j < 4; j++)
        glow(
          c,
          (j - 1.5) * 84,
          -32,
          31,
          a.solved || a.sequence?.length > j ? "#bcffdb" : "#db7652",
        );
      return;
    }
    const { m, i } = p,
      color = Matter.tones[m],
      t = s.tick / 55;
    c.save();
    if (m === 12) c.globalAlpha = 0.65 - 0.28 * (a.sag || 0);
    if (a.pop || a.cut) c.globalAlpha = 0.38;
    if (i >= 0) prop("ledges", i, 0, 46, w, 0, 143);
    prop(
      m < 9 ? "flesh" : "organic",
      m < 9 ? m : [8, 2, 3, 6, 7][m - 9],
      0,
      26,
      w,
      0,
      164 + 12 * sin(t),
    );
    if (m === 11 && !a.cut)
      for (let j = -9; j <= 9; j++)
        line(c, j * 27, -175, j * 24 + 28 * sin(t + j), 0, color, 4);
    if (m === 13)
      for (let j = 0; j < 1 + (a.crack || 0) * 4; j++)
        line(
          c,
          sin(j * 23) * w * 0.45,
          0,
          sin(j * 23) * w * 0.45 + 26,
          63,
          color,
          3,
        );
    else
      for (let j = 0; j < 17; j++)
        drop(
          (j / 16 - 0.5) * w,
          7 + 9 * sin(t + j),
          m === 0 ? 13 + 8 * (a.pressure || 0) : 4 + (j % 5),
          color,
        );
    if (m === 9) glow(c, (a.ink ?? -7) * 42, -18, 66, color);
    c.restore();
  }
  function room(c, s, tile, i) {
    const k = Campaign.at(s.on).rooms ?? 0;
    tile(
      c,
      "chapels",
      i,
      -80 - (k % 3) * 131,
      -85 - 47 * (k % 4),
      1600 + 145 * (k % 3),
      1040 + 100 * (k % 4),
    );
    for (let j = 0; j < k + 1; j++)
      tile(
        c,
        k % 2 ? "organic" : "relicArt",
        (i + j) % 9,
        ((j + 1) * 1440) / (k + 2) - 98,
        498 + 48 * sin(j + s.tick / 64),
        196,
        130,
      );
    c.save();
    c.fillStyle = "#08092166";
    c.fillRect(0, 0, 1440, 810);
    for (const d of [-1, 1])
      tile(
        c,
        k % 2 ? "viscera" : "angel",
        k % 9,
        475 + d * 460,
        209 + 37 * sin(s.tick / 85 + k),
        510,
        340,
      );
    c.restore();
  }
  function minor(c, s, r, d, y, art) {
    const { prop, eye, line, glow, drop } = tools(c, art);
    const id = r.i * 5 + (d.minor % 5),
      z = Math.floor(d.minor / 5);
    const t = s.tick / (89 - 12 * z),
      u = (t % (2 * PI)) / (2 * PI),
      v = sin(t),
      w = cos(t);
    const x = [312, 1024, art.px(s.x) - 141, 913][z];
    c.save();
    c.translate(x, y - 67);
    c.scale(z === 1 ? -1 : 1, 1);
    c.globalAlpha = 0.78;
    const item = (key, j, dx = 0, dy = 0, size = 185, angle = 0) =>
      prop(key, j, dx, dy, size, angle);
    const hand = (xx, yy, rot) => item("viscera", 4, xx, yy, 170, rot);
    const echo = () => {
      c.save();
      c.translate(v * 68, 31);
      c.scale(-s.face, 0.85);
      Viscera.courier(c, s, art.images);
      c.restore();
    };
    for (let i = 0; i < (z === 1 ? 3 : z === 3 ? 2 : 1); i++) {
      if (i) {
        c.translate(118, 13);
        c.globalAlpha *= 0.56;
      }
      switch (id) {
        case 0:
          item("idols", 0);
          hand(31 * v, -40, v);
          break;
        case 1:
          item("spirits", 2, 122 * v, 20 * w);
          break;
        case 2:
          if (Math.abs(s.vx) < 1) item("spirits", 3, 0, 14 * v);
          break;
        case 3:
          item("relicArt", 0, 44 * v, 0, 211, v * 0.52);
          break;
        case 4:
        case 39:
          echo();
          break;
        case 5:
        case 19:
          hand(v * 85, w * 22, v);
          break;
        case 6:
          for (let j = 0; j < 8; j++)
            line(c, -62, j * 13 - 40, 115 * w, 59 - j * 8, "#f7dccc", 4);
          break;
        case 7:
          item("wild", 1, 0, -16 * v, 140 + 55 * w);
          break;
        case 8:
          item("angel", 5, 0, 0, 184, (s.x - r.x) * 0.08);
          eye(2, -3, 16, 0.8);
          break;
        case 9:
        case 20:
          for (const b of [-1, 1])
            item(
              id === 9 ? "spirits" : "beasts",
              id === 9 ? 0 : 4,
              b * (83 + 49 * v),
              0,
              142,
              b * w,
            );
          break;
        case 10:
        case 24:
        case 40:
          for (let j = 0; j < 9; j++)
            glow(
              c,
              48 * sin(j),
              -((u + j / 9) % 1) * 132,
              21,
              id === 40 ? "#99ddff" : "#bea444",
            );
          break;
        case 11:
          item("wild", 2, 101 * v, 0, 125);
          c.globalAlpha = 0.5;
          item("organic", 6);
          break;
        case 12:
          item("organic", 4, 0, 0, 233 * u);
          break;
        case 13:
        case 32:
          for (const b of [-1, 1])
            item("viscera", 0, b * (83 + 39 * w), 0, 186, b * 1.57);
          break;
        case 14:
          line(c, 0, -190, art.px(s.x) - x, 42, "#ccedb7", 4);
          break;
        case 15:
          for (let j = 0; j < 19; j++)
            drop(142 * v * sin(j), 80 * w * cos(j), 8, "#ffb837");
          break;
        case 16:
        case 26:
          item("idols", r.i, 0, 36 * u, 193 - 70 * u);
          drop(10, 81 * u, 9, "#f9b346");
          break;
        case 17:
          item("relics", 3, 0, 0, 220 + 34 * v);
          break;
        case 18:
          item("idols", 3);
          item("wild", 3, 14 + 31 * v, 9, 89);
          break;
        case 21:
          item("angel", 2, 0, v * 37, 184, v);
          break;
        case 22:
        case 31:
          for (let j = 0; j < 24; j++)
            drop(88 * sin(j), 64 - 196 * ((u + j * 0.29) % 1), 7, "#c90924");
          break;
        case 23:
          if (w > 0.71) glow(c, 0, 0, 162, "#ff8844");
          break;
        case 25:
          item("angel", 0, 0, s.face > 0 ? 23 : -28, 200, v * 0.16);
          break;
        case 27:
          item("angel", 1, 77 * v, 0, 202, u * PI);
          break;
        case 28:
          item("relicArt", 6, 0, 14 * v, 183, 0.22 * w);
          break;
        case 29:
          c.globalAlpha = 0.6 + 0.4 * w;
          item("spirits", 6, 0, -42 * u);
          break;
        case 30:
        case 33:
          item("organic", 0, s.attack ? 46 : 14 * sin(9 * t), 0, 175, v * 0.16);
          break;
        case 34:
        case 36:
          eye(0, 0, 69, 0.5 + 0.5 * v);
          break;
        case 35:
          glow(c, 0, 0, 80, "#fdee97");
          item("organic", 2, 0, 64, 120 * u);
          break;
        case 37:
          item("beasts", 7, 111 * v, 0, 131, PI);
          break;
        case 38:
          item("relicArt", 8, 195 * v, 0, 176);
          break;
        case 41:
          drop(0, 88 * Math.max(v, 0), 18, v > 0 ? "#b51035" : "#99eaff");
          break;
        case 42:
          for (let j = 0; j < 6; j++)
            line(c, 0, 0, 77 * sin(j) + s.x * 21, 83 * cos(j), "#d3fbff");
          break;
        case 43:
          item("spirits", 8, 0, 0, 95 + 151 * u);
          break;
        case 44:
          item("idols", Math.floor(s.tick / 380) % 8, 0, 0, 194 + 14 * w);
          break;
      }
    }
    c.restore();
  }
  function rare(c, s, art) {
    const e = s.omen;
    if (!e) return;
    const { prop, ring, glow, eye, line, drop } = tools(c, art);
    const u = Math.min(1, (s.tick - e.t) / 710),
      t = u * PI * 2,
      v = sin(t),
      x = art.px(s.x);
    c.save();
    c.globalAlpha = 0.69;
    switch (e.id) {
      case 0:
        if (Math.abs(s.x) > 1) prop("spirits", 8, 720 - s.x * 42, 347, 628);
        break;
      case 1:
      case 17:
        for (let j = 0; j < 141; j++)
          prop(
            "wild",
            e.id === 1 ? j % 9 : 8,
            (j * 587) % 1460,
            874 - ((j * 53 + u * 2417) % 910),
            52,
          );
        break;
      case 2:
      case 22:
        glow(c, 720, 197, 215, "#d51531");
        for (let j = 0; j < 70; j++)
          drop(
            720 + (1 - sin(PI * u)) * 618 * sin(j),
            192 + (1 - sin(PI * u)) * ((j * 17) % 587),
            10,
            "#a4122b",
          );
        break;
      case 3:
      case 23:
        for (let j = 0; j < 9; j++)
          prop(
            e.id === 3 ? "flesh" : "organic",
            j,
            162 * j,
            951 * u + 65 * sin(j),
            307,
            v,
          );
        break;
      case 4:
        prop("spirits", 7, x - 63, 370, 55 + u * 132);
        break;
      case 5:
      case 25:
        prop(
          e.id === 5 ? "beasts" : "relics",
          5,
          720,
          -600 + u * 2196,
          1374,
          t * 0.32,
        );
        break;
      case 6:
        prop("spirits", 3, 1460 * u, 238, 294);
        break;
      case 7:
        prop("organic", 2, 720, 104, 770 + 230 * v, PI);
        break;
      case 8:
      case 16:
        for (let j = 0; j < 8; j++)
          prop("spirits", e.id === 8 ? 2 : 3, u * 2310 - j * 184, 492, 194);
        if (e.id === 8) prop("relicArt", 7, u * 2310 - 556, 387, 292);
        break;
      case 9:
        prop("spirits", 1, 444, 100 + 681 * v * v, 330, v);
        break;
      case 10:
      case 21:
        for (let j = 0; j < 23; j++)
          prop(
            "angel",
            e.id === 10 ? 3 : 7,
            (j * 307) % 1440,
            (u * 1667 + 57 * j) % 929,
            116,
            t + j,
          );
        break;
      case 11:
      case 29:
        for (let j = 0; j < 48; j++)
          glow(
            c,
            (j * 211) % 1440,
            831 - 413 * sin(t / 2) + 61 * sin(j + t),
            136,
            e.id === 11 ? "#400a49" : "#cdf9ff",
          );
        break;
      case 12:
        prop("relicArt", 0, 721, 222, 572, v * 0.56);
        break;
      case 13:
        prop("viscera", 2, 1598 * u, u * u * 882, 405, t);
        break;
      case 14:
        for (let j = 0; j < 9; j++)
          prop("spirits", 6, 169 * j, 204 + 150 * sin(t + j), 204);
        break;
      case 15:
        for (let j = 0; j < 40; j++)
          glow(
            c,
            (j * 103) % 1440,
            840 - ((u * 880 + 24 * j) % 830),
            21,
            "#8effec",
          );
        break;
      case 18:
        for (let j = 0; j < 60; j++)
          glow(c, (u * 2100 + j * 117) % 1450, (j * 189) % 745, 31, "#ff6428");
        break;
      case 19:
        prop("angel", 5, x + 251 * v, 204, 232);
        break;
      case 20:
        ring(720, 313, 215, "#f96c5d");
        line(c, 720, 313, 720 + 193 * v, 313 + 193 * cos(t), "#f27d65", 6);
        break;
      case 24:
        prop("wild", 2, 1420 * u, 463, 609, v * 0.25);
        break;
      case 26:
        for (let j = 0; j < 14; j++)
          line(c, j * 121, 0, 113 * j + 133 * sin(t + j), 761, "#b52339", 10);
        break;
      case 27:
        ring(x, 313, u * 538, "#bcdeeb", 8);
        break;
      case 28:
        c.translate(x + 212 * v, 423);
        c.scale(-1, 1);
        Viscera.courier(c, s, art.images);
        break;
    }
    c.restore();
  }
  function front(c, s, n, art) {
    if (s.secret || s.back) return;
    const { prop, drop, line, glow, eye } = tools(c, art),
      { px, screen } = art;
    for (let k = Math.max(0, n - 3); k <= Math.min(6000, n + 3); k++) {
      const d = Campaign.at(k),
        r = Descent.rowAt(k),
        y = screen(k * 5),
        t = s.tick / 80;
      if (d.story !== undefined) {
        const j = d.story,
          known = s.chronicle?.fragments.includes(j);
        glow(c, 452, y - 117, 184, known ? "#aefbee" : "#ffde84");
        prop("angel", j, 452, y - 111 + 11 * sin(t), 377, 0.065 * sin(t));
        prop("angel", 7, 452, y - 208, 114, t * 0.27);
        if (j === 6 && known) eye(431, y - 130, 17, 0.8);
        if (s.on === k) art.text(c, Campaign.relics[j][2], 720, 671, 21);
      }
      if (d.minor !== undefined) minor(c, s, r, d, y, art);
      if (d.statues !== undefined) {
        const j = d.statues;
        prop("angel", j, px(r.x) + 182, y - 118, 198, 0.17 * sin(t + j));
        prop("relics", r.i, px(r.x) + 182, y - 12, 185);
      }
      if (d.rest !== undefined) {
        for (let j = 0; j < 14; j++)
          glow(
            c,
            500 + j * 34,
            y - 60 + 48 * sin(t + j),
            17,
            d.rest ? "#ffa477" : "#95ffd2",
          );
      }
      if (d.giants !== undefined) {
        c.save();
        c.globalAlpha = 0.47;
        prop(
          ["wild", "beasts", "idols"][d.giants],
          r.i,
          720 + 231 * sin(t * 0.4),
          y,
          1237,
          0.15 * cos(t),
        );
        c.restore();
      }
    }
    for (const p of s.chunks || [])
      drop(px(p.x), screen(p.y), 6 + (p.age % 4), Matter.tones[p.m]);
    if (s.strand)
      line(c, px(s.strand.x), screen(s.strand.y), px(s.x), 390, "#cdffdb", 5);
    rare(c, s, art);
  }
  return { scene, surface, front, room };
})();
