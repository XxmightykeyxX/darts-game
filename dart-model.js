// Berechnet einen Dart als 3D-Modell. Alle Maße in Millimetern.
// Die Achse des Darts ist z: 0 = Spitze, nach hinten zum Flight wird z größer.
// Diese Datei kennt weder Spiel noch Vorschau, sie zeichnet nur in ein Phaser-Graphics.

// ---------- Oberflächen ----------
// ambient = Grundhelligkeit, diffuse = Licht, metal = Spiegelung der Umgebung, gloss = Glanzpunkt, sharpness = wie klein er ist
const DART_MATERIALS = {
  smoke: { color: 0x5b5557, ambient: 0.3, diffuse: 0.55, metal: 0.95, gloss: 0.75, sharpness: 14 },
  tungsten: { color: 0x9a9ea8, ambient: 0.28, diffuse: 0.55, metal: 0.75, gloss: 0.8, sharpness: 14 },
  steel: { color: 0x3a3a40, ambient: 0.3, diffuse: 0.4, metal: 0.8, gloss: 0.7, sharpness: 18 }
};
const PLASTIC = { ambient: 0.5, diffuse: 0.6, metal: 0.05, gloss: 0.45, sharpness: 22 };
const FOIL = { ambient: 0.66, diffuse: 0.42, metal: 0.04, gloss: 0.16, sharpness: 8 };

// ---------- Bauteile ----------
// sections = Abschnitte von vorn nach hinten. radius ist der halbe Durchmesser.
const DART_BARRELS = {
  // Zylinder mit gefrästen Blöcken, glattem Band und feinen Ringen hinten (52 x 6,5 mm)
  block: {
    sections: [
      { kind: "nose", length: 3, from: 1.9, radius: 3.25 },
      { kind: "blocks", length: 24.5, count: 7, radius: 3.25, depth: 0.6 },
      { kind: "band", length: 7, radius: 3.25, emblem: true },
      { kind: "blocks", length: 3.5, count: 1, radius: 3.25, depth: 0.6 },
      { kind: "rings", length: 14, count: 12, radius: 3.2, depth: 0.4 }
    ]
  }
};

const DART_SHAFTS = {
  // visible = Länge bis zum Flight, inside = Stück, das zwischen den Flügeln steckt
  short: { visible: 21, inside: 12, radiusFront: 2.9, radiusBack: 2.2, radiusInside: 1.6 }
};

const DART_FLIGHTS = {
  // Umriss eines Flügels: [Abstand vom Flightanfang, Abstand von der Achse]
  standard: {
    outline: [[0, 0], [14.5, 16.6], [16, 17.8], [18, 18.3], [29, 18.3], [32, 17.4], [34.5, 15.4], [37, 11.6], [39.4, 6.2], [40.5, 2.5], [40.5, 0]]
  }
};

// Komplette Darts
const DART_SETUPS = {
  rookie: {
    barrel: "block", material: "smoke", shaft: "short", flight: "standard",
    shaftColor: 0xffdc1e, printColor: 0x17151c,
    flightColor: 0x4d3b7c, flightDark: 0x2b2344, flightLight: 0x8274a6,
    textColor: 0xffee22, emblem: "bolt", emblemColor: 0xd8a93a,
    name: ["THE", "ROOKIE"], shaftText: "ROOKIE"
  },
  nightOwl: {
    barrel: "block", material: "tungsten", shaft: "short", flight: "standard",
    shaftColor: 0x26262e, printColor: 0xe8e8ee,
    flightColor: 0xa3142f, flightDark: 0x5c0819, flightLight: 0xd0506a,
    textColor: 0xf2f2f7, emblem: "moon", emblemColor: 0x8c1026,
    name: ["NIGHT", "OWL"], shaftText: "NIGHT OWL"
  }
};

const TIP_LENGTH = 30;
const DART_SIDES = 32; // Ecken rundherum: mehr = runder, aber langsamer (durch 4 teilbar)
const EYE_DISTANCE = 420; // Abstand des Auges in mm: kleiner = stärkere Perspektive (Vorschau)

// ---------- Licht ----------
const normalize = ([x, y, z]) => {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
};
const KEY_LIGHT = normalize([-0.55, 0.65, 0.6]); // Scheinwerfer von links oben
const RIM_LIGHT = normalize([0.9, -0.25, 0.25]); // schwaches Gegenlicht von rechts

// ---------- Drehungen (3x3-Matrix als Liste) ----------
function multiplyRotation(a, b) {
  const result = [];
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 3; column++) {
      result.push(a[row * 3] * b[column] + a[row * 3 + 1] * b[column + 3] + a[row * 3 + 2] * b[column + 6]);
    }
  }
  return result;
}

// axis: "x", "y" oder "z", angle in Grad
function createRotation(axis, angle) {
  const c = Math.cos(angle * Math.PI / 180);
  const s = Math.sin(angle * Math.PI / 180);
  if (axis === "x") return [1, 0, 0, 0, c, -s, 0, s, c];
  if (axis === "y") return [c, 0, s, 0, 1, 0, -s, 0, c];
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

// ---------- Schrift und Blitz ----------
// Jeder Buchstabe besteht aus Strichen in einem Kästchen, 0.7 breit und 1 hoch
const STROKE_LETTERS = {
  T: [[[0, 1], [0.7, 0.94]], [[0.36, 1], [0.3, 0]]],
  H: [[[0.04, 1], [0, 0]], [[0.66, 1], [0.6, 0]], [[0, 0.46], [0.66, 0.54]]],
  E: [[[0.62, 1], [0.04, 0.95], [0, 0], [0.6, 0.05]], [[0.02, 0.48], [0.5, 0.54]]],
  R: [[[0, 0], [0.06, 1], [0.62, 0.84], [0.56, 0.58], [0.04, 0.46], [0.66, 0]]],
  O: [[[0.34, 1], [0.64, 0.66], [0.56, 0.12], [0.26, 0], [0, 0.34], [0.08, 0.84], [0.34, 1]]],
  K: [[[0.06, 1], [0, 0]], [[0.64, 1], [0.03, 0.44], [0.66, 0]]],
  N: [[[0, 0], [0.05, 1], [0.58, 0.04], [0.64, 1]]],
  G: [[[0.62, 0.84], [0.36, 1], [0.06, 0.74], [0, 0.26], [0.28, 0], [0.6, 0.14], [0.6, 0.48], [0.34, 0.46]]],
  W: [[[0, 1], [0.16, 0], [0.37, 0.66], [0.56, 0], [0.76, 1]]],
  L: [[[0.05, 1], [0, 0.04], [0.58, 0]]],
  I: [[[0.24, 1], [0.18, 0]]]
};
const LETTER_WIDTHS = { I: 0.42, W: 0.98 };
const BOLT_TRIANGLES = [
  [[5, 16], [-10, -3], [1, 4]], [[-10, -3], [-1, -3], [1, 4]],
  [[-5, -16], [10, 4], [-1, -3]], [[10, 4], [1, 4], [-1, -3]]
];

// Ergebnis: Dreiecke in der Ebene, Mitte des Wortes ist der Nullpunkt
function createTextTriangles(text, height, thickness) {
  const letters = text.split("");
  const getWidth = (letter) => LETTER_WIDTHS[letter] || 0.88;
  const total = letters.reduce((sum, letter) => sum + getWidth(letter), 0) - 0.18;
  const triangles = [];
  let left = -total / 2;

  letters.forEach((letter) => {
    (STROKE_LETTERS[letter] || []).forEach((line) => {
      for (let i = 1; i < line.length; i++) {
        const [ax, ay] = [(left + line[i - 1][0]) * height, (line[i - 1][1] - 0.5) * height];
        const [bx, by] = [(left + line[i][0]) * height, (line[i][1] - 0.5) * height];
        const length = Math.hypot(bx - ax, by - ay);
        const ux = (bx - ax) / length * thickness / 2;
        const uy = (by - ay) / length * thickness / 2;
        // Enden etwas verlängern, damit die Ecken geschlossen sind
        const a = [ax - ux * 0.7, ay - uy * 0.7];
        const b = [bx + ux * 0.7, by + uy * 0.7];
        const corners = [[a[0] - uy, a[1] + ux], [b[0] - uy, b[1] + ux], [b[0] + uy, b[1] - ux], [a[0] + uy, a[1] - ux]];
        triangles.push([corners[0], corners[1], corners[2]], [corners[0], corners[2], corners[3]]);
      }
    });
    left += getWidth(letter);
  });
  return triangles;
}

// Mondsichel: zwischen einem großen und einem versetzten kleineren Bogen
const MOON_TRIANGLES = (() => {
  const steps = 14;
  const outer = [];
  const inner = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const outerAngle = (62 + 236 * t) * Math.PI / 180;
    const innerAngle = (86 + 188 * t) * Math.PI / 180;
    outer.push([Math.cos(outerAngle) * 14 + 2, Math.sin(outerAngle) * 14]);
    inner.push([Math.cos(innerAngle) * 11.5 + 8, Math.sin(innerAngle) * 12.3]);
  }
  const triangles = [];
  for (let i = 0; i < steps; i++) triangles.push([outer[i], outer[i + 1], inner[i]], [inner[i], outer[i + 1], inner[i + 1]]);
  return triangles;
})();

const createEmblemTriangles = (name, size) => (name === "moon" ? MOON_TRIANGLES : BOLT_TRIANGLES)
  .map((triangle) => triangle.map(([x, y]) => [x * size, y * size]));
const moveTriangles = (triangles, dx, dy) => triangles.map((triangle) => triangle.map(([x, y]) => [x + dx, y + dy]));

// ---------- Modell bauen ----------
// Der runde Teil besteht aus Ringen. radii: eine Zahl oder eine Liste mit einem Radius pro Ecke
function createDartModel(setup) {
  const material = DART_MATERIALS[setup.material];
  const plastic = { ...PLASTIC, color: setup.shaftColor };
  const shaft = DART_SHAFTS[setup.shaft];
  const rings = [];
  let z = 0;
  const addRing = (length, front, back, surface, options = {}) => {
    const ring = { start: z, end: z + length, front: front, back: back, surface: surface, prints: [], ...options };
    rings.push(ring);
    z += length;
    return ring;
  };

  // Spitze
  addRing(7, 0.05, 0.85, DART_MATERIALS.steel);
  addRing(18, 0.85, 1.1, DART_MATERIALS.steel);
  addRing(0.5, 1.1, 1.45, DART_MATERIALS.steel);
  addRing(TIP_LENGTH - z, 1.45, 1.45, DART_MATERIALS.steel);

  // Barrel
  DART_BARRELS[setup.barrel].sections.forEach((section) => {
    const radius = section.radius;
    const low = radius - (section.depth || 0);

    if (section.kind === "nose") {
      addRing(0.01, 1.45, section.from, material);
      const steps = 6;
      const getRadius = (step) => section.from + (radius - section.from) * Math.sin(step / steps * Math.PI / 2);
      for (let i = 0; i < steps; i++) addRing(section.length / steps, getRadius(i), getRadius(i + 1), material);
    }

    if (section.kind === "blocks") {
      const length = section.length / section.count;
      // Gefräste Flächen: rundherum wechseln sich Spitzen und Mulden ab
      const mill = (pattern) => Array.from({ length: DART_SIDES }, (_, side) => radius - section.depth * pattern[side % 4]);
      const edge = mill([0, 0.25, 0.75, 0.25]);
      const middle = mill([0.5, 0.1, 0, 0.1]);
      for (let i = 0; i < section.count; i++) {
        addRing(length * 0.07, low, low, material, { shade: 0.45 });
        addRing(length * 0.1, low, edge, material, { isFlat: true });
        addRing(length * 0.25, edge, middle, material, { isFlat: true });
        addRing(length * 0.16, middle, middle, material, { isFlat: true });
        addRing(length * 0.25, middle, edge, material, { isFlat: true });
        addRing(length * 0.1, edge, low, material, { isFlat: true });
        addRing(length * 0.07, low, low, material, { shade: 0.45 });
      }
    }

    if (section.kind === "band") {
      addRing(0.4, low - 0.3, radius, material);
      const band = addRing(section.length - 0.8, radius, radius, material);
      if (section.emblem) {
        // Auf drei Seiten, damit man ihn beim Drehen immer wieder sieht
        [0, 120, 240].forEach((angle) => {
          band.prints.push({ angle: angle, color: setup.emblemColor, triangles: turnTriangles(createEmblemTriangles(setup.emblem, 0.15)) });
        });
      }
      addRing(0.4, radius, low - 0.3, material);
    }

    if (section.kind === "rings") {
      const length = section.length / section.count;
      for (let i = 0; i < section.count; i++) {
        addRing(length * 0.3, low, low, material, { shade: 0.5 });
        addRing(length * 0.15, low, radius, material);
        addRing(length * 0.4, radius, radius, material);
        addRing(length * 0.15, radius, low, material);
      }
    }
  });

  // Schaft
  addRing(0.01, 2.8, shaft.radiusFront, plastic);
  const grip = addRing(shaft.visible - 1.6, shaft.radiusFront, shaft.radiusBack, plastic);
  [0, 180].forEach((angle) => {
    grip.prints.push({ angle: angle, color: setup.printColor, triangles: createTextTriangles(setup.shaftText, 2.1, 0.42) });
  });
  const dark = { ...PLASTIC, color: setup.printColor };
  addRing(0.5, shaft.radiusBack + 0.15, shaft.radiusBack + 0.15, dark);
  addRing(0.5, shaft.radiusBack, shaft.radiusBack, plastic);
  addRing(0.5, shaft.radiusBack + 0.15, shaft.radiusBack + 0.15, dark);
  addRing(0.1, shaft.radiusBack, shaft.radiusInside, plastic);

  // Ab hier stecken die Flügel auf dem Schaft
  const flightStart = z;
  const body = rings.splice(0);
  const radius = shaft.radiusInside;
  addRing(shaft.inside - 1.5, radius, radius * 0.9, plastic);
  addRing(0.9, radius * 0.9, radius * 0.6, plastic);
  addRing(0.6, radius * 0.6, 0.05, plastic);

  // Die Flügel beginnen an der Oberfläche des Schafts, dahinter an der Achse
  const shape = DART_FLIGHTS[setup.flight].outline;
  const flight = { outline: [[0, radius], ...shape.slice(1), [shaft.inside, 0], [shaft.inside - 1.5, radius * 0.9]] };
  const length = Math.max(...flight.outline.map((point) => point[0]));
  return {
    body: body,
    inside: rings,
    flightStart: flightStart,
    length: flightStart + length,
    wings: [0, 1, 2, 3].map((index) => createWing(setup, flight, index, flightStart))
  };
}

// Dreht ein Zeichen um 90 Grad, damit es quer zum Dart steht
function turnTriangles(triangles) {
  return triangles.map((triangle) => triangle.map(([x, y]) => [y, -x]));
}

// Liegt der Punkt im Umriss, mit Abstand zum Rand?
function isInsideOutline(outline, x, y, margin) {
  let isInside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, ay] = outline[i];
    const [bx, by] = outline[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) isInside = !isInside;

    const lengthSquared = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / lengthSquared));
    if (Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t) < margin) return false;
  }
  return isInside;
}

function createWing(setup, flight, index, flightStart) {
  const outline = flight.outline;
  const center = [20, 7];
  const fill = outline.map((point, i) => [center, point, outline[(i + 1) % outline.length]]);

  // Waben, die zur Mitte hin größer werden
  const dots = [];
  const spacing = 1.9;
  for (let row = 0; row < 12; row++) {
    for (let column = 0; column < 24; column++) {
      const x = 1 + column * spacing + (row % 2) * spacing / 2;
      const y = 1.2 + row * spacing * 0.87;
      const wave = 0.5 + 0.5 * Math.sin(x * 0.27 + index * 1.7) * Math.cos(y * 0.33 + index);
      const size = 0.25 + wave * 0.72;
      if (!isInsideOutline(outline, x, y, size + 0.15)) continue;
      const corners = Array.from({ length: 6 }, (_, i) => {
        const angle = (i * 60 + 30) * Math.PI / 180;
        return [x + Math.cos(angle) * size, y + Math.sin(angle) * size];
      });
      const color = x + y * 0.5 < 15 ? setup.flightLight : setup.flightDark;
      for (let i = 1; i < 5; i++) dots.push({ color: color, triangle: [corners[0], corners[i], corners[i + 1]] });
    }
  }

  // Zwei benachbarte Flügel tragen den Namen, die anderen beiden den Blitz
  const hasName = index < 2;
  const print = hasName
    ? [...moveTriangles(createTextTriangles(setup.name[0], 2.5, 0.42), -7, 4.7), ...createTextTriangles(setup.name[1], 4.6, 0.8)]
    : createEmblemTriangles(setup.emblem, 0.3);

  return {
    angle: index * 90 + 45,
    start: flightStart,
    outline: outline,
    fill: fill,
    dots: dots,
    print: print,
    printCenter: [25, 9.5],
    color: setup.flightColor,
    printColor: setup.textColor,
    edgeColor: setup.flightLight
  };
}

// ---------- Zeichnen ----------
// view: { x, y, scale (Pixel pro mm), rotation } und wahlweise
//   pivot       = Stelle auf der Achse, die bei x, y liegt (sonst die Mitte)
//   eyeDistance = Abstand des Auges
//   hideBefore  = bis hierhin steckt der Dart in der Scheibe und wird nicht gezeichnet
//   sideStep    = 2 zeichnet nur jede zweite Ecke, das reicht für kleine Darts
//   brightness  = über 1 wird der Dart heller
//   lightTurn   = dreht das Licht, falls das fertige Bild später noch gedreht wird (Grad)
function drawDartModel(graphics, model, view) {
  const r = view.rotation;
  const middle = view.pivot === undefined ? model.length / 2 : view.pivot;
  const eyeDistance = view.eyeDistance || EYE_DISTANCE;
  const brightness = view.brightness || 1;
  const sideStep = view.sideStep || 1;
  const sideCount = DART_SIDES / sideStep;
  const turnLight = ([x, y, z]) => {
    const t = createRotation("z", view.lightTurn || 0);
    return [t[0] * x + t[1] * y, t[3] * x + t[4] * y, z];
  };
  const keyLight = turnLight(KEY_LIGHT);
  const rimLight = turnLight(RIM_LIGHT);

  const rotate = (x, y, z) => [
    r[0] * x + r[1] * y + r[2] * z,
    r[3] * x + r[4] * y + r[5] * z,
    r[6] * x + r[7] * y + r[8] * z
  ];
  // Punkt am Dart -> Punkt im Raum und auf dem Bildschirm
  const project = (x, y, z) => {
    const space = rotate(x, y, z - middle);
    const size = view.scale * eyeDistance / (eyeDistance - space[2]);
    return { space: space, x: view.x + space[0] * size, y: view.y - space[1] * size };
  };
  // Größer als 0 heißt: Die Fläche zeigt zum Auge
  const facesEye = (normal, point) =>
    -normal[0] * point.space[0] - normal[1] * point.space[1] + normal[2] * (eyeDistance - point.space[2]);

  // Farbe einer Stelle aus Material, Richtung der Oberfläche und Licht
  const getColor = (surface, color, normal, point, shade = 1) => {
    const eye = normalize([-point.space[0], -point.space[1], eyeDistance - point.space[2]]);
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const turned = 2 * dot(normal, eye);
    const mirror = [turned * normal[0] - eye[0], turned * normal[1] - eye[1], turned * normal[2] - eye[2]];

    const light = Math.max(0, dot(normal, keyLight)) + 0.35 * Math.max(0, dot(normal, rimLight));
    const sky = Math.max(0, 0.25 + 0.75 * mirror[1]); // oben hell, unten dunkel wie in einer Halle
    const gloss = surface.gloss * (Math.max(0, dot(mirror, keyLight)) ** surface.sharpness
      + 0.45 * Math.max(0, dot(mirror, rimLight)) ** surface.sharpness);
    const strength = (surface.ambient + surface.diffuse * light + surface.metal * sky * sky) * shade * brightness;

    const mix = (shift) => Math.min(255, Math.round(((color >> shift) & 255) * strength + 255 * gloss * shade));
    return (mix(16) << 16) | (mix(8) << 8) | mix(0);
  };

  const fillTriangle = (a, b, c, colorA, colorB, colorC) => {
    graphics.fillGradientStyle(colorA, colorB, colorC, colorC);
    graphics.fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y);
  };

  const getRadius = (radii, side) => (typeof radii === "number" ? radii : radii[side]);

  const drawRing = (ring) => {
    const length = ring.end - ring.start;
    const front = [];
    const back = [];
    for (let side = 0; side < DART_SIDES; side += sideStep) {
      const angle = side / DART_SIDES * Math.PI * 2;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const a = getRadius(ring.front, side);
      const b = getRadius(ring.back, side);
      const normal = normalize(rotate(c * length, s * length, a - b));
      [[front, a, ring.start], [back, b, ring.end]].forEach(([list, radius, z]) => {
        const point = project(c * radius, s * radius, z);
        point.normal = normal;
        list.push(point);
      });
    }

    for (let side = 0; side < sideCount; side++) {
      const next = (side + 1) % sideCount;
      const corners = [front[side], front[next], back[next], back[side]];

      if (ring.isFlat) {
        // Gefräste Fläche: jedes Dreieck hat eine einzige Richtung und blitzt für sich auf
        [[0, 1, 2], [0, 2, 3]].forEach((order) => {
          const [a, b, c] = order.map((i) => corners[i]);
          const u = b.space.map((value, i) => value - a.space[i]);
          const v = c.space.map((value, i) => value - a.space[i]);
          const normal = normalize([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
          if (facesEye(normal, a) <= 0) return;
          const color = getColor(ring.surface, ring.surface.color, normal, a, ring.shade);
          fillTriangle(a, b, c, color, color, color);
        });
        continue;
      }

      if (!corners.some((corner) => facesEye(corner.normal, corner) > 0)) continue;
      const colors = corners.map((corner) => getColor(ring.surface, ring.surface.color, corner.normal, corner, ring.shade));
      fillTriangle(corners[0], corners[1], corners[2], colors[0], colors[1], colors[2]);
      fillTriangle(corners[0], corners[2], corners[3], colors[0], colors[2], colors[3]);
    }

    ring.prints.forEach((print) => drawPrintOnRing(ring, print));
  };

  // Legt Schrift oder Zeichen um die Rundung
  const drawPrintOnRing = (ring, print) => {
    const length = ring.end - ring.start;
    const place = ([right, up]) => {
      const t = 0.5 + right / length;
      const radius = ring.front + (ring.back - ring.front) * t + 0.02;
      const angle = print.angle * Math.PI / 180 - up / radius;
      const point = project(Math.cos(angle) * radius, Math.sin(angle) * radius, ring.start + length * t);
      point.normal = rotate(Math.cos(angle), Math.sin(angle), 0);
      return point;
    };
    print.triangles.forEach((triangle) => {
      const points = triangle.map(place);
      if (points.some((point) => facesEye(point.normal, point) <= 0)) return;
      const colors = points.map((point) => getColor(ring.surface, print.color, point.normal, point));
      fillTriangle(...points, ...colors);
    });
  };

  const drawWing = (wing) => {
    const angle = wing.angle * Math.PI / 180;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const place = ([x, y]) => project(c * y, s * y, wing.start + x);

    // Flügel sind dünn: Es zählt die Seite, die man gerade sieht
    let normal = rotate(-s, c, 0);
    const isFlipped = facesEye(normal, place([20, 7])) < 0;
    if (isFlipped) normal = normal.map((value) => -value);

    const draw = (triangle, color) => {
      const points = triangle.map(place);
      fillTriangle(...points, ...points.map((point) => getColor(FOIL, color, normal, point)));
    };
    wing.fill.forEach((triangle) => draw(triangle, wing.color));

    // Alle Waben einer Farbe sind gleich hell, das spart viel Rechenzeit
    const dotColors = {};
    wing.dots.forEach((dot) => {
      if (dotColors[dot.color] === undefined) dotColors[dot.color] = getColor(FOIL, dot.color, normal, place(wing.printCenter));
      const color = dotColors[dot.color];
      fillTriangle(...dot.triangle.map(place), color, color, color);
    });

    // Schrift immer lesbar, egal von welcher Seite
    const up = isFlipped ? -1 : 1;
    const [x, y] = wing.printCenter;
    wing.print.forEach((triangle) => draw(triangle.map(([px, py]) => [x + px, y + py * up]), wing.printColor));

    // Helle Kante der Folie
    graphics.lineStyle(0.18 * view.scale, wing.edgeColor, 0.7);
    graphics.beginPath();
    wing.outline.map(place).forEach((point, i) => (i === 0 ? graphics.moveTo(point.x, point.y) : graphics.lineTo(point.x, point.y)));
    graphics.strokePath();
  };

  // ----- Reihenfolge: was weiter weg ist, zuerst -----
  // Auge in den Maßen des Darts
  const eyeX = r[6] * eyeDistance;
  const eyeY = r[7] * eyeDistance;
  const eyeZ = r[8] * eyeDistance + middle;
  const byDistance = (a, b) => Math.abs((b.start + b.end) / 2 - eyeZ) - Math.abs((a.start + a.end) / 2 - eyeZ);

  const drawBody = () => model.body.filter((ring) => ring.end > (view.hideBefore || 0)).sort(byDistance).forEach(drawRing);
  const drawFlight = () => {
    const getSide = (wing) => Math.cos(wing.angle * Math.PI / 180) * eyeX + Math.sin(wing.angle * Math.PI / 180) * eyeY;
    const wings = [...model.wings].sort((a, b) => getSide(a) - getSide(b));
    wings.filter((wing) => getSide(wing) < 0).forEach(drawWing);
    [...model.inside].sort(byDistance).forEach(drawRing);
    wings.filter((wing) => getSide(wing) >= 0).forEach(drawWing);
  };

  if (eyeZ > model.flightStart) {
    drawBody();
    drawFlight();
  } else {
    drawFlight();
    drawBody();
  }
}

// Schatten auf der Scheibe. shift = [nach rechts, nach unten] pro Einheit Abstand von der Scheibe
function drawDartShadow(graphics, model, view, shift) {
  const r = view.rotation;
  const project = (x, y, z) => {
    const depth = z - view.pivot;
    const height = r[6] * x + r[7] * y + r[8] * depth;
    return {
      x: view.x + (r[0] * x + r[1] * y + r[2] * depth + height * shift[0]) * view.scale,
      y: view.y - (r[3] * x + r[4] * y + r[5] * depth - height * shift[1]) * view.scale
    };
  };
  const fill = (a, b, c) => graphics.fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y);

  graphics.fillStyle(0x000000);
  const sides = 8;
  [...model.body, ...model.inside].filter((ring) => ring.end > view.hideBefore).forEach((ring) => {
    const getPoint = (radii, side, z) => {
      const angle = side / sides * Math.PI * 2;
      const radius = typeof radii === "number" ? radii : radii[0];
      return project(Math.cos(angle) * radius, Math.sin(angle) * radius, z);
    };
    for (let side = 0; side < sides; side++) {
      const a = getPoint(ring.front, side, ring.start);
      const b = getPoint(ring.front, side + 1, ring.start);
      const c = getPoint(ring.back, side + 1, ring.end);
      const d = getPoint(ring.back, side, ring.end);
      fill(a, b, c);
      fill(a, c, d);
    }
  });
  model.wings.forEach((wing) => {
    const angle = wing.angle * Math.PI / 180;
    wing.fill.forEach((triangle) => {
      fill(...triangle.map(([x, y]) => project(Math.cos(angle) * y, Math.sin(angle) * y, wing.start + x)));
    });
  });
}
