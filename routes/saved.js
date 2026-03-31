// ── SAVED LISTINGS ────────────────────────────────────
const express = require('express');
const savedRouter = express.Router();
const { db } = require('../db/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

savedRouter.get('/', authMiddleware, (req, res) => {
  const saved = db.prepare(`SELECT l.*, u.name as seller_name,
    (SELECT url FROM listing_images WHERE listing_id = l.id AND is_cover = 1 LIMIT 1) as cover_image
    FROM saved_listings s JOIN listings l ON l.id = s.listing_id JOIN users u ON u.id = l.user_id
    WHERE s.user_id = ? ORDER BY s.created_at DESC`).all(req.user.id);
  res.json({ saved });
});

savedRouter.post('/:id', authMiddleware, (req, res) => {
  try {
    db.prepare('INSERT OR IGNORE INTO saved_listings (user_id, listing_id) VALUES (?, ?)').run(req.user.id, req.params.id);
    res.json({ saved: true });
  } catch { res.status(400).json({ error: 'Could not save' }); }
});

savedRouter.delete('/:id', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM saved_listings WHERE user_id = ? AND listing_id = ?').run(req.user.id, req.params.id);
  res.json({ saved: false });
});

module.exports = savedRouter;
