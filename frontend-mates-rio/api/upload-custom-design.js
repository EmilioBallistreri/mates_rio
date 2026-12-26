// ==========================================================================
// MATES RÍO: SUBIDA SEGURA DE VISTA PREVIA PNG DE DISEÑOS PERSONALIZADOS
// Permite a los clientes subir únicamente la vista previa PNG/JPEG generada
// por el Taller de Personalización (<= 800 KB, validación estricta de magic
// bytes, bloqueo de SVG y rate-limit por IP) para incluir el link de la imagen
// en el pedido de WhatsApp y en el Panel de Administración.
// ==========================================================================
const { setCorsHeaders } = require('./_admin-auth-helper');
const { uploadDataUrlToSupabaseStorage } = require('./upload-image');

const MAX_DESIGN_BYTES = 800 * 1024; // 800 KB máx.
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_UPLOADS_PER_WINDOW = 20;
const uploadsByIp = new Map();

function getClientIp(req) {
  const fwd = (req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip'])) || '';
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function checkAndIncrementRateLimit(ip) {
  const now = Date.now();
  const rec = uploadsByIp.get(ip);
  if (!rec || now > rec.resetAt) {
    uploadsByIp.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (rec.count >= MAX_UPLOADS_PER_WINDOW) return false;
  rec.count += 1;
  return true;
}

module.exports = async function handler(req, res) {
  setCorsHeaders(req, res, 'POST, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const ip = getClientIp(req);
  if (!checkAndIncrementRateLimit(ip)) {
    return res.status(429).json({
      success: false,
      message: 'Demasiadas subidas en poco tiempo. Intentá nuevamente en unos minutos.'
    });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  } catch (e) {
    return res.status(400).json({ success: false, message: 'JSON inválido' });
  }

  const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl.trim() : '';
  if (!/^data:image\/(png|jpeg|jpg);base64,/i.test(dataUrl)) {
    return res.status(400).json({
      success: false,
      message: 'Solo se permiten vistas previas PNG o JPEG en base64.'
    });
  }

  // Validación previa de tamaño antes de decodificar
  const approxBytes = Math.ceil((dataUrl.length * 3) / 4);
  if (approxBytes > MAX_DESIGN_BYTES + 4096) {
    return res.status(413).json({
      success: false,
      message: 'La imagen del diseño supera los 800 KB permitidos.'
    });
  }

  try {
    const productHint = String(body.productId || 'diseno').replace(/[^a-z0-9_-]/gi, '').slice(0, 32) || 'diseno';
    const result = await uploadDataUrlToSupabaseStorage(dataUrl, {
      folder: 'custom-designs',
      filename: `personalizado_${productHint}`
    });
    if (!result || !result.success) {
      return res.status((result && result.status) || 502).json(result || { success: false, message: 'Error subiendo diseño' });
    }
    return res.status(200).json({
      success: true,
      url: result.url,
      path: result.path
    });
  } catch (e) {
    console.error('upload-custom-design error:', e.message);
    return res.status(502).json({ success: false, message: 'Error de red guardando vista previa del diseño' });
  }
};
