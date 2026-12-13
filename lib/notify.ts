import "server-only";
import { createTransport } from "nodemailer";
import { vnDateTime } from "./dates";
import { FORM_TITLES, type DonData, type FormType } from "./forms";
import { gradeOf, levelOf } from "./grades";
import { submissionCode, submissionsLastHour } from "./submissions";

// Quá số đơn này trong 1 giờ thì ngừng gửi email (bị spam), tránh Gmail khoá tài khoản.
const HOURLY_EMAIL_CAP = 30;

const TYPE_SHORT: Record<FormType, string> = { "rut-ho-so": "Rút hồ sơ", "chuyen-truong": "Chuyển trường" };

export interface NewSubmission {
  id: number;
  type: FormType;
  data: DonData;
  createdAt: Date;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// Thư báo đơn mới. Không có CCCD, số tài khoản, số điện thoại: xem sau khi đăng nhập.
export function newSubmissionEmail(s: NewSubmission, baseUrl: string): { subject: string; text: string; html: string } {
  const code = submissionCode(s.type, s.id);
  const title = FORM_TITLES[s.type];
  const cls = "lop" in s.data ? s.data.lop : s.data.lopHienTai;
  const grade = gradeOf(cls);
  const level = grade ? levelOf(grade)?.label : undefined;
  const classLine = level ? `${cls} (${level})` : cls;
  const link = `${baseUrl.replace(/\/+$/, "")}/admin/don/${s.id}`;
  const sentAt = vnDateTime(s.createdAt);
  const rows: [string, string][] = [
    ["Mã đơn", code],
    ["Học sinh", s.data.hoTenHocSinh],
    ["Lớp", classLine],
    ["Gửi lúc", sentAt],
  ];

  const subject = `Đơn mới ${code}: ${TYPE_SHORT[s.type]}, ${s.data.hoTenHocSinh} lớp ${cls}`;
  const note = "Số CCCD, số tài khoản và số điện thoại chỉ xem được sau khi đăng nhập trang quản trị.";
  const text = [
    `Phụ huynh vừa gửi ${title.toLowerCase()}.`,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `Xem đơn và in PDF: ${link}`,
    "",
    note,
  ].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1f2328">
<p>Phụ huynh vừa gửi ${escapeHtml(title.toLowerCase())}.</p>
<table style="border-collapse:collapse">${rows
    .map(([k, v]) => `<tr><td style="padding:2px 16px 2px 0;color:#545d6b">${escapeHtml(k)}</td><td style="padding:2px 0"><b>${escapeHtml(v)}</b></td></tr>`)
    .join("")}</table>
<p style="margin:20px 0"><a href="${escapeHtml(link)}" style="background:#2340a8;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;display:inline-block">Xem đơn và in PDF</a></p>
<p style="font-size:13px;color:#545d6b">${escapeHtml(note)}</p>
</div>`;
  return { subject, text, html };
}

function mailer() {
  const user = process.env.GMAIL_USER?.trim();
  const to = process.env.NOTIFY_EMAIL?.trim() || user;
  const timeouts = { connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 };
  // SMTP_URL: chỉ để thử ở máy với hộp thư giả; bình thường gửi qua Gmail.
  if (process.env.SMTP_URL) {
    return { transport: createTransport(process.env.SMTP_URL), from: user || "don-phu-huynh@localhost", to: to || "nha-truong@localhost" };
  }
  // Mật khẩu ứng dụng Google hiện dạng "abcd efgh ijkl mnop": bỏ khoảng trắng.
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  if (!user || !pass || !to) return null;
  return { transport: createTransport({ service: "gmail", auth: { user, pass }, ...timeouts }), from: user, to };
}

// Gửi sau khi đã trả lời phụ huynh; lỗi chỉ ghi log, đơn vẫn được lưu.
export async function notifyNewSubmission(s: NewSubmission, baseUrl: string): Promise<void> {
  const code = submissionCode(s.type, s.id);
  try {
    const m = mailer();
    if (!m) {
      console.warn("[don] chưa cấu hình GMAIL_USER/GMAIL_APP_PASSWORD, không gửi email báo đơn mới", { code });
      return;
    }
    const lastHour = await submissionsLastHour();
    if (lastHour > HOURLY_EMAIL_CAP) {
      console.warn("[don] quá nhiều đơn trong 1 giờ, tạm không gửi email", { code, lastHour });
      return;
    }
    const { subject, text, html } = newSubmissionEmail(s, baseUrl);
    const info = await m.transport.sendMail({ from: { name: "Đơn phụ huynh", address: m.from }, to: m.to, subject, text, html });
    // toSelf: Gmail gửi cho chính mình qua SMTP có thể chỉ nằm trong "Đã gửi".
    console.info("[don] đã gửi email báo đơn mới", {
      code,
      response: info.response,
      accepted: info.accepted.length,
      rejected: info.rejected.length,
      toSelf: m.to.toLowerCase() === m.from.toLowerCase(),
    });
  } catch (error) {
    console.error("[don] gửi email báo đơn mới thất bại", { code, error: error instanceof Error ? error.message : String(error) });
  }
}
