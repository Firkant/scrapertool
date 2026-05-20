import express, { Request, Response } from "express";
import { db } from "./db.js";
import path from "path";

const app = express();

const publicDir = path.join(process.cwd(), "public");
console.log("Serving public files from:", publicDir);

app.use(express.static(publicDir));

function normalizeFighterName(name: unknown): string {
  return String(name ?? "")
    .trim()
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .split(" ")
    .map(word => {
      if (!word) return word;

      const lower = word.toLowerCase();

      const specialCases: Record<string, string> = {
        dr: "Dr.",
        mr: "Mr.",
        mrs: "Mrs.",
        ms: "Ms.",
        vs: "VS",
        t: "T"
      };

      if (specialCases[lower]) {
        return specialCases[lower];
      }

      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

// Get all matchups
app.get("/api/matchups", (_req: Request, res: Response) => {
  type RawMatchupRow = {
    fighter_a: string;
    fighter_b: string;
    wins_a: number;
    wins_b: number;
    plays: number;
  };

  type MergedMatchupRow = {
    fighter_a: string;
    fighter_b: string;
    wins_a: number;
    wins_b: number;
    plays: number;
  };

  const rows = db
    .prepare("SELECT * FROM fighter_matchups")
    .all() as RawMatchupRow[];

  const merged = new Map<string, MergedMatchupRow>();

  for (const row of rows) {
    const fighterA = normalizeFighterName(row.fighter_a);
    const fighterB = normalizeFighterName(row.fighter_b);

    const sorted = [fighterA, fighterB].sort((a, b) => a.localeCompare(b));
    const key = `${sorted[0]}|||${sorted[1]}`;

    if (!merged.has(key)) {
      merged.set(key, {
        fighter_a: sorted[0],
        fighter_b: sorted[1],
        wins_a: 0,
        wins_b: 0,
        plays: 0
      });
    }

    const target = merged.get(key)!;

    if (target.fighter_a === fighterA) {
      target.wins_a += Number(row.wins_a || 0);
      target.wins_b += Number(row.wins_b || 0);
    } else {
      target.wins_a += Number(row.wins_b || 0);
      target.wins_b += Number(row.wins_a || 0);
    }

    target.plays += Number(row.plays || 0);
  }

  const result = [...merged.values()].sort((a, b) => b.plays - a.plays);

  res.json(result);
});


// Get all map stats
app.get("/api/maps", (_req: Request, res: Response) => {
  type RawMapRow = {
    fighter: string;
    map: string;
    wins: number;
    losses?: number;
    plays: number;
  };

  type MergedMapRow = {
    fighter: string;
    map: string;
    wins: number;
    losses: number;
    plays: number;
  };

  const rows = db
    .prepare("SELECT * FROM map_stats")
    .all() as RawMapRow[];

  const merged = new Map<string, MergedMapRow>();

  for (const row of rows) {
    const fighter = normalizeFighterName(row.fighter);
    const mapName = String(row.map ?? "").trim();
    const key = `${fighter}|||${mapName}`;

    if (!merged.has(key)) {
      merged.set(key, {
        fighter,
        map: mapName,
        wins: 0,
        losses: 0,
        plays: 0
      });
    }

    const target = merged.get(key)!;

    target.wins += Number(row.wins || 0);
    target.losses += Number(row.losses || 0);
    target.plays += Number(row.plays || 0);
  }

  const result = [...merged.values()].sort((a, b) => b.plays - a.plays);

  res.json(result);
});


// Get stats for one fighter
app.get("/api/fighter/:name", (req: Request, res: Response) => {
  type RawMatchupRow = {
    fighter_a: string;
    fighter_b: string;
    wins_a: number;
    wins_b: number;
    plays: number;
  };

  type RawMapRow = {
    fighter: string;
    map: string;
    wins: number;
    losses?: number;
    plays: number;
  };

  type MergedMatchupRow = {
    fighter_a: string;
    fighter_b: string;
    wins_a: number;
    wins_b: number;
    plays: number;
  };

  type MergedMapRow = {
    fighter: string;
    map: string;
    wins: number;
    losses: number;
    plays: number;
  };

  const requestedName = normalizeFighterName(req.params.name);

  const matchupRows = db
    .prepare("SELECT * FROM fighter_matchups")
    .all() as RawMatchupRow[];

  const mapRows = db
    .prepare("SELECT * FROM map_stats")
    .all() as RawMapRow[];

  const mergedMatchups = new Map<string, MergedMatchupRow>();

  for (const row of matchupRows) {
    const fighterA = normalizeFighterName(row.fighter_a);
    const fighterB = normalizeFighterName(row.fighter_b);

    if (fighterA !== requestedName && fighterB !== requestedName) {
      continue;
    }

    const sorted = [fighterA, fighterB].sort((a, b) => a.localeCompare(b));
    const key = `${sorted[0]}|||${sorted[1]}`;

    if (!mergedMatchups.has(key)) {
      mergedMatchups.set(key, {
        fighter_a: sorted[0],
        fighter_b: sorted[1],
        wins_a: 0,
        wins_b: 0,
        plays: 0
      });
    }

    const target = mergedMatchups.get(key)!;

    if (target.fighter_a === fighterA) {
      target.wins_a += Number(row.wins_a || 0);
      target.wins_b += Number(row.wins_b || 0);
    } else {
      target.wins_a += Number(row.wins_b || 0);
      target.wins_b += Number(row.wins_a || 0);
    }

    target.plays += Number(row.plays || 0);
  }

  const mergedMaps = new Map<string, MergedMapRow>();

  for (const row of mapRows) {
    const fighter = normalizeFighterName(row.fighter);

    if (fighter !== requestedName) {
      continue;
    }

    const mapName = String(row.map ?? "").trim();
    const key = `${fighter}|||${mapName}`;

    if (!mergedMaps.has(key)) {
      mergedMaps.set(key, {
        fighter,
        map: mapName,
        wins: 0,
        losses: 0,
        plays: 0
      });
    }

    const target = mergedMaps.get(key)!;

    target.wins += Number(row.wins || 0);
    target.losses += Number(row.losses || 0);
    target.plays += Number(row.plays || 0);
  }

  res.json({
    matchups: [...mergedMatchups.values()].sort((a, b) => b.plays - a.plays),
    maps: [...mergedMaps.values()].sort((a, b) => b.plays - a.plays)
  });
});


// List all fighters
app.get("/api/fighters", (_req: Request, res: Response) => {
  type FighterRow = {
    fighter: string;
  };

  const rows = db
    .prepare(
      `SELECT DISTINCT fighter FROM (
         SELECT fighter_a AS fighter FROM fighter_matchups
         UNION
         SELECT fighter_b AS fighter FROM fighter_matchups
       )`
    )
    .all() as FighterRow[];

  const fighters = [...new Set(rows.map(row => normalizeFighterName(row.fighter)))]
    .sort((a, b) => a.localeCompare(b));

  res.json(fighters);
});





const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
