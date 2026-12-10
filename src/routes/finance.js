const express = require('express');
const { z } = require('zod');
const pool = require('../db');

const router = express.Router();

const expenseSchema = z.object({
  title: z.string().min(2),
  category: z.string().min(2),
  amount: z.number().int().min(1),
  expenseDate: z.string().optional(),
  notes: z.string().optional(),
});

function requireAdmin(req, res, next) {
  const pin = req.headers['x-admin-pin'];
  if (!pin || pin !== (process.env.ADMIN_PIN || '2540')) {
    return res.status(401).json({ error: 'Invalid staff PIN' });
  }
  next();
}

const PERIOD_FILTERS = {
  daily: {
    orders: `(created_at AT TIME ZONE 'Africa/Nairobi')::date = (NOW() AT TIME ZONE 'Africa/Nairobi')::date`,
    expenses: `expense_date = (NOW() AT TIME ZONE 'Africa/Nairobi')::date`,
  },
  weekly: {
    orders: `DATE_TRUNC('week', created_at AT TIME ZONE 'Africa/Nairobi') = DATE_TRUNC('week', NOW() AT TIME ZONE 'Africa/Nairobi')`,
    expenses: `DATE_TRUNC('week', expense_date::timestamp) = DATE_TRUNC('week', (NOW() AT TIME ZONE 'Africa/Nairobi')::date::timestamp)`,
  },
  monthly: {
    orders: `DATE_TRUNC('month', created_at AT TIME ZONE 'Africa/Nairobi') = DATE_TRUNC('month', NOW() AT TIME ZONE 'Africa/Nairobi')`,
    expenses: `DATE_TRUNC('month', expense_date::timestamp) = DATE_TRUNC('month', (NOW() AT TIME ZONE 'Africa/Nairobi')::date::timestamp)`,
  },
  annually: {
    orders: `DATE_TRUNC('year', created_at AT TIME ZONE 'Africa/Nairobi') = DATE_TRUNC('year', NOW() AT TIME ZONE 'Africa/Nairobi')`,
    expenses: `DATE_TRUNC('year', expense_date::timestamp) = DATE_TRUNC('year', (NOW() AT TIME ZONE 'Africa/Nairobi')::date::timestamp)`,
  },
};

router.get('/finance', requireAdmin, async (req, res) => {
  const period = PERIOD_FILTERS[req.query.period] ? req.query.period : 'daily';
  try {
    const incRes = await pool.query(`
      SELECT
        COALESCE(SUM(final_total) FILTER (WHERE status != 'CANCELLED' AND ${PERIOD_FILTERS.daily.orders}), 0)::int AS daily_income,
        COALESCE(SUM(final_total) FILTER (WHERE status != 'CANCELLED' AND payment_status = 'PAID' AND ${PERIOD_FILTERS.daily.orders}), 0)::int AS daily_paid,
        COALESCE(SUM(final_total) FILTER (WHERE status != 'CANCELLED' AND ${PERIOD_FILTERS.weekly.orders}), 0)::int AS weekly_income,
        COALESCE(SUM(final_total) FILTER (WHERE status != 'CANCELLED' AND payment_status = 'PAID' AND ${PERIOD_FILTERS.weekly.orders}), 0)::int AS weekly_paid,
        COALESCE(SUM(final_total) FILTER (WHERE status != 'CANCELLED' AND ${PERIOD_FILTERS.monthly.orders}), 0)::int AS monthly_income,
        COALESCE(SUM(final_total) FILTER (WHERE status != 'CANCELLED' AND payment_status = 'PAID' AND ${PERIOD_FILTERS.monthly.orders}), 0)::int AS monthly_paid,
        COALESCE(SUM(final_total) FILTER (WHERE status != 'CANCELLED' AND ${PERIOD_FILTERS.annually.orders}), 0)::int AS annually_income,
        COALESCE(SUM(final_total) FILTER (WHERE status != 'CANCELLED' AND payment_status = 'PAID' AND ${PERIOD_FILTERS.annually.orders}), 0)::int AS annually_paid
      FROM orders
    `);

    const expRes = await pool.query(`
      SELECT
        COALESCE(SUM(amount) FILTER (WHERE ${PERIOD_FILTERS.daily.expenses}), 0)::int AS daily_expenses,
        COALESCE(SUM(amount) FILTER (WHERE ${PERIOD_FILTERS.weekly.expenses}), 0)::int AS weekly_expenses,
        COALESCE(SUM(amount) FILTER (WHERE ${PERIOD_FILTERS.monthly.expenses}), 0)::int AS monthly_expenses,
        COALESCE(SUM(amount) FILTER (WHERE ${PERIOD_FILTERS.annually.expenses}), 0)::int AS annually_expenses
      FROM expenses
    `);

    const listRes = await pool.query(
      `SELECT id, title, category, amount, TO_CHAR(expense_date, 'YYYY-MM-DD') AS expense_date, notes
       FROM expenses WHERE ${PERIOD_FILTERS[period].expenses}
       ORDER BY expense_date DESC, id DESC LIMIT 100`
    );

    const i = incRes.rows[0];
    const e = expRes.rows[0];
    const buildBucket = (k) => {
      const income = Number(i[`${k}_income`] || 0);
      const paid = Number(i[`${k}_paid`] || 0);
      const expenses = Number(e[`${k}_expenses`] || 0);
      return {
        income,
        paid,
        unpaid: income - paid,
        expenses,
        profit: Math.max(0, income - expenses),
        loss: Math.max(0, expenses - income),
      };
    };

    res.json({
      period,
      summary: {
        daily: buildBucket('daily'),
        weekly: buildBucket('weekly'),
        monthly: buildBucket('monthly'),
        annually: buildBucket('annually'),
      },
      expenses: listRes.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to load financial report' });
  }
});

router.post('/expenses', requireAdmin, async (req, res) => {
  const parsed = expenseSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter valid expense title and amount' });

  const { title, category, amount, expenseDate, notes } = parsed.data;
  try {
    const result = await pool.query(
      `INSERT INTO expenses (title, category, amount, expense_date, notes)
       VALUES ($1, $2, $3, COALESCE(NULLIF($4, '')::date, (NOW() AT TIME ZONE 'Africa/Nairobi')::date), $5)
       RETURNING id, title, category, amount, TO_CHAR(expense_date, 'YYYY-MM-DD') AS expense_date, notes`,
      [title, category, amount, expenseDate || '', notes || null]
    );
    res.status(201).json({ expense: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to save expense' });
  }
});

router.delete('/expenses/:id', requireAdmin, async (req, res) => {
  await pool.query(`DELETE FROM expenses WHERE id = $1`, [req.params.id]);
  res.json({ ok: true });
});

module.exports = router;
