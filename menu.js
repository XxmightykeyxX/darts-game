// Overlay-Menü nach dem Match. Das HTML steht in index.html, das Aussehen in style.css.

const menu = document.getElementById("menu");
const resultView = document.getElementById("result-view");
const statsView = document.getElementById("stats-view");
const tabButtons = document.querySelectorAll("[data-tab]");

let startNewMatch = null;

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

function showView(view) {
  resultView.hidden = view !== resultView;
  statsView.hidden = view !== statsView;
}

// Wird am Ende eines Matches aufgerufen
function openMatchMenu(match, onNewMatch) {
  const [left, right] = match.players;
  const winner = match.legHistory[match.legHistory.length - 1].winner;
  startNewMatch = onNewMatch;

  document.getElementById("result-title").textContent =
    winner === 0 ? "Du gewinnst!" : match.players[winner].name + " gewinnt!";
  document.getElementById("result-score").textContent = left.legs + " : " + right.legs;

  fillTable(
    document.getElementById("stats-table"),
    [left.name, "", right.name],
    getStatRows(match)
  );
  fillTable(
    document.getElementById("legs-table"),
    ["Leg", "Gewinner", "Darts", "Finish", "Rest Gegner"],
    match.legHistory.map((leg, index) => [
      index + 1,
      match.players[leg.winner].name,
      leg.darts,
      leg.finish,
      leg.loserRemaining
    ])
  );

  showTab("stats");
  showView(resultView);
  menu.hidden = false;
}

// ---------- Buttons ----------
document.getElementById("new-match-button").addEventListener("click", () => {
  menu.hidden = true;
  startNewMatch();
});
document.getElementById("stats-button").addEventListener("click", () => showView(statsView));
document.getElementById("back-button").addEventListener("click", () => showView(resultView));
tabButtons.forEach((button) => {
  button.addEventListener("click", () => showTab(button.dataset.tab));
});
