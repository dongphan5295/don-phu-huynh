import "server-only";
import { db } from "./db";
import type { DonData, FormType } from "./forms";
import { LEVELS, type LevelKey } from "./grades";

export interface SubmissionRow {
  id: number;
  type: FormType;
  parentName: string;
  studentName: string;
  className: string;
  phone: string;
  viewedAt: Date | null;
  updatedAt: Date | null;
  // Khác null: đơn đang ở thùng rác.
  deletedAt: Date | null;
  createdAt: Date;
}

export interface Submission extends SubmissionRow {
  data: DonData;
  // Bản phụ huynh gửi; null nếu nhà trường chưa sửa lần nào.
  originalData: DonData | null;
}

export const PAGE_SIZE = 20;
// Đơn trong thùng rác quá số ngày này thì xoá hẳn.
export const TRASH_DAYS = 30;

const CODE_PREFIX: Record<FormType, string> = { "rut-ho-so": "RHS", "chuyen-truong": "CT" };

// Mã đơn hiển thị cho phụ huynh và nhà trường, ví dụ RHS-00012.
export function submissionCode(type: FormType, id: number): string {
  return `${CODE_PREFIX[type]}-${String(id).padStart(5, "0")}`;
}

// Bỏ dấu tiếng Việt, chữ thường: "Nguyễn Đức" -> "nguyen duc".
export function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function searchText(type: FormType, data: DonData): string {
  const extra = "maHocSinh" in data ? data.maHocSinh : "truongChuyenDen" in data ? data.truongChuyenDen : "";
  const cls = "lop" in data ? data.lop : data.lopHienTai;
  return fold([data.hoTenPhuHuynh, data.hoTenHocSinh, cls, data.soDienThoai, extra].join(" "));
}

function className(data: DonData): string {
  return "lop" in data ? data.lop : data.lopHienTai;
}

export async function createSubmission(type: FormType, data: DonData, ipHash: string | null = null): Promise<{ id: number; createdAt: Date }> {
  const sql = db();
  const [row] = await sql<{ id: string; created_at: Date }[]>`
    insert into submissions (type, parent_name, student_name, class_name, phone, search_text, data, ip_hash)
    values (${type}, ${data.hoTenPhuHuynh}, ${data.hoTenHocSinh}, ${className(data)}, ${data.soDienThoai},
            ${searchText(type, data)}, ${sql.json(JSON.parse(JSON.stringify(data)))}, ${ipHash})
    returning id, created_at`;
  return { id: Number(row.id), createdAt: row.created_at };
}

// Giới hạn mỗi IP: 5 đơn trong 10 phút, 20 đơn trong 24 giờ (phụ huynh nhiều con vẫn đủ).
export const SUBMIT_LIMITS = { shortMinutes: 10, shortMax: 5, dayMax: 20 } as const;

export async function submitLimitHit(ipHash: string): Promise<"short" | "day" | null> {
  const [r] = await db()<{ short: string; day: string }[]>`
    select count(*) filter (where created_at > now() - make_interval(mins => ${SUBMIT_LIMITS.shortMinutes})) as short,
           count(*) as day
    from submissions
    where ip_hash = ${ipHash} and created_at > now() - interval '24 hours'`;
  if (Number(r.day) >= SUBMIT_LIMITS.dayMax) return "day";
  if (Number(r.short) >= SUBMIT_LIMITS.shortMax) return "short";
  return null;
}

// Số đơn mới trong 1 giờ qua (mọi IP), để không gửi email dồn dập khi bị spam.
export async function submissionsLastHour(): Promise<number> {
  const [r] = await db()<{ n: string }[]>`select count(*) as n from submissions where created_at > now() - interval '1 hour'`;
  return Number(r.n);
}

interface DbRow {
  id: string;
  type: FormType;
  parent_name: string;
  student_name: string;
  class_name: string;
  phone: string;
  viewed_at: Date | null;
  updated_at: Date | null;
  deleted_at: Date | null;
  created_at: Date;
  data?: DonData;
  original_data?: DonData | null;
}

function mapRow(r: DbRow): SubmissionRow {
  return {
    id: Number(r.id),
    type: r.type,
    parentName: r.parent_name,
    studentName: r.student_name,
    className: r.class_name,
    phone: r.phone,
    viewedAt: r.viewed_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
    createdAt: r.created_at,
  };
}

export interface ListFilter {
  type?: FormType;
  query?: string;
  // Lọc theo cấp → khối → lớp; khối/lớp hẹp hơn thì bỏ qua cấp.
  level?: LevelKey;
  grade?: number;
  className?: string;
  // true: xem thùng rác (đơn đã xoá mềm).
  trash?: boolean;
  page: number;
}

export interface ListResult {
  rows: SubmissionRow[];
  total: number;
  // Số đơn theo loại, trong danh sách đang xem (đơn đang dùng hoặc thùng rác).
  counts: Record<FormType | "all", number>;
  unread: number;
  trashTotal: number;
  // Số đơn theo khối và theo lớp (của khối đang chọn), trong loại đơn đang xem.
  gradeCounts: Map<number, number>;
  classCounts: { className: string; n: number }[];
}

export async function listSubmissions(f: ListFilter): Promise<ListResult> {
  const sql = db();
  await sql`delete from submissions where deleted_at < now() - make_interval(days => ${TRASH_DAYS})`;
  const scope = f.trash ? sql`deleted_at is not null` : sql`deleted_at is null`;
  const order = f.trash ? sql`deleted_at desc, id desc` : sql`created_at desc, id desc`;
  const q = f.query ? fold(f.query) : "";
  const typeCond = f.type ? sql`and type = ${f.type}` : sql``;
  const level = LEVELS.find((l) => l.key === f.level);
  const groupCond = f.className
    ? sql`and class_name = ${f.className}`
    : f.grade
      ? sql`and grade = ${f.grade}`
      : level
        ? sql`and grade between ${level.grades[0]} and ${level.grades[level.grades.length - 1]}`
        : sql``;
  // Tìm theo từng từ, không phân biệt dấu; mã đơn (RHS-00012 / 12) tìm theo id.
  const codeMatch = /^(?:rhs|ct)?-?0*(\d{1,9})$/i.exec(q.replace(/\s/g, ""));
  const words = q.split(" ").filter(Boolean);
  const wordConds = words.map((w) => sql`and search_text like ${"%" + w.replace(/[\\%_]/g, (c) => "\\" + c) + "%"}`);
  const textCond = words.length ? wordConds.reduce((acc, c) => sql`${acc} ${c}`) : sql``;
  const queryCond = codeMatch ? sql`and (id = ${Number(codeMatch[1])} or (true ${textCond}))` : textCond;
  const offset = (Math.max(1, f.page) - 1) * PAGE_SIZE;

  const [rows, [totals], countRows, gradeRows, classRows] = await Promise.all([
    sql<DbRow[]>`
      select id, type, parent_name, student_name, class_name, phone, viewed_at, updated_at, deleted_at, created_at
      from submissions
      where ${scope} ${typeCond} ${groupCond} ${queryCond}
      order by ${order}
      limit ${PAGE_SIZE} offset ${offset}`,
    sql<{ total: string }[]>`select count(*) as total from submissions where ${scope} ${typeCond} ${groupCond} ${queryCond}`,
    sql<{ type: FormType; n: string; unread: string; trashed: string }[]>`
      select type,
             count(*) filter (where deleted_at is null) as n,
             count(*) filter (where deleted_at is null and viewed_at is null) as unread,
             count(*) filter (where deleted_at is not null) as trashed
      from submissions group by type`,
    sql<{ grade: number; n: string }[]>`
      select grade, count(*) as n from submissions where ${scope} and grade is not null ${typeCond} group by grade`,
    f.grade
      ? sql<{ class_name: string; n: string }[]>`
          select class_name, count(*) as n from submissions where ${scope} and grade = ${f.grade} ${typeCond} group by class_name`
      : Promise.resolve([] as { class_name: string; n: string }[]),
  ]);
  const counts = { all: 0, "rut-ho-so": 0, "chuyen-truong": 0 };
  let unread = 0;
  let trashTotal = 0;
  for (const c of countRows) {
    const n = Number(f.trash ? c.trashed : c.n);
    counts[c.type] = n;
    counts.all += n;
    unread += Number(c.unread);
    trashTotal += Number(c.trashed);
  }
  return {
    rows: rows.map(mapRow),
    total: Number(totals.total),
    counts,
    unread,
    trashTotal,
    gradeCounts: new Map(gradeRows.map((g) => [Number(g.grade), Number(g.n)])),
    // 7A2 trước 7A10.
    classCounts: classRows
      .map((c) => ({ className: c.class_name, n: Number(c.n) }))
      .sort((a, b) => a.className.localeCompare(b.className, "vi", { numeric: true })),
  };
}

export async function getSubmission(id: number): Promise<Submission | null> {
  if (!Number.isSafeInteger(id) || id < 1) return null;
  const sql = db();
  const [row] = await sql<DbRow[]>`
    select id, type, parent_name, student_name, class_name, phone, viewed_at, updated_at, deleted_at, created_at, data, original_data
    from submissions where id = ${id}`;
  return row ? { ...mapRow(row), data: row.data as DonData, originalData: row.original_data ?? null } : null;
}

// Quản lý sửa thông tin phụ huynh điền nhầm. Trả về false nếu đơn không còn.
// Lần sửa đầu tiên chép bản phụ huynh gửi sang original_data; các lần sau giữ nguyên.
export async function updateSubmission(id: number, type: FormType, data: DonData): Promise<boolean> {
  const sql = db();
  const rows = await sql`
    update submissions
    set original_data = coalesce(original_data, data),
        parent_name = ${data.hoTenPhuHuynh}, student_name = ${data.hoTenHocSinh}, class_name = ${className(data)},
        phone = ${data.soDienThoai}, search_text = ${searchText(type, data)},
        data = ${sql.json(JSON.parse(JSON.stringify(data)))}, updated_at = now()
    where id = ${id} and type = ${type} and deleted_at is null`;
  return rows.count > 0;
}

export async function markViewed(id: number): Promise<void> {
  await db()`update submissions set viewed_at = now() where id = ${id} and viewed_at is null`;
}

// Chuyển vào thùng rác / khôi phục / xoá hẳn. Trả về id thực sự đổi trạng thái.
export async function trashSubmissions(ids: number[]): Promise<number[]> {
  const sql = db();
  const rows = await sql<{ id: string }[]>`
    update submissions set deleted_at = now() where id in ${sql(ids)} and deleted_at is null returning id`;
  return rows.map((r) => Number(r.id));
}

export async function restoreSubmissions(ids: number[]): Promise<number[]> {
  const sql = db();
  const rows = await sql<{ id: string }[]>`
    update submissions set deleted_at = null where id in ${sql(ids)} and deleted_at is not null returning id`;
  return rows.map((r) => Number(r.id));
}

// Chỉ xoá hẳn đơn đã ở thùng rác.
export async function purgeSubmissions(ids: number[]): Promise<number[]> {
  const sql = db();
  const rows = await sql<{ id: string }[]>`
    delete from submissions where id in ${sql(ids)} and deleted_at is not null returning id`;
  return rows.map((r) => Number(r.id));
}
