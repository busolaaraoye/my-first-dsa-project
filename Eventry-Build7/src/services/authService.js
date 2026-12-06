import { randomUUID } from 'node:crypto';
import { DomainError } from '../domain/errors.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { signToken } from '../lib/token.js';

export function createAuthService(repository) {
    return {
        async signup({ email, password, role = 'attendee', name }) {
            if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email.trim()) || typeof password !== 'string' || password.length < 8) {
                throw new DomainError('A valid email and password of at least 8 characters are required', 'VALIDATION');
            }
            if (!['attendee', 'organizer'].includes(role)) {
                throw new DomainError('Public signup supports attendee or organizer accounts', 'FORBIDDEN');
            }
            const normalizedEmail = email.trim().toLowerCase();
            if (repository.getUserByEmail(normalizedEmail)) throw new DomainError('An account with this email already exists', 'EMAIL_TAKEN');
            const user = { id: randomUUID(), name: typeof name === 'string' && name.trim() ? name.trim() : normalizedEmail.split('@')[0], email: normalizedEmail, role, passwordHash: await hashPassword(password) };
            repository.createUser(user);
            return { user: publicUser(user), token: signToken(user) };
        },
        async login({ email, password }) {
            const user = typeof email === 'string' ? repository.getUserByEmail(email.trim().toLowerCase()) : null;
            const valid = user && typeof password === 'string' && await verifyPassword(password, user.passwordHash);
            if (!valid) throw new DomainError('Email or password is incorrect', 'INVALID_CREDENTIALS');
            return { user: publicUser(user), token: signToken(user) };
        },
    };
}

export function publicUser(user) {
    return { id: user.id, name: user.name, email: user.email, role: user.role };
}
