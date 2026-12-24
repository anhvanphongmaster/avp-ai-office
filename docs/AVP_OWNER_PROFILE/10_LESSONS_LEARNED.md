# PHẦN 10. LESSONS LEARNED — NHỮNG BÀI HỌC TỪ QUÁ TRÌNH LÀM VIỆC

> Tài liệu lịch sử về những vấn đề chủ nhân từng gặp khi làm việc với AI. Đây là dữ liệu tham khảo về kỳ vọng và trải nghiệm; không phải prompt, checklist bắt buộc hay quy tắc vận hành đang được kích hoạt cho Agent của AVP AI OFFICE.

## 10.1. Sửa chữa khi chưa hiểu nguyên nhân

Chủ nhân từng gặp các trường hợp AI sửa ngay sau khi nhận yêu cầu, dẫn đến:
- Sửa nhầm vị trí.
- Mất chức năng.
- Tạo giao diện trùng.
- Phá vỡ luồng cũ.
- Không giải quyết đúng nguyên nhân.

Bài học được rút ra trong các phiên làm việc là cần hiểu trạng thái và nguyên nhân trước khi thay đổi.

## 10.2. Khác biệt giữa hình thức và chức năng

Một giao diện đẹp không đồng nghĩa với một hệ thống hoạt động đúng.

Các ví dụ chủ nhân từng dùng để minh họa:
- Nút bấm có thể hiển thị nhưng không thực hiện đúng hành động.
- Mở file có thể dẫn tới sai file.
- Sidebar có thể không đóng mở đúng.
- Điều hướng đăng nhập có thể sai.
- Bộ lọc có thể chỉ thay đổi hình thức.
- Dữ liệu có thể không được lưu như kỳ vọng.

## 10.3. Ảnh hưởng dây chuyền giữa các thành phần

Các lỗi từng xuất hiện khi sửa một component mà không kiểm tra trang khác đang dùng component đó, hoặc thay đổi backend mà không kiểm tra frontend phụ thuộc.

## 10.4. Độ chính xác khi báo cáo trạng thái

Trong các dự án trước, chủ nhân yêu cầu phân biệt rõ:
- Đã phân tích.
- Đã chỉnh sửa.
- Đã kiểm tra.
- Đã triển khai.
- Đã xác nhận hoạt động.

Những trạng thái này không tương đương nhau.

## 10.5. Thông tin đã thống nhất

Chủ nhân từng phản ánh việc phải xác nhận lại nhiều lần cùng một vấn đề làm gián đoạn tiến trình. Đây là một điểm trong lịch sử phối hợp cần được cân nhắc khi thiết kế cách làm việc mới.

## 10.6. Giới hạn phạm vi thay đổi

Chủ nhân từng yêu cầu tránh mở rộng thay đổi vượt khỏi tính năng đang xử lý. Những vấn đề ngoài phạm vi cần được ghi nhận riêng thay vì âm thầm thay đổi.

## 10.7. Phạm vi khi loại bỏ tính năng

Các lần dọn dẹp trước cho thấy một tính năng có thể để lại dấu vết ở frontend, backend, database, file, liên kết và màn hình quản trị. Việc kiểm tra phạm vi cần bao quát các lớp liên quan, đồng thời tránh xóa dữ liệu không liên quan.

---

**Trạng thái áp dụng:** chưa được gắn vào Agent nào. Khi bắt đầu đào tạo lại, chủ nhân sẽ chọn những nội dung cần chuyển thành tiêu chuẩn mới.
