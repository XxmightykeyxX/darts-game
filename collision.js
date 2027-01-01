// Kollision mit der echten Form der Darts. Gerechnet wird in mm, Höhe = Abstand von der Scheibe.

const MAX_SWING = 26;       // so weit kippt das Heck nach einem vollen Treffer, in Grad
const MAX_PUSH = 14;        // so weit wird der getroffene Pfeil höchstens weggedrückt, in Grad
const BOUNCE = 2.6;         // wie stark das Heck vom anderen Pfeil zurückprallt
const MAX_TILT = 42;        // schräger steckt kein Pfeil, in Grad
const COLLISION_STEP = 3;   // alle 3 mm wird geprüft
const FLIGHT_GIVE = 0.4;    // Flights geben nach: 1 = jede Berührung lenkt ab, kleiner = seltener

// Form eines Modells: pro mm der Achse der Radius des Körpers und die Breite der Flügel
function getDartShape(model) {
  if (model.shape) return model.shape;
  const radii = [];
  const wings = [];
  const outline = model.wings[0].outline;
  for (let z = 0; z <= Math.floor(model.length); z++) {
    const ring = [...model.body, ...model.inside].find((part) => z >= part.start && z < part.end);
    const size = (radius) => (typeof radius === "number" ? radius : Math.max(...radius));
    radii.push(ring ? Math.max(size(ring.front), size(ring.back)) : 0);

    // Breitester Punkt des Flügels an dieser Stelle
    let width = 0;
    for (let i = 1; i < outline.length; i++) {
      const [ax, ay] = outline[i - 1];
      const [bx, by] = outline[i];
      const x = z - model.flightStart;
      if (ax === bx || x < Math.min(ax, bx) || x > Math.max(ax, bx)) continue;
      width = Math.max(width, ay + (by - ay) * (x - ax) / (bx - ax));
    }
    wings.push(width);
  }
  // Was auf dem Weg zur Scheibe an einer Stelle vorbeikommt: das Dickste von der Spitze bis dort
  let widest = 0;
  const passing = radii.map((radius) => (widest = Math.max(widest, radius)));
  model.shape = { radii: radii, wings: wings, passing: passing };
  return model.shape;
}

// Abstand eines Punkts von einem Flügel, der von der Achse aus in Richtung wing zeigt
function getWingDistance(x, y, wing, width) {
  const along = Phaser.Math.Clamp(x * wing[0] + y * wing[1], 0, width);
  return Math.hypot(x - wing[0] * along, y - wing[1] * along);
}

// Sucht den Pfeil, der am stärksten im Weg ist. Ergebnis null = freie Bahn
// stance und type gehören zum fliegenden Pfeil, darts stecken schon
function findCollision(x, y, stance, type, darts) {
  const ownShape = getDartShape(getDartModel(type.setup));
  const ownOut = Math.sqrt(1 - stance.right ** 2 - stance.up ** 2);
  let result = null;

  darts.forEach((dart) => {
    const shape = getDartShape(dart.model);
    const out = Math.sqrt(1 - dart.stance.right ** 2 - dart.stance.up ** 2);
    const r = dart.rotation3D;
    const wings = dart.model.wings.map((wing) => {
      const angle = Phaser.Math.DegToRad(wing.angle);
      return [r[0] * Math.cos(angle) + r[1] * Math.sin(angle), r[3] * Math.cos(angle) + r[4] * Math.sin(angle)];
    });
    const dx = (x - dart.x) / BOARD_SCALE;
    const dy = (dart.y - y) / BOARD_SCALE; // hier zeigt y nach oben

    for (let height = 0; height < 130; height += COLLISION_STEP) {
      const z = Math.round(height / out) + STUCK_DEPTH;
      const ownZ = Math.min(ownShape.passing.length - 1, Math.round(height / ownOut) + STUCK_DEPTH);
      if (z >= shape.radii.length) break;

      // So liegen die beiden Achsen in dieser Höhe zueinander
      const nearX = dx + (stance.right / ownOut - dart.stance.right / out) * height;
      const nearY = dy + (stance.up / ownOut - dart.stance.up / out) * height;
      const own = ownShape.passing[ownZ];

      const check = (distance, reach, isFlight) => {
        if (distance >= reach) return;
        const strength = 1 - distance / reach; // 0 = gestreift, 1 = voll getroffen
        // Ein Körpertreffer zählt immer mehr als ein Flight
        if (result && (result.isFlight === isFlight ? result.strength >= strength : isFlight)) return;
        result = { dart: dart, strength: strength, isFlight: isFlight, height: height, nearX: nearX, nearY: nearY };
      };
      check(Math.hypot(nearX, nearY), own + shape.radii[z], false);
      if (shape.wings[z] > 0) {
        wings.forEach((wing) => check(getWingDistance(nearX, nearY, wing, shape.wings[z]), own * FLIGHT_GIVE, true));
      }
    }
  });

  return result;
}

// ---------- Ablenkung ----------
// Hier sind Richtungen Steigungen: wie viele mm das Heck pro mm Höhe nach rechts und oben wandert
function getSlope(stance) {
  const out = Math.sqrt(1 - stance.right ** 2 - stance.up ** 2);
  return { x: stance.right / out, y: stance.up / out };
}

function getStanceFromSlope(slope, side) {
  const steepest = Math.tan(Phaser.Math.DegToRad(MAX_TILT));
  const shrink = Math.min(1, steepest / Math.hypot(slope.x, slope.y));
  const x = slope.x * shrink;
  const y = slope.y * shrink;
  const length = Math.hypot(x, y, 1);
  return { side: side, right: x / length, up: y / length };
}

// Stecken zwei Körper ineinander? tipX, tipY: Abstand der beiden Spitzen
function areBodiesCrossing(tipX, tipY, slopeA, slopeB, shapeA, shapeB) {
  for (let height = 0; height < 100; height += COLLISION_STEP) {
    const getRadius = (shape, slope) =>
      shape.radii[Math.min(shape.radii.length - 1, Math.round(height * Math.hypot(slope.x, slope.y, 1)) + STUCK_DEPTH)];
    const distance = Math.hypot(tipX + (slopeA.x - slopeB.x) * height, tipY + (slopeA.y - slopeB.y) * height);
    if (distance < (getRadius(shapeA, slopeA) + getRadius(shapeB, slopeB)) * 0.9) return true;
  }
  return false;
}

// Was nach dem Zusammenstoß passiert. Ergebnis: wo der Pfeil landet und wie beide danach stecken
function getDeflection(collision, x, y, stance, type) {
  const { dart, strength, isFlight, height } = collision;
  const ownShape = getDartShape(getDartModel(type.setup));
  const otherShape = getDartShape(dart.model);

  // Stoßrichtung: vom steckenden Pfeil weg. Bei einem Volltreffer entscheidet der Zufall
  const distance = Math.hypot(collision.nearX, collision.nearY);
  const angle = distance > 0.3
    ? Math.atan2(collision.nearY, collision.nearX)
    : Phaser.Math.FloatBetween(-Math.PI, Math.PI);
  const pushX = Math.cos(angle);
  const pushY = Math.sin(angle);

  // Je weiter vorn die Berührung, desto länger der restliche Weg und desto größer die Abweichung
  const reach = 0.6 + 0.8 * height / 120;
  const shift = (isFlight ? 2 + 3 * strength : 4 + 4 * strength) * reach / BOARD_SCALE;

  // Der Stoß trifft die Nase, also vor dem Schwerpunkt: Das Heck schwenkt zur Gegenseite
  const power = (isFlight ? 0.4 : 0.35 + 0.65 * strength) * reach * Phaser.Math.FloatBetween(0.75, 1.2);
  const swing = Math.tan(Phaser.Math.DegToRad(MAX_SWING)) * power;
  const twist = Math.tan(Phaser.Math.DegToRad(Phaser.Math.FloatBetween(-5, 5))) * power;

  // Der getroffene Pfeil steckt fest. Oben getroffen gibt er durch den Hebel mehr nach als unten
  const give = Math.tan(Phaser.Math.DegToRad(MAX_PUSH)) * power * height / 120;
  const oldSlope = getSlope(dart.stance);
  const otherSlope = { x: oldSlope.x - pushX * give, y: oldSlope.y - pushY * give };

  // Der Pfeil kann nicht durch den anderen hindurch: Er schwenkt, bis er anschlägt, und prallt dann
  // mehr oder weniger zurück. Mal lehnt er am anderen, mal steht er deutlich von ihm ab
  const ownSlope = getSlope(stance);
  const tipX = (x - dart.x) / BOARD_SCALE + pushX * shift;
  const tipY = (dart.y - y) / BOARD_SCALE + pushY * shift;
  const getSwungSlope = (part) => ({
    x: ownSlope.x - pushX * swing * part - pushY * twist,
    y: ownSlope.y - pushY * swing * part + pushX * twist
  });
  let part = 1;
  while (part > -1 && areBodiesCrossing(tipX, tipY, getSwungSlope(part), otherSlope, ownShape, otherShape)) part -= 0.1;
  const bounce = (1 - part) * BOUNCE * Phaser.Math.FloatBetween(0.2, 1);
  const newSlope = getSwungSlope(part - bounce);

  return {
    x: x + pushX * shift * BOARD_SCALE,
    y: y - pushY * shift * BOARD_SCALE,
    stance: getStanceFromSlope(newSlope, stance.side),
    otherStance: getStanceFromSlope(otherSlope, dart.stance.side)
  };
}
