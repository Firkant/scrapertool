const els = {
  addColBtn: document.querySelector("#addColBtn"),
  addRowBtn: document.querySelector("#addRowBtn"),
  minPlaysInput: document.querySelector("#minPlaysInput"),
  resetBtn: document.querySelector("#resetBtn"),
  loading: document.querySelector("#loading"),
  matrixContainer: document.querySelector("#matrixContainer")
};

let fighters = [];
let matchups = [];
let matchupLookup = new Map();
let tooltip;

// Current axis state — arrays of fighter names
let xFighters = [];
let yFighters = [];

// ── Utilities ────────────────────────────────────────────────────────────────

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} failed with status ${res.status}`);
  return res.json();
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function number(value) {
  return Number(value || 0);
}

function makeKey(a, b) {
  return [a, b].sort((x, y) => x.localeCompare(y)).join("|||");
}

function getMatchup(rowFighter, colFighter) {
  return matchupLookup.get(makeKey(rowFighter, colFighter));
}

function getRowFighterStats(rowFighter, colFighter) {
  if (rowFighter === colFighter) return null;
  const matchup = getMatchup(rowFighter, colFighter);
  if (!matchup) return null;
  const plays = number(matchup.plays);
  if (matchup.fighter_a === rowFighter) {
    return { wins: number(matchup.wins_a), losses: number(matchup.wins_b), plays };
  }
  return { wins: number(matchup.wins_b), losses: number(matchup.wins_a), plays };
}

function winRate(stats) {
  if (!stats) return null;
  const wins = number(stats.wins);
  const losses = number(stats.losses);
  const total = wins + losses || number(stats.plays);
  if (!total) return null;
  return Math.round((wins / total) * 100);
}

function colorForRate(rate) {
  if (rate === null) return "#f3f4f6";
  if (rate <= 20) return "#ef1c00";
  if (rate <= 30) return "#f57c00";
  if (rate <= 40) return "#f8b000";
  if (rate <= 50) return "#fff200";
  if (rate <= 60) return "#d6ef00";
  if (rate <= 70) return "#a7e600";
  return "#55d900";
}

function textForRate(rate) {
  if (rate === null) return "no<br>stats";
  return `${rate}%`;
}

function buildLookup() {
  matchupLookup = new Map();
  for (const row of matchups) {
    matchupLookup.set(makeKey(row.fighter_a, row.fighter_b), row);
  }
}

// ── Select builder ───────────────────────────────────────────────────────────

/**
 * Creates a <select> for picking a fighter.
 * onChange updates the state array at `index` and re-renders.
 */
function makeFighterSelect(value, stateArray, index) {
  const select = document.createElement("select");
  select.className = "fighterSelect";
  select.innerHTML = fighters
    .map(f => `<option value="${escapeHtml(f)}"${f === value ? " selected" : ""}>${escapeHtml(f)}</option>`)
    .join("");

  select.addEventListener("change", () => {
    stateArray[index] = select.value;
    renderMatrix();
  });

  return select;
}

/**
 * Creates a small ✕ remove button.
 * Removes index from stateArray and re-renders. Min 1 enforced.
 */
function makeRemoveBtn(stateArray, index) {
  const btn = document.createElement("button");
  btn.textContent = "✕";
  btn.className = "remove-select-btn";
  btn.addEventListener("click", () => {
    if (stateArray.length <= 1) return;
    stateArray.splice(index, 1);
    renderMatrix();
  });
  return btn;
}

// ── Average helper ───────────────────────────────────────────────────────────

function averageForRow(rowFighter, colFighters, minPlays) {
  const rates = [];
  for (const colFighter of colFighters) {
    const stats = getRowFighterStats(rowFighter, colFighter);
    if (!stats || number(stats.plays) < minPlays) continue;
    const rate = winRate(stats);
    if (rate !== null) rates.push(rate);
  }
  if (rates.length === 0) return null;
  return Math.round(rates.reduce((sum, r) => sum + r, 0) / rates.length);
}

// ── Matrix render ────────────────────────────────────────────────────────────

function renderMatrix() {
  const minPlays = Math.max(0, number(els.minPlaysInput.value));

  // Build table element directly so we can inject live <select> nodes
  const table = document.createElement("table");
  table.className = "matrix";

  // ── thead ──────────────────────────────────────────────────────────────────

  const thead = document.createElement("thead");

  // Row 1: corner + column selects + avg header
  const selectRow = document.createElement("tr");

  const corner = document.createElement("th");
  corner.className = "corner";
  corner.innerHTML = "Opponent →<br>You ↓";
  selectRow.appendChild(corner);

  xFighters.forEach((fighter, colIndex) => {
    const th = document.createElement("th");
    th.className = "fighter-head";

    const wrapper = document.createElement("div");
    wrapper.className = "col-select-wrapper";
    wrapper.appendChild(makeFighterSelect(fighter, xFighters, colIndex));

    // Only show remove button when more than one column
    if (xFighters.length > 1) {
      wrapper.appendChild(makeRemoveBtn(xFighters, colIndex));
    }

    th.appendChild(wrapper);
    selectRow.appendChild(th);
  });

  const avgHead = document.createElement("th");
  avgHead.className = "avg-head";
  avgHead.textContent = "Avg";
  selectRow.appendChild(avgHead);

  thead.appendChild(selectRow);
  table.appendChild(thead);

  // ── tbody ──────────────────────────────────────────────────────────────────

  const tbody = document.createElement("tbody");

  yFighters.forEach((rowFighter, rowIndex) => {
    const tr = document.createElement("tr");

    // Row header with select
    const rowTh = document.createElement("th");
    rowTh.className = "row-head";

    const rowWrapper = document.createElement("div");
    rowWrapper.className = "row-select-wrapper";
    rowWrapper.appendChild(makeFighterSelect(rowFighter, yFighters, rowIndex));

    if (yFighters.length > 1) {
      rowWrapper.appendChild(makeRemoveBtn(yFighters, rowIndex));
    }

    rowTh.appendChild(rowWrapper);
    tr.appendChild(rowTh);

    // Data cells
    xFighters.forEach(colFighter => {
      const stats = getRowFighterStats(rowFighter, colFighter);
      const visibleStats = stats && number(stats.plays) >= minPlays ? stats : null;
      const rate = winRate(visibleStats);
      const bg = colorForRate(rate);

      const td = document.createElement("td");
      td.className = "cell";

      const inner = document.createElement("div");
      inner.className = `cell-inner${rate === null ? " no-stats" : ""}`;
      inner.style.background = bg;
      inner.innerHTML = textForRate(rate);

      const tooltipData = visibleStats
        ? `${escapeHtml(rowFighter)} vs ${escapeHtml(colFighter)}|${visibleStats.wins}W / ${visibleStats.losses}L|${visibleStats.plays} plays|${rate}% win rate`
        : `${escapeHtml(rowFighter)} vs ${escapeHtml(colFighter)}|No stats|Minimum plays: ${minPlays}`;
      inner.dataset.tooltip = tooltipData;

      td.appendChild(inner);
      tr.appendChild(td);
    });

    // Avg cell
    const avg = averageForRow(rowFighter, xFighters, minPlays);
    const avgTd = document.createElement("td");
    avgTd.className = "avg-cell";
    avgTd.textContent = avg === null ? "—" : `${avg}%`;
    tr.appendChild(avgTd);

    tbody.appendChild(tr);
  });

  table.appendChild(tbody);

  els.matrixContainer.innerHTML = "";
  els.matrixContainer.appendChild(table);

  attachTooltips();
}

// ── Tooltips ─────────────────────────────────────────────────────────────────

function createTooltip() {
  tooltip = document.createElement("div");
  tooltip.className = "tooltip";
  document.body.appendChild(tooltip);
}

function attachTooltips() {
  document.querySelectorAll("[data-tooltip]").forEach(cell => {
    cell.addEventListener("mouseenter", () => {
      const parts = cell.dataset.tooltip.split("|");
      tooltip.innerHTML = `
        <strong>${parts[0]}</strong>
        <div>${parts[1] || ""}</div>
        <div>${parts[2] || ""}</div>
        <div>${parts[3] || ""}</div>`;
      tooltip.style.display = "block";
    });
    cell.addEventListener("mousemove", e => {
      tooltip.style.left = `${e.clientX}px`;
      tooltip.style.top = `${e.clientY}px`;
    });
    cell.addEventListener("mouseleave", () => {
      tooltip.style.display = "none";
    });
  });
}

// ── Init ─────────────────────────────────────────────────────────────────────

async function init() {
  try {
    createTooltip();

    const [fightersData, matchupsData] = await Promise.all([
      fetchJson("/api/fighters"),
      fetchJson("/api/matchups")
    ]);

    fighters = fightersData;
    matchups = matchupsData;

    buildLookup();

    // Seed one column and one row
    xFighters = [fighters[0]];
    yFighters = [fighters[0]];

    els.loading.style.display = "none";
    renderMatrix();
  } catch (error) {
    console.error(error);
    els.loading.textContent = error.message;
  }
}

// ── Event listeners ───────────────────────────────────────────────────────────

els.addColBtn.addEventListener("click", () => {
  xFighters.push(fighters[0]);
  renderMatrix();
});

els.addRowBtn.addEventListener("click", () => {
  yFighters.push(fighters[0]);
  renderMatrix();
});

els.minPlaysInput.addEventListener("input", renderMatrix);

els.resetBtn.addEventListener("click", () => {
  xFighters = [fighters[0]];
  yFighters = [fighters[0]];
  els.minPlaysInput.value = "0";
  renderMatrix();
});

init();
