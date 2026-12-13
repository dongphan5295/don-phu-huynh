import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CopyLink } from "@/components/admin/CopyLink";
import { RestoreNotice } from "@/components/admin/RestoreNotice";
import { SubmissionTable, type TableRow } from "@/components/admin/SubmissionTable";
import { requireAdmin } from "@/lib/auth";
import { vnDateTime } from "@/lib/dates";
import { isFormType, type FormType } from "@/lib/forms";
import { LEVELS, gradeOf, isLevelKey, levelOf } from "@/lib/grades";
import { PAGE_SIZE, TRASH_DAYS, getSubmission, listSubmissions, submissionCode } from "@/lib/submissions";

export const metadata: Metadata = { title: "Danh sách đơn", robots: { index: false } };

type Search = {
  loai?: string;
  q?: string;
  cap?: string;
  khoi?: string;
  lop?: string;
  trang?: string;
  xem?: string;
  "da-xoa"?: string;
  "da-xoa-han"?: string;
};

const TYPE_SHORT: Record<FormType, string> = { "rut-ho-so": "Rút hồ sơ", "chuyen-truong": "Chuyển trường" };

const TABS: { key: FormType | undefined; label: string }[] = [
  { key: undefined, label: "Tất cả" },
  { key: "rut-ho-so", label: "Rút hồ sơ" },
  { key: "chuyen-truong", label: "Chuyển trường" },
];

interface Params {
  xem?: "thung-rac";
  loai?: string;
  q?: string;
  cap?: string;
  khoi?: number;
  lop?: string;
  trang?: number;
}

function href(params: Params): string {
  const sp = new URLSearchParams();
  if (params.xem) sp.set("xem", params.xem);
  if (params.loai) sp.set("loai", params.loai);
  if (params.q) sp.set("q", params.q);
  if (params.cap) sp.set("cap", params.cap);
  if (params.khoi) sp.set("khoi", String(params.khoi));
  if (params.lop) sp.set("lop", params.lop);
  if (params.trang && params.trang > 1) sp.set("trang", String(params.trang));
  const s = sp.toString();
  return s ? `/admin?${s}` : "/admin";
}

function Chip({ to, active, label, n }: { to: string; active: boolean; label: string; n?: number }) {
  return (
    <Link
      href={to}
      aria-current={active ? "true" : undefined}
      className={`inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-sm ${
        active ? "border-pen bg-pen font-medium text-white" : "border-rule bg-paper text-ink hover:border-ink-soft"
      }`}
    >
      {label}
      {n !== undefined && <span className={`tabular-nums ${active ? "text-white/80" : "text-ink-soft"}`}>({n})</span>}
    </Link>
  );
}

function FilterRow({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div role="group" aria-labelledby={id} className="flex flex-wrap items-center gap-2">
      <span id={id} className="w-full text-sm text-ink-soft sm:w-16">
        {label}
      </span>
      {children}
    </div>
  );
}

export default async function AdminList({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin();
  const sp = await searchParams;
  const trash = sp.xem === "thung-rac";
  const mode: Params = trash ? { xem: "thung-rac" } : {};
  const type = sp.loai && isFormType(sp.loai) ? sp.loai : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const page = Math.max(1, Number.parseInt(sp.trang ?? "1", 10) || 1);
  // Lớp hẹp nhất, rồi khối, rồi cấp; mục hẹp hơn quyết định mục rộng hơn.
  const lopParam = typeof sp.lop === "string" ? sp.lop.trim().toLocaleUpperCase("vi").slice(0, 10) : "";
  const lopGrade = lopParam ? gradeOf(lopParam) : null;
  const lop = lopGrade ? lopParam : undefined;
  const khoiParam = Number(sp.khoi);
  const grade = lopGrade ?? (levelOf(khoiParam) ? khoiParam : undefined);
  const capParam = sp.cap && isLevelKey(sp.cap) ? sp.cap : undefined;
  const levelDef = grade ? levelOf(grade) : LEVELS.find((l) => l.key === capParam);
  const level = levelDef?.key;

  const { rows, total, counts, unread, trashTotal, gradeCounts, classCounts } = await listSubmissions({
    type,
    query: q,
    level,
    grade,
    className: lop,
    trash,
    page,
  });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // Giữ bộ lọc cấp/khối/lớp khi đổi loại đơn, tìm kiếm, sang trang.
  const group: Params = lop ? { lop } : grade ? { khoi: grade } : level ? { cap: level } : {};
  const countGrades = (grades: readonly number[]) => grades.reduce((sum, g) => sum + (gradeCounts.get(g) ?? 0), 0);

  // Vừa xoá 1 đơn từ trang xem đơn: báo kèm nút hoàn tác.
  const trashedId = Number(sp["da-xoa"]);
  const trashed = !trash && Number.isSafeInteger(trashedId) && trashedId > 0 ? await getSubmission(trashedId) : null;

  const tableRows: TableRow[] = rows.map((r) => ({
    id: r.id,
    code: submissionCode(r.type, r.id),
    typeLabel: TYPE_SHORT[r.type],
    student: r.studentName,
    className: r.className,
    parent: r.parentName,
    phone: r.phone,
    at: vnDateTime(trash && r.deletedAt ? r.deletedAt : r.createdAt),
    unread: !trash && !r.viewedAt,
  }));

  return (
    <>
      {trash ? (
        <div>
          <Link href="/admin" className="inline-flex items-center gap-2 rounded text-sm font-medium text-ink-soft hover:text-ink">
            <span aria-hidden="true">‹</span> Danh sách đơn
          </Link>
          <h1 className="mt-4 font-serif text-[1.9rem] font-bold leading-tight">Thùng rác</h1>
          <p className="mt-1 max-w-3xl text-ink-soft">
            {trashTotal === 0
              ? "Thùng rác trống."
              : `${trashTotal} đơn đã xoá. Đơn ở đây tự xoá vĩnh viễn sau ${TRASH_DAYS} ngày; khôi phục để đưa đơn trở lại danh sách.`}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-serif text-[1.9rem] font-bold leading-tight">Danh sách đơn</h1>
            <p className="mt-1 text-ink-soft">
              {counts.all === 0
                ? "Chưa có đơn nào."
                : unread > 0
                  ? `${unread} đơn chưa xem trong tổng số ${counts.all} đơn.`
                  : `Đã xem hết ${counts.all} đơn.`}
              {trashTotal > 0 && (
                <>
                  {" "}
                  <Link href="/admin?xem=thung-rac" className="text-ink underline underline-offset-4 hover:text-pen">
                    Thùng rác có {trashTotal} đơn
                  </Link>
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-soft">Gửi cho phụ huynh:</span>
            <CopyLink path="/rut-ho-so" label="đơn rút hồ sơ" />
            <CopyLink path="/chuyen-truong" label="đơn chuyển trường" />
          </div>
        </div>
      )}

      {trashed?.deletedAt && <RestoreNotice id={trashed.id} code={submissionCode(trashed.type, trashed.id)} />}
      {trash && sp["da-xoa-han"] && (
        <p role="status" className="mt-6 rounded-md border border-[#b9dcc8] bg-ok-tint px-4 py-3 text-[0.95rem] text-ok">
          Đã xoá vĩnh viễn đơn.
        </p>
      )}

      <div className="mt-7 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <nav aria-label="Loại đơn" className="flex gap-1 rounded-lg bg-desk-deep/60 p-1">
          {TABS.map((t) => {
            const active = t.key === type;
            const n = t.key ? counts[t.key] : counts.all;
            return (
              <Link
                key={t.label}
                href={href({ ...mode, loai: t.key, q, ...group })}
                aria-current={active ? "page" : undefined}
                className={`rounded-md px-3.5 py-2 text-sm font-medium ${active ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink"}`}
              >
                {t.label} <span className="tabular-nums text-ink-soft">({n})</span>
              </Link>
            );
          })}
        </nav>
        <form role="search" action="/admin" className="flex w-full gap-2 md:w-auto">
          {trash && <input type="hidden" name="xem" value="thung-rac" />}
          {type && <input type="hidden" name="loai" value={type} />}
          {level && !grade && <input type="hidden" name="cap" value={level} />}
          {grade && !lop && <input type="hidden" name="khoi" value={grade} />}
          {lop && <input type="hidden" name="lop" value={lop} />}
          <label htmlFor="q" className="sr-only">
            Tìm đơn
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Tên học sinh, phụ huynh, lớp, SĐT, mã đơn"
            className="min-h-10 w-full rounded-md border border-rule bg-paper px-3 text-[0.95rem] md:w-80"
          />
          <button type="submit" className="btn btn-quiet min-h-10 py-1.5">
            Tìm
          </button>
        </form>
      </div>

      <div className="mt-5 space-y-2.5">
        <FilterRow id="loc-cap" label="Cấp học">
          <Chip to={href({ ...mode, loai: type, q })} active={!level} label="Tất cả" n={type ? counts[type] : counts.all} />
          {LEVELS.map((l) => (
            <Chip key={l.key} to={href({ ...mode, loai: type, q, cap: l.key })} active={level === l.key} label={l.label} n={countGrades(l.grades)} />
          ))}
        </FilterRow>
        {levelDef && (
          <FilterRow id="loc-khoi" label="Khối">
            <Chip to={href({ ...mode, loai: type, q, cap: levelDef.key })} active={!grade} label="Tất cả khối" />
            {levelDef.grades.map((g) => (
              <Chip key={g} to={href({ ...mode, loai: type, q, khoi: g })} active={grade === g} label={`Khối ${g}`} n={gradeCounts.get(g) ?? 0} />
            ))}
          </FilterRow>
        )}
        {grade && classCounts.length > 0 && (
          <FilterRow id="loc-lop" label="Lớp">
            <Chip to={href({ ...mode, loai: type, q, khoi: grade })} active={!lop} label="Tất cả lớp" />
            {classCounts.map((c) => (
              <Chip key={c.className} to={href({ ...mode, loai: type, q, lop: c.className })} active={lop === c.className} label={c.className} n={c.n} />
            ))}
          </FilterRow>
        )}
      </div>

      <SubmissionTable
        rows={tableRows}
        trash={trash}
        atLabel={trash ? "Xoá lúc" : "Gửi lúc"}
        empty={
          <div className="px-6 py-14 text-center">
            <p className="font-medium">
              {q ? `Không có đơn nào khớp “${q}”.` : trash ? "Không có đơn nào trong thùng rác ở mục này." : "Chưa có đơn nào ở mục này."}
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              {q ? (
                <Link href={href({ ...mode, loai: type, ...group })} className="underline underline-offset-4">
                  Xoá từ khoá tìm kiếm
                </Link>
              ) : level ? (
                <Link href={href({ ...mode, loai: type })} className="underline underline-offset-4">
                  Xem đơn mọi cấp học
                </Link>
              ) : trash ? (
                <Link href="/admin" className="underline underline-offset-4">
                  Về danh sách đơn
                </Link>
              ) : (
                "Chép link ở trên và gửi cho phụ huynh để họ điền đơn."
              )}
            </p>
          </div>
        }
      />

      {pages > 1 && (
        <nav aria-label="Phân trang" className="mt-5 flex items-center justify-between text-sm">
          <span className="text-ink-soft">
            Trang {Math.min(page, pages)}/{pages}, {total} đơn
          </span>
          <div className="flex gap-2">
            {page > 1 ? (
              <Link href={href({ ...mode, loai: type, q, ...group, trang: page - 1 })} className="btn btn-quiet min-h-9 py-1.5">
                Trang trước
              </Link>
            ) : null}
            {page < pages ? (
              <Link href={href({ ...mode, loai: type, q, ...group, trang: page + 1 })} className="btn btn-quiet min-h-9 py-1.5">
                Trang sau
              </Link>
            ) : null}
          </div>
        </nav>
      )}
    </>
  );
}
