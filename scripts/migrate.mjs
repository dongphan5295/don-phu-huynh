// Tạo bảng: DATABASE_URL=... node scripts/migrate.mjs (npm run db:migrate tự đọc .env.local)
import { readFile } from "node:fs/promises";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Thiếu DATABASE_URL");
  process.exit(1);
}
const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
try {
  await sql.unsafe(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
  console.log("Đã tạo/cập nhật bảng submissions");
} finally {
  await sql.end();
}
