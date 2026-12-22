# Cài đặt ghép đôi AVP AI OFFICE Web ↔ Desktop (Windows)

Tài liệu này mô tả cách ghép đôi một trình duyệt AVP Web với từng Desktop bằng mã dùng một lần. Lặp lại quy trình riêng cho Tuấn PC2 và Doãn PC1.

## Điều kiện

- Cài và đăng nhập Tailscale trên cả hai Desktop và thiết bị mở trình duyệt; tất cả ở cùng một tailnet.
- Tailnet đã bật HTTPS certificates / MagicDNS.
- Cài bản AVP AI OFFICE Desktop có loopback bridge. Bridge lắng nghe riêng trên `127.0.0.1:39741`.
- Mở AVP Web tại `https://anhvanphongmaster.github.io/avp-ai-office/`.
- Không bật Tailscale Funnel, không mở port router/firewall công khai.

## Cấu hình trên từng Windows Desktop

Mở PowerShell (không cần quyền Administrator cho reverse proxy port) và chạy:

```powershell
tailscale serve --bg 39741
tailscale serve status
```

Lệnh Serve tạo HTTPS endpoint chỉ truy cập được trong tailnet và proxy về loopback bridge. Lấy hostname `*.ts.net` từ kết quả, ví dụ `pc2.tailnet-name.ts.net`.

Ghim hostname cho bridge (chỉ nhập hostname, không có `https://` hoặc dấu `/`):

```powershell
setx AVP_TAILSCALE_SERVE_HOST "pc2.tailnet-name.ts.net"
```

Thay hostname bằng đúng hostname của máy hiện tại. Đóng hoàn toàn AVP AI OFFICE Desktop rồi mở lại để app nhận biến môi trường mới. Lặp lại trên máy còn lại với hostname riêng.

Kiểm tra trạng thái Serve bằng:

```powershell
tailscale serve status
```

Không dùng `tailscale funnel`. Serve là private tailnet; Funnel sẽ làm lộ dịch vụ ra Internet và không được dùng cho AVP.

## Ghép đôi từng Desktop

1. Trên Desktop đích, mở AVP AI OFFICE → Admin → Settings / Runtime Connection.
2. Bấm **TẠO MÃ GHÉP ĐÔI**. Mã gồm 6 chữ số, chỉ dùng một lần và hết hạn sau 90 giây.
3. Trên AVP Web, mở cùng trang Settings → Ghép đôi hai Desktop.
4. Ở đúng máy tương ứng, nhập HTTPS hostname từ Tailscale Serve và mã 6 chữ số. Bấm **GHÉP ĐÔI MÁY NÀY**.
5. Quay lại Desktop đích. Khi yêu cầu xuất hiện, kiểm tra tên thiết bị rồi bấm **CHẤP THUẬN**. Không chấp thuận yêu cầu lạ.
6. Web tự nhận token phiên, gửi xác nhận hoàn tất và chỉ giữ token trong sessionStorage của tab/phiên trình duyệt. Không copy token hoặc gửi token qua chat.
7. Lặp lại toàn bộ các bước cho Desktop còn lại.

Sau khi ghép đôi đủ hai máy, bấm **KIỂM TRA KẾT NỐI CẢ HAI MÁY**. Kết quả ONLINE chỉ xác nhận heartbeat đã xác thực, không đồng nghĩa Web đã gửi được task Codex.

## Khắc phục lỗi

- `HOST_PIN_NOT_CONFIGURED`: chưa đặt `AVP_TAILSCALE_SERVE_HOST` hoặc chưa khởi động lại Desktop.
- `HOST_NOT_ALLOWED`: hostname nhập trong Web không khớp hostname đã ghim trong biến môi trường.
- `ORIGIN_NOT_ALLOWED`: chỉ dùng đúng AVP Web Pages chính thức, không dùng localhost hoặc preview domain.
- Không thấy yêu cầu phê duyệt: kiểm tra Tailscale đang online trên cả hai thiết bị, Serve status, mã còn hạn và app Desktop đang mở.
- Mã hết hạn: tạo mã mới trên Desktop rồi gửi lại yêu cầu.
- Máy offline: không được tự chuyển máy. Kiểm tra Desktop/Bridge/Tailscale trước; mọi failover vẫn cần xác nhận của người dùng.

## Giới hạn hiện tại

Luồng này chỉ ghép đôi thiết bị và xác minh heartbeat. Remote task API, Web → Codex dispatch, shared task leases/fencing và failover thực tế chưa được triển khai/xác minh. Không gửi task Codex từ Web cho đến khi các lớp đó hoàn tất và qua kiểm thử.
