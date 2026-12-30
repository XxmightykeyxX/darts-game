const BODY_LENGTH = 50; // Barrel und Schaft in Pixeln

// Wohin der Pfeilkörper von der Spitze aus zeigt
function getBodyVector(lean, tilt) {
  const angle = Phaser.Math.DegToRad(lean);
  return {
    x: Math.sin(angle) * BODY_LENGTH * tilt,
    y: -Math.cos(angle) * BODY_LENGTH * tilt
  };
}

// Sucht den Pfeil, der am stärksten im Weg ist. Ergebnis null = freie Bahn
function findCollision(x, y, stance, halfWidth, darts) {
  const own = getBodyVector(stance.lean, stance.tilt);
  let result = null;

  darts.forEach((dart) => {
    const other = getBodyVector(dart.lean, dart.tilt);
    const dx = x - dart.x;
    const dy = y - dart.y;
    const vx = own.x - other.x;
    const vy = own.y - other.y;

    // Stelle, an der sich beide Pfeile am nächsten kommen
    const lengthSquared = vx * vx + vy * vy;
    const t = lengthSquared === 0
      ? 0
      : Phaser.Math.Clamp(-(dx * vx + dy * vy) / lengthSquared, 0, 1);
    const nearX = dx + vx * t;
    const nearY = dy + vy * t;
    const distance = Math.sqrt(nearX * nearX + nearY * nearY);

    const reach = (halfWidth + dart.halfWidth) * 0.8;
    if (distance >= reach) return;

    const strength = 1 - distance / reach; // 0 = gestreift, 1 = voll getroffen
    if (result && result.strength >= strength) return;

    const direction = nearX < 0 ? -1 : 1;
    result = { dart: dart, strength: strength, shiftX: direction * (4 + 4 * strength) };
  });

  return result;
}