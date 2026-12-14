const fs = require('fs');
const path = require('path');

const TMP_STATE_FILE = path.join('/tmp', 'mates_rio_store_state.json');
const STATIC_STATE_FILE = path.join(__dirname, '../assets/store-state.json');

const ALLOWED_KEYS = [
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
  'orders',
  'wholesaleOrders',
  'wholesaleClients',
  'wholesaleAccounts',
  'usersDb',
  'auditLog'
];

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
  // Las nuevas claves sb_secret_ NO son JWT y deben ir solo en apikey (sin Authorization: Bearer)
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

async function readFromCloudStore() {
  // 1. Prioridad principal: Supabase PostgreSQL
  const sb = getSupabaseConfig();
  if (sb) {
    return await readFromSupabase();
  }

  // 2. Fallback: Upstash Redis / Vercel KV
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

  // 3. Fallback opcional: GitHub
  const ghToken = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const ghRepo = process.env.GITHUB_REPOSITORY || 'EmilioBallistreri/mates_rio';
  if (ghToken && typeof fetch !== 'undefined') {
    try {
      const res = await fetch(`https://api.github.com/repos/${ghRepo}/contents/frontend-mates-rio/assets/store-state.json`, {
        headers: {
          Authorization: `Bearer ${ghToken}`,
          Accept: 'application/vnd.github.v3+json',
          'User-Agent': 'mates-rio-sync'
        },
        cache: 'no-store'
      });
      if (res.ok) {
        const fileInfo = await res.json();
        if (fileInfo && fileInfo.content) {
          const contentStr = Buffer.from(fileInfo.content, 'base64').toString('utf8');
          const parsed = JSON.parse(contentStr);
          const dataObj = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
          return { ...dataObj, _storageMode: 'github' };
        }
      }
    } catch (e) {}
  }

  return null;
}

async function writeToCloudStore(stateObj) {
  // 1. Prioridad principal: Supabase PostgreSQL
  const sb = getSupabaseConfig();
  if (sb) {
    return await writeToSupabase(stateObj);
  }

  // 2. Fallback: Upstash Redis / Vercel KV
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

  // 3. Fallback opcional: GitHub
  const ghToken = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const ghRepo = process.env.GITHUB_REPOSITORY || 'EmilioBallistreri/mates_rio';
  if (ghToken && typeof fetch !== 'undefined') {
    try {
      let sha = null;
      const getRes = await fetch(`https://api.github.com/repos/${ghRepo}/contents/frontend-mates-rio/assets/store-state.json`, {
        headers: {
          Authorization: `Bearer ${ghToken}`,
          Accept: 'application/vnd.github.v3+json',
          'User-Agent': 'mates-rio-sync'
        }
      });
      if (getRes.ok) {
        const curFile = await getRes.json();
        sha = curFile.sha;
      }
      const newContent = Buffer.from(JSON.stringify({ success: true, data: sanitizeStateForStorage(stateObj) }, null, 2)).toString('base64');
      const putRes = await fetch(`https://api.github.com/repos/${ghRepo}/contents/frontend-mates-rio/assets/store-state.json`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${ghToken}`,
          Accept: 'application/vnd.github.v3+json',
          'Content-Type': 'application/json',
          'User-Agent': 'mates-rio-sync'
        },
        body: JSON.stringify({
          message: 'chore(sync): sincronizacion automatica de cambios admin en la nube',
          content: newContent,
          sha: sha || undefined
        })
      });
      if (putRes.ok) return { mode: 'github', error: null };
      return { mode: 'github-error', error: `GitHub HTTP ${putRes.status}` };
    } catch (e) {
      return { mode: 'github-error', error: e.message };
    }
  }

  return { mode: 'local-tmp', error: null };
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const sbConfigured = Boolean(getSupabaseConfig());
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
      // Cuando hay base persistente (Supabase/KV), la nube es siempre la fuente de verdad
      if (detectedStorageMode === 'supabase' || detectedStorageMode === 'kv' || cloudTs >= curTs) {
        const cleanCloud = sanitizeStateForStorage(cloudState);
        current = { ...memoryState, ...cleanCloud };
        memoryState = current;
        writeTmpState(current);
      }
    }
  }

  const isPersistent = ['supabase', 'kv', 'github'].includes(detectedStorageMode);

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

    let changed = false;

    ALLOWED_KEYS.forEach((key) => {
      if (patch[key] !== undefined) {
        current[key] = patch[key];
        changed = true;
      }
    });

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
    const finalPersistent = writeOk && ['supabase', 'kv', 'github'].includes(finalMode);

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
        cloudError: writeResult.error || null
      }
    });
  }

  return res.status(405).json({ success: false, message: 'Method not allowed' });
};
