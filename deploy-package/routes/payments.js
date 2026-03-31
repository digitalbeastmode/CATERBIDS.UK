const express = require('express');
const router = express.Router();
const { db } = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

router.post('/feature/:listingId', authMiddleware, async (req, res) => {
  try {
    const { weeks = 1 } = req.body;
    const listing = db.prepare('SELECT * FROM listings WHERE id = ? AND user_id = ?').get(req.params.listingId, req.user.id);
    if (!listing) return res.status(404).json({ error: 'Listing not found' });

    if (!process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY.includes('PASTE')) {
      // Demo mode — feature immediately without payment
      const until = new Date(Date.now() + weeks * 7 * 24 * 60 * 60 * 1000).toISOString();
      db.prepare('UPDATE listings SET featured = 1, featured_until = ? WHERE id = ?').run(until, listing.id);
      return res.json({ success: true, demo: true, message: 'Featured (demo mode — add Stripe key for real payments)' });
    }

    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{ price_data: { currency: 'gbp', product_data: { name: `Featured Listing — ${listing.title}` }, unit_amount: 499 }, quantity: weeks }],
      mode: 'payment',
      success_url: `${process.env.BASE_URL}/?featured=success&listing=${listing.id}`,
      cancel_url: `${process.env.BASE_URL}/?featured=cancelled`,
      metadata: { listing_id: listing.id, user_id: req.user.id, weeks }
    });

    db.prepare('INSERT INTO featured_payments (user_id, listing_id, stripe_session_id, amount, weeks) VALUES (?,?,?,?,?)').run(req.user.id, listing.id, session.id, 4.99 * weeks, weeks);
    res.json({ url: session.url });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  if (!process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY.includes('PASTE')) return res.json({ received: true });
  try {
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    const event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
    if (event.type === 'checkout.session.completed') {
      const { listing_id, weeks } = event.data.object.metadata;
      const until = new Date(Date.now() + parseInt(weeks) * 7 * 24 * 60 * 60 * 1000).toISOString();
      db.prepare('UPDATE listings SET featured = 1, featured_until = ? WHERE id = ?').run(until, listing_id);
      db.prepare("UPDATE featured_payments SET status = 'paid' WHERE stripe_session_id = ?").run(event.data.object.id);
    }
  } catch (err) { return res.status(400).send(`Webhook Error: ${err.message}`); }
  res.json({ received: true });
});

module.exports = router;
