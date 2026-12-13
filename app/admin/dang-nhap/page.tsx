import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { isAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Đăng nhập quản trị", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await isAdmin()) redirect("/admin");
  const { next } = await searchParams;
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm bg-paper px-7 py-9 shadow-paper sm:px-9">
        <Image src="/logo-fpt.jpg" alt="FPT Education – Trường phổ thông FPT" width={174} height={56} priority className="h-10 w-auto" />
        <h1 className="mt-6 font-serif text-2xl font-bold">Quản lý đơn phụ huynh</h1>
        <p className="mt-1 text-[0.95rem] text-ink-soft">Dành cho cán bộ nhà trường.</p>
        <LoginForm next={typeof next === "string" ? next : "/admin"} />
      </div>
    </main>
  );
}
