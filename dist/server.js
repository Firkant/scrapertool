import express from "express";
import { db } from "./db.js";
import path from "path";
import { fileURLToPath } from "url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const publicDir = path.join(__dirname, "public");
app.use(express.static(publicDir));
// Get all matchups
app.get("/api/matchups", (_req, res) => {
    const rows = db.prepare("SELECT * FROM fighter_matchups ORDER BY plays DESC").all();
    res.json(rows);
});
// Get all map stats
app.get("/api/maps", (_req, res) => {
    const rows = db.prepare("SELECT * FROM map_stats ORDER BY plays DESC").all();
    res.json(rows);
});
// Get stats for one fighter
app.get("/api/fighter/:name", (req, res) => {
    const { name } = req.params;
    const matchups = db
        .prepare(`SELECT * FROM fighter_matchups 
       WHERE fighter_a = ? OR fighter_b = ? 
       ORDER BY plays DESC`)
        .all(name, name);
    const maps = db
        .prepare("SELECT * FROM map_stats WHERE fighter = ? ORDER BY plays DESC")
        .all(name);
    res.json({ matchups, maps });
});
// List all fighters
app.get("/api/fighters", (_req, res) => {
    const stmt = db.prepare(`SELECT DISTINCT fighter FROM (
       SELECT fighter_a AS fighter FROM fighter_matchups
       UNION
       SELECT fighter_b AS fighter FROM fighter_matchups
     ) ORDER BY fighter`);
    const rows = stmt.all();
    res.json(rows.map(r => r.fighter));
});
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
