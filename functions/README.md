# YatraNest Cloud Functions & Email Setup (Brevo API)

## 1. Email Provider Configuration
Both `welcomeEmail.js` and `bookingEmails.js` dispatch transactional emails via the **Brevo REST API** (`https://api.brevo.com/v3/smtp/email`).

Create `functions/.env` (based on `functions/.env.example`):
```env
EMAIL_FROM="verified-sender@yourdomain.com"
EMAIL_FROM_NAME="YatraNest"
APP_URL="https://your-production-domain.com"
FIRESTORE_DATABASE_ID="ai-studio-yatranest-ba8ee416-cb91-48ab-9ca8-360c13eec886"
```

## 2. Set Firebase Functions Secret & Deploy
```bash
cd functions
npm install
cd ..
firebase use yatranest-7e0c5
firebase functions:secrets:set BREVO_API_KEY
firebase deploy --only functions,firestore:rules
```
