export interface BrevoEmailConfig {
  apiKey: string;
  fromEmail: string;
  fromName: string;
}

export interface BrevoEmailStatus {
  configured: boolean;
  provider: 'brevo';
  brevoConfigured: boolean;
  fromConfigured: boolean;
  fromNameConfigured: boolean;
}

export interface EmailParticipant {
  email: string;
  name?: string;
}

export interface SendBrevoEmailInput {
  to: string | EmailParticipant;
  replyTo?: string | EmailParticipant;
  fromName?: string;
  subject: string;
  html?: string;
  text: string;
}

export interface SendBrevoEmailResult {
  delivered: true;
  provider: 'brevo';
  messageId: string;
  from: string;
  fromName: string;
  to: string;
}

const BREVO_SMTP_EMAIL_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const EMAIL_ADDRESS_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function stripEnvQuotes(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function sanitizeHeaderValue(raw: string): string {
  return raw.replace(/[\r\n]+/g, ' ').trim();
}

export function isValidEmailAddress(email: string): boolean {
  const clean = sanitizeHeaderValue(email);
  return clean.length >= 3 && clean.length <= 254 && EMAIL_ADDRESS_RE.test(clean);
}

export function getBrevoEmailConfig(): BrevoEmailConfig | null {
  const apiKey = stripEnvQuotes(process.env.BREVO_API_KEY || '');
  const fromEmail = sanitizeHeaderValue(stripEnvQuotes(process.env.EMAIL_FROM || ''));
  const rawFromName = sanitizeHeaderValue(stripEnvQuotes(process.env.EMAIL_FROM_NAME || ''));
  const fromName = rawFromName || 'YatraNest';

  if (!apiKey || !isValidEmailAddress(fromEmail)) {
    return null;
  }

  return {
    apiKey,
    fromEmail,
    fromName,
  };
}

export function getBrevoEmailStatus(): BrevoEmailStatus {
  const apiKey = stripEnvQuotes(process.env.BREVO_API_KEY || '');
  const fromEmail = sanitizeHeaderValue(stripEnvQuotes(process.env.EMAIL_FROM || ''));
  const fromName = sanitizeHeaderValue(stripEnvQuotes(process.env.EMAIL_FROM_NAME || ''));
  const brevoConfigured = Boolean(apiKey);
  const fromConfigured = isValidEmailAddress(fromEmail);
  return {
    configured: brevoConfigured && fromConfigured,
    provider: 'brevo',
    brevoConfigured,
    fromConfigured,
    fromNameConfigured: Boolean(fromName),
  };
}

export class BrevoDeliveryError extends Error {
  readonly statusCode: number;
  readonly providerCode?: string;

  constructor(message: string, statusCode = 502, providerCode?: string) {
    super(message);
    this.name = 'BrevoDeliveryError';
    this.statusCode = statusCode;
    this.providerCode = providerCode;
  }
}

export function formatBrevoError(error: unknown): string {
  if (error instanceof BrevoDeliveryError) {
    return error.message;
  }
  if (error instanceof Error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      return 'Brevo email request timed out. Please try again.';
    }
    return error.message.slice(0, 300);
  }
  return 'Brevo transactional email delivery failed.';
}

function normalizeParticipant(participant: string | EmailParticipant): EmailParticipant {
  if (typeof participant === 'string') {
    return { email: sanitizeHeaderValue(participant) };
  }
  return {
    email: sanitizeHeaderValue(participant.email),
    name: participant.name ? sanitizeHeaderValue(participant.name).slice(0, 120) : undefined,
  };
}

export async function sendBrevoEmail(input: SendBrevoEmailInput): Promise<SendBrevoEmailResult> {
  const config = getBrevoEmailConfig();
  if (!config) {
    throw new BrevoDeliveryError(
      'Brevo email service is not configured. Set BREVO_API_KEY and a valid EMAIL_FROM on the server.',
      503,
      'brevo_unconfigured'
    );
  }

  const toRecipient = normalizeParticipant(input.to);
  if (!isValidEmailAddress(toRecipient.email)) {
    throw new BrevoDeliveryError('A valid recipient email address is required.', 400, 'invalid_to');
  }

  const subject = sanitizeHeaderValue(input.subject).slice(0, 200);
  if (!subject) {
    throw new BrevoDeliveryError('Email subject is required.', 400, 'missing_subject');
  }

  const senderName = sanitizeHeaderValue(input.fromName || config.fromName).slice(0, 120) || 'YatraNest';

  let replyToPayload: { email: string; name?: string } | undefined;
  if (input.replyTo) {
    const normalizedReply = normalizeParticipant(input.replyTo);
    if (isValidEmailAddress(normalizedReply.email)) {
      replyToPayload = normalizedReply.name
        ? { email: normalizedReply.email, name: normalizedReply.name }
        : { email: normalizedReply.email };
    }
  }

  const body: Record<string, unknown> = {
    sender: {
      name: senderName,
      email: config.fromEmail,
    },
    to: [
      toRecipient.name
        ? { email: toRecipient.email, name: toRecipient.name }
        : { email: toRecipient.email },
    ],
    subject,
    textContent: input.text,
  };

  if (input.html && input.html.trim().length > 0) {
    body.htmlContent = input.html;
  }
  if (replyToPayload) {
    body.replyTo = replyToPayload;
  }

  const res = await fetch(BREVO_SMTP_EMAIL_ENDPOINT, {
    method: 'POST',
    headers: {
      'api-key': config.apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });

  const rawText = await res.text().catch(() => '');
  let parsed: { messageId?: string; messageIds?: string[]; code?: string; message?: string } = {};
  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as typeof parsed;
    } catch {
      parsed = {};
    }
  }

  if (!res.ok) {
    const providerCode = parsed.code || `http_${res.status}`;
    const safeReason =
      parsed.message || `Brevo API rejected the email request (HTTP ${res.status}).`;
    console.error(`Brevo email API rejected request [${res.status} / ${providerCode}]: ${safeReason}`);

    if (res.status === 401 || res.status === 403) {
      throw new BrevoDeliveryError(
        'Brevo API authentication failed. Verify BREVO_API_KEY and sender permissions on the server.',
        502,
        providerCode
      );
    }

    throw new BrevoDeliveryError(safeReason.slice(0, 300), res.status >= 500 ? 502 : res.status, providerCode);
  }

  const messageId =
    (typeof parsed.messageId === 'string' && parsed.messageId.trim()) ||
    (Array.isArray(parsed.messageIds) && typeof parsed.messageIds[0] === 'string'
      ? parsed.messageIds[0].trim()
      : '');

  if (!messageId) {
    console.error(`Brevo API returned HTTP ${res.status} without a messageId.`);
    throw new BrevoDeliveryError(
      'Brevo API did not confirm delivery with a message ID.',
      502,
      'missing_message_id'
    );
  }

  return {
    delivered: true,
    provider: 'brevo',
    messageId,
    from: config.fromEmail,
    fromName: senderName,
    to: toRecipient.email,
  };
}
