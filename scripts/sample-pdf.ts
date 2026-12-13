// Tạo PDF mẫu để soát bố cục: node scripts/sample-pdf.ts <thư-mục-ra>
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildPdf } from "../lib/pdf/build.ts";
import { validate } from "../lib/forms.ts";

const out = process.argv[2] ?? "tmp-pdf";
await mkdir(out, { recursive: true });

const rut = {
  hoTenPhuHuynh: "Nguyễn Văn Hùng",
  soCccd: "046 085 012 345",
  soDienThoai: "0905 123 456",
  hoTenHocSinh: "Nguyễn Ngọc Bảo Anh",
  maHocSinh: "HS2024-0158",
  lop: "7A2",
  namHoc: "2026 - 2027",
  soTaiKhoan: "0071 0012 34567",
  chuTaiKhoan: "NGUYEN VAN HUNG",
  nganHang: "Vietcombank (Ngân hàng TMCP Ngoại thương Việt Nam)",
  chiNhanh: "Thừa Thiên Huế",
  lyDo: "Gia đình chuyển công tác vào TP. Hồ Chí Minh từ tháng 01/2027 nên cháu không thể tiếp tục theo học tại trường.",
  noiLamDon: "Huế",
  camKet: "on",
};

const chuyen = {
  truongChuyenDen: "THCS Nguyễn Tri Phương, phường Thuận Hóa, TP Huế",
  hoTenPhuHuynh: "Trần Thị Mai Hương",
  diaChi: "Số 12 kiệt 34 đường Nguyễn Huệ, phường Vĩnh Ninh, thành phố Huế",
  soDienThoai: "0912345678",
  email: "maihuong.tran@example.com",
  hoTenHocSinh: "Lê Trần Minh Khang",
  ngaySinh: "2014-05-09",
  lopHienTai: "6A1",
  ketQuaCuoiNam: "Học lực Giỏi, Hạnh kiểm Tốt",
  lopChuyenDen: "7",
  namHoc: "2026 - 2027",
  lyDo: "Gia đình chuyển nơi ở về gần trường THCS Nguyễn Tri Phương để thuận tiện đưa đón cháu.",
  ngayChuyenDi: "2026-12-31",
  noiLamDon: "Huế",
  camKet: "on",
};

// Dữ liệu dài nhất mà form cho phép, để soát tràn dòng.
const long = (s: string, n: number) => s.repeat(Math.ceil(n / s.length)).slice(0, n).trim();
const rutLong = {
  ...rut,
  hoTenPhuHuynh: long("Tôn Nữ Hoàng Bảo Ngọc Quỳnh ", 50),
  hoTenHocSinh: long("Nguyễn Hoàng Phương Thảo Nguyên ", 40),
  maHocSinh: "HS2024-015899999999",
  lop: "12A10-CLC",
  chuTaiKhoan: long("TON NU HOANG BAO NGOC QUYNH ", 50),
  nganHang: long("Ngân hàng TMCP Ngoại thương Việt Nam ", 50),
  chiNhanh: long("Chi nhánh Thừa Thiên Huế phòng giao dịch ", 50),
  lyDo: long("Gia đình chuyển công tác vào thành phố Hồ Chí Minh nên cháu không thể tiếp tục theo học. ", 300),
};
const chuyenLong = {
  ...chuyen,
  truongChuyenDen: long("THCS Nguyễn Tri Phương, phường Thuận Hóa, TP Huế ", 80),
  hoTenPhuHuynh: long("Tôn Nữ Hoàng Bảo Ngọc Quỳnh ", 50),
  diaChi: long("Số 12 kiệt 34 đường Nguyễn Huệ, phường Vĩnh Ninh, thành phố Huế ", 120),
  email: "nguyen.hoang.phuong.thao.nguyen@truong.example.com",
  hoTenHocSinh: long("Nguyễn Hoàng Phương Thảo Nguyên ", 40),
  ketQuaCuoiNam: long("Học lực Giỏi, Hạnh kiểm Tốt, Học sinh xuất sắc ", 70),
  lopHienTai: "12A10-CLC",
  lopChuyenDen: "12A10-CLC",
  lyDo: long("Gia đình chuyển nơi ở về gần trường mới để thuận tiện đưa đón cháu hằng ngày. ", 300),
};

// Bỏ trống các ô không bắt buộc (nhà trường điền tay) + lý do gõ nhiều dòng.
const multiline = "Gia đình chuyển công tác.\nCháu theo bố mẹ vào TP. Hồ Chí Minh.\n\nMong nhà trường xem xét.";
const rutShort = { ...rut, maHocSinh: "", chiNhanh: "", lyDo: multiline };
const chuyenShort = { ...chuyen, email: "", ketQuaCuoiNam: "", lyDo: multiline };

const when = new Date("2026-12-13T03:00:00Z");
const jobs: [string, "rut-ho-so" | "chuyen-truong", object | null][] = [
  ["rut-trong", "rut-ho-so", null],
  ["chuyen-trong", "chuyen-truong", null],
  ["rut-mau", "rut-ho-so", rut],
  ["chuyen-mau", "chuyen-truong", chuyen],
  ["rut-thieu", "rut-ho-so", rutShort],
  ["chuyen-thieu", "chuyen-truong", chuyenShort],
  ["rut-dai", "rut-ho-so", rutLong],
  ["chuyen-dai", "chuyen-truong", chuyenLong],
];

for (const [name, type, input] of jobs) {
  let data = {};
  if (input) {
    const v = validate(type, input, when);
    if (!v.ok) {
      console.error(name, "KHÔNG HỢP LỆ", v.errors);
      process.exitCode = 1;
      continue;
    }
    data = v.data;
  }
  const bytes = await buildPdf(type, data, input ? when : null);
  await writeFile(path.join(out, `${name}.pdf`), bytes);
  console.log(name, bytes.length, "bytes");
}
