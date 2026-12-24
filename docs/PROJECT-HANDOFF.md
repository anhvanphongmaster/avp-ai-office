# AVP AI OFFICE — PROJECT HANDOFF

Cập nhật: 2026-12-24  
Trạng thái: đang chuyển từ UI-only sang triển khai vận hành thật.

## 1. Mục tiêu hiện tại

Xây dựng AVP AI OFFICE thành ứng dụng desktop local-first chạy trên PC2. Không coi văn phòng 3D, avatar, animation hoặc nhãn Agent là bằng chứng hệ thống đang vận hành.

Yêu cầu của Owner: kiểm tra các luồng sử dụng như người dùng thật — mở màn hình, bấm nút, nhập yêu cầu, kiểm tra cửa sổ, kiểm tra trạng thái kết nối, xử lý lỗi và sửa logic/giao diện khi phát hiện sai. Thành phần chưa thể kết nối phải tiếp tục được triển khai ở backend; không thay bằng dữ liệu giả hoặc trạng thái thành công giả.

## 2. Kiến trúc đã được Owner duyệt

- Local-first, chạy trên PC2.
- Tauri 2 Desktop Host là Core; kiến trúc Modular Monolith.
- Execution Worker là tiến trình riêng, do Core tạo và giám sát.
- Core ↔ Worker qua Windows Named Pipes có ACL, xác thực PID, handshake và framing an toàn.
- Desktop UI ↔ Core qua Tauri IPC.
- 9 Agent là logical agents trên một shared platform, không phải 9 tiến trình AI riêng.
- Task Router / Control Plane quản lý định tuyến Agent, runtime và tools.
- Tối đa 5 active Tasks; chỉ một GUI-exclusive task được giữ GUI lock tại một thời điểm.
- Mỗi Execution Attempt chọn đúng một runtime: Codex Local hoặc OpenAI API. Không tự động chuyển runtime khi lỗi.
- Agent không trực tiếp điều khiển PC2; thao tác phải đi qua Tool Gateway và Permission Manager.
- Quyền thường theo role/policy; hành động nhạy cảm cần Owner approval. CEO không thể tự nâng quyền hoặc sửa Root Policy.
- CSDL chỉ có Core được quyền ghi. Worker không truy cập trực tiếp CSDL.
- Workspace, artifacts, checkpoints và logs nằm trên filesystem; metadata nằm trong database.
- Mô hình backup/restore đã được thống nhất ở mức kiến trúc. Công nghệ database cụ thể (SQLite hay PostgreSQL) chưa được Owner chốt; không tự ý thêm engine hoặc migration.

## 3. Ranh giới giao diện phải bảo toàn

Không tự ý thay đổi:
- Bố cục không gian văn phòng, camera mặc định, tỷ lệ/kích thước và vị trí Agent.
- Hình dạng, tỷ lệ, màu sắc, tên và vị trí các Agent.
- Chuyển động trang trí nhẹ và các chuyển cảnh đã có.
- Cách bố trí khoang lái, 3 workstation và menu quản trị, trừ khi phát hiện lỗi thao tác cụ thể cần sửa.

Giao diện phải phản ánh trạng thái có thẩm quyền từ Core. Không tự tạo trạng thái Running, Completed, Connected hoặc số liệu KPI trong React.

## 4. Trạng thái mã nguồn — không đánh đồng thiết kế với triển khai

### Đã có trong nhánh main trước đợt triển khai này
- React/TypeScript + React Three Fiber frontend.
- Tauri 2 shell và single-instance mutex Windows (chưa được xác nhận qua kiểm thử chạy thực tế trên PC2).
- Danh mục 9 Agent và hồ sơ quyền chỉ để hiển thị.
- UI văn phòng, Menu, màn hình CEO, workstation và các vùng admin.
- Tài liệu thiết kế vòng đời desktop và giao thức Worker/Named Pipe.

### Đã có mã trong nhánh feature/operational-core-first-slice-20261224 — chưa đồng nghĩa đã chạy thật trên PC2
- Native Core health command qua Tauri IPC và màn hình Kết nối hệ thống; trạng thái phản ánh đúng phần đã triển khai, phần một phần và phần chưa cấu hình.
- UI thao tác: sửa click CEO → Boss composer; khôi phục detail panel Agent phòng ban; nút đóng Agent/CEO, admin dialog và workstation; Escape đóng theo thứ tự lớp; loại bỏ một số route/nút không có hành vi thật và khóa các tab báo cáo chưa có dữ liệu.
- WorkerSupervisor state machine: generation, trạng thái khởi động/chờ handshake/ready/degraded/stopping/stopped, kiểm tra PID/session được Core cung cấp, heartbeat timeout, giới hạn restart và dispatch gate.
- Worker protocol framing: 4-byte little-endian length, giới hạn 1 MiB, kiểm tra frame rỗng/quá cỡ/truncated.
- JSON envelope: protocol version, đúng sáu trường, message kind allowlist, identifier, payload object và sequence guard.
- Handshake protocol state machine: HELLO → challenge → challenge echo → READY; các hàm xác thực bắt buộc nhận PID do hệ điều hành quan sát từ pipe, thay vì chỉ tin PID trong JSON.
- Task domain: 9 Agent IDs hợp lệ, giới hạn 5 active tasks, priority/FIFO, GUI lease, runtime cố định cho mỗi attempt, state transitions, Owner review và lưu nhiều execution attempt khi Owner yêu cầu sửa.
- Permission policy engine phía Rust Core: quyết định allow theo role, yêu cầu Owner approval cho nhóm hành động nhạy cảm và từ chối tự nâng quyền/sửa Root Policy/tự duyệt.

Các mục trên phân biệt rõ phần đã được nối và phần mới chỉ là domain logic. Worker runtime hiện có đường khởi chạy từ Core, Named Pipe ACL theo SID người dùng hiện tại + SYSTEM, xác minh PID bằng API Windows ở cả hai đầu, nonce/session mới cho mỗi lần chạy, handshake và PING/PONG heartbeat. Nonce challenge hiện được echo trong phiên đã kiểm tra PID; không coi riêng thao tác echo là bằng chứng mật mã về quyền sở hữu khóa. Các phần này vẫn cần CI Windows hoàn tất và kiểm thử trực tiếp trên PC2 trước khi xác nhận vận hành thực tế. Worker chỉ xử lý health/control và SHUTDOWN, chưa có handler thực thi task; dispatch vẫn phải khóa. Policy engine mới là quyết định chính sách, chưa được nối vào Tool Gateway nên chưa phải enforcement runtime.

### Chưa được triển khai / chưa được phép tuyên bố hoạt động
- Kiểm thử thực tế trên Windows PC2: khởi chạy app, xác nhận tiến trình Worker, kiểm tra kết nối, đóng app, crash/disconnect, giả mạo PID và khôi phục sau restart. CI compile/test không thay thế được kiểm thử trên máy đích.
- Kiểm thử tải frame lớn hơn pipe buffer. Pipe buffer hiện là 64 KiB trong khi giới hạn frame là 1 MiB; hàm đọc có timeout cần được xác nhận không chờ toàn frame trước khi drain dữ liệu, tránh deadlock với payload lớn.
- Windows Job Object hoặc cơ chế tương đương để ràng buộc vòng đời child process khi Core bị kết thúc cưỡng bức; hiện có ChildGuard cho các đường thoát có kiểm soát, chưa chứng minh được mọi tình huống kill Core.
- Task Repository/Task Service bền vững, cấp ID, queue transaction, event history, restart recovery và liên kết giao diện CEO.
- Database, schema, migration và backup/restore implementation. Công nghệ database cụ thể (SQLite hay PostgreSQL) chưa được Owner chốt.
- Owner approval workflow, approval ticket một lần, Tool Gateway, sandbox và enforcement thực tế của Permission Manager.
- Codex Local Adapter và OpenAI API Adapter; chưa có probe, xác thực hoặc gọi runtime.
- Task Router dispatch, đào tạo Agent, memory, skills, workflow execution và báo cáo từ dữ liệu thực.
- Kiểm thử thao tác trực quan trên Windows PC2 và kiểm thử end-to-end trên máy đích.

Phiên bản web trên GitHub Pages không có quyền điều khiển PC2 và không được phép giả lập kết nối với desktop Core.

## 5. Thứ tự triển khai

1. Hoàn thiện health diagnostics và đường đi thao tác trong desktop UI.
2. Xây dựng Core service contracts, event model và Task Service; giải quyết quyết định database còn mở trước khi tạo schema.
3. Triển khai Worker process, Named Pipes, handshake, supervision và kiểm thử lỗi.
4. Triển khai Permission Manager, Owner approval, Tool Gateway và execution boundaries.
5. Triển khai Codex Local / OpenAI API adapters theo runtime interface đã duyệt.
6. Kết nối Task Router và các màn hình CEO, queue, workstation, reports, history.
7. Kiểm thử luồng end-to-end, bảo mật, mất kết nối, khôi phục và thao tác cửa sổ trên Windows PC2.
8. Chỉ sau khi vận hành đạt yêu cầu mới tạo bộ cài phát hành.

## 6. Quy tắc kiểm chứng

- Luôn đọc HEAD, file đích, workflow và trạng thái CI trước khi sửa.
- Làm trên nhánh feature; không coi commit là bằng chứng build/test thành công.
- Phân biệt rõ: thiết kế, code đã viết, build thành công, test pass, đã chạy thủ công, đã deploy.
- Không báo đã kiểm tra thao tác cửa sổ hoặc giao diện trực quan nếu chưa chạy ứng dụng trên Windows và quan sát thực tế.
- Không tự ý khôi phục task queue giả, animation giả mô phỏng làm việc, hoặc runtime cũ.
- Không để Worker nhận task trước khi toàn bộ kiểm thử bảo mật và handshake đạt.
- Không làm lộ API key, token, recovery phrase hoặc secrets trong frontend/log.
- Không tự chọn database engine khi quyết định đó chưa được Owner duyệt.
- Không ưu tiên đóng gói Setup.exe trước khi các luồng vận hành quan trọng được triển khai và kiểm thử.
