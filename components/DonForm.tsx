"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { SECTIONS, type FieldDef } from "@/lib/form-config";
import { validate, type FieldErrors, type FormType } from "@/lib/forms";

interface Props {
  type: FormType;
  schoolYears: string[];
  initial: Record<string, string>;
  today: string; // YYYY-MM-DD theo giờ Việt Nam (giới hạn ngày sinh)
  signedLabel: string; // ngày làm đơn dd/mm/yyyy
  // Có thì là quản lý sửa đơn của phụ huynh.
  edit?: { id: number; createdAt: string; backHref: string };
}

type Status = { kind: "idle" } | { kind: "sending" } | { kind: "done"; code: string | null } | { kind: "error"; message: string };

export function DonForm({ type, schoolYears, initial, today, signedLabel, edit }: Props) {
  const sections = SECTIONS[type];
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [commit, setCommit] = useState(Boolean(edit));
  const needsCommit = type === "rut-ho-so" && !edit;
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const formRef = useRef<HTMLFormElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);

  function set(name: string, value: string) {
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((e) => without(e, name));
  }

  function focusFirstError() {
    requestAnimationFrame(() => {
      const form = formRef.current;
      if (!form) return;
      const first = Array.from(form.querySelectorAll<HTMLElement>("[aria-invalid='true']"))[0];
      if (first) first.focus();
      else summaryRef.current?.focus();
    });
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status.kind === "sending") return;
    const honeypot = (e.currentTarget.elements.namedItem("website") as HTMLInputElement | null)?.value ?? "";
    const payload = { ...values, camKet: commit, ...(edit ? {} : { website: honeypot }) };

    const check = validate(type, payload, edit ? new Date(edit.createdAt) : new Date());
    if (!check.ok) {
      setErrors(check.errors);
      setStatus({ kind: "idle" });
      focusFirstError();
      return;
    }

    setStatus({ kind: "sending" });
    try {
      const res = await fetch(edit ? `/api/admin/don/${edit.id}` : `/api/don/${type}`, {
        method: edit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => null)) as { ok?: boolean; changed?: boolean; code?: string | null; errors?: FieldErrors; message?: string } | null;
      if (res.ok && body?.ok) {
        if (edit) {
          router.push(`${edit.backHref}?da-luu=${body.changed === false ? 0 : 1}`);
          router.refresh();
          return;
        }
        setStatus({ kind: "done", code: body.code ?? null });
        window.scrollTo({ top: 0 });
        return;
      }
      if (res.status === 422 && body?.errors) {
        setErrors(body.errors);
        setStatus({ kind: "idle" });
        focusFirstError();
        return;
      }
      if (edit && res.status === 401) {
        setStatus({ kind: "error", message: "Phiên đăng nhập đã hết. Đăng nhập lại ở tab khác rồi bấm “Lưu thay đổi” lần nữa." });
        return;
      }
      // Netlify có thể thay phản hồi 403/404 bằng trang HTML: dựa vào mã lỗi, không dựa vào nội dung.
      if (edit && res.status === 404) {
        setStatus({ kind: "error", message: "Không tìm thấy đơn này, có thể đã bị xoá." });
        return;
      }
      if (edit && res.status === 403) {
        setStatus({ kind: "error", message: "Yêu cầu không hợp lệ. Tải lại trang rồi bấm “Lưu thay đổi” lần nữa." });
        return;
      }
      const fallback = edit ? "Chưa lưu được thay đổi. Vui lòng thử lại." : "Chưa gửi được đơn. Vui lòng thử lại sau ít phút.";
      setStatus({ kind: "error", message: body?.message ?? fallback });
    } catch {
      setStatus({
        kind: "error",
        message: edit
          ? "Chưa lưu được thay đổi. Kiểm tra kết nối mạng rồi bấm “Lưu thay đổi” lần nữa."
          : "Chưa gửi được đơn. Kiểm tra kết nối mạng rồi bấm “Gửi đơn” lần nữa.",
      });
    }
  }

  if (status.kind === "done") {
    return (
      <section aria-labelledby="sent-title" className="py-6 text-center">
        <h2 id="sent-title" className="font-serif text-2xl font-bold" tabIndex={-1} ref={(el) => el?.focus()}>
          Nhà trường đã nhận đơn
        </h2>
        {status.code && (
          <>
            <p className="mt-6 text-ink-soft">Mã đơn của bạn</p>
            <p className="mt-1 font-serif text-4xl font-bold tracking-wider text-pen">{status.code}</p>
          </>
        )}
        <p className="mx-auto mt-6 max-w-md text-ink-soft">
          Ghi lại mã đơn để báo cho nhà trường khi cần trao đổi về đơn này.
        </p>
        <Link href="/" className="btn btn-quiet mt-8">
          Về trang chọn đơn
        </Link>
      </section>
    );
  }

  const errorCount = Object.keys(errors).length;
  const sending = status.kind === "sending";

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate aria-describedby={edit ? undefined : "form-note"}>
      <div ref={summaryRef} tabIndex={-1} role="alert" className="outline-none">
        {errorCount > 0 && (
          <p className="mb-6 rounded-md border border-[#e7b9b3] bg-danger-tint px-4 py-3 text-[0.95rem] text-danger">
            Còn {errorCount} mục cần sửa. Các mục được gạch đỏ bên dưới.
          </p>
        )}
      </div>

      {sections.map((section) => (
        <fieldset key={section.title} className="mb-9 min-w-0">
          <legend className="mb-1 font-serif text-[1.15rem] font-bold">{section.title}</legend>
          {section.intro && <p className="mb-2 text-[0.95rem] text-ink-soft">{section.intro}</p>}
          <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            {section.fields.map((f) => (
              <Field
                key={f.name}
                def={f}
                value={values[f.name] ?? ""}
                error={errors[f.name]}
                onChange={(v) => set(f.name, v)}
                schoolYears={schoolYears}
                today={today}
              />
            ))}
          </div>
        </fieldset>
      ))}

      <p className="mb-6 text-[0.95rem] text-ink-soft">
        Ngày làm đơn: <span className="text-ink">{signedLabel}</span>{" "}
        {edit ? "(ngày phụ huynh gửi đơn, không đổi)" : "(tự điền theo ngày gửi)"}
      </p>

      {!edit && (
        // Ô ẩn chống máy tự điền
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label>
            Website
            <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
          </label>
        </div>
      )}

      {needsCommit && (
        <div className="mb-8">
          <label className="flex cursor-pointer items-start gap-3 rounded-md border border-rule/70 bg-desk/40 px-4 py-3">
            <input
              type="checkbox"
              checked={commit}
              onChange={(e) => {
                setCommit(e.target.checked);
                if (errors.camKet) setErrors((e) => without(e, "camKet"));
              }}
              aria-invalid={errors.camKet ? true : undefined}
              aria-describedby={errors.camKet ? "camKet-err" : undefined}
              className="mt-1 size-5 shrink-0 accent-pen"
            />
            <span className="text-[0.98rem]">
              <span className="font-semibold">Cam kết:</span> Mọi thông tin trên là chính xác. Tôi đã đọc kỹ và chấp thuận việc hoàn trả phí theo
              Quyết định tài chính năm học {values.namHoc || "…"}.
            </span>
          </label>
          {errors.camKet && (
            <p id="camKet-err" className="mt-2 text-sm text-danger">
              {errors.camKet}
            </p>
          )}
        </div>
      )}

      {status.kind === "error" && (
        <p role="alert" className="mb-5 rounded-md border border-[#e7b9b3] bg-danger-tint px-4 py-3 text-[0.95rem] text-danger">
          {status.message}
        </p>
      )}

      {edit ? (
        <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
          <Link href={edit.backHref} className="btn btn-quiet">
            Huỷ
          </Link>
          <button type="submit" className="btn btn-primary px-8" disabled={sending}>
            {sending ? "Đang lưu…" : "Lưu thay đổi"}
          </button>
        </div>
      ) : (
        <div className="flex flex-col-reverse items-stretch gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p id="form-note" className="text-sm text-ink-soft sm:max-w-sm">
            Đơn được gửi thẳng tới nhà trường. Sau khi gửi bạn sẽ nhận được mã đơn.
          </p>
          <button type="submit" className="btn btn-primary px-8" disabled={sending}>
            {sending ? "Đang gửi…" : "Gửi đơn"}
          </button>
        </div>
      )}
    </form>
  );
}

function without(errors: FieldErrors, key: string): FieldErrors {
  const next = { ...errors };
  delete next[key];
  return next;
}

function Field({
  def,
  value,
  error,
  onChange,
  schoolYears,
  today,
}: {
  def: FieldDef;
  value: string;
  error?: string;
  onChange: (v: string) => void;
  schoolYears: string[];
  today: string;
}) {
  const id = `f-${def.name}`;
  const hintId = def.hint && !error ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(" ") || undefined;
  const common = {
    id,
    name: def.name,
    value,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    "aria-required": def.optional ? undefined : true,
    className: "field-input",
  } as const;

  let control: React.ReactNode;
  if (def.kind === "select") {
    control = (
      <select {...common} onChange={(e) => onChange(e.target.value)}>
        {schoolYears.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    );
  } else if (def.kind === "textarea") {
    control = (
      <textarea {...common} rows={4} maxLength={def.maxLength} placeholder={def.placeholder} onChange={(e) => onChange(e.target.value)} />
    );
  } else {
    control = (
      <input
        {...common}
        type={def.kind ?? "text"}
        inputMode={def.inputMode}
        autoComplete={def.autoComplete}
        placeholder={def.placeholder}
        maxLength={def.kind === "date" ? undefined : def.maxLength}
        max={def.kind === "date" && def.maxToday ? today : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  return (
    <div className={def.wide ? "sm:col-span-2" : undefined}>
      <label htmlFor={id} className="block text-[0.95rem] font-medium">
        {def.label}
        {def.optional && <span className="font-normal text-ink-soft"> (không bắt buộc)</span>}
      </label>
      {control}
      {def.kind === "textarea" && (
        <p className="mt-1 text-right text-xs text-ink-soft">
          {value.length}/{def.maxLength}
        </p>
      )}
      {def.hint && !error && (
        <p id={hintId} className="mt-1 text-sm text-ink-soft">
          {def.hint}
        </p>
      )}
      {error && (
        <p id={errId} className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
