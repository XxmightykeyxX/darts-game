// Pfeile im Spiel: Flug, Einschlag und Schatten. Wie ein Dart aussieht, steht in dart-model.js.

// halfWidth = halbe Breite des Barrels in Pixeln, nur für die Kollision
const DART_TYPES = {
  brass:    { halfWidth: 5,   setup: DART_SETUPS.rookie },
  tungsten: { halfWidth: 3.5, setup: DART_SETUPS.nightOwl }
};

const FLIGHT_TIME = 300;       // Flugdauer in ms
const FLIGHT_NEAR = 4;         // so viel größer ist der Dart beim Loslassen
const FLIGHT_ARC = 34;         // Höhe des Wurfbogens in Pixeln
const FLIGHT_SPIN = 150;       // Drehung um die eigene Achse in Grad
const FLIGHT_DROP = 0.5;       // wie stark das Heck beim Loslassen nach unten hängt
const WOBBLE_TIME = 320;       // Nachzittern in ms
const STUCK_DEPTH = 7;         // so tief steckt die Spitze, in mm
const STUCK_TILT = 0.57;       // macht aus tilt die sichtbare Länge des steckenden Darts
const GAME_EYE_DISTANCE = 900; // in mm, kleiner = Flights wirken größer
const GAME_BRIGHTNESS = 1.4;   // heller als in der Vorschau, damit er auf der Scheibe auffällt
const SHADOW_SHIFT = [0.24, 0.36]; // Schatten nach rechts und unten
const SHADOW_ALPHA = 0.38;
const BAKE_QUALITY = 4;        // Bildpunkte pro Pixel im fertigen Bild

// Jedes Modell wird nur einmal berechnet
const dartModels = new Map();
function getDartModel(setup) {
  if (!dartModels.has(setup)) dartModels.set(setup, createDartModel(setup));
  return dartModels.get(setup);
}

// Erstellt einen Dart. Die Spitze ist der Nullpunkt
function createDart(scene, type) {
  const flying = scene.add.graphics();
  const dart = scene.add.container(AIM_START_X, GAME_HEIGHT + 40, [flying]);
  dart.flying = flying;
  dart.model = getDartModel(type.setup);
  dart.roll = Phaser.Math.Between(0, 359); // wie die Flügel am Ende stehen
  dart.lean = 0;
  dart.tilt = 0.65;
  return dart;
}

// right, up: wohin das Heck auf dem Bildschirm zeigt, 0 = genau auf dich zu, 1 = ganz quer
function getDartPose(right, up, roll) {
  const length = Math.min(1, Math.hypot(right, up));
  const turn = Phaser.Math.RadToDeg(Math.atan2(-right, up));
  const tilt = Phaser.Math.RadToDeg(Math.asin(length));
  return { turn: turn, upright: multiplyRotation(createRotation("x", -tilt), createRotation("z", roll - turn)) };
}

// Der steckende Dart bewegt sich nicht mehr, also wird er einmal gezeichnet und als Bild behalten.
// Das Bild steht aufrecht, die seitliche Neigung macht dart.angle
let dartImageCount = 0;
function createDartImage(scene, box, quality, draw) {
  const key = "dart-" + dartImageCount++;
  const texture = scene.textures.addDynamicTexture(key, box.width * quality, box.height * quality);
  const graphics = scene.make.graphics({}, false);
  draw(graphics, { x: -box.left * quality, y: -box.top * quality, scale: BOARD_SCALE * quality });
  texture.draw(graphics);
  graphics.destroy();

  const image = scene.add.image(0, 0, key)
    .setOrigin(-box.left / box.width, -box.top / box.height)
    .setScale(1 / quality);
  image.once("destroy", () => {
    if (scene.textures.exists(key)) scene.textures.remove(key); // Speicher wieder freigeben
  });
  return image;
}

function addStuckImages(scene, dart, pose) {
  const stuck = { rotation: pose.upright, pivot: STUCK_DEPTH, hideBefore: STUCK_DEPTH };

  // Der Schatten fällt immer gleich, egal wie der Dart geneigt ist
  const angle = Phaser.Math.DegToRad(-dart.lean);
  const shift = [
    SHADOW_SHIFT[0] * Math.cos(angle) - SHADOW_SHIFT[1] * Math.sin(angle),
    SHADOW_SHIFT[0] * Math.sin(angle) + SHADOW_SHIFT[1] * Math.cos(angle)
  ];
  dart.shadow = createDartImage(scene, { left: -90, top: -90, width: 180, height: 180 }, 1.5, (graphics, place) => {
    drawDartShadow(graphics, dart.model, { ...stuck, ...place }, shift);
  }).setAlpha(SHADOW_ALPHA).setVisible(false);

  dart.body = createDartImage(scene, { left: -40, top: -100, width: 80, height: 120 }, BAKE_QUALITY, (graphics, place) => {
    drawDartModel(graphics, dart.model, {
      ...stuck, ...place, eyeDistance: GAME_EYE_DISTANCE, brightness: GAME_BRIGHTNESS, sideStep: 2, lightTurn: dart.lean
    });
  }).setVisible(false);

  dart.add([dart.shadow, dart.body]);
}

// Lässt den Dart fliegen und ruft bei der Landung onLand auf
function flyDart(scene, dart, x, y, onLand) {
  const startX = dart.x;
  const startY = dart.y;
  const lean = Phaser.Math.DegToRad(dart.lean);
  const endRight = Math.sin(lean) * dart.tilt * STUCK_TILT;
  const endUp = Math.cos(lean) * dart.tilt * STUCK_TILT;
  addStuckImages(scene, dart, getDartPose(endRight, endUp, dart.roll));
  dart.setAngle(0);

  const drawFlying = (t) => {
    // Perspektive: erst kommt er schnell von dir weg, dann wird er scheinbar langsamer
    const size = 1 / (1 / FLIGHT_NEAR + (1 - 1 / FLIGHT_NEAR) * t);
    const way = (FLIGHT_NEAR - size) / (FLIGHT_NEAR - 1);
    dart.setPosition(
      startX + (x - startX) * way,
      startY + (y - startY) * way - FLIGHT_ARC * 4 * t * (1 - t)
    );

    // Das Heck hängt erst nach unten und steigt dann bis zur Endlage
    const up = Phaser.Math.Linear(-FLIGHT_DROP, endUp, Phaser.Math.Easing.Sine.Out(t));
    const pose = getDartPose(endRight, up, dart.roll - FLIGHT_SPIN * (1 - t));
    dart.flying.clear();
    drawDartModel(dart.flying, dart.model, {
      x: 0, y: 0,
      scale: BOARD_SCALE * size,
      rotation: multiplyRotation(createRotation("z", pose.turn), pose.upright),
      pivot: STUCK_DEPTH,
      eyeDistance: GAME_EYE_DISTANCE,
      brightness: GAME_BRIGHTNESS,
      sideStep: 2
    });
  };

  drawFlying(0);
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: FLIGHT_TIME,
    onUpdate: (tween) => { if (dart.active) drawFlying(tween.getValue()); },
    onComplete: () => {
      dart.setPosition(x, y).setAngle(dart.lean);
      dart.flying.destroy();
      dart.body.setVisible(true);
      dart.shadow.setVisible(true);
      wobbleDart(scene, dart);
      onLand();
    }
  });
}

// Einschlag: Der Dart federt nach und kommt schnell zur Ruhe
function wobbleDart(scene, dart) {
  const bodyScale = dart.body.scaleY;
  const shadowScale = dart.shadow.scaleY;
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: WOBBLE_TIME,
    onUpdate: (tween) => {
      if (!dart.active) return;
      const t = tween.getValue();
      const swing = Math.sin(t * Math.PI * 6) * (1 - t) * (1 - t);
      dart.setAngle(dart.lean + swing * 3);
      dart.body.scaleY = bodyScale * (1 + swing * 0.14);
      dart.shadow.scaleY = shadowScale * (1 + swing * 0.05);
    }
  });
}
