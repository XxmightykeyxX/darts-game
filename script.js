const GAME_WIDTH = 450;
const GAME_HEIGHT = 800;

new Phaser.Game({
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backroundColor: "#2b2b3a",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  }
});