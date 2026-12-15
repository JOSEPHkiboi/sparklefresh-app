const express = require('express');
const { z } = require('zod');
const pool = require('../db');
const { SHOP_CONFIG, applyPricingOverrides, isFreeIroningActive, normalizeKenyanPhone, calculateOrderTotal } = require('../utils/pricing');
const { getMpesaConfig, initiateStkPush } = require('../utils/mpesa');

const router = express.Router();

const createOrderSchema = z.object({
  customerName: z.string().min(2),
  phone: z.string().min(9),
  hostelOrBuilding: z.string().min(2),
  roomNumber: z.string().min(1),
  pickupWindow: z.string().min(2),
  estimatedKg: z.number().min(0).default(0),
  ironingPieces: z.number().int().min(0).max(100).default(0),
  items: z.record(z.string(), z.number().min(0)).default({}),
  notes: z.string().optional(),
});

function requireAdmin(req, res, next) {
  const pin = req.headers['x-admin-pin'];
  if (!pin || pin !== (process.env.ADMIN_PIN || '2540')) {
    return res.status(401).json({ error: 'Invalid staff PIN' });
  }
  next();
}

router.get('/config', (_req, res) => {
  res.json({
    ...SHOP_CONFIG,
    freeIroning: isFreeIroningActive(),
    tillNumber: process.env.MPESA_TILL_NUMBER || '',
    mpesaEnabled: getMpesaConfig().isConfigured,
  });
});

router.post('/orders', async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid order details' });

  const data = parsed.data;
  const phone = normalizeKenyanPhone(data.phone);
  if (!phone) return res.status(400).json({ error: 'Enter a valid Kenyan phone number (07XX or 01XX)' });

  const { subtotal, deliveryFee, total } = calculateOrderTotal(data);
  if (subtotal <= 0) return res.status(400).json({ error: 'Select at least one laundry item or weight' });

  const orderCode = `${SHOP_CONFIG.codePrefix}-${Math.floor(100 + Math.random() * 900)}`;

  try {
    const result = await pool.query(
      `INSERT INTO orders (
        order_code, customer_name, phone, hostel_or_building, room_number, pickup_window,
        estimated_kg, ironing_pieces, items_json, delivery_fee, estimated_total, final_total, notes
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,$12)
      RETURNING *`,
      [
        orderCode, data.customerName, phone, data.hostelOrBuilding, data.roomNumber,
        data.pickupWindow, data.estimatedKg, data.ironingPieces, JSON.stringify(data.items),
        deliveryFee, total, data.notes || null,
      ]
    );

    const whatsappText = (
      `Hi ${SHOP_CONFIG.businessName}! New Order *${orderCode}*\n` +
      `Name: ${data.customerName}\n` +
      `Location: ${data.hostelOrBuilding}, Room ${data.roomNumber}\n` +
      `Pickup: ${data.pickupWindow}\n` +
      `Est. Total: Ksh ${total}`
    );

    res.status(201).json({
      order: result.rows[0],
      whatsappUrl: `https://api.whatsapp.com/send?phone=${SHOP_CONFIG.whatsappNumber}&text=${encodeURIComponent(whatsappText)}`,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to create order' });
  }
});

router.get('/orders/:code', async (req, res) => {
  const code = req.params.code.toUpperCase().trim();
  const result = await pool.query(
    `SELECT order_code, customer_name, hostel_or_building, room_number, pickup_window,
            estimated_kg, actual_kg, ironing_pieces, items_json, delivery_fee, estimated_total, final_total,
            status, payment_status, mpesa_receipt, created_at, updated_at
     FROM orders WHERE order_code = $1`,
    [code]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'Order code not found' });
  res.json({ order: result.rows[0] });
});

router.get('/admin/orders', requireAdmin, async (_req, res) => {
  const result = await pool.query(`SELECT * FROM orders ORDER BY created_at DESC LIMIT 150`);
  res.json({ orders: result.rows });
});

router.patch('/admin/orders/:id/weigh-in', requireAdmin, async (req, res) => {
  const actualKg = Number(req.body.actualKg);
  if (Number.isNaN(actualKg) || actualKg < 0) return res.status(400).json({ error: 'Provide a valid weight in kg' });

  const existing = await pool.query(`SELECT * FROM orders WHERE id = $1`, [req.params.id]);
  if (!existing.rows.length) return res.status(404).json({ error: 'Order not found' });

  const row = existing.rows[0];
  const { deliveryFee, total } = calculateOrderTotal(
    { ironingPieces: row.ironing_pieces, items: row.items_json || {} },
    actualKg
  );

  const updated = await pool.query(
    `UPDATE orders SET actual_kg = $1, delivery_fee = $2, final_total = $3, status = 'PICKED_UP', updated_at = NOW()
     WHERE id = $4 RETURNING *`,
    [actualKg, deliveryFee, total, req.params.id]
  );
  res.json({ order: updated.rows[0] });
});

router.patch('/admin/orders/:id/status', requireAdmin, async (req, res) => {
  const updated = await pool.query(
    `UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
    [req.body.status, req.params.id]
  );
  if (!updated.rows.length) return res.status(404).json({ error: 'Order not found' });
  res.json({ order: updated.rows[0] });
});

router.patch('/admin/orders/:id/payment', requireAdmin, async (req, res) => {
  const updated = await pool.query(
    `UPDATE orders SET payment_status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
    [req.body.paymentStatus, req.params.id]
  );
  if (!updated.rows.length) return res.status(404).json({ error: 'Order not found' });
  res.json({ order: updated.rows[0] });
});

router.delete('/admin/orders/:id', requireAdmin, async (req, res) => { await pool.query('DELETE FROM orders WHERE id = $1', [req.params.id]); res.json({ ok: true }); });

router.put('/admin/pricing', requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    const payload = {
      regularPerKg: Math.max(0, Number(body.regularPerKg ?? SHOP_CONFIG.regularPerKg)),
      ironingPerPiece: Math.max(0, Number(body.ironingPerPiece ?? SHOP_CONFIG.ironingPerPiece)),
      freeDeliveryMinKg: Math.max(0, Number(body.freeDeliveryMinKg ?? SHOP_CONFIG.freeDeliveryMinKg)),
      smallOrderDeliveryFee: Math.max(0, Number(body.smallOrderDeliveryFee ?? SHOP_CONFIG.smallOrderDeliveryFee)),
      freeIroning: Boolean(body.freeIroning),
      items: Array.isArray(body.items) ? body.items.map((it) => {
        const price = Math.max(0, Number(it.price || 0));
        const label = String(it.label || '').trim();
        return {
          key: String(it.key || '').trim(),
          ...(label ? { label } : {}),
          unit: `Ksh ${price}`,
          price,
          weightKg: Math.max(0, Number(it.weightKg || 0)),
          ...(it.custom ? { custom: true } : {}),
        };
      }).filter((it) => it.key) : [],
      areaItems: Array.isArray(body.areaItems) ? body.areaItems.map((ar) => ({
        key: String(ar.key || ''),
        price: Math.max(0, Number(ar.price || 0)),
      })) : [],
    };
    applyPricingOverrides(payload);
    await pool.query(
      `INSERT INTO shop_settings (id, config_json, updated_at)
       VALUES (1, $1::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET config_json = EXCLUDED.config_json, updated_at = NOW()`,
      [JSON.stringify(SHOP_CONFIG)]
    );
    res.json({ ok: true, config: { ...SHOP_CONFIG, freeIroning: isFreeIroningActive() } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to save pricing' });
  }
});


router.post('/mpesa/stkpush', async (req, res) => {
  try {
    const code = String(req.body.orderCode || '').toUpperCase().trim();
    const phoneInput = String(req.body.phone || '').trim();
    if (!code) return res.status(400).json({ error: 'Order code is required' });

    const found = await pool.query(`SELECT * FROM orders WHERE order_code = $1`, [code]);
    if (!found.rows.length) return res.status(404).json({ error: 'Order not found' });

    const order = found.rows[0];
    if (order.payment_status === 'PAID') {
      return res.json({ ok: true, alreadyPaid: true, message: 'Order is already paid.' });
    }

    const amount = Number(order.final_total || order.estimated_total || 0);
    if (amount <= 0) return res.status(400).json({ error: 'Invalid order amount' });

    const stk = await initiateStkPush({
      phone: phoneInput || order.phone,
      amount,
      orderCode: order.order_code,
    });

    await pool.query(
      `UPDATE orders SET mpesa_checkout_id = $1, updated_at = NOW() WHERE id = $2`,
      [stk.checkoutRequestId, order.id]
    );

    res.json({
      ok: true,
      checkoutRequestId: stk.checkoutRequestId,
      message: stk.customerMessage,
    });
  } catch (err) {
    console.error('STK Push error:', err.message);
    res.status(400).json({ error: err.message || 'Failed to send M-Pesa prompt' });
  }
});

router.post('/mpesa/callback', async (req, res) => {
  try {
    const stkCallback = req.body?.Body?.stkCallback;
    if (!stkCallback) return res.json({ ResultCode: 0, ResultDesc: 'Accepted' });

    const checkoutId = stkCallback.CheckoutRequestID;
    const resultCode = Number(stkCallback.ResultCode);

    if (resultCode === 0 && checkoutId) {
      const items = stkCallback.CallbackMetadata?.Item || [];
      const receiptItem = items.find((i) => i.Name === 'MpesaReceiptNumber');
      const receipt = receiptItem ? String(receiptItem.Value) : 'MPESA-PAID';

      await pool.query(
        `UPDATE orders
         SET payment_status = 'PAID', mpesa_receipt = $1, updated_at = NOW()
         WHERE mpesa_checkout_id = $2`,
        [receipt, checkoutId]
      );
    }
    res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  } catch (err) {
    console.error('M-Pesa callback error:', err);
    res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  }
});

router.post('/orders/:code/receipt', async (req, res) => {
  try {
    const code = String(req.params.code || '').toUpperCase().trim();
    const receipt = String(req.body.receipt || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (receipt.length < 6) {
      return res.status(400).json({ error: 'Enter a valid M-Pesa confirmation code (e.g. SL48K92P1Q)' });
    }
    const updated = await pool.query(
      `UPDATE orders
       SET mpesa_receipt = $1, updated_at = NOW()
       WHERE order_code = $2
       RETURNING order_code, payment_status, mpesa_receipt`,
      [receipt, code]
    );
    if (!updated.rows.length) return res.status(404).json({ error: 'Order not found' });
    res.json({ ok: true, order: updated.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to save receipt' });
  }
});

module.exports = router;
