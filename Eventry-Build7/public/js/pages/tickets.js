import { api } from '../api.js';
import { session } from '../session.js';

const root = document.querySelector('#tickets');

document.querySelector('#logout').addEventListener('click', () => session.logout());

if (!session.token) location.href = '/login.html';

async function loadTickets() {
  try {
    const tickets = await api.myTickets();
    root.replaceChildren();

    if (!tickets.length) {
      root.textContent = 'You have no bookings yet.';
      return;
    }

    for (const ticket of tickets) {
      const card = document.createElement('article');
      card.className = 'event-card';

      const heading = document.createElement('h2');
      heading.textContent = `Booking ${ticket.reference}`;

      const details = document.createElement('p');
      details.textContent = `${ticket.quantity} ticket(s) · ${ticket.status}`;

      card.append(heading, details);

      if (['PENDING', 'PAID'].includes(ticket.status === 'PENDING')) {
        const cancelButton = document.createElement('button');
        cancelButton.textContent = 'Cancel booking';

        cancelButton.addEventListener('click', async () => {
          cancelButton.disabled = true;

          try {
            await api.cancelBooking(ticket.reference);
            await loadTickets();
          } catch (error) {
            alert(error.message);
            cancelButton.disabled = false;
          }
        });

        card.append(cancelButton);
      }

      root.append(card);
    }
  } catch (error) {
    root.textContent = error.message;
  }
}

loadTickets();