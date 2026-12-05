
import { api } from '../api.js';
import { session } from '../session.js';

const eventsRoot = document.querySelector('#events');
const message = document.querySelector('#message');
const eventForm = document.querySelector('#event-form');

document.querySelector('#logout')?.addEventListener('click', () => {
  session.logout();
});

function showMessage(text, error = false) {
  message.textContent = text;
  message.style.color = error ? '#b42318' : '';
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

async function loadEvents() {
  eventsRoot.textContent = 'Loading your events…';

  try {
    const events = await api.organizerEvents();
    eventsRoot.replaceChildren();

    if (!events.length) {
      eventsRoot.textContent = 'You have not created any events yet.';
      return;
    }

    for (const event of events) {
      const card = element('article', undefined, 'event-card');

      card.append(
        element('h2', event.title),
        element('p', `${event.city} · ${event.venue} · ${event.date} · ${event.status}`),
        element('h3', 'Ticket tiers')
      );

      if (event.tiers?.length) {
        const list = element('ul');

        for (const tier of event.tiers) {
          list.append(element(
            'li',
            `${tier.name} — ₦${(tier.priceCents / 100).toLocaleString()} (${tier.capacity} tickets)`
          ));
        }

        card.append(list);
      } else {
        card.append(element('p', 'No ticket tiers added yet.'));
      }

      if (event.status === 'DRAFT') {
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

        tierForm.addEventListener('submit', async (e) => {
          e.preventDefault();

          const data = new FormData(tierForm);
          const button = tierForm.querySelector('button');
          button.disabled = true;

          try {
            await api.addTier(event.id, {
              name: data.get('name').trim(),
              priceCents: Math.round(Number(data.get('price')) * 100),
              capacity: Number(data.get('capacity'))
            });

            showMessage('Ticket tier added successfully.');
            await loadEvents();
          } catch (error) {
            showMessage(error.message, true);
            button.disabled = false;
          }
        });

        card.append(tierForm);

        const publish = element(
          'button',
          'Publish event',
          'button button-dark'
        );

        publish.type = 'button';
        publish.disabled = !event.tiers?.length;

        publish.addEventListener('click', async () => {
          publish.disabled = true;

          try {
            await api.publishEvent(event.id);
            showMessage('Event published successfully.');
            await loadEvents();
          } catch (error) {
            showMessage(error.message, true);
            publish.disabled = false;
          }
        });

        card.append(publish);
      }

      eventsRoot.append(card);
    }
  } catch (error) {
    eventsRoot.textContent = `Could not load events: ${error.message}`;
    showMessage(error.message, true);
  }
}

eventForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const button = eventForm.querySelector('button');
  button.disabled = true;
  showMessage('Creating event…');

  try {
    const details = Object.fromEntries(new FormData(eventForm));

    await api.createEvent(details);

    eventForm.reset();
    showMessage('Event created. Add a ticket tier below.');
    await loadEvents();
  } catch (error) {
    showMessage(`Could not create event: ${error.message}`, true);
  } finally {
    button.disabled = false;
  }
});

if (!session.token) {
  location.replace('/login.html');
} else if (session.user?.role !== 'organizer') {
  showMessage('Please log in with an organizer account.', true);
} else {
  loadEvents();
}
