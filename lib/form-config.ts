import type { FormType } from "./forms";

export interface FieldDef {
  name: string;
  label: string;
  hint?: string;
  kind?: "text" | "tel" | "email" | "date" | "select" | "textarea";
  inputMode?: "text" | "numeric" | "tel" | "email";
  autoComplete?: string;
  placeholder?: string;
  maxLength: number;
  optional?: boolean;
  wide?: boolean; // chiếm cả hàng trên màn hình rộng
  options?: "schoolYears";
  maxToday?: boolean;
}

export interface SectionDef {
  title: string;
  intro?: string;
  fields: FieldDef[];
}

// Thứ tự và cách gọi theo đúng tờ đơn giấy.
export const SECTIONS: Record<FormType, SectionDef[]> = {
  "rut-ho-so": [
    {
      title: "Người làm đơn",
      fields: [
        { name: "hoTenPhuHuynh", label: "Họ và tên", autoComplete: "name", maxLength: 50, wide: true, placeholder: "VD: Nguyễn Văn Hùng" },
        { name: "soCccd", label: "Số căn cước công dân", hint: "12 chữ số trên thẻ căn cước", inputMode: "numeric", autoComplete: "off", maxLength: 15 },
        { name: "soDienThoai", label: "Điện thoại di động", hint: "10 chữ số, VD: 0905 123 456", kind: "tel", inputMode: "tel", autoComplete: "tel", maxLength: 15 },
      ],
    },
    {
      title: "Cha mẹ học sinh em",
      fields: [
        { name: "hoTenHocSinh", label: "Họ và tên học sinh", autoComplete: "off", maxLength: 40, wide: true },
        { name: "maHocSinh", label: "Mã số học sinh (MSHS)", hint: "Chưa biết thì bỏ trống, nhà trường sẽ điền", autoComplete: "off", maxLength: 20, optional: true },
        { name: "lop", label: "Lớp", autoComplete: "off", maxLength: 10, placeholder: "VD: 7A2" },
      ],
    },
    {
      title: "Kính đề nghị nhà trường cho tôi được",
      intro: "Rút hồ sơ; rút phí theo quy định tài chính của năm học dưới đây; hạch toán và hoàn trả chi phí vào tài khoản sau.",
      fields: [
        { name: "namHoc", label: "Năm học", kind: "select", options: "schoolYears", maxLength: 11 },
        { name: "soTaiKhoan", label: "Số tài khoản", inputMode: "numeric", autoComplete: "off", maxLength: 25 },
        { name: "chuTaiKhoan", label: "Chủ tài khoản", hint: "Ghi đúng tên in trên thẻ ngân hàng", autoComplete: "off", maxLength: 50, placeholder: "VD: NGUYEN VAN HUNG" },
        { name: "nganHang", label: "Tại ngân hàng", autoComplete: "off", maxLength: 50, placeholder: "VD: Vietcombank" },
        { name: "chiNhanh", label: "Chi nhánh", hint: "Không nhớ thì bỏ trống", autoComplete: "off", maxLength: 50, optional: true },
      ],
    },
    {
      title: "Lý do nộp đơn",
      fields: [{ name: "lyDo", label: "Lý do", kind: "textarea", maxLength: 300, wide: true }],
    },
    {
      title: "Nơi làm đơn",
      fields: [{ name: "noiLamDon", label: "Tỉnh/thành phố nơi làm đơn", hint: "In ở dòng “…, ngày … tháng … năm …” cuối đơn", maxLength: 30 }],
    },
  ],
  "chuyen-truong": [
    {
      title: "Trường chuyển đến",
      fields: [
        { name: "truongChuyenDen", label: "Tên trường chuyển đến", hint: "Ghi rõ tên trường, xã/phường, tỉnh/thành phố", autoComplete: "off", maxLength: 80, wide: true, placeholder: "VD: THCS Nguyễn Tri Phương, phường Thuận Hóa, TP Huế" },
        { name: "lopChuyenDen", label: "Vào học lớp", autoComplete: "off", maxLength: 10, placeholder: "VD: 7" },
        { name: "namHoc", label: "Năm học", kind: "select", options: "schoolYears", maxLength: 11 },
      ],
    },
    {
      title: "Người làm đơn",
      fields: [
        { name: "hoTenPhuHuynh", label: "Họ và tên", autoComplete: "name", maxLength: 50, wide: true, placeholder: "VD: Trần Thị Mai Hương" },
        { name: "diaChi", label: "Hiện trú tại", autoComplete: "street-address", maxLength: 120, wide: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
        { name: "soDienThoai", label: "Số điện thoại", hint: "Di động hoặc số bàn", kind: "tel", inputMode: "tel", autoComplete: "tel", maxLength: 15 },
        { name: "email", label: "Địa chỉ email", kind: "email", inputMode: "email", autoComplete: "email", maxLength: 50, optional: true },
      ],
    },
    {
      title: "Là phụ huynh/người giám hộ hợp pháp của",
      fields: [
        { name: "hoTenHocSinh", label: "Học sinh", autoComplete: "off", maxLength: 40, wide: true, placeholder: "Họ và tên học sinh" },
        { name: "ngaySinh", label: "Ngày tháng năm sinh", kind: "date", maxLength: 10, maxToday: true },
        { name: "lopHienTai", label: "Là học sinh lớp", hint: "Lớp đang học tại trường", autoComplete: "off", maxLength: 10, placeholder: "VD: 6A1" },
        { name: "ketQuaCuoiNam", label: "Kết quả cuối năm học", hint: "Chưa có thì bỏ trống, nhà trường sẽ điền", autoComplete: "off", maxLength: 70, optional: true, wide: true, placeholder: "VD: Học lực Giỏi, Hạnh kiểm Tốt" },
      ],
    },
    {
      title: "Lý do và ngày chuyển",
      fields: [
        { name: "lyDo", label: "Lý do", kind: "textarea", maxLength: 300, wide: true },
        { name: "ngayChuyenDi", label: "Ngày chuyển đi", kind: "date", maxLength: 10 },
        { name: "noiLamDon", label: "Tỉnh/thành phố nơi làm đơn", hint: "In ở dòng “…, ngày … tháng … năm …” cuối đơn", maxLength: 30 },
      ],
    },
  ],
};

export const DEFAULTS: Record<string, string> = { noiLamDon: "Huế" };
