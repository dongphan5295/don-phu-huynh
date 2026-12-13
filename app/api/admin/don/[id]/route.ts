import { isAdmin } from "@/lib/auth";
import { changedFields, validate } from "@/lib/forms";
import { getSubmission, updateSubmission } from "@/lib/submissions";

const MAX_BODY = 20_000;

// Chỉ nhận yêu cầu từ chính trang quản trị (chặn trang lạ gửi kèm cookie).
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host"));
  } catch {
    return false;
  }
}

// Quản lý sửa thông tin phụ huynh điền nhầm.
export async function PUT(request: Request, ctx: RouteContext<"/api/admin/don/[id]">) {
  if (!(await isAdmin())) {
    return Response.json({ ok: false, message: "Phiên đăng nhập đã hết." }, { status: 401 });
  }
  if (!sameOrigin(request)) {
    return Response.json({ ok: false, message: "Yêu cầu không hợp lệ." }, { status: 403 });
  }

  const { id } = await ctx.params;
  const found = /^\d{1,12}$/.test(id) ? await getSubmission(Number(id)) : null;
  // Đơn trong thùng rác coi như không còn: khôi phục rồi mới sửa.
  const submission = found && !found.deletedAt ? found : null;
  if (!submission) {
    return Response.json({ ok: false, message: "Không tìm thấy đơn này, có thể đã bị xoá." }, { status: 404 });
  }

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY) {
      return Response.json({ ok: false, message: "Nội dung đơn quá dài." }, { status: 413 });
    }
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, message: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return Response.json({ ok: false, message: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  // Cam kết là của phụ huynh lúc gửi đơn; quản lý sửa không đổi được.
  const result = validate(submission.type, { ...body, camKet: true }, submission.createdAt);
  if (!result.ok) {
    return Response.json({ ok: false, errors: result.errors }, { status: 422 });
  }

  // Không đổi gì thì không ghi, để giờ sửa và bản gốc giữ đúng.
  if (changedFields(submission.type, submission.data, result.data).length === 0) {
    return Response.json({ ok: true, changed: false });
  }

  try {
    const found = await updateSubmission(submission.id, submission.type, result.data);
    if (!found) {
      return Response.json({ ok: false, message: "Không tìm thấy đơn này, có thể đã bị xoá." }, { status: 404 });
    }
    return Response.json({ ok: true, changed: true });
  } catch (error) {
    console.error("[don] sửa đơn thất bại", { id: submission.id, error: error instanceof Error ? error.message : String(error) });
    return Response.json({ ok: false, message: "Chưa lưu được thay đổi. Vui lòng thử lại." }, { status: 500 });
  }
}
