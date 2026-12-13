import { isIP } from "node:net";
import { after } from "next/server";
import { hashIp } from "@/lib/auth";
import { isFormType, validate } from "@/lib/forms";
import { notifyNewSubmission } from "@/lib/notify";
import { createSubmission, submissionCode, submitLimitHit, SUBMIT_LIMITS } from "@/lib/submissions";

const MAX_BODY = 20_000;

// Netlify đặt x-nf-client-connection-ip ở CDN, người gửi không tự sửa được;
// x-forwarded-for thì gửi giả được nên chỉ dùng khi chạy ở máy.
function clientIp(request: Request): string {
  const netlify = request.headers.get("x-nf-client-connection-ip")?.trim();
  if (netlify && isIP(netlify)) return netlify;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded && isIP(forwarded) ? forwarded : "unknown";
}

// Phụ huynh gửi đơn (công khai).
export async function POST(request: Request, ctx: RouteContext<"/api/don/[loai]">) {
  const { loai } = await ctx.params;
  if (!isFormType(loai)) {
    return Response.json({ ok: false, message: "Không có loại đơn này." }, { status: 404 });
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

  // Ô ẩn chống máy tự điền: người thật không thấy nên luôn để trống.
  if ((body as Record<string, unknown>).website) {
    return Response.json({ ok: true, code: null }, { status: 201 });
  }

  const result = validate(loai, body);
  if (!result.ok) {
    return Response.json({ ok: false, errors: result.errors }, { status: 422 });
  }

  try {
    const ipHash = hashIp(clientIp(request));
    const limit = await submitLimitHit(ipHash);
    if (limit) {
      const message =
        limit === "short"
          ? `Đã có ${SUBMIT_LIMITS.shortMax} đơn gửi từ mạng này trong ${SUBMIT_LIMITS.shortMinutes} phút qua. Vui lòng đợi khoảng ${SUBMIT_LIMITS.shortMinutes} phút rồi bấm “Gửi đơn” lại.`
          : "Hôm nay đã gửi quá nhiều đơn từ mạng này. Vui lòng gửi lại vào ngày mai hoặc liên hệ văn phòng nhà trường.";
      const retry = limit === "short" ? SUBMIT_LIMITS.shortMinutes * 60 : 24 * 3600;
      return Response.json({ ok: false, message }, { status: 429, headers: { "Retry-After": String(retry) } });
    }

    const { id, createdAt } = await createSubmission(loai, result.data, ipHash);
    const baseUrl = process.env.APP_URL || new URL(request.url).origin;
    after(() => notifyNewSubmission({ id, type: loai, data: result.data, createdAt }, baseUrl));
    return Response.json({ ok: true, code: submissionCode(loai, id) }, { status: 201 });
  } catch (error) {
    console.error("[don] lưu đơn thất bại", { loai, error: error instanceof Error ? error.message : String(error) });
    return Response.json({ ok: false, message: "Chưa lưu được đơn. Vui lòng thử lại sau ít phút." }, { status: 500 });
  }
}
