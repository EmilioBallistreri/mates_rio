const fs = require('fs');
const path = require('path');
const { setCorsHeaders, verifyAdminRequest } = require('./_admin-auth-helper');
const { uploadDataUrlToSupabaseStorage } = require('./upload-image');

const TMP_STATE_FILE = path.join('/tmp', 'mates_rio_store_state.json');
const STATIC_STATE_FILE = path.join(__dirname, '../assets/store-state.json');

// Claves públicas de catálogo/configuración visibles para visitantes (solo editables por admin)
const PUBLIC_CATALOG_KEYS = [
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
  'themeMode'
];

// Claves privadas que solo puede leer/editar un administrador autenticado
const PRIVATE_ADMIN_KEYS = [
  'supplierPurchases',
  'wholesaleClients',
  'auditLog'
];

// Claves donde los clientes pueden anexar registros nuevos, pero solo el admin puede leer la lista completa
const CUSTOMER_APPEND_KEYS = ['orders', 'wholesaleOrders', 'usersDb', 'wholesaleAccounts'];

const ADMIN_ONLY_WRITE_KEYS = [...PUBLIC_CATALOG_KEYS, ...PRIVATE_ADMIN_KEYS];
const ALLOWED_KEYS = [...PUBLIC_CATALOG_KEYS, ...PRIVATE_ADMIN_KEYS, ...CUSTOMER_APPEND_KEYS];

const INTERNAL_PRODUCT_FIELDS = ['cost', 'supplierCost', 'retailMarginPercent', 'wholesaleMarginPercent'];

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
    return cleaned.replace(/\/(rest|storage)\/v1\/?$/i, '').replace(/\/+$/, '');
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

function stripInternalFieldsFromProduct(prod) {
  if (!prod || typeof prod !== 'object') return prod;
  const copy = { ...prod };
  INTERNAL_PRODUCT_FIELDS.forEach((f) => {
    delete copy[f];
  });
  return copy;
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

// Respuesta segura para visitantes sin sesión administrativa (sin PII, contraseñas, pedidos ni costos internos)
function sanitizeStateForPublic(stateObj) {
  const clean = {
    version: Number(stateObj.version) || 1,
    updatedAt: Number(stateObj.updatedAt) || 0
  };

  PUBLIC_CATALOG_KEYS.forEach((k) => {
    const val = stateObj[k];
    if (val === undefined) return;
    if (k === 'customProducts' && Array.isArray(val)) {
      clean[k] = val.map(stripInternalFieldsFromProduct);
    } else if ((k === 'editedProducts' || k === 'inventory') && val && typeof val === 'object' && !Array.isArray(val)) {
      const mapped = {};
      Object.keys(val).forEach((id) => {
        mapped[id] = stripInternalFieldsFromProduct(val[id]);
      });
      clean[k] = mapped;
    } else {
      clean[k] = val;
    }
  });

  return clean;
}

// Sanitiza órdenes creadas por visitantes anónimos: impide inyectar pagos confirmados falsos
function sanitizeIncomingCustomerOrder(order) {
  if (!order || typeof order !== 'object') return null;
  const id = String(order.id || order.orderId || '').trim().slice(0, 80);
  if (!id) return null;

  const clean = { ...order, id };
  delete clean.mpVerifiedPaid;
  delete clean.mpPaymentId;
  delete clean.mpPaymentStatus;
  delete clean.paidAt;

  const payMethod = String(clean.paymentMethod || '').toLowerCase();
  if (payMethod.includes('mercado')) {
    clean.status = 'Pendiente de pago (Mercado Pago)';
    clean.mpVerifiedPaid = false;
  } else {
    const rawStatus = String(clean.status || '');
    if (rawStatus.toLowerCase().includes('pagado') || rawStatus.toLowerCase().includes('aprobado')) {
      clean.status = 'Confirmado - Pendiente de verificación';
    }
  }
  return clean;
}

// Sanitiza registros públicos de usuarios: fuerza role='customer' y jamás almacena contraseñas en texto plano
function sanitizeIncomingCustomerUser(user) {
  if (!user || typeof user !== 'object') return null;
  const email = String(user.email || '').trim().toLowerCase().slice(0, 140);
  if (!email || !email.includes('@')) return null;

  return {
    name: String(user.name || email.split('@')[0]).trim().slice(0, 120),
    email,
    phone: String(user.phone || '').trim().slice(0, 40),
    role: 'customer',
    createdAt: user.createdAt || new Date().toISOString()
  };
}

// Sanitiza altas públicas de cuentas mayoristas (comercios)
function sanitizeIncomingWholesaleAccount(acc) {
  if (!acc || typeof acc !== 'object') return null;
  const id = String(acc.id || '').trim().slice(0, 80);
  const businessName = String(acc.businessName || acc.ownerName || '').trim().slice(0, 140);
  if (!id || !businessName) return null;

  return {
    id,
    businessName,
    ownerName: String(acc.ownerName || businessName).trim().slice(0, 120),
    city: String(acc.city || acc.location || '').trim().slice(0, 100),
    location: String(acc.location || acc.city || '').trim().slice(0, 120),
    phone: String(acc.phone || '').trim().slice(0, 40),
    createdAt: acc.createdAt || new Date().toISOString()
  };
}

// Descuento seguro de inventario del lado del servidor para órdenes nuevas por transferencia
function deductInventoryForTransferOrders(inventoryObj, newlyAddedOrders) {
  if (!inventoryObj || typeof inventoryObj !== 'object' || !Array.isArray(newlyAddedOrders) || newlyAddedOrders.length === 0) {
    return;
  }
  for (const order of newlyAddedOrders) {
    if (!order || typeof order !== 'object') continue;
    const payMethod = String(order.paymentMethod || '').toLowerCase();
    // Para Mercado Pago el stock se descuenta únicamente en el webhook oficial al aprobarse el pago
    if (payMethod.includes('mercado')) continue;
    const orderItems = Array.isArray(order.itemsDetail)
      ? order.itemsDetail
      : (Array.isArray(order.items) ? order.items : []);
    for (const it of orderItems) {
      if (!it || typeof it !== 'object') continue;
      const baseId = String(it.productId || it.id || '')
        .replace(/_custom_\d+$/, '')
        .replace(/__[a-z0-9_-]+$/i, '');
      const qty = Math.max(1, parseInt(it.quantity || it.qty, 10) || 1);
      if (baseId && inventoryObj[baseId] && typeof inventoryObj[baseId].stock === 'number') {
        inventoryObj[baseId].stock = Math.max(0, inventoryObj[baseId].stock - qty);
        inventoryObj[baseId].inStock = inventoryObj[baseId].stock > 0;
      }
    }
  }
}

// Fusión segura para claves públicas de clientes (solo agrega entradas nuevas, case-insensitive en email, sin borrar previos)
function safeMergeCustomerArray(existingArr, incomingArr, idField, sanitizerFn, maxNewPerReq = 10) {
  const base = Array.isArray(existingArr) ? [...existingArr] : [];
  if (!Array.isArray(incomingArr)) return { merged: base, added: 0, addedItems: [] };

  const normKey = (v) => (idField === 'email' ? String(v || '').trim().toLowerCase() : String(v || '').trim());
  const existingKeys = new Set(base.map((x) => x && normKey(x[idField])).filter(Boolean));

  let added = 0;
  const addedItems = [];
  for (const rawItem of incomingArr) {
    if (added >= maxNewPerReq) break;
    const item = typeof sanitizerFn === 'function' ? sanitizerFn(rawItem) : rawItem;
    if (!item || typeof item !== 'object') continue;
    const key = normKey(item[idField]);
    if (key && !existingKeys.has(key)) {
      base.unshift(item);
      existingKeys.add(key);
      addedItems.push(item);
      added++;
    }
  }

  return { merged: base.slice(0, 1000), added, addedItems };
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
      console.error('Supabase META error:', res.status, errText.slice(0, 180));
      return { _error: `Error leyendo metadatos (${res.status})`, _storageMode: 'supabase-error' };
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
    console.error('Supabase META exception:', e.message);
    return { _error: 'Error de red consultando metadatos', _storageMode: 'supabase-error' };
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
      console.error('Supabase GET error:', res.status, errText.slice(0, 180));
      return { _error: `Error leyendo base de datos (${res.status})`, _storageMode: 'supabase-error' };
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
    console.error('Supabase GET exception:', e.message);
    return { _error: 'Error de red consultando base de datos', _storageMode: 'supabase-error' };
  }
}

async function writeToSupabase(stateObj, expectedPrevVersion = null) {
  const sb = getSupabaseConfig();
  if (!sb || typeof fetch === 'undefined') return null;

  const clean = sanitizeStateForStorage(stateObj);
  try {
    // Control de concurrencia optimista: si conocemos la versión previa, usar PATCH condicional ?id=eq.main&version=eq.<prev>
    if (expectedPrevVersion !== null && Number.isInteger(expectedPrevVersion) && expectedPrevVersion > 0) {
      const patchEndpoint = `${sb.url}/rest/v1/${encodeURIComponent(sb.table)}?id=eq.main&version=eq.${expectedPrevVersion}`;
      const patchRes = await fetch(patchEndpoint, {
        method: 'PATCH',
        headers: buildSupabaseHeaders(sb.key, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify({
          data: clean,
          version: clean.version,
          updated_at: clean.updatedAt
        })
      });

      if (patchRes.ok) {
        const updatedRows = await patchRes.json().catch(() => []);
        if (Array.isArray(updatedRows) && updatedRows.length > 0) {
          return { mode: 'supabase', error: null };
        }
        // 0 filas actualizadas: conflicto de versión concurrente (o la fila aún no existe)
        const check = await readSupabaseMetaOnly();
        if (check && !check._error && Number(check.version || 0) !== expectedPrevVersion && Number(check.updatedAt || 0) > 0) {
          return { mode: 'supabase-conflict', conflict: true, error: 'Conflicto de versión concurrente' };
        }
      } else {
        const errText = await patchRes.text().catch(() => '');
        console.error('Supabase PATCH error:', patchRes.status, errText.slice(0, 220));
        return { mode: 'supabase-error', error: `Error guardando en base de datos (${patchRes.status})` };
      }
    }

    // Fallback inicial cuando la fila 'main' todavía no existe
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
      console.error('Supabase UPSERT error:', res.status, errText.slice(0, 220));
      return { mode: 'supabase-error', error: `Error guardando en base de datos (${res.status})` };
    }

    return { mode: 'supabase', error: null };
  } catch (e) {
    console.error('Supabase UPSERT exception:', e.message);
    return { mode: 'supabase-error', error: 'Error de red guardando en base de datos' };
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
      return { _error: `KV HTTP ${res.status}`, _storageMode: 'kv-error' };
    } catch (e) {
      return { _error: 'Error de red consultando KV', _storageMode: 'kv-error' };
    }
  }

  return null;
}

async function writeToCloudStore(stateObj, expectedPrevVersion = null) {
  const sb = getSupabaseConfig();
  if (sb) return await writeToSupabase(stateObj, expectedPrevVersion);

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
      return { mode: 'kv-error', error: 'Error de red guardando en KV' };
    }
  }

  return { mode: 'local-tmp', error: null };
}

async function handler(req, res) {
  setCorsHeaders(req, res, 'GET, POST, PUT, PATCH, OPTIONS');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const sbConfigured = Boolean(getSupabaseConfig());
  const adminUser = verifyAdminRequest(req);

  // Modo liviano GET ?metaOnly=1 (parsing exacto de query string)
  let metaParam = '';
  if (req.query && req.query.metaOnly !== undefined) {
    metaParam = String(req.query.metaOnly);
  } else if (typeof req.url === 'string' && req.url.includes('?')) {
    try {
      metaParam = new URL(req.url, 'http://localhost').searchParams.get('metaOnly') || '';
    } catch (e) {}
  }
  const isMetaOnly = req.method === 'GET' && (metaParam === '1' || metaParam === 'true');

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
        return res.status(503).json({
          success: false,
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
        current = sanitizeStateForStorage(cloudState);
        memoryState = current;
        writeTmpState(current);
      }
    }
  }

  const isPersistent = ['supabase', 'kv'].includes(detectedStorageMode);

  if (req.method === 'GET') {
    const responseData = adminUser
      ? sanitizeStateForStorage(current)
      : sanitizeStateForPublic(current);

    return res.status(200).json({
      success: true,
      data: responseData,
      meta: {
        serverTime: Date.now(),
        updatedAt: current.updatedAt || 0,
        version: current.version || 1,
        storageMode: detectedStorageMode,
        cloudPersistent: isPersistent,
        supabaseConfigured: sbConfigured,
        authenticatedAdmin: Boolean(adminUser),
        cloudError
      }
    });
  }

  if (req.method === 'PATCH' || req.method === 'PUT' || req.method === 'POST') {
    // Seguridad contra pérdida de datos: si Supabase/KV falló al leer, abortar la escritura para no pisar la BD con estado vacío
    if (cloudError) {
      return res.status(503).json({
        success: false,
        message: 'No se pudo leer el estado actual de la nube; se abortó el guardado para proteger tus datos.'
      });
    }

    let patch = {};
    try {
      patch = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    } catch (e) {
      return res.status(400).json({ success: false, message: 'JSON inválido' });
    }

    const touchesAdminKeys =
      ADMIN_ONLY_WRITE_KEYS.some((k) => patch[k] !== undefined) ||
      Boolean(patch.migrateMedia) ||
      Boolean(patch.forceTimestamp);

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
      // Visitante/cliente sin sesión admin: solo se permite anexar pedidos sanitizados o registros de cliente/comercio
      if (Array.isArray(patch.orders)) {
        const resMerge = safeMergeCustomerArray(current.orders, patch.orders, 'id', sanitizeIncomingCustomerOrder, 5);
        if (resMerge.added > 0) {
          current.orders = resMerge.merged;
          deductInventoryForTransferOrders(current.inventory, resMerge.addedItems);
          changed = true;
        }
      }
      if (Array.isArray(patch.wholesaleOrders)) {
        const resMerge = safeMergeCustomerArray(current.wholesaleOrders, patch.wholesaleOrders, 'id', sanitizeIncomingCustomerOrder, 5);
        if (resMerge.added > 0) {
          current.wholesaleOrders = resMerge.merged;
          deductInventoryForTransferOrders(current.inventory, resMerge.addedItems);
          changed = true;
        }
      }
      if (Array.isArray(patch.usersDb)) {
        const resMerge = safeMergeCustomerArray(current.usersDb, patch.usersDb, 'email', sanitizeIncomingCustomerUser, 3);
        if (resMerge.added > 0) {
          current.usersDb = resMerge.merged;
          changed = true;
        }
      }
      if (Array.isArray(patch.wholesaleAccounts)) {
        const resMerge = safeMergeCustomerArray(current.wholesaleAccounts, patch.wholesaleAccounts, 'id', sanitizeIncomingWholesaleAccount, 3);
        if (resMerge.added > 0) {
          current.wholesaleAccounts = resMerge.merged;
          changed = true;
        }
      }
    }

    // Migrar automáticamente imágenes Base64 pesadas a Supabase Storage
    let migratedMediaCount = 0;
    if (adminUser && sbConfigured && (changed || patch.migrateMedia)) {
      migratedMediaCount = await migrateHeavyBase64Media(current);
      if (migratedMediaCount > 0) changed = true;
    }

    let writeResult = { mode: detectedStorageMode, error: null };
    if (changed || (adminUser && patch.forceTimestamp)) {
      const prevVersion = Number(current.version) || 1;
      current.version = prevVersion + 1;
      current.updatedAt = Date.now();
      memoryState = current;
      writeTmpState(current);
      writeResult = await writeToCloudStore(current, prevVersion);

      // Si hubo conflicto de versión concurrente, re-leer de la nube, reaplicar patch y reintentar 1 vez
      if (writeResult && writeResult.conflict) {
        const fresh = await readFromCloudStore();
        if (fresh && !fresh._error) {
          const freshClean = sanitizeStateForStorage(fresh);
          const freshPrev = Number(freshClean.version) || 1;
          if (adminUser) {
            ALLOWED_KEYS.forEach((key) => {
              if (patch[key] !== undefined) freshClean[key] = patch[key];
            });
          } else {
            if (Array.isArray(patch.orders)) {
              const r1 = safeMergeCustomerArray(freshClean.orders, patch.orders, 'id', sanitizeIncomingCustomerOrder, 5);
              freshClean.orders = r1.merged;
              deductInventoryForTransferOrders(freshClean.inventory, r1.addedItems);
            }
            if (Array.isArray(patch.wholesaleOrders)) {
              const r2 = safeMergeCustomerArray(freshClean.wholesaleOrders, patch.wholesaleOrders, 'id', sanitizeIncomingCustomerOrder, 5);
              freshClean.wholesaleOrders = r2.merged;
              deductInventoryForTransferOrders(freshClean.inventory, r2.addedItems);
            }
            if (Array.isArray(patch.usersDb)) {
              freshClean.usersDb = safeMergeCustomerArray(freshClean.usersDb, patch.usersDb, 'email', sanitizeIncomingCustomerUser, 3).merged;
            }
            if (Array.isArray(patch.wholesaleAccounts)) {
              freshClean.wholesaleAccounts = safeMergeCustomerArray(freshClean.wholesaleAccounts, patch.wholesaleAccounts, 'id', sanitizeIncomingWholesaleAccount, 3).merged;
            }
          }
          freshClean.version = freshPrev + 1;
          freshClean.updatedAt = Date.now();
          current = freshClean;
          memoryState = current;
          writeTmpState(current);
          writeResult = await writeToCloudStore(current, freshPrev);
        }
      }
    }

    const finalMode = writeResult.mode || detectedStorageMode;
    const writeOk = !writeResult.error;
    const finalPersistent = writeOk && ['supabase', 'kv'].includes(finalMode);

    const responseData = adminUser
      ? sanitizeStateForStorage(current)
      : sanitizeStateForPublic(current);

    return res.status(writeOk ? 200 : 502).json({
      success: writeOk,
      message: writeOk
        ? (finalPersistent
          ? 'Estado global de la tienda guardado en la nube correctamente'
          : 'Guardado en modo temporal (falta configurar Supabase en Vercel)')
        : `Error guardando en la nube: ${writeResult.error}`,
      data: responseData,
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
handler.readFromCloudStore = readFromCloudStore;
handler.writeToCloudStore = writeToCloudStore;
handler.sanitizeStateForStorage = sanitizeStateForStorage;
handler.sanitizeStateForPublic = sanitizeStateForPublic;
handler.sanitizeIncomingCustomerOrder = sanitizeIncomingCustomerOrder;
handler.sanitizeIncomingCustomerUser = sanitizeIncomingCustomerUser;
handler.safeMergeCustomerArray = safeMergeCustomerArray;
handler.ADMIN_ONLY_WRITE_KEYS = ADMIN_ONLY_WRITE_KEYS;
module.exports = handler;
