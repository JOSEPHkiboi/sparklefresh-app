const { Pool } = require('pg');
require('dotenv').config();

const isCloud = process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('localhost');

const pool = new Pool(
  isCloud
    ? { connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } }
    : { host: 'localhost', port: 5432, database: 'sparklefresh', user: process.env.USER || 'u0_a0' }
);

module.exports = pool;
