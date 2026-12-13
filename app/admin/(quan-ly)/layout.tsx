import Image from "next/image";
import Link from "next/link";
import { logout } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-dvh">
      <header className="border-b border-desk-deep bg-paper print:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3">
          <Link href="/admin" className="flex min-w-0 items-center gap-3 rounded">
            <Image src="/logo-fpt.jpg" alt="" width={112} height={36} className="h-8 w-auto" />
            <span className="truncate font-serif text-lg font-bold">Quản lý đơn phụ huynh</span>
          </Link>
          <form action={logout}>
            <button type="submit" className="btn btn-quiet min-h-9 py-1.5 text-sm">
              Đăng xuất
            </button>
          </form>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-8">{children}</div>
    </div>
  );
}
