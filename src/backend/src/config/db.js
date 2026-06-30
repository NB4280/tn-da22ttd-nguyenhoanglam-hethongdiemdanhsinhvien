// Kết nối PostgreSQL bằng connection pool (tái sử dụng kết nối, hiệu năng tốt)
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

// Kiểm tra kết nối khi khởi động
pool.on('error', (err) => {
  console.error('❌ Lỗi không mong muốn từ PostgreSQL pool:', err);
  process.exit(-1);
});

// Hàm query dùng chung cho toàn bộ app
// Ví dụ: query('SELECT * FROM users WHERE id = $1', [userId])
const query = (text, params) => pool.query(text, params);

// Chạy nhiều câu lệnh trong CÙNG một transaction.
// callback nhận 1 client; nếu throw -> tự ROLLBACK, ngược lại COMMIT.
// Ví dụ:
//   await withTransaction(async (client) => {
//     await client.query('INSERT INTO users ...');
//     await client.query('INSERT INTO students ...');
//   });
async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, withTransaction };
