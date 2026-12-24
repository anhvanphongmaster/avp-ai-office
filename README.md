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
- Windows Core khởi chạy và giám sát Worker child qua Named Pipe; Worker hiện hỗ trợ handshake, heartbeat và shutdown.

## OpenAI API Key connection

- Available only in the Windows Desktop app on PC2, under Menu → Kết nối hệ thống → OpenAI API Key.
- Saves the secret in the current Windows user's Credential Manager under `AVP_AI_OFFICE\\OpenAI_API_KEY`; the webview receives only a masked suffix and configured/not-configured status.
- The Core verifies the saved key with an authenticated HTTPS `GET https://api.openai.com/v1/models` request, with a 20-second timeout. This does not create a billable model response.
- The returned model IDs are shown as evidence that the key can access the Project's model list.
- API key connection is separate from Codex CLI sign-in and separate from Task execution. OpenAI model execution through the Task Worker remains disabled until the Responses API runtime adapter and execution dispatch are implemented.
- Never paste API keys into Browser Test Mode, GitHub issues, source files, or chat messages.

## Ranh giới chưa triển khai

- Bộ phân tuyến hiện tại là deterministic keyword rules, **không phải CEO LLM reasoning**; các yêu cầu mơ hồ được chuyển tới Executive & Planning để phân loại.
- Worker chưa nhận và thực thi EXECUTE_ATTEMPT.
- Chưa có Codex Local runtime adapter.
- Chưa có OpenAI Responses API runtime adapter cho Task Worker; phần lưu API Key và xác thực /v1/models đã có riêng.
- Chưa có công cụ/Tool Gateway, sandbox thực thi, tạo deliverables hoặc connector nguồn dữ liệu nghiệp vụ.
- Các permission policy hiện là hợp đồng kiểm tra ở Core; chưa được nối đầy đủ vào đường thực thi vì execution dispatch chưa bật.
- Website không thể truy cập SQLite PC2. Muốn dùng dữ liệu bền vững trên PC2 phải chạy bản Windows Desktop. Task test tạo trên website không được ghi vào GitHub repository.

## Kiểm chứng

CI kiểm tra frontend build, Rust formatting, Windows Tauri shell, Rust tests và đóng gói NSIS. CI xanh không thay thế acceptance test thực tế trên PC2. Trước khi bật thực thi AI cần kiểm thử process isolation, quyền, queue concurrency, GUI lease, lỗi Worker, restart, credential handling và Owner approval.

## Nguyên tắc phát triển

- Không hiển thị trạng thái Connected/Running/Completed khi chưa có xác nhận từ nguồn thực thi.
- Không tự động đổi Runtime khi Runtime đã chọn lỗi.
- Sensitive operations cần Owner approval; CEO không được tự nâng quyền, sửa root policy hoặc tự phê duyệt yêu cầu của mình.
- Phân biệt rõ Browser Test Mode, Desktop SQLite và AI Runtime thực.
