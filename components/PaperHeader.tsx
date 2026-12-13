import Image from "next/image";
import type { FormType } from "@/lib/forms";

// Đầu tờ đơn, dựng lại theo 2 file Word: đơn rút hồ sơ có logo trường bên trái,
// đơn chuyển trường chỉ có quốc hiệu căn giữa.
export function PaperHeader({ type }: { type: FormType }) {
  const nation = (
    <div className="text-center font-serif leading-snug">
      <p className={type === "rut-ho-so" ? "text-[0.95rem]" : "text-[0.95rem] font-bold"}>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
      <p className={`inline-block pb-0.5 text-[1.02rem] font-bold ${type === "chuyen-truong" ? "border-b border-ink" : ""}`}>
        {type === "rut-ho-so" ? "Độc lập - Tự do - Hạnh phúc" : "Độc lập – Tự do – Hạnh phúc"}
      </p>
    </div>
  );

  return (
    <header className="mb-8">
      {type === "rut-ho-so" ? (
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:justify-between">
          <Image src="/logo-fpt.jpg" alt="FPT Education – Trường phổ thông FPT" width={174} height={56} priority className="h-auto w-36 sm:w-40" />
          {nation}
          <span className="hidden w-40 sm:block" aria-hidden="true" />
        </div>
      ) : (
        nation
      )}
      <h1 className="mt-7 text-center font-serif text-[1.6rem] font-bold tracking-wide sm:text-[1.85rem]">
        {type === "rut-ho-so" ? "ĐƠN XIN RÚT HỒ SƠ" : "ĐƠN XIN CHUYỂN TRƯỜNG"}
      </h1>
      <p className="mt-5 font-serif text-[1.05rem] italic">
        {type === "rut-ho-so" ? (
          <>
            <span className="font-bold">Kính gửi:</span> Ban giám hiệu Trường Tiểu học, THCS &amp; THPT FPT
          </>
        ) : (
          <>
            <span className="font-bold">Kính gửi:</span> Hiệu trưởng trường Tiểu học, THCS &amp; THPT FPT và Hiệu trưởng trường chuyển đến
          </>
        )}
      </p>
    </header>
  );
}
