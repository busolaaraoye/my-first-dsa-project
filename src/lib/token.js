import { createHmac, timingSafeEqual } from 'node:crypto';
import { DomainError } from '../domain/errors.js';

const DEV_SECRET = 'eventry-local-development-secret-change-before-deployment';
function getSecret() {
    const secret = process.env.TOKEN_SECRET || (process.env.NODE_ENV === 'production' ? '' : DEV_SECRET);
    if (!secret) throw new Error('TOKEN_SECRET must be set in production');
    return secret;
}
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');

export function signToken(user, lifetimeSeconds = 60 * 60 * 8) {
    const now = Math.floor(Date.now() / 1000);
    const header = encode({ alg: 'HS256', typ: 'JWT' });
    const payload = encode({ sub: user.id, email: user.email, role: user.role, iat: now, exp: now + lifetimeSeconds });
    const unsigned = `${header}.${payload}`;
    const signature = createHmac('sha256', getSecret()).update(unsigned).digest('base64url');
    return `${unsigned}.${signature}`;
}

export function verifyToken(token) {
    try {
        if (typeof token !== 'string') throw new Error('bad token');
        const parts = token.split('.');
        if (parts.length !== 3) throw new Error('bad token');
        const [encodedHeader, encodedPayload, signature] = parts;
        const header = JSON.parse(Buffer.from(encodedHeader, 'base64url').toString());
        const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString());
        if (header.alg !== 'HS256' || header.typ !== 'JWT') throw new Error('bad algorithm');
        const expected = createHmac('sha256', getSecret()).update(`${encodedHeader}.${encodedPayload}`).digest();
        const actual = Buffer.from(signature, 'base64url');
        if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error('bad signature');
        const now = Math.floor(Date.now() / 1000);
        if (!payload.sub || !payload.exp || payload.exp <= now) throw new Error('expired token');
        return { id: payload.sub, email: payload.email, role: payload.role };
    } catch {
        throw new DomainError('A valid login token is required', 'UNAUTHENTICATED');
    }
}
