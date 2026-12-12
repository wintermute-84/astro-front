// All /signup + /app mail: Cloudflare Email Service via the EMAIL send_email binding, sender login@edgeready.io.
// Every send counts toward OTP.MAILS_PER_DAY (abuse/cost cap; CF also starts new accounts on a small daily quota).
import { OTP, logEvent, mailsToday } from './otp.ts';

export type Mail = { to: string; subject: string; text: string; html?: string; replyTo?: string };
type Sender = { send(m: { from: { email: string; name: string }; to: string; subject: string; text?: string; html?: string; replyTo?: string }): Promise<unknown> };
export type MailEnv = { EMAIL?: Sender };

export const FROM = { email: 'login@edgeready.io', name: 'EdgeReady' };

/**
 * true when Cloudflare accepted it. Never throws; failures are logged without the recipient.
 * `cap`: owner notifications pass OTP.OWNER_MAILS_UNTIL so sign-up spam can't use up the login codes' share.
 */
export async function sendMail(db: D1Database, env: MailEnv, mail: Mail, now: number, cap: number = OTP.MAILS_PER_DAY): Promise<boolean> {
  if (!env.EMAIL) {
    console.warn('mail skipped: EMAIL binding missing');
    return false;
  }
  if ((await mailsToday(db, now)) >= cap) {
    console.warn(`mail skipped: daily cap ${cap} reached`);
    return false;
  }
  await logEvent(db, 'mail', null, null, now).run();
  try {
    await env.EMAIL.send({ from: FROM, to: mail.to, subject: mail.subject, text: mail.text, ...(mail.html && { html: mail.html }), ...(mail.replyTo && { replyTo: mail.replyTo }) });
    return true;
  } catch (e) {
    const err = e as { code?: string; message?: string };
    console.error(`Email send failed: ${err.code ?? ''} ${err.message ?? e}`);
    return false;
  }
}

const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";

/** Escaped key/value rows for owner notices. */
export const rows = (r: [string, string][]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 8px">${r
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 12px 8px 0;border-bottom:1px solid #e4e0d8;font:600 12px ${FONT};letter-spacing:.08em;text-transform:uppercase;color:#888;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:8px 0;border-bottom:1px solid #e4e0d8;font:15px/1.5 ${FONT};color:#0a0a0a;white-space:pre-wrap">${esc(v)}</td></tr>`,
    )
    .join('')}</table>`;

/**
 * Email-safe layout (tables + inline styles): black EDGEREADY bar, red rule, white card on paper.
 * Red accents are borders, not fills: Gmail dark mode recolours fills (red turned pink) but keeps borders.
 * `body` is trusted HTML: escape every user value with esc() / rows() before passing it in.
 */
export function layout(o: { preheader: string; heading: string; body: string; cta?: { label: string; url: string }; note?: string }): string {
  const cta = o.cta
    ? `<tr><td style="padding:8px 0 4px"><a href="${esc(o.cta.url)}" style="display:inline-block;border:2px solid #ff2400;border-left-width:6px;color:#0a0a0a;font:800 14px ${FONT};letter-spacing:.08em;text-transform:uppercase;text-decoration:none;padding:14px 24px">${esc(o.cta.label)} &rarr;</a></td></tr>`
    : '';
  const note = o.note ? `<tr><td style="padding:24px 0 0;font:13px/1.5 ${FONT};color:#888">${o.note}</td></tr>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(o.heading)}</title></head>
<body style="margin:0;padding:0;background:#f2efe9">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2efe9"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="background:#0a0a0a;padding:18px 28px;font:800 18px ${FONT};letter-spacing:.12em;color:#fff">EDGEREADY</td></tr>
<tr><td style="background:#fff;border-top:4px solid #ff2400;padding:32px 28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="padding:0 0 16px;font:800 24px/1.25 ${FONT};color:#0a0a0a">${esc(o.heading)}</td></tr>
<tr><td style="font:16px/1.6 ${FONT};color:#333">${o.body}</td></tr>
${cta}${note}
</table></td></tr>
<tr><td style="padding:20px 28px;font:12px/1.5 ${FONT};color:#888">EdgeReady &middot; <a href="https://edgeready.io" style="color:#888">edgeready.io</a></td></tr>
</table></td></tr></table></body></html>`;
}

const p = (t: string) => `<p style="margin:0 0 16px">${t}</p>`;

export const codeMail = (to: string, code: string): Mail => ({
  to,
  subject: `${code} is your EdgeReady login code`,
  text: `Your EdgeReady login code is ${code}\n\nIt expires in 5 minutes and works once, in the browser where you asked for it.\nIf you didn't try to log in, ignore this email.\n\nEdgeReady · https://edgeready.app`,
  html: layout({
    preheader: `${code} is your login code. It expires in 5 minutes.`,
    heading: 'Your login code',
    body:
      p('Enter this code in the browser where you asked for it:') +
      `<div style="margin:8px 0 20px;padding:18px 0;background:#f2efe9;border-left:4px solid #ff2400;text-align:center;font:700 34px ${MONO};letter-spacing:.3em;color:#0a0a0a">${esc(code)}</div>` +
      p('It expires in 5 minutes and works once.'),
    note: "Didn't try to log in? Ignore this email; nobody gets in without the code.",
  }),
});

export const approvedMail = (to: string, origin: string): Mail => ({
  to,
  subject: "You're in: EdgeReady preview",
  text: `Your request for the EdgeReady preview is approved.\n\nLog in with this email address (we send a one-time code, no password):\n${origin}/app/login\n\nThe preview is free and best effort, see ${origin}/terms/\nQuestions: just reply to this email.\n\nEdgeReady`,
  html: layout({
    preheader: 'Your EdgeReady preview access is approved.',
    heading: "You're in",
    body:
      p('Your request for the EdgeReady preview is approved.') +
      p('Log in with this email address. We send a one-time code, no password.'),
    cta: { label: 'Log in', url: `${origin}/app/login` },
    note: `The preview is free and best effort, see the <a href="${esc(origin)}/terms/" style="color:#888">terms</a>. Questions? Just reply to this email.`,
  }),
});

export const ownerSignupMail = (to: string, r: { email: string; plan: string; company: string | null; note: string | null }, origin: string): Mail => ({
  to,
  replyTo: r.email,
  subject: oneLine(`Edge preview request: ${r.plan} from ${r.email}`),
  text: `New preview request\n\nEmail: ${r.email}\nTier: ${r.plan}\nCompany: ${r.company ?? '-'}\nNote:\n${r.note ?? '-'}\n\nApprove or reject: ${origin}/dashboard/signups`,
  html: layout({
    preheader: `${r.plan} request from ${r.email}`,
    heading: 'New preview request',
    body: rows([['Email', r.email], ['Tier', r.plan], ['Company', r.company ?? '-'], ['Note', r.note ?? '-']]),
    cta: { label: 'Approve or reject', url: `${origin}/dashboard/signups` },
  }),
});

export const ownerUpgradeMail = (to: string, u: { email: string; slug: string; plan: string }, origin: string): Mail => ({
  to,
  replyTo: u.email,
  subject: oneLine(`Edge upgrade request: ${u.slug} → ${u.plan}`),
  text: `${u.email} asked to move project ${u.slug} to ${u.plan}.\n\nInvoice manually, then set the plan: ${origin}/dashboard/signups`,
  html: layout({
    preheader: `${u.slug} → ${u.plan}`,
    heading: 'Upgrade request',
    body: rows([['Email', u.email], ['Project', u.slug], ['New plan', u.plan]]) + p('Invoice manually, then set the plan.'),
    cta: { label: 'Open sign-ups', url: `${origin}/dashboard/signups` },
  }),
});
