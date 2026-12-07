# YatraNest Security Walkthrough (Phases 1–6)

## Security Summary
- **Authentication & Verification Gate**: Customer writes across bookings, enquiries, payments, reviews, support tickets, and wishlists require an email-verified Firebase Authentication token (`request.auth.token.email_verified == true`). Administrative actions require a verified admin identity backed by custom claims or trusted `/admins/{uid}` / `/users/{uid}` role documents.
- **PII & Financial Data Isolation**:
  - Customer bookings (`/bookings/{bookingId}`), payment records (`/payments/{paymentId}`), support tickets (`/supportTickets/{ticketId}`), notifications (`/notifications/{notificationId}`), notification preferences (`/notificationPreferences/{userId}`), and wishlists (`/wishlists/{wishlistId}`) enforce strict ownership scoping (`existing().userId == request.auth.uid || isAdmin()`).
  - Internal admin notes (`/bookingAdminNotes/{bookingId}`) remain mathematically isolated to verified admins only.
  - Public reads on `/reviews/{reviewId}` and `/offers/{offerId}` are restricted strictly to `status == 'approved'` and `isActive == true` respectively, and review documents do not store customer email or phone PII.
- **Immutable Ledger & State Integrity**:
  - `/payments/{paymentId}` forbids client deletion (`allow delete: if false;`), prevents non-admins from mutating `status` or refund fields, and requires server-side HMAC-SHA256 verification before Razorpay payments are recorded.
  - `/reviews/{reviewId}` enforces `status == 'pending'` at creation and confirms via `get()` that the referenced `bookingId` belongs to `request.auth.uid` and has `status == 'confirmed'`. Only admins can approve or reject reviews.
- **Server-Side Secrets & Honest Architecture**:
  - `RAZORPAY_KEY_SECRET`, `GEMINI_API_KEY`, and `EMAIL_PASS` remain strictly server-side in `server.ts`. No API key input UI exists in the browser.
  - Because Google-hosted Starter Tier projects return IAM `7 PERMISSION_DENIED` on `firebase-admin/firestore`, `server.ts` verifies caller identity with `getAuth(adminApp).verifyIdToken()` and reads/validates caller-scoped Firestore documents via Firestore REST using the caller's own Firebase JWT so Firestore security rules remain enforced end-to-end.
- **Formula Injection & XSS Protection**:
  - Admin CSV exports escape cells starting with `=`, `+`, `-`, `@`, tab, or carriage return (`'`).
  - Transactional HTML emails escape all dynamic values with `escapeHtml()`, and React templates use safe declarative JSX bindings without `dangerouslySetInnerHTML`.

## PoC Verification
- **Firestore Security Rules Static Audit**: Verified `firestore.rules` with `npx eslint firestore.rules` (`@firebase/eslint-plugin-security-rules`) and deployed rules to `yatranest-7e0c5`.
- **Adversarial Rule Coverage (`security_spec.md` #1–#19)**:
  - Unauthenticated or cross-customer reads on `/payments/{id}`, `/supportTickets/{id}`, `/notifications/{id}`, and `/wishlists/{id}` are denied (`PERMISSION_DENIED`).
  - Self-approval on `/reviews/{id}` (`status: 'approved'` or updating another user's review) and unverified or unconfirmed-booking reviews are denied (`PERMISSION_DENIED`).
  - Client creation or mutation of `/offers/{id}` and customer modification of `refundAmountInr` / `refundId` on `/payments/{id}` are denied (`PERMISSION_DENIED`).
- **API Authorization Checks**:
  - `GET /api/payments/config` exposes only `{ configured: boolean }` without leaking secrets.
  - `POST /api/payments/razorpay/order`, `POST /api/payments/razorpay/verify`, and `POST /api/payments/razorpay/refund` reject missing/invalid Bearer tokens with `HTTP 401`, cross-owner/non-admin callers with `HTTP 403`, and missing Razorpay server credentials with `HTTP 503` (never fabricating payment success).
  - `POST /api/ai/travel-assistant` applies per-IP rate limiting and returns `HTTP 503` if `GEMINI_API_KEY` is unconfigured.
