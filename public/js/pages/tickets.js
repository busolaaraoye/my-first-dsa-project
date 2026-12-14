import { api } from '../api.js';
import { session } from '../session.js';

const root = document.querySelector('#tickets');

document.querySelector('#logout').addEventListener('click', () => session.logout());

if (!session.token) location.href = '/login.html';

function formatMoney(amountCents) {
  return `₦${(amountCents / 100).toLocaleString()}`;
}

try {
  const tickets = await api.myTickets();

  root.replaceChildren();

  if (!tickets.length) {
    root.textContent = 'You have no bookings yet.';
  }

  for (const ticket of tickets) {
    const status = String(ticket.status ?? '').toLowerCase();
    const card = document.createElement('article');
    card.className = 'event-card';

    const heading = document.createElement('h2');
    heading.textContent = `Booking ${ticket.reference}`;

    const details = document.createElement('p');
    details.textContent = `${ticket.quantity} ticket(s) · ${ticket.status}`;

    card.append(heading, details);

    let qrHeading = null;
    let qrContainer = null;

    // Display a QR code for paid bookings.
    if (status === 'paid' && ticket.ticketToken) {
      qrHeading = document.createElement('h3');
      qrHeading.textContent = 'Your ticket QR code';

      qrContainer = document.createElement('div');
      qrContainer.className = 'ticket-qr';

      new QRCode(qrContainer, {
        text: ticket.ticketToken,
        width: 200,
        height: 200,
        correctLevel: QRCode.CorrectLevel.H
      });

      card.append(qrHeading, qrContainer);
    }

    if (status === 'paid' || status === 'pending') {
      const cancelButton = document.createElement('button');
      cancelButton.textContent = 'Preview cancellation';

      const message = document.createElement('p');

      cancelButton.addEventListener('click', async () => {
        try {
          cancelButton.disabled = true;

          const preview = await api.refundPreview(ticket.reference);

          message.textContent =
            `Your refund will be ${formatMoney(preview.refundAmountCents)}.`;

          const confirmButton = document.createElement('button');
          confirmButton.textContent = 'Confirm cancellation';

          confirmButton.addEventListener('click', async () => {
            try {
              confirmButton.disabled = true;

              await api.cancelBooking(ticket.reference);

              message.textContent = 'Booking cancelled successfully.';
              details.textContent = `${ticket.quantity} ticket(s) · CANCELLED`;
              cancelButton.remove();
              confirmButton.remove();
              qrHeading?.remove();
              qrContainer?.remove();
            } catch (error) {
              message.textContent = error.message;
              confirmButton.disabled = false;
            }
          });

          card.append(message, confirmButton);
        } catch (error) {
          message.textContent = error.message;
          cancelButton.disabled = false;
        }
      });

      card.append(cancelButton, message);
    }

    root.append(card);
  }
} catch (error) {
  root.textContent = error.message;
}
