import { api } from "../api.js";
import { el, formatMoney, formatDate } from "../ui.js";

const root = document.querySelector("#event-list");
const form = document.querySelector("#filters");
const search = document.querySelector("#search");
const city = document.querySelector("#city");
const maxPrice = document.querySelector("#max-price");
const sort = document.querySelector("#sort");
const count = document.querySelector("#result-count");

function eventCard(event) {
  const cheapest = Math.min(...event.tiers.map(tier => tier.priceCents));
  const available = event.tiers.reduce((sum, tier) => sum + tier.capacity - tier.sold, 0);
  const card = el("article", { className: "event-card" });
  const image = event.image ? el("img", { className: "event-image", src: event.image, alt: `${event.title} event`, loading: "lazy" }) : null;
  const body = el("div", { className: "event-card-body" }, [
    el("span", { className: "eyebrow", text: event.category || "EVENT" }),
    el("h2", { text: event.title }),
    el("p", { className: "event-meta", text: `⌖ ${event.city} · ${formatDate(event.date)}` }),
    el("p", { className: "event-description", text: event.description || `${event.venue}, ${event.city}` }),
    el("div", { className: "card-bottom" }, [
      el("div", {}, [el("span", { className: "muted small", text: "Tickets from" }), el("strong", { className: "price", text: formatMoney(cheapest) })]),
      el("a", { className: "button button-dark", href: `/event.html?id=${encodeURIComponent(event.id)}` }, "View event")
    ]),
    el("p", { className: "availability", text: available > 0 ? `${available} tickets available` : "All tickets sold out" })
  ]);
  if (image) card.append(image, body);
  else card.append(body);
  return card;
}

async function render() {
  root.replaceChildren(el("p", { className: "muted", text: "Finding events…" }));
  try {
    const events = await api.listEvents({ q: search.value, city: city.value, maxPriceCents: maxPrice.value, sort: sort.value });
    count.textContent = `${events.length} ${events.length === 1 ? "event" : "events"} found`;
    root.replaceChildren(...(events.length ? events.map(eventCard) : [el("div", { className: "empty-state" }, [el("h2", { text: "No events found" }), el("p", { text: "Try changing your search or filters." })])]));
  } catch {
    root.replaceChildren(el("p", { className: "error-message", text: "We couldn't load events. Please refresh the page." }));
  }
}

form.addEventListener("submit", event => event.preventDefault());
for (const control of [search, city, maxPrice, sort]) control.addEventListener("input", render);
render();
