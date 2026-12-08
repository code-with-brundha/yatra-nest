import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import {
  WELCOME_EMAIL_SUBJECT,
  buildWelcomeEmailHtml,
  buildWelcomeEmailText,
} from './emailTemplates.js';
import { getBrevoConfig, sendBrevoEmail } from './brevoClient.js';

const brevoApiKeySecret = defineSecret('BREVO_API_KEY');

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
    secrets: [brevoApiKeySecret],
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

    const brevoApiKey = (brevoApiKeySecret.value() || '').trim();
    const brevoConfig = getBrevoConfig(brevoApiKey);
    const appUrl = (process.env.APP_URL || 'https://yatranest-7e0c5.web.app').trim();

    if (!brevoConfig) {
      throw new HttpsError(
        'failed-precondition',
        'Email delivery is not configured. Set BREVO_API_KEY and EMAIL_FROM.'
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
          return { action: 'already_sent', fullName, messageId: record.resendMessageId };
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
        messageId: claimResult.messageId,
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

      const info = await sendBrevoEmail({
        apiKey: brevoConfig.apiKey,
        to: { email: recipientEmail, name: claimResult.fullName },
        subject: WELCOME_EMAIL_SUBJECT,
        html,
        text,
      });
      const deliveryId = info.messageId;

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
        messageId: deliveryId,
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
