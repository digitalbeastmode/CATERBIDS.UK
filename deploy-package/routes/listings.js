const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { db } = require('../db/database');
const { authMiddleware, optionalAuth } = require('../middleware/auth');

// ── Image Upload Setup ────────────────────────────────
const uploadDir = path.join(__dirname, '../public/uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Images only'));
  }
});

// ── GET ALL LISTINGS ──────────────────────────────────
router.get('/', optionalAuth, (req, res) => {
  try {
    const { q, category, condition, minPrice, maxPrice, delivery, collection, featured, urgent, location, sort, page = 1, limit = 20 } = req.query;
    let query = `SELECT l.*, u.name as seller_name, u.avatar as seller_avatar,
      (SELECT url FROM listing_images WHERE listing_id = l.id AND is_cover = 1 LIMIT 1) as cover_image,
      (SELECT COUNT(*) FROM listing_images WHERE listing_id = l.id) as image_count
      FROM listings l JOIN users u ON l.user_id = u.id WHERE l.status = 'live'`;
    const params = [];

    if (q) { query += ` AND (l.title LIKE ? OR l.description LIKE ? OR l.brand LIKE ?)`; const s = `%${q}%`; params.push(s, s, s); }
    if (category) { query += ` AND l.category = ?`; params.push(category); }
    if (condition) { query += ` AND l.condition LIKE ?`; params.push(`%${condition}%`); }
    if (minPrice) { query += ` AND l.price >= ?`; params.push(parseFloat(minPrice)); }
    if (maxPrice) { query += ` AND l.price <= ?`; params.push(parseFloat(maxPrice)); }
    if (delivery === 'true') { query += ` AND l.delivery = 1`; }
    if (collection === 'true') { query += ` AND l.collection = 1`; }
    if (featured === 'true') { query += ` AND l.featured = 1`; }
    if (urgent === 'true') { query += ` AND l.urgent = 1`; }
    if (location) { query += ` AND l.location LIKE ?`; params.push(`%${location}%`); }

    const sortMap = { newest: 'l.created_at DESC', 'price-asc': 'l.price ASC', 'price-desc': 'l.price DESC', featured: 'l.featured DESC, l.created_at DESC' };
    query += ` ORDER BY ${sortMap[sort] || 'l.featured DESC, l.created_at DESC'}`;

    const total = db.prepare(`SELECT COUNT(*) as count FROM (${query})`).get(...params)?.count || 0;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    const listings = db.prepare(query).all(...params);
    res.json({ listings, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── GET SINGLE LISTING ────────────────────────────────
router.get('/:id', optionalAuth, (req, res) => {
  try {
    const listing = db.prepare(`SELECT l.*, u.name as seller_name, u.avatar as seller_avatar, u.id as seller_id, u.location as seller_location
      FROM listings l JOIN users u ON l.user_id = u.id WHERE l.id = ?`).get(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Listing not found' });

    // Increment views
    db.prepare('UPDATE listings SET views = views + 1 WHERE id = ?').run(listing.id);

    const images = db.prepare('SELECT * FROM listing_images WHERE listing_id = ? ORDER BY is_cover DESC, sort_order ASC').all(listing.id);
    const saved = req.user ? !!db.prepare('SELECT id FROM saved_listings WHERE user_id = ? AND listing_id = ?').get(req.user.id, listing.id) : false;

    res.json({ listing: { ...listing, views: listing.views + 1 }, images, saved });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── CREATE LISTING ────────────────────────────────────
router.post('/', authMiddleware, upload.array('images', 12), (req, res) => {
  try {
    const { title, description, price, price_type, category, condition, brand, model, year, power, quantity, location, postcode, delivery, collection, urgent, featured, duration } = req.body;
    if (!title || !price || !category || !condition) return res.status(400).json({ error: 'Title, price, category and condition required' });

    const daysMap = { '30 days': 30, '60 days': 60, '90 days': 90, 'Until Sold': 9999 };
    const days = daysMap[duration] || 30;
    const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

    const result = db.prepare(`INSERT INTO listings (user_id, title, description, price, price_type, category, condition, brand, model, year, power, quantity, location, postcode, delivery, collection, urgent, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      req.user.id, title, description, parseFloat(price), price_type || 'Fixed Price',
      category, condition, brand, model, year, power, parseInt(quantity) || 1,
      location, postcode, delivery === 'true' ? 1 : 0, collection === 'true' ? 1 : 0,
      urgent === 'true' ? 1 : 0, expires
    );

    const listingId = result.lastInsertRowid;

    // Save images
    if (req.files?.length) {
      req.files.forEach((file, i) => {
        db.prepare('INSERT INTO listing_images (listing_id, url, is_cover, sort_order) VALUES (?, ?, ?, ?)').run(listingId, `/uploads/${file.filename}`, i === 0 ? 1 : 0, i);
      });
    }

    res.json({ success: true, listing_id: listingId });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── UPDATE LISTING ────────────────────────────────────
router.put('/:id', authMiddleware, (req, res) => {
  try {
    const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Not found' });
    if (listing.user_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

    const { title, description, price, category, condition, brand, model, location, status, urgent } = req.body;
    db.prepare(`UPDATE listings SET title=?, description=?, price=?, category=?, condition=?, brand=?, model=?, location=?, status=?, urgent=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
      .run(title, description, parseFloat(price), category, condition, brand, model, location, status, urgent ? 1 : 0, req.params.id);

    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── DELETE LISTING ────────────────────────────────────
router.delete('/:id', authMiddleware, (req, res) => {
  try {
    const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Not found' });
    if (listing.user_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    db.prepare('DELETE FROM listings WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── MARK AS SOLD ──────────────────────────────────────
router.patch('/:id/sold', authMiddleware, (req, res) => {
  const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(req.params.id);
  if (!listing || listing.user_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  db.prepare("UPDATE listings SET status = 'sold' WHERE id = ?").run(req.params.id);
  res.json({ success: true });
});

// ── USER'S OWN LISTINGS ───────────────────────────────
router.get('/user/mine', authMiddleware, (req, res) => {
  const listings = db.prepare(`SELECT l.*, (SELECT url FROM listing_images WHERE listing_id = l.id AND is_cover = 1 LIMIT 1) as cover_image
    FROM listings l WHERE l.user_id = ? ORDER BY l.created_at DESC`).all(req.user.id);
  res.json({ listings });
});

module.exports = router;
