import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="font-serif text-2xl font-bold">Không tìm thấy đơn</h1>
      <p className="mt-2 text-ink-soft">Đơn này không tồn tại hoặc đã bị xoá.</p>
      <Link href="/admin" className="btn btn-quiet mt-6">
        Về danh sách đơn
      </Link>
    </div>
  );
}
