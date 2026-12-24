# AVP AI OFFICE

AVP AI OFFICE là prototype không gian làm việc 3D, kết hợp giao diện điều hành nhiệm vụ và kết nối Codex Desktop. Các avatar trong văn phòng hiện là thành phần trực quan của giao diện, không phải bằng chứng về các tiến trình AI độc lập.

## Các dự án liên quan

- **Anh Văn Phòng (AVP):** thương hiệu nội dung về kỹ năng văn phòng, Excel, công nghệ và AI.
- **LearnExcelwithme:** website học Excel riêng, không dùng chung mã nguồn với AI OFFICE.
- **AI OFFICE:** repository và sản phẩm riêng tại đây.

## Bề mặt sản phẩm hiện tại

- Web và Desktop dùng React + TypeScript.
- Không gian 3D dùng React Three Fiber và Three.js.
- Bản Desktop dùng Tauri.
- Buồng lái hiển thị ba vị trí: Executive & Planning, CEO và Research & Data.
- Khu vực chuyên môn hiển thị sáu nhãn phòng: Quality Assurance, Content & Education, Media Production, Client & Projects, Web & Technology và Social & Communications.
- Bàn Boss nhận nội dung nhiệm vụ. Trên Desktop, nội dung người dùng nhập được gửi trực tiếp cho Codex đã kết nối; AVP không chèn thêm bộ quy tắc vai trò hoặc prompt vận hành Agent.
- Kết nối Codex được thực hiện trong ứng dụng Tauri Desktop. Bản Web không thực thi Codex.
- Hàng đợi hiện lưu trong bộ nhớ cục bộ của WebView, không phải hàng đợi dùng chung giữa nhiều thiết bị.

## Trạng thái runtime

- Avatar phòng ban là mô hình trực quan. Chưa xác minh runtime AI độc lập cho từng vị trí.
- Cơ chế tự di chuyển, đi thăm phòng, nghỉ giải trí, bàn giao tài liệu và vệ sinh tự động cũ đã được loại khỏi mã hiện hành.
- Chế độ Simulation và bộ điều phối tuần tự Agent cũ không còn là chế độ thực thi. Các nhiệm vụ Simulation cũ được chuyển sang lịch sử khi dữ liệu tác vụ được nạp.
- Một số màn hình workstation vẫn là dữ liệu minh hoạ cố định; chân trang màn hình ghi rõ DEMO DATA.
- Các số liệu báo cáo và kho tri thức chưa đại diện cho dữ liệu runtime đa Agent thực tế.

## Công nghệ

- Frontend: React, TypeScript, Vite.
- 3D: React Three Fiber, Drei, Three.js.
- Desktop shell: Tauri và Rust.
- Build/deploy: GitHub Actions và GitHub Pages.

## Repository

- Repository: https://github.com/anhvanphongmaster/avp-ai-office
- Website: https://anhvanphongmaster.github.io/avp-ai-office/
- Handoff: [docs/PROJECT-HANDOFF.md](docs/PROJECT-HANDOFF.md)
- Owner knowledge: [docs/AVP_OWNER_PROFILE/MASTER_PROFILE.md](docs/AVP_OWNER_PROFILE/MASTER_PROFILE.md)
