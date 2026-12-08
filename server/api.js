// Public API: anti-spam form token + enquiry form submit.
const express = require('express');
const rateLimit = require('express-rate-limit');
const nodemailer = require('nodemailer');
const cfg = require('./config');
const { db, settings } = require('./db');
const sec = require('./security');
const { esc } = require('./util');

const router = express.Router();
router.use(express.json({ limit: '20kb' }));

const tokenLimiter = rateLimit({ windowMs: 15 * 60e3, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false });
// Max 5 enquiries per IP per hour, and 20 per day
const enquiryLimiter = [
  rateLimit({ windowMs: 60 * 60e3, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, message: { ok: false, error: 'Too many requests. Please try again later or contact us on WhatsApp.' } }),
  rateLimit({ windowMs: 24 * 3600e3, limit: 20, standardHeaders: false, legacyHeaders: false, message: { ok: false, error: 'Too many requests today. Please contact us on WhatsApp.' } }),
];

router.get('/form-token', tokenLimiter, (req, res) => {
  res.set('Cache-Control', 'no-store').json({ t: sec.issueFormToken(), turnstile: cfg.turnstile.siteKey || null });
});

// Only accept posts coming from our own pages (blocks other websites and most scripts)
function sameOrigin(req) {
  const src = req.get('origin') || req.get('referer') || '';
  try { return new URL(src).host === req.get('host'); } catch { return false; }
}
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
const oneLine = (v, max) => clean(v, max).replace(/[\r\n]+/g, ' ');
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

router.post('/enquiry', enquiryLimiter, async (req, res) => {
  const b = req.body || {};
  const fail = (code, error) => res.status(code).json({ ok: false, error });
  // Pretend success for obvious bots so they do not learn what blocked them
  const silentDrop = why => { console.warn('[enquiry] blocked:', why); res.json({ ok: true }); };

  if (!req.is('application/json') || !sameOrigin(req)) return fail(403, 'Request blocked.');
  const tk = sec.checkFormToken(b.t); // checked first so every token can be used only once
  if (b.website || b.company_url) return silentDrop('honeypot');
  if (tk === 'fast') return silentDrop('too fast');
  if (tk) return fail(400, 'This form has expired. Please refresh the page and try again.');
  if (!(await sec.turnstileOk(b.cf, req.ip))) return fail(400, 'Please complete the verification check.');

  const e = {
    name: oneLine(b.name, 80), email: oneLine(b.email, 120).toLowerCase(), phone: oneLine(b.phone, 30),
    company: oneLine(b.company, 120), country: oneLine(b.country, 60), product: oneLine(b.product, 200),
    message: clean(b.message, 3000), page: oneLine(b.page, 200),
  };
  if (e.name.length < 2) return fail(400, 'Please enter your name.');
  if (!EMAIL_RE.test(e.email)) return fail(400, 'Please enter a valid email address.');
  if (e.phone && !/^[+()\d\s.-]{6,30}$/.test(e.phone)) return fail(400, 'Please enter a valid phone number.');
  if (e.message.length < 10) return fail(400, 'Please tell us a little more about your requirement (at least 10 characters).');
  const links = (e.message.match(/https?:\/\/|www\./gi) || []).length + (e.name.match(/https?:|www\./gi) || []).length;
  if (links > 2 || /<\s*a\s+href|\[url=/i.test(e.message)) return silentDrop('links');
  // Same email + same message within 24h = duplicate
  const dup = db.prepare("SELECT 1 FROM enquiries WHERE email = ? AND message = ? AND created_at > datetime('now','-1 day')").get(e.email, e.message);
  if (dup) return res.json({ ok: true });

  const info = db.prepare('INSERT INTO enquiries (name,email,phone,company,country,product,message,page,ip_hash) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(e.name, e.email, e.phone, e.company, e.country, e.product, e.message, e.page, sec.ipHash(req.ip));
  res.json({ ok: true });
  notify(Number(info.lastInsertRowid), e).catch(err => console.error('[mail] failed:', err.message));
});

// Email goes ONLY to the company inbox (never to the address typed in the form),
// so nobody can use this form to send spam to other people.
let transport = null;
async function notify(id, e) {
  const to = settings.get('notify_email') || cfg.notifyEmail;
  if (!cfg.smtp.host || !to) return;
  // Hard daily cap on notification mails (protects your mail account even under attack)
  const sentToday = db.prepare("SELECT COUNT(*) n FROM enquiries WHERE mailed = 1 AND created_at > datetime('now','-1 day')").get().n;
  if (sentToday >= 100) return;
  transport ||= nodemailer.createTransport({ host: cfg.smtp.host, port: cfg.smtp.port, secure: cfg.smtp.secure, auth: cfg.smtp.user ? { user: cfg.smtp.user, pass: cfg.smtp.pass } : undefined });
  const rows = [['Name', e.name], ['Email', e.email], ['Phone', e.phone], ['Company', e.company], ['Country', e.country], ['Product', e.product], ['Page', e.page]].filter(r => r[1]);
  await transport.sendMail({
    from: cfg.smtp.from, to, replyTo: { name: e.name, address: e.email },
    subject: `New website enquiry #${id} — ${e.name}${e.country ? ' (' + e.country + ')' : ''}`,
    text: rows.map(r => `${r[0]}: ${r[1]}`).join('\n') + `\n\nMessage:\n${e.message}\n\nOpen admin panel: ${cfg.siteUrl}${cfg.adminPath}/enquiries/${id}`,
    html: `<table cellpadding="6" style="font-family:Arial,sans-serif;font-size:14px">${rows.map(r => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td></tr>`).join('')}</table>
      <p style="font-family:Arial,sans-serif;font-size:14px;white-space:pre-wrap">${esc(e.message)}</p>
      <p><a href="${esc(cfg.siteUrl + cfg.adminPath)}/enquiries/${id}">Open in admin panel</a></p>`,
  });
  db.prepare('UPDATE enquiries SET mailed = 1 WHERE id = ?').run(id);
}

module.exports = router;
