"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { restoreAction } from "@/app/admin/actions";

// Báo "đã chuyển vào thùng rác" sau khi xoá từ trang xem đơn, kèm nút hoàn tác.
export function RestoreNotice({ id, code }: { id: number; code: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const undo = () =>
    startTransition(async () => {
      const res = await restoreAction([id]).catch(() => null);
      if (res?.ok) router.push(`/admin/don/${id}?khoi-phuc=1`);
      else setError(res && !res.ok && res.error === "auth" ? "Phiên đăng nhập đã hết. Tải lại trang để đăng nhập." : "Chưa khôi phục được, vui lòng thử lại.");
    });

  return (
    <div role="status" className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-[#b9dcc8] bg-ok-tint px-4 py-3 text-[0.95rem] text-ok">
      <span>Đã chuyển đơn {code} vào thùng rác.</span>
      <button type="button" disabled={pending} onClick={undo} className="font-semibold underline underline-offset-4">
        Hoàn tác
      </button>
      {error && <span className="text-danger">{error}</span>}
    </div>
  );
}
