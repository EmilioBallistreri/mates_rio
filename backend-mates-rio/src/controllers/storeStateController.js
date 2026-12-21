const StoreState = require('../models/StoreState');
const { verifyAdminRequest, setCorsHeaders } = require('../../../frontend-mates-rio/api/_admin-auth-helper');
const {
  sanitizeStateForStorage,
  sanitizeStateForPublic,
  sanitizeIncomingCustomerOrder,
  sanitizeIncomingCustomerUser,
  safeMergeCustomerArray,
  ADMIN_ONLY_WRITE_KEYS
} = require('../../../frontend-mates-rio/api/store-state');

const MAX_SSE_CLIENTS = 50;
const sseClients = new Set();

function broadcastPublicStateToClients(state) {
  const publicState = sanitizeStateForPublic(state);
  const payload = `data: ${JSON.stringify({ success: true, data: publicState })}\n\n`;
  sseClients.forEach((clientRes) => {
    try {
      clientRes.write(payload);
    } catch (e) {
      sseClients.delete(clientRes);
    }
  });
}

// GET /api/store-state (devuelve catálogo público para visitantes; estado completo solo a admin autenticado)
const getStoreState = (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const adminUser = verifyAdminRequest(req);
    const state = StoreState.getState();

    if (req.query && (req.query.metaOnly === '1' || req.query.metaOnly === 'true')) {
      return res.json({
        success: true,
        metaOnly: true,
        meta: {
          serverTime: Date.now(),
          updatedAt: state.updatedAt || 0,
          version: state.version || 1,
          storageMode: 'express-local',
          cloudPersistent: true,
          supabaseConfigured: false,
          cloudError: null
        }
      });
    }

    res.json({
      success: true,
      data: adminUser ? sanitizeStateForStorage(state) : sanitizeStateForPublic(state),
      meta: {
        serverTime: Date.now(),
        updatedAt: state.updatedAt || 0,
        version: state.version || 1,
        storageMode: 'express-local',
        cloudPersistent: true,
        authenticatedAdmin: Boolean(adminUser)
      }
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/store-state/stream (SSE tiempo real: solo catálogo público sanitizado y con límite de conexiones)
const streamStoreState = (req, res) => {
  if (sseClients.size >= MAX_SSE_CLIENTS) {
    return res.status(503).json({ success: false, message: 'Límite de conexiones en tiempo real alcanzado' });
  }

  setCorsHeaders(req, res, 'GET, OPTIONS');
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  const initialPublic = sanitizeStateForPublic(StoreState.getState());
  res.write(`data: ${JSON.stringify({ success: true, data: initialPublic })}\n\n`);

  sseClients.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': keep-alive\n\n');
    } catch (e) {
      clearInterval(heartbeat);
      sseClients.delete(res);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
};

// PATCH, PUT o POST /api/store-state (Admin: edición completa; Visitante: solo anexar pedidos/usuarios sanitizados)
const updateStoreState = (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const patch = req.body || {};
    const adminUser = verifyAdminRequest(req);

    const touchesAdminKeys =
      ADMIN_ONLY_WRITE_KEYS.some((k) => patch[k] !== undefined) ||
      Boolean(patch.forceTimestamp) ||
      Boolean(patch.migrateMedia);

    if (touchesAdminKeys && !adminUser) {
      return res.status(401).json({
        success: false,
        message: 'Se requiere sesión administrativa válida para modificar el catálogo o configuración.'
      });
    }

    let updated;
    if (adminUser) {
      updated = StoreState.updateState(patch, sanitizeStateForPublic);
    } else {
      const current = StoreState.getState();
      const safePatch = {};
      if (Array.isArray(patch.orders)) {
        const merged = safeMergeCustomerArray(current.orders, patch.orders, 'id', sanitizeIncomingCustomerOrder, 5);
        if (merged.added > 0) safePatch.orders = merged.merged;
      }
      if (Array.isArray(patch.wholesaleOrders)) {
        const merged = safeMergeCustomerArray(current.wholesaleOrders, patch.wholesaleOrders, 'id', sanitizeIncomingCustomerOrder, 5);
        if (merged.added > 0) safePatch.wholesaleOrders = merged.merged;
      }
      if (Array.isArray(patch.usersDb)) {
        const merged = safeMergeCustomerArray(current.usersDb, patch.usersDb, 'email', sanitizeIncomingCustomerUser, 3);
        if (merged.added > 0) safePatch.usersDb = merged.merged;
      }
      updated = Object.keys(safePatch).length > 0
        ? StoreState.updateState(safePatch, sanitizeStateForPublic)
        : current;
    }

    broadcastPublicStateToClients(updated);

    res.json({
      success: true,
      message: 'Estado global de la tienda sincronizado correctamente',
      data: adminUser ? sanitizeStateForStorage(updated) : sanitizeStateForPublic(updated)
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStoreState,
  streamStoreState,
  updateStoreState
};
