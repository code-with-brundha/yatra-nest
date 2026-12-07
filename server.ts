import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import dns from 'node:dns';
import nodemailer from 'nodemailer';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

const appletFirebaseConfig = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8')
) as { projectId?: string; firestoreDatabaseId?: string };

const adminApp =
  getApps().length > 0
    ? getApp()
    : initializeApp(
        appletFirebaseConfig.projectId
          ? { projectId: appletFirebaseConfig.projectId }
          : undefined
      );

const sentWelcomeUids = new Set<string>();
const bookingEmailDeliveryMap = new Map<
  string,
  {
    status: 'sent' | 'failed';
    attempts: number;
    messageId: string;
    errorMessage: string;
    recipientEmail: string;
  }
>();

const VALID_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

const ADMIN_ONLY_BOOKING_EVENTS = new Set([
  'under_review',
  'proposal_sent',
  'proposal_revised',
  'booking_confirmed',
  'booking_rejected',
  'cancellation_approved',
  'cancellation_rejected',
  'itinerary_updated',
]);

const ADMIN_RECIPIENT_BOOKING_EVENTS = new Set([
  'booking_received_admin',
  'changes_requested',
  'proposal_accepted',
  'proposal_declined',
  'cancellation_requested',
]);

const ALLOWED_BOOKING_EVENTS = new Set([
  'booking_submitted',
  'booking_received_admin',
  'under_review',
  'proposal_sent',
  'proposal_revised',
  'changes_requested',
  'proposal_accepted',
  'proposal_declined',
  'booking_confirmed',
  'booking_rejected',
  'cancellation_requested',
  'cancellation_approved',
  'cancellation_rejected',
  'itinerary_updated',
]);

function readFirestoreStringField(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string
): string {
  const raw = fields?.[key]?.stringValue;
  return typeof raw === 'string' ? raw : '';
}

function readFirestoreNumberField(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string
): number | null {
  const entry = fields?.[key];
  if (!entry) return null;
  if (typeof entry.doubleValue === 'number') return entry.doubleValue;
  if (typeof entry.integerValue === 'string' || typeof entry.integerValue === 'number') {
    const num = Number(entry.integerValue);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

function readFirestoreBooleanField(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string
): boolean {
  return fields?.[key]?.booleanValue === true;
}

async function fetchFirestoreDocAsUser(
  collectionName:
    | 'bookings'
    | 'users'
    | 'admins'
    | 'bookingEmailLogs'
    | 'offers'
    | 'payments'
    | 'supportTickets',
  docId: string,
  idToken: string
): Promise<{ exists: boolean; fields?: Record<string, Record<string, unknown>> }> {
  const projectId = appletFirebaseConfig.projectId || '';
  const databaseId = appletFirebaseConfig.firestoreDatabaseId || '(default)';
  if (!projectId || !VALID_DOC_ID_RE.test(docId)) {
    return { exists: false };
  }

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/${collectionName}/${encodeURIComponent(
    docId
  )}`;

  const res = await fetch(endpoint, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (res.status === 404 || res.status === 403) {
    return { exists: false };
  }
  if (!res.ok) {
    throw new Error(`Firestore REST error (${res.status})`);
  }

  const json = (await res.json()) as {
    fields?: Record<string, Record<string, unknown>>;
  };
  return { exists: true, fields: json.fields };
}

async function isCallerAdminViaFirestore(uid: string, idToken: string): Promise<boolean> {
  if (!VALID_DOC_ID_RE.test(uid)) return false;
  const [adminDoc, userDoc] = await Promise.all([
    fetchFirestoreDocAsUser('admins', uid, idToken).catch(() => ({
      exists: false,
      fields: undefined,
    })),
    fetchFirestoreDocAsUser('users', uid, idToken).catch(() => ({
      exists: false,
      fields: undefined,
    })),
  ]);
  if (adminDoc.exists) return true;
  if (userDoc.exists && readFirestoreStringField(userDoc.fields, 'role') === 'admin') {
    return true;
  }
  return false;
}

function buildBookingNotificationContent(params: {
  eventType: string;
  recipientName: string;
  bookingReference: string;
  packageName: string;
  destinationName: string;
  statusLabel: string;
  summaryText: string;
  nextSteps: string;
  ctaLabel: string;
  ctaUrl: string;
}) {
  const titles: Record<string, string> = {
    booking_submitted: `Booking Request Received (${params.bookingReference})`,
    booking_received_admin: `[Admin Alert] New Booking Request (${params.bookingReference})`,
    under_review: `Booking Under Coordinator Review (${params.bookingReference})`,
    proposal_sent: `Custom Quote & Proposal Ready (${params.bookingReference})`,
    proposal_revised: `Revised Quote Proposal Sent (${params.bookingReference})`,
    changes_requested: `[Customer Changes Requested] ${params.bookingReference}`,
    proposal_accepted: `[Proposal Accepted] ${params.bookingReference} – Final Confirmation Needed`,
    proposal_declined: `[Proposal Declined] ${params.bookingReference} – Review Needed`,
    booking_confirmed: `Booking Confirmed! (${params.bookingReference})`,
    booking_rejected: `Booking Request Status Update (${params.bookingReference})`,
    cancellation_requested: `[Cancellation Request] ${params.bookingReference}`,
    cancellation_approved: `Booking Cancellation Approved (${params.bookingReference})`,
    cancellation_rejected: `Cancellation Request Reviewed (${params.bookingReference})`,
    itinerary_updated: `Your Trip Itinerary Has Been Updated (${params.bookingReference})`,
  };

  const subject =
    titles[params.eventType] || `YatraNest Booking Update (${params.bookingReference})`;

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:24px 12px;background-color:#FFF9EF;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;color:#252B29;">
    <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5DCCD;">
      <tr>
        <td style="background:linear-gradient(135deg,#10372B 0%,#174C3C 75%,#256450 100%);padding:28px 30px;color:#FFF9EF;">
          <p style="margin:0 0 6px 0;font-size:12px;letter-spacing:1.1px;text-transform:uppercase;color:#E98B32;font-weight:700;">
            YatraNest · Every Journey Finds Its Way
          </p>
          <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;color:#FFF9EF;">
            ${escapeHtml(subject)}
          </h1>
        </td>
      </tr>
      <tr>
        <td style="height:4px;background-color:#E98B32;font-size:0;line-height:0;">&nbsp;</td>
      </tr>
      <tr>
        <td style="padding:28px 30px;font-size:14px;line-height:1.65;color:#252B29;">
          <p style="margin:0 0 14px 0;font-size:16px;font-weight:700;color:#174C3C;">
            Hello ${escapeHtml(params.recipientName)},
          </p>
          <div style="background:#FFF9EF;border:1px solid #E7DEC9;border-radius:12px;padding:16px 18px;margin-bottom:18px;">
            <p style="margin:0 0 6px 0;"><strong>Booking Reference:</strong> ${escapeHtml(params.bookingReference)}</p>
            <p style="margin:0 0 6px 0;"><strong>Package:</strong> ${escapeHtml(params.packageName)}</p>
            <p style="margin:0 0 6px 0;"><strong>Destination:</strong> ${escapeHtml(params.destinationName)}</p>
            <p style="margin:0;"><strong>Status:</strong> ${escapeHtml(params.statusLabel)}</p>
          </div>
          ${params.summaryText ? `<p style="margin:0 0 14px 0;">${escapeHtml(params.summaryText)}</p>` : ''}
          ${params.nextSteps ? `<p style="margin:0 0 22px 0;color:#525B58;"><strong>Next Steps:</strong> ${escapeHtml(params.nextSteps)}</p>` : ''}
          <a href="${escapeHtml(params.ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 24px;background:#E98B32;color:#252B29;font-weight:700;text-decoration:none;border-radius:8px;">
            ${escapeHtml(params.ctaLabel)}
          </a>
          <p style="margin:22px 0 0 0;font-size:13px;color:#525B58;">
            Warm regards,<br />
            <strong style="color:#174C3C;">Team YatraNest</strong>
          </p>
        </td>
      </tr>
      <tr>
        <td style="background:#F7EFE2;padding:16px 30px;border-top:1px solid #E5DCCD;font-size:12px;color:#525B58;text-align:center;">
          This transactional update relates to your YatraNest booking ${escapeHtml(params.bookingReference)}.
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = `Hello ${params.recipientName},

Booking Reference: ${params.bookingReference}
Package: ${params.packageName}
Destination: ${params.destinationName}
Status: ${params.statusLabel}

${params.summaryText ? params.summaryText + '\n\n' : ''}${
    params.nextSteps ? `Next Steps: ${params.nextSteps}\n\n` : ''
  }View booking details: ${params.ctaUrl}

Team YatraNest`;

  return { subject, html, text };
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripEnvQuotes(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function getSmtpConfig() {
  const user = stripEnvQuotes(process.env.EMAIL_USER || process.env.email_user || '');
  const rawPass = stripEnvQuotes(process.env.EMAIL_PASS || process.env.email_pass || '');
  let host = stripEnvQuotes(process.env.EMAIL_HOST || process.env.email_host || '');
  if (!host && user.toLowerCase().endsWith('@gmail.com')) {
    host = 'smtp.gmail.com';
  }
  const rawPort = stripEnvQuotes(process.env.EMAIL_PORT || process.env.email_port || '465');
  const port = Number(rawPort || 465);

  const pass = host.toLowerCase().includes('gmail') ? rawPass.replace(/\s+/g, '') : rawPass;

  if (!host || !user || !pass) {
    return null;
  }

  return {
    host,
    port: Number.isFinite(port) && port > 0 ? port : 465,
    user,
    pass,
  };
}

function getHttpsEmailFallbackConfig() {
  const resendApiKey = stripEnvQuotes(process.env.RESEND_API_KEY || '');
  const brevoApiKey = stripEnvQuotes(process.env.BREVO_API_KEY || '');
  const smtpUser = stripEnvQuotes(process.env.EMAIL_USER || process.env.email_user || '');
  const emailFrom = stripEnvQuotes(process.env.EMAIL_FROM || '');
  return {
    resendApiKey,
    brevoApiKey,
    fromAddress: emailFrom || smtpUser || 'onboarding@resend.dev',
  };
}

async function resolveIpv4Host(hostname: string): Promise<string> {
  try {
    const result = await dns.promises.lookup(hostname, { family: 4 });
    return result.address || hostname;
  } catch {
    return hostname;
  }
}

async function createTransporterForPort(
  smtp: NonNullable<ReturnType<typeof getSmtpConfig>>,
  port: number
) {
  const targetHost = await resolveIpv4Host(smtp.host);
  const secure = port === 465;
  return nodemailer.createTransport({
    host: targetHost,
    port,
    secure,
    requireTLS: !secure && (port === 587 || smtp.host.toLowerCase().includes('gmail')),
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
    tls: {
      servername: smtp.host,
    },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12000,
    dnsTimeout: 5000,
  });
}

function isSmtpConnectionError(err: unknown): boolean {
  const e = err as { code?: string; message?: string };
  const code = String(e?.code || '').toUpperCase();
  const msg = String(e?.message || '').toLowerCase();
  return (
    ['ETIMEDOUT', 'ECONNREFUSED', 'ENETUNREACH', 'EHOSTUNREACH', 'ESOCKET', 'ECONNRESET'].includes(
      code
    ) ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('econnrefused') ||
    msg.includes('greeting never received') ||
    msg.includes('socket close')
  );
}

function formatEmailDeliveryError(err: unknown): string {
  const e = err as { code?: string; responseCode?: number; message?: string };
  const code = String(e?.code || '').toUpperCase();
  const responseCode = e?.responseCode;
  const raw = e instanceof Error ? e.message : String(err || 'SMTP delivery failed.');

  if (code === 'EAUTH' || responseCode === 535 || raw.toLowerCase().includes('535-5.7.8')) {
    return 'Gmail SMTP authentication failed (EAUTH). Verify EMAIL_USER is your full Gmail address, 2-Step Verification is enabled, and EMAIL_PASS is a valid 16-character Gmail App Password.';
  }

  if (isSmtpConnectionError(err)) {
    return `Could not reach SMTP server (${code || 'TIMEOUT'}). If hosted on Render Free Tier, note that Render blocks outbound SMTP ports (25/465/587); upgrade to a paid instance or set RESEND_API_KEY / BREVO_API_KEY for HTTPS delivery.`;
  }

  return raw.slice(0, 300);
}

interface TransactionalMailPayload {
  from?: string;
  to: string;
  replyTo?: string;
  subject: string;
  html?: string;
  text: string;
}

async function sendViaResend(
  apiKey: string,
  from: string,
  payload: TransactionalMailPayload
): Promise<{ messageId: string }> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [payload.to],
      reply_to: payload.replyTo || undefined,
      subject: payload.subject,
      html: payload.html || undefined,
      text: payload.text,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok || !data.id) {
    throw new Error(data.message || `Resend API error (${res.status})`);
  }
  return { messageId: data.id };
}

async function sendViaBrevo(
  apiKey: string,
  senderEmail: string,
  payload: TransactionalMailPayload
): Promise<{ messageId: string }> {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: 'YatraNest', email: senderEmail },
      to: [{ email: payload.to }],
      replyTo: payload.replyTo ? { email: payload.replyTo } : undefined,
      subject: payload.subject,
      htmlContent: payload.html || undefined,
      textContent: payload.text,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as { messageId?: string; message?: string };
  if (!res.ok) {
    throw new Error(data.message || `Brevo API error (${res.status})`);
  }
  return { messageId: data.messageId || 'brevo-delivered' };
}

function sanitizeHeaderValue(raw: string): string {
  return raw.replace(/[\r\n]+/g, ' ').trim();
}

async function sendTransactionalEmail(payload: TransactionalMailPayload): Promise<{
  messageId: string;
  transport: string;
}> {
  const safePayload: TransactionalMailPayload = {
    ...payload,
    from: payload.from ? sanitizeHeaderValue(payload.from) : undefined,
    to: sanitizeHeaderValue(payload.to),
    replyTo: payload.replyTo ? sanitizeHeaderValue(payload.replyTo) : undefined,
    subject: sanitizeHeaderValue(payload.subject),
  };
  const smtp = getSmtpConfig();
  const httpsFallback = getHttpsEmailFallbackConfig();

  if (!smtp) {
    if (httpsFallback.resendApiKey) {
      const info = await sendViaResend(
        httpsFallback.resendApiKey,
        safePayload.from || `YatraNest <${httpsFallback.fromAddress}>`,
        safePayload
      );
      return { messageId: info.messageId, transport: 'resend-https' };
    }
    if (httpsFallback.brevoApiKey && httpsFallback.fromAddress.includes('@')) {
      const info = await sendViaBrevo(
        httpsFallback.brevoApiKey,
        httpsFallback.fromAddress,
        safePayload
      );
      return { messageId: info.messageId, transport: 'brevo-https' };
    }
    throw new Error(
      'Email credentials (EMAIL_HOST, EMAIL_USER, EMAIL_PASS) are not configured on the server.'
    );
  }

  const fromHeader = safePayload.from || `YatraNest <${smtp.user}>`;
  const portsToTry = smtp.port === 465 ? [465, 587] : smtp.port === 587 ? [587, 465] : [smtp.port];

  let lastError: unknown = null;
  for (let i = 0; i < portsToTry.length; i += 1) {
    const port = portsToTry[i];
    try {
      const transporter = await createTransporterForPort(smtp, port);
      const info = await transporter.sendMail({
        from: fromHeader,
        to: safePayload.to,
        replyTo: safePayload.replyTo,
        subject: safePayload.subject,
        html: safePayload.html,
        text: safePayload.text,
      });
      return { messageId: info.messageId || 'smtp-delivered', transport: `smtp-${port}` };
    } catch (err) {
      lastError = err;
      const errInfo = err as { code?: string; responseCode?: number; message?: string };
      console.warn(
        `SMTP attempt failed on ${smtp.host}:${port} (${errInfo?.code || 'ERR'}):`,
        errInfo?.message || err
      );
      if (!isSmtpConnectionError(err)) {
        break;
      }
    }
  }

  // Optional HTTPS (port 443) fallback for hosts like Render Free Tier that block outbound SMTP
  if (isSmtpConnectionError(lastError)) {
    if (httpsFallback.resendApiKey) {
      const info = await sendViaResend(
        httpsFallback.resendApiKey,
        `YatraNest <${httpsFallback.fromAddress}>`,
        safePayload
      );
      return { messageId: info.messageId, transport: 'resend-https' };
    }
    if (httpsFallback.brevoApiKey && smtp.user) {
      const info = await sendViaBrevo(httpsFallback.brevoApiKey, smtp.user, safePayload);
      return { messageId: info.messageId, transport: 'brevo-https' };
    }
  }

  throw lastError;
}

function resolvePublicAppUrl(req: Request): string {
  const envUrl = (process.env.APP_URL || process.env.VITE_APP_URL || '').trim();
  if (envUrl && /^https?:\/\//i.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
    return envUrl.replace(/\/$/, '');
  }
  const host = req.get('host');
  const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
  if (host) {
    return `${proto}://${host}`.replace(/\/$/, '');
  }
  return 'https://yatranest-7e0c5.web.app';
}

function getRazorpayConfig() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

const aiRateLimitMap = new Map<string, number[]>();
function checkRateLimit(bucketKey: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const prev = aiRateLimitMap.get(bucketKey) || [];
  const active = prev.filter((ts) => now - ts < windowMs);
  if (active.length >= maxRequests) {
    aiRateLimitMap.set(bucketKey, active);
    return false;
  }
  active.push(now);
  aiRateLimitMap.set(bucketKey, active);
  return true;
}

const WELCOME_SUBJECT = 'Welcome to YatraNest – Your Indian Adventure Begins!';

function buildWelcomeHtml(fullName: string, appUrl: string): string {
  const safeName = escapeHtml(fullName || 'Traveller');
  const cleanUrl = escapeHtml(appUrl);
  const exploreUrl = escapeHtml(`${appUrl}/destinations`);

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${WELCOME_SUBJECT}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#FFF9EF;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;color:#252B29;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FFF9EF;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5DCCD;">
            <tr>
              <td style="background:linear-gradient(135deg,#10372B 0%,#174C3C 70%,#256450 100%);padding:34px 32px;text-align:left;">
                <p style="margin:0 0 8px 0;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#E98B32;font-weight:700;">
                  YatraNest · Every Journey Finds Its Way
                </p>
                <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.25;color:#FFF9EF;font-weight:700;">
                  Your Indian Adventure Begins
                </h1>
              </td>
            </tr>
            <tr>
              <td style="height:5px;background-color:#E98B32;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:32px 32px 24px 32px;font-size:15px;line-height:1.65;color:#252B29;">
                <p style="margin:0 0 16px 0;font-size:17px;font-weight:700;color:#174C3C;">
                  Hello ${safeName}!
                </p>
                <p style="margin:0 0 14px 0;">Welcome to YatraNest!</p>
                <p style="margin:0 0 16px 0;">
                  We're delighted to have you join our travel community.
                </p>
                <p style="margin:0 0 20px 0;">
                  From the misty mountains of Kodagu to the serene beaches of Gokarna and Goa, from Rajasthan's royal heritage to Kerala's peaceful backwaters, India has countless experiences waiting for you.
                </p>
                <div style="background-color:#FFF9EF;border:1px solid #E7DEC9;border-radius:12px;padding:20px 22px;margin:0 0 24px 0;">
                  <p style="margin:0 0 12px 0;font-size:14px;font-weight:700;color:#174C3C;">
                    With YatraNest, you can:
                  </p>
                  <ul style="margin:0;padding:0 0 0 18px;color:#252B29;font-size:14px;line-height:1.7;">
                    <li>Discover curated destinations across India.</li>
                    <li>Compare Standard, Premium and Luxury travel packages.</li>
                    <li>Select shared or private transportation.</li>
                    <li>Customise your trip duration and send package enquiries.</li>
                  </ul>
                </div>
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 28px 0;">
                  <tr>
                    <td align="center" style="border-radius:10px;background-color:#E98B32;">
                      <a href="${exploreUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 26px;font-size:14px;font-weight:700;color:#252B29;text-decoration:none;border-radius:10px;">
                        Explore Destinations
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 6px 0;font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:700;color:#C96F48;">
                  Every Journey Finds Its Way.
                </p>
                <p style="margin:18px 0 0 0;font-size:14px;color:#525B58;">
                  Warm regards,<br />
                  <strong style="color:#174C3C;">Team YatraNest</strong>
                </p>
              </td>
            </tr>
            <tr>
              <td style="background-color:#F7EFE2;padding:18px 32px;border-top:1px solid #E5DCCD;font-size:12px;line-height:1.5;color:#525B58;text-align:center;">
                You received this email because you verified your YatraNest account.<br />
                <a href="${cleanUrl}" style="color:#174C3C;text-decoration:underline;">${cleanUrl}</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function buildWelcomeText(fullName: string, appUrl: string): string {
  const name = fullName || 'Traveller';
  return `Hello ${name}!

Welcome to YatraNest! We're delighted to have you join our travel community.

With YatraNest, you can:
- Discover curated destinations across India
- Compare Standard, Premium and Luxury travel packages
- Select shared or private transportation
- Customise your trip duration and submit package enquiries

Start exploring India with YatraNest: ${appUrl}/destinations

Every Journey Finds Its Way.
Team YatraNest`;
}

async function verifyBearerUser(req: Request) {
  const authHeader = req.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return null;
  }
  const idToken = match[1].trim();
  if (!idToken) return null;
  const decoded = await getAuth(adminApp).verifyIdToken(idToken);
  return { decoded, idToken };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/email/status', (_req: Request, res: Response) => {
    const smtp = getSmtpConfig();
    const httpsFallback = getHttpsEmailFallbackConfig();
    res.json({
      configured: Boolean(smtp || httpsFallback.resendApiKey || httpsFallback.brevoApiKey),
      smtpConfigured: Boolean(smtp),
      resendConfigured: Boolean(httpsFallback.resendApiKey),
      brevoConfigured: Boolean(httpsFallback.brevoApiKey),
    });
  });

  app.post('/api/email/welcome', async (req: Request, res: Response) => {
    let authCtx;
    try {
      authCtx = await verifyBearerUser(req);
    } catch {
      res.status(401).json({
        delivered: false,
        alreadySent: false,
        status: 'failed',
        message: 'Invalid or expired authentication token.',
      });
      return;
    }

    if (!authCtx) {
      res.status(401).json({
        delivered: false,
        alreadySent: false,
        status: 'failed',
        message: 'Authentication token is required.',
      });
      return;
    }

    const { decoded, idToken } = authCtx;

    if (decoded.email_verified !== true || !decoded.email) {
      res.status(412).json({
        delivered: false,
        alreadySent: false,
        status: 'failed',
        message: 'Your email address must be verified before receiving the welcome email.',
      });
      return;
    }

    const forceRetry = Boolean((req.body as { forceRetry?: boolean } | undefined)?.forceRetry);
    if (!forceRetry && sentWelcomeUids.has(decoded.uid)) {
      res.json({
        delivered: false,
        alreadySent: true,
        status: 'already_sent',
        message: 'Welcome email was already delivered to your verified email address.',
      });
      return;
    }

    if (!forceRetry) {
      const existingUserDoc = await fetchFirestoreDocAsUser('users', decoded.uid, idToken).catch(
        () => ({ exists: false, fields: undefined })
      );
      if (
        existingUserDoc.exists &&
        readFirestoreStringField(existingUserDoc.fields, 'welcomeEmailStatus') === 'sent'
      ) {
        sentWelcomeUids.add(decoded.uid);
        res.json({
          delivered: false,
          alreadySent: true,
          status: 'already_sent',
          message: 'Welcome email was already delivered to your verified email address.',
        });
        return;
      }
    }

    const smtp = getSmtpConfig();
    const httpsFallback = getHttpsEmailFallbackConfig();
    if (!smtp && !httpsFallback.resendApiKey && !httpsFallback.brevoApiKey) {
      res.status(503).json({
        delivered: false,
        alreadySent: false,
        status: 'unconfigured',
        message:
          'Email credentials (EMAIL_HOST, EMAIL_USER, EMAIL_PASS) are not configured on the server.',
      });
      return;
    }

    const rawName = (req.body as { fullName?: string } | undefined)?.fullName;
    const fullName =
      typeof rawName === 'string' && rawName.trim()
        ? rawName.trim().slice(0, 120)
        : typeof decoded.name === 'string' && decoded.name.trim()
          ? decoded.name.trim().slice(0, 120)
          : 'Traveller';

    const appUrl = resolvePublicAppUrl(req);

    try {
      const info = await sendTransactionalEmail({
        to: decoded.email,
        subject: WELCOME_SUBJECT,
        html: buildWelcomeHtml(fullName, appUrl),
        text: buildWelcomeText(fullName, appUrl),
      });

      sentWelcomeUids.add(decoded.uid);

      res.json({
        delivered: true,
        alreadySent: false,
        status: 'sent',
        message: `Your personalised welcome email has been sent to ${decoded.email}.`,
        messageId: info.messageId,
      });
    } catch (error) {
      const msg = formatEmailDeliveryError(error);
      console.error('Welcome email delivery error:', msg);
      res.status(500).json({
        delivered: false,
        alreadySent: false,
        status: 'failed',
        message: `Welcome email delivery failed: ${msg}`,
      });
    }
  });

  app.post('/api/email/enquiry-confirmation', async (req: Request, res: Response) => {
    let authCtx;
    try {
      authCtx = await verifyBearerUser(req);
    } catch {
      res.status(401).json({ delivered: false, message: 'Invalid authentication token.' });
      return;
    }

    const decoded = authCtx?.decoded;
    if (!decoded || decoded.email_verified !== true || !decoded.email) {
      res.status(401).json({
        delivered: false,
        message: 'Verified authentication is required.',
      });
      return;
    }

    const smtp = getSmtpConfig();
    const httpsFallback = getHttpsEmailFallbackConfig();
    if (!smtp && !httpsFallback.resendApiKey && !httpsFallback.brevoApiKey) {
      res.status(503).json({
        delivered: false,
        message: 'SMTP email is not configured on the server.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const referenceCode = String(body.referenceCode || '').trim().slice(0, 40);
    const packageName = String(body.packageName || '').trim().slice(0, 140);
    const destinationName = String(body.destinationName || '').trim().slice(0, 140);
    const stateName = String(body.stateName || '').trim().slice(0, 120);
    const preferredTravelDate = String(body.preferredTravelDate || '').trim().slice(0, 30);
    const preferredDuration = String(body.preferredDuration || '').trim().slice(0, 80);
    const transportPreference = String(body.transportPreference || '').trim().slice(0, 40);
    const travellersCount = Number(body.travellersCount || 1);
    const estimateSummary = String(body.displayedEstimateSummary || 'Price on request')
      .trim()
      .slice(0, 300);
    const customerName = String(body.customerName || decoded.name || 'Traveller')
      .trim()
      .slice(0, 120);

    if (!referenceCode || !packageName) {
      res.status(400).json({ delivered: false, message: 'Missing enquiry reference details.' });
      return;
    }

    const appUrl = resolvePublicAppUrl(req);
    const dashboardUrl = `${appUrl}/dashboard`;

    const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:24px 12px;background-color:#FFF9EF;font-family:Arial,Helvetica,sans-serif;color:#252B29;">
    <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5DCCD;">
      <tr>
        <td style="background:#174C3C;padding:26px 28px;color:#FFF9EF;">
          <p style="margin:0 0 6px 0;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#E98B32;font-weight:700;">
            YatraNest · Package Enquiry Received
          </p>
          <h1 style="margin:0;font-family:Georgia,serif;font-size:24px;color:#FFF9EF;">
            Reference: ${escapeHtml(referenceCode)}
          </h1>
        </td>
      </tr>
      <tr>
        <td style="padding:26px 28px;font-size:14px;line-height:1.65;">
          <p style="margin:0 0 14px 0;">Hello ${escapeHtml(customerName)},</p>
          <p style="margin:0 0 18px 0;">
            Thank you for submitting your travel enquiry with YatraNest. Our coordinators will review stay and transport availability and respond directly in your dashboard.
          </p>
          <div style="background:#FFF9EF;border:1px solid #E7DEC9;border-radius:12px;padding:16px 18px;margin-bottom:20px;">
            <p style="margin:0 0 6px 0;"><strong>Package:</strong> ${escapeHtml(packageName)}</p>
            <p style="margin:0 0 6px 0;"><strong>Destination:</strong> ${escapeHtml(destinationName)}${stateName ? `, ${escapeHtml(stateName)}` : ''}</p>
            <p style="margin:0 0 6px 0;"><strong>Preferred Date:</strong> ${escapeHtml(preferredTravelDate)}</p>
            <p style="margin:0 0 6px 0;"><strong>Duration:</strong> ${escapeHtml(preferredDuration)}</p>
            <p style="margin:0 0 6px 0;"><strong>Transport:</strong> ${escapeHtml(transportPreference)}</p>
            <p style="margin:0 0 6px 0;"><strong>Travellers:</strong> ${Number.isFinite(travellersCount) ? travellersCount : 1}</p>
            <p style="margin:0;"><strong>Estimate Summary:</strong> ${escapeHtml(estimateSummary)}</p>
          </div>
          <a href="${escapeHtml(dashboardUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;background:#E98B32;color:#252B29;font-weight:700;text-decoration:none;border-radius:8px;">
            Track Enquiry in Dashboard
          </a>
        </td>
      </tr>
    </table>
  </body>
</html>`;

    const text = `Hello ${customerName},

We received your YatraNest package enquiry (${referenceCode}).

Package: ${packageName}
Destination: ${destinationName}${stateName ? `, ${stateName}` : ''}
Preferred Date: ${preferredTravelDate}
Duration: ${preferredDuration}
Transport: ${transportPreference}
Travellers: ${Number.isFinite(travellersCount) ? travellersCount : 1}
Estimate: ${estimateSummary}

Track updates in your dashboard: ${dashboardUrl}

Team YatraNest`;

    try {
      const info = await sendTransactionalEmail({
        to: decoded.email,
        subject: `YatraNest Enquiry Received (${referenceCode}) – ${packageName}`,
        html,
        text,
      });

      if (smtp && decoded.email.toLowerCase() !== smtp.user.toLowerCase()) {
        await sendTransactionalEmail({
          to: smtp.user,
          replyTo: decoded.email,
          subject: `[New Enquiry] ${referenceCode} – ${packageName}`,
          text: `New customer enquiry from ${customerName} (${decoded.email}).\n\n${text}`,
        }).catch((adminNotifyErr) => {
          console.warn('Admin enquiry copy failed:', adminNotifyErr);
        });
      }

      res.json({ delivered: true, messageId: info.messageId });
    } catch (error) {
      const msg = formatEmailDeliveryError(error);
      console.error('Enquiry confirmation email error:', msg);
      res.status(500).json({ delivered: false, message: msg });
    }
  });

  app.post('/api/email/booking-event', async (req: Request, res: Response) => {
    let authCtx;
    try {
      authCtx = await verifyBearerUser(req);
    } catch {
      res.status(401).json({
        delivered: false,
        alreadySent: false,
        status: 'failed',
        attempts: 0,
        errorMessage: 'Invalid or expired authentication token.',
      });
      return;
    }

    if (!authCtx || authCtx.decoded.email_verified !== true) {
      res.status(401).json({
        delivered: false,
        alreadySent: false,
        status: 'failed',
        attempts: 0,
        errorMessage: 'Verified authentication is required.',
      });
      return;
    }

    const { decoded, idToken } = authCtx;
    const body = (req.body || {}) as Record<string, unknown>;
    const bookingId = String(body.bookingId || '').trim();
    const eventType = String(body.eventType || '').trim();
    const idempotencyKey = String(body.idempotencyKey || '').trim().slice(0, 160);
    const forceRetry = Boolean(body.forceRetry);
    const statusLabel = String(body.statusLabel || '').trim().slice(0, 80);
    const summaryText = String(body.summaryText || '').trim().slice(0, 1200);
    const nextSteps = String(body.nextSteps || '').trim().slice(0, 800);

    if (!VALID_DOC_ID_RE.test(bookingId) || !ALLOWED_BOOKING_EVENTS.has(eventType) || !idempotencyKey) {
      res.status(400).json({
        delivered: false,
        alreadySent: false,
        status: 'failed',
        attempts: 0,
        errorMessage: 'Invalid booking email request parameters.',
      });
      return;
    }

    let bookingDoc;
    try {
      bookingDoc = await fetchFirestoreDocAsUser('bookings', bookingId, idToken);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to verify booking record.';
      res.status(502).json({
        delivered: false,
        alreadySent: false,
        status: 'failed',
        attempts: 0,
        errorMessage: msg,
      });
      return;
    }

    if (!bookingDoc.exists || !bookingDoc.fields) {
      res.status(403).json({
        delivered: false,
        alreadySent: false,
        status: 'failed',
        attempts: 0,
        errorMessage: 'Booking not found or access denied.',
      });
      return;
    }

    const bookingUserId = readFirestoreStringField(bookingDoc.fields, 'userId');
    const bookingReference = readFirestoreStringField(bookingDoc.fields, 'bookingReference');
    const bookingCustomerEmail = readFirestoreStringField(bookingDoc.fields, 'customerEmail');
    const bookingCustomerName = readFirestoreStringField(bookingDoc.fields, 'customerName') || 'Traveller';
    const bookingPackageName = readFirestoreStringField(bookingDoc.fields, 'packageName') || 'Travel Package';
    const bookingDestinationName = readFirestoreStringField(bookingDoc.fields, 'destinationName') || 'India';
    const bookingStatus = readFirestoreStringField(bookingDoc.fields, 'status') || 'pending';

    const isOwner = bookingUserId === decoded.uid;
    const isAdmin =
      decoded.admin === true ||
      decoded.role === 'admin' ||
      (await isCallerAdminViaFirestore(decoded.uid, idToken));

    if (!isOwner && !isAdmin) {
      res.status(403).json({
        delivered: false,
        alreadySent: false,
        status: 'failed',
        attempts: 0,
        errorMessage: 'You are not authorised to send notifications for this booking.',
      });
      return;
    }

    if (ADMIN_ONLY_BOOKING_EVENTS.has(eventType) && !isAdmin) {
      res.status(403).json({
        delivered: false,
        alreadySent: false,
        status: 'failed',
        attempts: 0,
        errorMessage: 'Administrator privileges are required for this notification.',
      });
      return;
    }

    // Check idempotency cache + persisted log
    const cached = bookingEmailDeliveryMap.get(idempotencyKey);
    if (cached && cached.status === 'sent' && !forceRetry) {
      res.json({
        delivered: false,
        alreadySent: true,
        status: 'sent',
        attempts: cached.attempts,
        messageId: cached.messageId,
        recipientEmail: cached.recipientEmail,
        errorMessage: '',
      });
      return;
    }

    const safeLogId = idempotencyKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    if (!forceRetry && VALID_DOC_ID_RE.test(safeLogId)) {
      const existingLog = await fetchFirestoreDocAsUser('bookingEmailLogs', safeLogId, idToken).catch(
        () => ({ exists: false, fields: undefined })
      );
      if (
        existingLog.exists &&
        readFirestoreStringField(existingLog.fields, 'status') === 'sent'
      ) {
        const loggedRecipient = readFirestoreStringField(existingLog.fields, 'recipientEmail');
        const loggedMessageId = readFirestoreStringField(existingLog.fields, 'messageId');
        res.json({
          delivered: false,
          alreadySent: true,
          status: 'sent',
          attempts: 1,
          messageId: loggedMessageId,
          recipientEmail: loggedRecipient,
          errorMessage: '',
        });
        return;
      }
    }

    const smtp = getSmtpConfig();
    const httpsFallback = getHttpsEmailFallbackConfig();
    if (!smtp && !httpsFallback.resendApiKey && !httpsFallback.brevoApiKey) {
      res.status(503).json({
        delivered: false,
        alreadySent: false,
        status: 'unconfigured',
        attempts: (cached?.attempts || 0) + 1,
        errorMessage: 'SMTP email credentials are not configured on the server.',
      });
      return;
    }

    const isToAdmin = ADMIN_RECIPIENT_BOOKING_EVENTS.has(eventType);
    const adminInbox = smtp?.user || httpsFallback.fromAddress;
    const recipientEmail = isToAdmin ? adminInbox : bookingCustomerEmail || decoded.email || '';
    if (!recipientEmail || !recipientEmail.includes('@')) {
      res.status(400).json({
        delivered: false,
        alreadySent: false,
        status: 'failed',
        attempts: (cached?.attempts || 0) + 1,
        errorMessage: 'No valid recipient email address found for this booking.',
      });
      return;
    }

    const appUrl = resolvePublicAppUrl(req);
    const ctaUrl = isToAdmin
      ? `${appUrl}/admin/bookings/${bookingId}`
      : `${appUrl}/my-trips/${bookingId}`;

    const content = buildBookingNotificationContent({
      eventType,
      recipientName: isToAdmin ? 'YatraNest Coordinator' : bookingCustomerName,
      bookingReference: bookingReference || bookingId,
      packageName: bookingPackageName,
      destinationName: bookingDestinationName,
      statusLabel: statusLabel || bookingStatus,
      summaryText,
      nextSteps,
      ctaLabel: isToAdmin ? 'Manage Booking in Admin Console' : 'View Booking Details',
      ctaUrl,
    });

    const attempts = (cached?.attempts || 0) + 1;

    try {
      const info = await sendTransactionalEmail({
        to: recipientEmail,
        replyTo: isToAdmin && bookingCustomerEmail ? bookingCustomerEmail : undefined,
        subject: content.subject,
        html: content.html,
        text: content.text,
      });

      const messageId = info.messageId || 'smtp-delivered';
      bookingEmailDeliveryMap.set(idempotencyKey, {
        status: 'sent',
        attempts,
        messageId,
        errorMessage: '',
        recipientEmail,
      });

      res.json({
        delivered: true,
        alreadySent: false,
        status: 'sent',
        attempts,
        messageId,
        recipientEmail,
        errorMessage: '',
      });
    } catch (error) {
      const errorMessage = formatEmailDeliveryError(error);
      console.error(`Booking email delivery error (${eventType}):`, errorMessage);

      bookingEmailDeliveryMap.set(idempotencyKey, {
        status: 'failed',
        attempts,
        messageId: '',
        errorMessage,
        recipientEmail,
      });

      res.status(500).json({
        delivered: false,
        alreadySent: false,
        status: 'failed',
        attempts,
        messageId: '',
        recipientEmail,
        errorMessage,
      });
    }
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true, service: 'yatranest' });
  });

  // -------------------------------------------------------------------------
  // Phase 6: Razorpay Payments & Refunds
  // -------------------------------------------------------------------------
  app.get('/api/payments/config', (_req: Request, res: Response) => {
    const rzp = getRazorpayConfig();
    res.json({ configured: Boolean(rzp) });
  });

  app.post('/api/payments/razorpay/order', async (req: Request, res: Response) => {
    let authCtx;
    try {
      authCtx = await verifyBearerUser(req);
    } catch {
      res.status(401).json({ message: 'Invalid or expired authentication token.' });
      return;
    }

    if (!authCtx || authCtx.decoded.email_verified !== true) {
      res.status(401).json({ message: 'Verified account authentication is required.' });
      return;
    }

    const rzp = getRazorpayConfig();
    if (!rzp) {
      res.status(503).json({
        message:
          'Online Razorpay checkout is not configured yet (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing on server).',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const bookingId = String(body.bookingId || '').trim();
    const offerId = String(body.offerId || '').trim();

    if (!VALID_DOC_ID_RE.test(bookingId)) {
      res.status(400).json({ message: 'Valid bookingId is required.' });
      return;
    }

    const { decoded, idToken } = authCtx;
    let bookingDoc;
    try {
      bookingDoc = await fetchFirestoreDocAsUser('bookings', bookingId, idToken);
    } catch (err) {
      res.status(502).json({
        message: err instanceof Error ? err.message : 'Unable to read booking record.',
      });
      return;
    }

    if (!bookingDoc.exists || !bookingDoc.fields) {
      res.status(404).json({ message: 'Booking not found or access denied.' });
      return;
    }

    const ownerUid = readFirestoreStringField(bookingDoc.fields, 'userId');
    if (ownerUid !== decoded.uid) {
      res.status(403).json({ message: 'You can only pay for your own booking.' });
      return;
    }

    const bookingStatus = readFirestoreStringField(bookingDoc.fields, 'status');
    const approvalStatus = readFirestoreStringField(bookingDoc.fields, 'customerApprovalStatus');
    const approvedAmount = readFirestoreNumberField(bookingDoc.fields, 'customerApprovedAmount');
    const bookingReference = readFirestoreStringField(bookingDoc.fields, 'bookingReference') || bookingId;
    const packageTier = readFirestoreStringField(bookingDoc.fields, 'packageTier');

    if (['cancelled', 'rejected', 'expired'].includes(bookingStatus)) {
      res.status(400).json({ message: `Payments are not permitted while booking status is ${bookingStatus}.` });
      return;
    }

    if (approvalStatus !== 'approved' || !approvedAmount || approvedAmount <= 0) {
      res.status(400).json({
        message: 'Customer approval of an admin price proposal is required before initiating payment.',
      });
      return;
    }

    let discountInr = 0;
    let couponCode = '';

    if (offerId && VALID_DOC_ID_RE.test(offerId)) {
      const offerDoc = await fetchFirestoreDocAsUser('offers', offerId, idToken).catch(() => ({
        exists: false,
        fields: undefined,
      }));
      if (offerDoc.exists && offerDoc.fields) {
        const isActive = readFirestoreBooleanField(offerDoc.fields, 'isActive');
        const validFrom = readFirestoreStringField(offerDoc.fields, 'validFrom');
        const validUntil = readFirestoreStringField(offerDoc.fields, 'validUntil');
        const applicableTier = readFirestoreStringField(offerDoc.fields, 'applicableTier') || 'all';
        const minBookingAmount = readFirestoreNumberField(offerDoc.fields, 'minBookingAmount') || 0;
        const discountType = readFirestoreStringField(offerDoc.fields, 'discountType');
        const discountValue = readFirestoreNumberField(offerDoc.fields, 'discountValue') || 0;
        const maxDiscountInr = readFirestoreNumberField(offerDoc.fields, 'maxDiscountInr') || 0;
        const todayIso = new Date().toISOString().slice(0, 10);

        if (
          isActive &&
          (!validFrom || validFrom <= todayIso) &&
          (!validUntil || validUntil >= todayIso) &&
          (applicableTier === 'all' || applicableTier === packageTier) &&
          approvedAmount >= minBookingAmount
        ) {
          couponCode = readFirestoreStringField(offerDoc.fields, 'code');
          if (discountType === 'percentage') {
            discountInr = Math.round((approvedAmount * discountValue) / 100);
            if (maxDiscountInr > 0 && discountInr > maxDiscountInr) {
              discountInr = maxDiscountInr;
            }
          } else if (discountType === 'flat') {
            discountInr = Math.round(discountValue);
          }
          if (discountInr >= approvedAmount) {
            discountInr = Math.max(0, approvedAmount - 100);
          }
        }
      }
    }

    const amountInr = Math.max(100, Math.round(approvedAmount - discountInr));
    const basicAuth = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');

    try {
      const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(amountInr * 100),
          currency: 'INR',
          receipt: bookingReference.slice(0, 40),
          notes: {
            bookingId,
            bookingReference,
            userId: decoded.uid,
            couponCode,
          },
        }),
      });

      const orderPayload = (await rzpResponse.json()) as {
        id?: string;
        amount?: number;
        currency?: string;
        error?: { description?: string };
      };

      if (!rzpResponse.ok || !orderPayload.id) {
        res.status(502).json({
          message: orderPayload.error?.description || 'Failed to create Razorpay order.',
        });
        return;
      }

      res.json({
        orderId: orderPayload.id,
        amountInr,
        baseAmountInr: approvedAmount,
        discountInr,
        couponCode,
        currency: 'INR',
        keyId: rzp.keyId,
      });
    } catch (err) {
      res.status(502).json({
        message: err instanceof Error ? err.message : 'Unable to reach Razorpay Orders API.',
      });
    }
  });

  app.post('/api/payments/razorpay/verify', async (req: Request, res: Response) => {
    let authCtx;
    try {
      authCtx = await verifyBearerUser(req);
    } catch {
      res.status(401).json({ verified: false, message: 'Invalid or expired authentication token.' });
      return;
    }

    if (!authCtx || authCtx.decoded.email_verified !== true) {
      res.status(401).json({ verified: false, message: 'Verified authentication is required.' });
      return;
    }

    const rzp = getRazorpayConfig();
    if (!rzp) {
      res.status(503).json({ verified: false, message: 'Razorpay is not configured on the server.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const bookingId = String(body.bookingId || '').trim();
    const razorpayOrderId = String(body.razorpay_order_id || '').trim();
    const razorpayPaymentId = String(body.razorpay_payment_id || '').trim();
    const razorpaySignature = String(body.razorpay_signature || '').trim();
    const couponCode = String(body.couponCode || '').trim().slice(0, 40);
    const discountInr = Math.max(0, Number(body.discountInr || 0) || 0);

    if (
      !VALID_DOC_ID_RE.test(bookingId) ||
      !razorpayOrderId ||
      !razorpayPaymentId ||
      !razorpaySignature
    ) {
      res.status(400).json({ verified: false, message: 'Missing Razorpay verification parameters.' });
      return;
    }

    const { decoded, idToken } = authCtx;
    const bookingDoc = await fetchFirestoreDocAsUser('bookings', bookingId, idToken).catch(() => ({
      exists: false,
      fields: undefined,
    }));
    if (!bookingDoc.exists || !bookingDoc.fields) {
      res.status(404).json({ verified: false, message: 'Booking not found or access denied.' });
      return;
    }

    const ownerUid = readFirestoreStringField(bookingDoc.fields, 'userId');
    if (ownerUid !== decoded.uid) {
      res.status(403).json({ verified: false, message: 'Unauthorized booking access.' });
      return;
    }

    const expectedHex = crypto
      .createHmac('sha256', rzp.keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    const sigBuf = Buffer.from(razorpaySignature, 'utf8');
    const expBuf = Buffer.from(expectedHex, 'utf8');
    const isValidSig =
      sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

    if (!isValidSig) {
      res.status(400).json({ verified: false, message: 'Payment signature verification failed.' });
      return;
    }

    const basicAuth = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
    try {
      const paymentRes = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpayPaymentId)}`,
        {
          headers: { Authorization: `Basic ${basicAuth}` },
        }
      );
      const paymentPayload = (await paymentRes.json()) as {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
      };

      if (
        !paymentRes.ok ||
        paymentPayload.order_id !== razorpayOrderId ||
        paymentPayload.currency !== 'INR' ||
        !['captured', 'authorized'].includes(String(paymentPayload.status || ''))
      ) {
        res.status(400).json({
          verified: false,
          message: 'Razorpay payment status or order binding could not be verified.',
        });
        return;
      }

      const amountInr = Math.round(Number(paymentPayload.amount || 0) / 100);
      const bookingReference = readFirestoreStringField(bookingDoc.fields, 'bookingReference') || bookingId;
      const customerEmail = readFirestoreStringField(bookingDoc.fields, 'customerEmail') || decoded.email || '';
      const customerName = readFirestoreStringField(bookingDoc.fields, 'customerName') || 'Traveller';
      const packageName = readFirestoreStringField(bookingDoc.fields, 'packageName') || 'YatraNest Trip';
      const receiptNumber = `YN-RCP-${bookingReference.slice(-5)}-${razorpayPaymentId.slice(-4).toUpperCase()}`;
      const paidAtIso = new Date().toISOString();

      let emailDelivered = false;
      if (customerEmail) {
        const appUrl = resolvePublicAppUrl(req);
        try {
          await sendTransactionalEmail({
            to: customerEmail,
            subject: `Payment Receipt ${receiptNumber} – ${bookingReference}`,
            text: `Hello ${customerName},\n\nThank you! Your Razorpay payment of INR ${amountInr.toLocaleString('en-IN')} for ${packageName} (${bookingReference}) has been verified.\n\nReceipt Number: ${receiptNumber}\nRazorpay Payment ID: ${razorpayPaymentId}\nRazorpay Order ID: ${razorpayOrderId}\n\nView trip & download receipt: ${appUrl}/my-trips/${bookingId}\n\nTeam YatraNest`,
          });
          emailDelivered = true;
        } catch (mailErr) {
          console.warn('Payment receipt email failed:', mailErr);
        }
      }

      res.json({
        verified: true,
        razorpayOrderId,
        razorpayPaymentId,
        amountInr,
        discountInr,
        couponCode,
        receiptNumber,
        paidAtIso,
        emailDelivered,
      });
    } catch (err) {
      res.status(502).json({
        verified: false,
        message: err instanceof Error ? err.message : 'Unable to verify payment with Razorpay.',
      });
    }
  });

  app.post('/api/payments/razorpay/refund', async (req: Request, res: Response) => {
    let authCtx;
    try {
      authCtx = await verifyBearerUser(req);
    } catch {
      res.status(401).json({ refunded: false, message: 'Invalid or expired authentication token.' });
      return;
    }

    if (!authCtx || authCtx.decoded.email_verified !== true) {
      res.status(401).json({ refunded: false, message: 'Verified authentication is required.' });
      return;
    }

    const { decoded, idToken } = authCtx;
    const isAdmin =
      decoded.admin === true ||
      decoded.role === 'admin' ||
      (await isCallerAdminViaFirestore(decoded.uid, idToken));

    if (!isAdmin) {
      res.status(403).json({ refunded: false, message: 'Administrator privileges are required.' });
      return;
    }

    const rzp = getRazorpayConfig();
    if (!rzp) {
      res.status(503).json({
        refunded: false,
        message: 'Razorpay refund API requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on server.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const paymentId = String(body.paymentId || '').trim();
    const refundAmountInr = Math.round(Number(body.refundAmountInr || 0));
    const reason = String(body.reason || 'Booking cancellation refund').trim().slice(0, 500);

    if (!VALID_DOC_ID_RE.test(paymentId) || !Number.isFinite(refundAmountInr) || refundAmountInr <= 0) {
      res.status(400).json({ refunded: false, message: 'Valid paymentId and positive refundAmountInr required.' });
      return;
    }

    const payDoc = await fetchFirestoreDocAsUser('payments', paymentId, idToken).catch(() => ({
      exists: false,
      fields: undefined,
    }));
    if (!payDoc.exists || !payDoc.fields) {
      res.status(404).json({ refunded: false, message: 'Payment record not found.' });
      return;
    }

    const originalAmount = readFirestoreNumberField(payDoc.fields, 'amountInr') || 0;
    const payStatus = readFirestoreStringField(payDoc.fields, 'status');
    const razorpayPaymentId = readFirestoreStringField(payDoc.fields, 'razorpayPaymentId');
    const customerEmail = readFirestoreStringField(payDoc.fields, 'customerEmail');
    const customerName = readFirestoreStringField(payDoc.fields, 'customerName') || 'Traveller';
    const bookingReference = readFirestoreStringField(payDoc.fields, 'bookingReference');

    if (payStatus !== 'paid' || !razorpayPaymentId) {
      res.status(400).json({ refunded: false, message: 'Only paid Razorpay transactions can be refunded.' });
      return;
    }

    if (refundAmountInr > originalAmount) {
      res.status(400).json({ refunded: false, message: 'Refund amount cannot exceed the original paid amount.' });
      return;
    }

    const basicAuth = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
    try {
      const rzpRes = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpayPaymentId)}/refund`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${basicAuth}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: refundAmountInr * 100,
            notes: { reason, processedByUid: decoded.uid },
          }),
        }
      );

      const refundPayload = (await rzpRes.json()) as {
        id?: string;
        error?: { description?: string };
      };

      if (!rzpRes.ok || !refundPayload.id) {
        res.status(502).json({
          refunded: false,
          message: refundPayload.error?.description || 'Razorpay refund request failed.',
        });
        return;
      }

      const refundedAtIso = new Date().toISOString();
      if (customerEmail) {
        await sendTransactionalEmail({
          to: customerEmail,
          subject: `Refund Processed (${bookingReference}) – INR ${refundAmountInr.toLocaleString('en-IN')}`,
          text: `Hello ${customerName},\n\nA refund of INR ${refundAmountInr.toLocaleString('en-IN')} has been initiated via Razorpay for booking ${bookingReference}.\nRefund ID: ${refundPayload.id}\nReason: ${reason}\n\nFunds typically reflect within 5-7 business days.\n\nTeam YatraNest`,
        }).catch((mailErr) => console.warn('Refund notification email failed:', mailErr));
      }

      res.json({
        refunded: true,
        refundId: refundPayload.id,
        refundAmountInr,
        status: refundAmountInr >= originalAmount ? 'refunded' : 'refund_initiated',
        refundedAtIso,
      });
    } catch (err) {
      res.status(502).json({
        refunded: false,
        message: err instanceof Error ? err.message : 'Unable to process Razorpay refund.',
      });
    }
  });

  // -------------------------------------------------------------------------
  // Phase 6: AI Travel Assistant (Server-Side Gemini API)
  // -------------------------------------------------------------------------
  app.post('/api/ai/travel-assistant', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(`ai:${clientIp}`, 25, 10 * 60 * 1000)) {
      res.status(429).json({
        message: 'Too many assistant requests. Please wait a few minutes before asking again.',
      });
      return;
    }

    const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!geminiKey) {
      res.status(503).json({
        message:
          'AI Travel Assistant requires GEMINI_API_KEY to be configured in Settings > Secrets on the server.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const message = String(body.message || '').trim().slice(0, 1200);
    const language = ['en', 'kn', 'hi'].includes(String(body.language || 'en'))
      ? String(body.language)
      : 'en';
    const rawHistory = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const contextSummary = String(body.contextSummary || '').trim().slice(0, 1500);

    if (!message) {
      res.status(400).json({ message: 'Please enter a travel question.' });
      return;
    }

    const languageName =
      language === 'kn' ? 'Kannada' : language === 'hi' ? 'Hindi' : 'English';

    const historyText = rawHistory
      .map((item) => {
        if (!item || typeof item !== 'object') return '';
        const rec = item as { role?: string; text?: string };
        const role = rec.role === 'assistant' ? 'Assistant' : 'Traveller';
        const txt = String(rec.text || '').trim().slice(0, 600);
        return txt ? `${role}: ${txt}` : '';
      })
      .filter(Boolean)
      .join('\n');

    const systemInstruction = [
      'You are the YatraNest Travel Concierge for Karnataka and India domestic travel.',
      `Respond clearly in ${languageName}. Keep answers practical, warm, and concise (under 180 words unless asked for an itinerary).`,
      'Explain YatraNest package tiers accurately when relevant: Standard, Premium, and Luxury.',
      'NEVER invent real-time hotel availability, live prices, or confirmation promises. Advise travellers to check live published packages on YatraNest or submit an enquiry/booking request for an official coordinator quote.',
      contextSummary ? `Published catalog summary:\n${contextSummary}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const ai = new GoogleGenAI({
        apiKey: geminiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = historyText
        ? `Conversation so far:\n${historyText}\n\nTraveller: ${message}`
        : message;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({
        reply: (response.text || '').trim() || 'I am here to help you plan your YatraNest journey.',
        model: 'gemini-4-hydrogen',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini request failed.';
      console.error('AI Travel Assistant error:', msg);
      res.status(502).json({
        message: 'Travel assistant is temporarily unavailable. Please verify GEMINI_API_KEY and try again.',
      });
    }
  });

  // -------------------------------------------------------------------------
  // Phase 6: Customer Support Contact & Ticket Notification Emails
  // -------------------------------------------------------------------------
  app.post('/api/support/contact', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(`contact:${clientIp}`, 10, 10 * 60 * 1000)) {
      res.status(429).json({ delivered: false, message: 'Too many messages sent. Please try again shortly.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const name = sanitizeHeaderValue(String(body.name || '').slice(0, 120));
    const email = sanitizeHeaderValue(String(body.email || '').slice(0, 254));
    const subject = sanitizeHeaderValue(
      String(body.subject || 'YatraNest Travel Enquiry').slice(0, 160)
    );
    const message = String(body.message || '').trim().slice(0, 3000);
    const phone = sanitizeHeaderValue(String(body.phone || '').slice(0, 30));

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 5) {
      res.status(400).json({ delivered: false, message: 'Please provide a valid name, email, and message.' });
      return;
    }

    const smtp = getSmtpConfig();
    const httpsFallback = getHttpsEmailFallbackConfig();
    if (!smtp && !httpsFallback.resendApiKey && !httpsFallback.brevoApiKey) {
      res.status(503).json({
        delivered: false,
        message: 'Email dispatch service is not configured on the server.',
      });
      return;
    }

    const adminInbox = smtp?.user || httpsFallback.fromAddress;

    try {
      await sendTransactionalEmail({
        from: smtp ? `YatraNest Contact <${smtp.user}>` : undefined,
        to: adminInbox,
        replyTo: email,
        subject: `[Contact Form] ${subject} – ${name}`,
        text: `Name: ${name}\nEmail: ${email}\nPhone: ${phone || 'Not provided'}\nSubject: ${subject}\n\nMessage:\n${message}`,
      });

      await sendTransactionalEmail({
        from: smtp ? `YatraNest Support <${smtp.user}>` : undefined,
        to: email,
        subject: `We received your message – ${subject}`,
        text: `Hello ${name},\n\nThank you for reaching out to YatraNest. Our travel coordinator team has received your message and will reply shortly.\n\nSummary:\n${message}\n\nTeam YatraNest`,
      }).catch(() => undefined);

      res.json({
        delivered: true,
        message: 'Thank you! Your message has been sent to our travel coordinator team.',
      });
    } catch (err) {
      res.status(500).json({
        delivered: false,
        message: formatEmailDeliveryError(err),
      });
    }
  });

  app.post('/api/support/ticket-email', async (req: Request, res: Response) => {
    let authCtx;
    try {
      authCtx = await verifyBearerUser(req);
    } catch {
      res.status(401).json({ delivered: false, message: 'Invalid authentication token.' });
      return;
    }

    if (!authCtx || authCtx.decoded.email_verified !== true) {
      res.status(401).json({ delivered: false, message: 'Verified authentication is required.' });
      return;
    }

    const smtp = getSmtpConfig();
    const httpsFallback = getHttpsEmailFallbackConfig();
    if (!smtp && !httpsFallback.resendApiKey && !httpsFallback.brevoApiKey) {
      res.status(503).json({ delivered: false, message: 'SMTP email is not configured.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const ticketId = String(body.ticketId || '').trim();
    const eventType = String(body.eventType || 'created').trim();
    if (!VALID_DOC_ID_RE.test(ticketId)) {
      res.status(400).json({ delivered: false, message: 'Valid ticketId required.' });
      return;
    }

    const { decoded, idToken } = authCtx;
    const ticketDoc = await fetchFirestoreDocAsUser('supportTickets', ticketId, idToken).catch(() => ({
      exists: false,
      fields: undefined,
    }));
    if (!ticketDoc.exists || !ticketDoc.fields) {
      res.status(404).json({ delivered: false, message: 'Support ticket not found.' });
      return;
    }

    const ownerUid = readFirestoreStringField(ticketDoc.fields, 'userId');
    const isAdmin =
      decoded.admin === true ||
      decoded.role === 'admin' ||
      (await isCallerAdminViaFirestore(decoded.uid, idToken));

    if (ownerUid !== decoded.uid && !isAdmin) {
      res.status(403).json({ delivered: false, message: 'Access denied.' });
      return;
    }

    const ticketNumber = readFirestoreStringField(ticketDoc.fields, 'ticketNumber');
    const customerName = readFirestoreStringField(ticketDoc.fields, 'customerName') || 'Traveller';
    const customerEmail = readFirestoreStringField(ticketDoc.fields, 'customerEmail');
    const subject = readFirestoreStringField(ticketDoc.fields, 'subject');
    const adminResponse = readFirestoreStringField(ticketDoc.fields, 'adminResponse');
    const status = readFirestoreStringField(ticketDoc.fields, 'status');
    const appUrl = resolvePublicAppUrl(req);
    const adminInbox = smtp?.user || httpsFallback.fromAddress;

    try {
      if (eventType === 'admin_reply' && isAdmin && customerEmail) {
        await sendTransactionalEmail({
          from: smtp ? `YatraNest Support <${smtp.user}>` : undefined,
          to: customerEmail,
          subject: `Support Ticket Update (${ticketNumber}) – ${subject}`,
          text: `Hello ${customerName},\n\nYour support ticket ${ticketNumber} (${subject}) has been updated to "${status}".\n\nCoordinator Reply:\n${adminResponse}\n\nView ticket: ${appUrl}/support\n\nTeam YatraNest`,
        });
      } else {
        await sendTransactionalEmail({
          from: smtp ? `YatraNest Support <${smtp.user}>` : undefined,
          to: adminInbox,
          replyTo: customerEmail || undefined,
          subject: `[New Support Ticket] ${ticketNumber} – ${subject}`,
          text: `Customer: ${customerName} (${customerEmail})\nTicket: ${ticketNumber}\nStatus: ${status}\n\nView in Admin Console: ${appUrl}/admin/support`,
        });
      }
      res.json({ delivered: true });
    } catch (err) {
      res.status(500).json({
        delivered: false,
        message: formatEmailDeliveryError(err),
      });
    }
  });

  // Dynamic SEO Sitemap
  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = resolvePublicAppUrl(req);
    const routes = [
      '/',
      '/destinations',
      '/states',
      '/packages',
      '/offers',
      '/support',
      '/about',
      '/contact',
    ];
    const today = new Date().toISOString().slice(0, 10);
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    (route) => `  <url>
    <loc>${escapeHtml(baseUrl + route)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${route === '/' ? 'daily' : 'weekly'}</changefreq>
    <priority>${route === '/' ? '1.0' : '0.8'}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;
    res.set('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`YatraNest server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
