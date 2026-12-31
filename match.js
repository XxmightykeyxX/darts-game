// Regeln für ein Match, komplett ohne Grafik.
// match.current ist 0 oder 1 und sagt, wer gerade wirft.

function createMatch(names, startScore, legsToWin, starter) {
  const match = {
    startScore: startScore,
    legsToWin: legsToWin,
    starter: starter,
    current: starter,
    players: names.map((name) => ({
      name: name,
      remaining: startScore,
      legs: 0,
      darts: 0,   // alle Darts im Match
      scored: 0   // alle Punkte im Match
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

// Wertet einen Dart. Ergebnis: "next", "turnEnd", "bust", "leg" oder "match"
function applyDart(match, hit) {
  const player = match.players[match.current];
  const turn = match.turn;
  const newRemaining = player.remaining - hit.points;

  player.darts++;
  turn.hits.push(hit.label);

  // Überworfen: unter 0, Rest 1 oder 0 ohne Double
  if (newRemaining < 0 || newRemaining === 1 || (newRemaining === 0 && !hit.isDouble)) {
    player.scored -= turn.total;
    player.remaining = turn.startRemaining;
    turn.total = 0;
    return "bust";
  }

  player.remaining = newRemaining;
  player.scored += hit.points;
  turn.total += hit.points;

  if (newRemaining === 0) {
    player.legs++;
    return player.legs === match.legsToWin ? "match" : "leg";
  }
  return turn.hits.length === 3 ? "turnEnd" : "next";
}

function nextTurn(match) {
  match.current = 1 - match.current;
  startMatchTurn(match);
}

// Neues Leg: Der Anwurf wechselt
function nextLeg(match) {
  match.players.forEach((player) => { player.remaining = match.startScore; });
  match.starter = 1 - match.starter;
  match.current = match.starter;
  startMatchTurn(match);
}

function getAverage(player) {
  return player.darts === 0 ? 0 : player.scored / player.darts * 3;
}