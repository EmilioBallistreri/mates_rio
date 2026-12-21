// ==========================================================================
// VERCEL / SERVERLESS ENDPOINT: CREAR PREFERENCIA MERCADO PAGO - MATES RÍO
// - Lee MERCADOPAGO_ACCESS_TOKEN solo desde variables de entorno
// - Valida precios reales (minorista y escalas mayoristas B2B) contra catálogo/Supabase
// - Bloquea IDs desconocidos, Open Redirect en back_urls y secuestro de notification_url
// ==========================================================================
const fs = require('fs');
const path = require('path');
const { setCorsHeaders, getAllowedOrigin } = require('./_admin-auth-helper');
const { readFromCloudStore } = require('./store-state');

function loadInitialProductsMap() {
  const map = new Map();
  const candidatePaths = [
    path.join(__dirname, '../../backend-mates-rio/src/data/initialProducts.json'),
    path.join(__dirname, '../assets/initialProducts.json')
  ];

  for (const filePath of candidatePaths) {
    try {
      if (fs.existsSync(filePath)) {
        const list = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        if (Array.isArray(list)) {
          list.forEach((p) => {
            if (p && p.id) map.set(p.id, p);
          });
        }
        if (map.size > 0) break;
      }
    } catch (e) {}
  }

  return map;
}

async function buildAuthoritativePriceMap() {
  const map = loadInitialProductsMap();
  try {
    const state = await readFromCloudStore();
    if (state && !state._error) {
      if (Array.isArray(state.customProducts)) {
        state.customProducts.forEach((p) => {
          if (p && p.id) map.set(p.id, { ...(map.get(p.id) || {}), ...p });
        });
      }
      if (state.editedProducts && typeof state.editedProducts === 'object') {
        Object.keys(state.editedProducts).forEach((id) => {
          map.set(id, { ...(map.get(id) || {}), ...state.editedProducts[id] });
        });
      }
      if (state.inventory && typeof state.inventory === 'object') {
        Object.keys(state.inventory).forEach((id) => {
          const inv = state.inventory[id];
          if (inv && typeof inv === 'object') {
            map.set(id, { ...(map.get(id) || {}), ...inv });
          }
        });
      }
    }
  } catch (e) {}
  return map;
}

function getOfficialWholesaleTierPrice(prod, qty) {
  const baseWs = Number(prod.wholesalePrice) > 0
    ? Number(prod.wholesalePrice)
    : Math.round(Number(prod.price || 0) * 0.70);
  if (baseWs <= 0) return 0;
  const q = Number(qty) || 1;
  if (q > 300) return Math.round(baseWs * 0.78);
  if (q >= 100) return Math.round(baseWs * 0.85);
  if (q >= 50) return Math.round(baseWs * 0.92);
  return Math.round(baseWs);
}

function resolveSafeOrigin(req) {
  const envBase = (process.env.PUBLIC_BASE_URL || '').trim().replace(/\/$/, '');
  if (envBase) return envBase;
  const allowed = getAllowedOrigin(req);
  if (allowed) return allowed;
  const host = String((req && req.headers && req.headers.host) || '').trim();
  if (host) return `https://${host}`;
  return 'https://mates-rio.vercel.app';
}

function sanitizeBackUrl(rawUrl, safeOrigin, fallbackUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return fallbackUrl;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.origin === safeOrigin) return parsed.toString();
  } catch (e) {}
  return fallbackUrl;
}

module.exports = async function handler(req, res) {
  setCorsHeaders(req, res, 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Método no permitido. Utilizar POST.' });
  }

  const mpAccessToken = (process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim();
  if (!mpAccessToken) {
    return res.status(503).json({
      success: false,
      message: 'Pasarela de Mercado Pago no configurada en servidor. Cargá MERCADOPAGO_ACCESS_TOKEN en Vercel Environment Variables.'
    });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch (e) {
        return res.status(400).json({ success: false, message: 'JSON inválido' });
      }
    }
    body = body || {};

    const {
      items = [],
      payer = {},
      external_reference = '',
      shipping_cost = 0,
      back_urls = {},
      auto_return = 'approved',
      metadata = {}
    } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'La preferencia de pago debe contener al menos un producto'
      });
    }

    const priceMap = await buildAuthoritativePriceMap();
    const wantsWholesale = Boolean(metadata && (metadata.channel === 'mayorista' || metadata.isWholesale || metadata.isB2B));
    const totalOrderQty = items.reduce((sum, it) => sum + Math.max(1, parseInt(it.quantity, 10) || 1), 0);
    // Solo habilitar tarifa mayorista si realmente se cumple el mínimo mayorista (>= 5 unidades)
    const isEligibleWholesale = wantsWholesale && totalOrderQty >= 5;

    const mpItems = [];
    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx] || {};
      const rawId = String(item.productId || item.id || '').trim();
      const baseId = rawId
        .replace(/_custom_\d+$/, '')
        .replace(/__[a-z0-9_-]+$/i, '');
      const catalogProd = (rawId && priceMap.get(rawId)) || (baseId && priceMap.get(baseId)) || null;
      const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
      const clientPrice = Math.round(Number(item.unit_price || item.price || 0));

      // Bloquear IDs inventados cuando el catálogo está cargado (evita bypass de $1 ARS)
      if (!catalogProd && priceMap.size > 0) {
        return res.status(400).json({
          success: false,
          message: `El producto "${rawId || `item_${idx + 1}`}" no existe en el catálogo oficial.`
        });
      }

      let verifiedPrice = clientPrice;
      if (catalogProd) {
        const officialPrice = isEligibleWholesale
          ? getOfficialWholesaleTierPrice(catalogProd, Math.max(qty, totalOrderQty))
          : Math.round(Number(catalogProd.price || 0));
        if (officialPrice > 0 && clientPrice < officialPrice) {
          verifiedPrice = officialPrice;
        }
      }

      if (verifiedPrice < 1) {
        return res.status(400).json({
          success: false,
          message: 'Precio inválido detectado en los productos del pedido.'
        });
      }

      const pic = String(item.picture_url || item.image || '').trim();
      mpItems.push({
        id: (rawId || `item_${idx + 1}`).slice(0, 64),
        title: String(item.title || item.name || (catalogProd && catalogProd.name) || 'Producto Mates Río').substring(0, 255),
        description: item.description ? String(item.description).substring(0, 255) : undefined,
        picture_url: /^https?:\/\//i.test(pic) ? pic : undefined,
        quantity: qty,
        currency_id: 'ARS',
        unit_price: verifiedPrice
      });
    }

    const numShipping = Math.max(0, Math.round(Number(shipping_cost || 0)));
    if (numShipping > 0) {
      mpItems.push({
        id: 'shipping_cost',
        title: 'Costo de Envío y Despacho',
        quantity: 1,
        currency_id: 'ARS',
        unit_price: numShipping
      });
    }

    const cleanOrigin = resolveSafeOrigin(req);
    const isLocalhost = cleanOrigin.includes('localhost') || cleanOrigin.includes('127.0.0.1');
    const autoReturnVal = isLocalhost ? undefined : (auto_return || 'approved');
    const safeExtRef = String(external_reference || `RIO-${Date.now()}`).slice(0, 80);

    const defaultBackUrls = {
      success: `${cleanOrigin}/index.html?payment_status=approved&order_id=${encodeURIComponent(safeExtRef)}`,
      failure: `${cleanOrigin}/index.html?payment_status=failure&order_id=${encodeURIComponent(safeExtRef)}`,
      pending: `${cleanOrigin}/index.html?payment_status=pending&order_id=${encodeURIComponent(safeExtRef)}`
    };

    const finalBackUrls = {
      success: sanitizeBackUrl(back_urls.success, cleanOrigin, defaultBackUrls.success),
      failure: sanitizeBackUrl(back_urls.failure, cleanOrigin, defaultBackUrls.failure),
      pending: sanitizeBackUrl(back_urls.pending, cleanOrigin, defaultBackUrls.pending)
    };

    const preferencePayload = {
      items: mpItems,
      payer: {
        name: payer.name || 'Cliente Mates Río',
        surname: payer.surname || '',
        email: payer.email || 'ventas@matesrio.com.ar',
        phone: payer.phone ? { number: String(payer.phone).replace(/\D/g, '') } : undefined,
        identification: payer.dni ? { type: 'DNI', number: String(payer.dni).replace(/\D/g, '') } : undefined,
        address: payer.address ? {
          street_name: String(payer.address).substring(0, 255),
          zip_code: String(payer.zip || '').substring(0, 10)
        } : undefined
      },
      back_urls: finalBackUrls,
      ...(autoReturnVal ? { auto_return: autoReturnVal } : {}),
      ...(!isLocalhost ? { notification_url: `${cleanOrigin}/api/mercadopago-webhook` } : {}),
      external_reference: safeExtRef,
      statement_descriptor: 'MATES RIO',
      binary_mode: false,
      expires: false,
      metadata: {
        store: 'Mates Río Oficial',
        orderId: safeExtRef,
        isB2B: isEligibleWholesale,
        isWholesale: isEligibleWholesale
      }
    };

    const mpResponse = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${mpAccessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(preferencePayload)
    });

    const data = await mpResponse.json();

    if (!mpResponse.ok) {
      console.error('Error respuesta Mercado Pago:', mpResponse.status, data && data.message);
      return res.status(mpResponse.status || 502).json({
        success: false,
        message: 'Error al comunicarse con Mercado Pago'
      });
    }

    res.status(201).json({
      success: true,
      preferenceId: data.id,
      initPoint: data.init_point,
      sandboxInitPoint: data.sandbox_init_point,
      externalReference: preferencePayload.external_reference
    });
  } catch (err) {
    console.error('Error procesando preferencia Mercado Pago:', err.message);
    res.status(500).json({
      success: false,
      message: 'Error interno al procesar el pago con Mercado Pago'
    });
  }
};
