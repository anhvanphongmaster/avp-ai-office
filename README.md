# AVP AI OFFICE

AVP AI OFFICE là ứng dụng Web/Desktop với không gian văn phòng 3D, các Agent theo vai trò và bảng điều khiển điều phối.

## Nền tảng

- Frontend: React + TypeScript
- 3D: React Three Fiber
- Desktop: Tauri 2 trên Windows
- Task Store Desktop: SQLite cục bộ trên PC2, do Core sở hữu
- Worker: tiến trình con Windows riêng, giao tiếp Named Pipe được giới hạn theo PID và ACL
- Web: GitHub Pages ở chế độ Browser Test Mode

## Chức năng đã có trong mã nguồn

- Không gian văn phòng 3D, cockpit, phòng ban và 9 hồ sơ Agent.
- Boss AI Core tạo Task và lưu lựa chọn Runtime.
- Desktop Core lưu Task và event history vào SQLite; giao dịch dùng WAL, khóa ghi và revision check.
- Task lifecycle có trạng thái chờ, đang chạy, chờ Owner duyệt, chấp nhận, từ chối, yêu cầu sửa, hủy và thất bại.
- Giới hạn tối đa 5 Task active, ưu tiên High trước Normal và một GUI lease độc quyền.
- Owner có các quyết định accept, reject và request revision.
- Task do Owner tạo được tự động phân tuyến bước đầu đến một trong 8 Agent chuyên trách bằng bộ quy tắc từ khóa; lý do phân tuyến được lưu trên Task và sự kiện AgentAssigned được ghi vào event history.
- Browser Test Mode dùng localStorage riêng trên trình duyệt để thử giao diện và state transitions. Dữ liệu này không phải SQLite PC2 và không đồng bộ giữa thiết bị.
- Windows Core khởi chạy Worker child, xác thực PID/session qua Named Pipe, duy trì heartbeat và gửi task thực thi theo hàng đợi.
- Worker xử lý tuần tự các task đã chọn rõ `OpenAI API`, đọc API Key từ Windows Credential Manager, gọi Responses API rồi trả văn bản về Core; Core lưu kết quả và event vào SQLite để Owner duyệt.
- Khi ứng dụng/Worker dừng đột ngột, các attempt còn ở trạng thái Running được đánh dấu Failed kèm lý do khôi phục; không tự retry hoặc đổi runtime.

## OpenAI API Key connection

- Available only in the Windows Desktop app on PC2, under Menu → Kết nối hệ thống → OpenAI API Key.
- Saves the secret in the current Windows user's Credential Manager under `AVP_AI_OFFICE\\OpenAI_API_KEY`; the webview receives only a masked suffix and configured/not-configured status.
- The Core verifies the saved key with an authenticated HTTPS `GET https://api.openai.com/v1/models` request, with a 20-second timeout. This does not create a billable model response.
- The returned model IDs are shown as evidence that the key can access the Project's model list.
- API key connection is separate from Codex CLI sign-in. Task execution is connected for explicitly selected OpenAI API tasks through the isolated Worker. The current adapter is text-only and cannot operate files, browsers, Windows apps, GUI, or external services.
- Never paste API keys into Browser Test Mode, GitHub issues, source files, or chat messages.

## Cập nhật ứng dụng Desktop

- Desktop updater dùng Tauri updater để kiểm tra GitHub Release `latest.json`, xác minh chữ ký và cài NSIS update thay phiên bản hiện tại.
- Cần tạo một cặp khóa ký số riêng. Public key đặt trong `src-tauri/tauri.conf.json`; private key và mật khẩu chỉ lưu trong GitHub Actions Secrets. Không commit hoặc gửi private key.
- Installer `0.1.0` đang có trên GitHub không chứa updater; cần cài thủ công một lần bản bootstrap mới có updater. Từ các bản có updater trở đi, nút trên thanh trên cùng sẽ báo chấm đỏ khi có bản mới.
- Workflow phát hành tự động chỉ tạo release khi đã cấu hình đủ khóa ký số; nếu chưa cấu hình thì bỏ qua phát hành, không phát hành EXE không có chữ ký.

## Ranh giới chưa triển khai

- Bộ phân tuyến hiện tại là deterministic keyword rules, **không phải CEO LLM reasoning**; các yêu cầu mơ hồ được chuyển tới Executive & Planning để phân loại.
- Worker nhận `EXECUTE_ATTEMPT` cho runtime OpenAI API, chỉ trả kết quả văn bản và không bật provider tools.
- Chưa có Codex Local runtime adapter.
- OpenAI Worker chưa có streaming, công cụ gọi tool, truy cập file, trình duyệt, Windows UI hoặc tạo deliverables. Các tác vụ dài có thể timeout và phải được Owner kiểm tra trước khi retry.
- Chưa có công cụ/Tool Gateway, sandbox thực thi, tạo deliverables hoặc connector nguồn dữ liệu nghiệp vụ.
- Permission policy chưa được áp dụng đầy đủ cho một Tool Gateway vì Gateway chưa tồn tại. OpenAI text-only không có công cụ ngoài, không được dùng để thực hiện thao tác hệ thống.
- Website không thể truy cập SQLite PC2. Muốn dùng dữ liệu bền vững trên PC2 phải chạy bản Windows Desktop. Task test tạo trên website không được ghi vào GitHub repository.

## Kiểm chứng

CI kiểm tra frontend build, Rust formatting, Windows Tauri shell, Rust tests và đóng gói NSIS. CI xanh không thay thế acceptance test thực tế trên PC2. OpenAI text-only đã được nối ở mức mã nguồn; trước khi phát hành production vẫn phải kiểm thử trên PC2: API Key, Responses API billing/error, pipe timeout, Worker restart, SQLite recovery, nhiều task, Owner review và updater. Codex Local, Tool Gateway, sandbox, file/app/GUI automation và connectors vẫn chưa triển khai.

## Nguyên tắc phát triển

- Không hiển thị trạng thái Connected/Running/Completed khi chưa có xác nhận từ nguồn thực thi.
- Không tự động đổi Runtime khi Runtime đã chọn lỗi.
- Sensitive operations cần Owner approval; CEO không được tự nâng quyền, sửa root policy hoặc tự phê duyệt yêu cầu của mình.
- Phân biệt rõ Browser Test Mode, Desktop SQLite và AI Runtime thực.
