const fs = require('fs');
const path = require('path');
const { verifyAdminRequest } = require('./_admin-auth-helper');
const { uploadDataUrlToSupabaseStorage } = require('./upload-image');

const TMP_STATE_FILE = path.join('/tmp', 'mates_rio_store_state.json');
const STATIC_STATE_FILE = path.join(__dirname, '../assets/store-state.json');

// Claves que requieren sesión administrativa autenticada para modificarse
const ADMIN_ONLY_KEYS = [
  'customProducts',
  'editedProducts',
  'deletedProducts',
  'inventory',
  'categories',
  'homeSlides',
  'specialOccasion',
  'customizationPricing',
  'customizerIcons',
  'deletedCustomizerIcons',
  'customizerTemplates',
  'deletedCustomizerTemplates',
  'themeMode',
  'supplierPurchases',
  'wholesaleClients',
  'wholesaleAccounts',
  'auditLog'
];

// Claves donde los clientes de la tienda pueden anexar pedidos/registros
const CUSTOMER_APPEND_KEYS = ['orders', 'wholesaleOrders', 'usersDb'];

const ALLOWED_KEYS = [...ADMIN_ONLY_KEYS, ...CUSTOMER_APPEND_KEYS];

let memoryState = {
  customProducts: null,
  editedProducts: null,
  deletedProducts: null,
  inventory: null,
  categories: null,
  homeSlides: null,
  specialOccasion: null,
  customizationPricing: null,
  customizerIcons: null,
  deletedCustomizerIcons: null,
  customizerTemplates: null,
  deletedCustomizerTemplates: null,
  themeMode: 'light',
  supplierPurchases: null,
  orders: null,
  wholesaleOrders: null,
  wholesaleClients: null,
  wholesaleAccounts: null,
  usersDb: null,
  auditLog: null,
  version: 1,
  updatedAt: 0
};

function normalizeSupabaseOrigin(rawUrl) {
  const cleaned = String(rawUrl || '').trim();
  if (!cleaned) return '';
  try {
    const parsed = new URL(cleaned);
    return parsed.origin;
  } catch (e) {
    return cleaned.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  }
}

function getSupabaseConfig() {
  const url = normalizeSupabaseOrigin(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '').trim();
  const table = (process.env.SUPABASE_STATE_TABLE || 'store_state').trim();
  if (!url || !key) return null;
  return { url, key, table };
}

function buildSupabaseHeaders(key, extra = {}) {
  const headers = { apikey: key, ...extra };
  if (!key.startsWith('sb_secret_') && !key.startsWith('sb_publishable_')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

function readCandidateFile(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
      }
    }
  } catch (e) {}
  return null;
}

function readTmpState() {
  const candidates = [
    readCandidateFile(STATIC_STATE_FILE),
    readCandidateFile(TMP_STATE_FILE)
  ].filter(Boolean);

  candidates.forEach((cand) => {
    const candTs = Number(cand.updatedAt || 0);
    const candVer = Number(cand.version || 0);
    const memTs = Number(memoryState.updatedAt || 0);
    const memVer = Number(memoryState.version || 0);
    if (candTs > memTs || (candTs === memTs && candVer > memVer)) {
      memoryState = { ...memoryState, ...cand };
    }
  });

  return memoryState;
}

function writeTmpState(stateObj) {
  try {
    fs.writeFileSync(TMP_STATE_FILE, JSON.stringify(stateObj), 'utf8');
  } catch (e) {}
}

function sanitizeStateForStorage(stateObj) {
  const clean = {
    version: Number(stateObj.version) || 1,
    updatedAt: Number(stateObj.updatedAt) || 0
  };
  ALLOWED_KEYS.forEach((k) => {
    if (stateObj[k] !== undefined) {
      clean[k] = stateObj[k];
    }
  });
  return clean;
}

// Consulta ultra liviana (~100 bytes) para polling sin descargar el JSON completo
async function readSupabaseMetaOnly() {
  const sb = getSupabaseConfig();
  if (!sb || typeof fetch === 'undefined') return null;

  try {
    const endpoint = `${sb.url}/rest/v1/${encodeURIComponent(sb.table)}?id=eq.main&select=version,updated_at`;
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: buildSupabaseHeaders(sb.key, { Accept: 'application/json' }),
      cache: 'no-store'
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { _error: `Supabase META ${res.status}: ${errText.slice(0, 180)}`, _storageMode: 'supabase-error' };
    }
    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0) {
      return {
        version: Number(rows[0].version || 1),
        updatedAt: Number(rows[0].updated_at || 0),
        _storageMode: 'supabase'
      };
    }
    return { version: 1, updatedAt: 0, _storageMode: 'supabase' };
  } catch (e) {
    return { _error: `Supabase META exception: ${e.message}`, _storageMode: 'supabase-error' };
  }
}

async function readFromSupabase() {
  const sb = getSupabaseConfig();
  if (!sb || typeof fetch === 'undefined') return null;

  try {
    const endpoint = `${sb.url}/rest/v1/${encodeURIComponent(sb.table)}?id=eq.main&select=data,version,updated_at`;
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: buildSupabaseHeaders(sb.key, { Accept: 'application/json' }),
      cache: 'no-store'
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { _error: `Supabase GET ${res.status}: ${errText.slice(0, 180)}`, _storageMode: 'supabase-error' };
    }

    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0) {
      const row = rows[0];
      const dataObj = row && row.data && typeof row.data === 'object' ? row.data : {};
      return {
        ...dataObj,
        version: Number(row.version || dataObj.version || 1),
        updatedAt: Number(row.updated_at || dataObj.updatedAt || 0),
        _storageMode: 'supabase'
      };
    }

    return {
      version: 1,
      updatedAt: 0,
      _storageMode: 'supabase'
    };
  } catch (e) {
    return { _error: `Supabase GET exception: ${e.message}`, _storageMode: 'supabase-error' };
  }
}

async function writeToSupabase(stateObj) {
  const sb = getSupabaseConfig();
  if (!sb || typeof fetch === 'undefined') return null;

  const clean = sanitizeStateForStorage(stateObj);
  try {
    const endpoint = `${sb.url}/rest/v1/${encodeURIComponent(sb.table)}?on_conflict=id`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: buildSupabaseHeaders(sb.key, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      }),
      body: JSON.stringify({
        id: 'main',
        data: clean,
        version: clean.version,
        updated_at: clean.updatedAt
      })
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { mode: 'supabase-error', error: `Supabase UPSERT ${res.status}: ${errText.slice(0, 220)}` };
    }

    return { mode: 'supabase', error: null };
  } catch (e) {
    return { mode: 'supabase-error', error: `Supabase UPSERT exception: ${e.message}` };
  }
}

// Migra automáticamente imágenes Base64 pesadas (> 15 KB) dentro del estado a Supabase Storage
async function migrateHeavyBase64Media(stateObj) {
  if (!getSupabaseConfig()) return 0;
  let migrated = 0;

  async function maybeUpload(val, folder, nameHint) {
    if (typeof val !== 'string' || !val.startsWith('data:image/') || val.length < 15000) {
      return val;
    }
    try {
      const res = await uploadDataUrlToSupabaseStorage(val, { folder, filename: nameHint || 'media' });
      if (res && res.success && res.url) {
        migrated++;
        return res.url;
      }
    } catch (e) {}
    return val;
  }

  // 1. Productos personalizados
  if (Array.isArray(stateObj.customProducts)) {
    for (const p of stateObj.customProducts) {
      if (!p || typeof p !== 'object') continue;
      p.image = await maybeUpload(p.image, 'products', p.id || p.name);
      if (Array.isArray(p.images)) {
        for (let i = 0; i < p.images.length; i++) {
          p.images[i] = await maybeUpload(p.images[i], 'products', `${p.id || 'prod'}_${i}`);
        }
      }
    }
  }

  // 2. Inventario
  if (stateObj.inventory && typeof stateObj.inventory === 'object') {
    for (const k of Object.keys(stateObj.inventory)) {
      const item = stateObj.inventory[k];
      if (!item || typeof item !== 'object') continue;
      item.image = await maybeUpload(item.image, 'products', k);
      if (Array.isArray(item.images)) {
        for (let i = 0; i < item.images.length; i++) {
          item.images[i] = await maybeUpload(item.images[i], 'products', `${k}_${i}`);
        }
      }
    }
  }

  // 3. Productos editados
  if (stateObj.editedProducts && typeof stateObj.editedProducts === 'object') {
    for (const k of Object.keys(stateObj.editedProducts)) {
      const item = stateObj.editedProducts[k];
      if (!item || typeof item !== 'object') continue;
      item.image = await maybeUpload(item.image, 'products', k);
      if (Array.isArray(item.images)) {
        for (let i = 0; i < item.images.length; i++) {
          item.images[i] = await maybeUpload(item.images[i], 'products', `${k}_${i}`);
        }
      }
    }
  }

  // 4. Slides / Banners y Categorías
  if (Array.isArray(stateObj.homeSlides)) {
    for (const s of stateObj.homeSlides) {
      if (s && typeof s === 'object') {
        s.image = await maybeUpload(s.image, 'slides', s.id || s.title);
      }
    }
  }
  if (Array.isArray(stateObj.categories)) {
    for (const c of stateObj.categories) {
      if (c && typeof c === 'object') {
        c.image = await maybeUpload(c.image, 'categories', c.id || c.name);
      }
    }
  }

  // 5. Plantillas e Íconos pesados del personalizador
  if (Array.isArray(stateObj.customizerTemplates)) {
    for (const t of stateObj.customizerTemplates) {
      if (!t || typeof t !== 'object') continue;
      t.file = await maybeUpload(t.file, 'templates', t.id || t.name);
      if (Array.isArray(t.items)) {
        for (const it of t.items) {
          if (it && typeof it === 'object' && it.file) {
            it.file = await maybeUpload(it.file, 'templates', t.id || 'tpl');
          }
        }
      }
    }
  }
  if (Array.isArray(stateObj.customizerIcons)) {
    for (const ic of stateObj.customizerIcons) {
      if (!ic || typeof ic !== 'object') continue;
      ic.file = await maybeUpload(ic.file, 'icons', ic.id || ic.name);
      if (ic.fileBlack) ic.fileBlack = await maybeUpload(ic.fileBlack, 'icons', `${ic.id || 'ic'}_b`);
      if (ic.fileWhite) ic.fileWhite = await maybeUpload(ic.fileWhite, 'icons', `${ic.id || 'ic'}_w`);
    }
  }

  return migrated;
}

// Fusión segura para claves públicas de clientes (solo agrega entradas nuevas por id/email, nunca borra pedidos previos)
function safeMergeCustomerArray(existingArr, incomingArr, idField) {
  const base = Array.isArray(existingArr) ? [...existingArr] : [];
  if (!Array.isArray(incomingArr)) return base;
  const existingKeys = new Set(base.map((x) => x && x[idField]).filter(Boolean));
  incomingArr.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const key = item[idField];
    if (key && !existingKeys.has(key)) {
      base.unshift(item);
      existingKeys.add(key);
    }
  });
  return base;
}

async function readFromCloudStore() {
  const sb = getSupabaseConfig();
  if (sb) return await readFromSupabase();

  const kvUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const kvToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (kvUrl && kvToken && typeof fetch !== 'undefined') {
    try {
      const res = await fetch(`${kvUrl.replace(/\/$/, '')}/get/mates_rio_store_state`, {
        headers: { Authorization: `Bearer ${kvToken}` },
        cache: 'no-store'
      });
      if (res.ok) {
        const json = await res.json();
        const raw = json && json.result;
        if (raw) {
          const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (parsed && typeof parsed === 'object') return { ...parsed, _storageMode: 'kv' };
        }
        return { version: 1, updatedAt: 0, _storageMode: 'kv' };
      }
    } catch (e) {}
  }

  return null;
}

async function writeToCloudStore(stateObj) {
  const sb = getSupabaseConfig();
  if (sb) return await writeToSupabase(stateObj);

  const kvUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const kvToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (kvUrl && kvToken && typeof fetch !== 'undefined') {
    try {
      const res = await fetch(`${kvUrl.replace(/\/$/, '')}/set/mates_rio_store_state`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kvToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(sanitizeStateForStorage(stateObj))
      });
      if (res.ok) return { mode: 'kv', error: null };
      return { mode: 'kv-error', error: `KV HTTP ${res.status}` };
    } catch (e) {
      return { mode: 'kv-error', error: e.message };
    }
  }

  return { mode: 'local-tmp', error: null };
}

async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Token');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const sbConfigured = Boolean(getSupabaseConfig());

  // Modo liviano GET ?metaOnly=1 (ahorra ~99.9% de ancho de banda en polling)
  const isMetaOnly = req.method === 'GET' && (
    (req.query && (req.query.metaOnly === '1' || req.query.metaOnly === 'true')) ||
    (typeof req.url === 'string' && req.url.includes('metaOnly=1'))
  );

  if (isMetaOnly) {
    if (sbConfigured) {
      const metaRow = await readSupabaseMetaOnly();
      if (metaRow && !metaRow._error) {
        return res.status(200).json({
          success: true,
          metaOnly: true,
          meta: {
            serverTime: Date.now(),
            updatedAt: metaRow.updatedAt || 0,
            version: metaRow.version || 1,
            storageMode: 'supabase',
            cloudPersistent: true,
            supabaseConfigured: true,
            cloudError: null
          }
        });
      }
      if (metaRow && metaRow._error) {
        return res.status(200).json({
          success: true,
          metaOnly: true,
          meta: {
            serverTime: Date.now(),
            updatedAt: 0,
            version: 1,
            storageMode: 'supabase-error',
            cloudPersistent: false,
            supabaseConfigured: true,
            cloudError: metaRow._error
          }
        });
      }
    }

    const tmp = readTmpState();
    return res.status(200).json({
      success: true,
      metaOnly: true,
      meta: {
        serverTime: Date.now(),
        updatedAt: tmp.updatedAt || 0,
        version: tmp.version || 1,
        storageMode: 'local-tmp',
        cloudPersistent: false,
        supabaseConfigured: sbConfigured,
        cloudError: null
      }
    });
  }

  let current = readTmpState();
  let detectedStorageMode = sbConfigured ? 'supabase' : 'local-tmp';
  let cloudError = null;

  const cloudState = await readFromCloudStore();
  if (cloudState && typeof cloudState === 'object') {
    if (cloudState._storageMode) {
      detectedStorageMode = cloudState._storageMode;
    }
    if (cloudState._error) {
      cloudError = cloudState._error;
    } else {
      const cloudTs = Number(cloudState.updatedAt || 0);
      const curTs = Number(current.updatedAt || 0);
      if (detectedStorageMode === 'supabase' || detectedStorageMode === 'kv' || cloudTs >= curTs) {
        const cleanCloud = sanitizeStateForStorage(cloudState);
        current = { ...memoryState, ...cleanCloud };
        memoryState = current;
        writeTmpState(current);
      }
    }
  }

  const isPersistent = ['supabase', 'kv'].includes(detectedStorageMode);

  if (req.method === 'GET') {
    return res.status(200).json({
      success: true,
      data: sanitizeStateForStorage(current),
      meta: {
        serverTime: Date.now(),
        updatedAt: current.updatedAt || 0,
        version: current.version || 1,
        storageMode: detectedStorageMode,
        cloudPersistent: isPersistent,
        supabaseConfigured: sbConfigured,
        cloudError
      }
    });
  }

  if (req.method === 'PATCH' || req.method === 'PUT' || req.method === 'POST') {
    let patch = {};
    try {
      patch = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    } catch (e) {
      patch = {};
    }

    const adminUser = verifyAdminRequest(req);
    const touchesAdminKeys = ADMIN_ONLY_KEYS.some((k) => patch[k] !== undefined) || Boolean(patch.migrateMedia);

    if (touchesAdminKeys && !adminUser) {
      return res.status(401).json({
        success: false,
        message: 'Se requiere sesión administrativa válida para modificar el catálogo o configuración.'
      });
    }

    let changed = false;

    if (adminUser) {
      ALLOWED_KEYS.forEach((key) => {
        if (patch[key] !== undefined) {
          current[key] = patch[key];
          changed = true;
        }
      });
    } else {
      // Visitante/cliente sin sesión admin: solo se permite anexar nuevos pedidos o usuarios (nunca borrar ni editar catálogo)
      if (Array.isArray(patch.orders)) {
        current.orders = safeMergeCustomerArray(current.orders, patch.orders, 'id');
        changed = true;
      }
      if (Array.isArray(patch.wholesaleOrders)) {
        current.wholesaleOrders = safeMergeCustomerArray(current.wholesaleOrders, patch.wholesaleOrders, 'id');
        changed = true;
      }
      if (Array.isArray(patch.usersDb)) {
        current.usersDb = safeMergeCustomerArray(current.usersDb, patch.usersDb, 'email');
        changed = true;
      }
    }

    // Migrar automáticamente imágenes Base64 pesadas a Supabase Storage
    let migratedMediaCount = 0;
    if (adminUser && sbConfigured && (changed || patch.migrateMedia)) {
      migratedMediaCount = await migrateHeavyBase64Media(current);
      if (migratedMediaCount > 0) changed = true;
    }

    let writeResult = { mode: detectedStorageMode, error: cloudError };
    if (changed || patch.forceTimestamp) {
      current.version = (Number(current.version) || 0) + 1;
      current.updatedAt = Date.now();
      memoryState = current;
      writeTmpState(current);
      writeResult = await writeToCloudStore(current);
    }

    const finalMode = writeResult.mode || detectedStorageMode;
    const writeOk = !writeResult.error;
    const finalPersistent = writeOk && ['supabase', 'kv'].includes(finalMode);

    return res.status(writeOk ? 200 : 502).json({
      success: writeOk,
      message: writeOk
        ? (finalPersistent
          ? 'Estado global de la tienda guardado en la nube correctamente'
          : 'Guardado en modo temporal (falta configurar Supabase en Vercel)')
        : `Error guardando en la nube: ${writeResult.error}`,
      data: sanitizeStateForStorage(current),
      meta: {
        serverTime: Date.now(),
        updatedAt: current.updatedAt || 0,
        version: current.version || 1,
        storageMode: finalMode,
        cloudPersistent: finalPersistent,
        supabaseConfigured: sbConfigured,
        migratedMediaCount,
        cloudError: writeResult.error || null
      }
    });
  }

  return res.status(405).json({ success: false, message: 'Method not allowed' });
}

handler.readFromSupabase = readFromSupabase;
handler.writeToSupabase = writeToSupabase;
handler.sanitizeStateForStorage = sanitizeStateForStorage;
module.exports = handler;
