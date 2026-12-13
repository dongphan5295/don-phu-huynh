"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type KeyboardEvent, type ReactNode } from "react";
import { purgeAction, restoreAction, trashAction, type BulkResult } from "@/app/admin/actions";

export interface TableRow {
  id: number;
  code: string;
  typeLabel: string;
  student: string;
  className: string;
  parent: string;
  phone: string;
  at: string;
  unread: boolean;
}

type Notice = { tone: "ok" | "error"; text: string; undo?: number[] };

function failText(res: Extract<BulkResult, { ok: false }>): string {
  if (res.error === "auth") return "Phiên đăng nhập đã hết. Tải lại trang để đăng nhập rồi làm lại.";
  if (res.error === "empty") return "Chưa chọn đơn nào.";
  return "Chưa làm được, vui lòng thử lại.";
}

const MENU_WIDTH = 208;
const ITEM = "flex w-full items-center px-3 py-2 text-left text-[0.95rem] text-ink hover:bg-pen-tint focus:bg-pen-tint focus:outline-none";

// Nút ⋯ của từng dòng. Popover nằm ở lớp trên cùng nên không bị khung cuộn của bảng cắt.
function RowMenu({ row, trash, disabled, onTrash, onRestore, onPurge }: {
  row: TableRow;
  trash: boolean;
  disabled: boolean;
  onTrash: () => void;
  onRestore: () => void;
  onPurge: () => void;
}) {
  const menuId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const items = () => Array.from(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []);
  const close = () => menu.current?.hidePopover();

  // Đặt menu ngay dưới nút, sát mép phải; thiếu chỗ phía dưới thì lật lên trên.
  function place() {
    const b = button.current?.getBoundingClientRect();
    const m = menu.current;
    if (!b || !m) return;
    m.style.left = `${Math.max(8, Math.min(b.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8))}px`;
    const h = m.offsetHeight;
    m.style.top = `${b.bottom + 4 + h > window.innerHeight - 8 && b.top - 4 - h > 8 ? b.top - 4 - h : b.bottom + 4}px`;
  }

  useEffect(() => {
    const m = menu.current;
    if (!m) return;
    // Cuộn trang hoặc đổi cỡ cửa sổ thì đóng, tránh menu lệch khỏi nút.
    const hide = () => m.matches(":popover-open") && m.hidePopover();
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, []);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const list = items();
    const i = list.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => {
      e.preventDefault();
      list[(n + list.length) % list.length]?.focus();
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(list.length - 1);
    else if (e.key === "Tab") close();
  }

  // Đóng menu trước rồi mới chạy thao tác.
  function choose(fn: () => void) {
    close();
    fn();
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        popoverTarget={menuId}
        disabled={disabled}
        aria-haspopup="menu"
        aria-label={`Thao tác với đơn ${row.code}`}
        className="flex size-9 items-center justify-center rounded-md text-xl leading-none text-ink-soft hover:bg-desk hover:text-ink disabled:opacity-50"
      >
        <span aria-hidden="true">⋯</span>
      </button>
      <div
        ref={menu}
        id={menuId}
        popover="auto"
        role="menu"
        aria-label={`Thao tác với đơn ${row.code}`}
        onKeyDown={onKeyDown}
        onToggle={(e) => {
          if (e.newState === "open") {
            place();
            items()[0]?.focus();
          } else if (menu.current?.contains(document.activeElement)) {
            button.current?.focus();
          }
        }}
        style={{ width: MENU_WIDTH }}
        className="fixed inset-auto m-0 rounded-md border border-desk-deep bg-paper p-0 py-1 shadow-paper"
      >
        <Link role="menuitem" href={`/admin/don/${row.id}`} className={ITEM}>
          Xem đơn
        </Link>
        {trash ? (
          <>
            <button role="menuitem" type="button" onClick={() => choose(onRestore)} className={ITEM}>
              Khôi phục
            </button>
            <button role="menuitem" type="button" onClick={() => choose(onPurge)} className={`${ITEM} text-danger`}>
              Xoá vĩnh viễn
            </button>
          </>
        ) : (
          <>
            <Link role="menuitem" href={`/admin/don/${row.id}/sua`} className={ITEM}>
              Sửa thông tin
            </Link>
            <a role="menuitem" href={`/api/admin/don/${row.id}/pdf?tai=1`} className={ITEM}>
              Tải PDF
            </a>
            <div role="separator" className="my-1 border-t border-desk" />
            <button role="menuitem" type="button" onClick={() => choose(onTrash)} className={`${ITEM} text-danger`}>
              Xoá
            </button>
          </>
        )}
      </div>
    </>
  );
}

// Danh sách đơn: nút ⋯ cho từng đơn; ô chọn để xoá / khôi phục nhiều đơn một lúc.
export function SubmissionTable({ rows, trash, atLabel, empty }: { rows: TableRow[]; trash: boolean; atLabel: string; empty: ReactNode }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, startTransition] = useTransition();

  // Chỉ tính các đơn còn trên trang (sau khi xoá/đổi trang, đơn cũ tự rơi khỏi lựa chọn).
  const chosen = rows.filter((r) => selected.has(r.id)).map((r) => r.id);
  const all = rows.length > 0 && chosen.length === rows.length;
  const some = chosen.length > 0 && !all;

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function run(action: (ids: number[]) => Promise<BulkResult>, ids: number[], done: (n: number) => Notice) {
    startTransition(async () => {
      try {
        const res = await action(ids);
        if (res.ok) {
          setSelected((prev) => new Set([...prev].filter((id) => !ids.includes(id))));
          setNotice(done(res.ids.length));
          router.refresh();
        } else {
          setNotice({ tone: "error", text: failText(res) });
        }
      } catch {
        setNotice({ tone: "error", text: "Chưa làm được. Kiểm tra kết nối mạng rồi thử lại." });
      }
    });
  }

  const moveToTrash = (ids: number[]) =>
    run(trashAction, ids, (n) => ({ tone: "ok", text: `Đã chuyển ${n} đơn vào thùng rác.`, undo: ids }));
  const restore = (ids: number[], text: (n: number) => string) => run(restoreAction, ids, (n) => ({ tone: "ok", text: text(n) }));
  const purge = (ids: number[], what: string) => {
    if (!window.confirm(`Xoá vĩnh viễn ${what}? Sau bước này không khôi phục được nữa.`)) return;
    run(purgeAction, ids, (n) => ({ tone: "ok", text: `Đã xoá vĩnh viễn ${n} đơn.` }));
  };

  return (
    <div className="mt-5">
      {notice && (
        <div
          role="status"
          className={`mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border px-4 py-3 text-[0.95rem] ${
            notice.tone === "ok" ? "border-[#b9dcc8] bg-ok-tint text-ok" : "border-[#e7b9b3] bg-danger-tint text-danger"
          }`}
        >
          <span>{notice.text}</span>
          {notice.undo && (
            <button
              type="button"
              disabled={pending}
              onClick={() => restore(notice.undo!, (n) => `Đã khôi phục ${n} đơn.`)}
              className="font-semibold underline underline-offset-4"
            >
              Hoàn tác
            </button>
          )}
          <button type="button" onClick={() => setNotice(null)} className="ml-auto text-sm text-ink-soft hover:text-ink">
            Đóng
          </button>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-md border border-desk-deep bg-paper">{empty}</div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-desk-deep bg-paper">
          <table className="w-full min-w-[60rem] text-left text-[0.95rem]">
            <thead className="border-b border-desk-deep text-sm text-ink-soft">
              <tr className={chosen.length ? "bg-pen-tint" : ""}>
                <th scope="col" className="w-12 p-0">
                  <label className="flex min-h-12 cursor-pointer items-center justify-center px-4">
                    <input
                      type="checkbox"
                      checked={all}
                      ref={(el) => {
                        if (el) el.indeterminate = some;
                      }}
                      onChange={() => setSelected(all ? new Set() : new Set(rows.map((r) => r.id)))}
                      aria-label="Chọn tất cả đơn trên trang này"
                      className="size-[1.1rem] accent-pen"
                    />
                  </label>
                </th>
                {chosen.length > 0 ? (
                  // Đã chọn: hàng tiêu đề thành thanh thao tác hàng loạt.
                  <th scope="col" colSpan={8} className="px-4 py-1.5 font-normal">
                    <div className="flex flex-wrap items-center gap-2">
                      <span aria-live="polite" className="mr-2 font-semibold text-ink">
                        Đã chọn {chosen.length} đơn
                      </span>
                      {trash ? (
                        <>
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => restore(chosen, (n) => `Đã khôi phục ${n} đơn về danh sách.`)}
                            className="btn btn-quiet min-h-9 py-1 text-sm"
                          >
                            Khôi phục
                          </button>
                          <button type="button" disabled={pending} onClick={() => purge(chosen, `${chosen.length} đơn`)} className="btn btn-danger min-h-9 py-1 text-sm">
                            Xoá vĩnh viễn
                          </button>
                        </>
                      ) : (
                        <button type="button" disabled={pending} onClick={() => moveToTrash(chosen)} className="btn btn-danger min-h-9 py-1 text-sm">
                          Xoá
                        </button>
                      )}
                      <button type="button" disabled={pending} onClick={() => setSelected(new Set())} className="min-h-9 px-2 text-sm text-ink-soft hover:text-ink">
                        Bỏ chọn
                      </button>
                    </div>
                  </th>
                ) : (
                  <>
                    <th scope="col" className="px-4 py-3 font-medium">Mã đơn</th>
                    <th scope="col" className="px-4 py-3 font-medium">Loại đơn</th>
                    <th scope="col" className="px-4 py-3 font-medium">Học sinh</th>
                    <th scope="col" className="px-4 py-3 font-medium">Lớp</th>
                    <th scope="col" className="px-4 py-3 font-medium">Người làm đơn</th>
                    <th scope="col" className="px-4 py-3 font-medium">Điện thoại</th>
                    <th scope="col" className="px-4 py-3 font-medium">{atLabel}</th>
                    <th scope="col" className="w-14 px-2 py-3">
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const isChosen = selected.has(r.id);
                return (
                  <tr
                    key={r.id}
                    className={`relative border-b border-desk last:border-0 focus-within:bg-pen-tint/60 ${isChosen ? "bg-pen-tint" : "hover:bg-pen-tint/60"}`}
                  >
                    <td className="relative z-10 w-12 p-0">
                      <label className="flex min-h-12 cursor-pointer items-center justify-center px-4">
                        <input
                          type="checkbox"
                          checked={isChosen}
                          onChange={() => toggle(r.id)}
                          aria-label={`Chọn đơn ${r.code}`}
                          className="size-[1.1rem] accent-pen"
                        />
                      </label>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/don/${r.id}`}
                        className={`after:absolute after:inset-0 after:content-[''] ${r.unread ? "font-bold text-pen" : "text-ink"}`}
                      >
                        {r.code}
                      </Link>
                      {r.unread && <span className="ml-2 rounded bg-fpt/15 px-1.5 py-0.5 text-xs font-semibold text-[#a4480f]">Mới</span>}
                    </td>
                    <td className="px-4 py-3">{r.typeLabel}</td>
                    <td className={`px-4 py-3 ${r.unread ? "font-semibold" : ""}`}>{r.student}</td>
                    <td className="px-4 py-3">{r.className}</td>
                    <td className="px-4 py-3">{r.parent}</td>
                    <td className="px-4 py-3 tabular-nums">{r.phone}</td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-ink-soft">{r.at}</td>
                    <td className="relative z-10 w-14 px-2 py-1.5 text-right">
                      <RowMenu
                        row={r}
                        trash={trash}
                        disabled={pending}
                        onTrash={() => moveToTrash([r.id])}
                        onRestore={() => restore([r.id], () => `Đã khôi phục đơn ${r.code} về danh sách.`)}
                        onPurge={() => purge([r.id], `đơn ${r.code}`)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
