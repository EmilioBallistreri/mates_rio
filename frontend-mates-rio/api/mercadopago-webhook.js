// ==========================================================================
// VERCEL / SERVERLESS ENDPOINT: WEBHOOK OFICIAL DE MERCADO PAGO - MATES RÍO
// - Verifica firma HMAC-SHA256 x-signature (si MERCADOPAGO_WEBHOOK_SECRET está activo)
// - Consulta directamente el pago en la API oficial de Mercado Pago
// - Valida moneda (ARS) y monto pagado >= total de la orden antes de aprobar
// - Devuelve HTTP 500/503 si falla persistencia para que Mercado Pago reintente
// ==========================================================================
const crypto = require('crypto');
const { safeEqual } = require('./_admin-auth-helper');
const { readFromCloudStore, writeToCloudStore } = require('./store-state');

function verifyMercadoPagoSignature(req, dataId) {
  const secret = (process.env.MERCADOPAGO_WEBHOOK_SECRET || '').trim();
  if (!secret) {
    // Si no está configurado el secreto, se continúa con verificación directa contra API oficial MP + validación de monto
    return { valid: true, verifiedBySecret: false };
  }

  const xSignature = String((req.headers && (req.headers['x-signature'] || req.headers['X-Signature'])) || '').trim();
  const xRequestId = String((req.headers && (req.headers['x-request-id'] || req.headers['X-Request-Id'])) || '').trim();
  if (!xSignature || !xRequestId) {
    return { valid: false, verifiedBySecret: true };
  }

  let ts = '';
  let v1 = '';
  xSignature.split(',').forEach((part) => {
    const [k, v] = part.split('=').map((s) => (s || '').trim());
    if (k === 'ts') ts = v;
    if (k === 'v1') v1 = v;
  });

  if (!ts || !v1) {
    return { valid: false, verifiedBySecret: true };
  }

  const manifest = `id:${String(dataId || '').toLowerCase()};request-id:${xRequestId};ts:${ts};`;
  const expectedHmac = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  return { valid: safeEqual(v1, expectedHmac), verifiedBySecret: true };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method === 'GET') {
    return res.status(200).json({ success: true, webhook: 'mercadopago-active' });
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const mpAccessToken = (process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim();
  if (!mpAccessToken) {
    return res.status(503).json({ received: false, message: 'MERCADOPAGO_ACCESS_TOKEN no configurado' });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  } catch (e) {
    body = {};
  }

  const topic = body.type || body.topic || (req.query && (req.query.type || req.query.topic)) || '';
  const paymentId = String((body.data && body.data.id) || (req.query && (req.query['data.id'] || req.query.id)) || '').trim();

  if (!paymentId || (topic && !String(topic).includes('payment'))) {
    return res.status(200).json({ received: true, ignored: true });
  }

  // Verificar firma oficial x-signature si MERCADOPAGO_WEBHOOK_SECRET está configurado
  const sigCheck = verifyMercadoPagoSignature(req, paymentId);
  if (!sigCheck.valid) {
    console.warn('Webhook MP rechazado: firma x-signature inválida');
    return res.status(401).json({ received: false, message: 'Firma de webhook inválida' });
  }

  try {
    const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${mpAccessToken}` }
    });
    if (!mpRes.ok) {
      if (mpRes.status >= 500) {
        return res.status(502).json({ received: false, retry: true });
      }
      return res.status(200).json({ received: true, ignored: true });
    }

    const payment = await mpRes.json();
    const extRef = String(payment.external_reference || '').trim();
    const payStatus = String(payment.status || '').toLowerCase();
    const payCurrency = String(payment.currency_id || '').toUpperCase();
    const paidAmount = Number(payment.transaction_amount || 0);

    if (!extRef) {
      return res.status(200).json({ received: true, ignored: true });
    }

    const state = await readFromCloudStore();
    if (!state || state._error) {
      console.error('Webhook MP: error leyendo almacenamiento en nube, solicitando reintento');
      return res.status(503).json({ received: false, retry: true });
    }

    let updated = false;
    const applyPaymentToList = (list) => {
      if (!Array.isArray(list)) return;
      const order = list.find((o) => o && (String(o.id) === extRef || String(o.orderId) === extRef));
      if (!order) return;

      const wasPaid = Boolean(order.mpVerifiedPaid);
      order.mpPaymentId = String(payment.id || paymentId);
      order.mpPaymentStatus = payStatus;

      if (payStatus === 'approved') {
        const expectedTotal = Number(order.total || 0);
        const currencyOk = payCurrency === 'ARS';
        const amountOk = expectedTotal <= 0 || paidAmount >= expectedTotal - 1;

        if (!currencyOk || !amountOk) {
          console.warn(`Webhook MP: monto/moneda inválido para orden ${extRef} (recibido ${paidAmount} ${payCurrency}, esperado ${expectedTotal} ARS)`);
          order.mpVerifiedPaid = false;
          order.mpAmountMismatch = true;
          order.mpReceivedAmount = paidAmount;
          order.mpReceivedCurrency = payCurrency;
          order.status = 'Revisión requerida (Monto Mercado Pago no coincide)';
          updated = true;
          return;
        }

        order.status = 'Pagado (Confirmado por Mercado Pago)';
        order.mpVerifiedPaid = true;
        order.mpReceivedAmount = paidAmount;
        order.paidAt = order.paidAt || new Date().toISOString();
        updated = true;

        // Descontar stock una sola vez en inventario (minorista usa itemsDetail[], mayorista usa items[])
        const orderItems = Array.isArray(order.itemsDetail)
          ? order.itemsDetail
          : (Array.isArray(order.items) ? order.items : []);
        if (!wasPaid && state.inventory && typeof state.inventory === 'object' && orderItems.length > 0) {
          orderItems.forEach((it) => {
            const baseId = String(it.productId || it.id || '')
              .replace(/_custom_\d+$/, '')
              .replace(/__[a-z0-9_-]+$/i, '');
            const qty = Math.max(1, parseInt(it.quantity || it.qty, 10) || 1);
            if (baseId && state.inventory[baseId] && typeof state.inventory[baseId].stock === 'number') {
              state.inventory[baseId].stock = Math.max(0, state.inventory[baseId].stock - qty);
              state.inventory[baseId].inStock = state.inventory[baseId].stock > 0;
            }
          });
        }
      } else if (payStatus === 'rejected' || payStatus === 'cancelled') {
        if (!wasPaid) {
          order.status = 'Pago Rechazado / Cancelado (Mercado Pago)';
          updated = true;
        }
      } else if (payStatus === 'pending' || payStatus === 'in_process') {
        if (!wasPaid) {
          order.status = 'Pago Pendiente de Acreditación (Mercado Pago)';
          updated = true;
        }
      }
    };

    applyPaymentToList(state.orders);
    applyPaymentToList(state.wholesaleOrders);

    if (updated) {
      const prevVersion = Number(state.version) || 1;
      state.version = prevVersion + 1;
      state.updatedAt = Date.now();
      const writeRes = await writeToCloudStore(state, prevVersion);
      if (writeRes && writeRes.error) {
        console.error('Webhook MP: error persistiendo estado, solicitando reintento:', writeRes.error);
        return res.status(writeRes.conflict ? 409 : 500).json({ received: false, retry: true });
      }
    }

    return res.status(200).json({ received: true, updated });
  } catch (err) {
    console.error('Error en webhook Mercado Pago:', err.message);
    return res.status(500).json({ received: false, retry: true });
  }
};
