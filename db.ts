import Database from "better-sqlite3";

export const db = new Database("unmatched.db");

// create tables
db.exec(`
CREATE TABLE IF NOT EXISTS fighter_matchups (
  fighter_a TEXT,
  fighter_b TEXT,
  wins_a INTEGER,
  wins_b INTEGER,
  plays INTEGER,
  PRIMARY KEY (fighter_a, fighter_b)
);

CREATE TABLE IF NOT EXISTS map_stats (
  fighter TEXT,
  map TEXT,
  wins INTEGER,
  losses INTEGER,
  plays INTEGER,
  PRIMARY KEY (fighter, map)
);
`);

export const insertMapStat = db.prepare(`
INSERT INTO map_stats (fighter, map, wins, losses, plays)
VALUES (@fighter, @map, @wins, @losses, @plays)
ON CONFLICT(fighter, map) DO UPDATE SET
wins=excluded.wins,
losses=excluded.losses,
plays=excluded.plays
`);

export const insertMatchup = db.prepare(`
INSERT INTO fighter_matchups (fighter_a, fighter_b, wins_a, wins_b, plays)
VALUES (@fighter_a, @fighter_b, @wins_a, @wins_b, @plays)
ON CONFLICT(fighter_a, fighter_b) DO UPDATE SET
wins_a=excluded.wins_a,
wins_b=excluded.wins_b,
plays=excluded.plays
`);