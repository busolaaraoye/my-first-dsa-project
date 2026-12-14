import { copyFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const databasePath = path.resolve('data/eventry.db');
const titles = [
  'Integrated Build 7 Event',
  'Ticket Test Event',
  'Oversell Test',
  'Waitlist Test Event',
];

if (!existsSync(databasePath)) {
  console.error(`Database not found: ${databasePath}`);
  process.exit(1);
}

const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupPath = path.resolve(`data/eventry-before-demo-cleanup-${timestamp}.db`);
copyFileSync(databasePath, backupPath);

const db = new DatabaseSync(databasePath);
db.exec('PRAGMA foreign_keys = ON');

const placeholders = titles.map(() => '?').join(', ');
const eventCounts = db.prepare(`
  SELECT title, COUNT(*) AS count
  FROM events
  WHERE title IN (${placeholders})
  GROUP BY title
`).all(...titles);

const total = eventCounts.reduce((sum, row) => sum + row.count, 0);

if (total === 0) {
  console.log('No matching test events were found. Nothing was deleted.');
  console.log(`Backup created: ${backupPath}`);
  db.close();
  process.exit(0);
}

try {
  db.exec('BEGIN IMMEDIATE');

  db.prepare(`
    DELETE FROM waitlist_offers
    WHERE waitlist_entry_id IN (
      SELECT id FROM waitlist_entries
      WHERE tier_id IN (
        SELECT id FROM ticket_tiers
        WHERE event_id IN (SELECT id FROM events WHERE title IN (${placeholders}))
      )
    )
  `).run(...titles);

  db.prepare(`
    DELETE FROM waitlist_entries
    WHERE tier_id IN (
      SELECT id FROM ticket_tiers
      WHERE event_id IN (SELECT id FROM events WHERE title IN (${placeholders}))
    )
  `).run(...titles);

  db.prepare(`
    DELETE FROM bookings
    WHERE event_id IN (SELECT id FROM events WHERE title IN (${placeholders}))
  `).run(...titles);

  db.prepare(`
    DELETE FROM ticket_tiers
    WHERE event_id IN (SELECT id FROM events WHERE title IN (${placeholders}))
  `).run(...titles);

  db.prepare(`DELETE FROM events WHERE title IN (${placeholders})`).run(...titles);

  db.exec('COMMIT');

  console.log('Removed test events:');
  for (const row of eventCounts) console.log(`- ${row.title}: ${row.count}`);
  console.log(`Total test events removed: ${total}`);
  console.log('User accounts and events with other titles were not changed.');
  console.log(`Backup created: ${backupPath}`);
} catch (error) {
  db.exec('ROLLBACK');
  console.error('Cleanup failed; database changes were rolled back.');
  console.error(error.message);
  process.exitCode = 1;
} finally {
  db.close();
}
