# CaterBids.uk — Full Stack Setup Guide

## 🚀 Quick Start (Replit)

1. Upload all files to your Replit project
2. Open the `.env` file and fill in your API keys
3. Click **Run** — Replit installs everything automatically

---

## 📁 Project Structure

```
caterbids/
├── server.js              ← Main server (entry point)
├── package.json           ← Dependencies
├── .env                   ← YOUR API KEYS (fill this in)
├── auth/
│   └── passport.js        ← Google + Facebook OAuth
├── db/
│   └── database.js        ← SQLite database setup + seed data
├── middleware/
│   └── auth.js            ← JWT authentication
├── routes/
│   ├── auth.js            ← Login / Register / OAuth
│   ├── listings.js        ← CRUD for listings + image upload
│   ├── messages.js        ← Messaging system
│   ├── users.js           ← User profiles
│   ├── saved.js           ← Saved/favourited listings
│   ├── reports.js         ← Report a listing
│   ├── import.js          ← eBay + Facebook Marketplace importer
│   ├── ai.js              ← Anthropic AI tools
│   ├── payments.js        ← Stripe featured listing payments
│   ├── admin.js           ← Admin panel API
│   └── blog.js            ← Blog posts
└── public/
    ├── index.html         ← Complete frontend (all 10 pages)
    ├── logo.png           ← Your logo (flat version)
    ├── logo-3d.png        ← Your 3D hero logo
    ├── favicon.png        ← Browser tab icon
    └── uploads/           ← Listing images stored here
```

---

## 🔑 API Keys to Add to .env

| Key | Where to Get It | Required? |
|-----|----------------|-----------|
| GOOGLE_CLIENT_SECRET | console.cloud.google.com | For Google login |
| FACEBOOK_APP_ID + SECRET | developers.facebook.com | For Facebook login |
| ANTHROPIC_API_KEY | console.anthropic.com | For AI tools |
| CLOUDINARY_* | cloudinary.com | For image hosting (optional, falls back to local) |
| STRIPE_* | dashboard.stripe.com | For £4.99 featured listing payments |
| SENDGRID_API_KEY | sendgrid.com | For email notifications |
| EBAY_CLIENT_ID + SECRET | developer.ebay.com | For improved eBay import |

**The app runs without any keys** — AI tools and payments show placeholders until keys are added.

---

## 🔧 Replit Setup

1. In Replit, go to **Secrets** (padlock icon in left sidebar)
2. Add each key from .env as a secret — Replit uses these instead of the .env file
3. Set `BASE_URL` to your Replit URL (e.g. `https://CaterBidsMarketplace.hurbzuk.repl.co`)

### For Google OAuth on Replit:
- Go to console.cloud.google.com
- Add your Replit URL to "Authorised redirect URIs":
  `https://CaterBidsMarketplace.hurbzuk.repl.co/api/auth/google/callback`

### For Facebook OAuth on Replit:
- Go to developers.facebook.com → Your App → Facebook Login → Settings
- Add to "Valid OAuth Redirect URIs":
  `https://CaterBidsMarketplace.hurbzuk.repl.co/api/auth/facebook/callback`

---

## 👤 Demo Login

After first run, these accounts are created automatically:

| Email | Password | Role |
|-------|----------|------|
| admin@caterbids.uk | admin123 | Admin |
| john@example.com | demo123 | User (seller) |

**Change these passwords immediately in production!**

---

## 🌐 Custom Domain (caterbids.uk)

1. In Replit, go to **Deployments** → **Custom Domain**
2. Add `caterbids.uk`
3. Point your domain DNS to Replit's nameservers (shown in the Deployments panel)

---

## ✅ Features Working Out of the Box

- ✅ All 10 pages (Home, Browse, Listing Detail, Sell, Dashboard, Messages, About, Contact, Blog, Admin)
- ✅ Real SQLite database — listings and users persist
- ✅ Email + password registration and login
- ✅ 4-step sell form with image upload
- ✅ eBay listing import (paste URL → auto-fill form)
- ✅ Facebook Marketplace import (meta data extraction)
- ✅ Save/favourite listings
- ✅ In-app messaging between buyers and sellers
- ✅ Admin panel with listings, users, reports management
- ✅ Mobile responsive with bottom navigation

## 🔑 Unlocked When Keys Added

- 🔐 Google + Facebook social login
- 🤖 AI Listing Writer (Anthropic)
- 🤖 AI Price Suggestion
- 🤖 Admin AI Tools (blog writer, social posts, SEO, fraud detection)
- 💳 £4.99 Featured Listing payments (Stripe)
- ☁️ Cloud image storage (Cloudinary)
- 📧 Email notifications (SendGrid)

---

**BUY • SELL • SAVE — CaterBids.uk**
