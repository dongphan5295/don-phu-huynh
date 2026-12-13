import { rgb } from "pdf-lib";
import type { RutHoSoData } from "../forms.ts";
import { centered, clean, fieldRow, flow, measureLines, text, type Ctx, type Run, type Style } from "./engine.ts";

// Khổ A4 như file Word "Đơn xin rút hồ sơ.docx".
export const RUT_PAGE = { width: 595.44, height: 841.92 };

const R: Style = { font: "regular", size: 12 };
const B: Style = { font: "bold", size: 12 };
const I: Style = { font: "italic", size: 12 };
const BI: Style = { font: "boldItalic", size: 12 };
const U: Style = { font: "regular", size: 12, underline: true };

const LEFT = 56.64;
const RIGHT = 552.71;

export interface SignDate {
  day: string;
  month: string;
  year: string;
}

export function drawRutHoSo(ctx: Ctx, d: Partial<RutHoSoData>, signed: SignDate | null, logo: { draw: (x: number, top: number, w: number, h: number) => void }): void {
  // --- Đầu trang: logo, quốc hiệu, ô ID ---
  logo.draw(45, 56.95, 156.4, 50.25);
  text(ctx, "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", 223.98, 71.28, R);
  text(ctx, "Độc lập - Tự do - Hạnh phúc", 263.9, 89.04, { font: "bold", size: 13 });
  ctx.page.drawRectangle({
    x: 505.3,
    y: ctx.pageHeight - 68.95 - 37.25,
    width: 61,
    height: 37.25,
    borderWidth: 0.75,
    borderColor: rgb(0, 0, 0),
  });
  text(ctx, "ID", 530.82, 78.48, { font: "bold", size: 9 });
  text(ctx, "………..", 516.57, 102.48, { font: "regular", size: 11 });
  text(ctx, "ĐƠN XIN RÚT HỒ SƠ", 224.24, 138.48, { font: "bold", size: 16 });

  // --- Thông tin người làm đơn: nhãn đậm nghiêng, phần điền nghiêng như chuỗi chấm gốc ---
  text(ctx, "Kính gửi: Ban giám hiệu Trường Tiểu học, THCS & THPT FPT", LEFT, 174.96, BI);
  fieldRow(ctx, 193.92, [{ x: LEFT, label: [{ text: "Tôi tên là: ", style: BI }], blank: "……………………………………………………………………………………………………………", value: d.hoTenPhuHuynh, style: I }], RIGHT);
  fieldRow(
    ctx,
    212.64,
    [
      { x: LEFT, label: [{ text: "Số căn cước công dân:", style: BI }], blank: "…………………………………", value: d.soCccd, style: I },
      { x: 308.97, label: [{ text: "ĐTDĐ", style: BI }, { text: ":", style: I }], blank: "…………………………………………………", value: d.soDienThoai, style: I },
    ],
    RIGHT,
  );
  fieldRow(
    ctx,
    231.6,
    [
      { x: LEFT, label: [{ text: "Cha mẹ học sinh em:", style: BI }], blank: "………………………………………", value: d.hoTenHocSinh, style: I },
      { x: 322.03, label: [{ text: "MSHS:", style: BI }], blank: ".................................", value: d.maHocSinh, style: I },
      { x: 458.38, label: [{ text: "Lớp:", style: BI }], blank: "................", value: d.lop, style: I },
    ],
    RIGHT,
  );

  // --- Đề nghị ---
  text(ctx, "Kính đề nghị nhà trường cho tôi được:", LEFT, 259.2, R);
  text(ctx, "- Rút hồ sơ", 92.14, 284.88, R);
  text(ctx, `- Rút phí theo quy định tài chính năm học ${d.namHoc || "20… - 20…"}`, 92.14, 310.8, R);
  text(ctx, "- Hạch toán và hoàn trả chi phí theo thông tin sau:", 92.14, 336.48, R);

  const bank: [string, string, string | undefined, number][] = [
    ["+ Số tài khoản:", "……………………………………………………………………", d.soTaiKhoan, 355.68],
    ["+ Chủ tài khoản ", "………………………………………………………………….", d.chuTaiKhoan, 374.4],
    ["+ Tại Ngân hàng:", "………………………………………………………………....", d.nganHang, 393.12],
    ["+ Chi nhánh:", "………………………………………………………………………", d.chiNhanh, 412.08],
  ];
  for (const [label, blank, value, top] of bank) {
    fieldRow(ctx, top, [{ x: LEFT, label: [{ text: label, style: R }], blank, value, style: R }], RIGHT);
  }

  // --- Lý do: mẫu để trống 2 dòng (không có chấm) ---
  const colonX = text(ctx, "Lý do nộp đơn", LEFT, 430.8, U);
  const reasonX = text(ctx, ": ", colonX, 430.8, R);
  // Xuống dòng trong lý do được gộp thành một đoạn để luôn vừa 3 dòng của mẫu.
  const reason = clean(ctx, d.lyDo);
  if (reason) drawReason(ctx, reason, reasonX);

  // --- Cam kết (căn đều hai bên như mẫu) ---
  flow(
    ctx,
    [
      { text: "Cam kết:", style: U },
      { text: " Mọi thông tin trên là chính xác. Tôi đã đọc kỹ và chấp thuận việc hoàn trả phí theo Quyết định tài chính năm học ", style: R },
      { text: d.namHoc || "20….- 20…", style: R, raw: !d.namHoc },
    ],
    { firstX: LEFT, leftX: LEFT, rightX: RIGHT, top: 486.96, pitch: 14.16, justify: true },
  );

  // --- Ngày ký, chữ ký ---
  const place = clean(ctx, d.noiLamDon);
  const dateLine = signed
    ? `${place || "…………"}, ngày ${signed.day} tháng ${signed.month} năm ${signed.year}`
    : "…………, ngày …… tháng …… năm 20…";
  centered(ctx, dateLine, 376.32, 524.88, I);
  text(ctx, "Người làm đơn", 273.11, 544.56, B);
  text(ctx, "Người nhận đơn", 448.63, 544.56, B);
  // Tên người làm đơn dưới chỗ ký, không lấn sang cột "Người nhận đơn".
  const signer = clean(ctx, d.hoTenPhuHuynh);
  if (signer) centered(ctx, signer, 311.7, 600, B, 250);

  // --- Phần nhà trường giải quyết (giữ nguyên mẫu) ---
  text(ctx, "Giải quyết của phòng QLĐT:", 62.4, 640.8, B);
  text(ctx, "……………………………………………………………", 62.4, 666.48, R);
  text(ctx, "……………………………………………………………", 62.4, 680.4, R);
  text(ctx, "Giải quyết của Văn phòng:", 62.4, 700.32, B);
  text(ctx, "Thư viện: …………………………………………………", 62.4, 726, R);
  text(ctx, "Tài chính:", 62.4, 751.92, R);
  text(ctx, "…………………………………………………", 111.38, 751.92, R);
  text(ctx, "Bán trú:", 62.4, 771.36, R);
  text(ctx, "……………………………………………………………", 62.4, 785.28, R);
  text(ctx, "……………………………………..……………………..", 62.4, 799.2, R);

  text(ctx, "Duyệt của Giám đốc Điều hành:", 363, 640.8, B);
  text(ctx, "…………………………………………", 360, 666.48, R);
  text(ctx, "…………………………………………", 360, 680.16, R);
  text(ctx, "…………………………………………", 360, 694.32, R);
  text(ctx, "Huế, ngày", 373.74, 714, I);
  text(ctx, "tháng", 435.06, 714, I);
  text(ctx, "năm 2026", 474.39, 714, I);
  text(ctx, "Nguyễn Mậu Nhật Khánh", 381.38, 793.2, B);
}

// Lý do: in liền sau "Lý do nộp đơn:", căn đều hai bên, giãn dòng như đoạn "Cam kết" (Word).
// Chỉ dùng khoảng trống 2 dòng của mẫu; dài quá thì thu nhỏ chữ để không đẩy phần dưới.
function drawReason(ctx: Ctx, reason: string, firstX: number): void {
  const firstTop = 430.8;
  const lastTop = 472.2; // dòng "Cam kết" ở 486.96
  for (let size = 12; size >= 9; size -= 0.5) {
    const style: Style = { font: "regular", size };
    const pitch = Math.round(size * 1.18 * 100) / 100; // 14.16 ở cỡ 12
    const maxLines = Math.floor((lastTop - firstTop) / pitch + 0.001) + 1;
    const runs: Run[] = [{ text: reason, style }];
    const opts = { firstX, leftX: LEFT, rightX: RIGHT, top: firstTop, pitch, justify: true };
    if (measureLines(ctx, runs, opts) <= maxLines || size <= 9) {
      flow(ctx, runs, opts);
      return;
    }
  }
}
