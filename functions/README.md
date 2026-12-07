# YatraNest Cloud Functions & Email Setup (Gmail SMTP / Resend)

## 1. Email Provider Configuration
`welcomeEmail.js` supports **SMTP (recommended, e.g. Gmail App Password)** first and falls back to **Resend** if SMTP variables are not set.

Create `functions/.env` (based on `functions/.env.example`):
```env
EMAIL_HOST="smtp.gmail.com"
EMAIL_PORT="465"
EMAIL_USER="your-sender@gmail.com"
APP_URL="https://your-production-domain.com"
FIRESTORE_DATABASE_ID="ai-studio-yatranest-ba8ee416-cb91-48ab-9ca8-360c13eec886"
```

## 2. Set Firebase Functions Secret & Deploy
For SMTP:
```bash
cd functions
npm install
cd ..
firebase use yatranest-7e0c5
firebase functions:secrets:set EMAIL_PASS
firebase deploy --only functions,firestore:rules
```

Or if using Resend instead:
```bash
firebase functions:secrets:set RESEND_API_KEY
firebase deploy --only functions,firestore:rules
```
