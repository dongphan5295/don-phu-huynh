import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 text-center">
      <h1 className="font-serif text-2xl font-bold">Không tìm thấy trang</h1>
      <p className="mt-2 text-ink-soft">Đường dẫn có thể đã sai hoặc trang không còn nữa.</p>
      <Link href="/" className="btn btn-quiet mt-6">
        Về trang chọn đơn
      </Link>
    </main>
  );
}
