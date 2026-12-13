import Image from "next/image";
import Link from "next/link";

const FORMS = [
  {
    href: "/rut-ho-so",
    title: "ĐƠN XIN RÚT HỒ SƠ",
    when: "Khi học sinh thôi học tại trường: rút hồ sơ và đề nghị hoàn trả phí theo quy định tài chính.",
    needs: "Cần có: số căn cước công dân, thông tin tài khoản ngân hàng nhận tiền hoàn trả.",
    tilt: "sm:-rotate-[0.6deg]",
  },
  {
    href: "/chuyen-truong",
    title: "ĐƠN XIN CHUYỂN TRƯỜNG",
    when: "Khi học sinh chuyển sang học tại một trường khác.",
    needs: "Cần có: tên trường chuyển đến, lớp và năm học chuyển đến, ngày chuyển đi.",
    tilt: "sm:rotate-[0.5deg]",
  },
];

export default function Home() {
  return (
    <div className="min-h-dvh">
      <main className="mx-auto max-w-5xl px-5 pb-20 pt-10 sm:pt-16">
        <div className="flex items-center gap-4">
          <Image src="/logo-fpt.jpg" alt="FPT Education – Trường phổ thông FPT" width={174} height={56} priority className="h-11 w-auto mix-blend-multiply" />
        </div>
        <h1 className="mt-8 max-w-2xl font-serif text-[2.1rem] font-bold leading-tight sm:text-[2.6rem]">Đơn từ dành cho phụ huynh</h1>
        <p className="mt-3 max-w-xl text-[1.05rem] text-ink-soft">
          Trường Tiểu học, THCS &amp; THPT FPT. Chọn loại đơn, điền thông tin và gửi trực tuyến; nhà trường nhận và in đơn theo đúng mẫu giấy.
        </p>

        <ul className="mt-12 grid gap-8 sm:grid-cols-2 sm:gap-10">
          {FORMS.map((f) => (
            <li key={f.href}>
              <Link
                href={f.href}
                className={`group block h-full bg-paper px-7 pb-7 pt-8 shadow-paper transition-transform duration-200 hover:rotate-0 hover:-translate-y-0.5 focus-visible:rotate-0 ${f.tilt}`}
              >
                <div className="text-center font-serif text-[0.72rem] leading-snug text-ink-soft" aria-hidden="true">
                  <p>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
                  <p className="font-bold">Độc lập - Tự do - Hạnh phúc</p>
                </div>
                <h2 className="mt-5 text-center font-serif text-[1.35rem] font-bold tracking-wide">{f.title}</h2>
                <div className="mt-6 space-y-2 border-t border-dotted border-rule pt-5 text-[0.97rem]">
                  <p>{f.when}</p>
                  <p className="text-ink-soft">{f.needs}</p>
                </div>
                <p className="mt-6 font-semibold text-pen underline decoration-pen/30 underline-offset-4 group-hover:decoration-pen">Điền đơn này</p>
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-16 text-sm text-ink-soft">
          Cán bộ nhà trường xem đơn tại{" "}
          <Link href="/admin" className="font-medium text-ink underline underline-offset-4">
            trang quản lý
          </Link>
          .
        </p>
      </main>
    </div>
  );
}
