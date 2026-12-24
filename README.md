# AVP AI OFFICE

AVP AI OFFICE là giao diện không gian làm việc Web/Desktop với văn phòng 3D, các khu vực chức năng và bảng điều khiển quản trị.

## Nền tảng

- Frontend: React + TypeScript
- 3D: React Three Fiber
- Desktop: Tauri (vỏ ứng dụng; không đăng ký lệnh thực thi Agent)
- Web: GitHub Pages
- Repository: https://github.com/anhvanphongmaster/avp-ai-office
- Web: https://anhvanphongmaster.github.io/avp-ai-office/

## Phạm vi đang giữ

- Không gian văn phòng 3D, buồng lái, phòng ban, avatar và nhãn Agent.
- Điều khiển camera, chọn Agent/phòng, workstation và các màn hình máy tính.
- Giao diện Boss, danh sách Agent, menu đào tạo, quy trình, quản lý nhiệm vụ, báo cáo và kho tri thức.
- Ô nhập yêu cầu chỉ là bản nháp tạm trong giao diện; không lưu bền vững, không gửi tới Agent và không có nút thực thi đang hoạt động.

## Trạng thái thực tế

- Đây là **UI-only workspace**. Agent là hồ sơ/đại diện trực quan, chưa được đào tạo, chưa có prompt vận hành và không có tiến trình tự chủ.
- Avatar chỉ có chuyển động trang trí rất nhẹ tại vị trí gốc. Không còn state machine công việc, điều phối, lập lịch, phân công, tuần tra, di chuyển theo nhiệm vụ, nghỉ, handoff hoặc mô phỏng công việc.
- Mọi số liệu nhiệm vụ, log, kết quả và báo cáo chưa có nguồn đều hiển thị rỗng/“—”; không dùng dữ liệu mẫu để giả làm hoạt động thật.
- Native Tauri shell không còn Codex Bridge, Task Store hoặc command handler cho tạo/chạy/ưu tiên/hủy nhiệm vụ. Task Store source đã được gỡ; dữ liệu snapshot cũ trên máy người dùng không bị xóa tự động.
- Chưa kết nối runtime AI, Codex, Supabase hay nguồn dữ liệu nghiệp vụ. Sự hiện diện của Agent, nhãn hoặc phòng ban không chứng minh có runtime đang hoạt động.


## Ranh giới chuẩn bị kết nối runtime

- `agentCatalog.ts` chỉ là danh mục hồ sơ hiển thị; không phải Agent registry/runtime.
- `AgentSystem.tsx` chỉ render avatar và hiệu ứng idle trang trí.
- CEO composer giữ bản nháp cùng Agent/priority dự kiến trong React state; không lưu bền vững, không gửi đi. Nút gửi bị khóa cho tới khi Task Service thật được triển khai.
- Hồ sơ quyền trong `agentPermissions.ts` chỉ dùng để hiển thị. Runtime tin cậy phải tự xác thực và thực thi chính sách; không tin dữ liệu quyền từ trình duyệt.
- CI và GitHub Pages dùng `pnpm install --frozen-lockfile` theo lockfile đã commit.
- Báo cáo kiểm tra: `docs/audits/2026-12-24-pre-runtime-cleanup.md`.

## Hướng phát triển tiếp

Đào tạo lại Agent là giai đoạn riêng. Trước khi triển khai, cần chốt vai trò, phạm vi nhiệm vụ, prompt, công cụ, quyền hạn, cơ chế phê duyệt và runtime cho từng Agent. Không tái sử dụng quy tắc vận hành cũ hoặc bật thực thi chỉ từ giao diện hiện tại.

## Chất lượng và phát triển

- Kiểm chứng nguyên nhân trước khi sửa.
- Không tuyên bố build, test hoặc deploy nếu chưa có kết quả tương ứng.
- Không hiển thị trạng thái “Connected”, “Running” hay kết quả hoàn thành khi chưa có nguồn xác nhận.
- Giữ thay đổi trong đúng phạm vi yêu cầu; không tự tạo checkpoint hoặc tài liệu kiến trúc mới.

## Backlog giao diện

- Xem xét mở rộng Dashboard, Báo cáo và Kho tri thức trên cùng không gian 3D.
- Hoàn thiện chuyển cảnh camera và trạng thái rỗng của các màn hình.
- Các mục trên là backlog thiết kế, chưa mặc định đã triển khai.
