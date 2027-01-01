// Pfeile im Spiel: Flug, Einschlag und Schatten. Wie ein Dart aussieht, steht in dart-model.js.

const DART_TYPES = {
  brass:    { setup: DART_SETUPS.rookie },
  tungsten: { setup: DART_SETUPS.nightOwl }
};

const FLIGHT_TIME = 300;       // Flugdauer in ms
const FLIGHT_NEAR = 4;         // so viel größer ist der Dart beim Loslassen
const FLIGHT_ARC = 34;         // Höhe des Wurfbogens in Pixeln
const FLIGHT_SPIN = 150;       // Drehung um die eigene Achse in Grad
const FLIGHT_DROP = 0.5;       // wie stark das Heck beim Loslassen nach unten hängt
const WOBBLE_TIME = 320;       // Nachzittern in ms
const SWING_TIME = 260;        // so lange schwenkt ein angestoßener Dart, in ms
const STUCK_DEPTH = 7;         // so tief steckt die Spitze, in mm
const GAME_EYE_DISTANCE = 2370; // vom Oche bis zur Scheibe, in mm
const MAX_VIEW_ANGLE = 20;     // Blick von ganz außen am Oche, in Grad (echt wären es etwa 14)
const GAME_BRIGHTNESS = 1.4;   // heller als in der Vorschau, damit er auf der Scheibe auffällt
const SHADOW_SHIFT = [0.24, 0.36]; // Schatten nach rechts und unten
const SHADOW_ALPHA = 0.38;
const BAKE_QUALITY = 4;        // Bildpunkte pro Pixel im fertigen Bild

// ---------- Blickwinkel ----------
// side: -1 = ganz links am Oche, 1 = ganz rechts
const getViewAngle = (side) => side * MAX_VIEW_ANGLE;

// Wo das Auge ist, in mm von einer Stelle der Scheibe aus: [rechts, oben, davor]
function getEye(x, y, side) {
  const angle = Phaser.Math.DegToRad(getViewAngle(side));
  return [
    Math.sin(angle) * GAME_EYE_DISTANCE - (x - BOARD_X) / BOARD_SCALE,
    (y - BOARD_Y) / BOARD_SCALE, // das Auge ist auf Höhe des Bulls
    Math.cos(angle) * GAME_EYE_DISTANCE
  ];
}

// Wo man das Ende eines Darts sieht, der in x, y steckt
function getTailPosition(x, y, stance, side) {
  const eye = getEye(x, y, side);
  const length = 120; // etwa bis zur Mitte des Flights, in mm
  const height = Math.sqrt(1 - stance.right ** 2 - stance.up ** 2) * length;
  const size = eye[2] / (eye[2] - height);
  return {
    x: x + (eye[0] + (stance.right * length - eye[0]) * size) * BOARD_SCALE,
    y: y - (eye[1] + (stance.up * length - eye[1]) * size) * BOARD_SCALE
  };
}

// ---------- Darts ----------
// Jedes Modell wird nur einmal berechnet
const dartModels = new Map();
function getDartModel(setup) {
  if (!dartModels.has(setup)) dartModels.set(setup, createDartModel(setup));
  return dartModels.get(setup);
}

// Erstellt einen Dart. Die Spitze ist der Nullpunkt, stance sagt, wie er stecken wird
function createDart(scene, type, stance) {
  const flying = scene.add.graphics();
  const dart = scene.add.container(AIM_START_X, GAME_HEIGHT + 40, [flying]);
  dart.flying = flying;
  dart.model = getDartModel(type.setup);
  dart.stance = stance;
  dart.roll = Phaser.Math.Between(0, 359); // wie die Flügel am Ende stehen
  dart.rotation3D = getDartRotation(stance.right, stance.up, dart.roll); // zählt für die Kollision
  dart.drawnRotation = dart.rotation3D;                                  // so ist er gerade zu sehen
  return dart;
}

// right, up: wohin das Heck zeigt, 0 = gerade aus der Scheibe heraus, 1 = ganz quer
function getDartRotation(right, up, roll) {
  const turn = Phaser.Math.RadToDeg(Math.atan2(-right, up));
  const tilt = Phaser.Math.RadToDeg(Math.asin(Math.min(1, Math.hypot(right, up))));
  return multiplyRotation(
    createRotation("z", turn),
    multiplyRotation(createRotation("x", -tilt), createRotation("z", roll - turn))
  );
}

// Der steckende Dart bewegt sich nicht, also wird er gezeichnet und als Bild behalten.
// redraw zeichnet ihn neu, wenn sich der Blickwinkel ändert
let dartImageCount = 0;
function createDartImage(scene, box, quality, draw) {
  const key = "dart-" + dartImageCount++;
  const texture = scene.textures.addDynamicTexture(key, box.width * quality, box.height * quality);
  const image = scene.add.image(0, 0, key)
    .setOrigin(-box.left / box.width, -box.top / box.height)
    .setScale(1 / quality);

  image.redraw = () => {
    const graphics = scene.make.graphics({}, false);
    draw(graphics, { x: -box.left * quality, y: -box.top * quality, scale: BOARD_SCALE * quality });
    texture.clear();
    texture.draw(graphics);
    graphics.destroy();
  };
  image.once("destroy", () => {
    if (scene.textures.exists(key)) scene.textures.remove(key); // Speicher wieder freigeben
  });
  image.redraw();
  return image;
}

// x, y: wo der Dart stecken wird
function addStuckImages(scene, dart, x, y) {

  const getStuckView = () => ({ rotation: dart.drawnRotation, pivot: STUCK_DEPTH, hideBefore: STUCK_DEPTH });

  // Der Schatten liegt auf der Scheibe und hängt nicht vom Blickwinkel ab
  dart.shadow = createDartImage(scene, { left: -80, top: -90, width: 215, height: 180 }, 1.5, (graphics, place) => {
    drawDartShadow(graphics, dart.model, { ...getStuckView(), ...place }, SHADOW_SHIFT);
  }).setAlpha(SHADOW_ALPHA).setVisible(false);

  dart.body = createDartImage(scene, { left: -130, top: -125, width: 260, height: 185 }, BAKE_QUALITY, (graphics, place) => {
    drawDartModel(graphics, dart.model, {
      ...getStuckView(), ...place, eye: getEye(x, y, dart.viewSide), brightness: GAME_BRIGHTNESS, sideStep: 2
    });
  }).setVisible(false);

  dart.add([dart.shadow, dart.body]);
}

// Von wo aus gerade geschaut wird. Steckende Darts werden dafür neu gezeichnet
let currentViewSide = 0;
function updateDartView(darts, side) {
  currentViewSide = side;
  darts.forEach((dart) => {
    if (!dart.body || dart.viewSide === side) return;
    dart.viewSide = side;
    dart.body.redraw();
  });
}

// Lässt den Dart fliegen und ruft bei der Landung onLand auf
function flyDart(scene, dart, x, y, onLand) {
  const startX = dart.x;
  const startY = dart.y;
  const { right, up: endUp } = dart.stance;
  dart.viewSide = currentViewSide;
  addStuckImages(scene, dart, x, y);
  const eye = getEye(x, y, dart.viewSide);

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
    dart.flying.clear();
    drawDartModel(dart.flying, dart.model, {
      x: 0, y: 0,
      scale: BOARD_SCALE * size,
      rotation: getDartRotation(right, up, dart.roll - FLIGHT_SPIN * (1 - t)),
      pivot: STUCK_DEPTH,
      eye: eye,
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
      if (!dart.active) return; // Match mitten im Flug beendet
      dart.setPosition(x, y);
      dart.flying.destroy();
      dart.body.setVisible(true);
      dart.shadow.setVisible(true);
      wobbleDart(scene, dart);
      onLand();
    }
  });
}

// Einschlag oder angestoßen: Der Dart federt nach und kommt schnell zur Ruhe
function wobbleDart(scene, dart) {
  const bodyScale = 1 / BAKE_QUALITY;
  const shadowScale = dart.shadow.scaleX;
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: WOBBLE_TIME,
    onUpdate: (tween) => {
      if (!dart.active) return;
      const t = tween.getValue();
      const swing = Math.sin(t * Math.PI * 6) * (1 - t) * (1 - t);
      dart.setAngle(swing * 3);
      dart.body.scaleY = bodyScale * (1 + swing * 0.14);
      dart.shadow.scaleY = shadowScale * (1 + swing * 0.05);
    }
  });
}

// Ein Dart wurde angestoßen: Sein Heck schwenkt in die neue Lage und federt dabei kurz über
function swingDart(scene, dart, stance) {
  const from = dart.stance;
  dart.stance = stance;
  dart.rotation3D = getDartRotation(stance.right, stance.up, dart.roll);

  const draw = (t) => {
    if (!dart.active) return;
    const right = Phaser.Math.Linear(from.right, stance.right, t);
    const up = Phaser.Math.Linear(from.up, stance.up, t);
    dart.drawnRotation = getDartRotation(right, up, dart.roll);
    dart.body.redraw();
    dart.shadow.redraw();
  };
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: SWING_TIME,
    ease: "Back.easeOut",
    onUpdate: (tween) => draw(tween.getValue()),
    onComplete: () => draw(1)
  });
}
