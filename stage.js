// Bühne rund um die Scheibe.
// Gezeichnet wird in "Bühnen-Koordinaten" (450 x 800), so wie man sie in der Totale sieht.
// view: 0 = Totale, 1 = nah an der Scheibe. Alles dazwischen ist die Kamerafahrt.

const WIDE_ZOOM = 0.26;       // Kamera-Zoom in der Totale
const STAGE_BOARD_Y = 235;    // Höhe der Scheibe in der Totale
const FLOOR_Y = 392;          // Hier trifft die Wand auf den Boden
const OCHE_Y = 604;           // Hier stehen die Füße am Oche
const STAND_RANGE = 72;       // So weit kann man am Oche zur Seite rücken
const PULL_SPOT = { x: 163, y: 434 }; // Hier steht man beim Ziehen der Pfeile

// Jeder Austragungsort ist ein Datensatz. paintWall zeichnet die eigene Wand.
const VENUES = {
  tvFinal: {
    title: ["DART PRO 2027", "GRAND FINALS"],
    city: "VIERSEN",
    brands: ["KNOLLE FRITTEN", "TUNGSTA", "OCHE COLA", "NORDWIND AIR"],
    surround: 0x3b2568,
    surroundDark: 0x2a1a4c,
    accent: 0x9b5cff,
    accentLight: 0xd3b5ff,
    metal: 0x8d84a3,
    floorTop: 0x1c1529,
    floorBottom: 0x07060b,
    scoreboard: { head: 0x2a1a4c, accent: 0x7a3df0, accentLight: 0xd3b5ff },
    paintWall: paintRayWall
  }
};

// Die 20 Felder der Scheibe strahlen als Paneele über die ganze Wand
function paintRayWall(wall, venue) {
  const cx = GAME_WIDTH / 2;
  const cy = STAGE_BOARD_Y;
  const corner = (index, radius) => {
    const angle = Phaser.Math.DegToRad(-99 + index * 18);
    return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
  };
  const radii = [60, 128, 205, 520];
  const shades = [[0x1d152c, 0x120d1c], [0x120d1c, 0x1a1327], [0x171022, 0x0c0913]];

  shades.forEach((pair, ring) => {
    for (let i = 0; i < 20; i++) {
      const [a, b] = [corner(i, radii[ring]), corner(i + 1, radii[ring])];
      const [c, d] = [corner(i + 1, radii[ring + 1]), corner(i, radii[ring + 1])];
      wall.fillStyle(pair[i % 2]);
      wall.fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y);
      wall.fillTriangle(a.x, a.y, c.x, c.y, d.x, d.y);
    }
  });

  // Metallkanten zwischen den Paneelen
  const edge = (radius, width, color, alpha) => {
    wall.lineStyle(width, color, alpha);
    for (let i = 0; i < 20; i++) {
      const [a, b] = [corner(i, radius), corner(i + 1, radius)];
      wall.lineBetween(a.x, a.y, b.x, b.y);
    }
  };
  wall.lineStyle(0.8, venue.metal, 0.35);
  for (let i = 0; i < 20; i++) {
    const [a, b] = [corner(i, 84), corner(i, 520)];
    wall.lineBetween(a.x, a.y, b.x, b.y);
  }
  edge(205, 1.6, venue.metal, 0.75);
  edge(199, 0.8, venue.metal, 0.4);

  // Leuchtband
  edge(128, 10, venue.accent, 0.07);
  edge(128, 6, venue.accent, 0.16);
  edge(128, 2, venue.accentLight, 0.95);
}

function createStage(scene, layer, venue, looks) {
  const factor = 1 / WIDE_ZOOM;
  const camera = scene.cameras.main;
  const centerX = GAME_WIDTH / 2;

  // Gruppe, deren Inhalt in Bühnen-Koordinaten liegt
  const createGroup = (depth) => {
    const group = scene.add.container(0, 0).setDepth(depth);
    layer.add(group);
    return group;
  };
  // Vergrößert eine Gruppe um die Scheibe herum
  const placeGroup = (group, zoom) => {
    group.setScale(factor * zoom);
    group.setPosition(BOARD_X - centerX * factor * zoom, BOARD_Y - STAGE_BOARD_Y * factor * zoom);
  };

  const back = createGroup(-10);
  const actors = createGroup(5);
  placeGroup(back, 1);

  const addGraphics = () => {
    const graphics = scene.add.graphics();
    back.add(graphics);
    return graphics;
  };
  const addText = (x, y, content, size, color, weight = "bold") => {
    const text = scene.add.text(x, y, content, { fontFamily: "Arial", fontStyle: weight, fontSize: size, color: color })
      .setOrigin(0.5).setResolution(3);
    back.add(text);
    return text;
  };
  const toCss = (color) => "#" + color.toString(16).padStart(6, "0");

  // ---------- Wand ----------
  const wall = addGraphics();
  venue.paintWall(wall, venue);
  wall.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.75, 0.75, 0, 0);
  wall.fillRect(-80, -290, 610, 420); // nach oben dunkler

  // ---------- Boden ----------
  const floor = addGraphics();
  floor.fillGradientStyle(venue.floorTop, venue.floorTop, venue.floorBottom, venue.floorBottom, 1);
  floor.fillRect(-80, FLOOR_Y, 610, 500);
  // Lichtband spiegelt sich im glänzenden Boden
  floor.fillGradientStyle(venue.accent, venue.accent, venue.accent, venue.accent, 0.16, 0.16, 0, 0);
  floor.fillRect(-80, FLOOR_Y, 610, 120);

  // Laufsteg: zwei kräftige Streifen bis zum Oche
  const stripX = (side, y, offset) => centerX + side * (34 + offset + (y - FLOOR_Y) * 0.29);
  [-1, 1].forEach((side) => {
    const [y1, y2] = [FLOOR_Y, 800];
    floor.fillStyle(venue.accent);
    floor.fillTriangle(stripX(side, y1, 0), y1, stripX(side, y1, 5), y1, stripX(side, y2, 22), y2);
    floor.fillTriangle(stripX(side, y1, 0), y1, stripX(side, y2, 22), y2, stripX(side, y2, 0), y2);
  });

  // Oche mit Leuchtkante
  const ocheY = OCHE_Y - 32;
  floor.fillStyle(0x0b0910);
  floor.fillRect(centerX - 88, ocheY, 176, 12);
  floor.fillStyle(venue.accent, 0.25);
  floor.fillRect(centerX - 90, ocheY - 3, 180, 8);
  floor.fillStyle(venue.accentLight);
  floor.fillRect(centerX - 88, ocheY, 176, 3);

  // ---------- Sponsorenleiste ----------
  floor.fillStyle(0x08070d);
  floor.fillRect(-80, FLOOR_Y - 27, 610, 27);
  floor.lineStyle(1, venue.metal, 0.6);
  floor.lineBetween(-80, FLOOR_Y - 27, 530, FLOOR_Y - 27);
  venue.brands.forEach((brand, index) => {
    addText(56 + index * 113, FLOOR_Y - 13, brand, "10px", "#d9d5e6");
  });

  // ---------- Bodenstrahler ----------
  const spots = addGraphics().setBlendMode(Phaser.BlendModes.ADD);
  [20, 118, 332, 430].forEach((x) => {
    const lean = (x - centerX) * 0.08;
    for (let i = 1; i <= 3; i++) {
      spots.fillGradientStyle(venue.accent, venue.accent, venue.accent, venue.accent, 0.13, 0, 0, 0);
      spots.fillTriangle(x, FLOOR_Y + 4, x + lean - 16 * i, FLOOR_Y - 230, x + lean + 16 * i, FLOOR_Y - 230);
    }
    spots.fillStyle(0xffffff, 0.9);
    spots.fillEllipse(x, FLOOR_Y + 5, 11, 4);
  });

  // ---------- Surround um die Scheibe ----------
  const ring = addGraphics();
  ring.fillStyle(0x000000, 0.45);
  ring.fillCircle(centerX + 3, STAGE_BOARD_Y + 5, 80);
  ring.fillStyle(venue.surroundDark);
  ring.fillCircle(centerX, STAGE_BOARD_Y, 78);
  ring.fillStyle(venue.surround);
  ring.fillCircle(centerX, STAGE_BOARD_Y, 75.5);
  // Licht von oben: nach innen heller
  for (let radius = 74; radius > 54; radius -= 4) {
    ring.fillStyle(0xffffff, 0.022);
    ring.fillCircle(centerX, STAGE_BOARD_Y - 4, radius);
  }
  ring.lineStyle(0.7, venue.accentLight, 0.5);
  ring.strokeCircle(centerX, STAGE_BOARD_Y, 75.5);

  addText(centerX, 347, venue.city.split("").join(" "), "15px", "#ffffff");

  // ---------- Turnierschild mit Lichtkante ----------
  const sign = addGraphics();
  const signShape = (grow) => [
    { x: 105 - grow, y: 98 }, { x: 122 - grow * 0.6, y: 72 - grow }, { x: 328 + grow * 0.6, y: 72 - grow },
    { x: 345 + grow, y: 98 }, { x: 328 + grow * 0.6, y: 124 + grow }, { x: 122 - grow * 0.6, y: 124 + grow }
  ];
  [[11, 0.07], [7, 0.13], [4, 0.28], [2, 0.9]].forEach(([grow, alpha]) => {
    sign.fillStyle(grow === 2 ? venue.accentLight : venue.accent, alpha);
    sign.fillPoints(signShape(grow), true);
  });
  sign.fillStyle(0x100b19);
  sign.fillPoints(signShape(0), true);
  const signImage = bakeGraphics(scene, [sign], 80, 50, 290, 96);
  back.add(signImage);
  addText(centerX, 91, venue.title[0], "23px", "#ffffff");
  addText(centerX, 112, venue.title[1], "11px", toCss(venue.accentLight));

  // ---------- LED-Wände mit dem Symbol des Werfers ----------
  const screens = [34, 416].map((x) => {
    const frame = addGraphics();
    frame.fillStyle(0x050408);
    frame.fillRect(x - 32, 138, 64, 214);
    frame.fillGradientStyle(0x150b2b, 0x150b2b, venue.surround, venue.surround, 1);
    frame.fillRect(x - 29, 141, 58, 208);

    const emblems = looks.map((look) => {
      const emblem = scene.add.graphics();
      drawEmblem(emblem, look.emblem, 0xffffff, 0x000000, 0, 0, 1.6);
      // Der Mond wird als Sichel aus zwei Kreisen gemalt, deshalb mischt die Wand nur das Helle dazu
      const image = bakeGraphics(scene, [emblem], -30, -30, 60, 60);
      image.setPosition(x, 245).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
      back.add(image);
      return image;
    });

    const lines = addGraphics(); // feine LED-Zeilen
    lines.fillStyle(0x000000, 0.28);
    for (let y = 141; y < 349; y += 3) lines.fillRect(x - 29, y, 58, 1);
    return emblems;
  });

  // ---------- Leuchtstäbe ----------
  const sticks = [];
  [74, 376].forEach((x, sideIndex) => {
    const direction = sideIndex === 0 ? 1 : -1;
    for (let i = 0; i < 5; i++) {
      const stick = scene.add.graphics();
      [[7, 0.12], [4, 0.3], [1.8, 1]].forEach(([width, alpha]) => {
        stick.lineStyle(width, width < 2 ? 0xffffff : venue.accent, alpha);
        stick.lineBetween(-5 * direction, 15, 5 * direction, -15);
      });
      const image = bakeGraphics(scene, [stick], -14, -22, 28, 44);
      image.setPosition(x, 160 + i * 42);
      back.add(image);
      sticks.push({ image: image, order: i });
    }
  });

  // ---------- Schreibertafeln: der Spielverlauf wird mitgeschrieben ----------
  const sheets = [118, 332].map((x, index) => {
    const box = addGraphics();
    box.fillStyle(0x000000, 0.5);
    box.fillRect(x - 17, 260, 40, 62);
    box.fillStyle(0x4a4458);
    box.fillRect(x - 20, 256, 40, 62);
    box.fillStyle(0xf6f4ee);
    box.fillRect(x - 17, 259, 34, 56);
    box.lineStyle(0.5, 0x9a94a8, 0.7);
    for (let y = 267; y < 314; y += 7) box.lineBetween(x - 17, y, x + 17, y);
    const text = scene.add.text(x, 260.5, "", {
      fontFamily: "Comic Sans MS, Segoe Print, cursive", fontSize: "6.5px", color: "#22304f", align: "center"
    }).setOrigin(0.5, 0).setResolution(5).setLineSpacing(-1).setAngle(index === 0 ? -1 : 1);
    back.add(text);
    return text;
  });

  // ---------- Spieler ----------
  const players = looks.map((look) => createPlayer(scene, look).setVisible(false));
  actors.add(players);
  const standX = (side) => centerX + side * STAND_RANGE;
  const sizeAt = (y) => 0.62 + (y - PULL_SPOT.y) * 0.00135; // weiter hinten = kleiner

  let view = 0;
  let activeIndex = null;
  let targetX = standX(0);
  let isFree = false; // true = Spieler folgt deinem Finger
  let excitement = 0; // lässt die Leuchtstäbe aufblitzen

  const placePlayer = (player, x, y) => player.setPosition(x, y).setScale(sizeAt(y));

  // Spieler geht eine weiche Kurve durch alle Punkte
  const walkPath = (player, points, duration, onComplete, ease = "Sine.easeInOut") => {
    const path = new Phaser.Curves.Spline([[player.x, player.y], ...points].flat());
    const state = { progress: 0 };
    player.walkSpeed = 1;
    scene.tweens.add({
      targets: state,
      progress: 1,
      duration: duration,
      ease: ease,
      onUpdate: () => {
        const point = path.getPoint(state.progress);
        placePlayer(player, point.x, point.y);
      },
      onComplete: () => {
        player.walkSpeed = 0;
        onComplete();
      }
    });
  };
  let timers = []; // laufende Wartezeiten, damit reset() sie abbrechen kann
  const wait = (duration, action) => {
    timers = timers.filter((timer) => !timer.hasDispatched);
    timers.push(scene.time.delayedCall(duration, action));
  };

  // ---------- Spielerwechsel ----------
  const showEmblem = (index) => {
    screens.forEach((emblems) => emblems.forEach((emblem, emblemIndex) => {
      scene.tweens.add({ targets: emblem, alpha: emblemIndex === index ? 0.9 : 0, duration: 500 });
    }));
  };

  // Vom linken Bühnenrand ans Oche
  const enter = (index, duration, onComplete) => {
    const player = players[index];
    activeIndex = index;
    player.showSide("back");
    player.isCheering = false;
    placePlayer(player, -70, 690);
    player.setVisible(true);
    walkPath(player, [[70, 640], [targetX, OCHE_Y]], duration, onComplete);
  };

  // Rechts herum zurück und von der Bühne
  const leave = (player, points, duration) => {
    turnPlayer(scene, player, "front");
    walkPath(player, [...points, [590, 790]], duration, () => player.setVisible(false), "Sine.easeIn");
  };

  // Zur Scheibe gehen und die Pfeile einzeln ziehen
  const pullDarts = (player, dartCount, takeDart, time, onComplete) => {
    turnPlayer(scene, player, "back");
    walkPath(player, [[(player.x + PULL_SPOT.x) / 2, 520], [PULL_SPOT.x, PULL_SPOT.y]], time * 0.85, () => {
      const grab = time * 0.2;
      for (let i = 0; i < dartCount; i++) {
        wait(grab * (i + 0.2), () => { player.reach = i % 2 === 0 ? 1 : 0.6; });
        wait(grab * (i + 1), takeDart);
      }
      wait(grab * (dartCount + 0.6), () => {
        player.reach = 0;
        onComplete();
      });
    });
    player.reach = 0;
  };

  // next: wer als Nächstes wirft, dartCount: wie viele Pfeile vorher gezogen werden
  const changePlayer = ({ next, side, dartCount, takeDart, time, onComplete }) => {
    isFree = false;
    targetX = standX(side);
    players.forEach((player) => { player.isCheering = false; });
    showEmblem(next);

    if (activeIndex === null) {
      enter(next, time, onComplete);
      return;
    }

    const current = players[activeIndex];
    const isSame = activeIndex === next;
    const swap = (isAtBoard) => {
      if (isSame && !isAtBoard) {
        turnPlayer(scene, current, "back");
        walkPath(current, [[targetX, OCHE_Y]], time * 0.5, onComplete);
        return;
      }
      if (isSame) { // rechts herum zurück ans Oche
        turnPlayer(scene, current, "front");
        walkPath(current, [[255, 448], [318, 510], [targetX + 30, OCHE_Y - 20], [targetX, OCHE_Y]], time * 1.4, () => {
          turnPlayer(scene, current, "back");
          onComplete();
        });
        return;
      }
      leave(current, isAtBoard ? [[255, 448], [350, 500], [430, 600]] : [[330, 622], [440, 680]], time * 1.5);
      activeIndex = null;
      wait(isAtBoard ? time * 0.45 : time * 0.25, () => enter(next, time, onComplete));
    };

    if (dartCount > 0) pullDarts(current, dartCount, takeDart, time, () => swap(true));
    else swap(false);
  };

  // ---------- Kamera ----------
  let viewAngle = 0; // Blickwinkel von der Seite in Grad, wirkt nur nah an der Scheibe
  // Wer schräg schaut, sieht die Scheibe etwas schmaler. Phaser zoomt immer gleichmäßig,
  // deshalb wird das fertige Kamerabild vor dem Zeichnen seitlich zur Mitte hin gestaucht
  camera.on(Phaser.Cameras.Scene2D.Events.PRE_RENDER, () => {
    const squeeze = Math.cos(Phaser.Math.DegToRad(viewAngle * view));
    const matrix = camera.matrix.matrix;
    const middle = camera.x + camera.width / 2;
    matrix[0] *= squeeze;
    matrix[2] *= squeeze;
    matrix[4] = middle + (matrix[4] - middle) * squeeze;
  });

  const setView = (value) => {
    view = value;
    const zoom = WIDE_ZOOM * Math.pow(1 / WIDE_ZOOM, value); // gleichmäßig wirkender Zoom
    const boardY = Phaser.Math.Linear(STAGE_BOARD_Y, BOARD_Y, value);
    camera.setZoom(zoom * RESOLUTION);
    camera.centerOn(BOARD_X, BOARD_Y + (GAME_HEIGHT / 2 - boardY) / zoom);

    // Die Spieler sind näher an der Kamera: Sie wachsen schneller und verschwinden
    placeGroup(actors, 1 + value * 1.3);
    actors.setAlpha(1 - Phaser.Math.SmoothStep(value, 0.45, 0.75));
    actors.setVisible(actors.alpha > 0);
  };

  const moveView = (target, duration, onComplete) => {
    if (view === target) {
      onComplete();
      return;
    }
    const state = { value: view };
    scene.tweens.add({
      targets: state,
      value: target,
      duration: duration,
      ease: "Sine.easeInOut",
      onUpdate: () => setView(state.value),
      onComplete: () => {
        setView(target);
        onComplete();
      }
    });
  };

  // ---------- Effekte ----------
  const confettiColors = [venue.accent, 0xffffff, venue.accentLight, 0xffd700];
  const throwConfetti = () => {
    for (let i = 0; i < 90; i++) {
      const piece = scene.add.rectangle(Phaser.Math.Between(-20, 470), Phaser.Math.Between(-160, -10), 6, 10, confettiColors[i % 4]);
      actors.add(piece);
      scene.tweens.add({
        targets: piece,
        x: piece.x + Phaser.Math.Between(-50, 50),
        y: 820,
        angle: Phaser.Math.Between(-720, 720),
        delay: Phaser.Math.Between(0, 700),
        duration: Phaser.Math.Between(1800, 3000),
        onComplete: () => piece.destroy()
      });
    }
  };

  const reset = () => {
    timers.forEach((timer) => timer.remove());
    timers = [];
    activeIndex = null;
    isFree = false;
    excitement = 0;
    players.forEach((player) => {
      player.setVisible(false);
      player.showSide("back");
      player.isCheering = false;
      player.walkSpeed = 0;
      player.reach = 0;
    });
    screens.flat().forEach((emblem) => emblem.setAlpha(0));
    sheets.forEach((sheet) => sheet.setText(""));
    actors.list.filter((item) => !players.includes(item)).forEach((item) => item.destroy());
    viewAngle = 0;
    setView(0);
  };
  reset();

  return {
    zoomIn: (duration, onComplete) => moveView(1, duration, onComplete),
    zoomOut: (duration, onComplete) => moveView(0, duration, onComplete),
    setViewAngle: (angle) => { viewAngle = angle; },
    changePlayer: changePlayer,
    reset: reset,

    // Die letzten Reststände auf den Schreibertafeln
    writeSheets: (match) => {
      match.players.forEach((player, index) => {
        const legTurns = player.turns.slice(player.turns.length - player.legTurns);
        let remaining = match.startScore;
        const lines = [remaining, ...legTurns.map((turn) => (remaining -= turn.points))];
        sheets[index].setText(lines.slice(-7).join("\n"));
      });
    },

    // Spieler folgt beim Auswählen des Stands weich dem Finger
    setStand: (side) => {
      targetX = standX(side);
      isFree = true;
    },
    excite: (amount) => { excitement = Math.max(excitement, amount); },
    cheer: (index, withConfetti) => {
      turnPlayer(scene, players[index], "front");
      players[index].isCheering = true;
      excitement = 1;
      if (withConfetti) throwConfetti();
    },

    update: (time, delta) => {
      excitement = Math.max(0, excitement - delta * 0.0004);
      spots.alpha = 0.8 + Math.sin(time * 0.0012) * 0.2;

      // Ruhig: langsame Welle. Nach einer hohen Aufnahme: schnelles Lauflicht
      sticks.forEach(({ image, order }) => {
        const calm = 0.6 + Math.sin(time * 0.0016 - order * 0.8) * 0.25;
        const flash = Math.sin(time * 0.02 - order * 1.2) > 0 ? 1 : 0.15;
        image.alpha = Phaser.Math.Linear(calm, flash, Math.min(1, excitement * 1.5));
      });
      screens.flat().forEach((emblem) => {
        emblem.scale = emblem.baseScale * (1 + Math.sin(time * 0.002) * 0.06 + excitement * 0.15);
      });

      players.forEach((player, index) => {
        if (!player.visible) return;
        if (isFree && index === activeIndex) {
          const distance = targetX - player.x;
          player.x += distance * Math.min(1, delta * 0.01);
          player.walkSpeed = Math.min(1, Math.abs(distance) / 12);
        }
        animatePlayer(player, time);
      });
      // Wer weiter vorn steht, verdeckt den anderen
      if (players[0].visible && players[1].visible) {
        actors.moveAbove(...(players[0].y > players[1].y ? players : [players[1], players[0]]));
      }
    }
  };
}
