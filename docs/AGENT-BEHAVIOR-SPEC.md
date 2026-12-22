# AVP AI OFFICE — QUY CHUẨN VẬN HÀNH AGENT

**Phiên bản:** 1.0  
**Trạng thái:** Đã duyệt yêu cầu — đang triển khai  
**Phạm vi:** 6 Agent trong văn phòng 3D

Tài liệu này là nguồn chuẩn để triển khai, kiểm thử và audit hành vi Agent. Khi mã nguồn thay đổi, phải cập nhật tiêu chí tương ứng; không được tự ý diễn giải khác đi.

## 1. Nguyên tắc nền tảng

1. Sáu Agent hoạt động độc lập, có lịch di chuyển và hành vi riêng.
2. Agent tuyệt đối không đi xuyên tường, kính, sàn, bàn, ghế, máy tính, đồ nội thất, block hoặc vật cản bất kỳ.
3. Chỉ cho phép Agent đi xuyên qua Agent khác.
4. Không teleport. Mọi chuyển động phải liên tục, có đường đi hợp lệ.
5. Tốc độ di chuyển mục tiêu bằng **1,5 lần tốc độ nền hiện tại**.
6. Được phép điều chỉnh điểm đứng và waypoint để bảo đảm không va chạm; không tự ý thay đổi kiến trúc, camera, kích thước phòng hoặc bố cục nội thất ngoài phạm vi được duyệt.
7. Nếu không tìm được đường đi hợp lệ, Agent phải dừng và ghi nhận lỗi điều hướng; không được bỏ qua vật cản.

## 2. Định tuyến và vị trí

- Thiết kế lại tuyến đi cho cả sáu Agent, bao gồm phòng ban, hành lang, buồng lái, quả địa cầu và khu giải trí.
- Chọn đường ngắn nhất trong các tuyến **hợp lệ và không va chạm**.
- Tính đường từ vị trí thực tế hiện tại đến đích; không dùng đường thẳng xuyên vật cản.
- Điểm đứng tại workstation phải ở phía ngoài bàn, không bị bàn hoặc block che khuất thân Agent.
- Các waypoint phải nằm trên vùng sàn có thể đi được; không đặt waypoint bên trong tường, đồ vật hoặc ngoài mặt bằng.
- Agent có thể đi xuyên qua Agent khác; không cần né Agent khác như né vật cản tĩnh.

### Thời gian dừng tại điểm đến

| Điểm đến | Thời gian |
|---|---:|
| Máy tính / workstation | 3 giây |
| Phòng hoặc điểm ghé thăm | 3 giây |
| Quả địa cầu | 3 giây |
| Điểm vệ sinh | 3 giây |
| Điểm dừng trong khu giải trí | 20 giây |

## 3. Di chuyển và thực thi lệnh là hai hệ thống riêng

- Agent có thể đi lại giữa các phòng ban, hành lang và khu giải trí để tạo hoạt động tự nhiên; không bắt buộc phải đúng phòng chuyên môn mới được di chuyển.
- Chuyển động của Agent **không đồng nghĩa** với việc thực thi nhiệm vụ.
- Máy tính/workstation là nơi ghi nhận và thể hiện trạng thái đang chạy lệnh.
- Trạng thái nhiệm vụ được quản lý độc lập với vị trí Agent. Agent đi dạo không làm nhiệm vụ tự hoàn thành, thất bại hoặc bị hủy.
- Random/Idle/Cleaning không được tự tạo lệnh, thay đổi hàng đợi hoặc giả lập kết quả thực thi.

## 4. Hàng đợi và vòng đời nhiệm vụ

1. Nhiệm vụ mới được thêm vào hàng đợi theo thứ tự.
2. Agent đang thực hiện nhiệm vụ phải hoàn thành nhiệm vụ hiện tại trước khi nhận nhiệm vụ thông thường tiếp theo.
3. Khi hoàn thành, Agent trở về workstation, dừng 3 giây, kiểm tra hàng đợi.
4. Agent sẵn sàng trước được triển khai trước; không cần chờ cả sáu Agent.
5. Khi không còn nhiệm vụ được giao, Agent chuyển sang hành vi giải trí/di chuyển tự do.
6. Một Agent chỉ có một trạng thái điều khiển chuyển động chính tại một thời điểm; không để nhiều vòng lặp cùng điều khiển Agent.

## 5. Ưu tiên và checkpoint

- Kiểm tra tín hiệu ưu tiên tại checkpoint sau mỗi chặng công việc, trước khi bắt đầu chặng kế tiếp.
- Khi Agent liên quan nhận tín hiệu ưu tiên tại checkpoint: lưu checkpoint, kết thúc chặng an toàn hiện tại, quay về workstation, dừng 3 giây rồi nhận nhiệm vụ ưu tiên.
- Không yêu cầu các Agent không liên quan đồng loạt quay về máy tính.
- Checkpoint phải lưu tối thiểu: nhiệm vụ đang làm, chặng đã hoàn tất, chặng tiếp theo và dữ liệu/đường dẫn đầu ra đã có.
- Không được tuyên bố đã lưu checkpoint thực tế nếu chỉ có tiến độ mô phỏng.

## 6. Hủy nhiệm vụ

- Khi nhiệm vụ đang làm bị hủy, Agent dừng nhiệm vụ đó, hủy tuyến/chuyển động gắn với nhiệm vụ, quay về workstation và dừng 3 giây.
- Sau đó nhận nhiệm vụ hợp lệ có thứ tự tiếp theo.
- Nhiệm vụ đã hủy không được tiếp tục chạy hoặc tự khôi phục.
- Hủy một nhiệm vụ không được vô tình xóa trạng thái của nhiệm vụ khác.

## 7. Random Behavior / Idle Mode

- Mỗi Agent có bộ chọn hành vi, tuyến đường, thời điểm xuất phát và thời gian dừng riêng.
- Hành vi có thể gồm: ghé phòng ban, đi hành lang, ghé workstation, đi dạo, nghỉ tại khu giải trí hoặc quan sát một điểm.
- Không để sáu Agent chạy cùng một chuỗi, cùng thời điểm hoặc cùng hướng một cách máy móc.
- Mỗi Agent có tuyến giải trí riêng; dừng 20 giây tại từng điểm rồi tiếp tục vòng tuyến.
- Random phải có trọng số và ghi nhớ hành vi gần nhất để tránh đổi hướng liên tục hoặc lặp một hành vi vô nghĩa.
- Random chỉ quyết định hành vi di chuyển; không quyết định trạng thái chạy lệnh.
- Khi nhiệm vụ/ưu tiên/hủy nhiệm vụ yêu cầu thay đổi trạng thái, hành vi random phải nhường quyền điều khiển.

## 8. Cleaning Mode / Vệ sinh tuần tự

### Điều kiện kích hoạt
Kích hoạt khi toàn bộ nhiệm vụ đã bị hủy và không còn nhiệm vụ đang hoạt động. Không kích hoạt chỉ vì hàng đợi tạm thời trống sau khi nhiệm vụ hoàn thành.

### Một lượt vệ sinh
1. Sáu Agent vệ sinh lần lượt; tại một thời điểm chỉ một Agent được giữ máy hút bụi.
2. Agent đến lượt đi đến quả địa cầu, dừng 3 giây; sau đó máy hút bụi mới xuất hiện và được nhận.
3. Vệ sinh theo thứ tự: buồng lái → sáu phòng ban → hành lang → khu giải trí.
4. Mỗi khu vực phải có các điểm/quỹ đạo vệ sinh thực tế; chỉ đi ngang qua không được tính là đã vệ sinh.
5. Kết thúc, Agent quay về quả địa cầu, dừng 3 giây, trả máy hút bụi; máy hút bụi biến mất.
6. Agent chuyển sang khu giải trí. Chỉ sau khi máy hút bụi đã được trả, Agent tiếp theo mới được bắt đầu lượt.
7. Agent chưa đến lượt tiếp tục di chuyển trong khu giải trí bằng tuyến riêng và dừng 20 giây tại mỗi điểm.

### Gián đoạn bởi nhiệm vụ mới
- Dừng chu kỳ vệ sinh.
- Agent đang cầm máy hút bụi phải quay về quả địa cầu, dừng 3 giây và trả máy trước khi về workstation.
- Sau đó Agent về workstation, dừng 3 giây; Agent nào sẵn sàng trước được nhận nhiệm vụ trước.
- Lượt vệ sinh bị gián đoạn tính là chưa hoàn thành. Khi chu kỳ vệ sinh được kích hoạt lại, Agent đó làm lại từ đầu.
- Không tạo nhiệm vụ giả để duy trì chu kỳ vệ sinh.

### Lặp chu kỳ
Sau khi cả sáu Agent hoàn thành lượt, bắt đầu lại chu kỳ từ Agent đầu tiên bằng state machine nội bộ.

## 9. Random không được phá vỡ quy tắc

Random không được: xuyên vật cản, teleport, tự tạo nhiệm vụ, thay đổi trạng thái máy tính, làm gián đoạn nhiệm vụ đang chạy, phá vỡ ưu tiên/checkpoint/hủy nhiệm vụ, hoặc đi ra ngoài vùng sàn được phép.

## 10. Tiêu chí audit / nghiệm thu

| Mã | Tiêu chí |
|---|---|
| NAV-01 | Không xuyên tường/kính/sàn/block |
| NAV-02 | Không xuyên bàn/ghế/máy tính/nội thất |
| NAV-03 | Chỉ cho phép Agent xuyên qua Agent |
| NAV-04 | Không teleport; chuyển động liên tục |
| NAV-05 | Tuyến hợp lệ, tránh vật cản và tối ưu trong đồ thị đường đi |
| NAV-06 | Điểm đứng workstation không bị bàn che |
| NAV-07 | Tốc độ đạt 1,5 lần tốc độ nền |
| TASK-01 | Nhiệm vụ thường không ngắt nhiệm vụ hiện tại |
| TASK-02 | Hoàn thành mới nhận nhiệm vụ tiếp theo |
| TASK-03 | Agent sẵn sàng trước được chạy trước |
| PRI-01 | Checkpoint sau mỗi chặng |
| PRI-02 | Ưu tiên chỉ chuyển tại checkpoint an toàn |
| CAN-01 | Hủy nhiệm vụ thì dừng và về workstation |
| IDLE-01 | Sáu Agent có lịch/tuyến riêng |
| IDLE-02 | Điểm dừng giải trí 20 giây |
| IDLE-03 | Random không thay đổi trạng thái thực thi |
| CLN-01 | Chỉ một Agent giữ máy hút bụi |
| CLN-02 | Vệ sinh đủ các khu vực theo thứ tự |
| CLN-03 | Agent tiếp theo chỉ nhận máy sau khi lượt trước trả máy |
| CLN-04 | Gián đoạn thì lượt vệ sinh làm lại từ đầu |

## 11. Nguyên tắc triển khai và audit

- Tách state machine điều phối nhiệm vụ, chuyển động, idle và cleaning.
- Mỗi Agent chỉ có một bộ điều khiển chuyển động có quyền tại một thời điểm.
- Ghi log chuyển trạng thái, lý do đổi tuyến, checkpoint, nhận/trả máy hút bụi và lỗi điều hướng.
- Không dùng animation để giả lập trạng thái thực thi của máy tính.
- Mỗi tiêu chí audit phải có cách tái hiện và kết quả pass/fail.
- Chỉ đánh dấu tiêu chí đạt sau khi kiểm thử trên scene thực tế; không đánh dấu đạt chỉ vì code đã viết.

## 12. Trạng thái triển khai và giới hạn hiện tại

### Đã có trong mã nguồn

- Bộ định tuyến A* trên lưới 2D có độ phân giải 0,25 đơn vị, với bản đồ vật cản tĩnh được khai báo từ hình học văn phòng hiện tại.
- Tốc độ Agent được đặt ở 0,93 đơn vị/giây, tương ứng 1,5 lần giá trị cũ 0,62.
- Sáu vòng tuyến giải trí có thứ tự waypoint khác nhau; điểm dừng khu giải trí 20 giây, các điểm dừng thông thường 3 giây.
- Có state machine nhận/trả máy hút bụi, luân phiên vệ sinh sáu Agent và 39 điểm vệ sinh đã định nghĩa cho buồng lái, phòng ban, hành lang và khu giải trí.
- Simulation xếp hàng tuần tự từng chặng; trạng thái chạy chỉ được bật khi Agent tới workstation và hoàn tất thời gian chờ 3 giây. Sau chặng, Agent quay lại workstation và dừng 3 giây trước khi chuyển trạng thái.
- Codex được gửi lệnh sau tín hiệu workstation-ready; kết quả được cập nhật từ sự kiện kết thúc lượt Codex.
- Khi A* không tìm được đường, Agent phải dừng và ghi lỗi điều hướng; không được giả lập đã tới đích hoặc tự dịch chuyển về nhà.

### Chưa được nghiệm thu

- Bản đồ vật cản hiện là bản đồ 2D tĩnh được mô tả thủ công từ scene, chưa phải hệ thống va chạm được sinh trực tiếp từ toàn bộ mesh 3D. Vì vậy phải kiểm tra trực quan và hiệu chỉnh từng vật cản trước khi tuyên bố không xuyên mọi vật thể.
- 39 điểm vệ sinh là các điểm dừng/điểm quét mô phỏng, chưa phải đường quét dày bao phủ mọi mét vuông sàn. Cần audit bằng quan sát scene.
- Chưa hoàn tất kiểm thử tương tác thực tế cho tất cả tình huống ưu tiên, hủy, gián đoạn vệ sinh và chuyển chế độ.
- **Local runtime chưa được triển khai trong Tauri.** UI hiện chỉ giữ nhiệm vụ Local ở trạng thái chờ và thông báo chưa kết nối; chưa có adapter/command để thực thi lệnh Local thật. Không được hiển thị Local là đang chạy hoặc hoàn thành.
- Cần kiểm thử trên scene đang chạy ở cả Simulation, Local (sau khi có runtime) và Codex. Build thành công không thay thế cho audit va chạm/chuyển động thực tế.

## 13. Phạm vi áp dụng theo chế độ thực thi

Toàn bộ quy tắc Agent trong tài liệu này áp dụng thống nhất cho ba lựa chọn chế độ:

- **Simulation / Giả lập:** máy tính chạy tiến trình mô phỏng; thời lượng và kết quả phải được ghi rõ là giả lập.
- **Local:** khi Local runtime được kết nối, máy tính chuyển lệnh tới runtime trên thiết bị. Trước thời điểm đó, nhiệm vụ phải ở trạng thái chờ/chưa kết nối.
- **Codex:** máy tính chuyển lệnh tới phiên Codex. Trạng thái chạy/hoàn thành/lỗi lấy từ sự kiện hoặc phản hồi Codex, không suy ra từ hoạt ảnh Agent.

### Quy tắc dùng chung bắt buộc

1. Cả ba chế độ dùng chung lớp điều phối Agent: định tuyến, tránh vật cản, tốc độ, Random/Idle, Cleaning, checkpoint, ưu tiên, hủy và nhật ký.
2. Chế độ chỉ thay đổi **bộ thực thi phía máy tính**, không thay đổi quy tắc di chuyển hoặc trạng thái sinh hoạt của Agent.
3. Không được coi Agent hoàn thành nhiệm vụ chỉ vì đã đến workstation, rời workstation, đi tới phòng ban hoặc kết thúc animation.
4. Trạng thái máy tính là nguồn sự thật về tiến trình. Agent có thể di chuyển độc lập trong khi máy tính vẫn chạy lệnh.
5. Không dùng timer hay animation mô phỏng để giả làm runtime Local/Codex thật.
6. Audit mỗi tiêu chí ở cả ba chế độ; riêng Local chỉ nghiệm thu thực thi sau khi adapter/runtime thực tế được kết nối.
