const els = {
  statusText: document.querySelector("#statusText"),
  totalFighters: document.querySelector("#totalFighters"),
  totalMatchups: document.querySelector("#totalMatchups"),
  totalMaps: document.querySelector("#totalMaps"),
  totalPlays: document.querySelector("#totalPlays"),

  fighterSearch: document.querySelector("#fighterSearch"),
  fighterSelect: document.querySelector("#fighterSelect"),
  loadFighterBtn: document.querySelector("#loadFighterBtn"),

  fighterPanel: document.querySelector("#fighterPanel"),
  fighterName: document.querySelector("#fighterName"),
  fighterRecord: document.querySelector("#fighterRecord"),
  fighterMatchupCount: document.querySelector("#fighterMatchupCount"),
  fighterMapCount: document.querySelector("#fighterMapCount"),
  fighterPlayCount: document.querySelector("#fighterPlayCount"),

  matchupCount: document.querySelector("#matchupCount"),
  mapCount: document.querySelector("#mapCount"),
  fighterMatchups: document.querySelector("#fighterMatchups"),
  fighterMaps: document.querySelector("#fighterMaps"),
  topMatchupsBody: document.querySelector("#topMatchupsBody")
};

let allFighters = [];
let allMatchups = [];
let allMaps = [];

async function fetchJson(url) {
  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(`${url} failed with status ${res.status}`);
  }

  return res.json();
}

function number(value) {
  return Number(value || 0);
}

function percent(wins, plays) {
  if (!plays) return 0;
  return Math.round((number(wins) / number(plays)) * 100);
}

function formatNumber(value) {
  return number(value).toLocaleString();
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getOpponent(matchup, fighter) {
  return matchup.fighter_a === fighter ? matchup.fighter_b : matchup.fighter_a;
}

function getFighterWins(matchup, fighter) {
  if (matchup.fighter_a === fighter) return number(matchup.wins_a);
  if (matchup.fighter_b === fighter) return number(matchup.wins_b);
  return 0;
}

function getFighterLosses(matchup, fighter) {
  if (matchup.fighter_a === fighter) return number(matchup.wins_b);
  if (matchup.fighter_b === fighter) return number(matchup.wins_a);
  return 0;
}

function renderFighterOptions(fighters) {
  els.fighterSelect.innerHTML = `
    <option value="">-- Select a fighter --</option>
    ${fighters
      .map(fighter => {
        const safe = escapeHtml(fighter);
        return `<option value="${safe}">${safe}</option>`;
      })
      .join("")}
  `;
}

function renderDashboardStats() {
  const totalPlays = allMatchups.reduce((sum, row) => sum + number(row.plays), 0);

  els.totalFighters.textContent = formatNumber(allFighters.length);
  els.totalMatchups.textContent = formatNumber(allMatchups.length);
  els.totalMaps.textContent = formatNumber(allMaps.length);
  els.totalPlays.textContent = formatNumber(totalPlays);
  els.statusText.textContent = "Connected";
}

function renderTopMatchups() {
  const rows = allMatchups.slice(0, 20);

  if (rows.length === 0) {
    els.topMatchupsBody.innerHTML = `
      <tr>
        <td colspan="5">No matchup data found.</td>
      </tr>
    `;
    return;
  }

  els.topMatchupsBody.innerHTML = rows
    .map(row => {
      const plays = number(row.plays);
      const winRateA = percent(row.wins_a, plays);

      return `
        <tr>
          <td>${escapeHtml(row.fighter_a)}</td>
          <td>${escapeHtml(row.fighter_b)}</td>
          <td>${formatNumber(row.wins_a)} - ${formatNumber(row.wins_b)}</td>
          <td>${formatNumber(plays)}</td>
          <td>
            <div>${winRateA}%</div>
            <div class="winbar">
              <div class="winbar-fill" style="width: ${winRateA}%"></div>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function renderSelectedFighter(name, data) {
  const matchups = data.matchups || [];
  const maps = data.maps || [];

  const totalWins = matchups.reduce((sum, row) => sum + getFighterWins(row, name), 0);
  const totalLosses = matchups.reduce((sum, row) => sum + getFighterLosses(row, name), 0);
  const knownPlays = totalWins + totalLosses;
  const winRate = percent(totalWins, knownPlays);

  els.fighterPanel.classList.remove("hidden");

  els.fighterName.textContent = name;
  els.fighterRecord.textContent = `${formatNumber(totalWins)}W / ${formatNumber(totalLosses)}L · ${winRate}%`;
  els.fighterMatchupCount.textContent = formatNumber(matchups.length);
  els.fighterMapCount.textContent = formatNumber(maps.length);
  els.fighterPlayCount.textContent = formatNumber(knownPlays);

  els.matchupCount.textContent = `${matchups.length} rows`;
  els.mapCount.textContent = `${maps.length} rows`;

  renderFighterMatchups(name, matchups);
  renderFighterMaps(maps);
}

function renderFighterMatchups(name, matchups) {
  if (matchups.length === 0) {
    els.fighterMatchups.innerHTML = `<p class="empty">No matchup rows found for this fighter.</p>`;
    return;
  }

  els.fighterMatchups.innerHTML = matchups
    .slice(0, 16)
    .map(row => {
      const opponent = getOpponent(row, name);
      const wins = getFighterWins(row, name);
      const losses = getFighterLosses(row, name);
      const plays = wins + losses;
      const winRate = percent(wins, plays);

      return `
        <article class="result-card">
          <div>
            <div class="result-title">${escapeHtml(name)} vs ${escapeHtml(opponent)}</div>
            <div class="result-sub">${formatNumber(wins)} wins · ${formatNumber(losses)} losses · ${formatNumber(row.plays)} total plays</div>
          </div>

          <div class="score">
            ${winRate}%
            <small>win rate</small>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderFighterMaps(maps) {
  if (maps.length === 0) {
    els.fighterMaps.innerHTML = `<p class="empty">No map rows found for this fighter.</p>`;
    return;
  }

  els.fighterMaps.innerHTML = maps
    .slice(0, 16)
    .map(row => {
      const wins = number(row.wins);
      const losses = number(row.losses);
      const plays = number(row.plays);
      const winRate = percent(wins, plays || wins + losses);

      return `
        <article class="result-card">
          <div>
            <div class="result-title">${escapeHtml(row.map)}</div>
            <div class="result-sub">${formatNumber(wins)} wins · ${formatNumber(losses)} losses · ${formatNumber(plays)} plays</div>
          </div>

          <div class="score">
            ${winRate}%
            <small>win rate</small>
          </div>
        </article>
      `;
    })
    .join("");
}

async function loadSelectedFighter() {
  const name = els.fighterSelect.value;

  if (!name) {
    els.fighterPanel.classList.add("hidden");
    els.fighterMatchups.innerHTML = `<p class="empty">Select a fighter to view matchups.</p>`;
    els.fighterMaps.innerHTML = `<p class="empty">Select a fighter to view map stats.</p>`;
    return;
  }

  els.fighterMatchups.innerHTML = `<p class="empty">Loading matchups...</p>`;
  els.fighterMaps.innerHTML = `<p class="empty">Loading maps...</p>`;

  const data = await fetchJson(`/api/fighter/${encodeURIComponent(name)}`);

  renderSelectedFighter(name, data);
}

function filterFighters() {
  const query = els.fighterSearch.value.trim().toLowerCase();

  const filtered = allFighters.filter(fighter =>
    fighter.toLowerCase().includes(query)
  );

  renderFighterOptions(filtered);
}

async function init() {
  try {
    els.statusText.textContent = "Loading...";

    const [fighters, matchups, maps] = await Promise.all([
      fetchJson("/api/fighters"),
      fetchJson("/api/matchups"),
      fetchJson("/api/maps")
    ]);

    allFighters = fighters;
    allMatchups = matchups;
    allMaps = maps;

    renderFighterOptions(allFighters);
    renderDashboardStats();
    renderTopMatchups();

    if (allFighters.length > 0) {
      els.fighterSelect.value = allFighters[0];
      await loadSelectedFighter();
    }
  } catch (error) {
    console.error(error);
    els.statusText.textContent = "Error";

    document.body.insertAdjacentHTML(
      "afterbegin",
      `<div style="
        position: fixed;
        top: 16px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 999;
        max-width: 90vw;
        padding: 14px 18px;
        border-radius: 14px;
        color: white;
        background: #dc2626;
        box-shadow: 0 20px 60px rgba(0,0,0,.35);
      ">
        ${escapeHtml(error.message)}
      </div>`
    );
  }
}

els.loadFighterBtn.addEventListener("click", loadSelectedFighter);
els.fighterSelect.addEventListener("change", loadSelectedFighter);
els.fighterSearch.addEventListener("input", filterFighters);

init();
