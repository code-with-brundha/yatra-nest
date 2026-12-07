import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import {
  WELCOME_EMAIL_SUBJECT,
  buildWelcomeEmailHtml,
  buildWelcomeEmailText,
} from './emailTemplates.js';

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

const PROCESSING_LOCK_MS = 2 * 60 * 1000;

export const sendWelcomeEmail = onCall(
  {
    region: 'us-central1',
    secrets: [emailPassSecret, resendApiKeySecret],
    cors: true,
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError(
        'unauthenticated',
        'Authentication is required before sending a welcome email.'
      );
    }

    const uid = request.auth.uid;

    if (request.auth.token.email_verified !== true) {
      throw new HttpsError(
        'failed-precondition',
        'Your email address must be verified before receiving the welcome email.'
      );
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
    const appUrl = (process.env.APP_URL || 'https://yatranest-7e0c5.web.app').trim();

    const useSmtp = Boolean(smtpHost && smtpUser && smtpPass);
    const useResend = Boolean(resendApiKey && senderAddress);

    if (!useSmtp && !useResend) {
      throw new HttpsError(
        'failed-precondition',
        'Email delivery is not configured. Set SMTP (EMAIL_HOST, EMAIL_USER, EMAIL_PASS) or Resend credentials.'
      );
    }

    const db = getDb();
    const userRef = db.collection('users').doc(uid);
    const welcomeRecordRef = db.collection('welcomeEmails').doc(uid);

    const authUser = await getAuth(adminApp).getUser(uid);
    if (!authUser.emailVerified || !authUser.email) {
      throw new HttpsError(
        'failed-precondition',
        'Firebase Auth does not report a verified email address for this user.'
      );
    }

    const recipientEmail = authUser.email;

    const claimResult = await db.runTransaction(async (tx) => {
      const [userSnap, welcomeSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(welcomeRecordRef),
      ]);

      const userData = userSnap.exists ? userSnap.data() : null;
      const fullName =
        userData?.fullName || authUser.displayName || 'Traveller';

      if (welcomeSnap.exists) {
        const record = welcomeSnap.data();
        if (record.status === 'sent') {
          return { action: 'already_sent', fullName, resendMessageId: record.resendMessageId };
        }

        if (record.status === 'processing' && record.claimedAt instanceof Timestamp) {
          const ageMs = Date.now() - record.claimedAt.toMillis();
          if (ageMs < PROCESSING_LOCK_MS) {
            return { action: 'in_progress', fullName };
          }
        }

        tx.update(welcomeRecordRef, {
          email: recipientEmail,
          status: 'processing',
          attempts: (Number(record.attempts) || 0) + 1,
          claimedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        return { action: 'send', fullName };
      }

      tx.set(welcomeRecordRef, {
        uid,
        email: recipientEmail,
        status: 'processing',
        attempts: 1,
        claimedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      return { action: 'send', fullName };
    });

    if (claimResult.action === 'already_sent') {
      return {
        delivered: false,
        alreadySent: true,
        status: 'already_sent',
        message: 'Welcome email was already delivered to your verified email address.',
        resendMessageId: claimResult.resendMessageId,
      };
    }

    if (claimResult.action === 'in_progress') {
      return {
        delivered: false,
        alreadySent: false,
        status: 'failed',
        message: 'Welcome email delivery is already in progress. Please check back shortly.',
      };
    }

    try {
      const html = buildWelcomeEmailHtml({
        fullName: claimResult.fullName,
        appUrl,
      });
      const text = buildWelcomeEmailText({
        fullName: claimResult.fullName,
        appUrl,
      });

      let deliveryId = 'delivered';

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
          subject: WELCOME_EMAIL_SUBJECT,
          html,
          text,
        });
        deliveryId = info.messageId || 'smtp-delivered';
      } else {
        const resend = new Resend(resendApiKey);
        const { data, error } = await resend.emails.send({
          from: senderAddress,
          to: [recipientEmail],
          subject: WELCOME_EMAIL_SUBJECT,
          html,
          text,
        });
        if (error) {
          throw new Error(error.message || 'Resend API returned an error.');
        }
        deliveryId = data?.id || 'delivered';
      }

      await Promise.all([
        welcomeRecordRef.update({
          status: 'sent',
          resendMessageId: deliveryId,
          errorMessage: FieldValue.delete(),
          sentAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        }),
        userRef.set(
          {
            uid,
            email: recipientEmail,
            fullName: claimResult.fullName,
            emailVerified: true,
            accountStatus: 'active',
            welcomeEmailStatus: 'sent',
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        ),
      ]);

      return {
        delivered: true,
        alreadySent: false,
        status: 'sent',
        message: `Your personalised welcome email has been sent to ${recipientEmail}.`,
        resendMessageId: deliveryId,
      };
    } catch (sendError) {
      const safeErrorMsg =
        sendError instanceof Error
          ? sendError.message.slice(0, 480)
          : 'Unknown email delivery error';

      console.error('Welcome email delivery failed for uid:', uid, safeErrorMsg);

      await Promise.all([
        welcomeRecordRef.update({
          status: 'failed',
          errorMessage: safeErrorMsg,
          updatedAt: FieldValue.serverTimestamp(),
        }),
        userRef.set(
          {
            welcomeEmailStatus: 'failed',
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        ),
      ]);

      throw new HttpsError(
        'internal',
        `Welcome email delivery failed: ${safeErrorMsg}`
      );
    }
  }
);
