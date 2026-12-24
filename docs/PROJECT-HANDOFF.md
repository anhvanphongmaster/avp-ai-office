# AVP AI OFFICE — Project Handoff

**Repository:** https://github.com/anhvanphongmaster/avp-ai-office  
**Production:** https://anhvanphongmaster.github.io/avp-ai-office/  
**Default branch:** `main`

## Product snapshot

AVP AI OFFICE là giao diện văn phòng 3D có bàn Boss, buồng lái, sáu khu vực chuyên môn và các màn hình workstation. Frontend dùng React + TypeScript + Vite; 3D dùng React Three Fiber/Three.js; Desktop shell dùng Tauri/Rust.

### Thành phần trực quan

- Buồng lái: Executive & Planning, CEO, Research & Data.
- Sáu khu vực chuyên môn: Quality Assurance, Content & Education, Media Production, Client & Projects, Web & Technology, Social & Communications.
- Các tên trên là nhãn/vị trí giao diện. Chúng không xác nhận rằng mỗi avatar có một AI runtime hoặc tiến trình độc lập.

## Runtime hiện hành

- Luồng tạo nhiệm vụ trên Desktop gửi nguyên văn nội dung người dùng nhập tới Codex đã kết nối.
- AVP không thêm prompt điều phối, mô tả vai trò, checklist QA, quy tắc chuyển động hay quy trình bàn giao vào nội dung nhiệm vụ.
- Bản Web không thực thi Codex; kết nối Codex nằm trong Tauri Desktop.
- Hàng đợi nhiệm vụ được lưu cục bộ trong WebView. Đây chưa phải hàng đợi có trạng thái dùng chung giữa thiết bị.
- Chưa xác minh khả năng chạy đồng thời nhiều AI Agent độc lập.

## Nội dung đã loại khỏi mã hiện hành

- Bộ tài liệu phân vai, quy trình đọc tài liệu và quy tắc vận hành Agent.
- Prompt vận hành được ghép thêm vào mỗi yêu cầu Codex.
- Bộ điều phối Simulation/Agent, phân công Agent theo từ khoá, workflow tuần tự và bộ nhớ Agent giả lập.
- State machine di chuyển, A* routing, đi nghỉ, thăm phòng, handoff và cleaning.
- Giao diện Training Agent, workflow mẫu và bảng Live Operations giả lập.

Dữ liệu nhiệm vụ Simulation/Local cũ được chuyển thành mục lịch sử khi được nạp; không tiếp tục được đưa vào hàng đợi chạy.

## Màn hình minh hoạ còn tồn tại

- Các màn hình workstation mở từ ba avatar buồng lái vẫn có số liệu và hoạt động mẫu cố định; chân trang ghi DEMO DATA.
- Một số mục Reports/Knowledge là giao diện chờ tích hợp nguồn dữ liệu.
- Các nhãn Agent trong chế độ menu có thể bị ẩn để giảm nhiễu giao diện; đây là trạng thái trình bày, không phải runtime bị tắt.

## Điểm vào mã nguồn

- `src/App.tsx`: giao diện chính, hàng đợi nhiệm vụ và kết nối Codex.
- `src/office/OfficeScene.tsx`: scene 3D, phòng và avatar trực quan.
- `src/styles.css`: giao diện và các trạng thái hiển thị.
- `src-tauri/`: lớp Desktop/Tauri và mã Rust.
- `docs/AVP_OWNER_PROFILE/`: thông tin nền về chủ nhân và dự án.

## Lịch sử

Các thay đổi trước đây vẫn có trong Git commit history. Thư mục checkpoints và bộ tài liệu quy tắc Agent đã được chủ nhân yêu cầu xoá khỏi cây hiện hành.
