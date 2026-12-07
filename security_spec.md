# YatraNest Firestore Security Specification (Phases 1–5)

## 1. Data Invariants
1. A `/users/{userId}` document may only be created by the authenticated owner (`request.auth.uid == userId`), with `role == 'customer'`, `welcomeEmailStatus == 'pending'`, and server timestamps (`request.time`).
2. A customer may never escalate their `role` to `'admin'`, alter `welcomeEmailStatus`, alter `uid`, or spoof `emailVerified: true` without a verified Firebase Authentication JWT claim (`request.auth.token.email_verified == true`).
3. `/welcomeEmails/{userId}` delivery records are strictly server-only (`allow write: if false;`) and readable only by verified administrators (`isAdmin()`).
4. `/admins/{adminId}` documents are strictly server/console-managed (`allow write: if false;`).
5. `/states/{stateId}` and `/cities/{cityId}` are publicly readable ONLY when `isActive == true`. Verified administrators (`isAdmin()`) may read all records and write validated state/city records.
6. `/destinations/{destinationId}` is publicly readable ONLY when `isPublished == true`. Unpublished draft destinations are strictly hidden from unauthenticated users and ordinary customers (`isAdmin()` required).
7. Destination and package cover/gallery image fields store validated local static asset paths (under `/images/destinations/...`) without requiring Firebase Storage.
8. `/packages/{packageId}` is publicly readable ONLY when `isPublished == true` (and `availability.isAvailable == true` for public discovery; unpublished packages are never readable by public/customers). Only verified administrators (`isAdmin()`) may create, update, or delete packages, and every package must reference an existing `/destinations/{destinationId}` document.
9. `/packageEnquiries/{enquiryId}` documents contain customer PII and may ONLY be created by an email-verified authenticated user (`isEmailVerified()`) with `userId == request.auth.uid`, `status == 'pending'`, empty `adminNotes` and `adminResponse`, referencing an existing published AND available package (`isPublished == true && availability.isAvailable == true`), and respecting `travellersCount <= maxTravellers`.
10. Customers may ONLY read (`get` / `list`) their own `/packageEnquiries` records (`existing().userId == request.auth.uid`), and may NEVER modify `status`, `adminNotes`, `adminResponse`, or any enquiry document after creation. Only verified administrators (`isAdmin()`) may review, update status/notes/responses, or delete enquiries.
11. `/bookingCounters/{counterId}` enforces monotonic sequence increments (`lastNumber == existing().lastNumber + 1`) so `/bookings/{bookingId}` references (`YN-BKG-2026-XXXXX`) are generated transaction-safely with `getAfter` atomicity guarantees.
12. `/bookings/{bookingId}` may ONLY be created by an email-verified user (`isEmailVerified()`) for their own UID (`userId == request.auth.uid`), strictly starting in `status == 'pending'`, `customerApprovalStatus == 'not_applicable'`, `finalQuotedAmount == null`, `customerApprovedAmount == null`, `proposalVersion == 0`, `activeProposal == null`, empty `adminNotes == ''`, referencing an existing published and available package (`isPublished == true && availability.isAvailable == true`) within `maxTravellers`.
13. Customers may ONLY read (`get` / `list`) their own `/bookings` documents (`existing().userId == request.auth.uid`) and may ONLY perform constrained action-based updates:
    - Accept the active proposal matching `existing().proposalVersion` ONLY when `existing().activeProposal.expiresAtMs > request.time.toMillis()`, setting `customerApprovedAmount == existing().activeProposal.totalAmount` without confirming the booking (`status` cannot transition to `'confirmed'` by a customer).
    - Request changes or decline the active pending proposal with a valid reason.
    - Submit a cancellation request (`status == 'cancellation_requested'`) with `requestedByUid == request.auth.uid` and `adminDecision == 'pending'`.
    - Transition an expired proposal (`expiresAtMs <= request.time.toMillis()`) to `status == 'expired'`.
14. Internal admin notes for bookings are stored exclusively in `/bookingAdminNotes/{bookingId}` (`allow read, write: if isAdmin()`), mathematically isolating internal notes from customers.
15. `/itineraries/{itineraryId}` may ONLY be created, updated, or deleted by verified administrators (`isAdmin()`) and read by the booking owner (`get(/bookings/$(bookingId)).data.userId == request.auth.uid`) or administrators.
16. `/bookingEmailLogs/{logId}` records transactional email attempts and may only be read or created by the booking owner or verified administrators.

## 2. Adversarial "Dirty Dozen+" Payloads (All Must Result in PERMISSION_DENIED)
1. Unauthenticated read of `/users/user_1`, `/bookings/bkg_1`, or `/itineraries/bkg_1`.
2. Customer A reading Customer B's `/users/user_2`, `/bookings/bkg_2`, or `/itineraries/bkg_2`.
3. Customer listing `/users`, `/bookings`, `/bookingAdminNotes`, or `/packageEnquiries` without matching `userId`.
4. Customer creating `/users/user_1` with `role: "admin"` or `welcomeEmailStatus: "sent"`.
5. Email/password unverified user creating `/bookings/{id}` or `/packageEnquiries/{id}` while `request.auth.token.email_verified == false`.
6. Customer updating `/users/user_1` with a shadow field `{ isVerified: true }` or changing `role` to `'admin'`.
7. Customer writing to `/admins/user_1` or `/welcomeEmails/user_1`.
8. Customer creating `/bookings/{id}` with `status: "confirmed"`, `finalQuotedAmount: 1`, or `userId: "other_user"`.
9. Customer creating `/bookings/{id}` targeting an unavailable or unpublished package, or exceeding `maxTravellers`.
10. Customer updating `/bookings/{id}` to directly set `status: "confirmed"`, `finalQuotedAmount: 100`, `confirmedAt: request.time`, or `itineraryId: "hack"`.
11. Customer updating `/bookings/{id}` to approve an expired proposal (`expiresAtMs <= request.time.toMillis()`) or a mismatched/outdated `proposalVersion`.
12. Customer reading or writing `/bookingAdminNotes/{bookingId}` to view or tamper with internal admin notes.
13. Customer creating, updating, or deleting `/itineraries/{itineraryId}`.
14. Customer reading `/bookingEmailLogs/{logId}` belonging to another customer.

## 3. Phase 6 Data Invariants (Payments, Reviews, Offers, Notifications, Support, Wishlists)
17. `/payments/{paymentId}` contains financial transaction records (`razorpayOrderId`, `razorpayPaymentId`, `amountInr`, `refundId`, `status`) and may only be read by the booking owner (`existing().userId == request.auth.uid`) or verified administrators (`isAdmin()`). Customers can only create an initial `'paid'` record referencing their own existing booking and may never modify refund fields or delete payments; only administrators may update refund state/amounts.
18. `/reviews/{reviewId}` excludes customer email/phone PII. Public reads are restricted strictly to `status == 'approved'`. New reviews MUST be created by an email-verified user with `status == 'pending'`, referencing a `confirmed` booking owned by `request.auth.uid`. Non-admins can never self-approve (`status == 'approved'`).
19. `/offers/{offerId}` is publicly readable only when `isActive == true`, and writable strictly by `isAdmin()`.
20. `/notifications/{notificationId}` and `/notificationPreferences/{userId}` are strictly scoped to `request.auth.uid` (or `isAdmin()`). Customers may only toggle `isRead` on their own notifications.
21. `/supportTickets/{ticketId}` documents contain customer email PII and are strictly readable only by the ticket owner (`existing().userId == request.auth.uid`) or `isAdmin()`. Customers may only create tickets starting in `status == 'open'` with empty `adminResponse`; only `isAdmin()` may update responses or close tickets.
22. `/wishlists/{wishlistId}` items are strictly readable and creatable/deletable only by their verified owner (`userId == request.auth.uid`).

## 4. Phase 6 Adversarial Payloads (Must Result in PERMISSION_DENIED)
15. Customer creating `/reviews/{id}` with `status: 'approved'` directly, or referencing another customer's `bookingId`, or updating an existing review to `status: 'approved'`.
16. Customer creating, updating, or deleting `/offers/{id}` to grant themselves a 100% coupon code.
17. Customer reading another customer's `/payments/{id}`, `/notifications/{id}`, `/notificationPreferences/{uid}`, `/supportTickets/{id}`, or `/wishlists/{id}`.
18. Customer updating `/payments/{id}` to alter `refundAmountInr` or `status`.
19. Customer updating `/supportTickets/{id}` to write `adminResponse` or `status: 'resolved'`.

