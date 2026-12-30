const COLORS = {
  black: 0x1c1c1c,
  cream: 0xe8d9b0,
  red: 0xc8202f,
  green: 0x1f7a45,
  wire: 0xc9ced6
};

function drawBoard(scene) {
  const mm = (value) => value * BOARD_SCALE;

  // Scheinwerferlicht an der Wand
  const wall = scene.add.graphics();
  for (let radius = 420; radius >= 220; radius -= 20) {
    wall.fillStyle(0xffe2b0, 0.02);
    wall.fillCircle(BOARD_X, BOARD_Y, radius);
  }

  // Schatten und Rand der Scheibe
  const base = scene.add.graphics();
  base.fillStyle(0x000000, 0.4);
  base.fillCircle(BOARD_X + 8, BOARD_Y + 12, mm(228));
  base.fillStyle(0x101010);
  base.fillCircle(BOARD_X, BOARD_Y, mm(225));
  base.lineStyle(3, 0x3a3a3a);
  base.strokeCircle(BOARD_X, BOARD_Y, mm(223));

  // Felder
  const fields = scene.add.graphics();
  const drawSegments = (radiusMm, colorA, colorB) => {
    for (let i = 0; i < 20; i++) {
      const start = Phaser.Math.DegToRad(-99 + i * 18);
      const end = Phaser.Math.DegToRad(-81 + i * 18);
      fields.fillStyle(i % 2 === 0 ? colorA : colorB);
      fields.slice(BOARD_X, BOARD_Y, mm(radiusMm), start, end);
      fields.fillPath();
    }
  };

  drawSegments(170, COLORS.red, COLORS.green);
  drawSegments(162, COLORS.black, COLORS.cream);
  drawSegments(107, COLORS.red, COLORS.green);
  drawSegments(99, COLORS.black, COLORS.cream);
  fields.fillStyle(COLORS.green);
  fields.fillCircle(BOARD_X, BOARD_Y, mm(15.9));
  fields.fillStyle(COLORS.red);
  fields.fillCircle(BOARD_X, BOARD_Y, mm(6.35));

  // Sisal: viele kleine helle und dunkle Punkte
  const sisal = scene.add.graphics();
  for (let i = 0; i < 700; i++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.sqrt(Math.random()) * mm(168);
    sisal.fillStyle(i % 2 === 0 ? 0xffffff : 0x000000, 0.12);
    sisal.fillRect(BOARD_X + Math.cos(angle) * distance, BOARD_Y + Math.sin(angle) * distance, 1.5, 1.5);
  }

  // Lichtschein von links oben
  const light = scene.add.graphics();
  for (let radius = 110; radius >= 20; radius -= 10) {
    light.fillStyle(0xffffff, 0.015);
    light.fillCircle(BOARD_X - mm(35), BOARD_Y - mm(45), mm(radius));
  }

  // Drähte: erst dunkel und leicht versetzt, dann hell darüber
  const wires = scene.add.graphics();
  const drawWires = (offset, color, alpha) => {
    const cx = BOARD_X + offset;
    const cy = BOARD_Y + offset;
    wires.lineStyle(1.5, color, alpha);

    [170, 162, 107, 99, 15.9, 6.35].forEach((radiusMm) => {
      wires.strokeCircle(cx, cy, mm(radiusMm));
    });

    for (let i = 0; i < 20; i++) {
      const angle = Phaser.Math.DegToRad(-99 + i * 18);
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      wires.lineBetween(cx + dx * mm(15.9), cy + dy * mm(15.9), cx + dx * mm(170), cy + dy * mm(170));
    }
  };

  drawWires(1.5, 0x000000, 0.5);
  drawWires(0, COLORS.wire, 1);

  // Zahlen
  for (let i = 0; i < 20; i++) {
    const angle = Phaser.Math.DegToRad(-90 + i * 18);
    const x = BOARD_X + Math.cos(angle) * mm(197);
    const y = BOARD_Y + Math.sin(angle) * mm(197);

    scene.add.text(x, y, BOARD_NUMBERS[i], {
      fontFamily: "Arial",
      fontSize: "26px",
      fontStyle: "bold",
      color: "#e6e9ee"
    }).setOrigin(0.5).setShadow(2, 2, "#000000", 2);
  }
}