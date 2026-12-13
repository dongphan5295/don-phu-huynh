import { formatIsoDate, type ChuyenTruongData } from "../forms.ts";
import { centered, clean, drawLabel, fieldRow, fitted, flow, rowFits, superscript, text, width, type Ctx, type Label, type RowField, type Run, type Style } from "./engine.ts";
import type { SignDate } from "./rut-ho-so.ts";

// Khổ Letter như file Word "Đơn xin chuyển trường.docx".
export const CHUYEN_PAGE = { width: 612, height: 792 };

const SIZE = 13;
const R: Style = { font: "regular", size: SIZE };
const B: Style = { font: "bold", size: SIZE };
const I: Style = { font: "italic", size: SIZE };

const INDENT = 120.41; // thụt đầu dòng
const TAB = 120.96; // dòng bắt đầu bằng phím Tab
const LEFT = 84.96; // lề trái
const WRAP = 555.3; // lề phải
const PITCH = 14.95; // 13pt, giãn dòng đơn
const DOT_LINE = "………………………………………………………………………………………………"; // dòng chấm trọn dòng của mẫu
// Khoảng trắng nhỏ Word để ở cỡ chỉ số trên giữa "trường" và "Tiểu học".
const SCHOOL = "trường Tiểu học, THCS & THPT FPT";

export function drawChuyenTruong(ctx: Ctx, d: Partial<ChuyenTruongData>, signed: SignDate | null): void {
  text(ctx, "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", 184.48, 68.64, B);
  text(ctx, "Độc lập – Tự do – Hạnh phúc", 232.06, 84.72, { font: "bold", size: 14 });
  ctx.page.drawLine({
    start: { x: 233.2, y: ctx.pageHeight - 87.5 },
    end: { x: 404.95, y: ctx.pageHeight - 87.5 },
    thickness: 0.75,
  });
  text(ctx, "ĐƠN XIN CHUYỂN TRƯỜNG", 224.87, 115.68, { font: "bold", size: 14 });

  text(ctx, "Kính gửi:", TAB, 145.68, R);
  text(ctx, `- Hiệu trưởng ${SCHOOL}`, 156.96, 160.8, R);
  // Tên trường dài thì xuống dòng thẳng hàng sau dấu "- ".
  field(ctx, [{ text: "- Hiệu trưởng trường", style: R }, { text: "2", style: R, sup: true }], "………………………………………………………", d.truongChuyenDen, 175.68, 156.96, 164.54);

  field(ctx, [{ text: "Tôi tên là:", style: R }], " ………………………………………………………………………….", d.hoTenPhuHuynh, 190.56);
  field(ctx, [{ text: "Hiện trú tại:", style: R }], "…………………………………………………………………………", d.diaChi, 205.44);

  // "Số điện thoại:……Địa chỉ email (nếu có):……": nhãn email giữ vị trí mẫu.
  // Email dài không vừa thì xuống dòng ở lề trái như Word.
  const phoneLabel: Label = { text: "Số điện thoại:", style: R };
  const phoneBlank = "……………………";
  const phone: RowField = { x: INDENT, label: [phoneLabel], blank: phoneBlank, value: d.soDienThoai, style: R };
  const emailField: RowField = {
    x: INDENT + width(ctx, phoneLabel.text + phoneBlank, R),
    label: [{ text: "Địa chỉ email (nếu có):", style: R }],
    blank: "…………………………",
    value: d.email,
    style: R,
  };
  const email = clean(ctx, d.email);
  if (!email || rowFits(ctx, [phone, emailField], WRAP)) {
    fieldRow(ctx, 220.56, [phone, emailField], WRAP);
  } else {
    fieldRow(ctx, 220.56, [phone, { ...emailField, value: "", blank: "" }], WRAP);
    ctx.dy += PITCH;
    fitted(ctx, email, LEFT, 220.56, R, WRAP - LEFT);
  }

  text(ctx, "Là phụ huynh/người giám hộ hợp pháp của:", INDENT, 235.44, R);
  field(ctx, [{ text: "Học sinh:", style: R }], "……………………………………………………………………………", d.hoTenHocSinh, 250.32);
  field(ctx, [{ text: "Ngày tháng năm sinh:", style: R }], "……………………………………………………………….", d.ngaySinh ? formatIsoDate(d.ngaySinh) : undefined, 265.44);

  const lop = clean(ctx, d.lopHienTai);
  const classLines = flow(
    ctx,
    [
      { text: "Là học sinh lớp ", style: R, raw: true },
      { text: lop || "…………", style: R, raw: !lop },
      { text: ` ${SCHOOL}.`, style: R, raw: true },
    ],
    { firstX: INDENT, leftX: LEFT, rightX: WRAP, top: 280.32, pitch: PITCH },
  );
  ctx.dy += (classLines - 1) * PITCH;

  field(ctx, [{ text: "Kết quả cuối năm học:", style: R }], " ……………………………………………………………..", d.ketQuaCuoiNam, 295.2);

  // Đoạn đề nghị: mẫu có 2 dòng chữ + 1 dòng chấm. Đã điền thì bỏ chấm, các dòng sau dồn lên.
  const lopMoi = clean(ctx, d.lopChuyenDen);
  const namHoc = clean(ctx, d.namHoc);
  const truong = clean(ctx, d.truongChuyenDen);
  const requestTop = 310.08;
  let requestLines = flow(
    ctx,
    [
      { text: `Tôi làm đơn này đề nghị cho con tôi được chuyển từ ${SCHOOL} về học lớp `, style: R, raw: true },
      { text: lopMoi || "……", style: R, raw: !lopMoi },
      { text: " năm học ", style: R, raw: true },
      { text: namHoc || "202… - 202…", style: R, raw: !namHoc },
      { text: " tại trường", style: R, raw: true },
      { text: "2", style: R, sup: true, raw: true },
      { text: truong ? ` ${truong}` : " …………………………", style: R, raw: !truong },
    ],
    { firstX: INDENT, leftX: LEFT, rightX: WRAP, top: requestTop, pitch: PITCH },
  );
  if (!lopMoi && !namHoc && !truong) {
    text(ctx, DOT_LINE, LEFT, requestTop + requestLines * PITCH, R);
    requestLines += 1;
  }
  ctx.dy += (requestLines - 3) * PITCH;

  // Lý do: mẫu có 1 dòng nhãn + 2 dòng chấm.
  const reason = clean(ctx, d.lyDo);
  if (reason) {
    const lines = flow(ctx, [{ text: "Lý do:", style: R, raw: true }, { text: ` ${reason}`, style: R }], {
      firstX: INDENT,
      leftX: LEFT,
      rightX: WRAP,
      top: 354.96,
      pitch: PITCH,
    });
    ctx.dy += (lines - 3) * PITCH;
  } else {
    text(ctx, "Lý do: ……………………………………………………………………………….", INDENT, 354.96, R);
    text(ctx, DOT_LINE, LEFT, 370.08, R);
    text(ctx, DOT_LINE, LEFT, 384.96, R);
  }

  field(
    ctx,
    [
      { text: "Ngày chuyển đi", style: R },
      { text: "3", style: R, sup: true },
      { text: ":", style: R },
    ],
    "…………………………………………………………………….",
    d.ngayChuyenDi ? formatIsoDate(d.ngayChuyenDi) : undefined,
    399.84,
    TAB,
  );

  text(ctx, "Trân trọng cảm ơn.", TAB, 429.84, R);
  const place = clean(ctx, d.noiLamDon);
  const dateLine = signed
    ? `${place || "………………"}, ngày ${signed.day} tháng ${signed.month} năm ${signed.year}`
    : "………………, ngày …… tháng …… năm 202…";
  // Word canh giữa theo tab ở 432.2; dòng chấm của mẫu lệch 0.3pt so với tâm đó.
  centered(ctx, dateLine, signed ? 432.22 : 431.89, 444.72, I);
  centered(ctx, "Người làm đơn", 446.43, 459.6, B);
  centered(ctx, "(Ký và ghi rõ họ tên)", 446.45, 473.76, { font: "italic", size: 12 });
  const signer = clean(ctx, d.hoTenPhuHuynh);
  if (signer) centered(ctx, signer, 446.43, 540, B, 2 * (WRAP - 446.43));

  // Phần ý kiến hai trường (giữ nguyên mẫu).
  const toX = text(ctx, "Ý kiến tiếp nhận của trường chuyển đến", 83.95, 578.16, B);
  superscript(ctx, "4", toX + 0.15, 578.16, SIZE, "bold");
  const fromX = text(ctx, "Ý kiến của trường chuyển đi", 355.93, 578.16, B);
  superscript(ctx, "5", fromX + 0.06, 578.16, SIZE, "bold");
  text(ctx, "…………………………………………….", 85.65, 593.04, R);
  text(ctx, "…………………………………………….", 85.65, 607.92, R);
  text(ctx, "…………………………………………….", 85.65, 623.04, R);
  text(ctx, "………………………………………........", 326.75, 593.04, R);
  text(ctx, "……………………………………………", 326.75, 607.92, R);
  text(ctx, "……………………………………………", 326.75, 623.04, R);
  centered(ctx, "HIỆU TRƯỞNG", 197.76, 637.92, B);
  centered(ctx, "HIỆU TRƯỞNG", 437.23, 637.92, B);
}

// Ô điền ở cuối dòng: trống thì in nhãn + chuỗi chấm gốc; có giá trị thì in liền sau nhãn,
// dài thì xuống dòng như Word và đẩy các dòng dưới xuống.
function field(ctx: Ctx, label: Label[], blank: string, value: string | undefined, top: number, firstX = INDENT, leftX = LEFT): void {
  const v = clean(ctx, value);
  if (!v) {
    text(ctx, blank, drawLabel(ctx, label, firstX, top), top, R);
    return;
  }
  const runs: Run[] = [...label.map((l) => ({ ...l, raw: true })), { text: ` ${v}`, style: R }];
  const lines = flow(ctx, runs, { firstX, leftX, rightX: WRAP, top, pitch: PITCH });
  ctx.dy += (lines - 1) * PITCH;
}
