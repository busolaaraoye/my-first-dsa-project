import { api } from '../api.js';
import { session } from '../session.js';

const root = document.querySelector('#events');
const message = document.querySelector('#message');

document.querySelector('#logout').addEventListener('click', () => {
  session.logout();
});

if (!session.token) {
  location.href = '/login.html';
}

async function load() {
  try {
    const events = await api.organizerEvents();
    root.replaceChildren();

    if (!events.length) {
      root.textContent = 'You have not created any events yet.';
    }

    for (const event of events) {
      const card = document.createElement('article');
      card.className = 'event-card';

      const title = document.createElement('h2');
      title.textContent = event.title;

      const status = document.createElement('p');
      status.textContent = `${event.city} · ${event.date} · ${event.status}`;

      card.append(title, status);

      const tierForm = document.createElement('form');
      tierForm.style.display = 'grid';
      tierForm.style.gap = '0.75rem';

      tierForm.innerHTML = `
        <h3>Add ticket tier</h3>
        <label>
          Tier name
          <input name="name" placeholder="Regular" required>
        </label>
        <label>
          Ticket price (naira)
          <input name="price" type="number" min="0" step="1" required>
        </label>
        <label>
          Ticket quantity
          <input name="capacity" type="number" min="1" step="1" required>
        </label>
        <button class="button button-dark" type="submit">
          Add ticket tier
        </button>
      `;

      tierForm.addEventListener('submit', async (submitEvent) => {
        submitEvent.preventDefault();

        const formData = new FormData(tierForm);

        try {
          await api.addTier(event.id, {
            name: formData.get('name'),
            priceCents: Math.round(Number(formData.get('price')) * 100),
            capacity: Number(formData.get('capacity'))
          });

          message.textContent = 'Ticket tier added successfully.';
          tierForm.reset();
        } catch (error) {
          message.textContent = error.message;
        }
      });

      card.append(tierForm);

      if (event.status === 'DRAFT') {
        const publish = document.createElement('button');
        publish.className = 'button button-dark';
        publish.textContent = 'Publish';

        publish.addEventListener('click', async () => {
          try {
            await api.publishEvent(event.id);
            message.textContent = 'Event published successfully.';
            await load();
          } catch (error) {
            message.textContent = error.message;
          }
        });

        card.append(publish);
      }

      root.append(card);
    }
  } catch (error) {
    root.textContent = error.message;
  }
}

document.querySelector('#event-form').addEventListener('submit', async (event) => {
  event.preventDefault();

  // Keep a reference to the form before the first await.
  // event.currentTarget becomes null after the event handler yields.
  const form = event.currentTarget;
  const button = form.querySelector('button');
  button.disabled = true;
  message.textContent = 'Creating event…';

  try {
    await api.createEvent(
      Object.fromEntries(new FormData(form))
    );

    form.reset();
    message.textContent = 'Event created. Add a ticket tier before publishing.';
    await load();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

load();