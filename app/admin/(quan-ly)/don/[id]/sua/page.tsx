import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DonForm } from "@/components/DonForm";
import { requireAdmin } from "@/lib/auth";
import { vnToday } from "@/lib/dates";
import { FORM_TITLES, schoolYearOptions } from "@/lib/forms";
import { getSubmission, submissionCode } from "@/lib/submissions";

export const metadata: Metadata = { title: "Sửa đơn", robots: { index: false } };

export default async function EditSubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const submission = /^\d{1,12}$/.test(id) ? await getSubmission(Number(id)) : null;
  if (!submission) notFound();
  // Đơn trong thùng rác phải khôi phục rồi mới sửa.
  if (submission.deletedAt) redirect(`/admin/don/${submission.id}`);

  const code = submissionCode(submission.type, submission.id);
  const back = `/admin/don/${submission.id}`;
  const initial: Record<string, string> = {};
  for (const [key, value] of Object.entries(submission.data)) {
    if (typeof value === "string") initial[key] = value;
  }
  // Giữ được năm học cũ của đơn dù đã qua năm.
  const years = [...new Set([...schoolYearOptions(submission.createdAt), ...schoolYearOptions(), initial.namHoc].filter(Boolean))].sort();

  return (
    <>
      <Link href={back} className="inline-flex items-center gap-2 rounded text-sm font-medium text-ink-soft hover:text-ink">
        <span aria-hidden="true">‹</span> Quay lại đơn {code}
      </Link>

      <div className="mt-4">
        <h1 className="font-serif text-[1.9rem] font-bold leading-tight">Sửa {FORM_TITLES[submission.type].toLowerCase()}</h1>
        <p className="mt-1 max-w-2xl text-ink-soft">
          Mã đơn <span className="font-semibold text-ink">{code}</span>. Sửa những chỗ phụ huynh điền nhầm; bản PDF in ra sẽ theo thông tin mới ngay sau khi lưu.
        </p>
      </div>

      <div className="mt-8 max-w-[52rem] rounded-md border border-desk-deep bg-paper px-5 py-8 sm:px-10">
        <DonForm
          type={submission.type}
          schoolYears={years}
          initial={initial}
          today={vnToday().iso}
          signedLabel={vnToday(submission.createdAt).label}
          edit={{ id: submission.id, createdAt: submission.createdAt.toISOString(), backHref: back }}
        />
      </div>
    </>
  );
}
