# AVP AI OFFICE — PROJECT HANDOFF

Cập nhật: 2026-12-24

## Mục tiêu hiện tại

Giữ AVP AI OFFICE ở trạng thái **UI-only**. Dọn toàn bộ runtime, điều phối và quy tắc Agent cũ trước khi thiết kế/đào tạo lại Agent từ đầu.

## Phạm vi giao diện được giữ

- Văn phòng 3D, buồng lái, phòng ban, avatar, nhãn Agent và vị trí workstation.
- Điều khiển camera/góc nhìn, chọn Agent/phòng và mở màn hình máy tính.
- Menu quản trị: Đào tạo Agent, Danh sách Agent, Quy trình, Quản lý nhiệm vụ, Báo cáo, Kho tri thức và Lịch sử.
- Boss panel và ô nhập yêu cầu nháp; luồng nhận yêu cầu cố định Boss / Owner → CEO / AI Director. Owner không chọn Agent thực hiện; CEO chịu trách nhiệm điều phối 8 Agent còn lại.
- Các màn hình vận hành, khách hàng/nội dung và kiểm định ở dạng khung giao diện.

## Những gì không còn được phép chạy

- Không có Agent runtime, scheduler, dispatcher hoặc task worker.
- Không có state machine Random/Idle/patrol, di chuyển theo nhiệm vụ, nghỉ, vệ sinh, handoff hay mô phỏng công việc. Avatar chỉ có chuyển động trang trí nhẹ tại vị trí gốc.
- Không có hàng đợi nhiệm vụ thực thi, ghi trạng thái tiến độ hoặc báo cáo giả.
- Không có Codex Bridge, Codex app-server process, native task API hay Task Store trong Tauri.
- Không có lệnh native để tạo, nạp, ưu tiên, hủy, patch hoặc import task.
- Không có dữ liệu demo được trình bày như dữ liệu thật.

Các bản nháp trong giao diện chỉ là trạng thái React tạm thời. Chúng không được lưu bền vững và không được chuyển tới Agent.

## Native desktop

Tauri hiện chỉ là vỏ khởi chạy cửa sổ WebView. File src-tauri/src/lib.rs chỉ khởi tạo Builder; không đăng ký command handler hoặc runtime state. File src-tauri/src/task_store.rs đã được gỡ khỏi source. Không tự động xóa các snapshot Task Store cũ có thể còn trên máy người dùng.

## Trạng thái Agent

Agent chỉ là đại diện giao diện và hồ sơ hiển thị. Chưa có prompt vận hành, quyền hạn, công cụ, bộ nhớ, quy tắc phân công hay kết nối runtime được bật. Không xem tên, vị trí, animation hoặc trạng thái UI là bằng chứng Agent đang hoạt động.

## Giai đoạn tiếp theo — chưa triển khai

Thiết kế lại từ đầu trước khi viết code:
1. Chốt mục tiêu, vai trò và ranh giới nhiệm vụ của từng Agent.
2. Xác định prompt, tài liệu đào tạo, công cụ và nguồn dữ liệu được phép.
3. Thiết kế quyền mặc định, hành động nhạy cảm và cơ chế Owner approval.
4. Chọn runtime/adapter và ranh giới sandbox.
5. Xác định task lifecycle, lưu trữ, logging, retry và kiểm thử.
6. Chỉ sau khi được duyệt mới kết nối các thành phần vào giao diện.

Không lấy các quyết định PC1/PC2, NORMAL/CODEX, task capacity, scheduler hoặc bridge trong handoff lịch sử cũ làm thiết kế hiện hành.

## Quy tắc thay đổi repo

- Luôn đọc HEAD, file đích và CI hiện tại trước khi sửa.
- Dùng nhánh riêng; không merge khi CI bắt buộc chưa đạt.
- Phân biệt rõ đã sửa, build, test, merge và deploy.
- Không giả Connected/Running, không tạo dữ liệu demo để thay thế dữ liệu thật.
- Không tự tạo checkpoint/spec mới nếu Owner không yêu cầu.

## Thay đổi UI-only hiện tại

- PR #24: https://github.com/anhvanphongmaster/avp-ai-office/pull/24
- Nhánh: feature/ui-only-agent-reset-20261224
- Cập nhật source UI, native shell, quy trình kiểm tra và tài liệu handoff theo phạm vi UI-only.
- Xác minh CI trên đúng commit đầu nhánh PR trước khi merge hoặc công bố deploy.


## Audit cleanup baseline — 2026-12-24

- Removed frontend Agent movement/work/break state machine; kept all avatar geometry, location, labels and subtle decorative idle animation.
- Removed the five-slot React-only task queue; CEO composer is a temporary draft with proposed Agent/priority fields and disabled submit.
- Task admin now shows a real disconnected/empty state instead of an in-memory queue.
- Agent permission profiles are display-only; trusted runtime enforcement is not present.
- CI uses pnpm v10 with `pnpm install --frozen-lockfile`.
- Detailed audit: `docs/audits/2026-12-24-pre-runtime-cleanup.md`.



## Owner intake routing update — 2026-12-24

- Boss / Owner submits requests directly to CEO / AI Director.
- The Owner Workspace no longer exposes an Agent selector. CEO is the fixed recipient and decides how to coordinate the other 8 Agents.
- Priority remains an Owner-provided task attribute; it does not select or reassign an Agent.
- Current UI remains UI-only/offline: draft content is not persisted or dispatched, and the submit button remains disabled until an authoritative Task Service and runtime connection exist.
- The 9-Agent catalog is unchanged: CEO, Executive & Planning, Research & Data, Content & Education, Media Production, Social & Communications, Web & Technology, Client & Projects, and Quality Assurance.
