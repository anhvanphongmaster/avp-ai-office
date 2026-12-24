# AVP AI OFFICE

AVP AI OFFICE là dự án xây dựng môi trường làm việc AI trên Web và Desktop, với giao diện văn phòng 3D để quan sát và tương tác với các khu vực chức năng.

## Nền tảng

- Frontend: React + TypeScript
- 3D: React Three Fiber
- Desktop: Tauri
- Backend và cơ sở dữ liệu: Supabase + PostgreSQL (các tích hợp thực tế cần được xác minh theo từng giai đoạn)
- Repository: https://github.com/anhvanphongmaster/avp-ai-office
- Web: https://anhvanphongmaster.github.io/avp-ai-office/

## Phạm vi sản phẩm

- Giao diện văn phòng 3D, buồng lái, các phòng chức năng và workstation.
- Giao diện Boss, danh sách khu vực/Agent và các màn hình quản trị, báo cáo, tri thức.
- Task management và các adapter runtime được phát triển, kiểm chứng độc lập với phần trình diễn 3D.
- Các kết nối dịch vụ ngoài chỉ được xem là hoạt động khi có runtime, quyền truy cập và kết quả thực tế được xác minh.

## Trạng thái giao diện

Scene hiện có Boss, sáu avatar Agent, các phòng ban, workstation, buồng lái và khu vực chung. Avatar đang ở trạng thái hiển thị tĩnh. Sự hiện diện của avatar, nhãn hoặc phòng ban không chứng minh có tác vụ đang chạy hay runtime đã kết nối.

Các cơ chế điều phối, di chuyển, Random/Idle, vệ sinh và bàn giao tự động trước đây không còn được xác định là quy chuẩn vận hành trong tài liệu dự án. Mã nguồn còn tồn dư của các cơ chế này cần được phân loại riêng trước khi quyết định gỡ khỏi runtime; không coi trạng thái bị tạm dừng là đã xoá.

## Chất lượng và phát triển

- Ưu tiên kiểm chứng nguyên nhân trước khi sửa lỗi.
- Không tuyên bố build, test hoặc deploy thành công nếu chưa có kết quả tương ứng.
- Không dùng trạng thái mô phỏng để mô tả như runtime AI thật.
- Giữ thay đổi trong đúng phạm vi yêu cầu và kiểm tra các luồng bị ảnh hưởng.

## Backlog giao diện

### Mở rộng không gian làm việc

- Nghiên cứu nút zoom out để mở các cửa sổ Dashboard, Báo cáo và Kho tri thức trên cùng không gian 3D.
- Camera cần có chuyển động chuyển cảnh mượt và có thể trở về góc nhìn văn phòng.
- Đây là backlog thiết kế; chưa mặc định là đã triển khai.

### Dữ liệu và tích hợp

- Trước khi kết nối dữ liệu thật, xác định schema, nguồn dữ liệu, quyền truy cập, trạng thái tải/lỗi/rỗng và cơ chế cập nhật.
- Không dùng dữ liệu demo hoặc trạng thái dựng sẵn để giả làm dữ liệu thật.
