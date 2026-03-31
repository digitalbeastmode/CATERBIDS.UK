const router = require('express').Router();
const { db } = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

router.post('/:listingId', authMiddleware, (req, res) => {
  const { reason, details } = req.body;
  if (!reason) return res.status(400).json({ error: 'Reason required' });
  db.prepare('INSERT INTO reports (reporter_id, listing_id, reason, details) VALUES (?, ?, ?, ?)').run(req.user.id, req.params.listingId, reason, details || '');
  res.json({ success: true });
});

module.exports = router;
