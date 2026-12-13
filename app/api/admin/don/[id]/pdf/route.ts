import { isAdmin } from "@/lib/auth";
import { buildPdf } from "@/lib/pdf/build";
import { fold, getSubmission, submissionCode } from "@/lib/submissions";

// PDF của một đơn theo đúng mẫu Word. ?tai=1 để tải về thay vì xem.
export async function GET(request: Request, ctx: RouteContext<"/api/admin/don/[id]/pdf">) {
  if (!(await isAdmin())) {
    return new Response("Cần đăng nhập", { status: 401 });
  }
  const { id } = await ctx.params;
  const submission = /^\d{1,12}$/.test(id) ? await getSubmission(Number(id)) : null;
  if (!submission) {
    return new Response("Không tìm thấy đơn", { status: 404 });
  }

  const bytes = await buildPdf(submission.type, submission.data, submission.createdAt);
  const code = submissionCode(submission.type, submission.id);
  const name = `${code} ${submission.studentName}.pdf`;
  const ascii = `${code}-${fold(submission.studentName).replace(/[^a-z0-9]+/g, "-")}.pdf`;
  const download = new URL(request.url).searchParams.has("tai");

  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
