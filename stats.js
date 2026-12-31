// Berechnet die Statistik eines Spielers aus dem Match, ohne Grafik.

function getStats(match, playerIndex) {
  const player = match.players[playerIndex];
  const wonLegs = match.legHistory.filter((leg) => leg.winner === playerIndex);
  const countTurns = (min, max) => {
    return player.turns.filter((turn) => turn.points >= min && turn.points <= max).length;
  };

  // First 9: nur die ersten drei Aufnahmen jedes Legs
  const firstTurns = player.turns.filter((turn) => turn.legTurn <= 3);
  const firstPoints = firstTurns.reduce((sum, turn) => sum + turn.points, 0);
  const firstDarts = firstTurns.reduce((sum, turn) => sum + turn.darts, 0);

  return {
    average: getAverage(player),
    firstNine: firstDarts === 0 ? 0 : firstPoints / firstDarts * 3,
    doublesHit: player.doublesHit,
    doublesThrown: player.doublesThrown,
    count100: countTurns(100, 139),
    count140: countTurns(140, 179),
    count180: countTurns(180, 180),
    highFinish: wonLegs.length === 0 ? null : Math.max(...wonLegs.map((leg) => leg.finish)),
    bestLeg: wonLegs.length === 0 ? null : Math.min(...wonLegs.map((leg) => leg.darts))
  };
}

// Zeilen für die Tabelle: [Wert links, Bezeichnung, Wert rechts]
function getStatRows(match) {
  const left = getStats(match, 0);
  const right = getStats(match, 1);

  const row = (label, format) => [format(left), label, format(right)];
  const orDash = (value) => (value === null ? "–" : String(value));

  return [
    row("Average", (s) => s.average.toFixed(1)),
    row("First 9 Average", (s) => s.firstNine.toFixed(1)),
    row("Doppel", (s) => s.doublesHit + " von " + s.doublesThrown),
    row("Doppelquote", (s) => {
      return s.doublesThrown === 0 ? "–" : Math.round(s.doublesHit / s.doublesThrown * 100) + " %";
    }),
    row("100+", (s) => String(s.count100)),
    row("140+", (s) => String(s.count140)),
    row("180", (s) => String(s.count180)),
    row("High Finish", (s) => orDash(s.highFinish)),
    row("Bestes Leg", (s) => (s.bestLeg === null ? "–" : s.bestLeg + " Darts"))
  ];
}