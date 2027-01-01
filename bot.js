// ---------- Bot-Profile ----------
const BOTS = {
  semiPro: {
    name: "Night Owl",
    spread: 11,      // Streuung in mm: kleiner = genauer
    daySwing: 0.07,   // Tagesform: gilt das ganze Match
    formSwing: 0.1,   // Phasen innerhalb des Matches
    nerves: 1.08,     // Charakter: Streuung auf Doppel, 1 = nervenstark
    nerveSwing: 0.1   // wie verschieden seine Nerven von Match zu Match sind
  }
};

// ---------- Finishwege ----------
const CHECKOUTS = {
  170: "T20 T20 BULL", 167: "T20 T19 BULL", 164: "T20 T18 BULL", 161: "T20 T17 BULL",
  160: "T20 T20 D20", 158: "T20 T20 D19", 157: "T20 T19 D20", 156: "T20 T20 D18",
  155: "T20 T19 D19", 154: "T20 T18 D20", 153: "T20 T19 D18", 152: "T20 T20 D16",
  151: "T20 T17 D20", 150: "T20 T18 D18", 149: "T20 T19 D16", 148: "T20 T20 D14",
  147: "T20 T17 D18", 146: "T20 T18 D16", 145: "T20 T19 D14", 144: "T20 T20 D12",
  143: "T20 T17 D16", 142: "T20 T14 D20", 141: "T20 T19 D12", 140: "T20 T20 D10",
  139: "T20 T13 D20", 138: "T20 T18 D12", 137: "T20 T19 D10", 136: "T20 T20 D8",
  135: "T20 T17 D12", 134: "T20 T14 D16", 133: "T20 T19 D8", 132: "T20 T16 D12",
  131: "T20 T13 D16", 130: "T20 T20 D5", 129: "T19 T16 D12", 128: "T18 T14 D16",
  127: "T20 T17 D8", 126: "T19 T19 D6", 125: "BULL T17 D12", 124: "T20 T16 D8",
  123: "T19 T16 D9", 122: "T18 T18 D7", 121: "T20 T11 D14", 120: "T20 S20 D20",
  119: "T19 T12 D13", 118: "T20 S18 D20", 117: "T20 S17 D20", 116: "T20 S16 D20",
  115: "T20 S15 D20", 114: "T20 S14 D20", 113: "T20 S13 D20", 112: "T20 S12 D20",
  111: "T20 S11 D20", 110: "T20 S10 D20", 109: "T20 S9 D20", 108: "T20 S16 D16",
  107: "T19 S10 D20", 106: "T20 S6 D20", 105: "T20 S13 D16", 104: "T18 S10 D20",
  103: "T19 S6 D20", 102: "T20 S10 D16", 101: "T17 S10 D20", 100: "T20 D20",
  99: "T19 S10 D16", 98: "T20 D19", 97: "T19 D20", 96: "T20 D18", 95: "T19 D19",
  94: "T18 D20", 93: "T19 D18", 92: "T20 D16", 91: "T17 D20", 90: "T20 D15",
  89: "T19 D16", 88: "T20 D14", 87: "T17 D18", 86: "T18 D16", 85: "T15 D20",
  84: "T20 D12", 83: "T17 D16", 82: "T14 D20", 81: "T19 D12", 80: "T20 D10",
  79: "T19 D11", 78: "T18 D12", 77: "T19 D10", 76: "T20 D8", 75: "T17 D12",
  74: "T14 D16", 73: "T19 D8", 72: "T16 D12", 71: "T13 D16", 70: "T18 D8",
  69: "T19 D6", 68: "T20 D4", 67: "T17 D8", 66: "T10 D18", 65: "T11 D16",
  64: "T16 D8", 63: "T13 D12", 62: "T10 D16", 61: "T15 D8", 60: "S20 D20",
  59: "S19 D20", 58: "S18 D20", 57: "S17 D20", 56: "S16 D20", 55: "S15 D20",
  54: "S14 D20", 53: "S13 D20", 52: "S12 D20", 51: "S11 D20", 50: "S10 D20",
  49: "S9 D20", 48: "S16 D16", 47: "S15 D16", 46: "S6 D20", 45: "S13 D16",
  44: "S12 D16", 43: "S11 D16", 42: "S10 D16", 41: "S9 D16", 39: "S7 D16",
  37: "S5 D16", 35: "S3 D16", 33: "S1 D16", 31: "S15 D8", 29: "S13 D8",
  27: "S11 D8", 25: "S9 D8", 23: "S7 D8", 21: "S5 D8", 19: "S3 D8", 17: "S1 D8",
  15: "S7 D4", 13: "S5 D4", 11: "S3 D4", 9: "S1 D4", 7: "S3 D2", 5: "S1 D2", 3: "S1 D1"
};

// Mit nur noch zwei Darts geht es hier über das Bullseye
const TWO_DART_CHECKOUTS = { 110: "T20 BULL", 107: "T19 BULL", 104: "T18 BULL", 101: "T17 BULL" };

// Reste, die sich mit drei Darts nicht auschecken lassen
const BOGEY_NUMBERS = [169, 168, 166, 165, 163, 162, 159];

// Finishweg als Liste, zum Beispiel ["T20", "T14", "D11"]. null = mit diesen Darts nicht machbar
function getCheckoutRoute(remaining, dartsLeft) {
  if (remaining <= 40 && remaining % 2 === 0) return ["D" + remaining / 2];
  if (remaining === 50 && dartsLeft === 1) return ["BULL"];

  const table = dartsLeft === 2 && TWO_DART_CHECKOUTS[remaining] ? TWO_DART_CHECKOUTS : CHECKOUTS;
  const route = table[remaining] ? table[remaining].split(" ") : null;
  return route && route.length <= dartsLeft ? route : null;
}

// ---------- Entscheiden ----------
function chooseTarget(remaining, dartsLeft, opponentRemaining) {
  // Kann der Gegner gleich auschecken, geht er mehr Risiko
  const isUrgent = opponentRemaining <= 100;

  // Direkt auf Doppel
  if (remaining <= 40 && remaining % 2 === 0) return "D" + remaining / 2;
  if (remaining === 50 && dartsLeft === 1 && isUrgent) return "BULL";

  // 125: Bull zuerst, danach bleibt mit 100 oder 75 ein 2-Dart-Finish
  if (remaining === 125) return "BULL";
  // 132 und 135 gehen auch über Bull, das lohnt sich aber nur unter Druck
  if ((remaining === 132 || remaining === 135) && dartsLeft === 3 && isUrgent) return "BULL";

  // Finishweg, wenn die Darts dafür reichen
  if (dartsLeft === 2 && isUrgent && TWO_DART_CHECKOUTS[remaining]) {
    return TWO_DART_CHECKOUTS[remaining].split(" ")[0];
  }
  const route = CHECKOUTS[remaining] ? CHECKOUTS[remaining].split(" ") : null;
  if (route && (route.length <= dartsLeft || remaining <= 60)) return route[0];

  // Sonst punkten, ohne sich einen schlechten Rest zu stellen
  for (const number of [20, 19, 18, 17]) {
    const afterTriple = remaining - number * 3;
    const afterSingle = remaining - number;
    const isSafe = afterTriple >= 2;
    const leavesBogey = dartsLeft === 1 &&
      (BOGEY_NUMBERS.includes(afterTriple) || BOGEY_NUMBERS.includes(afterSingle));
    if (isSafe && !leavesBogey) return "T" + number;
  }
  return "T20";
}

// ---------- Werfen ----------
// Zufallszahl um 0: kleine Werte sind häufig, große selten
function randomNormal() {
  const u = 1 - Math.random();
  const v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Mitte des Zielfelds in mm, gemessen von der Scheibenmitte
function getTargetPosition(target) {
  if (target === "BULL") return { x: 0, y: 0 };

  const radius = { S: 134.5, D: 166, T: 103 }[target[0]];
  const index = BOARD_NUMBERS.indexOf(Number(target.slice(1)));
  const angle = (-90 + index * 18) * Math.PI / 180;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

// ---------- Verfassung ----------
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// Wird zu Beginn jedes Matches ausgewürfelt
function createBotState(bot) {
  const dayForm = clamp(1 + randomNormal() * bot.daySwing, 0.85, 1.18);
  return {
    dayForm: dayForm, // 1 = normal, kleiner = besser
    form: dayForm,
    nerves: bot.nerves + randomNormal() * bot.nerveSwing,
    missedDoubles: 0
  };
}

// Vor jeder Aufnahme: Die Form driftet langsam und kehrt zur Tagesform zurück
function driftForm(bot, state) {
  const drift = (state.form - state.dayForm) * 0.9 + randomNormal() * bot.formSwing * 0.44;
  state.form = clamp(state.dayForm + drift, 0.75, 1.3);
}

// Wie stark er gerade auf Doppel streut
function getDoubleFactor(state, situation) {
  let factor = state.nerves + Math.min(state.missedDoubles * 0.03, 0.12);
  if (situation.isMatchDart) factor += 0.05;
  if (situation.opponentRemaining <= 170) factor += 0.04;
  if (situation.opponentRemaining >= situation.remaining + 150) factor -= 0.08;
  return clamp(factor, 0.9, 1.5);
}

// situation: { remaining, dartsLeft, opponentRemaining, isMatchDart }
function getBotThrow(bot, state, situation) {
  const target = chooseTarget(situation.remaining, situation.dartsLeft, situation.opponentRemaining);
  const position = getTargetPosition(target);
  const isCheckout = target[0] === "D" || (target === "BULL" && situation.remaining === 50);
  const spread = bot.spread * state.form * (isCheckout ? getDoubleFactor(state, situation) : 1);

  return {
    isCheckout: isCheckout,
    x: BOARD_X + (position.x + randomNormal() * spread) * BOARD_SCALE,
    y: BOARD_Y + (position.y + randomNormal() * spread) * BOARD_SCALE
  };
}

// Wurf aufs Bull beim Ausbullen
function getBotBullThrow(bot, state) {
  const spread = bot.spread * state.form;
  return {
    isCheckout: false,
    x: BOARD_X + randomNormal() * spread * BOARD_SCALE,
    y: BOARD_Y + randomNormal() * spread * BOARD_SCALE
  };
}

// Baut die Situation aus dem laufenden Match
function getSituation(match) {
  const player = match.players[match.current];
  return {
    remaining: player.remaining,
    dartsLeft: 3 - match.turn.hits.length,
    opponentRemaining: match.players[1 - match.current].remaining,
    isMatchDart: player.legs === match.legsToWin - 1 &&
      player.sets === match.setsToWin - 1
  };
}

// ---------- Test in der Konsole ----------
// Zwei gleiche Bots spielen ein Leg gegeneinander
function simulateLeg(bot) {
  const match = createMatch(["A", "B"], { startScore: 501, setsToWin: 1, legsToWin: 1 }, 0);
  const states = [createBotState(bot), createBotState(bot)];
  driftForm(bot, states[0]);

  while (true) {
    const state = states[match.current];
    const shot = getBotThrow(bot, state, getSituation(match));
    const result = applyDart(match, getHit(shot.x, shot.y));

    if (result === "match") {
      return [match.players[match.current], match.players[1 - match.current]]; // Sieger zuerst
    }
    if (shot.isCheckout) state.missedDoubles++;
    if (result !== "next") {
      nextTurn(match);
      driftForm(bot, states[match.current]);
    }
  }
}

function testBot(bot = BOTS.semiPro) {
  for (let i = 1; i <= 10; i++) {
    const players = simulateLeg(bot);
    console.log("Leg " + i + ": Sieger " + getAverage(players[0]).toFixed(1) +
      ", Verlierer " + getAverage(players[1]).toFixed(1));
  }

  let scored = 0;
  let darts = 0;
  for (let i = 0; i < 2000; i++) {
    simulateLeg(bot).forEach((player) => {
      scored += player.scored;
      darts += player.darts;
    });
  }
  console.log("Average über 2000 Legs: " + (scored / darts * 3).toFixed(1));
}