// Vorschau: ein großer Dart zum Drehen. Später wird daraus die Dart-Auswahl im Menü.
const PREVIEW_WIDTH = 450;
const PREVIEW_HEIGHT = 800;
const PREVIEW_RESOLUTION = 2;
const PREVIEW_SCALE = 4.3;  // Pixel pro mm
const DRAG_SPEED = 0.45;    // Grad pro Pixel
const IDLE_SPEED = 0.02;    // langsames Drehen um die eigene Achse, Grad pro ms
const MIN_ZOOM = 0.7;
const MAX_ZOOM = 4;

// Alle Ansichten zeigen die Spitze nach unten. roll = Drehung um die eigene Achse
const createView = (lean, tilt, roll) => multiplyRotation(
  createRotation("z", lean),
  multiplyRotation(createRotation("x", tilt), createRotation("z", roll))
);
const PREVIEW_VIEWS = {
  side: { rotation: createView(-20, -90, 45), zoom: 1 },
  angled: { rotation: createView(-28, -52, 20), zoom: 1.15 },
  behind: { rotation: createView(-8, -14, 0), zoom: 1.9 }
};

function createPreview() {
  const graphics = this.add.graphics();
  const model = createDartModel(DART_SETUPS.rookie);
  let rotation = PREVIEW_VIEWS.angled.rotation;
  let zoom = PREVIEW_VIEWS.angled.zoom;
  let isIdle = true;
  let isDirty = true;    // nur neu zeichnen, wenn sich etwas geändert hat
  let pinchDistance = 0;

  this.input.addPointer(1); // zweiter Finger

  const setZoom = (value) => {
    zoom = Phaser.Math.Clamp(value, MIN_ZOOM, MAX_ZOOM);
    isDirty = true;
  };

  this.input.on("pointermove", (pointer) => {
    const { pointer1, pointer2 } = this.input;
    if (pointer1.isDown && pointer2.isDown) {
      const distance = Phaser.Math.Distance.BetweenPoints(pointer1, pointer2);
      if (pinchDistance > 0) setZoom(zoom * distance / pinchDistance);
      pinchDistance = distance;
      return;
    }
    if (!pointer.isDown) return;

    const speed = DRAG_SPEED / PREVIEW_RESOLUTION;
    const turn = multiplyRotation(
      createRotation("y", (pointer.x - pointer.prevPosition.x) * speed),
      createRotation("x", (pointer.y - pointer.prevPosition.y) * speed)
    );
    rotation = multiplyRotation(turn, rotation);
    isIdle = false;
    isDirty = true;
  });
  this.input.on("pointerup", () => { pinchDistance = 0; });
  this.input.on("wheel", (pointer, objects, deltaX, deltaY) => setZoom(zoom * Math.exp(-deltaY * 0.001)));

  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      const chosen = PREVIEW_VIEWS[button.dataset.view];
      rotation = chosen.rotation;
      isIdle = false;
      setZoom(chosen.zoom);
    });
  });
  document.getElementById("spin-button").addEventListener("click", () => { isIdle = !isIdle; });

  this.events.on("update", (time, delta) => {
    if (isIdle) {
      rotation = multiplyRotation(rotation, createRotation("z", delta * IDLE_SPEED));
      isDirty = true;
    }
    if (!isDirty) return;
    isDirty = false;
    graphics.clear();
    drawDartModel(graphics, model, {
      x: PREVIEW_WIDTH / 2 * PREVIEW_RESOLUTION,
      y: PREVIEW_HEIGHT * 0.46 * PREVIEW_RESOLUTION,
      scale: PREVIEW_SCALE * PREVIEW_RESOLUTION * zoom,
      rotation: rotation
    });
  });
}

new Phaser.Game({
  type: Phaser.WEBGL,
  parent: "preview",
  width: PREVIEW_WIDTH * PREVIEW_RESOLUTION,
  height: PREVIEW_HEIGHT * PREVIEW_RESOLUTION,
  transparent: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: { create: createPreview }
});
