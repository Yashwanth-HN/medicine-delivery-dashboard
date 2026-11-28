import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit as createRateLimiter } from 'express-rate-limit';
import { validateLogin, validateSignup } from '../../shared/validation.js';

export const COOKIE_NAME = 'medidash_token';
const SESSION_HOURS = 8;

// Compared against when the email is unknown, so a wrong email and a wrong
// password take the same time and can't be told apart.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

function publicUser(row) {
  return { id: row.id, name: row.name, email: row.email };
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

function issueSession(res, user, jwtSecret) {
  const token = jwt.sign({ sub: String(user.id), name: user.name, email: user.email }, jwtSecret, {
    expiresIn: `${SESSION_HOURS}h`,
  });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: SESSION_HOURS * 60 * 60 * 1000 });
}

export function requireAuth(jwtSecret) {
  return (req, res, next) => {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) return res.status(401).json({ message: 'Please sign in to continue.' });
    try {
      const payload = jwt.verify(token, jwtSecret);
      req.user = { id: Number(payload.sub), name: payload.name, email: payload.email };
      next();
    } catch {
      res.clearCookie(COOKIE_NAME, cookieOptions());
      res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
    }
  };
}

export function createAuthRouter({ db, jwtSecret, rateLimit = true }) {
  const router = express.Router();
  const limiter = rateLimit
    ? createRateLimiter({
        windowMs: 15 * 60 * 1000,
        limit: 20,
        skipSuccessfulRequests: true, // only failed attempts count
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: { message: 'Too many attempts. Please wait a few minutes and try again.' },
      })
    : (req, res, next) => next();

  const findByEmail = db.prepare('SELECT * FROM users WHERE email = ?');
  const findById = db.prepare('SELECT * FROM users WHERE id = ?');
  const insertUser = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)');

  router.post('/signup', limiter, async (req, res) => {
    const { valid, errors, values } = validateSignup(req.body ?? {});
    if (!valid) return res.status(400).json({ message: 'Please fix the highlighted fields.', fieldErrors: errors });

    const duplicate = { message: 'An account with this email already exists.', fieldErrors: { email: 'An account with this email already exists.' } };
    if (findByEmail.get(values.email)) return res.status(409).json(duplicate);

    const hash = await bcrypt.hash(values.password, 10);
    let id;
    try {
      ({ lastInsertRowid: id } = insertUser.run(values.name, values.email, hash));
    } catch (err) {
      // Two signups racing for the same email: the UNIQUE constraint catches the loser.
      if (String(err.message).includes('UNIQUE')) return res.status(409).json(duplicate);
      throw err;
    }
    const user = publicUser(findById.get(id));
    issueSession(res, user, jwtSecret);
    res.status(201).json({ user });
  });

  router.post('/login', limiter, async (req, res) => {
    const { valid, errors, values } = validateLogin(req.body ?? {});
    if (!valid) return res.status(400).json({ message: 'Please fix the highlighted fields.', fieldErrors: errors });

    const row = findByEmail.get(values.email);
    const ok = await bcrypt.compare(values.password, row ? row.password_hash : DUMMY_HASH);
    if (!row || !ok) return res.status(401).json({ message: 'Incorrect email or password.' });

    const user = publicUser(row);
    issueSession(res, user, jwtSecret);
    res.json({ user });
  });

  router.post('/logout', (req, res) => {
    res.clearCookie(COOKIE_NAME, cookieOptions());
    res.status(204).end();
  });

  router.get('/me', requireAuth(jwtSecret), (req, res) => {
    const row = findById.get(req.user.id);
    if (!row) {
      res.clearCookie(COOKIE_NAME, cookieOptions());
      return res.status(401).json({ message: 'Account not found. Please sign in again.' });
    }
    res.json({ user: publicUser(row) });
  });

  return router;
}
