const GAME_WIDTH = 450;
const GAME_HEIGHT = 800;

const BOARD_X = GAME_WIDTH / 2;
const BOARD_Y = 300;
const BOARD_SCALE = 200 / 225; // Pixel pro Millimeter

function create() {
  const drawCircle = (radiusMm, color) => {
    this.add.circle(BOARD_X, BOARD_Y, radiusMm * BOARD_SCALE, color);
  };

  const drawSegments = (radiusMm, colorA, colorB) => {
    const graphics = this.add.graphics();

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
}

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