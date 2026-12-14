import { session } from './session.js';

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (session.token) headers.Authorization = `Bearer ${session.token}`;
  const response = await fetch(path, { ...options, headers });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(data?.error?.message || 'Something went wrong. Please try again.');
  return data;
}

export const api = {
  signup: details => request('/api/auth/signup', { method: 'POST', body: JSON.stringify(details) }),
  login: details => request('/api/auth/login', { method: 'POST', body: JSON.stringify(details) }),
  me: () => request('/api/auth/me'),
  listEvents(filters = {}) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) if (value !== '' && value != null) params.set(key, key === 'maxPriceCents' ? Math.round(Number(value) * 100) : value);
    return request(`/api/events${params.size ? `?${params}` : ''}`);
  },
  getEvent: id => request(`/api/events/${encodeURIComponent(id)}`),
  createBooking: ({ tierId, quantity }) => request('/api/bookings', { method: 'POST', body: JSON.stringify({ tierId, quantity }) }),
  joinWaitlist: ({ tierId, quantity }) =>
  request('/api/waitlist', {
    method: 'POST',
    body: JSON.stringify({ tierId, quantity })
  }),
  pay: reference => request(`/api/bookings/${encodeURIComponent(reference)}/pay`, { method: 'POST', body: JSON.stringify({ paymentToken: 'tok_success' }) }),
  myTickets: () => request('/api/bookings'),
    refundPreview: reference =>
    request(`/api/bookings/${encodeURIComponent(reference)}/refund-preview`),

  cancelBooking: reference =>
    request(`/api/bookings/${encodeURIComponent(reference)}/cancel`, {
      method: 'POST'
    }),
  organizerEvents: () => request('/api/organizer/events'),
  createEvent: details => request('/api/events', { method: 'POST', body: JSON.stringify(details) }),
  addTier: (id, details) => request(`/api/events/${encodeURIComponent(id)}/tiers`, { method: 'POST', body: JSON.stringify(details) }),
  publishEvent: id => request(`/api/events/${encodeURIComponent(id)}/publish`, { method: 'POST' })
};
