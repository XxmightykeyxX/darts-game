// ---------- Einstellungen ----------
const GAME_WIDTH = 450;
const GAME_HEIGHT = 800;
const RESOLUTION = 2; // doppelte Pixelzahl für scharfe Bilder auf dem Handy

const BOARD_X = GAME_WIDTH / 2;
const BOARD_Y = 300;
const BOARD_SCALE = 200 / 225; // Pixel pro Millimeter
const BOARD_NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

const AIM_START_X = GAME_WIDTH / 2;
const AIM_START_Y = 540;
const AIM_SPEED = 1.5;
const SWAY = 35; // Zittern in Pixeln

const AIM_COLOR = 0x00e5ff;
const BLOCKED_COLOR = 0xff9800;

const TILT_LOW = 18;     // so viel Grad hängt das Heck mindestens nach oben
const TILT_HIGH = 25;    // und so viel höchstens
const AIM_SPREAD = 1.5;  // seitliche Abweichung in Grad
const VIEW_TIME = 250;   // so lange dreht sich der Blick beim Schritt zur Seite, in ms
const STEP_SIZE = 0.5;   // wie weit ein Tipp auf die kleinen Pfeile nachrückt

const START_SCORE = 501;

const HUMAN = 0;
const COMPUTER = 1;
const OPPONENT = BOTS.semiPro;
const VENUE = VENUES.tvFinal;
const BOARD_NAMES = ["The Rookie", OPPONENT.name]; // Namen auf dem Scoreboard
const PLAYER_DART = DART_TYPES.brass;
const OPPONENT_DART = DART_TYPES.tungsten;

const BOT_DELAY = 900;   // Pause vor jedem Wurf des Gegners in ms
const BULL_PAUSE = 2200; // Pause nach dem Ausbullen in ms
const TURN_PAUSE = 1100; // Pause nach jeder Aufnahme in ms
const ZOOM_TIME = 750;   // Kamerafahrt in ms
const WALK_TIME = 750;   // Weg zum Oche in ms
const SKIP_SPEED = 8;    // Tempo beim Überspringen

// ---------- Treffer berechnen ----------
function getHit(x, y) {
  const dx = x - BOARD_X;
  const dy = y - BOARD_Y;
  const distance = Math.sqrt(dx * dx + dy * dy) / BOARD_SCALE; // in mm

  if (distance <= 6.35) return { label: "Bullseye", points: 50, isDouble: true };
  if (distance <= 15.9) return { label: "Single Bull", points: 25, isDouble: false };
  if (distance > 170) return { label: "Miss", points: 0, isDouble: false };

  const angle = Phaser.Math.RadToDeg(Math.atan2(dy, dx));
  const index = Math.floor(((angle + 99 + 360) % 360) / 18);
  const number = BOARD_NUMBERS[index];

  if (distance >= 162) return { label: "D" + number, points: number * 2, isDouble: true };
  if (distance >= 99 && distance <= 107) return { label: "T" + number, points: number * 3, isDouble: false };
  return { label: "S" + number, points: number, isDouble: false };
}

// ---------- Standposition ----------
// side: -1 = ganz links am Oche, 0 = Mitte, 1 = ganz rechts
// right, up: Das Heck des Pfeils zeigt dorthin, wo er herkommt, also zum Werfer
function getStance(side) {
  const turn = Phaser.Math.DegToRad(getViewAngle(side) + Phaser.Math.FloatBetween(-AIM_SPREAD, AIM_SPREAD));
  const tilt = Phaser.Math.DegToRad(Phaser.Math.FloatBetween(TILT_LOW, TILT_HIGH));
  return { side: side, right: Math.sin(turn) * Math.cos(tilt), up: Math.sin(tilt) };
}

// ---------- Scene ----------
function create() {
  // ----- Ebenen und Kameras -----
  // world = Bühne, Scheibe und Pfeile (wird gezoomt), ui = Anzeigen (bleibt stehen)
  const existing = this.children.list.slice();
  drawBoard(this);
  const boardParts = this.children.list.filter((item) => !existing.includes(item));
  const numbers = boardParts.filter((item) => item.setResolution);
  numbers.forEach((number) => number.setResolution(RESOLUTION));

  // Die Scheibe wird zu einem fertigen Bild. Das alte Wandlicht (erste Zeichnung) ersetzt jetzt die Bühne
  const [oldWallLight, ...boardGraphics] = boardParts.filter((item) => !item.setResolution);
  oldWallLight.destroy();
  const boardImage = bakeGraphics(this, boardGraphics, BOARD_X - 256, BOARD_Y - 256, 512, 512, RESOLUTION);

  const world = this.add.layer();
  const ui = this.add.layer();
  world.add([boardImage, ...numbers]);

  const uiCamera = this.cameras.add(0, 0, GAME_WIDTH * RESOLUTION, GAME_HEIGHT * RESOLUTION);
  uiCamera.setZoom(RESOLUTION).centerOn(GAME_WIDTH / 2, GAME_HEIGHT / 2);
  uiCamera.ignore(world);
  this.cameras.main.ignore(ui);

  const stage = createStage(this, world, VENUE, [PLAYER_LOOKS.human, PLAYER_LOOKS.semiPro]);

  // ----- Anzeige -----
  const addText = (x, y, content, size, color) => {
    const text = this.add.text(x, y, content, {
      fontFamily: "Arial",
      fontSize: size,
      color: color
    }).setOrigin(0.5).setResolution(RESOLUTION);
    ui.add(text);
    return text;
  };
  const addButton = (x, y, width, height, label, size) => {
    const box = this.add.rectangle(x, y, width, height, 0xffd700).setInteractive({ useHandCursor: true });
    ui.add(box);
    const text = addText(x, y, label, size, "#1b1b26").setFontStyle("bold");
    this.cameras.main.ignore(box);
    return { box: box, text: text };
  };

  const pauseButton = addText(424, 34, "II", "24px", "#ffd700")
    .setFontStyle("bold")
    .setPadding(14, 10)
    .setInteractive({ useHandCursor: true });
  this.cameras.main.ignore(pauseButton);

  // Nah an der Scheibe
  const messageText = addText(GAME_WIDTH / 2, 538, "", "28px", "#ffffff");
  const bullText = addText(GAME_WIDTH / 2, 588, "", "22px", "#ffffff"); // Abstände beim Ausbullen
  const hintText = addText(GAME_WIDTH / 2, 634, "", "16px", "#c9c2da");

  // Drei Felder für die Darts der Aufnahme, rechts die Summe
  const slots = [84, 166, 248, 356].map((x, index) => {
    const isTotal = index === 3;
    const box = this.add.rectangle(x, 588, isTotal ? 118 : 74, 42, isTotal ? 0x16121f : 0x241a38)
      .setStrokeStyle(1.5, isTotal ? VENUE.accentLight : VENUE.accent);
    ui.add(box);
    return { box: box, text: addText(x, 588, "", isTotal ? "26px" : "20px", "#ffffff").setFontStyle("bold") };
  });

  const scoreboard = createScoreboard(this, (item) => {
    ui.add(item);
    return item;
  }, VENUE.scoreboard);

  const leftButton = addButton(32, 538, 44, 44, "◀", "20px");
  const rightButton = addButton(418, 538, 44, 44, "▶", "20px");

  // In der Totale
  const stageText = addText(GAME_WIDTH / 2, 34, "", "22px", "#ffffff").setFontStyle("bold").setShadow(0, 2, "#000000", 6);
  const throwButton = addButton(GAME_WIDTH / 2, 634, 210, 42, "Zum Wurf", "20px");

  const slotHud = slots.flatMap((slot) => [slot.box, slot.text]);
  const closeHud = [messageText, hintText];
  const stepHud = [leftButton.box, leftButton.text, rightButton.box, rightButton.text];
  const standHud = [throwButton.box, throwButton.text];
  const topHud = [pauseButton];
  const allHud = [...closeHud, ...slotHud, bullText, ...stepHud, ...standHud, ...topHud, stageText];

  // Blendet Anzeigen weich ein oder aus
  const fade = (items, isVisible, duration = 250, delay = 0) => {
    items.forEach((item) => {
      this.tweens.killTweensOf(item);
      if (isVisible) item.setVisible(true);
      this.tweens.add({
        targets: item,
        alpha: isVisible ? 1 : 0,
        duration: duration,
        delay: delay,
        onComplete: () => item.setVisible(isVisible)
      });
    });
  };
  const hideAllHud = () => {
    allHud.forEach((item) => item.setAlpha(0).setVisible(false));
    scoreboard.setVisible(false);
  };
  hideAllHud();

  const showStageText = (content) => {
    stageText.setText(content);
    fade([stageText], content !== "");
  };

  // ----- Spielstand -----
  let match = null;
  let mode = null; // gewählter Spielmodus aus dem Menü
  let popups = [];
  let botState = null;
  let darts = [];
  let bullOff = null; // läuft gerade das Ausbullen? { current, results }
  let bullDarts = []; // stecken beim Ausbullen, lenken aber nicht ab
  const sides = [0, 0.2]; // Stand von dir und vom Gegner am Oche

  // "menu" = Menü offen, "move" = Kamera oder Spieler unterwegs, "stand" = du wählst deinen Stand,
  // "aim" = du wirfst, "bot" = Gegner wirft, "wait" = kurze Pause
  let phase = "menu";

  const getActivePlayer = () => (bullOff ? bullOff.current : match.current);

  const updateScoreboard = () => scoreboard.update(match, BOARD_NAMES, getActivePlayer(), bullOff !== null);

  const updateSlots = () => {
    const turn = match.turn;
    const short = { "Bullseye": "BULL", "Single Bull": "25", "Miss": "–" };
    slots.forEach((slot, index) => {
      const hit = turn.hits[index];
      slot.text.setText(index === 3 ? turn.total : hit ? short[hit] || hit : "");
    });
  };

  // In der Totale zeigt die Fußzeile die Averages, an der Scheibe das Turnier
  const showAverages = () => {
    scoreboard.setFoot("Average   " + match.players
      .map((player, index) => BOARD_NAMES[index] + " " + getAverage(player).toFixed(1))
      .join("   ·   "));
  };
  const showTournament = () => {
    const position = match.setsToWin > 1
      ? "Set " + match.setNumber + ", Leg " + match.legNumber
      : "Leg " + match.legNumber;
    scoreboard.setFoot(VENUE.title.join("  ·  ") + (bullOff ? "" : "  ·  " + position));
  };

  const setSpeed = (speed) => {
    this.time.timeScale = speed;
    this.tweens.timeScale = speed;
  };

  // Macht aus einer Aktion eine, die nur läuft, wenn dasselbe Match noch aktiv ist
  const guard = (action) => {
    const currentMatch = match;
    return () => { if (match === currentMatch) action(); };
  };
  const later = (delay, action) => this.time.delayedCall(delay, guard(action));

  const clearBoard = () => {
    [...darts, ...bullDarts].forEach((oldDart) => oldDart.destroy());
    darts = [];
    bullDarts = [];
  };

  // ----- Ablauf -----
  const startMatch = () => {
    hideAllHud();
    clearBoard();
    stage.reset();
    match = createMatch(["Du", OPPONENT.name], mode, HUMAN);
    botState = createBotState(OPPONENT);
    sides[HUMAN] = 0;
    sides[COMPUTER] = Phaser.Math.FloatBetween(-0.4, 0.4);

    scoreboard.reset();
    scoreboard.setVisible(true);
    fade(topHud, true, 600);
    bullOff = { current: Phaser.Math.Between(0, 1), results: [null, null] }; // Zufall: wer zuerst wirft
    beginBullThrow();
  };

  // ----- Blickwinkel -----
  // Man schaut immer von dort, wo der Werfer steht
  let viewSide = 0;
  let viewTween = null;
  const applyView = (side) => {
    viewSide = side;
    stage.setViewAngle(getViewAngle(side));
    updateDartView([...darts, ...bullDarts], side);
  };
  const moveViewTo = (side) => {
    if (viewTween) viewTween.stop();
    viewTween = this.tweens.addCounter({
      from: viewSide,
      to: side,
      duration: VIEW_TIME,
      ease: "Sine.easeOut",
      onUpdate: guard(() => applyView(viewTween.getValue())),
      onComplete: guard(() => applyView(side))
    });
  };

  const takeDart = () => {
    const dart = darts.length > 0 ? darts.pop() : bullDarts.pop();
    if (dart) dart.destroy();
  };

  // Totale -> Pfeile ziehen -> nächster Spieler tritt ans Oche -> Stand wählen -> Kamerafahrt zur Scheibe
  const goToOche = (texts, keepDarts) => {
    const active = getActivePlayer();
    phase = "move";
    setSpeed(1);
    fade([...closeHud, ...stepHud, ...slotHud, bullText], false);
    updateScoreboard();
    stage.writeSheets(match);
    if (match.players.some((player) => player.darts > 0)) showAverages();
    else showTournament();

    // Erst weiter, wenn Kamera und Spieler angekommen sind
    let waitingFor = 2;
    const arrived = guard(() => {
      waitingFor--;
      if (waitingFor > 0) return;
      showStageText(texts.stage);
      if (active === HUMAN) {
        phase = "stand";
        setSpeed(1);
        fade(standHud, true);
      } else {
        zoomToBoard(texts);
      }
    });

    stage.zoomOut(ZOOM_TIME, arrived);
    stage.changePlayer({
      next: active,
      side: sides[active],
      dartCount: keepDarts ? 0 : darts.length + bullDarts.length,
      takeDart: guard(takeDart),
      time: WALK_TIME,
      onComplete: arrived
    });
  };

  const zoomToBoard = (texts) => {
    const isHuman = getActivePlayer() === HUMAN;
    phase = "move";
    setSpeed(1);
    applyView(sides[getActivePlayer()]);
    fade(standHud, false);
    showStageText("");
    messageText.setText(texts.board);
    hintText.setText(isHuman ? texts.hint : "Antippen zum Vorspulen");
    if (bullOff) showBullDistances();
    updateSlots();
    showTournament();

    fade([...closeHud, ...(bullOff ? [bullText] : slotHud)], true, 350, ZOOM_TIME * 0.5);
    stage.zoomIn(ZOOM_TIME, guard(() => {
      if (isHuman) {
        phase = "aim";
        fade(stepHud, true);
      } else {
        phase = "bot";
        later(BOT_DELAY * 0.5, throwBotDart);
      }
    }));
  };

  let currentTexts = null;
  const beginTurn = () => {
    const isHuman = match.current === HUMAN;
    currentTexts = {
      stage: isHuman ? "Wähle deinen Stand" : OPPONENT.name + " ist dran",
      board: isHuman ? "Du bist dran!" : OPPONENT.name + " wirft",
      hint: ""
    };
    goToOche(currentTexts, false);
  };

  // ----- Ausbullen -----
  const beginBullThrow = () => {
    const isHuman = bullOff.current === HUMAN;
    currentTexts = {
      stage: isHuman ? "Ausbullen: Du wirfst" : "Ausbullen: " + OPPONENT.name + " wirft",
      board: isHuman ? "Wirf aufs Bull!" : OPPONENT.name + " wirft aufs Bull",
      hint: "Wer näher dran ist, fängt an"
    };
    goToOche(currentTexts, bullOff.results.some((result) => result !== null));
  };

  const showBullDistances = () => {
    const parts = [];
    bullOff.results.forEach((result, index) => {
      if (result) parts.push(match.players[index].name + ": " + result.distance.toFixed(0) + " mm");
    });
    bullText.setText(parts.join("   ·   "));
  };

  const handleBullHit = (x, y) => {
    phase = "wait";
    bullDarts.push(darts.pop());
    bullOff.results[bullOff.current] = getBullResult(x, y);
    showBullDistances();
    messageText.setText(getHit(x, y).label);

    // Der andere muss noch werfen
    if (bullOff.results.includes(null)) {
      later(TURN_PAUSE, () => {
        bullOff.current = 1 - bullOff.current;
        beginBullThrow();
      });
      return;
    }

    const winner = getBullWinner(bullOff.results);
    hintText.setText("");
    setSpeed(1);

    // Beide im selben Bull-Ring: noch mal in umgekehrter Reihenfolge
    if (winner === null) {
      messageText.setText("Gleichstand, noch mal!");
      later(BULL_PAUSE, () => {
        bullOff = { current: bullOff.current, results: [null, null] };
        beginBullThrow();
      });
      return;
    }

    bullOff.current = winner; // Rahmen zum Gewinner setzen
    updateScoreboard();
    showBullDistances();
    messageText.setText(winner === HUMAN ? "Du fängst an!" : OPPONENT.name + " fängt an!");
    later(BULL_PAUSE, () => {
      bullOff = null;
      setMatchStarter(match, winner);
      beginTurn();
    });
  };

  // ----- Werten -----
  const handleHit = (hit) => {
    const result = applyDart(match, hit);
    const isHuman = match.current === HUMAN;
    updateScoreboard();
    updateSlots();
    messageText.setText(hit.label + ": " + hit.points);

    if (result === "next") {
      if (isHuman) phase = "aim";
      else later(BOT_DELAY, throwBotDart);
      return;
    }

    phase = "wait";
    fade(stepHud, false);

    if (result === "leg" || result === "set" || result === "match") {
      celebrate(result, isHuman);
      return;
    }

    if (result === "bust") messageText.setText(hit.label + ": Überworfen!");
    if (match.turn.total === 180) show180();
    if (match.turn.total >= 100) stage.excite(match.turn.total / 180);
    later(match.turn.total === 180 ? TURN_PAUSE * 1.8 : TURN_PAUSE, () => {
      nextTurn(match);
      beginTurn();
    });
  };

  // Leg, Set oder Match gewonnen: zurück in die Totale und jubeln
  const celebrate = (result, isHuman) => {
    const winner = match.current;
    const names = { leg: "Leg", set: "Set", match: "Match" };
    const text = isHuman ? names[result] + " für dich!" : names[result] + " für " + OPPONENT.name + "!";
    messageText.setText(text);
    setSpeed(1);

    later(900, () => {
      fade([...closeHud, ...slotHud], false);
      showAverages();
      stage.zoomOut(ZOOM_TIME, guard(() => {
        stage.cheer(winner, result === "match");
        showStageText(text);
        later(result === "match" ? 3200 : 1800, () => {
          if (result === "match") {
            phase = "menu";
            showStageText("");
            openMatchMenu(match);
            return;
          }
          nextLeg(match);
          botState.missedDoubles = 0;
          beginTurn();
        });
      }));
    });
  };

  // ----- Kurze Einblendungen -----
  const addPopup = (y, content, size, color) => {
    const popup = addText(GAME_WIDTH / 2, y, content, size, color).setDepth(20);
    popups.push(popup);
    return popup;
  };
  const removePopup = (popup) => {
    popups = popups.filter((item) => item !== popup);
    popup.destroy();
  };

  const show180 = () => {
    const popup = addPopup(BOARD_Y, "180!", "120px", "#ffd700")
      .setFontStyle("bold")
      .setStroke("#1b1b26", 12)
      .setScale(0.2);
    this.tweens.add({ targets: popup, scale: 1, duration: 450, ease: "Back.easeOut" });
    this.tweens.add({ targets: popup, alpha: 0, delay: 1400, duration: 400, onComplete: () => removePopup(popup) });
  };

  // Zeigt eine Ablenkung: Hinweis und Wackeln des getroffenen Pfeils
  const showDeflection = (hitDart) => {
    const popup = addPopup(BOARD_Y - 220, "Abgelenkt!", "26px", "#ff9800");
    this.tweens.add({ targets: popup, alpha: 0, delay: 500, duration: 500, onComplete: () => removePopup(popup) });
    wobbleDart(this, hitDart);
  };

  // ----- Wurf -----
  // Für beide Spieler gleich: fliegen, eventuell ablenken, werten
  const throwDart = (x, y, stance, type) => {
    const collision = findCollision(x, y, stance, type, darts);
    const deflection = collision ? getDeflection(collision, x, y, stance, type) : null;
    const landX = deflection ? deflection.x : x;
    const landY = deflection ? deflection.y : y;

    const dart = createDart(this, type, stance);
    world.add(dart);
    darts.push(dart);

    flyDart(this, dart, landX, landY, guard(() => {
      if (deflection) {
        showDeflection(collision.dart);
        swingDart(this, dart, deflection.stance);
        swingDart(this, collision.dart, deflection.otherStance);
      }
      if (bullOff) handleBullHit(landX, landY);
      else handleHit(getHit(landX, landY));
    }));
  };

  const throwBotDart = () => {
    const shot = bullOff
      ? getBotBullThrow(OPPONENT, botState)
      : getBotThrow(OPPONENT, botState, getSituation(match));
    if (shot.isCheckout) botState.missedDoubles++; // trifft er, ist das Leg ohnehin vorbei
    throwDart(shot.x, shot.y, getStance(sides[COMPUTER]), OPPONENT_DART);
  };

  // ----- Zielen -----
  const aim = this.add.circle(0, 0, 12)
    .setStrokeStyle(3, AIM_COLOR)
    .setDepth(10)
    .setVisible(false);

  // Linie am Fadenkreuz: zeigt, wie der Pfeil stecken wird
  const aimLine = this.add.rectangle(0, 0, 3, 74, AIM_COLOR, 0.6)
    .setOrigin(0.5, 1)
    .setDepth(10)
    .setVisible(false);
  world.add([aim, aimLine]);

  let targetX = AIM_START_X;
  let targetY = AIM_START_Y;
  let stance = getStance(0);

  const updateAimLine = () => {
    const tail = getTailPosition(aim.x, aim.y, stance, viewSide);
    aimLine.setPosition(aim.x, aim.y);
    aimLine.rotation = Math.atan2(tail.x - aim.x, aim.y - tail.y);
    aimLine.scaleY = Phaser.Math.Distance.BetweenPoints(aim, tail) / aimLine.height;
  };

  // Fingerposition auf dem Bildschirm -> Stand am Oche
  const followFinger = (pointer) => {
    sides[HUMAN] = Phaser.Math.Clamp((pointer.x / RESOLUTION - GAME_WIDTH / 2) / STAND_RANGE, -1, 1);
    stage.setStand(sides[HUMAN]);
  };

  const stepAside = (direction) => {
    sides[HUMAN] = Phaser.Math.Clamp(sides[HUMAN] + direction * STEP_SIZE, -1, 1);
    const words = sides[HUMAN] < -0.1 ? "links" : sides[HUMAN] > 0.1 ? "rechts" : "in der Mitte";
    moveViewTo(sides[HUMAN]);
    hintText.setText("Du stehst " + words + " (" + Math.round(sides[HUMAN] * 100) + " %)");
  };

  this.input.on("pointerdown", (pointer, touchedObjects) => {
    if (touchedObjects.includes(pauseButton)) {
      if (phase !== "menu") pauseMatch();
      return;
    }
    if (phase === "bot" || phase === "move") {
      setSpeed(phase === "bot" ? SKIP_SPEED : 3);
      return;
    }
    if (phase === "stand") {
      if (touchedObjects.includes(throwButton.box)) zoomToBoard(currentTexts);
      else followFinger(pointer);
      return;
    }
    if (phase !== "aim") return;
    if (touchedObjects.includes(leftButton.box)) return stepAside(-1);
    if (touchedObjects.includes(rightButton.box)) return stepAside(1);

    targetX = AIM_START_X;
    targetY = AIM_START_Y;
    stance = getStance(sides[HUMAN]);

    aim.setPosition(targetX, targetY).setVisible(true);
    updateAimLine();
    aimLine.setVisible(true);
  });

  this.input.on("pointermove", (pointer) => {
    if (phase === "stand" && pointer.isDown && pointer.downY / RESOLUTION < 610) followFinger(pointer);
    if (!aim.visible) return;
    targetX = AIM_START_X + (pointer.x - pointer.downX) / RESOLUTION * AIM_SPEED;
    targetY = AIM_START_Y + (pointer.y - pointer.downY) / RESOLUTION * AIM_SPEED;
  });

  this.input.on("pointerup", () => {
    if (!aim.visible) return;
    aim.setVisible(false);
    aimLine.setVisible(false);
    phase = "wait";
    throwDart(aim.x, aim.y, stance, PLAYER_DART);
  });

  this.events.on("update", (time, delta) => {
    stage.update(time, delta);
    if (!aim.visible) return;
    aim.x = targetX + Math.sin(time * 0.0023) * SWAY;
    aim.y = targetY + Math.sin(time * 0.0031) * SWAY;
    updateAimLine();

    // Orange, wenn ein Pfeil im Weg ist
    const blocked = findCollision(aim.x, aim.y, stance, PLAYER_DART, darts);
    const color = blocked ? BLOCKED_COLOR : AIM_COLOR;
    aim.setStrokeStyle(3, color);
    aimLine.setFillStyle(color, 0.6);
  });

  // ----- Verbindung zum Menü -----
  const pauseMatch = () => {
    this.scene.pause(); // hält Wartezeiten und Animationen an
    openMenu("pause-view");
  };

  const quitMatch = () => {
    match = null;
    bullOff = null;
    phase = "menu";
    this.tweens.killAll();
    popups.forEach((popup) => popup.destroy());
    popups = [];
    clearBoard();
    hideAllHud();
    setSpeed(1);
    stage.reset();
    this.scene.resume();
  };

  // Diese Funktionen ruft menu.js auf
  gameControls = {
    start: (newMode) => {
      mode = { startScore: START_SCORE, setsToWin: newMode.setsToWin, legsToWin: newMode.legsToWin };
      startMatch();
    },
    restart: startMatch, // gleicher Modus noch mal
    resume: () => this.scene.resume(),
    quit: quitMatch
  };
}

// ---------- Spiel starten ----------
new Phaser.Game({
  width: GAME_WIDTH * RESOLUTION,
  height: GAME_HEIGHT * RESOLUTION,
  backgroundColor: "#07070d",
  render: { mipmapFilter: "LINEAR_MIPMAP_LINEAR" }, // ruhiges Bild, wenn die Scheibe klein ist
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: { create: create }
});
