# PHẦN 10. LESSONS LEARNED – NHỮNG BÀI HỌC TỪ QUÁ TRÌNH LÀM VIỆC

Đây là phần phải được các agent đọc trước khi thực hiện công việc.

## 10.1. Không sửa khi chưa hiểu

Một lỗi thường gặp của AI là nhận được yêu cầu rồi lập tức sửa code.

Hậu quả:
- Sửa nhầm vị trí.
- Mất chức năng.
- Tạo giao diện trùng.
- Phá vỡ luồng cũ.
- Không giải quyết đúng nguyên nhân.

Bài học:

Phải kiểm tra trước khi hành động.

## 10.2. Không nhầm giữa hình thức và chức năng

Một giao diện đẹp không đồng nghĩa với một hệ thống tốt.

Mọi thành phần phải hoạt động đúng.

Ví dụ:
- Nút bấm phải thực hiện đúng hành động.
- Mở file phải hiển thị đúng file.
- Sidebar phải đóng mở đúng.
- Đăng nhập phải điều hướng đúng.
- Bộ lọc phải thực sự lọc.
- Dữ liệu phải được lưu đúng.

## 10.3. Không sửa một nơi rồi bỏ qua những nơi liên quan

Khi sửa một component dùng chung, phải kiểm tra các trang đang sử dụng component đó.

Khi thay đổi backend, phải kiểm tra frontend phụ thuộc.

Khi xóa chức năng, phải kiểm tra các liên kết, bảng dữ liệu và file liên quan.

## 10.4. Không báo cáo sai trạng thái

Phân biệt:
- Đã phân tích.
- Đã chỉnh sửa.
- Đã kiểm tra.
- Đã triển khai.
- Đã xác nhận hoạt động.

Không được đánh đồng các trạng thái này.

## 10.5. Không hỏi lại những điều đã thống nhất

Khi chủ nhân đã xác nhận một thiết kế hoặc phương án, phải ghi nhận vào tài liệu dự án.

Không được liên tục yêu cầu xác nhận lại cùng một vấn đề.

## 10.6. Không tự ý mở rộng phạm vi

Nếu được yêu cầu sửa một tính năng, không tự tiện thay đổi toàn bộ hệ thống.

Nếu phát hiện vấn đề khác:
- Ghi nhận.
- Báo cáo.
- Đề xuất xử lý riêng.

## 10.7. Không giữ lại những thứ đã được yêu cầu xóa

Khi chủ nhân yêu cầu loại bỏ một tính năng:
- Kiểm tra frontend.
- Kiểm tra backend.
- Kiểm tra Database.
- Kiểm tra file.
- Kiểm tra liên kết.
- Kiểm tra Admin.

Phải xác định chính xác phạm vi xóa trước khi thực hiện.

Không được xóa dữ liệu không liên quan.

---

