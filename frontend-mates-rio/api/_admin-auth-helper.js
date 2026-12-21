const crypto = require('crypto');

const DEFAULT_ALLOWED_ORIGINS = [
  'https://matesrio.com.ar',
  'https://www.matesrio.com.ar',
  'https://mates-rio.vercel.app',
  'http://localhost:5000',
  'http://localhost:5005',
  'http://127.0.0.1:5000',
  'http://127.0.0.1:5005'
];

function getAllowedOrigin(req) {
  const reqOrigin = String((req && req.headers && req.headers.origin) || '').trim();
  const host = String((req && req.headers && req.headers.host) || '').trim();
  const extraOrigins = String(process.env.ALLOWED_ORIGINS || process.env.FRONTEND_URL || process.env.PUBLIC_BASE_URL || '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);

  if (!reqOrigin) {
    return extraOrigins[0] || (host ? `https://${host}` : DEFAULT_ALLOWED_ORIGINS[0]);
  }

  const normalized = reqOrigin.replace(/\/$/, '');
  if (
    DEFAULT_ALLOWED_ORIGINS.includes(normalized) ||
    extraOrigins.includes(normalized) ||
    (host && (normalized === `https://${host}` || normalized === `http://${host}`)) ||
    /^https:\/\/mates-rio[a-z0-9-]*\.vercel\.app$/i.test(normalized)
  ) {
    return normalized;
  }

  return '';
}

function setCorsHeaders(req, res, methods = 'GET, POST, OPTIONS', extraHeaders = 'Content-Type, Authorization, X-Admin-Token') {
  const allowedOrigin = getAllowedOrigin(req);
  if (allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', extraHeaders);
}

function getSigningSecret() {
  return (process.env.ADMIN_AUTH_SECRET || process.env.JWT_SECRET || '').trim();
}

function isAdminAuthConfigured() {
  const secret = getSigningSecret();
  const hasPassword = Boolean((process.env.ADMIN_PASSWORD || '').trim() || (process.env.ADMIN_PASSWORD_HASH || '').trim());
  return Boolean(secret && secret.length >= 16 && hasPassword);
}

function sha256Hex(str) {
  return crypto.createHash('sha256').update(String(str || ''), 'utf8').digest('hex');
}

// Comparación en tiempo constante sin filtrar longitud (compara hashes HMAC de 32 bytes fijos)
function safeEqual(a, b) {
  const key = crypto.randomBytes(32);
  const hashA = crypto.createHmac('sha256', key).update(String(a || ''), 'utf8').digest();
  const hashB = crypto.createHmac('sha256', key).update(String(b || ''), 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyAdminCredentials(email, password) {
  if (!isAdminAuthConfigured()) return null;

  const normEmail = String(email || '').trim().toLowerCase();
  const rawPass = String(password || '');
  if (!normEmail || !rawPass) return null;

  const envEmail = (process.env.ADMIN_EMAIL || 'mates.rio6@gmail.com').trim().toLowerCase();
  const envPass = (process.env.ADMIN_PASSWORD || '').trim();
  const envPassHash = (process.env.ADMIN_PASSWORD_HASH || '').trim().toLowerCase();

  const emailMatches = safeEqual(normEmail, envEmail);
  if (!emailMatches) return null;

  let passMatches = false;
  if (envPass) {
    passMatches = safeEqual(rawPass, envPass);
  } else if (envPassHash) {
    passMatches = safeEqual(sha256Hex(rawPass), envPassHash);
  }

  if (!passMatches) return null;

  return {
    email: envEmail,
    name: process.env.ADMIN_NAME || 'Administrador General Mates Río',
    role: 'Super Administrador'
  };
}

function signAdminToken(user) {
  const secret = getSigningSecret();
  if (!secret || secret.length < 16) {
    throw new Error('ADMIN_AUTH_SECRET no configurado en el servidor');
  }
  const payload = {
    email: user.email,
    name: user.name,
    role: user.role,
    iat: Date.now(),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000 // 7 días
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyAdminTokenString(token) {
  const secret = getSigningSecret();
  if (!secret || secret.length < 16) return null;
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || !payload.exp || Date.now() > Number(payload.exp)) return null;
    if (!payload.role || !String(payload.role).toLowerCase().includes('admin')) return null;
    return payload;
  } catch (e) {
    return null;
  }
}

function extractBearerToken(req) {
  const auth = (req && req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  const alt = req && req.headers && (req.headers['x-admin-token'] || req.headers['X-Admin-Token']);
  return typeof alt === 'string' ? alt.trim() : '';
}

function verifyAdminRequest(req) {
  const token = extractBearerToken(req);
  return verifyAdminTokenString(token);
}

module.exports = {
  setCorsHeaders,
  getAllowedOrigin,
  isAdminAuthConfigured,
  safeEqual,
  verifyAdminCredentials,
  signAdminToken,
  verifyAdminTokenString,
  verifyAdminRequest
};
