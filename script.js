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

const DART_TYPE = DART_TYPES.brass;
const START_SCORE = 501;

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

  // Anzeige
  const addText = (y, content, size, color) => {
    return this.add.text(GAME_WIDTH / 2, y, content, {
      fontFamily: "Arial",
      fontSize: size,
      color: color
    }).setOrigin(0.5);
  };

  const remainingText = addText(610, START_SCORE, "64px", "#ffffff");
  const hitText = addText(680, "Wirf einen Dart!", "32px", "#ffffff");
  const totalText = addText(730, "Aufnahme: 0", "26px", "#ffd700");

  // Spielstand
  let remaining = START_SCORE;  // aktueller Rest
  let turnStart = START_SCORE;  // Rest zu Beginn der Aufnahme
  let total = 0;                // Punkte dieser Aufnahme
  let darts = [];
  let dartsThrown = 0;
  let canThrow = true;

  const startTurn = (message) => {
    darts.forEach((oldDart) => oldDart.destroy());
    darts = [];
    total = 0;
    turnStart = remaining;
    canThrow = true;
    remainingText.setText(remaining);
    hitText.setText(message);
    totalText.setText("Aufnahme: 0");
  };

  const startLeg = () => {
    remaining = START_SCORE;
    dartsThrown = 0;
    startTurn("Neues Leg!");
  };

  // Regeln
  const scoreHit = (hit) => {
    const newRemaining = remaining - hit.points;
    dartsThrown++;

    // Gewonnen: genau 0 mit einem Double
    if (newRemaining === 0 && hit.isDouble) {
      remainingText.setText(0);
      hitText.setText("Gewonnen mit " + hit.label + "!");
      totalText.setText("Benötigte Darts: " + dartsThrown);
      this.time.delayedCall(4000, startLeg);
      return;
    }

    // Überworfen: unter 0, Rest 1 oder 0 ohne Double
    if (newRemaining <= 1) {
      remaining = turnStart;
      remainingText.setText(remaining);
      hitText.setText(hit.label + ": Überworfen!");
      totalText.setText("Aufnahme: 0");
      this.time.delayedCall(1500, () => startTurn("Nächste Aufnahme!"));
      return;
    }

    // Normaler Treffer
    remaining = newRemaining;
    total += hit.points;
    remainingText.setText(remaining);
    hitText.setText(hit.label + ": " + hit.points);
    totalText.setText("Aufnahme: " + total);

    if (darts.length === 3) {
      this.time.delayedCall(1500, () => startTurn("Nächste Aufnahme!"));
    } else {
      canThrow = true;
    }
  };

  // Zeigt eine Ablenkung: Hinweis und Wackeln des getroffenen Pfeils
  const showDeflection = (hitDart) => {
    const popup = addText(BOARD_Y - 235, "Abgelenkt!", "26px", "#ff9800");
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

  // Wurf
  const throwDart = (x, y, stance) => {
    canThrow = false;

    const collision = findCollision(x, y, stance, DART_TYPE.halfWidth, darts);
    const landX = collision ? x + collision.shiftX : x;

    const dart = createDart(this, DART_TYPE);
    dart.x = AIM_START_X + stance.side * 120;
    dart.lean = stance.lean;
    dart.tilt = stance.tilt;
    dart.halfWidth = DART_TYPE.halfWidth;
    dart.setAngle(stance.lean);
    darts.push(dart);

    flyDart(this, dart, landX, y, () => {
      if (collision) showDeflection(collision.dart);
      scoreHit(getHit(landX, y));
    });
  };

  // Zielen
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
    if (!canThrow) return;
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
    throwDart(aim.x, aim.y, stance);
  });

  this.events.on("update", (time) => {
    if (!aim.visible) return;
    aim.x = targetX + Math.sin(time * 0.0023) * SWAY;
    aim.y = targetY + Math.sin(time * 0.0031) * SWAY;
    aimLine.setPosition(aim.x, aim.y);

    // Orange, wenn ein Pfeil im Weg ist
    const blocked = findCollision(aim.x, aim.y, stance, DART_TYPE.halfWidth, darts);
    const color = blocked ? BLOCKED_COLOR : AIM_COLOR;
    aim.setStrokeStyle(3, color);
    aimLine.setFillStyle(color, 0.6);
  });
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