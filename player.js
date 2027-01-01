// Zeichnet die Spieler von hinten und von vorn. Nullpunkt sind die Füße, sie sind etwa 350 hoch.
// sponsors: Brust und Bauch. Leer heißt: noch kein Vertrag.

const PLAYER_LOOKS = {
  human: {
    nickname: ["THE", "ROOKIE"], emblem: "bolt",
    shirt: 0x1d2b53, shirtDark: 0x111a36, trim: 0xffd700,
    skin: 0xd9a47c, hair: 0x4a2f1d, beard: false,
    sponsors: ["", ""]
  },
  semiPro: {
    nickname: ["NIGHT", "OWL"], emblem: "moon",
    shirt: 0x7d0b22, shirtDark: 0x4a0614, trim: 0xe8e8ee,
    skin: 0xe3b391, hair: 0x1c1c22, beard: true,
    sponsors: ["TUNGSTA", "OCHE COLA"]
  }
};

// Wandelt Zeichnungen einmalig in ein fertiges Bild um. Das spart bei jedem Bild viel Rechenzeit.
// left, top, width, height: Ausschnitt, gemessen vom Nullpunkt der Zeichnung
let bakedCount = 0;
function bakeGraphics(scene, graphicsList, left, top, width, height, quality = 3) {
  const key = "baked-" + bakedCount++;
  const { x, y } = graphicsList[0];

  graphicsList.forEach((graphics) => {
    // Phaser malt immer ab (0, 0). Deshalb muss die Verschiebung als erster Befehl in der Zeichnung stehen
    graphics.translateCanvas(-left, -top);
    graphics.commandBuffer.unshift(...graphics.commandBuffer.splice(-3));
    graphics.setScale(quality);
    graphics.generateTexture(key, width * quality, height * quality);
    graphics.destroy();
  });

  const image = scene.add.image(x, y, key)
    .setOrigin(-left / width, -top / height)
    .setScale(1 / quality);
  image.baseScale = 1 / quality;
  return image;
}

// Macht aus wenigen Punkten eine weiche, geschlossene Form
function fillSmooth(graphics, points, color, alpha = 1) {
  const curve = new Phaser.Curves.Spline([...points, points[0]].flat());
  graphics.fillStyle(color, alpha);
  graphics.fillPoints(curve.getPoints(48), true);
}

// background: Farbe hinter dem Symbol, der Mond schneidet damit seine Sichel aus
function drawEmblem(graphics, name, color, background, x, y, size = 1) {
  graphics.fillStyle(color);
  if (name === "bolt") {
    graphics.fillPoints([[5, -16], [-10, 3], [-1, 3], [-5, 16], [10, -4], [1, -4]]
      .map(([dx, dy]) => ({ x: x + dx * size, y: y + dy * size })), true);
  }
  if (name === "moon") {
    graphics.fillCircle(x, y, 13 * size);
    graphics.fillStyle(background);
    graphics.fillCircle(x + 7 * size, y - 4 * size, 11 * size);
  }
}

// Das Shirt sieht von vorn und hinten gleich aus
function drawShirt(body, look) {
  const shirtShape = [[0, -289], [18, -290], [46, -281], [58, -262], [52, -222], [47, -182], [50, -150], [0, -144], [-50, -150], [-47, -182], [-52, -222], [-58, -262], [-46, -281], [-18, -290]];
  fillSmooth(body, shirtShape, look.shirt);
  fillSmooth(body, [[52, -240], [47, -182], [50, -151], [32, -147], [34, -190]], look.shirtDark);
  fillSmooth(body, [[-52, -240], [-47, -182], [-50, -151], [-32, -147], [-34, -190]], look.shirtDark);
  body.lineStyle(2, look.trim, 0.9);
  body.lineBetween(36, -228, 33, -150);
  body.lineBetween(-36, -228, -33, -150);
  body.lineStyle(2, 0xffffff, 0.35); // Gegenlicht auf den Schultern
  body.lineBetween(-20, -289, -46, -281);
  body.lineBetween(20, -289, 46, -281);
}

function drawBack(body, look) {
  body.fillStyle(look.skin);
  body.fillRoundedRect(-13, -310, 26, 32, 6);
  body.fillCircle(-21, -325, 5);
  body.fillCircle(21, -325, 5);
  body.fillEllipse(0, -322, 40, 46);
  fillSmooth(body, [[0, -351], [18, -343], [22, -326], [16, -309], [0, -304], [-16, -309], [-22, -326], [-18, -343]], look.hair);
  drawShirt(body, look);
  body.fillStyle(look.trim);
  body.fillRoundedRect(-17, -294, 34, 7, 3);
  drawEmblem(body, look.emblem, look.trim, look.shirt, 0, -262);
}

function drawFront(body, look) {
  // Hals, Ohren, Gesicht
  body.fillStyle(look.skin);
  body.fillRoundedRect(-13, -308, 26, 30, 6);
  body.fillCircle(-21, -324, 5);
  body.fillCircle(21, -324, 5);
  body.fillEllipse(0, -323, 41, 50);
  if (look.beard) {
    fillSmooth(body, [[-20, -322], [-15, -312], [0, -314], [15, -312], [20, -322], [16, -302], [0, -295], [-16, -302]], look.hair);
  }
  fillSmooth(body, [[-22, -326], [-20, -343], [0, -353], [20, -343], [22, -326], [16, -336], [0, -339], [-16, -336]], look.hair);
  body.fillStyle(0xffffff);
  body.fillEllipse(-8, -324, 8, 5);
  body.fillEllipse(8, -324, 8, 5);
  body.fillStyle(0x1c1c22);
  body.fillCircle(-8, -324, 2);
  body.fillCircle(8, -324, 2);
  body.lineStyle(2, look.hair);
  body.lineBetween(-13, -330, -4, -331);
  body.lineBetween(4, -331, 13, -330);
  body.lineStyle(2, 0x8a4b3c);
  body.beginPath();
  body.arc(0, -315, 8, Math.PI * 0.25, Math.PI * 0.75);
  body.strokePath();

  // Shirt mit offenem Kragen
  drawShirt(body, look);
  body.fillStyle(look.skin);
  body.fillTriangle(-10, -291, 10, -291, 0, -274);
  body.fillStyle(look.trim);
  body.fillTriangle(-19, -293, -8, -293, -3, -271);
  body.fillTriangle(19, -293, 8, -293, 3, -271);
  drawEmblem(body, look.emblem, look.trim, look.shirt, 27, -254, 0.55);
}

function createPlayer(scene, look) {
  const shadow = scene.add.ellipse(0, 0, 130, 20, 0x000000, 0.45);

  const createLeg = (side) => {
    const leg = scene.add.graphics({ x: side * 21, y: -165 });
    leg.fillStyle(0xd8d8e0);
    leg.fillEllipse(side * 4, 162, 33, 13);
    fillSmooth(leg, [[-20, -8], [19, -8], [17, 70], [14, 157], [-13, 157], [-17, 70]], 0x1b1b24);
    leg.lineStyle(1.5, 0x34344a, 0.8);
    leg.lineBetween(side * 11, 10, side * 9, 150);
    return bakeGraphics(scene, [leg], -32, -20, 64, 196);
  };
  const legs = [createLeg(-1), createLeg(1)];

  // Arme hängen an der Schulter, damit sie sich drehen lassen
  const createArm = (side) => {
    const arm = scene.add.graphics({ x: side * 50, y: -268 });
    fillSmooth(arm, [[side * 4, 38], [side * 21, 44], [side * 25, 90], [side * 19, 110], [side * 10, 108], [side * 10, 84]], look.skin);
    fillSmooth(arm, [[-side * 8, -14], [side * 10, -12], [side * 20, 8], [side * 28, 50], [side * 4, 56], [-side * 4, 26]], look.shirt);
    arm.lineStyle(3, look.trim);
    arm.lineBetween(side * 26, 50, side * 5, 54);
    return bakeGraphics(scene, [arm], -40, -24, 80, 144);
  };
  const arms = [createArm(-1), createArm(1)];

  const createBody = (draw) => {
    const body = scene.add.graphics();
    draw(body, look);
    return bakeGraphics(scene, [body], -72, -360, 144, 224);
  };
  const backImage = createBody(drawBack);
  const frontImage = createBody(drawFront);

  const trimText = "#" + look.trim.toString(16).padStart(6, "0");
  const addLine = (y, content, size, maxWidth, color = trimText) => {
    const text = scene.add.text(0, y, content, {
      fontFamily: "Arial Black, Arial", fontStyle: "bold", fontSize: size, color: color
    }).setOrigin(0.5).setResolution(3);
    if (text.width > maxWidth) text.setScale(maxWidth / text.width);
    return text;
  };
  const back = [backImage, addLine(-231, look.nickname[0], "13px", 56), addLine(-210, look.nickname[1], "24px", 57)];
  const front = [frontImage, addLine(-232, look.sponsors[0], "15px", 60, "#ffffff"), addLine(-198, look.sponsors[1], "13px", 60, "#ffffff")];

  // figure lässt sich zum Umdrehen schmal machen, der Schatten bleibt dabei liegen
  const figure = scene.add.container(0, 0, [...legs, ...arms, ...back, ...front]);
  const player = scene.add.container(0, 0, [shadow, figure]);
  player.figure = figure;
  player.legs = legs;
  player.arms = arms;
  player.walkSpeed = 0; // 0 = steht, 1 = geht
  player.reach = 0;     // 1 = rechter Arm greift zur Scheibe
  player.isCheering = false;

  player.showSide = (side) => {
    player.side = side; // "back" oder "front"
    back.forEach((item) => item.setVisible(side === "back"));
    front.forEach((item) => item.setVisible(side === "front"));
    figure.scaleX = 1;
  };
  player.showSide("back");
  return player;
}

// Umdrehen: schmal werden, Ansicht wechseln, wieder breit werden
function turnPlayer(scene, player, side, duration = 240) {
  if (player.side === side) return;
  scene.tweens.add({
    targets: player.figure,
    scaleX: 0.08,
    duration: duration / 2,
    ease: "Sine.easeIn",
    onComplete: () => {
      player.showSide(side);
      player.figure.scaleX = 0.08;
      scene.tweens.add({ targets: player.figure, scaleX: 1, duration: duration / 2, ease: "Sine.easeOut" });
    }
  });
}

// Wird bei jedem Bild aufgerufen: atmen, gehen, greifen, jubeln
function animatePlayer(player, time) {
  const step = Math.sin(time * 0.014) * player.walkSpeed;
  player.legs[0].scaleY = player.legs[0].baseScale * (1 - Math.max(0, step) * 0.07);
  player.legs[1].scaleY = player.legs[1].baseScale * (1 - Math.max(0, -step) * 0.07);

  player.arms.forEach((arm, index) => {
    const side = index === 0 ? -1 : 1;
    let target = step * 9 + Math.sin(time * 0.002) * 1.5;
    if (player.isCheering) target = -side * (150 + Math.sin(time * 0.012 + index) * 8);
    else if (side === 1 && player.reach > 0) target = -80 - player.reach * 30;
    arm.angle += (target - arm.angle) * 0.16; // weich zum Ziel drehen
  });
}