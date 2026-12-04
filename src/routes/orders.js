const express = require('express');
const { z } = require('zod');
const pool = require('../db');
const { isJanFreeIroning, normalizeKenyanPhone, calculateOrderTotal } = require('../utils/pricing');

const router = express.Router();

const createOrderSchema = z.object({
  customerName: z.string().min(2),
  phone: z.string().min(9),
  hostelOrBuilding: z.string().min(2),
  roomNumber: z.string().min(1),
  pickupWindow: z.string().min(2),
  estimatedKg: z.number().min(0).default(0),
  ironingPieces: z.number().int().min(0).max(50).default(0),
  coatsJackets: z.number().int().min(0).default(0),
  suits: z.number().int().min(0).default(0),
  duvets: z.number().int().min(0).default(0),
  blankets: z.number().int().min(0).default(0),
  bedsheets: z.number().int().min(0).default(0),
  bedCovers: z.number().int().min(0).default(0),
  whiteShoes: z.number().int().min(0).default(0),
  colouredShoes: z.number().int().min(0).default(0),
  carpetSqFt: z.number().min(0).default(0),
  notes: z.string().optional(),
});

function requireAdmin(req, res, next) {
  const pin = req.headers['x-admin-pin'];
  if (!pin || pin !== process.env.ADMIN_PIN) {
    return res.status(401).json({ error: 'Invalid admin PIN' });
  }
  next();
}

router.get('/config', (_req, res) => {
  res.json({
    janFreeIroning: isJanFreeIroning(),
    ironingRate: 20,
  });
});

router.post('/orders', async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid order details', details: parsed.error.flatten() });
  }

  const data = parsed.data;
  const phone = normalizeKenyanPhone(data.phone);
  if (!phone) return res.status(400).json({ error: 'Enter a valid Kenyan phone number (07XX or 01XX)' });

  const { subtotal, deliveryFee, total } = calculateOrderTotal(data);
  if (subtotal <= 0) {
    return res.status(400).json({ error: 'Select at least one item to wash (free ironing applies with a wash)' });
  }

  const orderCode = `SF-${Math.floor(100 + Math.random() * 900)}`;

  try {
    const result = await pool.query(
      `INSERT INTO orders (
        order_code, customer_name, phone, hostel_or_building, room_number, pickup_window,
        estimated_kg, ironing_pieces, coats_jackets, suits, duvets, blankets, bedsheets, bed_covers,
        white_shoes, coloured_shoes, carpet_sqft, delivery_fee, estimated_total, final_total, notes
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$19,$20)
      RETURNING *`,
      [
        orderCode, data.customerName, phone, data.hostelOrBuilding, data.roomNumber, data.pickupWindow,
        data.estimatedKg, data.ironingPieces, data.coatsJackets, data.suits, data.duvets, data.blankets,
        data.bedsheets, data.bedCovers, data.whiteShoes, data.colouredShoes, data.carpetSqFt,
        deliveryFee, total, data.notes || null,
      ]
    );

    const ironLine = data.ironingPieces > 0
      ? `\nIroning: ${data.ironingPieces} pcs (${isJanFreeIroning() ? 'FREE Jan Promo' : 'Ksh ' + data.ironingPieces * 20})`
      : '';

    const whatsappText = encodeURIComponent(
      `Hi SparkleFresh! New Order *${orderCode}*\n` +
      `Name: ${data.customerName}\n` +
      `Location: ${data.hostelOrBuilding}, Room ${data.roomNumber}\n` +
      `Pickup: ${data.pickupWindow}${ironLine}\n` +
      `Est. Total: Ksh ${total}`
    );

    res.status(201).json({
      order: result.rows[0],
      whatsappUrl: `https://wa.me/${(process.env.WHATSAPP_NUMBER || '254725545747')}?text=${whatsappText}`,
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
            estimated_kg, actual_kg, ironing_pieces, delivery_fee, estimated_total, final_total,
            status, payment_status, mpesa_receipt, created_at, updated_at
     FROM orders WHERE order_code = $1`,
    [code]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'Order code not found' });
  res.json({ order: result.rows[0] });
});

router.get('/admin/orders', requireAdmin, async (_req, res) => {
  const result = await pool.query(`SELECT * FROM orders ORDER BY created_at DESC LIMIT 100`);
  res.json({ orders: result.rows });
});

router.patch('/admin/orders/:id/weigh-in', requireAdmin, async (req, res) => {
  const actualKg = Number(req.body.actualKg);
  if (Number.isNaN(actualKg) || actualKg < 0) {
    return res.status(400).json({ error: 'Provide a valid weight in kg' });
  }

  const existing = await pool.query(`SELECT * FROM orders WHERE id = $1`, [req.params.id]);
  if (!existing.rows.length) return res.status(404).json({ error: 'Order not found' });

  const row = existing.rows[0];
  const { deliveryFee, total } = calculateOrderTotal(
    {
      ironingPieces: row.ironing_pieces,
      coatsJackets: row.coats_jackets,
      suits: row.suits,
      duvets: row.duvets,
      blankets: row.blankets,
      bedsheets: row.bedsheets,
      bedCovers: row.bed_covers,
      whiteShoes: row.white_shoes,
      colouredShoes: row.coloured_shoes,
      carpetSqFt: row.carpet_sqft,
    },
    actualKg
  );

  const updated = await pool.query(
    `UPDATE orders
     SET actual_kg = $1, delivery_fee = $2, final_total = $3, status = 'PICKED_UP', updated_at = NOW()
     WHERE id = $4 RETURNING *`,
    [actualKg, deliveryFee, total, req.params.id]
  );

  res.json({ order: updated.rows[0] });
});

router.patch('/admin/orders/:id/status', requireAdmin, async (req, res) => {
  const { status } = req.body;
  const updated = await pool.query(
    `UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
    [status, req.params.id]
  );
  if (!updated.rows.length) return res.status(404).json({ error: 'Order not found' });
  res.json({ order: updated.rows[0] });
});

module.exports = router;
