# Authen App — Khắc phục phát hiện kiểm tra bảo mật

Nguồn đánh giá: tài liệu **Kiểm tra bảo mật Authen App** trong project Test Lab. Dữ liệu kiểm thử sử dụng mã OTP và mật khẩu giả, không có dữ liệu tài khoản người dùng.

## Các thay đổi

| Mục kiểm toán | Nội dung được cập nhật |
|---|---|
| 01 — Thu hồi phiên liên cửa sổ | Mỗi lần mở kho phát mã phiên ngẫu nhiên; khi khóa, `chrome.storage.session` bị xóa. Các cửa sổ khác nhận sự kiện thay đổi, xóa mã, khóa bí mật trong biểu mẫu và chuyển về màn hình mở khóa. Các hành động bất đồng bộ xác minh lại phiên. |
| 02 — Xác minh khi đổi mật khẩu | Bắt buộc nhập mật khẩu hiện tại; giải mã kho mới nhất để xác thực rồi mới mã hóa lại. Các cửa sổ đang sử dụng khóa cũ bị thu hồi. |
| 03 — Ghi đè giữa nhiều cửa sổ | Dùng Web Locks chung trong cùng nguồn extension để đồng bộ các thao tác ghi, đối chiếu bản kho trước khi lưu và từ chối thay đổi từ trạng thái lỗi thời. Các cửa sổ đang mở tự tải thay đổi hợp lệ mà không tự khóa. |
| 04 — Bảo vệ mật khẩu | Mật khẩu mới tối thiểu 12 ký tự và từ chối một số mẫu quá yếu; PBKDF2-HMAC-SHA256 600.000 vòng cho kho mới. Kho cũ vẫn mở được bằng mật khẩu trước đây và được nâng cấp hệ số qua mở khóa. |
| 05 — Thông tin nhạy cảm còn trong UI | Xóa ô nhập khóa OTP, URI, mật khẩu, danh sách mã hiện trên DOM khi khóa hoặc đóng hộp thoại; bỏ kết quả QR đến muộn, kiểm tra phiên trước sao chép và đọc dữ liệu nhạy cảm. |
| 06 — Giới hạn kho lớn | Mã Base64 theo khối thay vì truyền toàn bộ kho vào một lần gọi `String.fromCharCode`; kiểm tra tối đa 5.000 tài khoản và giới hạn 6 MiB bản mã. |
| 07 — HOTP và bản sao lưu | Lưu thành công bộ đếm tiếp theo **trước khi** đưa mã HOTP vào clipboard; khi nhập bản sao lưu, chỉ tiến bộ đếm HOTP, không bao giờ giảm. |
| 08 — Quyền thời gian mạng | Đồng bộ Internet mặc định tắt, chỉ gọi máy chủ sau khi chủ động cho phép. Quyền Google/Cloudflare chuyển sang `optional_host_permissions`; lựa chọn cũ chưa có xác nhận được yêu cầu bật lại. |
| 09 — Khóa OTP không hợp lệ | Giải mã Base32 và kiểm tra bit đệm trước khi lưu; cảnh báo khóa OTP ngắn hơn 128 bit nhưng không tự làm hỏng các cấu hình 2FA cũ. |

Ngoài ra, ảnh QR được đọc kích thước từ header trước khi giải mã để hạn chế trường hợp ảnh nén nhỏ nhưng cần cấp phát bitmap khổng lồ. Đã sửa cách tìm thư viện `sharp` cho bộ kiểm thử QR để không khóa vào đường dẫn Node cụ thể.

## Quy định an toàn khi cập nhật

1. Sao lưu dữ liệu 2FA bằng chức năng xuất sao lưu mã hóa và xác nhận có thể dùng mật khẩu sao lưu để phục hồi.
2. Giải nén đè lên đúng thư mục extension đã cài, giữ nguyên định danh tiện ích. Tải lại tại `chrome://extensions`.
3. Nhập mật khẩu chính để mở khóa lại. Kho cũ có thể mất thêm thời gian khi nâng hệ số PBKDF2 ở lần mở đầu tiên.
4. Kiểm tra tài khoản OTP giả và xác nhận các dịch vụ quan trọng có mã khôi phục riêng trước khi chuyển sang bản mới.

## Giới hạn xác minh

Kiểm thử Node tự động bao gồm thuật toán OTP chuẩn, mã hóa AES-GCM, giải mã QR, bảo vệ phiên, khóa ghi dùng chung, kiểm tra mật khẩu, backup và bộ đếm HOTP. **Chưa kiểm thử đầu cuối hai cửa sổ extension đang chạy trong Chrome thật**, clipboard hệ điều hành, đồng hồ mạng thực tế và toàn bộ kho 2FA người dùng. Trước khi xuất bản trên Chrome Web Store, cần bổ sung các kiểm thử tích hợp này trong Chrome.

Giới hạn kỹ thuật: Mật khẩu dễ đoán vẫn có thể bị phỏng đoán ngoại tuyến dù đã tăng số vòng PBKDF2. Việc khóa extension không tự xóa một mã OTP đã được người dùng sao chép vào clipboard. Mã khóa ngắn do nhà cung cấp phát hành không thể tự kéo dài mà vẫn tương thích; nên đăng ký lại 2FA khi hỗ trợ.

## Cập nhật cơ chế giờ mạng

- Google HTTPS là nguồn chính; Cloudflare HTTPS chỉ được truy cập khi Google lỗi.
- Quyền truy cập đúng hai host Google và Cloudflare được khai báo trong `manifest.json` tại lúc cài/cập nhật (Chrome có thể yêu cầu xác nhận và người dùng có thể chặn quyền trang web).
- Mã TOTP lấy giờ từ HTTP Date đã kiểm tra nhiều mẫu, sau đó đếm bằng `performance.now()`. Không sử dụng `Date.now()` của Windows để tạo TOTP. Nếu hai nguồn đều lỗi, mốc giờ mạng còn hợp lệ được giữ tối đa 30 phút rồi TOTP tạm ẩn; HOTP vẫn hoạt động.
- Đã bổ sung bài kiểm thử về Google chính, chuyển sang Cloudflare, xác minh quyền và đồng hồ Windows sai.
