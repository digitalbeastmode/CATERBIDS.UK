// ═══════════════ MESSAGES ════════════════
const router = require('express').Router();
const { db } = require('../db/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

// Get conversations
router.get('/', authMiddleware, (req, res) => {
  const convos = db.prepare(`
    SELECT m.*, u.name as other_name, u.avatar as other_avatar,
      l.title as listing_title,
      (SELECT COUNT(*) FROM messages WHERE recipient_id = ? AND sender_id = m.sender_id AND read = 0) as unread
    FROM messages m
    JOIN users u ON u.id = CASE WHEN m.sender_id = ? THEN m.recipient_id ELSE m.sender_id END
    LEFT JOIN listings l ON l.id = m.listing_id
    WHERE m.sender_id = ? OR m.recipient_id = ?
    GROUP BY CASE WHEN m.sender_id < m.recipient_id THEN m.sender_id||'-'||m.recipient_id ELSE m.recipient_id||'-'||m.sender_id END
    ORDER BY m.created_at DESC
  `).all(req.user.id, req.user.id, req.user.id, req.user.id);
  res.json({ conversations: convos });
});

// Get thread with a user
router.get('/thread/:userId', authMiddleware, (req, res) => {
  const msgs = db.prepare(`SELECT m.*, u.name as sender_name, u.avatar as sender_avatar
    FROM messages m JOIN users u ON u.id = m.sender_id
    WHERE (m.sender_id = ? AND m.recipient_id = ?) OR (m.sender_id = ? AND m.recipient_id = ?)
    ORDER BY m.created_at ASC`).all(req.user.id, req.params.userId, req.params.userId, req.user.id);
  db.prepare('UPDATE messages SET read = 1 WHERE recipient_id = ? AND sender_id = ?').run(req.user.id, req.params.userId);
  res.json({ messages: msgs });
});

// Send message
router.post('/', authMiddleware, (req, res) => {
  const { recipient_id, message, listing_id } = req.body;
  if (!recipient_id || !message) return res.status(400).json({ error: 'Recipient and message required' });
  const result = db.prepare('INSERT INTO messages (sender_id, recipient_id, listing_id, message) VALUES (?, ?, ?, ?)').run(req.user.id, recipient_id, listing_id || null, message);
  res.json({ success: true, message_id: result.lastInsertRowid });
});

// Unread count
router.get('/unread', authMiddleware, (req, res) => {
  const count = db.prepare('SELECT COUNT(*) as count FROM messages WHERE recipient_id = ? AND read = 0').get(req.user.id);
  res.json({ count: count.count });
});

module.exports = router;
