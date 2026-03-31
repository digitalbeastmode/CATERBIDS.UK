const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const db = new Database(path.join(__dirname, 'caterbids.db'));

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initDB() {
  db.exec(`
    -- USERS
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      password TEXT,
      google_id TEXT UNIQUE,
      facebook_id TEXT UNIQUE,
      avatar TEXT,
      role TEXT DEFAULT 'user',
      phone TEXT,
      location TEXT,
      postcode TEXT,
      bio TEXT,
      verified INTEGER DEFAULT 0,
      active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_login DATETIME
    );

    -- LISTINGS
    CREATE TABLE IF NOT EXISTS listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      price REAL NOT NULL,
      price_type TEXT DEFAULT 'Fixed Price',
      category TEXT NOT NULL,
      condition TEXT NOT NULL,
      brand TEXT,
      model TEXT,
      year TEXT,
      power TEXT,
      quantity INTEGER DEFAULT 1,
      location TEXT,
      postcode TEXT,
      delivery INTEGER DEFAULT 0,
      collection INTEGER DEFAULT 1,
      urgent INTEGER DEFAULT 0,
      featured INTEGER DEFAULT 0,
      featured_until DATETIME,
      status TEXT DEFAULT 'live',
      views INTEGER DEFAULT 0,
      imported_from TEXT,
      imported_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    -- LISTING IMAGES
    CREATE TABLE IF NOT EXISTS listing_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL,
      url TEXT NOT NULL,
      public_id TEXT,
      is_cover INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE
    );

    -- MESSAGES
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL,
      recipient_id INTEGER NOT NULL,
      listing_id INTEGER,
      message TEXT NOT NULL,
      read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sender_id) REFERENCES users(id),
      FOREIGN KEY (recipient_id) REFERENCES users(id),
      FOREIGN KEY (listing_id) REFERENCES listings(id)
    );

    -- SAVED LISTINGS
    CREATE TABLE IF NOT EXISTS saved_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      listing_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, listing_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE
    );

    -- REPORTS
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter_id INTEGER,
      listing_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      details TEXT,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (listing_id) REFERENCES listings(id)
    );

    -- FEATURED PAYMENTS
    CREATE TABLE IF NOT EXISTS featured_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      listing_id INTEGER NOT NULL,
      stripe_session_id TEXT,
      amount REAL,
      weeks INTEGER DEFAULT 1,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (listing_id) REFERENCES listings(id)
    );

    -- BLOG POSTS
    CREATE TABLE IF NOT EXISTS blog_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      content TEXT,
      excerpt TEXT,
      category TEXT,
      author_id INTEGER,
      published INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (author_id) REFERENCES users(id)
    );

    -- INDEXES for performance
    CREATE INDEX IF NOT EXISTS idx_listings_user ON listings(user_id);
    CREATE INDEX IF NOT EXISTS idx_listings_status ON listings(status);
    CREATE INDEX IF NOT EXISTS idx_listings_category ON listings(category);
    CREATE INDEX IF NOT EXISTS idx_listings_featured ON listings(featured);
    CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
    CREATE INDEX IF NOT EXISTS idx_messages_recipient ON messages(recipient_id);
    CREATE INDEX IF NOT EXISTS idx_saved_user ON saved_listings(user_id);
  `);

  // Seed demo admin user
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@caterbids.uk');
  if (!existing) {
    const hash = bcrypt.hashSync('admin123', 10);
    db.prepare(`INSERT INTO users (name, email, password, role, verified, location) VALUES (?, ?, ?, ?, ?, ?)`).run('Admin', 'admin@caterbids.uk', hash, 'admin', 1, 'Bristol');

    // Seed demo listings
    const demoUser = db.prepare(`INSERT INTO users (name, email, password, role, verified, location) VALUES (?, ?, ?, ?, ?, ?)`).run('John Whitfield', 'john@example.com', bcrypt.hashSync('demo123', 10), 'user', 1, 'Manchester');
    const uid = demoUser.lastInsertRowid;

    const listings = [
      { title: 'Rational SCC62 6-Grid Combi Oven', price: 2800, cat: 'Ovens', cond: 'Excellent', brand: 'Rational', model: 'SCC62', loc: 'Manchester', power: 'Electric', desc: 'Immaculate Rational SCC62 combi oven from a restaurant closure. Full service history, all manuals included. 3-phase electric, 6-grid, working perfectly.', featured: 1, urgent: 0 },
      { title: 'Hobart AM15 Pass-Through Dishwasher', price: 1450, cat: 'Dishwashers', cond: 'Good', brand: 'Hobart', model: 'AM15', loc: 'Birmingham', power: 'Electric', desc: 'Heavy-duty pass-through dishwasher from a busy hotel kitchen. Fully tested and working.', featured: 1, urgent: 0 },
      { title: 'Ford Transit Custom Food Van — Full Fit-Out', price: 18500, cat: 'Food Vans', cond: 'Good', brand: 'Ford', model: 'Transit Custom', loc: 'Leeds', power: 'Gas', desc: '2019 Ford Transit Custom converted food van. Full stainless steel fit-out, commercial gas hob, fryer, griddle, under-counter fridge, generator. MOT June 2026.', featured: 1, urgent: 1 },
      { title: 'Gaggia Classic Pro Espresso Machine', price: 950, cat: 'Coffee Machines', cond: 'Excellent', brand: 'Gaggia', model: 'Classic Pro', loc: 'Bristol', power: 'Electric', desc: 'Commercial-grade Gaggia espresso machine, barely used. All accessories included.', featured: 0, urgent: 0 },
      { title: 'Williams Upright 2-Door Stainless Fridge', price: 680, cat: 'Fridges', cond: 'Good', brand: 'Williams', model: 'HB2SA', loc: 'London', power: 'Electric', desc: 'Williams 2-door upright fridge, recently serviced. Maintains temperature perfectly.', featured: 0, urgent: 0 },
      { title: 'Lincat Single Tank Electric Fryer', price: 320, cat: 'Fryers', cond: 'Good', brand: 'Lincat', model: 'EB3F', loc: 'Sheffield', power: 'Electric', desc: 'Lincat single tank table-top electric fryer. Used 2 years, fully working.', featured: 0, urgent: 0 },
    ];

    const ins = db.prepare(`INSERT INTO listings (user_id, title, description, price, category, condition, brand, model, location, power, featured, urgent, status, delivery, collection) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'live', 1, 1)`);
    listings.forEach(l => ins.run(uid, l.title, l.desc, l.price, l.cat, l.cond, l.brand, l.model, l.loc, l.power, l.featured, l.urgent));

    console.log('✅ Database seeded with demo data');
  }

  console.log('✅ Database initialized');
}

module.exports = { db, initDB };
