const router = require('express').Router();
const { db } = require('../db/database');
const { adminMiddleware } = require('../middleware/auth');

router.get('/', (req, res) => {
  const posts = db.prepare("SELECT * FROM blog_posts WHERE published=1 ORDER BY created_at DESC LIMIT 20").all();
  res.json({ posts });
});

router.post('/', adminMiddleware, (req, res) => {
  const { title, content, excerpt, category } = req.body;
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  db.prepare('INSERT INTO blog_posts (title, slug, content, excerpt, category, author_id, published) VALUES (?,?,?,?,?,?,1)').run(title, slug, content, excerpt, category, req.user.id);
  res.json({ success: true });
});

module.exports = router;
