"use client";

import { purgeOne, restoreOne, trashOne } from "@/app/admin/actions";

// Xoá mềm: đơn vào thùng rác, có nút hoàn tác ở danh sách nên không hỏi lại.
export function DeleteButton({ id }: { id: number }) {
  return (
    <form action={trashOne}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="btn btn-danger">
        Xoá đơn
      </button>
    </form>
  );
}

export function TrashActions({ id, code }: { id: number; code: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <form action={restoreOne}>
        <input type="hidden" name="id" value={id} />
        <button type="submit" className="btn btn-primary min-h-10 py-1.5">
          Khôi phục
        </button>
      </form>
      <form
        action={purgeOne}
        onSubmit={(e) => {
          if (!window.confirm(`Xoá vĩnh viễn đơn ${code}? Sau bước này không khôi phục được nữa.`)) e.preventDefault();
        }}
      >
        <input type="hidden" name="id" value={id} />
        <button type="submit" className="btn btn-danger min-h-10 py-1.5">
          Xoá vĩnh viễn
        </button>
      </form>
    </div>
  );
}
