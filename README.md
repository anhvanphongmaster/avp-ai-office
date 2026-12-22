# AVP AI OFFICE

AI OFFICE là dự án dài hạn nhằm xây dựng một hệ thống điều phối công việc AI cho hệ sinh thái Anh Văn Phòng (AVP). Người dùng giữ vai trò CEO; AI Director tiếp nhận yêu cầu, chia việc cho các phòng ban AI, theo dõi tiến độ và báo cáo kết quả. Văn phòng 3D là nơi quan sát và tương tác với công việc đang diễn ra.

## Bối cảnh

- **Anh Văn Phòng (AVP):** thương hiệu nội dung của người sáng lập, hiện có kênh TikTok khoảng 32.000 người theo dõi. Các chủ đề gồm kỹ năng văn phòng, Excel, khoa học và công nghệ, AI, lịch sử, tâm lý, kinh tế và câu chuyện con người.
- **LearnExcelwithme:** website học Excel độc lập, tập trung vào Excel, Power Query, hàm, bài tập và xử lý dữ liệu. Đây là dự án riêng; chưa gộp mã nguồn vào AI OFFICE.
- **Công việc chuyên môn:** người sáng lập làm IPQC trong sản xuất. Đây là bối cảnh cá nhân để AI hiểu khi trả lời câu hỏi; IPQC chưa được xác định là phòng ban hay chức năng của AI OFFICE.

## Mục tiêu sản phẩm

AI OFFICE hướng tới các phòng ban có thể mở rộng, ban đầu gồm Content, Media Production, Social Media và Customer Relations. Ngoài bốn phòng ban, văn phòng có một khu vực chung là Sảnh giải trí. Khi nhân viên AI được triển khai, quy tắc dự kiến là nhân viên đang rảnh có thể ghé sảnh nghỉ ngơi hoặc vui chơi. Hệ thống cần hỗ trợ công việc thật, lưu trạng thái và lịch sử hoạt động, có phân quyền và bước phê duyệt. Giao diện văn phòng 3D cần cho biết nhân viên AI nào đang làm gì và cho phép xem chi tiết công việc.

Các tích hợp dự kiến gồm ElevenLabs, TikTok, YouTube, email và về sau Facebook, Zalo. Mỗi tích hợp cần dùng API hoặc phương thức được dịch vụ cho phép. Các việc AI không thể thực hiện trực tiếp, như quay cảnh vật lý, cần được chuyển thành kịch bản và hướng dẫn để người dùng thực hiện.

## Kiến trúc đã chốt

- Repository riêng: `avp-ai-office`
- Nền tảng: Web + Desktop, ưu tiên trải nghiệm Desktop
- Frontend: React + TypeScript
- 3D: React Three Fiber
- Backend và cơ sở dữ liệu: Supabase + PostgreSQL
- Desktop: Tauri
- Có phân quyền và phê duyệt; có thể mở rộng phòng ban và nhân viên

## Nguyên tắc làm việc

1. Làm theo từng giai đoạn, với tiêu chí bàn giao rõ ràng.
2. Ưu tiên sản phẩm thực tế, giao diện chỉn chu và có bản sắc.
3. Không tự ý xóa chức năng đang hoạt động.
4. Khi có lỗi, phân tích nguyên nhân trước khi sửa.
5. Chỉ báo hoàn thành sau khi đã kiểm thử phần việc liên quan.
6. Phản biện khi yêu cầu hoặc kiến trúc có vấn đề, đồng thời nêu lý do và phương án.
7. Email trả lời cần được người dùng duyệt trước khi gửi. Các hành động bên ngoài khác sẽ có quy tắc phê duyệt rõ ràng trước khi tự động hóa.

## Trạng thái hiện tại

- Scene 3D hiện có Boss, sáu Agent, sáu phòng ban, workstation, buồng lái, quả địa cầu và khu giải trí.
- Bộ điều khiển di chuyển đang dùng chung cho các chế độ Simulation, Local và Codex; chế độ chỉ quyết định nơi xử lý lệnh, không quyết định hoạt ảnh Agent.
- Đã thêm A* trên bản đồ vật cản 2D tĩnh, tốc độ Agent 0,93 đơn vị/giây (1,5 lần mức cũ), sáu tuyến giải trí khác nhau và nhật ký lỗi khi không tìm được đường.
- Đã thêm state machine vệ sinh tuần tự với một máy hút bụi, điểm nhận/trả máy và các điểm vệ sinh cho cockpit, phòng ban, hành lang, khu giải trí.
- Simulation xử lý từng chặng tuần tự; chỉ đánh dấu chạy khi Agent tới workstation và hoàn tất 3 giây chờ. Codex được gửi sau tín hiệu workstation-ready và cập nhật theo sự kiện runtime.
- **Local runtime chưa có adapter trong Tauri.** Nhiệm vụ Local hiện chỉ được lưu ở trạng thái chờ; chưa thực thi lệnh Local thật.
- Bản đồ tránh vật cản được khai báo thủ công từ scene 3D, chưa tự sinh từ mọi mesh. Cần audit trực quan để xác nhận Agent không xuyên kính, tường, block và nội thất.
- Các điểm vệ sinh hiện là waypoint mô phỏng, chưa chứng minh được quét phủ toàn bộ diện tích sàn.
- Build/deploy thành công được theo dõi qua GitHub Actions; build xanh không thay thế kiểm thử hành vi trên scene thực tế.

## Bước tiếp theo

1. Kiểm thử trực quan toàn bộ tuyến A* và hiệu chỉnh bản đồ vật cản.
2. Kiểm thử ưu tiên, hủy, nhiều nhiệm vụ, vệ sinh bị gián đoạn và luân phiên sáu Agent.
3. Bổ sung Local runtime adapter sau khi xác định engine/CLI hoặc dịch vụ Local cần gọi.
4. Audit coverage cho các tuyến vệ sinh và chuyển động ở tất cả khu vực.

## Quy chuẩn vận hành Agent

Tài liệu chuẩn đã được duyệt: [docs/AGENT-BEHAVIOR-SPEC.md](docs/AGENT-BEHAVIOR-SPEC.md). Mọi thay đổi về điều phối, chuyển động, Random/Idle và Cleaning phải tuân thủ tài liệu này và được audit theo mã tiêu chí.

## Bước tiếp theo

Bắt đầu lại khâu thiết kế không gian và phong cách hình ảnh trước khi dựng scene 3D. Toolchain Desktop (Rust/Cargo và các thành phần Windows cần thiết) cũng cần được cài trước khi chạy ứng dụng Tauri native.

## Backlog / Pending — Mở rộng không gian làm việc

**Trạng thái: PENDING — chỉ ghi nhận yêu cầu, chưa triển khai và chưa kết nối dữ liệu thật.**

### Nút mở rộng không gian (Zoom Out Workspace)

- Bổ sung một nút điều khiển riêng trên giao diện văn phòng 3D.
- Khi nhấn, camera thực hiện chuyển động **zoom out / kéo góc nhìn lùi ra xa** bằng animation mượt, dựa trên cơ chế chuyển cảnh đang dùng khi người dùng chọn một AI/phòng ban. Không phải phóng to trình duyệt, không phải scale toàn bộ giao diện và không phải chỉ ẩn/hiện sidebar.
- Sau chuyển động zoom out, các cửa sổ chức năng xuất hiện nổi trên không gian làm việc, dự kiến gồm:
  - Dashboard / Tổng quan
  - Báo cáo
  - Kho tri thức
  - Các cửa sổ chức năng khác sẽ xác định ở giai đoạn thiết kế.
- Các cửa sổ phải có bố cục rõ ràng, không chồng chữ hoặc che lấp nhau; vẫn giữ được cảm giác đang ở trong cùng một văn phòng 3D.
- Có thao tác đóng/thu các cửa sổ và đưa camera trở về góc nhìn văn phòng ban đầu bằng animation ngược.
- Đây là lớp điều hướng và trình bày trên cùng một không gian 3D; không tạo một trang web tách rời cho từng cửa sổ.

### Quy tắc dữ liệu và tích hợp

- **Chưa kết nối dữ liệu thật ở giai đoạn hiện tại.** Các cửa sổ chỉ được triển khai khi có yêu cầu làm việc thực tế.
- Khi triển khai thật, từng cửa sổ phải lấy dữ liệu từ đúng nguồn/backend tương ứng; không dùng số liệu giả, dữ liệu demo hoặc trạng thái dựng sẵn để giả làm dữ liệu thật.
- Trước khi kết nối, cần xác định schema, nguồn dữ liệu, quyền truy cập, trạng thái tải/lỗi/rỗng và cơ chế cập nhật.
- Giữ nguyên chức năng văn phòng 3D, lựa chọn AI/phòng ban và trạng thái camera hiện có; không làm hỏng luồng tương tác hiện tại.

