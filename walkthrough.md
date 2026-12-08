# Security Summary

**Reviewed Files**: 48
**Issues Resolved**: 2

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Email Header Input Handling | `server/brevoEmailService.ts`, `server.ts` | 46–55, 1748–1752 | Contact form fields (`email`, `subject`, `name`) and transactional mail headers needed explicit newline stripping and strict email validation. | Medium | Fixed | Added `sanitizeHeaderValue()` and `isValidEmailAddress()` in the central Brevo service and `/api/support/contact`. |
| Service Configuration Metadata & Git Ignore Coverage | `server.ts`, `.gitignore` | 702–704 | `/api/email/status` previously exposed host/port metadata, and `.gitignore` only matched root-level `.env*`. | Low | Fixed | Restricted `/api/email/status` to boolean readiness flags only and expanded `.gitignore` to block `**/.env*`, `*.pem`, `*.key`, `*.p12`, `*serviceAccount*.json`, and `*service-account*.json`. |

> **Manual Follow-Up Note**: Local `.env` was removed and is ignored by Git (`**/.env*`), **however** if `.env` was previously uploaded to GitHub manually or committed earlier, delete `.env` from the GitHub repository and rotate any previously exposed credentials. Public Firebase Web SDK settings in `firebase-applet-config.json` are browser identifiers protected by `firestore.rules` and Authorized Domains, and can also be HTTP-referrer restricted in Google Cloud Console.

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Server-Side Secrets | `server/brevoEmailService.ts`, `server.ts`, `.env.example`, `render.yaml` | Private credentials (`GEMINI_API_KEY`, `BREVO_API_KEY`, `RAZORPAY_KEY_SECRET`) are loaded exclusively from `process.env` on the Express server and never bundled into client code or committed templates. |
| Authentication & Role Checks | `server.ts`, `firestore.rules` | Protected API routes verify Firebase ID tokens (`verifyBearerUser`), require verified emails (`email_verified === true`), and enforce owner or verified-admin checks (`isOwner`, `isAdmin`) on every read/write. |
| Payment Integrity | `server.ts` | Razorpay payments verify HMAC-SHA256 signatures using constant-time comparison (`crypto.timingSafeEqual`) and confirm order/currency/status against Razorpay's API before returning `verified: true`. |
| XSS & Export Protection | `server.ts`, `src/` | Dynamic HTML emails escape values via `escapeHtml()`, React views use declarative JSX without `dangerouslySetInnerHTML`, and CSV exports neutralize formula-prefix characters. |
| Dependency Audit (`bun audit`) | `package.json`, `bun.lock` | Audited lockfile dependencies; remaining advisories (`@grpc/grpc-js`, `glob`, `minimatch`) are indirect build/SDK sub-dependencies inside latest major Firebase/Vite/ESLint toolchains with no client runtime exposure. |

---

## PoC Verification

### 1. Email Header Injection & Invalid Email Rejection in Support Contact
| Field | Value |
|---|---|
| Issue Type | Unvalidated Email Header / Input Handling |
| Impact | Medium |
| Affected File | `server/brevoEmailService.ts`, `server.ts` |
| Test Scenario | `POST /api/support/contact` with crafted payload `{"name":"Test\r\nBcc: attacker@example.com","email":"user@example.com\r\nCc: evil@example.com","subject":"Help\nBcc: x@y.com","message":"Testing header sanitization"}` |

#### How It Was Fixed
Introduced `sanitizeHeaderValue()` and `isValidEmailAddress()` inside `server/brevoEmailService.ts` and `server.ts`, stripping all `\r` and `\n` sequences from `to`, `replyTo`, `fromName`, and `subject`, alongside regex validation on sender email addresses.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Crafted payload arrives at `POST /api/support/contact` (`server.ts`) | Request enters handler and passes rate-limit check |
| 2 | `sanitizeHeaderValue()` runs on `name`, `email`, `subject`, `phone` (`server.ts`) | Embedded `\r\n` sequences are collapsed to single spaces |
| 3 | `isValidEmailAddress(email)` runs (`server/brevoEmailService.ts`) | Crafted `email` containing spaces/`Cc:` text fails validation |
| 4 | Even for internal calls into `sendBrevoEmail()`, `sanitizeHeaderValue()` and `isValidEmailAddress()` re-run | **Handled Safely** (HTTP `400` returned; header injection blocked) |

#### Conclusion
**Fix Verified** - Multi-line email header injection strings are stripped and rejected before reaching the Brevo REST API.

---

### 2. Protected Route & Unauthenticated Payment/Email Access Checks
| Field | Value |
|---|---|
| Issue Type | Missing / Bypassed Authentication & Authorization Controls |
| Impact | High |
| Affected File | `server.ts` (`/api/email/welcome`, `/api/payments/razorpay/*`), `firestore.rules` |
| Test Scenario | Direct unauthenticated `POST /api/email/welcome` and `POST /api/payments/razorpay/order` without a Bearer token, plus customer attempts to self-approve reviews or mutate payment refund status in Firestore |

#### How It Was Fixed
Every privileged API endpoint validates the caller's Firebase ID token via `verifyBearerUser(req)` and confirms `email_verified === true` and resource ownership/admin role, while `firestore.rules` enforces default-deny (`allow read, write: if false;`) and owner/admin scoping on all collections.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unauthenticated `POST /api/email/welcome` hits `verifyBearerUser(req)` (`server.ts:709`) | Missing `Authorization: Bearer` header returns `null` -> HTTP `401` returned immediately |
| 2 | Authenticated non-owner / non-admin request hits `/api/payments/razorpay/refund` (`server.ts:1525-1547`) | Fails `isAdmin` check -> HTTP `403` returned before Razorpay API call |
| 3 | Firestore write from a customer attempting `status: 'approved'` on `/reviews/{id}` hits `firestore.rules` | Rule requires `incoming().status == 'pending'` -> `PERMISSION_DENIED` |

#### Conclusion
**Fix Verified** - Unauthenticated callers, unverified accounts, and privilege-escalation payloads are rejected consistently across both Express API routes and Firestore security rules.
