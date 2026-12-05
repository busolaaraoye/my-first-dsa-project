import { db } from '../db/connection.js';

export const userRepository = {
    getUserByEmail(email) {
        const row = db.prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ?').get(email);
        return row ? { id: row.id, name: row.name, email: row.email, passwordHash: row.password_hash, role: row.role } : null;
    },
    createUser(user) {
        db.prepare('INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)')
            .run(user.id, user.name, user.email, user.passwordHash, user.role);
        return user;
    },
    getUserById(id) {
        const row = db.prepare('SELECT id, name, email, role FROM users WHERE id = ?').get(id);
        return row ? { id: row.id, name: row.name, email: row.email, role: row.role } : null;
    },
};
