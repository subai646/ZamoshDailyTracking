const { neon } = require('@neondatabase/serverless');

async function getDb() {
  return neon(process.env.DATABASE_URL);
}

async function ensureTable(sql) {
  await sql`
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
  `;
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

  try {
    const sql = await getDb();
    await ensureTable(sql);

    if (event.httpMethod === 'GET') {
      const rows = await sql`SELECT * FROM zamosh_entries ORDER BY date DESC, created_at DESC`;
      return { statusCode: 200, headers, body: JSON.stringify(rows) };
    }

    if (event.httpMethod === 'POST') {
      const e = JSON.parse(event.body);
      await sql`
        INSERT INTO zamosh_entries
          (id, store, date, expenses, total_expenses, pickups, deliveries, online, cash, total_collected, app_updated)
        VALUES (
          ${e.id}, ${e.store}, ${e.date}, ${JSON.stringify(e.expenses)},
          ${e.totalExpenses}, ${e.pickups}, ${e.deliveries},
          ${e.online}, ${e.cash}, ${e.totalCollected}, ${e.appUpdated}
        )
        ON CONFLICT (id) DO NOTHING
      `;
      return { statusCode: 200, headers, body: JSON.stringify({ success: true }) };
    }

    if (event.httpMethod === 'DELETE') {
      const { id } = JSON.parse(event.body);
      await sql`DELETE FROM zamosh_entries WHERE id = ${id}`;
      return { statusCode: 200, headers, body: JSON.stringify({ success: true }) };
    }

    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };

  } catch (err) {
    console.error('DB error:', err);
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
