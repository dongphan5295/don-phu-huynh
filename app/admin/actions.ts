"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, checkPassword, createSessionToken, isAdmin } from "@/lib/auth";
import { purgeSubmissions, restoreSubmissions, trashSubmissions } from "@/lib/submissions";

export type LoginState = { error?: string };

function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  // Chỉ cho quay về trong khu quản trị, tránh chuyển hướng ra ngoài.
  return /^\/admin(\/[\w\-/?=&%.]*)?$/.test(next) && !next.startsWith("//") ? next : "/admin";
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const password = String(formData.get("password") ?? "");
  if (!password || !checkPassword(password)) {
    // Chậm lại một chút để đoán mật khẩu tốn thời gian hơn.
    await new Promise((r) => setTimeout(r, 700));
    return { error: "Mật khẩu không đúng." };
  }
  const { token, maxAge } = createSessionToken();
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
  redirect(safeNext(formData.get("next")));
}

export async function logout(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/admin/dang-nhap");
}

// Mỗi lần thao tác tối đa 100 đơn (một trang danh sách có 20).
function cleanIds(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  const ids = value.map(Number).filter((n) => Number.isSafeInteger(n) && n > 0);
  return [...new Set(ids)].slice(0, 100);
}

export type BulkResult = { ok: true; ids: number[] } | { ok: false; error: "auth" | "empty" | "failed" };

async function bulk(value: unknown, run: (ids: number[]) => Promise<number[]>, label: string): Promise<BulkResult> {
  if (!(await isAdmin())) return { ok: false, error: "auth" };
  const ids = cleanIds(value);
  if (ids.length === 0) return { ok: false, error: "empty" };
  try {
    const done = await run(ids);
    revalidatePath("/admin", "layout");
    return { ok: true, ids: done };
  } catch (error) {
    console.error(`[don] ${label} thất bại`, { ids, error: error instanceof Error ? error.message : String(error) });
    return { ok: false, error: "failed" };
  }
}

// Xoá mềm: đơn vào thùng rác, khôi phục được trong TRASH_DAYS ngày.
export async function trashAction(ids: number[]): Promise<BulkResult> {
  return bulk(ids, trashSubmissions, "chuyển đơn vào thùng rác");
}

export async function restoreAction(ids: number[]): Promise<BulkResult> {
  return bulk(ids, restoreSubmissions, "khôi phục đơn");
}

export async function purgeAction(ids: number[]): Promise<BulkResult> {
  return bulk(ids, purgeSubmissions, "xoá vĩnh viễn đơn");
}

// Các nút trên trang xem một đơn (form thường, không cần JavaScript).
function formId(formData: FormData): number[] {
  return cleanIds([formData.get("id")]);
}

export async function trashOne(formData: FormData): Promise<void> {
  const res = await trashAction(formId(formData));
  if (!res.ok && res.error === "auth") redirect("/admin/dang-nhap");
  redirect(res.ok && res.ids.length ? `/admin?da-xoa=${res.ids[0]}` : "/admin");
}

// Chỉ báo "đã khôi phục"/"đã xoá vĩnh viễn" khi đơn thực sự đổi trạng thái (tab khác có thể đã làm trước).
export async function restoreOne(formData: FormData): Promise<void> {
  const [id] = formId(formData);
  const res = await restoreAction(formId(formData));
  if (!res.ok && res.error === "auth") redirect("/admin/dang-nhap");
  if (!id) redirect("/admin");
  redirect(res.ok && res.ids.length ? `/admin/don/${id}?khoi-phuc=1` : `/admin/don/${id}`);
}

export async function purgeOne(formData: FormData): Promise<void> {
  const [id] = formId(formData);
  const res = await purgeAction(formId(formData));
  if (!res.ok && res.error === "auth") redirect("/admin/dang-nhap");
  redirect(res.ok && res.ids.length ? "/admin?xem=thung-rac&da-xoa-han=1" : id ? `/admin/don/${id}` : "/admin");
}
