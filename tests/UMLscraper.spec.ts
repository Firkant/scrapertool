import { test, expect } from '@playwright/test';
import { db, insertMapStat, insertMatchup } from "../db.ts";

const fighters = [
  "achilles",
  "alice",
  "ancient-leshen",
  "angel",
  "annie-christmas",
  "beowulf",
  "bigfoot",
  "black-panther",
  "black-widow",
  "blackbeard",
  "bloody-mary",
  "bruce-lee",
  "buffy",
  "bullseye",
  "chupacabra",
  "ciri",
  "cloak-dagger",
  "daredevil",
  "deadpool",
  "doctor-strange",
  "donatello",
  "dr-jill-trent",
  "dr-sattler",
  "dracula",
  "elektra",
  "eredin",
  "george-washington",
  "geralt-of-rivia",
  "ghost-rider",
  "golden-bat",
  "hamlet",
  "houdini",
  "ingen",
  "invisible-man",
  "jekyll-hyde",
  "john-henry",
  "king-arthur",
  "krang",
  "leonardo",
  "little-red-riding-hood",
  "loki",
  "luke-cage",
  "medusa",
  "michelangelo",
  "moon-knight",
  "ms-marvel",
  "muhammad-ali",
  "nikola-tesla",
  "oda-nobunaga",
  "pandora",
  "philippa",
  "raphael",
  "raptors",
  "robin-hood",
  "rosie-the-riveter",
  "shakespeare",
  "she-hulk",
  "sherlock-holmes",
  "shredder",
  "sinbad",
  "spider-man",
  "spike",
  "squirrel-girl",
  "sun-wukong",
  "t-rex",
  "the-genie",
  "the-wayward-sisters",
  "titania",
  "tomoe-gozen",
  "willow",
  "winter-soldier",
  "wyatt-earp",
  "yennefer-triss",
  "yennenga"
]

async function extractTable(table: any): Promise<string[][]> {
  return await table.locator("tr").evaluateAll(rows => {
    return rows.map(row => {
      const cells = Array.from(row.querySelectorAll("td, th"));
      return cells.map(c => c.textContent?.trim() ?? "");
    });
  });
}

function parseMapRow(row: string[]) {
  return {
    map: row[0],
    plays: Number(row[1]),
    wins: Number(row[2]?.split("-")[0]),
    losses: Number(row[2]?.split("-")[1]),
  };
}

function parseOpponentRow(row: string[]) {
  const [opponent, rating, record] = row;

  const [wins_a, wins_b] = record.split("-").map(Number);

  return {
    opponent,
    rating,
    wins_a,
    wins_b,
  };
}
test("scrape all fighters", async ({ page }) => {
  test.setTimeout(0);

  for (const fighter of fighters) {
    const url = `https://www.tabletopleague.com/games/unmatched/stats/characters/${fighter}`;

    await page.goto(url, { waitUntil: "networkidle" });

    await page.getByRole("button", { name: /Show all.*maps/ }).click();
    await page.getByRole("button", { name: /Show all.*matchups/ }).click();

    const tables = page.locator("table");
    const count = await tables.count();

    let mapStats: string[][] = [];
    let fighterStats: string[][] = [];

    for (let i = 0; i < count; i++) {
      const table = tables.nth(i);
      const data = await extractTable(table);

      const header = data?.[0]?.join(" ").toLowerCase() ?? "";

      if (header.includes("map")) {
        mapStats = data;
      }

      if (header.includes("opponent")) {
        fighterStats = data; 
      }
    }

    // ✅ INSERT INTO SQLITE
    for (const row of mapStats.slice(1)) {
      const [map, plays, wl, winRate] = row;

      const [wins, losses] = wl.split("-");

      insertMapStat.run({
        fighter,
        map,
        plays: Number(plays),
        wins: Number(wins),
        losses: Number(losses),
      });
    }

    for (const row of fighterStats.slice(1)) {
      const parsed = parseOpponentRow(row);

      insertMatchup.run({
        fighter_a: fighter,
        fighter_b: parsed.opponent,
        wins_a: parsed.wins_a,
        wins_b: parsed.wins_b,
        plays: parsed.wins_a + parsed.wins_b,
      });
    }
    console.log(`saved: ${fighter}`);
  }
});