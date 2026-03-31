const router = require('express').Router();
const { db } = require('../db/database');
const { adminMiddleware } = require('../middleware/auth');

router.get('/stats', adminMiddleware, (req, res) => {
  res.json({
    total_listings: db.prepare("SELECT COUNT(*) as c FROM listings WHERE status='live'").get()?.c || 0,
    total_users: db.prepare('SELECT COUNT(*) as c FROM users').get()?.c || 0,
    pending_reports: db.prepare("SELECT COUNT(*) as c FROM reports WHERE status='pending'").get()?.c || 0,
    total_views: db.prepare('SELECT SUM(views) as v FROM listings').get()?.v || 0,
    new_today: db.prepare("SELECT COUNT(*) as c FROM listings WHERE date(created_at)=date('now')").get()?.c || 0,
    new_users_week: db.prepare("SELECT COUNT(*) as c FROM users WHERE created_at >= datetime('now','-7 days')").get()?.c || 0,
  });
});

router.get('/listings', adminMiddleware, (req, res) => {
  const { status, page = 1 } = req.query;
  let q = `SELECT l.*, u.name as seller_name FROM listings l JOIN users u ON u.id=l.user_id`;
  if (status) q += ` WHERE l.status = '${status}'`;
  q += ` ORDER BY l.created_at DESC LIMIT 50 OFFSET ${(page-1)*50}`;
  res.json({ listings: db.prepare(q).all() });
});

router.get('/users', adminMiddleware, (req, res) => {
  const users = db.prepare('SELECT id, name, email, role, verified, active, created_at, last_login FROM users ORDER BY created_at DESC LIMIT 100').all();
  res.json({ users });
});

router.get('/reports', adminMiddleware, (req, res) => {
  const reports = db.prepare(`SELECT r.*, l.title as listing_title, u.name as reporter_name
    FROM reports r LEFT JOIN listings l ON l.id=r.listing_id LEFT JOIN users u ON u.id=r.reporter_id
    ORDER BY r.created_at DESC`).all();
  res.json({ reports });
});

router.patch('/listings/:id/status', adminMiddleware, (req, res) => {
  db.prepare('UPDATE listings SET status = ? WHERE id = ?').run(req.body.status, req.params.id);
  res.json({ success: true });
});

router.patch('/users/:id/ban', adminMiddleware, (req, res) => {
  db.prepare('UPDATE users SET active = 0 WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

router.patch('/reports/:id/resolve', adminMiddleware, (req, res) => {
  db.prepare("UPDATE reports SET status = 'resolved' WHERE id = ?").run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
