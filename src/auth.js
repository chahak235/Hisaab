'use strict';
// Login with phone + 4-digit PIN. Tokens are JWTs (HS256) signed with JWT_SECRET,
// kept in an httpOnly cookie. Roles: worker, certifier, admin.
const crypto = require('node:crypto');

const ROLES = ['worker', 'certifier', 'admin'];
const TOKEN_TTL_S = 60 * 60 * 24 * 30; // 30 days: workers shouldn't have to log in often

let SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET === 'change-me-to-a-long-random-string') {
  SECRET = crypto.randomBytes(32).toString('hex');
  if (process.env.NODE_ENV !== 'test') console.warn('[auth] JWT_SECRET not set: using a random one (logins reset on restart).');
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

function signJwt(payload, ttl = TOKEN_TTL_S) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + ttl };
  const data = b64url(JSON.stringify(header)) + '.' + b64url(JSON.stringify(body));
  const sig = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  return data + '.' + sig;
}

function verifyJwt(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [h, b, s] = parts;
  const expect = crypto.createHmac('sha256', SECRET).update(h + '.' + b).digest('base64url');
  const a = Buffer.from(s); const e = Buffer.from(expect);
  if (a.length !== e.length || !crypto.timingSafeEqual(a, e)) return null;
  try {
    const header = JSON.parse(Buffer.from(h, 'base64url').toString());
    if (header.alg !== 'HS256') return null;
    const body = JSON.parse(Buffer.from(b, 'base64url').toString());
    if (!body.exp || body.exp < Math.floor(Date.now() / 1000)) return null;
    return body;
  } catch { return null; }
}

// PINs are hashed with scrypt + a per-user salt. Never stored in plain text.
function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return salt + ':' + hash;
}

function checkPin(pin, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const test = crypto.scryptSync(String(pin), salt, 32);
  const real = Buffer.from(hash, 'hex');
  return real.length === test.length && crypto.timingSafeEqual(real, test);
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function sessionCookie(token, secure) {
  return `hisaab_token=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${TOKEN_TTL_S}${secure ? '; Secure' : ''}`;
}
const clearCookie = 'hisaab_token=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0';

// Returns the logged-in user payload {sub, role, name} or null.
function userFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie);
  let token = cookies.hisaab_token;
  const auth = req.headers.authorization || '';
  if (!token && auth.startsWith('Bearer ')) token = auth.slice(7);
  return verifyJwt(token);
}

// Simple in-memory lockout: 5 wrong PINs in 15 minutes locks that phone for 15 minutes.
const attempts = new Map();
function tooManyAttempts(phone) {
  const a = attempts.get(phone);
  return !!(a && a.count >= 5 && Date.now() - a.first < 15 * 60 * 1000);
}
function recordFailure(phone) {
  const a = attempts.get(phone);
  if (!a || Date.now() - a.first > 15 * 60 * 1000) attempts.set(phone, { count: 1, first: Date.now() });
  else a.count += 1;
}
function clearFailures(phone) { attempts.delete(phone); }

module.exports = {
  ROLES, signJwt, verifyJwt, hashPin, checkPin, parseCookies, sessionCookie, clearCookie,
  userFromRequest, tooManyAttempts, recordFailure, clearFailures,
};
