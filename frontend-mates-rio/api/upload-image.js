// ==========================================================================
// MATES RÍO: SUBIDA DE IMÁGENES A SUPABASE STORAGE (CDN PÚBLICO)
// Protegido con autenticación de administrador (HMAC Bearer token).
// ==========================================================================
const { verifyAdminRequest } = require('./_admin-auth-helper');

function normalizeSupabaseOrigin(rawUrl) {
  const cleaned = String(rawUrl || '').trim();
  if (!cleaned) return '';
  try {
    const parsed = new URL(cleaned);
    return parsed.origin;
  } catch (e) {
    return cleaned.replace(/\/(rest|storage)\/v1\/?$/i, '').replace(/\/+$/, '');
  }
}

function getSupabaseStorageConfig() {
  const url = normalizeSupabaseOrigin(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '').trim();
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET || 'mates-rio-media').trim();
  if (!url || !key) return null;
  return { url, key, bucket };
}

function buildSupabaseHeaders(key, extra = {}) {
  const headers = { apikey: key, ...extra };
  if (!key.startsWith('sb_secret_') && !key.startsWith('sb_publishable_')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

function parseDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return null;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;

  const header = dataUrl.slice(5, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  const isBase64 = header.includes(';base64');
  const mime = (header.split(';')[0] || 'image/jpeg').toLowerCase().trim();

  const allowedMimes = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/svg+xml': 'svg',
    'image/gif': 'gif'
  };
  const ext = allowedMimes[mime];
  if (!ext) return null;

  const buffer = isBase64
    ? Buffer.from(body, 'base64')
    : Buffer.from(decodeURIComponent(body), 'utf8');

  return { mime: mime === 'image/jpg' ? 'image/jpeg' : mime, ext, buffer };
}

function sanitizeSegment(str, fallback) {
  const cleaned = String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

async function uploadDataUrlToSupabaseStorage(dataUrl, opts = {}) {
  const sb = getSupabaseStorageConfig();
  if (!sb) return { success: false, fallback: true, message: 'Supabase Storage no configurado' };

  const parsed = parseDataUrl(dataUrl);
  if (!parsed) return { success: false, message: 'Formato de imagen no soportado' };
  if (parsed.buffer.length > 4 * 1024 * 1024) {
    return { success: false, status: 413, message: 'La imagen supera los 4 MB permitidos' };
  }

  const folder = sanitizeSegment(opts.folder, 'uploads');
  const baseName = sanitizeSegment((opts.filename || '').replace(/\.[^/.]+$/, ''), 'img');
  const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const objectPath = `${folder}/${baseName}_${uniqueSuffix}.${parsed.ext}`;

  const uploadEndpoint = `${sb.url}/storage/v1/object/${encodeURIComponent(sb.bucket)}/${objectPath}`;
  const uploadRes = await fetch(uploadEndpoint, {
    method: 'POST',
    headers: buildSupabaseHeaders(sb.key, {
      'Content-Type': parsed.mime,
      'x-upsert': 'true',
      'cache-control': '31536000'
    }),
    body: parsed.buffer
  });

  if (!uploadRes.ok) {
    const errText = await uploadRes.text().catch(() => '');
    return {
      success: false,
      fallback: true,
      status: 502,
      message: `Error subiendo a Supabase Storage (${uploadRes.status}): ${errText.slice(0, 200)}`
    };
  }

  const publicUrl = `${sb.url}/storage/v1/object/public/${encodeURIComponent(sb.bucket)}/${objectPath}`;
  return {
    success: true,
    url: publicUrl,
    path: objectPath,
    storage: 'supabase',
    bytes: parsed.buffer.length
  };
}

async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Token');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  // Verificar autenticación de administrador antes de permitir subidas a Storage
  const adminUser = verifyAdminRequest(req);
  if (!adminUser) {
    return res.status(401).json({
      success: false,
      message: 'Sesión administrativa requerida para subir archivos.'
    });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  } catch (e) {
    return res.status(400).json({ success: false, message: 'JSON inválido' });
  }

  try {
    const result = await uploadDataUrlToSupabaseStorage(body.dataUrl, {
      folder: body.folder || 'uploads',
      filename: body.filename || 'img'
    });
    if (!result.success) {
      return res.status(result.fallback ? 200 : (result.status || 400)).json(result);
    }
    return res.status(200).json(result);
  } catch (e) {
    return res.status(502).json({
      success: false,
      fallback: true,
      message: `Error de red subiendo imagen: ${e.message}`
    });
  }
}

handler.uploadDataUrlToSupabaseStorage = uploadDataUrlToSupabaseStorage;
module.exports = handler;
