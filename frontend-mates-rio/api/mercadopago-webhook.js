// ==========================================================================
// VERCEL / SERVERLESS ENDPOINT: WEBHOOK OFICIAL DE MERCADO PAGO - MATES RÍO
// Confirma pagos aprobados directamente desde servidores de Mercado Pago,
// actualiza el pedido en Supabase y descuenta stock aunque el cliente cierre el navegador.
// ==========================================================================
const { readFromSupabase, writeToSupabase } = require('./store-state');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method === 'GET') {
    return res.status(200).json({ success: true, webhook: 'mercadopago-active' });
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const mpAccessToken = (process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim();
  if (!mpAccessToken) {
    return res.status(200).json({ received: true, skipped: 'MERCADOPAGO_ACCESS_TOKEN not set' });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  } catch (e) {
    body = {};
  }

  const topic = body.type || body.topic || (req.query && (req.query.type || req.query.topic)) || '';
  const paymentId = (body.data && body.data.id) || (req.query && (req.query['data.id'] || req.query.id)) || '';

  if (!paymentId || (topic && !String(topic).includes('payment'))) {
    return res.status(200).json({ received: true, ignored: true });
  }

  try {
    const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${mpAccessToken}` }
    });
    if (!mpRes.ok) {
      return res.status(200).json({ received: true, mpStatus: mpRes.status });
    }

    const payment = await mpRes.json();
    const extRef = String(payment.external_reference || '').trim();
    const payStatus = String(payment.status || '').toLowerCase();

    if (!extRef) {
      return res.status(200).json({ received: true, noExternalRef: true });
    }

    const state = await readFromSupabase();
    if (!state || state._error) {
      return res.status(200).json({ received: true, dbSkipped: true });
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
        order.status = 'Pagado (Confirmado por Mercado Pago)';
        order.mpVerifiedPaid = true;
        order.paidAt = new Date().toISOString();
        updated = true;

        // Descontar stock una sola vez en inventario
        if (!wasPaid && state.inventory && typeof state.inventory === 'object' && Array.isArray(order.items)) {
          order.items.forEach((it) => {
            const baseId = String(it.productId || it.id || '').replace(/_custom_\d+$/, '');
            const qty = Math.max(1, parseInt(it.quantity, 10) || 1);
            if (baseId && state.inventory[baseId] && typeof state.inventory[baseId].stock === 'number') {
              state.inventory[baseId].stock = Math.max(0, state.inventory[baseId].stock - qty);
              state.inventory[baseId].inStock = state.inventory[baseId].stock > 0;
            }
          });
        }
      } else if (payStatus === 'rejected' || payStatus === 'cancelled') {
        order.status = 'Pago Rechazado / Cancelado (Mercado Pago)';
        updated = true;
      } else if (payStatus === 'pending' || payStatus === 'in_process') {
        order.status = 'Pago Pendiente de Acreditación (Mercado Pago)';
        updated = true;
      }
    };

    applyPaymentToList(state.orders);
    applyPaymentToList(state.wholesaleOrders);

    if (updated) {
      state.version = (Number(state.version) || 0) + 1;
      state.updatedAt = Date.now();
      await writeToSupabase(state);
    }

    return res.status(200).json({ received: true, updated, externalReference: extRef, status: payStatus });
  } catch (err) {
    console.error('Error en webhook Mercado Pago:', err);
    return res.status(200).json({ received: true, error: err.message });
  }
};
