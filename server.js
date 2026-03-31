require('dotenv').config();
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const rateLimit = require('express-rate-limit');
const { db, initDB } = require('./db/database');

// ── Init DB ──────────────────────────────────────────
initDB();

const app = express();
const PORT = process.env.PORT || 3000;

// ── Security & Middleware ────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(morgan('dev'));
app.use(cors({ origin: process.env.BASE_URL || '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));
app.use(express.static(path.join(__dirname, 'public')));

// ── Session ──────────────────────────────────────────
app.use(session({
  secret: process.env.SESSION_SECRET || 'caterbids_secret',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: process.env.NODE_ENV === 'production', maxAge: 7 * 24 * 60 * 60 * 1000 }
}));

// ── Passport ─────────────────────────────────────────
app.use(passport.initialize());
app.use(passport.session());
require('./auth/passport')(passport);

// ── Rate Limiting ────────────────────────────────────
const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100, message: { error: 'Too many requests' } });
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: { error: 'Too many auth attempts' } });
app.use('/api/', apiLimiter);
app.use('/api/auth/', authLimiter);

// ── Routes ────────────────────────────────────────────
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/listings', require('./routes/listings'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/users',    require('./routes/users'));
app.use('/api/saved',    require('./routes/saved'));
app.use('/api/reports',  require('./routes/reports'));
app.use('/api/import',   require('./routes/import'));
app.use('/api/ai',       require('./routes/ai'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/admin',    require('./routes/admin'));
app.use('/api/blog',     require('./routes/blog'));

// ── Serve frontend for all other routes ─────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Error Handler ─────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

app.listen(PORT, () => {
  console.log(`
  ╔════════════════════════════════════╗
  ║   CaterBids.uk Server Running      ║
  ║   http://localhost:${PORT}           ║
  ║   BUY • SELL • SAVE                ║
  ╚════════════════════════════════════╝
  `);
});

module.exports = app;
