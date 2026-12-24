# AVP AI OFFICE — thiết lập cập nhật Desktop

## Hành vi sau khi cấu hình

1. Ứng dụng Windows kiểm tra GitHub Release khi khởi động, khi cửa sổ được focus và mỗi 10 phút.
2. Khi có release mới hợp lệ, nút ở góc phải thanh trên cùng hiển thị chấm đỏ và phiên bản mới.
3. Owner bấm nút đó. Ứng dụng kiểm tra lại release, tải gói cập nhật, xác minh chữ ký Tauri rồi chạy NSIS installer để thay bản hiện tại.
4. SQLite và dữ liệu người dùng nằm trong app data, không nằm trong thư mục cài chương trình nên không bị thay thế bởi updater.

Tauri bắt buộc xác minh chữ ký của gói cập nhật. Không dùng endpoint HTTP không bảo mật, không tắt kiểm tra chữ ký và không phát hành EXE unsigned làm update.

## Cấu hình một lần — tạo khóa ký

Thực hiện trên máy cá nhân đáng tin cậy, không gửi private key qua chat:

1. Mở PowerShell tại repo và tạo thư mục khóa:
   ```powershell
   New-Item -ItemType Directory -Force "$env:USERPROFILE\.tauri" | Out-Null
   pnpm tauri signer generate -w "$env:USERPROFILE\.tauri\avp-ai-office.key"
   ```
2. Lưu riêng file private key vừa tạo và mật khẩu (nếu đặt). Sao lưu ngoại tuyến; mất private key đồng nghĩa không thể ký các bản cập nhật cho các bản app đã cài.
3. Sao chép **public key** mà lệnh signer in ra vào trường `plugins.updater.pubkey` trong `src-tauri/tauri.conf.json`, thay giá trị `REPLACE_WITH_TAURI_UPDATER_PUBLIC_KEY`.
4. Trong GitHub → Settings → Secrets and variables → Actions, tạo:
   - `TAURI_SIGNING_PRIVATE_KEY`: toàn bộ nội dung private key file.
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: mật khẩu khóa; để trống nếu khóa không có mật khẩu.
5. Commit public key (không commit private key) lên main.
6. Vì workflow ở commit hiện tại đã chạy và bỏ qua phát hành trước khi có khóa, sau khi thêm public key + secrets hãy mở GitHub → Actions → **AVP Signed Desktop Release** → **Run workflow** trên nhánh `main` để tạo bản signed đầu tiên. Các lần cập nhật code desktop trên `main` sau đó sẽ tự kích hoạt workflow.

## Cài đặt lần đầu

Installer `0.1.0` hiện có trên GitHub được build trước khi tích hợp updater nên **không thể tự cập nhật**. Phải tải và cài thủ công một lần installer mới có updater. Sau đó cơ chế chấm đỏ/cập nhật sẽ hoạt động cho các signed releases tiếp theo.

## Phiên bản và kênh phát hành

Workflow phát hành tạo version tăng dần `0.2.<GitHub run number>` và cập nhật `latest.json`. Chỉ release chính thức (không draft, không prerelease) mới được dùng làm nguồn cập nhật production.
