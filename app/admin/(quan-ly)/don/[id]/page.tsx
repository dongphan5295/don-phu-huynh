import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton, TrashActions } from "@/components/admin/DeleteButton";
import { PdfActions } from "@/components/admin/PdfActions";
import { PdfFrame } from "@/components/admin/PdfFrame";
import { requireAdmin } from "@/lib/auth";
import { vnDateTime } from "@/lib/dates";
import { FIELD_LABELS, FORM_TITLES, changedFields, formatIsoDate } from "@/lib/forms";
import { TRASH_DAYS, getSubmission, markViewed, submissionCode } from "@/lib/submissions";

export const metadata: Metadata = { title: "Xem đơn", robots: { index: false } };

const DATE_FIELDS = new Set(["ngaySinh", "ngayChuyenDi"]);

function display(key: string, raw: string | undefined): string {
  return raw ? (DATE_FIELDS.has(key) ? formatIsoDate(raw) : raw) : "";
}

export default async function SubmissionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { id } = await params;
  const query = await searchParams;
  const saved = query["da-luu"];
  const restored = query["khoi-phuc"] === "1";
  const submission = /^\d{1,12}$/.test(id) ? await getSubmission(Number(id)) : null;
  if (!submission) notFound();
  if (!submission.viewedAt) await markViewed(submission.id);

  const code = submissionCode(submission.type, submission.id);
  const pdf = `/api/admin/don/${submission.id}/pdf`;
  // Đổi đường dẫn sau mỗi lần sửa để khung xem trước không giữ bản PDF cũ.
  const version = submission.updatedAt ? `?v=${submission.updatedAt.getTime()}` : "";
  const data = submission.data as unknown as Record<string, string | undefined>;
  const original = submission.originalData as unknown as Record<string, string | undefined> | null;
  const changed = new Set(original ? changedFields(submission.type, original, submission.data) : []);
  const isA4 = submission.type === "rut-ho-so";
  const deletedAt = submission.deletedAt;
  const purgeAt = deletedAt ? new Date(deletedAt.getTime() + TRASH_DAYS * 24 * 3600 * 1000) : null;

  return (
    <>
      <Link
        href={deletedAt ? "/admin?xem=thung-rac" : "/admin"}
        className="inline-flex items-center gap-2 rounded text-sm font-medium text-ink-soft hover:text-ink"
      >
        <span aria-hidden="true">‹</span> {deletedAt ? "Thùng rác" : "Danh sách đơn"}
      </Link>

      {deletedAt && purgeAt && (
        <div role="status" className="mt-4 flex flex-col gap-3 rounded-md border border-[#e7b9b3] bg-danger-tint px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[0.95rem]">
            Đơn này đang ở thùng rác (xoá lúc {vnDateTime(deletedAt)}), sẽ tự xoá vĩnh viễn lúc {vnDateTime(purgeAt)}.
          </p>
          <TrashActions id={submission.id} code={code} />
        </div>
      )}

      <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-serif text-[1.9rem] font-bold leading-tight">{FORM_TITLES[submission.type]}</h1>
          <p className="mt-1 text-ink-soft">
            Mã đơn <span className="font-semibold text-ink">{code}</span>, gửi lúc {vnDateTime(submission.createdAt)}
            {submission.updatedAt && <>. Nhà trường sửa lần cuối lúc {vnDateTime(submission.updatedAt)}</>}
          </p>
        </div>
        <PdfActions src={`${pdf}${version}`} downloadHref={`${pdf}?tai=1`} />
      </div>

      {restored && !deletedAt && (
        <p role="status" className="mt-6 rounded-md border border-[#b6dcc6] bg-ok-tint px-4 py-3 text-[0.95rem] text-ok">
          Đã khôi phục đơn về danh sách.
        </p>
      )}
      {saved === "1" && (
        <p role="status" className="mt-6 rounded-md border border-[#b6dcc6] bg-ok-tint px-4 py-3 text-[0.95rem] text-ok">
          Đã lưu thay đổi. Bản PDF bên dưới đã theo thông tin mới.
        </p>
      )}
      {saved === "0" && (
        <p role="status" className="mt-6 rounded-md border border-desk-deep bg-paper px-4 py-3 text-[0.95rem]">
          Không có thông tin nào thay đổi, đơn giữ nguyên.
        </p>
      )}

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(18rem,22rem)_1fr]">
        <section aria-labelledby="info-title" className="rounded-md border border-desk-deep bg-paper p-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="info-title" className="font-serif text-lg font-bold">
              {changed.size ? "Thông tin trên đơn" : "Thông tin phụ huynh đã điền"}
            </h2>
            {!deletedAt && (
              <Link href={`/admin/don/${submission.id}/sua`} className="shrink-0 rounded text-sm font-semibold text-pen underline-offset-4 hover:underline">
                Sửa thông tin
              </Link>
            )}
          </div>
          {changed.size > 0 && (
            <p className="mt-3 rounded-md bg-pen-tint px-3 py-2.5 text-sm">
              Nhà trường đã sửa {changed.size} mục. Dưới mỗi mục đã sửa có ghi thông tin phụ huynh điền trong đơn gửi lúc đầu.
            </p>
          )}
          <dl className="mt-4 divide-y divide-desk">
            {FIELD_LABELS[submission.type].map(([key, label]) => {
              const value = display(key, data[key]);
              const before = original && changed.has(key) ? display(key, original[key]) : null;
              return (
                <div key={key} className="py-2.5">
                  <dt className="text-sm text-ink-soft">
                    {label}
                    {before !== null && <span className="ml-2 rounded bg-fpt/15 px-1.5 py-0.5 text-xs font-semibold text-[#a4480f]">Đã sửa</span>}
                  </dt>
                  <dd className={`mt-0.5 whitespace-pre-line break-words ${value ? "text-pen" : "text-ink-soft"}`}>{value || "Không điền"}</dd>
                  {before !== null && (
                    <dd className="mt-1 whitespace-pre-line break-words text-sm text-ink-soft">
                      Phụ huynh điền: {before ? <span className="text-ink">{before}</span> : "để trống"}
                    </dd>
                  )}
                </div>
              );
            })}
          </dl>
          {!deletedAt && (
            <div className="mt-6 border-t border-desk pt-5">
              <DeleteButton id={submission.id} />
              <p className="mt-2 text-sm text-ink-soft">Đơn xoá được giữ trong thùng rác {TRASH_DAYS} ngày, khôi phục được.</p>
            </div>
          )}
        </section>

        <section aria-labelledby="pdf-title" className="min-w-0">
          <h2 id="pdf-title" className="sr-only">
            Bản PDF theo mẫu
          </h2>
          <PdfFrame
            src={`${pdf}${version}#view=FitH&navpanes=0`}
            title={`Bản PDF ${FORM_TITLES[submission.type].toLowerCase()} ${code}`}
            className={`w-full rounded-md border border-desk-deep bg-paper shadow-paper ${isA4 ? "aspect-[595/842]" : "aspect-[612/792]"}`}
          />
          <p className="mt-3 text-sm text-ink-soft">
            Nếu trình duyệt không hiện bản xem trước hoặc nút “In đơn” không chạy, bấm “Mở PDF ở tab mới” rồi in từ đó.
          </p>
        </section>
      </div>
    </>
  );
}
