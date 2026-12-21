const {
  setCorsHeaders,
  isAdminAuthConfigured,
  verifyAdminCredentials,
  signAdminToken,
  verifyAdminRequest
} = require('./_admin-auth-helper');

// Rate limiter en memoria por IP (máx. 10 intentos fallidos cada 15 min por instancia)
const failedAttemptsByIp = new Map();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 10;

function getClientIp(req) {
  const fwd = (req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip'])) || '';
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function isRateLimited(ip) {
  const rec = failedAttemptsByIp.get(ip);
  if (!rec) return false;
  if (Date.now() > rec.resetAt) {
    failedAttemptsByIp.delete(ip);
    return false;
  }
  return rec.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(ip) {
  const now = Date.now();
  const rec = failedAttemptsByIp.get(ip);
  if (!rec || now > rec.resetAt) {
    failedAttemptsByIp.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    rec.count += 1;
  }
}

module.exports = async function handler(req, res) {
  setCorsHeaders(req, res, 'GET, POST, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    const verified = verifyAdminRequest(req);
    if (!verified) {
      return res.status(401).json({ success: false, authenticated: false });
    }
    return res.status(200).json({
      success: true,
      authenticated: true,
      user: {
        email: verified.email,
        name: verified.name,
        role: verified.role
      }
    });
  }

  if (req.method === 'POST') {
    if (!isAdminAuthConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'Autenticación de administrador no configurada en el servidor (definí ADMIN_PASSWORD y ADMIN_AUTH_SECRET en variables de entorno).'
      });
    }

    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      return res.status(429).json({
        success: false,
        message: 'Demasiados intentos fallidos. Esperá 15 minutos antes de volver a intentar.'
      });
    }

    let body = {};
    try {
      body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    } catch (e) {
      return res.status(400).json({ success: false, message: 'JSON inválido' });
    }

    const user = verifyAdminCredentials(body.email, body.password);
    if (!user) {
      recordFailedAttempt(ip);
      return res.status(401).json({
        success: false,
        message: 'Credenciales incorrectas. Verificá tu correo y contraseña de administrador.'
      });
    }

    failedAttemptsByIp.delete(ip);
    const token = signAdminToken(user);
    return res.status(200).json({
      success: true,
      token,
      user
    });
  }

  return res.status(405).json({ success: false, message: 'Method not allowed' });
};
