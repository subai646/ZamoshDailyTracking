const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function ensureTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS zamosh_entries (
      id BIGINT PRIMARY KEY,
      store TEXT NOT NULL,
      date TEXT NOT NULL,
      expenses JSONB,
      total_expenses NUMERIC DEFAULT 0,
      pickups INTEGER DEFAULT 0,
      deliveries INTEGER DEFAULT 0,
      online NUMERIC DEFAULT 0,
      cash NUMERIC DEFAULT 0,
      total_collected NUMERIC DEFAULT 0,
      app_updated BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
}

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Content-Type': 'application/json'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  const client = await pool.connect();
  try {
    await ensureTable(client);

    if (event.httpMethod === 'GET') {
      const result = await client.query(
        'SELECT * FROM zamosh_entries ORDER BY date DESC, created_at DESC'
      );
      return { statusCode: 200, headers, body: JSON.stringify(result.rows) };
    }

    if (event.httpMethod === 'POST') {
      const e = JSON.parse(event.body);
      await client.query(
        `INSERT INTO zamosh_entries
          (id, store, date, expenses, total_expenses, pickups, deliveries, online, cash, total_collected, app_updated)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT (id) DO NOTHING`,
        [e.id, e.store, e.date, JSON.stringify(e.expenses),
         e.totalExpenses, e.pickups, e.deliveries,
         e.online, e.cash, e.totalCollected, e.appUpdated]
      );
      return { statusCode: 200, headers, body: JSON.stringify({ success: true }) };
    }

    if (event.httpMethod === 'DELETE') {
      const { id } = JSON.parse(event.body);
      await client.query('DELETE FROM zamosh_entries WHERE id = $1', [id]);
      return { statusCode: 200, headers, body: JSON.stringify({ success: true }) };
    }

    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };

  } catch (err) {
    console.error('DB error:', err);
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  } finally {
    client.release();
  }
};
