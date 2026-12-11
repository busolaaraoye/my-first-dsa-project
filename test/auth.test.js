
import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../src/lib/password.js';
import { signToken, verifyToken } from '../src/lib/token.js';
import { createAuthService } from '../src/services/authService.js';
import { DomainError } from '../src/domain/errors.js';

function memoryUsers() {
  const users = new Map();
  return {
    getUserByEmail(email) {
      return [...users.values()].find(user => user.email === email) ?? null;
    },
    createUser(user) {
      users.set(user.id, user);
      return user;
    },
    getUserById(id) {
      return users.get(id) ?? null;
    }
  };
}

test('passwords are hashed and verified without storing plain text', async () => {
  const hash = await hashPassword('correct horse');
  assert.notEqual(hash, 'correct horse');
  assert.equal(await verifyPassword('correct horse', hash), true);
  assert.equal(await verifyPassword('wrong password', hash), false);
});

test('signup creates attendee by default and login returns a signed token', async () => {
  const service = createAuthService(memoryUsers());
  const signup = await service.signup({ email: 'ada@example.com', password: 'password123' });
  assert.equal(signup.user.role, 'attendee');
  assert.equal('passwordHash' in signup.user, false);
  assert.equal(verifyToken(signup.token).id, signup.user.id);
  const login = await service.login({ email: 'ADA@example.com', password: 'password123' });
  assert.equal(login.user.id, signup.user.id);
});

test('duplicate signup returns EMAIL_TAKEN', async () => {
  const service = createAuthService(memoryUsers());
  await service.signup({ email: 'ada@example.com', password: 'password123' });
  await assert.rejects(service.signup({ email: 'ada@example.com', password: 'password456' }), error => error.code === 'EMAIL_TAKEN');
});

test('unknown email and wrong password return the same INVALID_CREDENTIALS code', async () => {
  const service = createAuthService(memoryUsers());
  await service.signup({ email: 'ada@example.com', password: 'password123' });
  await assert.rejects(service.login({ email: 'ada@example.com', password: 'incorrect' }), error => error.code === 'INVALID_CREDENTIALS');
  await assert.rejects(service.login({ email: 'nobody@example.com', password: 'incorrect' }), error => error.code === 'INVALID_CREDENTIALS');
});

test('edited and expired tokens are rejected', () => {
  const token = signToken({ id: 'user-1', email: 'a@example.com', role: 'attendee' });

  const [header, payload, signature] = token.split('.');
  const changedSignature =
    (signature[0] === 'A' ? 'B' : 'A') + signature.slice(1);

  assert.throws(
    () => verifyToken(`${header}.${payload}.${changedSignature}`),
    error => error.code === 'UNAUTHENTICATED'
  );

  const expired = signToken(
    { id: 'user-1', email: 'a@example.com', role: 'attendee' },
    -1
  );

  assert.throws(
    () => verifyToken(expired),
    error => error.code === 'UNAUTHENTICATED'
  );
});
