const BREVO_SMTP_EMAIL_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const EMAIL_ADDRESS_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function sanitizeHeaderValue(raw) {
  return String(raw ?? '').replace(/[\r\n]+/g, ' ').trim();
}

export function isValidEmailAddress(email) {
  const clean = sanitizeHeaderValue(email);
  return clean.length >= 3 && clean.length <= 254 && EMAIL_ADDRESS_RE.test(clean);
}

export function getBrevoConfig(apiKeyOverride = '') {
  const apiKey = String(apiKeyOverride || process.env.BREVO_API_KEY || '').trim();
  const fromEmail = sanitizeHeaderValue(process.env.EMAIL_FROM || '');
  const fromName = sanitizeHeaderValue(process.env.EMAIL_FROM_NAME || '') || 'YatraNest';

  if (!apiKey || !isValidEmailAddress(fromEmail)) {
    return null;
  }

  return { apiKey, fromEmail, fromName };
}

export async function sendBrevoEmail({ apiKey, to, replyTo, subject, html, text }) {
  const config = getBrevoConfig(apiKey);
  if (!config) {
    throw new Error(
      'Brevo email service is not configured. Set BREVO_API_KEY and a valid EMAIL_FROM.'
    );
  }

  const toEmail = sanitizeHeaderValue(typeof to === 'string' ? to : to?.email);
  const toName =
    typeof to === 'object' && to?.name ? sanitizeHeaderValue(to.name).slice(0, 120) : undefined;

  if (!isValidEmailAddress(toEmail)) {
    throw new Error('A valid recipient email address is required.');
  }

  const cleanSubject = sanitizeHeaderValue(subject).slice(0, 200);
  if (!cleanSubject) {
    throw new Error('Email subject is required.');
  }

  const payload = {
    sender: {
      name: config.fromName,
      email: config.fromEmail,
    },
    to: [toName ? { email: toEmail, name: toName } : { email: toEmail }],
    subject: cleanSubject,
    textContent: String(text || ''),
  };

  if (html && String(html).trim().length > 0) {
    payload.htmlContent = String(html);
  }

  if (replyTo) {
    const replyEmail = sanitizeHeaderValue(typeof replyTo === 'string' ? replyTo : replyTo?.email);
    if (isValidEmailAddress(replyEmail)) {
      payload.replyTo = { email: replyEmail };
    }
  }

  const res = await fetch(BREVO_SMTP_EMAIL_ENDPOINT, {
    method: 'POST',
    headers: {
      'api-key': config.apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });

  const rawText = await res.text().catch(() => '');
  let parsed = {};
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = {};
    }
  }

  if (!res.ok) {
    const code = parsed.code || `http_${res.status}`;
    const msg = parsed.message || `Brevo API rejected email request (HTTP ${res.status}).`;
    console.error(`Brevo Cloud Function error [${res.status} / ${code}]: ${msg}`);
    throw new Error(msg);
  }

  const messageId =
    (typeof parsed.messageId === 'string' && parsed.messageId.trim()) ||
    (Array.isArray(parsed.messageIds) && typeof parsed.messageIds[0] === 'string'
      ? parsed.messageIds[0].trim()
      : '');

  if (!messageId) {
    throw new Error(`Brevo API returned HTTP ${res.status} without a messageId.`);
  }

  return {
    delivered: true,
    provider: 'brevo',
    messageId,
    from: config.fromEmail,
    fromName: config.fromName,
    to: toEmail,
  };
}
