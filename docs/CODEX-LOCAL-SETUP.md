# AVP AI OFFICE — CEO Planner và Codex Local

## CEO AI Planner

1. Mở ứng dụng Windows AVP AI OFFICE.
2. Vào MENU → Nhiệm vụ.
3. Nhập yêu cầu và bấm **CEO PHÂN TÍCH & LẬP KẾ HOẠCH**.
4. CEO gọi OpenAI Responses API để tạo kế hoạch có cấu trúc (1–5 đầu việc), gán Agent và khai báo capability cần thiết.
5. Mở bản ghi CEO trong danh sách, kiểm tra từng bước. Chỉ khi Owner bấm **DUYỆT KẾ HOẠCH & TẠO TASK** thì Core mới tạo các task con trong SQLite.
6. Nếu kế hoạch chưa đạt, nhập phản hồi rồi bấm **GỬI CEO SỬA KẾ HOẠCH**. Bản kế hoạch cũ và attempt cũ vẫn nằm trong lịch sử.

CEO Planner cần OpenAI API Key hợp lệ trên PC2. Việc lập kế hoạch không đồng nghĩa task con đã chạy.

## Cài Codex Local trên PC2

1. Cài Codex CLI theo tài liệu chính thức: https://developers.openai.com/codex/cli/
2. Mở PowerShell dưới đúng tài khoản Windows sẽ chạy AVP AI OFFICE và đăng nhập:
   ```powershell
   codex login
   codex login status
   ```
   Lệnh `codex login status` phải kết thúc thành công. Không gửi file `auth.json`, token hoặc nội dung đăng nhập cho người khác.
3. Khởi động lại AVP AI OFFICE hoặc vào MENU → Kết nối hệ thống → **KIỂM TRA CODEX CLI**.
4. Chỉ khi trạng thái hiển thị **SẴN SÀNG** thì Codex Local mới được Core cho phép dispatch.

## Workspace riêng

AVP dùng thư mục:

```text
%USERPROFILE%\Documents\AVP AI OFFICE\Workspace
```

Core sẽ tạo thư mục và khởi tạo Git repository ở lần kiểm tra đầu tiên nếu chưa có. Để Agent làm việc với một dự án cụ thể, clone hoặc đặt bản sao làm việc của dự án bên trong thư mục Workspace. Ví dụ:

```powershell
$workspace = Join-Path $env:USERPROFILE "Documents\AVP AI OFFICE\Workspace"
git clone <REPOSITORY_URL> (Join-Path $workspace "ten-du-an")
```

Trong task, ghi rõ tên thư mục dự án cần thao tác. Không đặt khóa API, mật khẩu, dữ liệu cá nhân hoặc file bí mật vào workspace.

## Capability và giới hạn

| Capability | Xử lý hiện tại |
|---|---|
| TextOnly | OpenAI Worker có thể thực thi văn bản khi API Key hợp lệ |
| CodeWorkspace | Codex Local chỉ cho Agent Web & Technology, chạy trong workspace-write sandbox |
| LocalFiles | Giữ trong hàng đợi; cần Tool Gateway và cấp quyền file rõ ràng |
| WindowsGui | Giữ trong hàng đợi; chưa có Windows GUI Automation |

Codex Local hiện không điều khiển Excel/PowerPoint bằng giao diện, không có quyền ghi ngoài workspace được chỉ định, không deploy, publish, gửi tin nhắn hay thực hiện thao tác nhạy cảm. CLI được gọi với `--ignore-user-config`, `sandbox_workspace_write.writable_roots=[]` và tắt network cho lệnh con bên trong sandbox, để không kế thừa thêm writable roots từ cấu hình cá nhân. Tuy vậy, sandbox workspace-write không phải ranh giới bảo mật cho dữ liệu đọc: không đưa bí mật hoặc dữ liệu cá nhân vào cùng tài khoản Windows; cần tài khoản Windows/VM riêng nếu yêu cầu cách ly đọc dữ liệu ở mức hệ điều hành. Các thao tác Excel/GUI và file ngoài workspace cần adapter và quyền riêng; không được giả định là đã có.

Task Codex hoàn tất vẫn chuyển về Owner Review. Kiểm tra nội dung, file thay đổi và kết quả test trước khi chấp nhận.
