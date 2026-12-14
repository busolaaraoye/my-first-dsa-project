import { db } from "../src/db/connection.js";

// Adds seven fictional demo events to the existing Eventry database.
// It uses the currently registered organizer account and does not delete
// or overwrite any events already in the database.

const organizer = db.prepare(`
  SELECT id, name, email
  FROM users
  WHERE role = 'organizer'
  ORDER BY rowid
  LIMIT 1
`).get();

if (!organizer) {
  console.error("No organizer account was found. Sign in/create your organizer account first, then run this script again.");
  process.exitCode = 1;
} else {
  const events = [
    {
      id: "demo-lagos-after-hours",
      title: "Lagos After Hours",
      city: "Lagos",
      venue: "Victoria Island",
      date: "2027-01-20",
      startsAt: "2027-01-20T18:00:00",
      tierName: "Regular",
      price: 500000,
      capacity: 120,
    },
    {
      id: "demo-lagos-style-edit",
      title: "The Lagos Style Edit",
      city: "Lagos",
      venue: "Lekki",
      date: "2027-02-06",
      startsAt: "2027-02-06T15:00:00",
      tierName: "Standard",
      price: 800000,
      capacity: 150,
    },
    {
      id: "demo-ibadan-creative-canvas",
      title: "Ibadan Creative Canvas",
      city: "Ibadan",
      venue: "Bodija",
      date: "2027-01-23",
      startsAt: "2027-01-23T11:00:00",
      tierName: "General Admission",
      price: 0,
      capacity: 100,
    },
    {
      id: "demo-ibadan-techup",
      title: "TechUp Ibadan",
      city: "Ibadan",
      venue: "UI Road",
      date: "2027-01-30",
      startsAt: "2027-01-30T10:00:00",
      tierName: "Workshop Pass",
      price: 400000,
      capacity: 80,
    },
    {
      id: "demo-abuja-elegance-night",
      title: "Abuja Elegance Night",
      city: "Abuja",
      venue: "Maitama",
      date: "2027-01-22",
      startsAt: "2027-01-22T19:00:00",
      tierName: "Standard",
      price: 1500000,
      capacity: 100,
    },
    {
      id: "demo-abuja-capital-tech-connect",
      title: "Capital Tech Connect",
      city: "Abuja",
      venue: "Wuse",
      date: "2027-02-05",
      startsAt: "2027-02-05T09:00:00",
      tierName: "Conference Pass",
      price: 750000,
      capacity: 200,
    },
    {
      id: "demo-abuja-art-meets-culture",
      title: "Art Meets Culture",
      city: "Abuja",
      venue: "Jabi",
      date: "2027-02-19",
      startsAt: "2027-02-19T12:00:00",
      tierName: "Entry Pass",
      price: 300000,
      capacity: 90,
    },
  ];

  const insertEvent = db.prepare(`
    INSERT OR IGNORE INTO events
      (id, organizer_id, title, city, venue, date, starts_at, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'PUBLISHED')
  `);

  const insertTier = db.prepare(`
    INSERT OR IGNORE INTO ticket_tiers
      (id, event_id, name, price, capacity, sold)
    VALUES (?, ?, ?, ?, ?, 0)
  `);

  // node:sqlite DatabaseSync does not provide a .transaction() helper.
  // Use SQLite transaction statements directly instead.
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const event of events) {
      insertEvent.run(
        event.id,
        organizer.id,
        event.title,
        event.city,
        event.venue,
        event.date,
        event.startsAt
      );

      insertTier.run(
        `tier-${event.id}`,
        event.id,
        event.tierName,
        event.price,
        event.capacity
      );
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  console.log(`Added ${events.length} fictional demo events for organizer ${organizer.name} (${organizer.email}).`);
  console.log("Lagos: 2 | Ibadan: 2 | Abuja: 3");
  console.log("All seven events are published and each has one ticket tier.");
}

db.close();
