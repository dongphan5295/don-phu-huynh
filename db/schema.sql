-- Đơn phụ huynh gửi qua form. Chạy: npm run db:migrate (đọc DATABASE_URL).
create table if not exists submissions (
  id           bigint generated always as identity primary key,
  type         text        not null check (type in ('rut-ho-so', 'chuyen-truong')),
  parent_name  text        not null,
  student_name text        not null,
  class_name   text        not null,
  phone        text        not null,
  -- Chuỗi không dấu, chữ thường để tìm kiếm không phân biệt dấu.
  search_text  text        not null default '',
  data         jsonb       not null,
  viewed_at    timestamptz,
  -- Lần cuối quản lý sửa lại thông tin phụ huynh điền nhầm.
  updated_at   timestamptz,
  -- Bản phụ huynh gửi, lưu ở lần quản lý sửa đầu tiên (null: chưa sửa lần nào).
  original_data jsonb,
  -- Khối 1–12 lấy từ đầu tên lớp ("7A2" -> 7), để lọc theo cấp/khối.
  grade        smallint generated always as ((substring(class_name from '^(1[0-2]|[1-9])(?![0-9])'))::smallint) stored,
  -- IP người gửi đã băm (HMAC), chỉ để giới hạn số đơn mỗi IP; không lưu IP thật.
  ip_hash      text,
  -- Xoá mềm: đơn nằm trong thùng rác, khôi phục được; quá 30 ngày thì xoá hẳn.
  deleted_at   timestamptz,
  created_at   timestamptz not null default now()
);

-- Bảng tạo từ bản trước chưa có các cột này.
alter table submissions add column if not exists updated_at timestamptz;
alter table submissions add column if not exists original_data jsonb;
alter table submissions add column if not exists grade smallint
  generated always as ((substring(class_name from '^(1[0-2]|[1-9])(?![0-9])'))::smallint) stored;
alter table submissions add column if not exists ip_hash text;
alter table submissions add column if not exists deleted_at timestamptz;

create index if not exists submissions_created_idx on submissions (created_at desc);
create index if not exists submissions_type_created_idx on submissions (type, created_at desc);
create index if not exists submissions_grade_created_idx on submissions (grade, created_at desc);
create index if not exists submissions_ip_created_idx on submissions (ip_hash, created_at desc);

-- Chỉ server (qua DATABASE_URL) đọc/ghi bảng này. Bật RLS và không tạo policy
-- nào để chặn mọi API công khai nếu sau này lỡ bật (Data API của Neon, anon key của Supabase).
alter table submissions enable row level security;
