# YatraNest — Every Journey Finds Its Way

**YatraNest** is a full-stack Indian travel planning, package comparison, and booking management platform built with React, TypeScript, Tailwind CSS, Express, and Firebase. Travellers can explore curated destinations across Karnataka and India, compare transparent Standard, Premium, and Luxury tiers, submit custom enquiries, approve personalised coordinator quotes, pay securely via Razorpay, and track live itineraries from a single dashboard.

---

## Key Features

### Traveller Experience
- **Curated Destination Discovery**: Browse 18+ Indian destinations across Karnataka (Coorg, Chikmagalur, Hampi, Gokarna, Mysuru, Kabini, Badami, Udupi, Bandipur) and iconic pan-India locations (Jaipur, Alleppey, Goa, Udaipur, Varanasi, Rishikesh, Leh-Ladakh, Darjeeling, Andaman Islands) with local photography, travel guides, and interactive Google Maps views.
- **Transparent Tiered Packages**: Compare **Standard**, **Premium**, and **Luxury** itineraries with shared or private transport options, duration customisation, and seasonal highlights.
- **Enquiry & Proposal-to-Booking Flow**: Submit package enquiries or booking requests, receive custom coordinator quotes with expiry windows, approve or request revisions directly in **My Trips**, and view day-by-day confirmed itineraries.
- **Online Payments & Receipts**: Pay approved booking proposals in INR via Razorpay Checkout with server-side HMAC-SHA256 signature verification, coupon/offer discounts, and downloadable payment receipts.
- **Traveller Accounts & Engagement**:
  - Email/password authentication (with email verification) and Google Sign-In
  - Personalised welcome, booking update, payment receipt, and support emails
  - Saved destination wishlists, verified-booking reviews, seasonal offers, notifications, and support tickets
  - **Multilingual UI** (English, Kannada, Hindi) and a Gemini-powered **AI Travel Assistant** with optional WhatsApp concierge support
  - Installable **Progressive Web App (PWA)** with dynamic SEO sitemap (`/sitemap.xml`)

### Admin Operations Console (`/admin`)
- Manage destinations, states, travel packages, customer enquiries, booking proposals, custom itineraries, Razorpay refunds, offers/coupons, reviews, support tickets, and analytics with CSV export.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons, Google Maps (`@vis.gl/react-google-maps`), Vite PWA
- **Backend (`server.ts`)**: Node.js 22, Express, Brevo Transactional Email API (`server/brevoEmailService.ts`), `@google/genai`, Firebase Admin Auth verification
- **Database & Auth**: Firebase Authentication & Cloud Firestore with strict role- and ownership-based security rules (`firestore.rules`)

---

## Local Development

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` (never commit `.env` to version control) and fill in your values:
   ```bash
   cp .env.example .env
   ```

3. **Run in development**:
   ```bash
   npm run dev
   ```
   The Express server and Vite SPA run together on `http://localhost:3000`.

4. **Type-check & build for production**:
   ```bash
   npm run lint
   npm run build
   npm start
   ```

---

## Environment Variables Reference

Keep all private server credentials exclusively in your local `.env` (ignored by Git) or your hosting provider's **Environment Variables / Secrets** settings. Never commit real credentials or API secrets to GitHub.

| Variable | Visibility | Purpose |
|---|---|---|
| `NODE_ENV` | Server | `production` in deployed environments |
| `APP_URL` / `VITE_APP_URL` | Server / Build | Public HTTPS URL of your deployed app |
| `GEMINI_API_KEY` | Server only | Powers `/api/ai/travel-assistant` |
| `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME` | Server only | Brevo REST API (`https://api.brevo.com/v3/smtp/email`) transactional email dispatch |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Server only | Razorpay order creation, payment verification, and refunds |
| `VITE_GOOGLE_MAPS_API_KEY` | Browser (scoped) | Interactive destination maps (restrict by HTTP referrer in Google Cloud) |
| `VITE_WHATSAPP_BUSINESS_PHONE` | Browser (optional) | Optional WhatsApp concierge quick link (`91XXXXXXXXXX`) |

---

## Deployment Notes (Render + Firebase)

- **`render.yaml` & `.node-version`**: Preconfigured for Node 22 (`npm install && npm run build`, start `npm start`, health check `/api/health`).
- **Firebase Authorized Domains**: Add your deployed domain (e.g. `your-app.onrender.com`) under **Firebase Console -> Authentication -> Settings -> Authorized domains**.
- **Catalog Seeding & Admin Access**: Grant admin access by setting `role: "admin"` on your verified user document in Cloud Firestore (`users/<uid>`), then visit `/admin/destinations` to seed Karnataka and Pan-India destinations.
- **Transactional Emails (Brevo)**: Set `BREVO_API_KEY`, a verified `EMAIL_FROM`, and `EMAIL_FROM_NAME=YatraNest` in Render's Environment settings. All welcome, enquiry, booking, payment, and support emails use HTTPS port `443` via Brevo's API (`/api/email/status`, plus admin-only verification via `POST /api/admin/email/test`).
