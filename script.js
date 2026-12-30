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
const SWAY = 25; // Zittern in Pixeln

// ---------- Treffer berechnen ----------
function getHit(x, y) {
  const dx = x - BOARD_X;
  const dy = y - BOARD_Y;
  const distance = Math.sqrt(dx * dx + dy * dy) / BOARD_SCALE; // in mm

  if (distance <= 6.35) return { label: "Bullseye", points: 50 };
  if (distance <= 15.9) return { label: "Single Bull", points: 25 };
  if (distance > 170) return { label: "Miss", points: 0 };

  const angle = Phaser.Math.RadToDeg(Math.atan2(dy, dx));
  const index = Math.floor(((angle + 99 + 360) % 360) / 18);
  const number = BOARD_NUMBERS[index];

  if (distance >= 162) return { label: "D" + number, points: number * 2 };
  if (distance >= 99 && distance <= 107) return { label: "T" + number, points: number * 3 };
  return { label: "S" + number, points: number };
}

// ---------- Scheibe zeichnen ----------
function drawBoard(scene) {
  const drawCircle = (radiusMm, color) => {
    scene.add.circle(BOARD_X, BOARD_Y, radiusMm * BOARD_SCALE, color);
  };

  const drawSegments = (radiusMm, colorA, colorB) => {
    const graphics = scene.add.graphics();

    for (let i = 0; i < 20; i++) {
      const start = Phaser.Math.DegToRad(-99 + i * 18);
      const end = Phaser.Math.DegToRad(-81 + i * 18);

      graphics.fillStyle(i % 2 === 0 ? colorA : colorB);
      graphics.slice(BOARD_X, BOARD_Y, radiusMm * BOARD_SCALE, start, end);
      graphics.fillPath();
    }
  };

  drawCircle(225, 0x000000);              // Rand
  drawSegments(170, 0xdc143c, 0x2e8b57);  // Double-Ring
  drawSegments(162, 0x000000, 0xf5f5dc);  // Feld außen
  drawSegments(107, 0xdc143c, 0x2e8b57);  // Triple-Ring
  drawSegments(99, 0x000000, 0xf5f5dc);   // Feld innen
  drawCircle(15.9, 0x2e8b57);             // Single Bull
  drawCircle(6.35, 0xdc143c);             // Bullseye

  for (let i = 0; i < 20; i++) {
    const angle = Phaser.Math.DegToRad(-90 + i * 18);
    const x = BOARD_X + Math.cos(angle) * 197 * BOARD_SCALE;
    const y = BOARD_Y + Math.sin(angle) * 197 * BOARD_SCALE;

    scene.add.text(x, y, BOARD_NUMBERS[i], {
      fontFamily: "Arial",
      fontSize: "26px",
      color: "#ffffff"
    }).setOrigin(0.5);
  }
}

// ---------- Scene ----------
function create() {
  drawBoard(this);

  // Anzeige
  const hitText = this.add.text(GAME_WIDTH / 2, 600, "Wirf einen Dart!", {
    fontFamily: "Arial",
    fontSize: "40px",
    color: "#ffffff"
  }).setOrigin(0.5);

  const totalText = this.add.text(GAME_WIDTH / 2, 660, "Aufnahme: 0", {
    fontFamily: "Arial",
    fontSize: "28px",
    color: "#ffd700"
  }).setOrigin(0.5);

  // Spielstand
  let darts = [];
  let total = 0;
  let isFlying = false;

  const clearBoard = () => {
    darts.forEach((oldDart) => oldDart.destroy());
    darts = [];
    total = 0;
    hitText.setText("Nächste Aufnahme!");
    totalText.setText("Aufnahme: 0");
  };

  // Wurf
  const throwDart = (x, y) => {
    isFlying = true;

    const dart = this.add.circle(AIM_START_X, GAME_HEIGHT + 40, 5, 0xffd700)
      .setStrokeStyle(2, 0x000000)
      .setScale(5);
    darts.push(dart);

    this.tweens.add({
      targets: dart,
      x: x,
      y: y,
      scale: 1,
      duration: 250,
      onComplete: () => {
        isFlying = false;

        const hit = getHit(x, y);
        total += hit.points;
        hitText.setText(hit.label + ": " + hit.points);
        totalText.setText("Aufnahme: " + total);

        if (darts.length === 3) {
          this.time.delayedCall(1500, clearBoard);
        }
      }
    });
  };

  // Zielen
  const aim = this.add.circle(0, 0, 12)
    .setStrokeStyle(3, 0x00e5ff)
    .setDepth(1)
    .setVisible(false);
  let targetX = AIM_START_X;
  let targetY = AIM_START_Y;

  this.input.on("pointerdown", () => {
    if (darts.length === 3 || isFlying) return;
    targetX = AIM_START_X;
    targetY = AIM_START_Y;
    aim.setPosition(targetX, targetY).setVisible(true);
  });

  this.input.on("pointermove", (pointer) => {
    if (!aim.visible) return;
    targetX = AIM_START_X + (pointer.x - pointer.downX) * AIM_SPEED;
    targetY = AIM_START_Y + (pointer.y - pointer.downY) * AIM_SPEED;
  });

  this.input.on("pointerup", () => {
    if (!aim.visible) return;
    aim.setVisible(false);
    throwDart(aim.x, aim.y);
  });

  this.events.on("update", (time) => {
    if (!aim.visible) return;
    aim.x = targetX + Math.sin(time * 0.0023) * SWAY;
    aim.y = targetY + Math.sin(time * 0.0031) * SWAY;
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