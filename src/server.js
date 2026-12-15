const path = require('path');
const express = require('express');
require('dotenv').config();
const pool = require('./db');
const { applyPricingOverrides } = require('./utils/pricing');
const ordersRouter = require('./routes/orders');
const financeRouter = require('./routes/finance');

const app = express();
const PORT = process.env.PORT || 5006;

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'AKIWA EXPRESS LAUNDRY' }));
app.use('/api', ordersRouter);
app.use('/api/admin', financeRouter);

async function start() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS expenses (
      id SERIAL PRIMARY KEY,
      title VARCHAR(140) NOT NULL,
      category VARCHAR(60) NOT NULL DEFAULT 'Supplies & Detergents',
      amount INT NOT NULL CHECK (amount >= 0),
      expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
      notes TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS shop_settings (
      id INT PRIMARY KEY DEFAULT 1,
      config_json JSONB NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  const savedCfg = await pool.query(`SELECT config_json FROM shop_settings WHERE id = 1`);
  if (savedCfg.rows.length) {
    applyPricingOverrides(savedCfg.rows[0].config_json);
  }
  await pool.query(`
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS mpesa_receipt VARCHAR(40);
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS mpesa_checkout_id VARCHAR(80);
  `);
  app.listen(PORT, () => console.log(`AKIWA EXPRESS LAUNDRY running on http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error('Startup failed:', err);
  process.exit(1);
});
