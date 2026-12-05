// Creates the tables, then adds the courses in db/seed/ that were never imported before.
// Safe to run many times: it runs on every Vercel deploy (npm run vercel-build).
// Usage on your computer: npm run db:setup   (reads DATABASE_URL from .env.local)
import { readFileSync, readdirSync } from "node:fs";
import { randomInt } from "node:crypto";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is missing. Put it in .env.local first (see .env.example).");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();

await client.query(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
console.log("✓ Tables ready");

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const seedDir = new URL("../db/seed/", import.meta.url);
for (const name of readdirSync(seedDir).filter((f) => f.endsWith(".json"))) {
  const course = JSON.parse(readFileSync(new URL(name, seedDir), "utf8"));
  const done = await client.query("SELECT 1 FROM seeds WHERE file = $1", [name]);
  if (done.rowCount) {
    console.log(`• ${course.title}: imported before, skipped`);
    continue;
  }
  const exists = await client.query("SELECT 1 FROM courses WHERE title = $1", [course.title]);
  if (exists.rowCount) {
    await client.query("INSERT INTO seeds (file) VALUES ($1) ON CONFLICT DO NOTHING", [name]);
    console.log(`• ${course.title}: already there, skipped`);
    continue;
  }
  const code = Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");
  const {
    rows: [c],
  } = await client.query(
    "INSERT INTO courses (title, title_tr, description, color, icon, join_code) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id",
    [course.title, course.title_tr ?? null, course.description ?? "", course.color ?? "teal", course.icon ?? "📘", code],
  );
  for (const [ui, u] of course.units.entries()) {
    const {
      rows: [unit],
    } = await client.query(
      "INSERT INTO units (course_id, position, title, title_tr, published) VALUES ($1,$2,$3,$4,$5) RETURNING id",
      [c.id, ui, u.title, u.title_tr ?? null, u.published ?? false],
    );
    for (const [ai, a] of u.activities.entries()) {
      await client.query(
        "INSERT INTO activities (unit_id, position, kind, title, title_tr, data) VALUES ($1,$2,$3,$4,$5,$6)",
        [unit.id, ai, a.kind, a.title, a.title_tr ?? null, JSON.stringify(a.data)],
      );
    }
  }
  await client.query("INSERT INTO seeds (file) VALUES ($1) ON CONFLICT DO NOTHING", [name]);
  console.log(`✓ ${course.title}: added (join code ${code})`);
}

await client.end();
