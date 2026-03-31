const router = require('express').Router();
const bcrypt = require('bcryptjs');
const passport = require('passport');
const { db } = require('../db/database');
const { generateToken, authMiddleware } = require('../middleware/auth');

// ── REGISTER ─────────────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password required' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) return res.status(400).json({ error: 'Email already registered' });

    const hash = await bcrypt.hash(password, 10);
    const result = db.prepare(`INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)`).run(name, email.toLowerCase(), hash, role || 'user');
    const user = db.prepare('SELECT id, name, email, role, avatar FROM users WHERE id = ?').get(result.lastInsertRowid);
    const token = generateToken(user);
    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── LOGIN ────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

    const user = db.prepare('SELECT * FROM users WHERE email = ? AND active = 1').get(email.toLowerCase());
    if (!user || !user.password) return res.status(401).json({ error: 'Invalid email or password' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Invalid email or password' });

    db.prepare('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?').run(user.id);
    const token = generateToken(user);
    const { password: _, ...safeUser } = user;
    res.json({ token, user: safeUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GOOGLE OAUTH ──────────────────────────────────────
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
router.get('/google/callback',
  passport.authenticate('google', { failureRedirect: '/?error=google_auth_failed' }),
  (req, res) => {
    const token = generateToken(req.user);
    res.redirect(`/?token=${token}&login=success`);
  }
);

// ── FACEBOOK OAUTH ────────────────────────────────────
router.get('/facebook', passport.authenticate('facebook', { scope: ['email'] }));
router.get('/facebook/callback',
  passport.authenticate('facebook', { failureRedirect: '/?error=facebook_auth_failed' }),
  (req, res) => {
    const token = generateToken(req.user);
    res.redirect(`/?token=${token}&login=success`);
  }
);

// ── GET CURRENT USER ──────────────────────────────────
router.get('/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

// ── LOGOUT ────────────────────────────────────────────
router.post('/logout', (req, res) => {
  req.logout?.(() => {});
  res.json({ success: true });
});

module.exports = router;
