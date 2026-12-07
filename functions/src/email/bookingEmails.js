import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import nodemailer from 'nodemailer';
import { Resend } from 'resend';

const emailPassSecret = defineSecret('EMAIL_PASS');
const resendApiKeySecret = defineSecret('RESEND_API_KEY');

const adminApp = getApps().length ? getApp() : initializeApp();

function getDb() {
  const dbId =
    process.env.FIRESTORE_DATABASE_ID ||
    'ai-studio-yatranest-ba8ee416-cb91-48ab-9ca8-360c13eec886';
  return dbId && dbId !== '(default)'
    ? getFirestore(adminApp, dbId)
    : getFirestore(adminApp);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ADMIN_ONLY_EVENTS = new Set([
  'under_review',
  'proposal_sent',
  'proposal_revised',
  'booking_confirmed',
  'booking_rejected',
  'cancellation_approved',
  'cancellation_rejected',
  'itinerary_updated',
]);

const ADMIN_RECIPIENT_EVENTS = new Set([
  'booking_received_admin',
  'changes_requested',
  'proposal_accepted',
  'proposal_declined',
  'cancellation_requested',
]);

function buildEventContent({
  eventType,
  customerName,
  bookingReference,
  packageName,
  destinationName,
  statusLabel,
  summaryText,
  nextSteps,
  ctaLabel,
  ctaUrl,
}) {
  const titles = {
    booking_submitted: `Booking Request Received (${bookingReference})`,
    booking_received_admin: `[Admin Alert] New Booking Request (${bookingReference})`,
    under_review: `Booking Under Coordinator Review (${bookingReference})`,
    proposal_sent: `Your Custom Quote & Proposal Is Ready (${bookingReference})`,
    proposal_revised: `Revised Proposal Sent (${bookingReference})`,
    changes_requested: `[Customer Changes] ${bookingReference} – ${packageName}`,
    proposal_accepted: `[Proposal Accepted] ${bookingReference} – Ready for Final Confirmation`,
    proposal_declined: `[Proposal Declined] ${bookingReference} – Follow-up Required`,
    booking_confirmed: `Booking Confirmed! (${bookingReference})`,
    booking_rejected: `Booking Request Update (${bookingReference})`,
    cancellation_requested: `[Cancellation Request] ${bookingReference}`,
    cancellation_approved: `Cancellation Approved (${bookingReference})`,
    cancellation_rejected: `Cancellation Request Reviewed (${bookingReference})`,
    itinerary_updated: `Your Trip Itinerary Has Been Updated (${bookingReference})`,
  };

  const subject = titles[eventType] || `YatraNest Booking Update (${bookingReference})`;

  const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:24px 12px;background-color:#FFF9EF;font-family:Arial,Helvetica,sans-serif;color:#252B29;">
    <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5DCCD;">
      <tr>
        <td style="background:#174C3C;padding:28px 30px;color:#FFF9EF;">
          <p style="margin:0 0 6px 0;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#E98B32;font-weight:700;">
            YatraNest · Booking Notification
          </p>
          <h1 style="margin:0;font-family:Georgia,serif;font-size:22px;color:#FFF9EF;">
            ${escapeHtml(subject)}
          </h1>
        </td>
      </tr>
      <tr>
        <td style="height:4px;background-color:#E98B32;font-size:0;line-height:0;">&nbsp;</td>
      </tr>
      <tr>
        <td style="padding:28px 30px;font-size:14px;line-height:1.65;">
          <p style="margin:0 0 14px 0;">Hello ${escapeHtml(customerName)},</p>
          <div style="background:#FFF9EF;border:1px solid #E7DEC9;border-radius:12px;padding:16px 18px;margin-bottom:18px;">
            <p style="margin:0 0 6px 0;"><strong>Booking Reference:</strong> ${escapeHtml(bookingReference)}</p>
            <p style="margin:0 0 6px 0;"><strong>Package:</strong> ${escapeHtml(packageName)}</p>
            <p style="margin:0 0 6px 0;"><strong>Destination:</strong> ${escapeHtml(destinationName)}</p>
            <p style="margin:0;"><strong>Current Status:</strong> ${escapeHtml(statusLabel)}</p>
          </div>
          ${summaryText ? `<p style="margin:0 0 14px 0;">${escapeHtml(summaryText)}</p>` : ''}
          ${nextSteps ? `<p style="margin:0 0 20px 0;color:#525B58;"><strong>Next Steps:</strong> ${escapeHtml(nextSteps)}</p>` : ''}
          <a href="${escapeHtml(ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;background:#E98B32;color:#252B29;font-weight:700;text-decoration:none;border-radius:8px;">
            ${escapeHtml(ctaLabel)}
          </a>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = `Hello ${customerName},\n\nBooking Reference: ${bookingReference}\nPackage: ${packageName}\nDestination: ${destinationName}\nStatus: ${statusLabel}\n\n${summaryText || ''}\n\nNext Steps: ${nextSteps || ''}\n\nView details: ${ctaUrl}\n\nTeam YatraNest`;

  return { subject, html, text };
}

export const sendBookingNotificationEmail = onCall(
  {
    region: 'us-central1',
    secrets: [emailPassSecret, resendApiKeySecret],
    cors: true,
  },
  async (request) => {
    if (!request.auth || request.auth.token.email_verified !== true) {
      throw new HttpsError('unauthenticated', 'Verified authentication is required.');
    }

    const data = request.data || {};
    const bookingId = String(data.bookingId || '').trim();
    const eventType = String(data.eventType || '').trim();
    const idempotencyKey = String(data.idempotencyKey || '').trim();
    const forceRetry = Boolean(data.forceRetry);

    if (!bookingId || !eventType || !idempotencyKey) {
      throw new HttpsError('invalid-argument', 'Missing bookingId, eventType, or idempotencyKey.');
    }

    const db = getDb();
    const uid = request.auth.uid;

    const [bookingSnap, adminSnap, userSnap] = await Promise.all([
      db.collection('bookings').doc(bookingId).get(),
      db.collection('admins').doc(uid).get(),
      db.collection('users').doc(uid).get(),
    ]);

    if (!bookingSnap.exists) {
      throw new HttpsError('not-found', 'Booking not found.');
    }

    const booking = bookingSnap.data();
    const isAdmin =
      adminSnap.exists || (userSnap.exists && userSnap.data()?.role === 'admin');
    const isOwner = booking.userId === uid;

    if (!isOwner && !isAdmin) {
      throw new HttpsError('permission-denied', 'Not authorised for this booking.');
    }

    if (ADMIN_ONLY_EVENTS.has(eventType) && !isAdmin) {
      throw new HttpsError('permission-denied', 'Administrator privileges required.');
    }

    const safeLogId = idempotencyKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    const logRef = db.collection('bookingEmailLogs').doc(safeLogId);
    const existingLog = await logRef.get();

    if (existingLog.exists && existingLog.data()?.status === 'sent' && !forceRetry) {
      return {
        delivered: false,
        alreadySent: true,
        status: 'sent',
        attempts: existingLog.data().attempts || 1,
        messageId: existingLog.data().messageId || '',
        recipientEmail: existingLog.data().recipientEmail || '',
      };
    }

    const smtpHost = (process.env.EMAIL_HOST || '').trim();
    const smtpUser = (process.env.EMAIL_USER || '').trim();
    const smtpPort = Number(process.env.EMAIL_PORT || 465);
    const rawSmtpPass = (emailPassSecret.value() || '').trim();
    const smtpPass = smtpHost.includes('gmail.com')
      ? rawSmtpPass.replace(/\s+/g, '')
      : rawSmtpPass;

    const resendApiKey = resendApiKeySecret.value();
    const senderAddress = (process.env.MAIL_FROM_ADDRESS || '').trim();
    const appUrl = (process.env.APP_URL || 'https://yatranest-7e0c5.web.app').replace(/\/$/, '');

    const useSmtp = Boolean(smtpHost && smtpUser && smtpPass);
    const useResend = Boolean(resendApiKey && senderAddress);

    if (!useSmtp && !useResend) {
      throw new HttpsError('failed-precondition', 'Email service is not configured.');
    }

    const isToAdmin = ADMIN_RECIPIENT_EVENTS.has(eventType);
    const recipientEmail = isToAdmin ? smtpUser || senderAddress : booking.customerEmail;

    const ctaUrl = isToAdmin
      ? `${appUrl}/admin/bookings/${bookingId}`
      : `${appUrl}/my-trips/${bookingId}`;

    const content = buildEventContent({
      eventType,
      customerName: isToAdmin ? 'YatraNest Coordinator' : booking.customerName,
      bookingReference: booking.bookingReference,
      packageName: booking.packageName,
      destinationName: booking.destinationName,
      statusLabel: String(data.statusLabel || booking.status),
      summaryText: String(data.summaryText || ''),
      nextSteps: String(data.nextSteps || ''),
      ctaLabel: isToAdmin ? 'Open Admin Booking Console' : 'View Booking Details',
      ctaUrl,
    });

    const attempts = (existingLog.exists ? Number(existingLog.data()?.attempts) || 0 : 0) + 1;

    try {
      let messageId = 'delivered';
      if (useSmtp) {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: Number.isFinite(smtpPort) && smtpPort > 0 ? smtpPort : 465,
          secure: smtpPort === 465,
          auth: { user: smtpUser, pass: smtpPass },
        });
        const info = await transporter.sendMail({
          from: `YatraNest <${smtpUser}>`,
          to: recipientEmail,
          subject: content.subject,
          html: content.html,
          text: content.text,
        });
        messageId = info.messageId || 'smtp-delivered';
      } else {
        const resend = new Resend(resendApiKey);
        const { data: resData, error } = await resend.emails.send({
          from: senderAddress,
          to: [recipientEmail],
          subject: content.subject,
          html: content.html,
          text: content.text,
        });
        if (error) throw new Error(error.message || 'Resend failed');
        messageId = resData?.id || 'delivered';
      }

      await logRef.set(
        {
          logId: safeLogId,
          bookingId,
          bookingReference: booking.bookingReference,
          userId: booking.userId,
          eventType,
          idempotencyKey,
          recipientEmail,
          status: 'sent',
          attempts,
          messageId,
          errorMessage: '',
          createdAt: existingLog.exists
            ? existingLog.data().createdAt
            : FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      return {
        delivered: true,
        alreadySent: false,
        status: 'sent',
        attempts,
        messageId,
        recipientEmail,
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message.slice(0, 480) : 'Email delivery failed';

      await logRef.set(
        {
          logId: safeLogId,
          bookingId,
          bookingReference: booking.bookingReference,
          userId: booking.userId,
          eventType,
          idempotencyKey,
          recipientEmail,
          status: 'failed',
          attempts,
          messageId: '',
          errorMessage,
          createdAt: existingLog.exists
            ? existingLog.data().createdAt
            : FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      return {
        delivered: false,
        alreadySent: false,
        status: 'failed',
        attempts,
        errorMessage,
        recipientEmail,
      };
    }
  }
);
