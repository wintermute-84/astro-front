// All /signup + /app mail: Cloudflare Email Service via the EMAIL send_email binding, sender login@edgeready.io.
// Every send counts toward OTP.MAILS_PER_DAY (abuse/cost cap; CF also starts new accounts on a small daily quota).
import { OTP, logEvent, mailsToday } from './otp.ts';

export type Mail = { to: string; subject: string; text: string; replyTo?: string };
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
    await env.EMAIL.send({ from: FROM, to: mail.to, subject: mail.subject, text: mail.text, ...(mail.replyTo && { replyTo: mail.replyTo }) });
    return true;
  } catch (e) {
    const err = e as { code?: string; message?: string };
    console.error(`Email send failed: ${err.code ?? ''} ${err.message ?? e}`);
    return false;
  }
}

const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();

export const codeMail = (to: string, code: string): Mail => ({
  to,
  subject: `${code} is your EdgeReady login code`,
  text: `Your EdgeReady login code is ${code}\n\nIt expires in 5 minutes and works once, in the browser where you asked for it.\nIf you didn't try to log in, ignore this email.\n\nEdgeReady · https://edgeready.app`,
});

export const approvedMail = (to: string, origin: string): Mail => ({
  to,
  subject: "You're in: EdgeReady preview",
  text: `Your request for the EdgeReady preview is approved.\n\nLog in with this email address (we send a one-time code, no password):\n${origin}/app/login\n\nThe preview is free and best effort, see ${origin}/terms/\nQuestions: just reply to this email.\n\nEdgeReady`,
});

export const ownerSignupMail = (to: string, r: { email: string; plan: string; company: string | null; note: string | null }, origin: string): Mail => ({
  to,
  replyTo: r.email,
  subject: oneLine(`Edge preview request: ${r.plan} from ${r.email}`),
  text: `New preview request\n\nEmail: ${r.email}\nTier: ${r.plan}\nCompany: ${r.company ?? '-'}\nNote:\n${r.note ?? '-'}\n\nApprove or reject: ${origin}/dashboard/signups`,
});

export const ownerUpgradeMail = (to: string, u: { email: string; slug: string; plan: string }, origin: string): Mail => ({
  to,
  replyTo: u.email,
  subject: oneLine(`Edge upgrade request: ${u.slug} → ${u.plan}`),
  text: `${u.email} asked to move project ${u.slug} to ${u.plan}.\n\nInvoice manually, then set the plan: ${origin}/dashboard/signups`,
});
