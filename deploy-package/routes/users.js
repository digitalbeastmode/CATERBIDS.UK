// ── USERS ─────────────────────────────────────────────
const express = require('express');
const usersRouter = express.Router();
const { db } = require('../db/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const bcrypt = require('bcryptjs');

usersRouter.get('/profile', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT id, name, email, avatar, location, postcode, phone, bio, role, verified, created_at FROM users WHERE id = ?').get(req.user.id);
  const stats = {
    listings: db.prepare("SELECT COUNT(*) as c FROM listings WHERE user_id = ? AND status = 'live'").get(req.user.id)?.c || 0,
    sold: db.prepare("SELECT COUNT(*) as c FROM listings WHERE user_id = ? AND status = 'sold'").get(req.user.id)?.c || 0,
    saved: db.prepare('SELECT COUNT(*) as c FROM saved_listings WHERE user_id = ?').get(req.user.id)?.c || 0,
    messages: db.prepare('SELECT COUNT(*) as c FROM messages WHERE recipient_id = ? AND read = 0').get(req.user.id)?.c || 0,
    views: db.prepare('SELECT SUM(views) as v FROM listings WHERE user_id = ?').get(req.user.id)?.v || 0,
  };
  res.json({ user, stats });
});

usersRouter.put('/profile', authMiddleware, (req, res) => {
  const { name, phone, location, postcode, bio } = req.body;
  db.prepare('UPDATE users SET name=?, phone=?, location=?, postcode=?, bio=? WHERE id=?').run(name, phone, location, postcode, bio, req.user.id);
  res.json({ success: true });
});

usersRouter.put('/password', authMiddleware, async (req, res) => {
  const { current, newPass } = req.body;
  const user = db.prepare('SELECT password FROM users WHERE id = ?').get(req.user.id);
  if (!await bcrypt.compare(current, user.password || '')) return res.status(400).json({ error: 'Current password incorrect' });
  if (newPass.length < 6) return res.status(400).json({ error: 'Password must be 6+ characters' });
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(await bcrypt.hash(newPass, 10), req.user.id);
  res.json({ success: true });
});

module.exports = usersRouter;
