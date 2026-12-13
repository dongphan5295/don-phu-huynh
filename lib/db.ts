import "server-only";
import postgres from "postgres";

type Sql = ReturnType<typeof postgres>;

const globalForDb = globalThis as unknown as { __sql?: Sql };

// Một kết nối dùng chung cho cả tiến trình (tránh mở thêm mỗi lần hot-reload khi dev).
export function db(): Sql {
  if (globalForDb.__sql) return globalForDb.__sql;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu biến môi trường DATABASE_URL");
  // prepare: false để chạy được qua pooler kiểu transaction (chuỗi "-pooler" của Neon).
  const sql = postgres(url, { prepare: false, max: 5, idle_timeout: 20, onnotice: () => {} });
  globalForDb.__sql = sql;
  return sql;
}
