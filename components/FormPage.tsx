import Image from "next/image";
import Link from "next/link";
import { DonForm } from "@/components/DonForm";
import { PaperHeader } from "@/components/PaperHeader";
import { vnToday } from "@/lib/dates";
import { DEFAULTS } from "@/lib/form-config";
import { currentSchoolYear, schoolYearOptions, type FormType } from "@/lib/forms";

export function FormPage({ type }: { type: FormType }) {
  const today = vnToday();
  return (
    <div className="min-h-dvh pb-16">
      <nav className="mx-auto flex max-w-[52rem] items-center justify-between gap-4 px-4 py-4 sm:px-0">
        <Link href="/" className="inline-flex items-center gap-2 rounded text-sm font-medium text-ink-soft hover:text-ink">
          <span aria-hidden="true">‹</span> Chọn loại đơn khác
        </Link>
        <Image src="/logo-fpt.jpg" alt="" width={112} height={36} className="h-7 w-auto opacity-90 mix-blend-multiply" />
      </nav>
      <main className="mx-auto max-w-[52rem] bg-paper px-5 py-9 shadow-paper sm:rounded-sm sm:px-14 sm:py-14">
        <PaperHeader type={type} />
        <DonForm
          type={type}
          schoolYears={schoolYearOptions()}
          initial={{ ...DEFAULTS, namHoc: currentSchoolYear() }}
          today={today.iso}
          signedLabel={today.label}
        />
      </main>
    </div>
  );
}
