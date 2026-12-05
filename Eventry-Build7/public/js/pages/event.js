import { api } from "../api.js";
import { el, formatMoney, formatDate } from "../ui.js";
import { session } from "../session.js";

const root = document.querySelector("#event-content");
const eventId = new URLSearchParams(location.search).get("id");
let selectedTier = null;
let booking = null;
let countdownHandle = null;
let remainingSeconds = 10 * 60;

function showMessage(container, message, type = "error") {
  const box = el("p", { className: `${type}-message`, role: "alert", text: message });
  container.replaceChildren(box);
}

function renderTier(event, tier) {
  const left = tier.seatsLeft ?? (tier.capacity - tier.sold);
  const soldOut = left <= 0;
  const radio = el("input", { type: "radio", name: "tier", value: tier.id, ...(soldOut ? { disabled: "disabled" } : {}) });
  radio.addEventListener("change", () => {
    selectedTier = tier;
    document.querySelector("#quantity").max = String(Math.min(10, left));
    document.querySelector("#quantity-hint").textContent = `Up to ${Math.min(10, left)} ticket(s) available`;
    updateTotal();
  });
  const details = el("div", { className: "tier-details" }, [
    el("strong", { text: tier.name }),
    el("span", { className: "muted small", text: soldOut ? "Sold out" : `${left} available` })
  ]);
  const label = el("label", { className: `tier-option ${soldOut ? "is-sold-out" : ""}` }, [radio, details, el("strong", { className: "tier-price", text: formatMoney(tier.priceCents) })]);
  return label;
}

function updateTotal() {
  const quantity = Number(document.querySelector("#quantity")?.value || 1);
  const total = selectedTier ? selectedTier.priceCents * quantity : 0;
  const target = document.querySelector("#ticket-total");
  if (target) target.textContent = formatMoney(total);
}

function startCountdown() {
  const output = document.querySelector("#countdown");
  const update = () => {
    const minutes = Math.floor(remainingSeconds / 60).toString().padStart(2, "0");
    const seconds = (remainingSeconds % 60).toString().padStart(2, "0");
    output.textContent = `${minutes}:${seconds}`;
    if (remainingSeconds <= 0) {
      clearInterval(countdownHandle);
      showMessage(document.querySelector("#checkout-message"), "Your 10-minute demo ticket hold has expired. Please start checkout again.");
      document.querySelector("#pay-button").disabled = true;
      return;
    }
    remainingSeconds -= 1;
  };
  update();
  countdownHandle = setInterval(update, 1000);
}

function renderCheckout(event) {
  const checkout = el("section", { className: "checkout-panel", id: "checkout-panel" });
  const form = el("form", { id: "payment-form" });
  const message = el("div", { id: "checkout-message", "aria-live": "polite" });
  const reference = el("p", { className: "muted small", text: `Booking reference: ${booking.reference}` });
  const amount = el("p", { className: "checkout-total", text: formatMoney(booking.amountCents) });
  const hint = el("p", { className: "muted small", text: "This is a demo checkout. No card details are required and no real payment will be taken." });
  const pay = el("button", { className: "button button-dark button-wide", id: "pay-button", type: "submit" }, "Pay with demo card");
  form.append(hint, message, pay);
  checkout.append(
    el("div", { className: "checkout-heading" }, [el("div", {}, [el("span", { className: "eyebrow", text: "SECURE CHECKOUT · DEMO" }), el("h2", { text: "Complete your booking" })]), el("div", { className: "timer" }, [el("span", { className: "muted small", text: "Tickets held for" }), el("strong", { id: "countdown", text: "10:00" })])]),
    reference, amount, form
  );
  document.querySelector("#booking-area").replaceChildren(checkout);
  startCountdown();

  form.addEventListener("submit", async submitEvent => {
    submitEvent.preventDefault();
    pay.disabled = true;
    pay.textContent = "Processing…";
    message.replaceChildren();
    try {
      await api.pay(booking.reference);
      clearInterval(countdownHandle);
      showMessage(message, "Payment successful! Your demo booking is confirmed.", "success");
      pay.textContent = "Payment complete";
    } catch (error) {
      showMessage(message, error.message);
      pay.disabled = false;
      pay.textContent = "Try payment again";
    }
  });
}

async function render() {
  if (!eventId) {
    showMessage(root, "No event was selected. Return to the events page and choose an event.");
    return;
  }
  try {
    const event = await api.getEvent(eventId);
    document.title = `${event.title} | Eventry`;
    const image = el("img", { className: "detail-image", src: event.image, alt: `${event.title} event` });
    const info = el("section", { className: "event-info" }, [
      el("span", { className: "eyebrow", text: event.category }),
      el("h1", { text: event.title }),
      el("p", { className: "event-meta", text: `▦ ${formatDate(event.date)} · ${event.time}` }),
      el("p", { className: "event-meta", text: `⌖ ${event.venue}, ${event.city}` }),
      el("p", { className: "detail-description", text: event.description })
    ]);
    const tierList = el("div", { className: "tier-list" }, event.tiers.map(tier => renderTier(event, tier)));
    const quantity = el("input", { id: "quantity", type: "number", min: "1", max: "10", value: "1", required: "required" });
    quantity.addEventListener("input", () => {
      if (selectedTier) quantity.value = String(Math.max(1, Math.min(Number(quantity.value) || 1, 10, (selectedTier.seatsLeft ?? ((selectedTier.seatsLeft ?? (selectedTier.capacity - selectedTier.sold)))))));
      updateTotal();
    });
    const bookButton = el("button", { className: "button button-dark button-wide", type: "button", id: "book-button" }, "Continue to checkout");
    const bookingArea = el("div", { id: "booking-area" });
    const ticketPanel = el("section", { className: "ticket-panel" }, [
      el("span", { className: "eyebrow", text: "CHOOSE YOUR TICKETS" }),
      el("h2", { text: "Ticket options" }),
      tierList,
      el("div", { className: "quantity-row" }, [el("label", { for: "quantity", text: "Quantity" }), quantity, el("span", { id: "quantity-hint", className: "muted small", text: "Select a ticket type first" })]),
      el("div", { className: "total-row" }, [el("span", { text: "Total" }), el("strong", { id: "ticket-total", text: formatMoney(0) })]),
      bookButton,
      el("p", { className: "muted tiny", text: "Demo only — no real payment will be taken." }),
      bookingArea
    ]);
    root.replaceChildren(image, info, ticketPanel);
      bookButton.addEventListener("click", async () => {
  if (!selectedTier) {
    showMessage(bookingArea, "Choose an available ticket type first.");
    return;
  }

  const qty = Number(quantity.value);
  const seatsLeft = selectedTier.seatsLeft ??
    (selectedTier.capacity - selectedTier.sold);

  if (!Number.isInteger(qty) || qty < 1 || qty > 10 || qty > seatsLeft) {
    showMessage(bookingArea, "Choose a valid quantity within the available seats.");
    return;
  }

  if (!session.token) {
    sessionStorage.setItem("eventry-pending-booking", JSON.stringify({
      eventId,
      tierId: selectedTier.id,
      quantity: qty
    }));

    location.href = `/login.html?returnTo=${encodeURIComponent(
      `/event.html?id=${eventId}`
    )}`;
    return;
  }

  bookButton.disabled = true;

  try {
    booking = await api.createBooking({
      tierId: selectedTier.id,
      quantity: qty
    });

    renderCheckout(event);
    bookingArea.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    showMessage(bookingArea, error.message);
    bookButton.disabled = false;
  }
});

if (session.token) {
  const saved = sessionStorage.getItem("eventry-pending-booking");

  if (saved) {
    const pending = JSON.parse(saved);

    if (pending.eventId === eventId) {
      const tier = event.tiers.find(
        item => item.id === pending.tierId
      );

      if (tier) {
        sessionStorage.removeItem("eventry-pending-booking");

        selectedTier = tier;

        const radio = [...document.querySelectorAll(
          'input[name="tier"]'
        )].find(input => input.value === tier.id);

        if (radio) radio.checked = true;

        quantity.value = String(pending.quantity);
        updateTotal();

        bookButton.click();
      }
    }
  }
}


  } catch (error) {
    showMessage(root, error.message);
  }
}

render();
