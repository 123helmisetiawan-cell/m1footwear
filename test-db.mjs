import "dotenv/config";
import mariadb from "mariadb";

const url = new URL(process.env.DATABASE_URL);

console.log("Host:", url.hostname);
console.log("Database:", url.pathname.slice(1));

const pool = mariadb.createPool({
  host: url.hostname,
  port: Number(url.port || 3306),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.slice(1),
  ssl: true,
  connectionLimit: 1,
  connectTimeout: 10000,
  acquireTimeout: 15000,
});

try {
  const result = await pool.query("SELECT 1 AS connected");
  console.log("KONEKSI BERHASIL:", result);
} catch (error) {
  console.error("KONEKSI GAGAL");
  console.error("Code:", error.code);
  console.error("Message:", error.message);
} finally {
  await pool.end();
}