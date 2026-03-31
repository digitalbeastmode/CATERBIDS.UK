const GoogleStrategy = require('passport-google-oauth20').Strategy;
const FacebookStrategy = require('passport-facebook').Strategy;
const LocalStrategy = require('passport-local') ? require('passport-local').Strategy : null;
const bcrypt = require('bcryptjs');
const { db } = require('../db/database');

module.exports = (passport) => {

  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser((id, done) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    done(null, user || false);
  });

  // ── GOOGLE ─────────────────────────────────────────
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET &&
      !process.env.GOOGLE_CLIENT_SECRET.includes('PASTE')) {
    passport.use(new GoogleStrategy({
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: `${process.env.BASE_URL || 'http://localhost:3000'}/api/auth/google/callback`
    }, (accessToken, refreshToken, profile, done) => {
      try {
        let user = db.prepare('SELECT * FROM users WHERE google_id = ?').get(profile.id);
        if (!user) {
          user = db.prepare('SELECT * FROM users WHERE email = ?').get(profile.emails?.[0]?.value);
          if (user) {
            db.prepare('UPDATE users SET google_id = ?, avatar = ? WHERE id = ?').run(profile.id, profile.photos?.[0]?.value, user.id);
          } else {
            const result = db.prepare(`INSERT INTO users (name, email, google_id, avatar, verified, role) VALUES (?, ?, ?, ?, 1, 'user')`).run(
              profile.displayName,
              profile.emails?.[0]?.value || '',
              profile.id,
              profile.photos?.[0]?.value || ''
            );
            user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
          }
        }
        db.prepare('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?').run(user.id);
        return done(null, user);
      } catch (err) { return done(err); }
    }));
  }

  // ── FACEBOOK ───────────────────────────────────────
  if (process.env.FACEBOOK_APP_ID && !process.env.FACEBOOK_APP_ID.includes('PASTE')) {
    passport.use(new FacebookStrategy({
      clientID: process.env.FACEBOOK_APP_ID,
      clientSecret: process.env.FACEBOOK_APP_SECRET,
      callbackURL: `${process.env.BASE_URL || 'http://localhost:3000'}/api/auth/facebook/callback`,
      profileFields: ['id', 'displayName', 'photos', 'email']
    }, (accessToken, refreshToken, profile, done) => {
      try {
        let user = db.prepare('SELECT * FROM users WHERE facebook_id = ?').get(profile.id);
        if (!user) {
          const email = profile.emails?.[0]?.value || '';
          user = email ? db.prepare('SELECT * FROM users WHERE email = ?').get(email) : null;
          if (user) {
            db.prepare('UPDATE users SET facebook_id = ? WHERE id = ?').run(profile.id, user.id);
          } else {
            const result = db.prepare(`INSERT INTO users (name, email, facebook_id, avatar, verified, role) VALUES (?, ?, ?, ?, 1, 'user')`).run(
              profile.displayName, email, profile.id, profile.photos?.[0]?.value || ''
            );
            user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
          }
        }
        db.prepare('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?').run(user.id);
        return done(null, user);
      } catch (err) { return done(err); }
    }));
  }
};
