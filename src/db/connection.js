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