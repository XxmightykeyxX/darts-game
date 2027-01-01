// TV-Scoreboard am unteren Rand. Es bleibt während des ganzen Matches stehen.

const SCOREBOARD = { left: 15, top: 678, width: 420, headHeight: 24, rowHeight: 35, footHeight: 22 };

// add: Funktion, die ein Objekt in die Anzeige-Ebene legt
function createScoreboard(scene, add, style) {
  const { left, top, width, headHeight, rowHeight, footHeight } = SCOREBOARD;
  const right = left + width;
  const rowsTop = top + headHeight;
  const footTop = rowsTop + rowHeight * 2;
  const rowY = (index) => rowsTop + rowHeight * (index + 0.5);

  const group = add(scene.add.container(0, 0));
  const addText = (x, y, size, color, originX = 0.5, weight = "bold") => {
    const text = scene.add.text(x, y, "", { fontFamily: "Arial", fontStyle: weight, fontSize: size, color: color })
      .setOrigin(originX, 0.5).setResolution(RESOLUTION);
    group.add(text);
    return text;
  };

  // Feld mit dem Finishweg: schiebt sich oben heraus
  const route = scene.add.container(0, 0);
  const routeBox = scene.add.rectangle(left, top, 170, 24, style.accent).setOrigin(0, 0);
  const routeText = scene.add.text(left + 85, top + 12, "", { fontFamily: "Arial", fontStyle: "bold", fontSize: "15px", color: "#ffffff" })
    .setOrigin(0.5).setResolution(RESOLUTION);
  route.add([routeBox, routeText]);
  group.add(route);

  const background = scene.add.graphics();
  background.fillStyle(style.head);
  background.fillRect(left, top, width, headHeight);
  background.fillStyle(0xf3f2f7);
  background.fillRect(left, rowsTop, width, rowHeight * 2);
  background.fillStyle(0x16121f);
  background.fillRect(right - 82, rowsTop, 82, rowHeight * 2);
  background.fillStyle(style.head);
  background.fillRect(left, footTop, width, footHeight);
  background.fillStyle(style.accent);
  background.fillRect(left, top, 5, headHeight + rowHeight * 2 + footHeight);
  group.add(background);

  // Markierung, die zum aktiven Spieler gleitet
  const marker = scene.add.rectangle(left + 5, rowY(0), width - 87, rowHeight, style.accent, 0.22).setOrigin(0, 0.5);
  const arrow = scene.add.triangle(right - 11, rowY(0), 0, 6, 9, 0, 9, 12, style.accentLight);
  group.add([marker, arrow]);
  const divider = scene.add.rectangle(left + 5, rowsTop + rowHeight, width - 5, 1, 0x16121f, 0.25).setOrigin(0, 0.5);
  group.add(divider);

  const title = addText(left + 14, top + headHeight / 2, "13px", "#ffffff", 0);
  const setsHead = addText(right - 158, top + headHeight / 2, "12px", "#d9d2ea").setText("Sets");
  addText(right - 110, top + headHeight / 2, "12px", "#d9d2ea").setText("Legs");
  const foot = addText(left + 14, footTop + footHeight / 2, "12px", "#d9d2ea", 0, "normal");

  const rows = [0, 1].map((index) => ({
    dot: group.add(scene.add.circle(left + 18, rowY(index), 4, style.accent)).last,
    name: addText(left + 30, rowY(index), "19px", "#16121f", 0),
    sets: addText(right - 158, rowY(index), "20px", "#16121f"),
    legs: addText(right - 110, rowY(index), "20px", "#16121f"),
    rest: addText(right - 50, rowY(index), "24px", "#ffffff"),
    shown: null
  }));

  let activeRow = 0;
  let isRouteOpen = false;

  const moveMarker = (index) => {
    if (index === activeRow) return;
    activeRow = index;
    scene.tweens.add({ targets: [marker, arrow], y: rowY(index), duration: 350, ease: "Cubic.easeOut" });
  };

  const showRoute = (parts) => {
    if (parts) routeText.setText(parts.join("   "));
    if (isRouteOpen === Boolean(parts)) return;
    isRouteOpen = Boolean(parts);
    scene.tweens.add({ targets: route, y: isRouteOpen ? -24 : 0, duration: 300, ease: "Cubic.easeOut" });
  };

  const countTo = (row, value) => {
    if (row.shown === value) return;
    const counter = { value: row.shown === null ? value : row.shown };
    row.shown = value;
    row.rest.setText(Math.round(counter.value));
    scene.tweens.add({
      targets: counter,
      value: value,
      duration: 350,
      onUpdate: () => { if (row.shown === value) row.rest.setText(Math.round(counter.value)); },
      onComplete: () => { if (row.shown === value) row.rest.setText(value); }
    });
  };

  group.setVisible(false);

  return {
    setVisible: (isVisible) => group.setVisible(isVisible),

    reset: () => {
      rows.forEach((row) => { row.shown = null; });
      isRouteOpen = false;
      route.y = 0;
      activeRow = 0;
      marker.y = rowY(0);
      arrow.y = rowY(0);
    },

    // names: angezeigte Namen, active: wer wirft, isBullOff: dann gibt es noch keinen Anwurf
    update: (match, names, active, isBullOff) => {
      const hasSets = match.setsToWin > 1;
      const toWin = hasSets ? match.setsToWin : match.legsToWin;
      title.setText(isBullOff ? "Ausbullen"
        : !hasSets && toWin === 1 ? "1 Leg"
        : "Best of " + (toWin * 2 - 1) + (hasSets ? " Sets" : " Legs"));
      setsHead.setVisible(hasSets);
      match.players.forEach((player, index) => {
        const row = rows[index];
        row.name.setText(names[index]);
        row.sets.setText(player.sets).setVisible(hasSets);
        row.legs.setText(player.legs);
        row.dot.setVisible(!isBullOff && match.starter === index);
        countTo(row, player.remaining);
      });
      moveMarker(active);

      const dartsLeft = 3 - match.turn.hits.length;
      const remaining = match.players[active].remaining;
      showRoute(!isBullOff && active === match.current && dartsLeft > 0 && remaining > 1
        ? getCheckoutRoute(remaining, dartsLeft)
        : null);
    },

    setFoot: (content) => {
      if (foot.text === content) return;
      scene.tweens.add({
        targets: foot,
        alpha: 0,
        duration: 150,
        onComplete: () => {
          foot.setText(content);
          scene.tweens.add({ targets: foot, alpha: 1, duration: 150 });
        }
      });
    }
  };
}