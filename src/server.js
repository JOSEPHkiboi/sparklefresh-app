const path = require('path');
const express = require('express');
require('dotenv').config();
const pool = require('./db');
const ordersRouter = require('./routes/orders');
const financeRouter = require('./routes/finance');

const app = express();
const PORT = process.env.PORT || 5005;

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'LAUNDRY EXPRESS' }));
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
  app.listen(PORT, () => console.log(`LAUNDRY EXPRESS running on http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error('Startup failed:', err);
  process.exit(1);
});
