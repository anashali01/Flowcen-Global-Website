// Passwords, admin sessions, CSRF, and anti-spam form tokens.
const crypto = require('crypto');
const { db } = require('./db');
const cfg = require('./config');

// ---------- Passwords (scrypt, salted) ----------
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(pw, salt, 64, SCRYPT);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}
function verifyPassword(pw, stored) {
  const [alg, s, k] = String(stored).split('$');
  if (alg !== 'scrypt' || !s || !k) return false;
  const key = crypto.scryptSync(String(pw), Buffer.from(s, 'base64'), 64, SCRYPT);
  const want = Buffer.from(k, 'base64');
  return want.length === key.length && crypto.timingSafeEqual(key, want);
}
const DUMMY_HASH = hashPassword(crypto.randomBytes(16).toString('hex'));
function passwordProblem(pw) {
  if (typeof pw !== 'string' || pw.length < 10) return 'Password must be at least 10 characters.';
  if (pw.length > 200) return 'Password is too long.';
  if (!/[a-zA-Z]/.test(pw) || !/[0-9]/.test(pw)) return 'Use letters and numbers.';
  return '';
}

// ---------- Login with lockout ----------
const MAX_FAILS = 5, LOCK_MIN = 15;
function login(username, password) {
  const a = db.prepare('SELECT * FROM admins WHERE username = ?').get(String(username || '').trim().toLowerCase());
  if (!a) { verifyPassword(password, DUMMY_HASH); return { error: 'Wrong username or password.' }; } // same timing for unknown users
  if (a.locked_until > Date.now()) return { error: `Too many failed attempts. Try again after ${Math.ceil((a.locked_until - Date.now()) / 60000)} min.` };
  if (!verifyPassword(password, a.pass_hash)) {
    const failed = a.failed + 1;
    const lock = failed >= MAX_FAILS ? Date.now() + LOCK_MIN * 60000 : 0;
    db.prepare('UPDATE admins SET failed = ?, locked_until = ? WHERE id = ?').run(lock ? 0 : failed, lock, a.id);
    return { error: lock ? `Account locked for ${LOCK_MIN} minutes after ${MAX_FAILS} failed attempts.` : 'Wrong username or password.' };
  }
  db.prepare('UPDATE admins SET failed = 0, locked_until = 0 WHERE id = ?').run(a.id);
  return { admin: a };
}

// ---------- Sessions (stored hashed in the DB; cookie holds only a random id) ----------
const SESSION_HOURS = 8;
const COOKIE = cfg.cookieSecure ? '__Host-fg_admin' : 'fg_admin';
const sha = v => crypto.createHash('sha256').update(v).digest('hex');
function createSession(res, adminId) {
  const id = crypto.randomBytes(32).toString('base64url');
  const csrf = crypto.randomBytes(24).toString('base64url');
  db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now());
  db.prepare('INSERT INTO sessions (id, admin_id, csrf, expires, created_at) VALUES (?,?,?,?,?)').run(sha(id), adminId, csrf, Date.now() + SESSION_HOURS * 3600e3, Date.now());
  res.cookie(COOKIE, id, { httpOnly: true, sameSite: 'strict', secure: cfg.cookieSecure, path: '/', maxAge: SESSION_HOURS * 3600e3 });
}
function readCookie(req, name) {
  const m = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : '';
}
function getSession(req) {
  const id = readCookie(req, COOKIE);
  if (!id || id.length > 100) return null;
  const s = db.prepare('SELECT s.*, a.username FROM sessions s JOIN admins a ON a.id = s.admin_id WHERE s.id = ? AND s.expires > ?').get(sha(id), Date.now());
  return s || null;
}
function destroySession(req, res) {
  const id = readCookie(req, COOKIE);
  if (id) db.prepare('DELETE FROM sessions WHERE id = ?').run(sha(id));
  res.clearCookie(COOKIE, { path: '/', secure: cfg.cookieSecure, sameSite: 'strict', httpOnly: true });
}
const destroyAllSessions = adminId => db.prepare('DELETE FROM sessions WHERE admin_id = ?').run(adminId);
function csrfOk(req) {
  const t = req.body?._csrf, s = req.session;
  return !!(s && typeof t === 'string' && t.length === s.csrf.length && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(s.csrf)));
}

// ---------- Anti-spam form token ----------
// The page asks for a signed token when it loads. A submit is only accepted if the token is valid,
// at least MIN_SECONDS old (bots submit instantly), not older than MAX_HOURS, and never used before.
const MIN_SECONDS = 4, MAX_HOURS = 3;
const usedTokens = new Map();
const sign = v => crypto.createHmac('sha256', cfg.secret).update(v).digest('base64url');
function issueFormToken() {
  const body = `${Date.now()}.${crypto.randomBytes(9).toString('base64url')}`;
  return `${body}.${sign(body)}`;
}
function checkFormToken(token) {
  if (typeof token !== 'string' || token.length > 120) return 'bad';
  const i = token.lastIndexOf('.'), body = token.slice(0, i), mac = token.slice(i + 1);
  const want = sign(body);
  if (!mac || mac.length !== want.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(want))) return 'bad';
  const age = Date.now() - Number(body.split('.')[0]);
  if (age < MIN_SECONDS * 1000) return 'fast';
  if (age > MAX_HOURS * 3600e3) return 'expired';
  if (usedTokens.has(token)) return 'reused';
  usedTokens.set(token, Date.now());
  if (usedTokens.size > 5000) for (const [k, t] of usedTokens) if (Date.now() - t > MAX_HOURS * 3600e3) usedTokens.delete(k);
  return '';
}

// Optional Cloudflare Turnstile (free, invisible CAPTCHA). Enabled when both keys are set in .env.
async function turnstileOk(token, ip) {
  if (!cfg.turnstile.secret) return true;
  if (!token) return false;
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', body: new URLSearchParams({ secret: cfg.turnstile.secret, response: String(token).slice(0, 2048), remoteip: ip }),
    });
    return !!(await r.json()).success;
  } catch { return false; }
}
const ipHash = ip => sha(cfg.secret + '|' + ip).slice(0, 16); // store a hash, not the raw IP (privacy)

module.exports = {
  hashPassword, verifyPassword, passwordProblem, login, createSession, getSession, destroySession, destroyAllSessions,
  csrfOk, issueFormToken, checkFormToken, turnstileOk, ipHash, COOKIE,
};
