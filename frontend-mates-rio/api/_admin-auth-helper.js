const crypto = require('crypto');

// Hash SHA-256 de respaldo para transición sin cortar acceso si aún no se cargó ADMIN_PASSWORD en Vercel
// (Se recomienda configurar ADMIN_EMAIL, ADMIN_PASSWORD y ADMIN_AUTH_SECRET en Vercel Environment Variables)
const FALLBACK_EMAIL = 'mates.rio6@gmail.com';
const FALLBACK_PASS_SHA256 = '16ed083d7de3661ab54000bc8e3aff32bc92b4bfe81d25e9176c784bba561df1';

function getSigningSecret() {
  return (
    process.env.ADMIN_AUTH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    'mates-rio-fallback-hmac-key'
  ).trim();
}

function sha256Hex(str) {
  return crypto.createHash('sha256').update(String(str || ''), 'utf8').digest('hex');
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyAdminCredentials(email, password) {
  const normEmail = String(email || '').trim().toLowerCase();
  const rawPass = String(password || '');
  if (!normEmail || !rawPass) return null;

  const envEmail = (process.env.ADMIN_EMAIL || FALLBACK_EMAIL).trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSWORD;

  const emailMatches = safeEqual(normEmail, envEmail);
  if (!emailMatches) return null;

  const passMatches = envPass
    ? safeEqual(rawPass, envPass)
    : safeEqual(sha256Hex(rawPass), FALLBACK_PASS_SHA256);

  if (!passMatches) return null;

  return {
    email: envEmail,
    name: process.env.ADMIN_NAME || 'Administrador General Mates Río',
    role: 'Super Administrador'
  };
}

function signAdminToken(user) {
  const payload = {
    email: user.email,
    name: user.name,
    role: user.role,
    iat: Date.now(),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000 // 7 días
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyAdminTokenString(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || !payload.exp || Date.now() > Number(payload.exp)) return null;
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
  verifyAdminCredentials,
  signAdminToken,
  verifyAdminTokenString,
  verifyAdminRequest
};
