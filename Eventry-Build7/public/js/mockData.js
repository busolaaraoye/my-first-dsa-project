// Build 6 uses local mock data. This file is the only source of demo events.
export const mockEvents = [
  {
    id: "lagos-tech-summit",
    title: "Lagos Tech Summit 2026",
    category: "Technology",
    city: "Lagos",
    venue: "Landmark Centre, Victoria Island",
    date: "2026-12-18",
    time: "10:00",
    description: "A full day of ideas, practical sessions and conversations with people building the future of technology.",
    image: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80",
    tiers: [
      { id: "tech-standard", name: "Standard", priceCents: 250000, capacity: 120, sold: 73 },
      { id: "tech-vip", name: "VIP", priceCents: 650000, capacity: 40, sold: 40 },
      { id: "tech-student", name: "Student", priceCents: 100000, capacity: 60, sold: 22 }
    ]
  },
  {
    id: "creative-weekend",
    title: "The Creative Weekend",
    category: "Arts & Culture",
    city: "Lagos",
    venue: "The Art Hotel, Oniru",
    date: "2026-12-20",
    time: "12:00",
    description: "A relaxed weekend celebrating design, photography, music and the people behind creative work.",
    image: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80",
    tiers: [
      { id: "creative-general", name: "General Admission", priceCents: 180000, capacity: 150, sold: 91 },
      { id: "creative-plus", name: "All-access", priceCents: 400000, capacity: 35, sold: 12 }
    ]
  },
  {
    id: "abuja-food-fest",
    title: "Abuja Food & Culture Fest",
    category: "Food & Drink",
    city: "Abuja",
    venue: "Eagle Square, Abuja",
    date: "2026-12-27",
    time: "11:00",
    description: "Taste local favourites, discover new kitchens and enjoy a day of food, culture and live entertainment.",
    image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=80",
    tiers: [
      { id: "food-entry", name: "Regular", priceCents: 120000, capacity: 200, sold: 105 },
      { id: "food-vip", name: "VIP Table", priceCents: 900000, capacity: 20, sold: 8 }
    ]
  },
  {
    id: "ibadan-business-forum",
    title: "Ibadan Young Business Forum",
    category: "Business",
    city: "Ibadan",
    venue: "Cocoa House Conference Hall",
    date: "2027-01-09",
    time: "09:00",
    description: "Meet founders and professionals, share practical lessons and build useful connections for your next step.",
    image: "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1200&q=80",
    tiers: [
      { id: "ibadan-standard", name: "Standard", priceCents: 150000, capacity: 100, sold: 34 },
      { id: "ibadan-premium", name: "Premium", priceCents: 350000, capacity: 30, sold: 11 }
    ]
  }
];
