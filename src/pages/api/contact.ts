import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

export const prerender = false;

interface ContactBody {
  name?: string;
  email?: string;
  message?: string;
  offer?: string;
  lang?: string;
  turnstileToken?: string;
}

const OFFERS: Record<string, string> = {
  audit: 'Latency audit',
  build: 'Edge read layer',
  ops: 'Edge ops',
  agency: 'White-label / agency',
  store: 'Headless store',
};

function json(data: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function escapeHtml(str: string) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeSubjectValue(str: string) {
  return str.replace(/[\r\n]+/g, ' ').trim();
}

async function verifyTurnstile(token: string, secret: string, ip: string) {
  const formData = new FormData();
  formData.append('secret', secret);
  formData.append('response', token);
  if (ip) formData.append('remoteip', ip);

  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: formData,
  });
  const data = (await res.json()) as { success: boolean };
  return data.success;
}

export const POST: APIRoute = async ({ request }) => {
  if (!env.EMAIL || !env.CONTACT_TO_EMAIL || !env.TURNSTILE_SECRET_KEY) {
    return json({ error: 'Server not configured.' }, 500);
  }

  let body: ContactBody;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400);
  }

  const name = body.name?.trim() ?? '';
  const email = body.email?.trim() ?? '';
  const message = body.message?.trim() ?? '';
  const offer = OFFERS[body.offer ?? ''] ?? 'Not specified';
  const lang = ['en', 'fi', 'sv'].includes(body.lang ?? '') ? body.lang! : 'en';
  const turnstileToken = body.turnstileToken ?? '';

  if (!name || name.length > 100) return json({ error: 'Name is required (max 100 chars).' }, 422);
  if (!email || !isValidEmail(email)) return json({ error: 'Valid email is required.' }, 422);
  if (!message || message.length > 2000) return json({ error: 'Tell us what is slow (max 2000 chars).' }, 422);
  if (!turnstileToken) return json({ error: 'Captcha verification required.' }, 422);

  const ip = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for') ?? '';
  const turnstileOk = await verifyTurnstile(turnstileToken, env.TURNSTILE_SECRET_KEY, ip);
  if (!turnstileOk) return json({ error: 'Captcha verification failed.' }, 422);

  const text = `Name: ${name}\nEmail: ${email}\nInterested in: ${offer}\n\nWhat's slow:\n${message}`;
  try {
    await env.EMAIL.send({
      from: { email: 'contact@edgeready.io', name: 'EdgeReady' },
      to: env.CONTACT_TO_EMAIL,
      replyTo: email,
      subject: `EdgeReady ${offer} inquiry (${lang}) from ${sanitizeSubjectValue(name)}`,
      text,
      html: `
      <p><strong>Name:</strong> ${escapeHtml(name)}</p>
      <p><strong>Email:</strong> ${escapeHtml(email)}</p>
      <p><strong>Interested in:</strong> ${offer}</p>
      <p><strong>What's slow:</strong></p>
      <p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>
    `,
    });
  } catch (e) {
    const err = e as { code?: string; message?: string };
    console.error(`Email send failed: ${err.code ?? ''} ${err.message ?? e}`);
    return json({ error: 'Failed to send message.' }, 500);
  }

  return json({ ok: true });
};
