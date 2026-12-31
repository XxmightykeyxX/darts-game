// ---------- Einstellungen ----------
const GAME_WIDTH = 450;
const GAME_HEIGHT = 800;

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

const MAX_LEAN = 25;     // größte seitliche Neigung in Grad
const TILT_FLAT = 0.45;  // flachster Pfeil
const TILT_STEEP = 0.85; // steilster Pfeil

const START_SCORE = 501;
const LEGS_TO_WIN = 3; // 3 = Best of 5

const HUMAN = 0;
const COMPUTER = 1;
const OPPONENT = BOTS.semiPro;
const PLAYER_DART = DART_TYPES.brass;
const OPPONENT_DART = DART_TYPES.tungsten;

const BOT_DELAY = 900;   // Pause vor jedem Wurf des Gegners in ms
const BULL_PAUSE = 2200; // Pause nach dem Ausbullen in ms
const TURN_PAUSE = 1500; // Pause nach jeder Aufnahme in ms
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
// Macht aus dem Druckpunkt die Neigung und Steilheit des Pfeils
function getStance(pressX, pressY) {
  const side = Phaser.Math.Clamp((pressX - GAME_WIDTH / 2) / 130, -1, 1);
  const height = Phaser.Math.Clamp((780 - pressY) / 280, 0, 1);

  return {
    side: side,
    lean: side * MAX_LEAN + Phaser.Math.Between(-4, 4),
    tilt: TILT_FLAT + height * (TILT_STEEP - TILT_FLAT)
  };
}

// ---------- Scene ----------
function create() {
  drawBoard(this);

  // ----- Anzeige -----
  const addText = (x, y, content, size, color) => {
    return this.add.text(x, y, content, {
      fontFamily: "Arial",
      fontSize: size,
      color: color
    }).setOrigin(0.5);
  };

  const legText = addText(GAME_WIDTH / 2, 40, "", "20px", "#9aa0ad");
  const messageText = addText(GAME_WIDTH / 2, 545, "", "28px", "#ffffff");
  const turnText = addText(GAME_WIDTH / 2, 730, "", "24px", "#ffd700");
  const hintText = addText(GAME_WIDTH / 2, 772, "", "18px", "#9aa0ad");

  const panels = [115, 335].map((x) => ({
    box: this.add.rectangle(x, 640, 200, 130, 0x1b1b26).setStrokeStyle(3, 0x3a3a4a),
    name: addText(x, 595, "", "20px", "#c7ccd6"),
    legs: addText(x + 80, 595, "", "22px", "#ffd700"),
    remaining: addText(x, 640, "", "52px", "#ffffff"),
    average: addText(x, 685, "", "18px", "#9aa0ad")
  }));

  // ----- Spielstand -----
  let match = null;
  let botState = null;
  let darts = [];
  let bullOff = null; // läuft gerade das Ausbullen? { current, results }
  let bullDarts = []; // stecken beim Ausbullen, lenken aber nicht ab
  let legNumber = 1;
  let phase = "wait"; // "aim" = du wirfst, "bot" = Gegner wirft, "wait" = Pause, "menu" = Match vorbei

  const updateDisplay = () => {
    const active = bullOff ? bullOff.current : match.current;
    match.players.forEach((player, index) => {
      const isActive = index === active;
      panels[index].name.setText(player.name);
      panels[index].legs.setText(player.legs);
      panels[index].remaining.setText(player.remaining);
      panels[index].average.setText("Average " + getAverage(player).toFixed(1));
      panels[index].box.setStrokeStyle(3, isActive ? 0xffd700 : 0x3a3a4a);
    });

    legText.setText(bullOff ? "Ausbullen" : "Best of " + (match.legsToWin * 2 - 1) + "  ·  Leg " + legNumber);

    const turn = match.turn;
    turnText.setText(turn.hits.length === 0 ? "" : turn.hits.join("  ") + "  =  " + turn.total);
  };

  const setSpeed = (speed) => {
    this.time.timeScale = speed;
    this.tweens.timeScale = speed;
  };

  // ----- Ablauf -----
  const startMatch = () => {
    match = createMatch(["Du", OPPONENT.name], START_SCORE, LEGS_TO_WIN, HUMAN);
    botState = createBotState(OPPONENT);
    legNumber = 1;
    startBullOff(Phaser.Math.Between(0, 1)); // Zufall: wer zuerst aufs Bull wirft
  };

  const clearBoard = () => {
    [...darts, ...bullDarts].forEach((oldDart) => oldDart.destroy());
    darts = [];
    bullDarts = [];
  };

  // ----- Ausbullen -----
  const startBullOff = (firstPlayer) => {
    clearBoard();
    bullOff = { current: firstPlayer, results: [null, null] };
    beginBullThrow();
  };

  const beginBullThrow = () => {
    setSpeed(1);
    updateDisplay();
    showBullDistances();

    if (bullOff.current === HUMAN) {
      phase = "aim";
      messageText.setText("Wirf aufs Bull!");
      hintText.setText("Wer näher dran ist, fängt an");
    } else {
      phase = "bot";
      messageText.setText(OPPONENT.name + " wirft aufs Bull");
      hintText.setText("");
      this.time.delayedCall(BOT_DELAY, throwBotDart);
    }
  };

  const showBullDistances = () => {
    const parts = [];
    bullOff.results.forEach((result, index) => {
      if (result) parts.push(match.players[index].name + ": " + result.distance.toFixed(0) + " mm");
    });
    turnText.setText(parts.join("   ·   "));
  };

  const handleBullHit = (x, y) => {
    phase = "wait";
    bullDarts.push(darts.pop());
    bullOff.results[bullOff.current] = getBullResult(x, y);
    showBullDistances();
    messageText.setText(getHit(x, y).label);

    // Der andere muss noch werfen
    if (bullOff.results.includes(null)) {
      this.time.delayedCall(BOT_DELAY, () => {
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
      const nextFirst = bullOff.current;
      this.time.delayedCall(BULL_PAUSE, () => startBullOff(nextFirst));
      return;
    }

    bullOff.current = winner; // Rahmen zum Gewinner setzen
    updateDisplay();
    showBullDistances();
    messageText.setText(winner === HUMAN ? "Du fängst an!" : OPPONENT.name + " fängt an!");
    this.time.delayedCall(BULL_PAUSE, () => {
      bullOff = null;
      setStarter(match, winner);
      beginTurn();
    });
  };

  // ----- Aufnahme -----
  const beginTurn = () => {
    clearBoard();
    setSpeed(1);
    updateDisplay();

    if (match.current === HUMAN) {
      phase = "aim";
      messageText.setText("Du bist dran!");
      hintText.setText("");
    } else {
      phase = "bot";
      messageText.setText(OPPONENT.name + " wirft");
      hintText.setText("Antippen zum Vorspulen");
      driftForm(OPPONENT, botState);
      this.time.delayedCall(BOT_DELAY, throwBotDart);
    }
  };

  const handleHit = (hit) => {
    const result = applyDart(match, hit);
    const isHuman = match.current === HUMAN;
    updateDisplay();
    messageText.setText(hit.label + ": " + hit.points);

    if (result === "next") {
      if (isHuman) phase = "aim";
      else this.time.delayedCall(BOT_DELAY, throwBotDart);
      return;
    }

    if (result === "match") {
      phase = "wait";
      messageText.setText(isHuman ? "Du gewinnst!" : OPPONENT.name + " gewinnt!");
      hintText.setText("");
      setSpeed(1);
      this.time.delayedCall(1200, () => {
        phase = "menu";
        openMatchMenu(match, startMatch);
      });
      return;
    }

    if (result === "bust") messageText.setText(hit.label + ": Überworfen!");
    if (result === "leg") messageText.setText(isHuman ? "Leg für dich!" : "Leg für " + OPPONENT.name + "!");

    if (isHuman) phase = "wait";
    this.time.delayedCall(TURN_PAUSE, () => {
      if (result === "leg") {
        nextLeg(match);
        legNumber++;
        botState.missedDoubles = 0;
      } else {
        nextTurn(match);
      }
      beginTurn();
    });
  };

  // ----- Wurf -----
  // Zeigt eine Ablenkung: Hinweis und Wackeln des getroffenen Pfeils
  const showDeflection = (hitDart) => {
    const popup = addText(GAME_WIDTH / 2, BOARD_Y - 235, "Abgelenkt!", "26px", "#ff9800");
    this.tweens.add({
      targets: popup,
      alpha: 0,
      delay: 500,
      duration: 500,
      onComplete: () => popup.destroy()
    });
    this.tweens.add({
      targets: hitDart,
      angle: hitDart.lean + 6,
      duration: 50,
      yoyo: true,
      repeat: 2
    });
  };

  // Für beide Spieler gleich: fliegen, eventuell ablenken, werten
  const throwDart = (x, y, stance, type) => {
    const collision = findCollision(x, y, stance, type.halfWidth, darts);
    const landX = collision ? x + collision.shiftX : x;

    const dart = createDart(this, type);
    dart.x = AIM_START_X + stance.side * 120;
    dart.lean = stance.lean;
    dart.tilt = stance.tilt;
    dart.halfWidth = type.halfWidth;
    dart.setAngle(stance.lean);
    darts.push(dart);

    flyDart(this, dart, landX, y, () => {
      if (collision) showDeflection(collision.dart);
      if (bullOff) handleBullHit(landX, y);
      else handleHit(getHit(landX, y));
    });
  };

  const throwBotDart = () => {
    const shot = bullOff
      ? getBotBullThrow(OPPONENT, botState)
      : getBotThrow(OPPONENT, botState, getSituation(match));
    if (shot.isCheckout) botState.missedDoubles++; // trifft er, ist das Leg ohnehin vorbei

    const stance = {
      side: 0.2,
      lean: 5 + Phaser.Math.Between(-5, 5),
      tilt: Phaser.Math.FloatBetween(0.55, 0.7)
    };
    throwDart(shot.x, shot.y, stance, OPPONENT_DART);
  };

  // ----- Zielen -----
  const aim = this.add.circle(0, 0, 12)
    .setStrokeStyle(3, AIM_COLOR)
    .setDepth(1)
    .setVisible(false);

  // Linie am Fadenkreuz: zeigt, wie der Pfeil stecken wird
  const aimLine = this.add.rectangle(0, 0, 3, 74, AIM_COLOR, 0.6)
    .setOrigin(0.5, 1)
    .setDepth(1)
    .setVisible(false);

  let targetX = AIM_START_X;
  let targetY = AIM_START_Y;
  let stance = getStance(AIM_START_X, AIM_START_Y);

  this.input.on("pointerdown", (pointer) => {
    if (phase === "bot") setSpeed(SKIP_SPEED);
    if (phase !== "aim") return;

    targetX = AIM_START_X;
    targetY = AIM_START_Y;
    stance = getStance(pointer.x, pointer.y);

    aim.setPosition(targetX, targetY).setVisible(true);
    aimLine.setPosition(targetX, targetY).setAngle(stance.lean).setVisible(true);
    aimLine.scaleY = stance.tilt;
  });

  this.input.on("pointermove", (pointer) => {
    if (!aim.visible) return;
    targetX = AIM_START_X + (pointer.x - pointer.downX) * AIM_SPEED;
    targetY = AIM_START_Y + (pointer.y - pointer.downY) * AIM_SPEED;
  });

  this.input.on("pointerup", () => {
    if (!aim.visible) return;
    aim.setVisible(false);
    aimLine.setVisible(false);
    phase = "wait";
    throwDart(aim.x, aim.y, stance, PLAYER_DART);
  });

  this.events.on("update", (time) => {
    if (!aim.visible) return;
    aim.x = targetX + Math.sin(time * 0.0023) * SWAY;
    aim.y = targetY + Math.sin(time * 0.0031) * SWAY;
    aimLine.setPosition(aim.x, aim.y);

    // Orange, wenn ein Pfeil im Weg ist
    const blocked = findCollision(aim.x, aim.y, stance, PLAYER_DART.halfWidth, darts);
    const color = blocked ? BLOCKED_COLOR : AIM_COLOR;
    aim.setStrokeStyle(3, color);
    aimLine.setFillStyle(color, 0.6);
  });

  startMatch();
}

// ---------- Spiel starten ----------
new Phaser.Game({
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: "#2b2b3a",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: { create: create }
});
