# YatraNest — Git & Render Deployment Guide

## 1. Push Code to GitHub
Run these commands from the project root directory (`.env*` files are ignored via `.gitignore` so no secrets are committed):

```bash
git init
git add .
git commit -m "YatraNest full-stack release with Pan-India destinations and Render blueprint"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
git push -u origin main
```

---

## 2. Deploy on Render
This repository includes `render.yaml` and `.node-version` (`22.23.5`).

1. Sign in to [Render](https://dashboard.render.com/) and click **New + -> Blueprint** (or **New + -> Web Service**).
2. Connect your GitHub repository. Render will automatically detect:
   - **Runtime:** Node (`>=22.18.0` via `.node-version` & `package.json`)
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start` (`node server.ts`)
   - **Health Check Path:** `/api/health`
3. Add these **Environment Variables** in Render (**Service -> Environment**):
   - `NODE_ENV` = `production`
   - `APP_URL` = `https://<your-render-service>.onrender.com`
   - `VITE_APP_URL` = `https://<your-render-service>.onrender.com` *(used at Vite build time)*
   - `EMAIL_HOST` = `smtp.gmail.com`
   - `EMAIL_PORT` = `465`
   - `EMAIL_USER` = `your-gmail-address@gmail.com`
   - `EMAIL_PASS` = `your-gmail-app-password`
   - `GEMINI_API_KEY` = `your-gemini-api-key`
   - `RAZORPAY_KEY_ID` = `your-razorpay-key-id` *(optional until enabling live payments)*
   - `RAZORPAY_KEY_SECRET` = `your-razorpay-key-secret`
   - `VITE_GOOGLE_MAPS_API_KEY` = `your-google-maps-api-key` *(optional for interactive maps)*
   - `VITE_WHATSAPP_BUSINESS_PHONE` = `9198XXXXXXXX` *(optional WhatsApp concierge link)*
4. Click **Manual Deploy -> Clear build cache & deploy** so Vite bundles all `VITE_*` variables cleanly.

---

## 3. Firebase Post-Deploy Checklist
1. Open [Firebase Console](https://console.firebase.google.com/) -> **Authentication -> Settings -> Authorized domains** and add `<your-render-service>.onrender.com`.
2. In your live deployed app, log in as Admin (`/admin/destinations`) and click **Seed Karnataka** and **Seed Pan-India Places (+12)** to populate all 18 Indian destinations into Cloud Firestore without overwriting existing records.
