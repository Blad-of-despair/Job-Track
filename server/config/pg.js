const { Pool } = require('pg');
require('dotenv').config();

const connectionString = process.env.DATABASE_URL;
const isLocalConnection =
  typeof connectionString === 'string' &&
  /(localhost|127\.0\.0\.1)/i.test(connectionString) &&
  !/sslmode=require/i.test(connectionString);

const pool = new Pool({
  connectionString,
  ssl: isLocalConnection ? false : { rejectUnauthorized: false },
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

const CREATE_USERS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
  );
`;

const initUsersTable = async () => {
  await pool.query(CREATE_USERS_TABLE_SQL);
};

pool.pool = pool;
pool.initUsersTable = initUsersTable;

module.exports = pool;
