import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const SESSION_COOKIE = "dph_admin";
const SESSION_HOURS = 12;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET phải dài ít nhất 32 ký tự");
  return s;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

// IP băm để đếm số đơn mỗi IP mà không lưu IP thật.
export function hashIp(ip: string): string {
  return createHmac("sha256", secret()).update(`ip:${ip}`).digest("base64url").slice(0, 32);
}

export function checkPassword(input: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw new Error("Chưa đặt ADMIN_PASSWORD");
  return safeEqual(input, expected);
}

// Cookie: "<hết hạn (ms)>.<chữ ký>". Đổi SESSION_SECRET là đăng xuất mọi phiên.
export function createSessionToken(now = Date.now()): { token: string; maxAge: number } {
  const exp = String(now + SESSION_HOURS * 3600 * 1000);
  return { token: `${exp}.${sign(exp)}`, maxAge: SESSION_HOURS * 3600 };
}

export function verifySessionToken(token: string | undefined, now = Date.now()): boolean {
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp)) return false;
  if (!safeEqual(sig, sign(exp))) return false;
  return Number(exp) > now;
}

export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

// Dùng ở đầu mọi trang quản trị.
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/dang-nhap");
}
