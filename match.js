// Regeln für ein Match, komplett ohne Grafik.
// match.current ist 0 oder 1 und sagt, wer gerade wirft.

function createMatch(names, startScore, legsToWin, starter) {
  const match = {
    startScore: startScore,
    legsToWin: legsToWin,
    starter: starter,
    current: starter,
    legHistory: [], // ein Eintrag pro gespieltem Leg
    players: names.map((name) => ({
      name: name,
      remaining: startScore,
      legs: 0,
      darts: 0,         // alle Darts im Match
      scored: 0,        // alle Punkte im Match
      legTurns: 0,      // Aufnahmen im aktuellen Leg
      legDarts: 0,      // Darts im aktuellen Leg
      turns: [],        // jede Aufnahme: { points, darts, legTurn }
      doublesThrown: 0,
      doublesHit: 0
    })),
    turn: null
  };
  startMatchTurn(match);
  return match;
}

function startMatchTurn(match) {
  match.turn = {
    startRemaining: match.players[match.current].remaining,
    total: 0,
    hits: []
  };
}

// Zählt dieser Dart als Versuch auf ein Doppel?
// Bei Rest 50 nur, wenn er wirklich im Bull-Bereich landet
function isDoubleAttempt(remaining, hit) {
  if (remaining === 50) return hit.label === "Bullseye" || hit.label === "Single Bull";
  return remaining <= 40 && remaining % 2 === 0;
}

function finishMatchTurn(match) {
  const player = match.players[match.current];
  player.legTurns++;
  player.turns.push({
    points: match.turn.total,
    darts: match.turn.hits.length,
    legTurn: player.legTurns
  });
}

// Wertet einen Dart. Ergebnis: "next", "turnEnd", "bust", "leg" oder "match"
function applyDart(match, hit) {
  const player = match.players[match.current];
  const turn = match.turn;
  const newRemaining = player.remaining - hit.points;

  if (isDoubleAttempt(player.remaining, hit)) player.doublesThrown++;
  player.darts++;
  player.legDarts++;
  turn.hits.push(hit.label);

  // Überworfen: unter 0, Rest 1 oder 0 ohne Double
  if (newRemaining < 0 || newRemaining === 1 || (newRemaining === 0 && !hit.isDouble)) {
    player.scored -= turn.total;
    player.remaining = turn.startRemaining;
    turn.total = 0;
    finishMatchTurn(match);
    return "bust";
  }

  player.remaining = newRemaining;
  player.scored += hit.points;
  turn.total += hit.points;

  if (newRemaining === 0) {
    player.legs++;
    player.doublesHit++;
    finishMatchTurn(match);
    match.legHistory.push({
      winner: match.current,
      darts: player.legDarts,
      finish: turn.total,
      loserRemaining: match.players[1 - match.current].remaining
    });
    return player.legs === match.legsToWin ? "match" : "leg";
  }

  if (turn.hits.length < 3) return "next";
  finishMatchTurn(match);
  return "turnEnd";
}

// ---------- Ausbullen ----------
// ring: 0 = Bullseye, 1 = Single Bull, 2 = daneben. distance in mm zur Mitte
function getBullResult(x, y) {
  const dx = x - BOARD_X;
  const dy = y - BOARD_Y;
  const distance = Math.sqrt(dx * dx + dy * dy) / BOARD_SCALE;
  const ring = distance <= 6.35 ? 0 : distance <= 15.9 ? 1 : 2;
  return { ring: ring, distance: distance };
}

// Liefert 0 oder 1, bei Gleichstand null
function getBullWinner(results) {
  const [first, second] = results;
  if (first.ring !== second.ring) return first.ring < second.ring ? 0 : 1;
  if (first.ring < 2) return null; // beide im selben Bull-Ring
  return first.distance <= second.distance ? 0 : 1;
}

// Legt fest, wer das erste Leg beginnt
function setStarter(match, starter) {
  match.starter = starter;
  match.current = starter;
  startMatchTurn(match);
}

// ---------- Ablauf ----------
function nextTurn(match) {
  match.current = 1 - match.current;
  startMatchTurn(match);
}

// Neues Leg: Der Anwurf wechselt
function nextLeg(match) {
  match.players.forEach((player) => {
    player.remaining = match.startScore;
    player.legTurns = 0;
    player.legDarts = 0;
  });
  match.starter = 1 - match.starter;
  match.current = match.starter;
  startMatchTurn(match);
}

function getAverage(player) {
  return player.darts === 0 ? 0 : player.scored / player.darts * 3;
}
