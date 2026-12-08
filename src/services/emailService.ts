import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, CLOUD_FUNCTIONS, db, FIRESTORE_COLLECTIONS, functions } from './firebase';
import { BookingEmailEventType } from '../types/travel';
import { clampText } from '../utils/slug';

export interface WelcomeEmailResponse {
  delivered: boolean;
  alreadySent: boolean;
  status: 'sent' | 'already_sent' | 'failed' | 'unconfigured';
  message: string;
  messageId?: string;
  resendMessageId?: string;
}

export interface EnquiryConfirmationEmailPayload {
  referenceCode: string;
  packageName: string;
  destinationName: string;
  stateName: string;
  preferredTravelDate: string;
  preferredDuration: string;
  transportPreference: string;
  travellersCount: number;
  displayedEstimateSummary: string;
  customerName: string;
}

const WELCOME_SENT_PREFIX = 'yatranest_welcome_sent_';

export function hasLocalWelcomeEmailSent(uid: string): boolean {
  if (!uid || typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(`${WELCOME_SENT_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

export function markLocalWelcomeEmailSent(uid: string): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${WELCOME_SENT_PREFIX}${uid}`, '1');
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

const inFlightWelcomeRequests = new Map<string, Promise<WelcomeEmailResponse>>();

export async function triggerWelcomeEmail(options?: {
  forceRetry?: boolean;
}): Promise<WelcomeEmailResponse> {
  const user = auth.currentUser;
  if (!user) {
    return {
      delivered: false,
      alreadySent: false,
      status: 'failed',
      message: 'Please sign in before requesting a welcome email.',
    };
  }

  const existingPromise = inFlightWelcomeRequests.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async (): Promise<WelcomeEmailResponse> => {
    let serverFallbackReason: string | null = null;

    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/email/welcome', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          fullName: user.displayName || '',
          forceRetry: Boolean(options?.forceRetry),
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await res.json()) as WelcomeEmailResponse;
        if (res.ok && (data.delivered || data.alreadySent)) {
          markLocalWelcomeEmailSent(user.uid);
          return data;
        }
        if (res.status !== 404) {
          return data;
        }
        serverFallbackReason = data.message || null;
      }
    } catch {
      // Express API unreachable (e.g. static hosting); fall back to Cloud Functions below
    }

    try {
      const callable = httpsCallable<Record<string, never>, WelcomeEmailResponse>(
        functions,
        CLOUD_FUNCTIONS.SEND_WELCOME_EMAIL
      );
      const response = await callable({});
      if (response.data.delivered || response.data.alreadySent) {
        markLocalWelcomeEmailSent(user.uid);
      }
      return response.data;
    } catch (error: unknown) {
      const err = error as { code?: string; message?: string };
      const code = err?.code || '';
      const rawMsg = err?.message || 'Unable to reach welcome email service.';

      if (
        code === 'functions/not-found' ||
        code === 'functions/unavailable' ||
        rawMsg.toLowerCase().includes('failed to fetch') ||
        rawMsg.toLowerCase().includes('cors')
      ) {
        return {
          delivered: false,
          alreadySent: false,
          status: 'unconfigured',
          message:
            serverFallbackReason ||
            'Welcome email service is not configured yet. Configure Brevo credentials (BREVO_API_KEY, EMAIL_FROM) on the server or deploy Firebase Cloud Functions.',
        };
      }

      if (code === 'functions/failed-precondition') {
        return {
          delivered: false,
          alreadySent: false,
          status: 'unconfigured',
          message: serverFallbackReason || rawMsg,
        };
      }

      return {
        delivered: false,
        alreadySent: false,
        status: 'failed',
        message: serverFallbackReason || rawMsg,
      };
    }
  })();

  inFlightWelcomeRequests.set(user.uid, run);
  try {
    return await run;
  } finally {
    inFlightWelcomeRequests.delete(user.uid);
  }
}

export async function triggerEnquiryConfirmationEmail(
  payload: EnquiryConfirmationEmailPayload
): Promise<{ delivered: boolean; message?: string }> {
  const user = auth.currentUser;
  if (!user) {
    return { delivered: false, message: 'User not authenticated.' };
  }

  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/email/enquiry-confirmation', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = (await res.json()) as { delivered?: boolean; message?: string };
      return {
        delivered: Boolean(data.delivered),
        message: data.message,
      };
    }

    return { delivered: false, message: 'Unexpected server response.' };
  } catch (error) {
    return {
      delivered: false,
      message: error instanceof Error ? error.message : 'Unable to send confirmation email.',
    };
  }
}

export interface BookingEmailTriggerInput {
  bookingId: string;
  bookingReference: string;
  bookingUserId: string;
  customerEmail: string;
  eventType: BookingEmailEventType;
  idempotencyKey: string;
  statusLabel: string;
  summaryText: string;
  nextSteps: string;
  forceRetry?: boolean;
}

export interface BookingEmailTriggerResult {
  delivered: boolean;
  alreadySent: boolean;
  status: 'sent' | 'failed' | 'unconfigured';
  attempts: number;
  messageId?: string;
  recipientEmail?: string;
  errorMessage?: string;
}

function toSafeLogId(idempotencyKey: string): string {
  return idempotencyKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

async function persistBookingEmailLog(
  input: BookingEmailTriggerInput,
  result: BookingEmailTriggerResult
): Promise<void> {
  const logId = toSafeLogId(input.idempotencyKey);
  if (!logId) return;

  try {
    const logRef = doc(db, FIRESTORE_COLLECTIONS.BOOKING_EMAIL_LOGS, logId);
    const existingSnap = await getDoc(logRef);
    const prevAttempts = existingSnap.exists()
      ? Number(existingSnap.data()?.attempts) || 0
      : 0;
    const finalStatus: 'sent' | 'failed' = result.status === 'sent' ? 'sent' : 'failed';
    const nextAttempts = Math.max(prevAttempts + (result.alreadySent ? 0 : 1), result.attempts || 1);

    if (!existingSnap.exists()) {
      await setDoc(logRef, {
        logId,
        bookingId: input.bookingId,
        bookingReference: clampText(input.bookingReference, 32),
        userId: input.bookingUserId,
        eventType: input.eventType,
        idempotencyKey: clampText(input.idempotencyKey, 160),
        recipientEmail: clampText(result.recipientEmail || input.customerEmail, 254),
        status: finalStatus,
        attempts: nextAttempts,
        messageId: clampText(result.messageId || '', 200),
        errorMessage: clampText(result.errorMessage || '', 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (!result.alreadySent) {
      await updateDoc(logRef, {
        status: finalStatus,
        attempts: nextAttempts,
        messageId: clampText(result.messageId || '', 200),
        errorMessage: clampText(result.errorMessage || '', 500),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Unable to write booking email delivery log:', err);
  }
}

export async function triggerBookingEmailEvent(
  input: BookingEmailTriggerInput
): Promise<BookingEmailTriggerResult> {
  const user = auth.currentUser;
  if (!user) {
    return {
      delivered: false,
      alreadySent: false,
      status: 'failed',
      attempts: 0,
      errorMessage: 'Authenticated session required to trigger email notification.',
    };
  }

  let serverResult: BookingEmailTriggerResult | null = null;
  let shouldFallbackToCloudFunction = false;

  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/email/booking-event', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        bookingId: input.bookingId,
        eventType: input.eventType,
        idempotencyKey: input.idempotencyKey,
        statusLabel: input.statusLabel,
        summaryText: input.summaryText,
        nextSteps: input.nextSteps,
        forceRetry: Boolean(input.forceRetry),
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = (await res.json()) as BookingEmailTriggerResult;
      if (res.status === 503 || res.status === 404) {
        shouldFallbackToCloudFunction = true;
        serverResult = data;
      } else {
        await persistBookingEmailLog(input, data);
        return data;
      }
    } else {
      shouldFallbackToCloudFunction = true;
    }
  } catch (err) {
    shouldFallbackToCloudFunction = true;
    serverResult = {
      delivered: false,
      alreadySent: false,
      status: 'failed',
      attempts: 1,
      errorMessage: err instanceof Error ? err.message : 'Email endpoint unreachable.',
    };
  }

  if (shouldFallbackToCloudFunction) {
    try {
      const callable = httpsCallable<
        {
          bookingId: string;
          eventType: BookingEmailEventType;
          idempotencyKey: string;
          statusLabel: string;
          summaryText: string;
          nextSteps: string;
          forceRetry: boolean;
        },
        BookingEmailTriggerResult
      >(functions, CLOUD_FUNCTIONS.SEND_BOOKING_EMAIL);
      const cfRes = await callable({
        bookingId: input.bookingId,
        eventType: input.eventType,
        idempotencyKey: input.idempotencyKey,
        statusLabel: input.statusLabel,
        summaryText: input.summaryText,
        nextSteps: input.nextSteps,
        forceRetry: Boolean(input.forceRetry),
      });
      return cfRes.data;
    } catch (cfErr) {
      const fallbackError: BookingEmailTriggerResult = {
        delivered: false,
        alreadySent: false,
        status: serverResult?.status === 'unconfigured' ? 'unconfigured' : 'failed',
        attempts: 1,
        errorMessage:
          serverResult?.errorMessage ||
          (cfErr instanceof Error ? cfErr.message : 'Email service unavailable.'),
      };
      await persistBookingEmailLog(input, fallbackError);
      return fallbackError;
    }
  }

  return (
    serverResult || {
      delivered: false,
      alreadySent: false,
      status: 'failed',
      attempts: 1,
      errorMessage: 'Unable to send notification email.',
    }
  );
}
