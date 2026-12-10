const { Pool } = require('pg');
require('dotenv').config();

const url = process.env.DATABASE_URL || '';
const isLocal = !url || url.includes('localhost') || url.includes('127.0.0.1');

const pool = new Pool(
  isLocal
    ? { connectionString: url || undefined }
    : { connectionString: url, ssl: { rejectUnauthorized: false } }
);

module.exports = pool;
