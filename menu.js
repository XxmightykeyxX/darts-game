// Alle Menüs. Das HTML steht in index.html, das Aussehen in style.css.

const menu = document.getElementById("menu");
const views = document.querySelectorAll(".menu-box");
const tabButtons = document.querySelectorAll("[data-tab]");
const settingButtons = document.querySelectorAll("[data-setting]");

let gameControls = null; // wird in script.js gesetzt, sobald das Spiel geladen ist
const settings = { sets: 1, legs: 5 }; // jeweils "Best of"

// ---------- Ansichten ----------
function showView(id) {
  views.forEach((view) => { view.hidden = view.id !== id; });
}

function openMenu(id) {
  showView(id);
  menu.hidden = false;
}

function closeMenu() {
  menu.hidden = true;
}

// Kurzform: Klick auf einen Button mit einer Funktion verbinden
function onClick(id, action) {
  document.getElementById(id).addEventListener("click", action);
}

// ---------- Spielmodus ----------
// Best of 5 heißt: 3 Siege reichen
function getWinsNeeded(bestOf) {
  return (bestOf + 1) / 2;
}

function updateSetup() {
  settingButtons.forEach((button) => {
    const isActive = settings[button.dataset.setting] === Number(button.dataset.value);
    button.classList.toggle("active", isActive);
  });

  const sets = getWinsNeeded(settings.sets);
  const legs = getWinsNeeded(settings.legs);
  const legText = legs === 1 ? "1 Leg" : legs + " Legs";
  document.getElementById("mode-summary").textContent = sets === 1
    ? "Wer zuerst " + legText + " gewinnt, holt das Match."
    : "Ein Set braucht " + legText + ". Wer zuerst " + sets + " Sets gewinnt, holt das Match.";
}

// ---------- Ergebnis und Statistik ----------
// Baut eine Tabelle aus einer Kopfzeile und einer Liste von Zeilen
function fillTable(table, header, rows) {
  table.replaceChildren();
  [header, ...rows].forEach((cells, rowIndex) => {
    const tr = table.insertRow();
    cells.forEach((content) => {
      const cell = document.createElement(rowIndex === 0 ? "th" : "td");
      cell.textContent = content;
      tr.appendChild(cell);
    });
  });
}

function showTab(name) {
  document.getElementById("stats-table").hidden = name !== "stats";
  document.getElementById("legs-table").hidden = name !== "legs";
  tabButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === name);
  });
}

// Wird am Ende eines Matches aufgerufen
function openMatchMenu(match) {
  const [left, right] = match.players;
  const hasSets = match.setsToWin > 1;
  const winner = match.legHistory[match.legHistory.length - 1].winner;

  document.getElementById("result-title").textContent =
    winner === 0 ? "Du gewinnst!" : match.players[winner].name + " gewinnt!";
  document.getElementById("result-score").textContent = hasSets
    ? left.sets + " : " + right.sets
    : left.legs + " : " + right.legs;

  fillTable(
    document.getElementById("stats-table"),
    [left.name, "", right.name],
    getStatRows(match)
  );
  fillTable(
    document.getElementById("legs-table"),
    [hasSets ? "Set/Leg" : "Leg", "Gewinner", "Darts", "Finish", "Rest Gegner"],
    match.legHistory.map((leg) => [
      hasSets ? leg.set + " / " + leg.leg : leg.leg,
      match.players[leg.winner].name,
      leg.darts,
      leg.finish,
      leg.loserRemaining
    ])
  );

  showTab("stats");
  openMenu("result-view");
}

// ---------- Buttons ----------
onClick("exhibition-button", () => showView("setup-view"));
onClick("setup-back-button", () => showView("main-view"));

onClick("start-button", () => {
  if (!gameControls) return; // Spiel lädt noch
  closeMenu();
  gameControls.start({
    setsToWin: getWinsNeeded(settings.sets),
    legsToWin: getWinsNeeded(settings.legs)
  });
});

onClick("resume-button", () => {
  closeMenu();
  gameControls.resume();
});
onClick("quit-button", () => {
  gameControls.quit();
  showView("main-view");
});

onClick("new-match-button", () => {
  closeMenu();
  gameControls.restart();
});
onClick("stats-button", () => showView("stats-view"));
onClick("back-button", () => showView("result-view"));
onClick("main-menu-button", () => {
  gameControls.quit();
  showView("main-view");
});

settingButtons.forEach((button) => {
  button.addEventListener("click", () => {
    settings[button.dataset.setting] = Number(button.dataset.value);
    updateSetup();
  });
});
tabButtons.forEach((button) => {
  button.addEventListener("click", () => showTab(button.dataset.tab));
});

updateSetup();