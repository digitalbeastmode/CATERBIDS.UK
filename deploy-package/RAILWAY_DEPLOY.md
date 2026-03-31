# CaterBids Railway deploy notes

## Locked runtime
- Node: 20.x
- npm legacy peer deps enabled via `.npmrc`

## Files added for deploy
- `.npmrc`
- `.nvmrc`
- `railway.json`

## Important env vars to set in Railway
- PORT (Railway will inject this)
- NODE_ENV=production
- BASE_URL=https://<your-domain>
- SESSION_SECRET=<strong-random-secret>
- GOOGLE_CLIENT_ID
- GOOGLE_CLIENT_SECRET
- FACEBOOK_APP_ID
- FACEBOOK_APP_SECRET
- STRIPE_SECRET_KEY
- STRIPE_WEBHOOK_SECRET
- SENDGRID_API_KEY
- CLOUDINARY_URL or related Cloudinary vars if used
- ANTHROPIC_API_KEY if AI routes are used

## Notes
- SQLite is simple for MVP use, but make sure the app has write access to its database path.
- Rotate any real secrets found in the old `.env` before production.
- Current local install failure was caused by Node 25, not Railway itself.
