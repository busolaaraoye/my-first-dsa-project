import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import path from "node:path";

const databasePath = path.resolve("data/eventry.db");

import { mkdirSync } from "node:fs";

mkdirSync(path.dirname(databasePath), { recursive: true });

export const db = new DatabaseSync(databasePath);

db.exec("PRAGMA foreign_keys = ON");

const schema = readFileSync(
    new URL("./schema.sql", import.meta.url),
    "utf8"
);

db.exec(schema);

// Safe, additive migration for databases created before Build 7.
const userColumns = db.prepare("PRAGMA table_info(users)").all().map(column => column.name);
if (!userColumns.includes("role")) {
    db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'attendee'");
}
