import { api } from '../api.js';
import { session } from '../session.js';
const form = document.querySelector('#auth-form');
const message = document.querySelector('#message');
let busy = false;
async function submit(action) {
  if (busy) return;
  busy = true;
  const buttons = [...form.querySelectorAll('button')];
  buttons.forEach(button => button.disabled = true);
  message.textContent = action === 'login' ? 'Logging in…' : 'Creating account…';
  const details = Object.fromEntries(new FormData(form));
  try {
    const result = action === 'login' ? await api.login(details) : await api.signup(details);
    session.save(result);
    const returnTo = new URLSearchParams(location.search).get('returnTo');

if (returnTo?.startsWith('/') && !returnTo.startsWith('//')) {
  location.href = returnTo;
} else {
  location.href = result.user.role === 'organizer'
    ? '/organizer.html'
    : '/tickets.html';
}
  } catch (error) {
    message.textContent = error.message;
  } finally {
    busy = false;
    buttons.forEach(button => button.disabled = false);
  }
}
form.addEventListener('submit', event => { event.preventDefault(); submit('login'); });
form.querySelector('[data-action="signup"]').addEventListener('click', () => submit('signup'));
