// halfWidth = halbe Breite des Barrels in Pixeln
const DART_TYPES = {
  brass:    { halfWidth: 5,   barrel: 0xb8860b, shine: 0xffe08a, groove: 0x6b4e00, flight: 0x1e90ff, flightDark: 0x0f4c8a },
  tungsten: { halfWidth: 3.5, barrel: 0x70757d, shine: 0xdfe5ec, groove: 0x33373d, flight: 0xdc143c, flightDark: 0x7d0b22 }
};

// Zeichnet einen Dart. Die Spitze ist der Nullpunkt, das Flight zeigt nach oben.
function createDart(scene, type) {
  const w = type.halfWidth;

  const shadow = scene.add.graphics();
  shadow.fillStyle(0x000000, 0.35);
  shadow.fillTriangle(0, 0, 18, 46, 32, 38);
  shadow.setVisible(false); // erst nach der Landung sichtbar

  const body = scene.add.graphics();

  // Spitze
  body.fillStyle(0xe0e0e0);
  body.fillTriangle(0, 0, -1.5, -12, 1.5, -12);

  // Barrel: wird nach oben breiter, weil es auf dich zukommt
  body.fillStyle(type.barrel);
  body.fillPoints([{ x: -w * 0.7, y: -12 }, { x: w * 0.7, y: -12 }, { x: w, y: -38 }, { x: -w, y: -38 }], true);
  body.fillStyle(type.groove);
  for (let y = -34; y <= -16; y += 4) {
    body.fillRect(-w * 0.75, y, w * 1.5, 1.5);
  }
  body.fillStyle(type.shine);
  body.fillRect(-w * 0.5, -38, 1.5, 26);

  // Schaft
  body.fillStyle(0xcccccc);
  body.fillRect(-2, -52, 4, 14);

  // Flight
  body.fillStyle(type.flight);
  body.fillPoints([{ x: 0, y: -48 }, { x: -14, y: -58 }, { x: -14, y: -74 }, { x: 0, y: -68 }], true);
  body.fillStyle(type.flightDark);
  body.fillPoints([{ x: 0, y: -48 }, { x: 14, y: -58 }, { x: 14, y: -74 }, { x: 0, y: -68 }], true);

  const dart = scene.add.container(AIM_START_X, GAME_HEIGHT + 40, [shadow, body]);
  dart.shadow = shadow;
  dart.tilt = Phaser.Math.FloatBetween(0.75, 1.15); // wie steil er steckt
  dart.setAngle(Phaser.Math.Between(-18, 18));      // seitliche Neigung
  return dart;
}

// Lässt den Dart fliegen und ruft bei der Landung onLand auf
function flyDart(scene, dart, x, y, onLand) {
  dart.setScale(4, -2); // im Flug siehst du ihn von hinten

  scene.tweens.add({
    targets: dart,
    x: x,
    y: y,
    scaleX: 1,
    scaleY: dart.tilt,
    duration: 250,
    onComplete: () => {
      dart.shadow.setVisible(true);
      scene.tweens.add({
        targets: dart,
        angle: dart.angle + 4,
        duration: 40,
        yoyo: true,
        repeat: 2
      });
      onLand();
    }
  });
}