import { z } from "zod";
import { GRADE_PREFIX } from "./grades.ts";

// Hai loại đơn, khớp 2 file Word của trường.
export const FORM_TYPES = ["rut-ho-so", "chuyen-truong"] as const;
export type FormType = (typeof FORM_TYPES)[number];

export const FORM_TITLES: Record<FormType, string> = {
  "rut-ho-so": "Đơn xin rút hồ sơ",
  "chuyen-truong": "Đơn xin chuyển trường",
};

export function isFormType(value: string): value is FormType {
  return (FORM_TYPES as readonly string[]).includes(value);
}

// Chuẩn hoá chuỗi: NFC (macOS có thể gửi dấu tách rời), gộp khoảng trắng thừa.
function clean(value: unknown): unknown {
  if (typeof value !== "string") return value;
  return value.normalize("NFC").replace(/[ \t]+/g, " ").trim();
}

function digitsOnly(value: unknown): unknown {
  if (typeof value !== "string") return value;
  return value.replace(/[\s.\-]/g, "");
}

const text = (label: string, max: number) =>
  z.preprocess(clean, z.string({ error: `Vui lòng nhập ${label}` }).min(1, `Vui lòng nhập ${label}`).max(max, `${capitalize(label)} tối đa ${max} ký tự`));

// Họ tên: chỉ chữ cái, viết hoa chữ đầu mỗi từ ("nguyễn văn hùng" -> "Nguyễn Văn Hùng").
function titleCase(value: unknown): unknown {
  const v = clean(value);
  if (typeof v !== "string") return v;
  return v
    .split(" ")
    .map((w) => w.charAt(0).toLocaleUpperCase("vi") + w.slice(1).toLocaleLowerCase("vi"))
    .join(" ");
}

const personName = (label: string, max: number, normalize: (v: unknown) => unknown = titleCase) =>
  z.preprocess(
    normalize,
    z
      .string({ error: `Vui lòng nhập ${label}` })
      .min(1, `Vui lòng nhập ${label}`)
      .max(max, `${capitalize(label)} tối đa ${max} ký tự`)
      .regex(/^[\p{L}][\p{L}\p{M} .'-]*$/u, `${capitalize(label)} chỉ gồm chữ cái`),
  );

// Lớp: bỏ chữ "lớp" phụ huynh gõ thêm (đơn đã in sẵn), viết hoa: "lớp 7a2" -> "7A2".
// Phải bắt đầu bằng khối 1–12 để nhà trường lọc đơn theo cấp/khối.
const className = (label: string, example = "7A2") =>
  z.preprocess(
    (v) => {
      const c = clean(v);
      return typeof c === "string" ? c.replace(/^l[ớơo]p\s*/iu, "").toLocaleUpperCase("vi") : c;
    },
    z
      .string({ error: `Vui lòng nhập ${label}` })
      .min(1, `Vui lòng nhập ${label}`)
      .max(10, `${capitalize(label)} tối đa 10 ký tự`)
      .regex(GRADE_PREFIX, `${capitalize(label)} bắt đầu bằng khối 1–12, VD: ${example}`),
  );

const optionalText = (label: string, max: number) =>
  z.preprocess(clean, z.string().max(max, `${capitalize(label)} tối đa ${max} ký tự`).optional().default(""));

// Lý do có thể nhiều dòng: giữ xuống dòng, chỉ bỏ khoảng trắng thừa.
const multiline = (label: string, max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.normalize("NFC").replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim() : v),
    z.string({ error: `Vui lòng nhập ${label}` }).min(1, `Vui lòng nhập ${label}`).max(max, `${capitalize(label)} tối đa ${max} ký tự`),
  );

const MOBILE = /^(0|\+84)[35789]\d{8}$/;
const LANDLINE = /^(0|\+84)2\d{9}$/;

const mobile = z.preprocess(
  digitsOnly,
  z
    .string({ error: "Vui lòng nhập số điện thoại" })
    .min(1, "Vui lòng nhập số điện thoại")
    .regex(MOBILE, "Số di động gồm 10 chữ số, bắt đầu bằng 03, 05, 07, 08 hoặc 09"),
);

const anyPhone = z.preprocess(
  digitsOnly,
  z
    .string({ error: "Vui lòng nhập số điện thoại" })
    .min(1, "Vui lòng nhập số điện thoại")
    .refine((v) => MOBILE.test(v) || LANDLINE.test(v), "Số điện thoại chưa đúng: di động 10 chữ số hoặc số bàn 11 chữ số"),
);

function parseIso(v: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? d : null;
}

function yearsBetween(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / (365.2425 * 24 * 3600 * 1000);
}

// "now": ngày làm đơn (đơn mới: hôm nay; quản lý sửa: ngày phụ huynh gửi).
const isoDate = (label: string, check: (d: Date, now: Date) => string | null, now: Date) =>
  z
    .string({ error: `Vui lòng chọn ${label}` })
    .min(1, `Vui lòng chọn ${label}`)
    .superRefine((v, ctx) => {
      const d = parseIso(v);
      if (!d) {
        ctx.addIssue({ code: "custom", message: `${capitalize(label)} không hợp lệ` });
        return;
      }
      const problem = check(d, now);
      if (problem) ctx.addIssue({ code: "custom", message: problem });
    });

const birthDate = (now: Date) =>
  isoDate(
    "ngày sinh",
    (d, ref) => {
      const age = yearsBetween(d, ref);
      return age < 3 || age > 22 ? "Ngày sinh chưa đúng, vui lòng kiểm tra lại năm sinh" : null;
    },
    now,
  );

const leaveDate = (now: Date) =>
  isoDate(
    "ngày chuyển đi",
    (d, ref) => (Math.abs(yearsBetween(ref, d)) > 1 ? "Ngày chuyển đi phải trong vòng 1 năm so với ngày làm đơn" : null),
    now,
  );

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Năm học: "2026 - 2027". Năm học mới bắt đầu từ tháng 6.
export function schoolYearOptions(now = new Date()): string[] {
  const vn = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh" }));
  const start = vn.getMonth() >= 5 ? vn.getFullYear() : vn.getFullYear() - 1;
  return [start - 1, start, start + 1].map((y) => `${y} - ${y + 1}`);
}

export function currentSchoolYear(now = new Date()): string {
  return schoolYearOptions(now)[1];
}

const schoolYear = z.preprocess(
  clean,
  z
    .string({ error: "Vui lòng chọn năm học" })
    .regex(/^20\d{2} - 20\d{2}$/, "Vui lòng chọn năm học")
    .refine((v) => Number(v.slice(7)) === Number(v.slice(0, 4)) + 1, "Năm học không hợp lệ"),
);

const commitment = z.preprocess(
  (v) => v === true || v === "on" || v === "true",
  z.literal(true, { error: "Vui lòng xác nhận cam kết" }),
);

// Tên trường: bỏ chữ "trường" ở đầu vì đơn đã in sẵn "Hiệu trưởng trường…".
const schoolName = z.preprocess(
  (v) => {
    const c = clean(v);
    return typeof c === "string" ? c.replace(/^tr[ưu][ờơo]ng\s+/iu, "") : c;
  },
  z.string({ error: "Vui lòng nhập trường chuyển đến" }).min(1, "Vui lòng nhập trường chuyển đến").max(80, "Trường chuyển đến tối đa 80 ký tự"),
);

function rutHoSo() {
  return z.object({
    hoTenPhuHuynh: personName("họ tên người làm đơn", 50),
    soCccd: z.preprocess(
      digitsOnly,
      z.string({ error: "Vui lòng nhập số căn cước công dân" }).regex(/^0\d{11}$/, "Số căn cước công dân gồm 12 chữ số, bắt đầu bằng 0"),
    ),
    soDienThoai: mobile,
    hoTenHocSinh: personName("họ tên học sinh", 40),
    maHocSinh: optionalText("mã số học sinh", 20),
    lop: className("lớp"),
    namHoc: schoolYear,
    soTaiKhoan: z.preprocess(digitsOnly, z.string({ error: "Vui lòng nhập số tài khoản" }).regex(/^\d{6,20}$/, "Số tài khoản gồm 6–20 chữ số")),
    // Viết hoa như tên in trên thẻ ngân hàng.
    chuTaiKhoan: personName("chủ tài khoản", 50, (v) => {
      const c = clean(v);
      return typeof c === "string" ? c.toLocaleUpperCase("vi") : c;
    }),
    nganHang: text("ngân hàng", 50),
    chiNhanh: optionalText("chi nhánh", 50),
    lyDo: multiline("lý do", 300),
    noiLamDon: text("nơi làm đơn", 30),
    camKet: commitment,
  });
}

function chuyenTruong(now: Date) {
  return z.object({
    truongChuyenDen: schoolName,
    hoTenPhuHuynh: personName("họ tên người làm đơn", 50),
    diaChi: text("địa chỉ nơi ở", 120),
    soDienThoai: anyPhone,
    email: z.preprocess(
      (v) => (typeof v === "string" ? v.trim().toLowerCase() : v),
      z.union([z.literal(""), z.email("Email không hợp lệ").max(50, "Email tối đa 50 ký tự")]).optional().default(""),
    ),
    hoTenHocSinh: personName("họ tên học sinh", 40),
    ngaySinh: birthDate(now),
    lopHienTai: className("lớp hiện tại", "6A1"),
    ketQuaCuoiNam: optionalText("kết quả cuối năm học", 70),
    lopChuyenDen: className("lớp chuyển đến", "7"),
    namHoc: schoolYear,
    lyDo: multiline("lý do", 300),
    ngayChuyenDi: leaveDate(now),
    noiLamDon: text("nơi làm đơn", 30),
  });
}

export type RutHoSoData = z.output<ReturnType<typeof rutHoSo>>;
export type ChuyenTruongData = z.output<ReturnType<typeof chuyenTruong>>;
export type DonData = RutHoSoData | ChuyenTruongData;

export type FieldErrors = Record<string, string>;

// now: ngày làm đơn, dùng để kiểm tra ngày sinh / ngày chuyển đi có hợp lý không.
export function validate(
  type: FormType,
  input: unknown,
  now: Date = new Date(),
): { ok: true; data: DonData } | { ok: false; errors: FieldErrors } {
  const schema = type === "rut-ho-so" ? rutHoSo() : chuyenTruong(now);
  const result = schema.safeParse(input);
  if (result.success) return { ok: true, data: result.data as DonData };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "_");
    if (!errors[key]) errors[key] = issue.message;
  }
  return { ok: false, errors };
}

// Nhãn hiển thị trong trang quản trị (thứ tự như trong đơn).
export const FIELD_LABELS: Record<FormType, [string, string][]> = {
  "rut-ho-so": [
    ["hoTenPhuHuynh", "Người làm đơn"],
    ["soCccd", "Số CCCD"],
    ["soDienThoai", "ĐTDĐ"],
    ["hoTenHocSinh", "Học sinh"],
    ["maHocSinh", "MSHS"],
    ["lop", "Lớp"],
    ["namHoc", "Năm học"],
    ["soTaiKhoan", "Số tài khoản"],
    ["chuTaiKhoan", "Chủ tài khoản"],
    ["nganHang", "Ngân hàng"],
    ["chiNhanh", "Chi nhánh"],
    ["lyDo", "Lý do"],
    ["noiLamDon", "Nơi làm đơn"],
  ],
  "chuyen-truong": [
    ["hoTenPhuHuynh", "Người làm đơn"],
    ["diaChi", "Hiện trú tại"],
    ["soDienThoai", "Số điện thoại"],
    ["email", "Email"],
    ["hoTenHocSinh", "Học sinh"],
    ["ngaySinh", "Ngày sinh"],
    ["lopHienTai", "Lớp hiện tại"],
    ["ketQuaCuoiNam", "Kết quả cuối năm"],
    ["truongChuyenDen", "Trường chuyển đến"],
    ["lopChuyenDen", "Lớp chuyển đến"],
    ["namHoc", "Năm học"],
    ["lyDo", "Lý do"],
    ["ngayChuyenDi", "Ngày chuyển đi"],
    ["noiLamDon", "Nơi làm đơn"],
  ],
};

// Các mục khác nhau giữa 2 bản đơn (theo thứ tự trong đơn), bỏ trống coi như "".
export function changedFields(type: FormType, before: object, after: object): string[] {
  const a = before as Record<string, unknown>;
  const b = after as Record<string, unknown>;
  return FIELD_LABELS[type].map(([key]) => key).filter((key) => String(a[key] ?? "") !== String(b[key] ?? ""));
}

export function formatIsoDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}
