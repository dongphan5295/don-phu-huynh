# Đơn phụ huynh — Trường Tiểu học, THCS & THPT FPT (Huế)

Phụ huynh điền đơn trên web; nhà trường xem danh sách trong trang quản trị và in đơn thành PDF đúng mẫu giấy.

| Đường dẫn | Dành cho | Nội dung |
|---|---|---|
| `/rut-ho-so` | Phụ huynh | Đơn xin rút hồ sơ |
| `/chuyen-truong` | Phụ huynh | Đơn xin chuyển trường |
| `/admin` | Nhà trường | Danh sách đơn, tìm kiếm, lọc theo loại đơn và theo cấp học → khối → lớp. Nút ⋯ cuối mỗi dòng: Xem đơn / Sửa thông tin / Tải PDF / Xoá. Tick ô đầu dòng để xoá nhiều đơn một lúc |
| `/admin?xem=thung-rac` | Nhà trường | Thùng rác: đơn đã xoá, khôi phục hoặc xoá vĩnh viễn (từng đơn qua nút ⋯ hoặc nhiều đơn bằng ô chọn) |
| `/admin/don/<id>` | Nhà trường | Thông tin đơn + PDF xem trước, nút In / Tải PDF / Xoá đơn |
| `/admin/don/<id>/sua` | Nhà trường | Sửa chỗ phụ huynh điền nhầm; PDF theo thông tin mới ngay sau khi lưu |

Form chỉ hỏi những ô phụ huynh phải điền trong đơn giấy. Phần của nhà trường (ô ID, người nhận đơn, ý kiến/duyệt của các phòng, của hai trường) in nguyên như mẫu để quản lý điền tay.

## Bản PDF

PDF dựng theo toạ độ lấy từ bản Word xuất ra của 2 file mẫu (`Đơn xin rút hồ sơ.docx` khổ A4, `Đơn xin chuyển trường.docx` khổ Letter):

- Ô phụ huynh đã điền: in giá trị, không còn dấu chấm phía sau. Các dòng chấm thừa của lý do và đoạn đề nghị (đơn chuyển trường) được bỏ, phần dưới dồn lên như khi gõ trên Word.
- Ô bỏ trống (MSHS, chi nhánh, email, kết quả cuối năm…): giữ nguyên chuỗi chấm của mẫu để điền tay.
- Giá trị dài: đơn chuyển trường xuống dòng như Word; dòng có nhiều ô thì giữ nhãn đúng chỗ, chữ thu nhỏ chút ít, quá dài mới dồn các ô lại.

Đã đối chiếu từng dòng chữ (nội dung, vị trí đầu/cuối dòng) với PDF do Word xuất từ chính file mẫu, cả bản trống lẫn bản đã điền: lệch dưới 0.3pt. Khác biệt có chủ đích: tên người làm đơn được in dưới chỗ ký.

## Chạy ở máy

Cần Node 22.18 trở lên (để `node` chạy thẳng file `.ts`) và một Postgres.

```bash
npm install
cp .env.example .env.local   # điền ít nhất DATABASE_URL, ADMIN_PASSWORD, SESSION_SECRET (bảng dưới)
npm run db:migrate           # tạo/cập nhật bảng submissions (chạy lại nhiều lần không sao)
npm run dev                  # http://localhost:3000
```

### Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `DATABASE_URL` | Chuỗi kết nối Postgres |
| `ADMIN_PASSWORD` | Mật khẩu đăng nhập `/admin` (dùng chung cho cả trường) |
| `SESSION_SECRET` | Chuỗi ngẫu nhiên ≥ 32 ký tự để ký cookie đăng nhập. Tạo: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `GMAIL_USER` | Tài khoản Gmail dùng để gửi email báo đơn mới. Bỏ trống thì không gửi email |
| `GMAIL_APP_PASSWORD` | Mật khẩu ứng dụng của tài khoản trên (16 ký tự), xem mục dưới |
| `NOTIFY_EMAIL` | Hộp thư nhận email báo đơn mới. Bỏ trống thì gửi về chính `GMAIL_USER` |
| `APP_URL` | Địa chỉ trang web cho link trong email, VD `https://don.example.edu.vn`. Bỏ trống thì lấy địa chỉ phụ huynh đang mở |
| `SMTP_URL` | Chỉ để thử ở máy: gửi qua hộp thư giả thay cho Gmail, VD `smtp://127.0.0.1:2525` |

Đổi `SESSION_SECRET` sẽ đăng xuất mọi người. Phiên đăng nhập kéo dài 12 giờ.

### Email báo đơn mới (Gmail)

Mỗi khi phụ huynh gửi đơn, nhà trường nhận 1 email gồm mã đơn, loại đơn, tên học sinh, lớp, giờ gửi và nút mở đơn. Email cố ý không chứa số CCCD, số tài khoản, số điện thoại; người nhận bấm link, đăng nhập rồi mới xem.

1. Đăng nhập Gmail dùng để gửi, bật **Xác minh 2 bước** (Tài khoản Google → Bảo mật).
2. Vào <https://myaccount.google.com/apppasswords>, tạo mật khẩu ứng dụng tên "Don phu huynh". Google hiện 16 ký tự dạng `abcd efgh ijkl mnop`.
3. Đặt `GMAIL_USER` = địa chỉ Gmail đó, `GMAIL_APP_PASSWORD` = 16 ký tự vừa tạo (có hay không có dấu cách đều được), `NOTIFY_EMAIL` = hộp thư chung của trường nếu khác.
4. Gửi thử 1 đơn rồi kiểm tra hộp thư (cả mục Spam lần đầu). Nếu không thấy, xem log của server: dòng `[don] gửi email báo đơn mới thất bại` ghi rõ lý do.

Email gửi sau khi đã lưu đơn và trả lời phụ huynh: Gmail lỗi thì đơn vẫn được lưu, chỉ ghi log. Quá 30 đơn trong 1 giờ (thường là bị spam) thì tạm ngừng gửi email cho đến khi bớt, để Gmail không khoá tài khoản; đơn vẫn hiện trong `/admin`. Gmail cá nhân gửi được khoảng 500 email mỗi ngày.

Không thấy email báo đơn mới: xem log server trên Netlify (**Logs → Functions**) hoặc bằng lệnh dưới, tìm dòng `[don]`. Project ID ở **Project configuration → General**.

```bash
NETLIFY_SITE_ID=<id của project> npx netlify-cli logs --source functions --since 1h
```

- `535-5.7.8 Username and Password not accepted`: `GMAIL_APP_PASSWORD` sai. Thường do dùng mật khẩu đăng nhập Gmail thay vì app password, app password tạo ở tài khoản Google khác với `GMAIL_USER`, hoặc đã tắt xác minh 2 bước (Google xoá luôn các app password).
- `đã gửi email báo đơn mới` kèm `toSelf: true` mà hộp thư đến vẫn trống: thư gửi cho chính mình có thể chỉ nằm ở mục "Đã gửi"; đặt `NOTIFY_EMAIL` là hộp thư khác.

Sửa biến trên Netlify xong phải deploy lại.

## Đưa lên mạng (Netlify + Neon, miễn phí)

Đang chạy ở <https://don-fpt-hue.netlify.app> (Netlify project `don-fpt-hue`, Neon project `don-fpt-hue`).

Nên dùng tài khoản Netlify, Neon, Gmail của trường: đơn chứa số CCCD và số tài khoản của phụ huynh, dữ liệu phải thuộc về nhà trường.

Gói Free của Netlify chạy server ở Ohio (Mỹ, `us-east-2`) và không đổi được vùng, nên database Neon phải đặt cùng vùng (**AWS US East 2**); khác vùng thì mỗi lần truy vấn chậm thêm nhiều, dễ quá thời gian chờ.

### Cập nhật trang sau khi sửa code

Repo GitHub `dongphan5295/don-phu-huynh` (public) đã nối với Netlify: **push lên nhánh `main` là Netlify tự build và đưa lên**, mỗi lần tốn 15 credit. Nhánh khác và pull request không build. Tiến trình build xem ở **Deploys** trên Netlify.

Build lại mà không push (VD sau khi đổi biến môi trường): **Deploys → Trigger deploy → Deploy project**.

Không chạy `netlify deploy` từ máy: build ở máy đóng gói cả `.env.local` (mật khẩu quản trị, `SESSION_SECRET`) và bản `sharp` cho macOS vào server.

Repo public: không commit `.env.local`, mật khẩu, chuỗi kết nối hay dữ liệu phụ huynh. Commit dùng email noreply của GitHub (đã đặt bằng `git config user.email` trong repo này), không dùng email cá nhân. Nếu chuyển repo về private, gói Free chỉ build commit của chủ tài khoản Netlify; commit của người khác bị chặn với lỗi "Unrecognized Git contributor".

Đổi `db/schema.sql` thì chạy lại trên Neon **trước khi** push: `DATABASE_URL="<chuỗi kết nối trực tiếp, không -pooler>" node scripts/migrate.mjs` hoặc dán file vào **SQL Editor** của Neon (chạy nhiều lần không sao).

### Dựng lại từ đầu (project mới)

1. **Neon:** tạo project, **Region: AWS US East 2 (Ohio)**, chạy `db/schema.sql`. Chuỗi cho Netlify là chuỗi **pooled** (tên máy có `-pooler`), giữ `?sslmode=require`, bỏ `&channel_binding=require` (postgres.js không hiểu tham số này).
2. **Netlify:** **Add new project → Import an existing project → GitHub**, chọn repo. `netlify.toml` đã khai báo lệnh build, Node 24 và adapter `@netlify/plugin-nextjs`; thiếu adapter thì Netlify chỉ đưa `.next` lên như file tĩnh, các trang động không chạy. Lần build đầu chạy ngay khi import, chưa có biến môi trường nên trang chưa dùng được; đặt biến ở bước 3 rồi build lại.
3. **Biến môi trường** (**Project configuration → Environment variables**). Biến bí mật đánh dấu **Contains secret values** và điền ít nhất ô **Production**:

   | Biến | Giá trị | Bí mật |
   |---|---|---|
   | `DATABASE_URL` | Chuỗi Neon ở bước 1 | Có |
   | `ADMIN_PASSWORD` | Mật khẩu mới, khác mật khẩu dùng ở máy | Có |
   | `SESSION_SECRET` | Chuỗi ngẫu nhiên mới (lệnh tạo ở bảng biến môi trường) | Có |
   | `GMAIL_APP_PASSWORD` | Như mục "Email báo đơn mới" | Có |
   | `GMAIL_USER`, `NOTIFY_EMAIL` | Như mục "Email báo đơn mới" | Không |
   | `APP_URL` | `https://<tên>.netlify.app`, hoặc tên miền riêng nếu có | Không |

   Không đặt `SMTP_URL` trên Netlify. Đổi biến môi trường xong phải deploy lại mới có hiệu lực.
4. **Cho phụ huynh vào được:** **Project configuration → Access & security → Visitor access**. Nếu "Netlify team login protection" đang bật cho mọi deploy, chuyển sang chỉ bản nháp (non-production) hoặc tắt; nếu không, phụ huynh mở link sẽ bị chuyển sang trang đăng nhập Netlify.
5. **Deploys → Trigger deploy → Deploy project**, rồi thử: gửi 1 đơn ở `/rut-ho-so`, kiểm tra email, vào `/admin` xem đơn, in PDF, sửa một ô, rồi xoá đơn thử (đơn vào thùng rác; xoá vĩnh viễn trong thùng rác nếu không muốn giữ).
6. Gửi phụ huynh link `/rut-ho-so` hoặc `/chuyen-truong`. Trong `/admin` có nút copy sẵn 2 link này.


### Giới hạn của gói miễn phí

- **Netlify Free:** 300 credit mỗi tháng; mỗi lần deploy production tốn 15 credit (khoảng 20 lần/tháng). Mỗi lần push lên `main` là một lần deploy, nên gom thay đổi rồi push một lần. Hết credit thì trang tạm dừng đến tháng sau.
- **Neon Free:** 1 GB (đủ cho hàng trăm nghìn đơn). Database tự ngủ sau 5 phút không dùng; lần mở đầu sau đó chậm thêm khoảng 1 giây. Chỉ khôi phục được dữ liệu trong 6 giờ gần nhất, nên sao lưu định kỳ (dùng image `postgres` cùng phiên bản với project Neon, xem ở Neon → Settings):
  ```bash
  docker run --rm postgres:17 pg_dump "<DATABASE_URL>" > sao-luu-$(date +%F).sql
  ```
  File sao lưu chứa CCCD và số tài khoản: cất ở nơi chỉ nhà trường truy cập được.

## Lệnh kiểm tra

```bash
npm run typecheck
npm run lint
npm run build
npm run pdf:sample -- tmp-pdf   # xuất 8 PDF mẫu (trống / đủ / thiếu ô không bắt buộc / dài tối đa) để soát bố cục
```

## Ghi chú

- **Phông PDF:** Tinos (`assets/fonts`, giấy phép SIL OFL trong `OFL.txt`) có độ rộng chữ y hệt Times New Roman của file Word và đủ dấu tiếng Việt.
- **Phần giữ nguyên như mẫu:** ô ID, phần duyệt của nhà trường và ý kiến hai trường được in đúng như file docx để điền tay. Dòng "Huế, ngày … tháng … năm 2026" ở phần duyệt cũng vậy; muốn đổi năm thì sửa `"năm 2026"` trong `lib/pdf/rut-ho-so.ts`.
- **Ngày làm đơn:** là ngày phụ huynh gửi đơn, tính theo giờ Việt Nam; quản lý sửa đơn không đổi ngày này.
- **Kiểm tra dữ liệu:** họ tên chỉ gồm chữ cái (tự viết hoa chữ đầu), CCCD 12 số bắt đầu bằng 0, số di động 10 số đúng đầu số (đơn chuyển trường nhận cả số bàn), ngày sinh và ngày chuyển đi phải hợp lý. Lớp phải bắt đầu bằng khối 1–12 (VD: 7A2, 10A1) để lọc được theo cấp/khối. Chữ "lớp"/"trường" gõ thừa được bỏ để PDF không bị lặp.
- **Sửa đơn:** chỉ người đã đăng nhập quản trị, chỉ từ chính trang quản trị. Lần sửa đầu tiên chép bản phụ huynh gửi sang cột `original_data`; các lần sửa sau không ghi đè bản này. Trang xem đơn đánh dấu "Đã sửa" ở từng mục và ghi giá trị phụ huynh điền ngay bên dưới. Lưu mà không đổi gì thì không ghi lại.
- **Lọc theo cấp/khối/lớp:** khối lấy từ đầu tên lớp (cột `grade` do Postgres tự tính): khối 1–5 là Tiểu học, 6–9 là THCS, 10–12 là THPT. Đơn chuyển trường xếp theo lớp đang học ở trường, không theo lớp chuyển đến.
- **Xoá đơn:** xoá là đưa vào thùng rác (cột `deleted_at`), khôi phục được trong 30 ngày (`TRASH_DAYS` trong `lib/submissions.ts`); quá hạn thì tự xoá vĩnh viễn khi có người mở trang quản trị. Ngay sau khi xoá có nút "Hoàn tác". Đơn trong thùng rác xem và tải PDF được nhưng không sửa được. "Xoá vĩnh viễn" chỉ xoá được đơn đã nằm trong thùng rác và hỏi lại trước khi xoá.
- **PDF xem trước chậm vài giây:** PDF được tạo mới mỗi lần mở (không lưu lại trong trình duyệt vì chứa CCCD, số tài khoản). Tạo PDF chỉ mất khoảng 0,1 giây; phần chờ là đường mạng tới server ở Ohio, cộng thời gian server Netlify và database Neon khởi động lại khi lâu không dùng. Khung PDF hiện "Đang tạo bản PDF…" trong lúc chờ.
- **In trên Safari:** nếu nút "In đơn" không mở hộp thoại in, bấm "Mở PDF ở tab mới" rồi in từ đó.
- **Chống spam:** ô bẫy ẩn (honeypot) và giới hạn mỗi IP 5 đơn trong 10 phút, 20 đơn trong 24 giờ (`SUBMIT_LIMITS` trong `lib/submissions.ts`). App chỉ lưu IP đã băm, không lưu IP thật. IP lấy từ header `x-nf-client-connection-ip` do CDN của Netlify đặt, người gửi không sửa được; chạy ở host khác thì app dùng `x-forwarded-for`, header này phải do proxy của host ghi đè, nếu không thì giới hạn lách được. Nếu vẫn bị spam, thêm Cloudflare Turnstile.
- **Chạy ở máy như trên Netlify:** `npx netlify-cli serve --offline` build rồi chạy đúng runtime của Netlify (cổng 8888). Thư mục `.netlify` sinh ra chứa bản sao `.env.local`: xoá đi sau khi thử, đừng deploy từ đó.
