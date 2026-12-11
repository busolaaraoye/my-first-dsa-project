import { DomainError } from '../domain/errors.js';
import { verifyToken } from '../lib/token.js';

export function requireUser(req) {
    const authorization = req.headers?.authorization;
    const match = typeof authorization === 'string' && authorization.match(/^Bearer\s+(.+)$/i);
    if (!match) throw new DomainError('A valid login token is required', 'UNAUTHENTICATED');
    req.user = verifyToken(match[1]);
    return req.user;
}

export function requireRole(req, ...roles) {
    const user = req.user || requireUser(req);
    if (!roles.includes(user.role)) throw new DomainError('You do not have permission to perform this action', 'FORBIDDEN');
    return user;
}
