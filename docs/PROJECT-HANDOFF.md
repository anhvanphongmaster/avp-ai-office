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

### Đã có mã trong nhánh feature/operational-core-first-slice-20261224

- Native Core health command qua Tauri IPC và màn hình Kết nối hệ thống; Worker status lấy từ trạng thái Core supervisor, không phải UI tự suy diễn.
- UI thao tác: sửa click CEO → Boss composer; khôi phục detail panel Agent phòng ban; nút đóng Agent/CEO, admin dialog và workstation; Escape đóng theo thứ tự lớp; loại bỏ một số route/nút không có hành vi thật và khóa các tab báo cáo chưa có dữ liệu.
- WorkerSupervisor state machine: generation, trạng thái khởi động/chờ handshake/ready/degraded/stopping/stopped, kiểm tra PID/session, heartbeat timeout, giới hạn restart và dispatch gate.
- Windows Named Pipe transport: server/client, DACL giới hạn SYSTEM + SID người dùng hiện tại, từ chối remote clients, pipe name ngẫu nhiên theo instance, BCryptGenRandom cho session/nonce, timeout cho connect/accept/read và truy vấn lại PID trực tiếp từ pipe handle trước mỗi message ở cả hai đầu.
- Worker executable private mode dùng lại cùng desktop executable với switch --avp-execution-worker; Core khởi tạo pipe trước, spawn child, truyền pipe name/Core PID/session ID, giữ process handle và gắn child vào Job Object với KILL_ON_JOB_CLOSE để Windows dọn Worker khi Core chết đột ngột.
- Core/Worker handshake đã nối qua transport: HELLO → challenge → proof echo → SESSION_ACCEPTED → READY. Core chỉ báo Worker ready sau khi nhận PONG hợp lệ, đối chiếu PID, session, sequence và ping sequence.
- Heartbeat PING/PONG, giám sát process exit, bounded restart, SHUTDOWN, graceful wait 3 giây và kill fallback; khi đóng desktop, cửa sổ được giữ lại trong lúc shutdown chạy trên background thread, Core chỉ exit sau khi supervisor dừng và join xong. Heartbeat delay có thể bị ngắt để close không phải chờ hết chu kỳ 5 giây.
- Worker chỉ xử lý heartbeat và shutdown. Các message loại EXECUTE_ATTEMPT/PAUSE/RESUME chưa được Worker triển khai; không có task nào được dispatch.
- Worker protocol framing: 4-byte little-endian length, giới hạn 1 MiB, kiểm tra frame rỗng/quá cỡ/truncated; JSON envelope có đúng sáu trường, message kind allowlist, identifier, payload object và sequence guard.
- Task domain: 9 Agent IDs hợp lệ, giới hạn 5 active tasks, priority/FIFO, GUI lease, runtime cố định cho mỗi attempt, state transitions, Owner review và lưu nhiều execution attempt khi Owner yêu cầu sửa.
- Permission policy engine phía Rust Core: quyết định allow theo role, yêu cầu Owner approval cho nhóm hành động nhạy cảm và từ chối tự nâng quyền/sửa Root Policy/tự duyệt. Policy engine chưa được nối vào Tool Gateway nên chưa phải enforcement runtime.
- Task application service trong Rust Core: repository transaction contract, create/list/queue/start/revision/complete/fail/Owner decision/cancel, giới hạn 5 active tasks, GUI-exclusive lease, globally unique attempt IDs, event sequence và optimistic revision (compare-and-swap). Repository phải rollback Task + event cùng transaction và serialize admission. Hiện chưa có concrete database adapter hoặc Tauri IPC/UI connection.

**Mức xác minh hiện tại:** frontend build và cargo fmt --check đã qua ở các Windows run gần nhất; Windows cargo check và cargo test của code HEAD hiện tại vẫn đang chạy, chưa có kết luận cuối. Test Windows cho Job Object orphan cleanup vừa được thêm. Chưa mở ứng dụng trên PC2 để kiểm tra trực quan và vận hành thực tế. Không được coi đây là bản phát hành hoặc hệ thống đã sẵn sàng nhận task.

### Chưa được triển khai / chưa được phép tuyên bố hoạt động

- Worker task execution engine; nhận/dispatch EXECUTE_ATTEMPT, cancel, pause/resume, streaming progress, result/artifact delivery.
- Concrete Task Repository/Task Service adapter bền vững, cấp ID, queue transaction, event history, restart recovery và liên kết giao diện CEO. Application service/repository contract đã có, nhưng chưa có database adapter/schema/migration.
- Database và backup/restore implementation. Công nghệ database cụ thể (SQLite hay PostgreSQL) chưa được Owner chốt.
- Owner approval workflow có ticket một lần, Tool Gateway, sandbox và enforcement thực tế của Permission Manager.
- Codex Local Adapter và OpenAI API Adapter; chưa có probe, xác thực hoặc gọi runtime.
- Task Router dispatch, đào tạo Agent, memory, skills, workflow execution và báo cáo từ dữ liệu thực.
- Fault-injection tests đầy đủ cho impersonation cùng user, pipe disconnect giữa từng pha, process crash, shutdown trong handshake, restart recovery và PC2 GUI-session behavior.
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


## Owner intake routing update — 2026-12-24

- Boss / Owner submits requests directly to CEO / AI Director.
- The Owner Workspace no longer exposes an Agent selector. CEO is the fixed recipient and decides how to coordinate the other 8 Agents.
- Priority remains an Owner-provided task attribute; it does not select or reassign an Agent.
- Current UI remains UI-only/offline: draft content is not persisted or dispatched, and the submit button remains disabled until an authoritative Task Service and runtime connection exist.
- The 9-Agent catalog is unchanged: CEO, Executive & Planning, Research & Data, Content & Education, Media Production, Social & Communications, Web & Technology, Client & Projects, and Quality Assurance.
