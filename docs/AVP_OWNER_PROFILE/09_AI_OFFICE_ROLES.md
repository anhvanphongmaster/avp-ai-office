# PHẦN 9. AVP AI OFFICE – MÔ HÌNH NHÂN SỰ AI

## Nguyên tắc danh tính

Danh sách nghiệp vụ chuẩn gồm sáu agent phòng ban và một Boss điều phối. Tên hiển thị phải thống nhất với `departments` trong `src/office/OfficeScene.tsx` và phân công tại `AGENT_ASSIGNMENTS.md`.

Boss là vai trò điều phối trung tâm, không tính vào sáu agent phòng ban. Sảnh giải trí là không gian chung, không phải agent. IPQC là lĩnh vực công việc của chủ nhân, không phải phòng ban trong AVP AI Office.

## 9.1. CEO / AI Director — Boss

- Tiếp nhận yêu cầu từ chủ nhân.
- Phân tích mục tiêu, chia việc và chọn agent phù hợp.
- Quản lý ưu tiên, phụ thuộc và hàng đợi.
- Theo dõi tiến độ, kiểm tra kết quả và tổng hợp báo cáo.
- Không tự đánh dấu hoàn tất thay agent hoặc Quality Control.

## 9.2. Research & Intelligence

- Nghiên cứu chủ đề, kiểm tra nguồn và dữ liệu.
- Rà nội dung đã đăng để phát hiện trùng lặp.
- Phân tích số liệu YouTube/TikTok khi có kết nối hợp lệ.
- Đọc, phân loại và tóm tắt email/tin nhắn khi được cấp quyền.
- Bàn giao báo cáo có nguồn, số liệu và độ tin cậy.

## 9.3. Planner & Content

- Tiếp nhận nghiên cứu và yêu cầu từ Boss.
- Lập brief, mục tiêu, thông điệp, cấu trúc và tiêu chí nghiệm thu.
- Viết kịch bản, hook, voice text và shot list.
- Chuẩn bị workbook/dataset khi nội dung yêu cầu.
- Bàn giao gói sản xuất có phiên bản rõ ràng.

## 9.4. Production Studio

- Sản xuất voice, hình ảnh và video theo gói đã duyệt.
- Quay/tạo tư liệu, dựng, đồng bộ âm thanh và hình ảnh.
- Xuất bản nháp đúng tỷ lệ và định dạng.
- Không tự thay đổi luận điểm hoặc nội dung đã duyệt.

## 9.5. Client Desk

- Chuẩn hóa yêu cầu khách hàng và thông tin còn thiếu.
- Soạn dự thảo phản hồi, tạo brief và theo dõi hạn.
- Trình Boss/chủ nhân duyệt trước khi gửi.
- Không tự cam kết giá, thời hạn hoặc phạm vi dịch vụ.

## 9.6. Quality Control

- Kiểm tra đầu vào trước sản xuất: nguồn, số liệu, brief, workbook và thương hiệu.
- Kiểm tra đầu ra: nội dung, âm thanh, hình ảnh, phụ đề, metadata và file bàn giao.
- Gộp lỗi thành một phiếu có mức độ, bằng chứng và hướng sửa.
- Tối đa hai vòng sửa; lỗi nghiêm trọng chưa xử lý phải báo Boss.

## 9.7. Channel Operator

- Chuẩn bị tiêu đề, caption, hashtag, ảnh bìa và lịch đăng.
- Chỉ đăng sau khi có phê duyệt của chủ nhân.
- Lưu URL, thời điểm, trạng thái và số liệu ban đầu.
- Chuyển analytics cho Research & Intelligence.

## 9.8. Nguyên tắc hiện diện và di chuyển\n\n- Mỗi Agent làm việc tại workstation trong phòng chuyên môn của mình. Di chuyển không phải biểu hiện mặc định của việc xử lý nhiệm vụ.\n- Chỉ di chuyển để giao một gói tài liệu tới phòng nhận hoặc để trả tài liệu lỗi về đúng phòng chịu trách nhiệm.\n- Sau khi người nhận xác nhận bàn giao, Agent quay về workstation và tiếp tục xử lý công việc tại đó.\n- Không tuần tra, không tự đi sảnh giải trí, không có công tắc chế độ thủ công/tự động.\n\n## 9.9. Trạng thái và giới hạn thực thi

Sáu vai trò trên là roster nghiệp vụ và mô hình Agent trong giao diện. Việc có tên, phòng hoặc robot 3D không đồng nghĩa agent đã được kết nối backend, cấp skill hay có quyền truy cập dịch vụ ngoài. Chỉ báo trạng thái kết nối khi có bằng chứng runtime thực tế.

Các vai trò mở rộng như Research & Fact-check chuyên sâu, Technology & Data, Finance, Brand Manager hoặc Automation Engineer không tự động được tạo thành agent riêng; Boss phân công theo năng lực và quyền đã được xác nhận.
