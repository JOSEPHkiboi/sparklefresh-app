const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const ordersRouter = require('./routes/orders');

const app = express();
const PORT = Number(process.env.PORT) || 5005;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/health', (_req, res) => {
  res.json({ app: 'SparkleFresh Laundry', port: PORT, status: 'ok' });
});

app.use('/api', ordersRouter);

app.listen(PORT, () => {
  console.log(`SparkleFresh running on http://localhost:${PORT}`);
});
