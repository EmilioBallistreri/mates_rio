// ==========================================================================
// CONTROLADOR OFICIAL DE MERCADO PAGO - MATES RÍO (Express)
// Sin credenciales hardcodeadas: exige variables de entorno.
// ==========================================================================
const { getAllowedOrigin } = require('../../../frontend-mates-rio/api/_admin-auth-helper');

function resolveSafeOrigin(req) {
  const envBase = (process.env.PUBLIC_BASE_URL || process.env.FRONTEND_URL || '').trim().replace(/\/$/, '');
  if (envBase) return envBase;
  const allowed = getAllowedOrigin(req);
  if (allowed) return allowed;
  return 'https://matesrio.com.ar';
}

function sanitizeBackUrl(rawUrl, safeOrigin, fallbackUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return fallbackUrl;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.origin === safeOrigin) return parsed.toString();
  } catch (e) {}
  return fallbackUrl;
}

/**
 * Obtener clave pública de Mercado Pago para inicializar SDK en el cliente
 */
const getPublicKey = (req, res) => {
  const publicKey = (process.env.MERCADOPAGO_PUBLIC_KEY || '').trim();
  if (!publicKey) {
    return res.status(503).json({
      success: false,
      message: 'MERCADOPAGO_PUBLIC_KEY no configurada en servidor'
    });
  }
  res.json({
    success: true,
    publicKey
  });
};

/**
 * Crear preferencia de pago en Mercado Pago (Checkout Pro Oficial)
 */
const createPreference = async (req, res, next) => {
  try {
    const accessToken = (process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim();
    if (!accessToken) {
      return res.status(503).json({
        success: false,
        message: 'Pasarela de Mercado Pago no configurada en servidor (falta MERCADOPAGO_ACCESS_TOKEN).'
      });
    }

    const {
      items = [],
      payer = {},
      external_reference = '',
      shipping_cost = 0,
      back_urls = {},
      auto_return = 'approved',
      metadata = {}
    } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'La preferencia de pago debe contener al menos un producto'
      });
    }

    // Normalizar items para la API de Mercado Pago (solo picture_url HTTP/HTTPS válidas)
    const mpItems = items.map((item, idx) => {
      const pic = String(item.picture_url || item.image || '').trim();
      return {
        id: String(item.id || `item_${idx + 1}`).slice(0, 64),
        title: String(item.title || item.name || 'Producto Mates Río').substring(0, 255),
        description: item.description ? String(item.description).substring(0, 255) : undefined,
        picture_url: /^https?:\/\//i.test(pic) ? pic : undefined,
        quantity: Math.max(1, parseInt(item.quantity, 10) || 1),
        currency_id: 'ARS',
        unit_price: Math.max(1, Math.round(Number(item.unit_price || item.price || 0)))
      };
    });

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
        isB2B: Boolean(metadata && (metadata.isB2B || metadata.isWholesale || metadata.channel === 'mayorista'))
      }
    };

    const mpResponse = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(preferencePayload)
    });

    const data = await mpResponse.json();

    if (!mpResponse.ok) {
      console.error('Error respuesta Mercado Pago:', mpResponse.status);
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
  } catch (error) {
    console.error('Error en createPreference:', error.message);
    next(error);
  }
};

module.exports = {
  getPublicKey,
  createPreference
};
