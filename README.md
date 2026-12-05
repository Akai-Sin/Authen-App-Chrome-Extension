# Authen App — Tiện ích xác thực 2FA cho Chrome

Authen App giúp tạo và quản lý mã xác thực **TOTP/HOTP** ngay trên Google Chrome.

## Cài đặt

1. Tại [trang GitHub của Authen App](https://github.com/Akai-Sin/Authen-App-Chrome-Extension), chọn **Code → Download ZIP** rồi giải nén.
2. Mở Chrome, nhập `chrome://extensions` vào thanh địa chỉ.
3. Bật **Chế độ dành cho nhà phát triển (Developer mode)**.
4. Chọn **Tải tiện ích đã giải nén (Load unpacked)**, sau đó chọn **thư mục chứa file `manifest.json`**.
5. Nhấn biểu tượng **Tiện ích mở rộng** (hình mảnh ghép) trên Chrome, ghim **Authen App** để truy cập nhanh.
6. Mở Authen App và tạo **mật khẩu chính từ 8 ký tự** khi sử dụng lần đầu.

**Cập nhật:** Sao lưu dữ liệu trước, thay các file trong thư mục tiện ích đang dùng rồi nhấn **Tải lại (Reload)** tại `chrome://extensions`. Giữ nguyên thư mục và ID tiện ích để tránh tách biệt dữ liệu lưu trữ.

## Hướng dẫn sử dụng

1. **Thêm mã 2FA:** Mở Authen App → **Thêm**, rồi chọn một trong ba cách:
   - **Nhập thủ công:** Điền dịch vụ, tên tài khoản và khóa bí mật (Base32) từ website.
   - **Quét QR:** Chọn ảnh QR (PNG/JPG/WEBP) hoặc bật camera để quét.
   - **Liên kết OTP:** Dán đường dẫn `otpauth://` và chọn **Đọc liên kết**.
2. **Chuyển tài khoản từ Google Authenticator:** Xuất tài khoản thành mã QR trong Google Authenticator rồi quét bằng Authen App. Nếu có nhiều mã QR, hãy nhập **đầy đủ từng mã**.
3. **Lấy mã đăng nhập:** Nhấn vào mã OTP hoặc biểu tượng **Sao chép**, sau đó dán vào website. Mã **TOTP** tự đổi theo thời gian; với **HOTP**, bộ đếm tăng sau khi sao chép.
4. **Quản lý tài khoản:** Dùng ô tìm kiếm để lọc; nhấn **⋯** để sửa hoặc xóa. Kéo biểu tượng tay nắm **⠿** để đổi thứ tự (xóa từ khóa tìm kiếm trước khi kéo). Khi kéo sát mép danh sách, tiện ích sẽ tự cuộn.
5. **Sao lưu và khôi phục:** Vào **Cài đặt** (biểu tượng bánh răng) → **Xuất bản sao lưu mã hóa** để lưu file JSON. Khi cần khôi phục, chọn file tại **Nhập bản sao lưu Authen App**, điền **mật khẩu lúc xuất file** rồi nhấn **Nhập & gộp tài khoản**.
6. **Đổi mật khẩu hoặc khóa:** Đổi mật khẩu chính trong **Cài đặt**; nhấn biểu tượng **ổ khóa** để khóa ngay. Tiện ích không tự khóa khi không thao tác, nhưng sẽ khóa lại khi kết thúc phiên Chrome hoặc khi tiện ích được tải lại.

**Đồng bộ thời gian:** Trong **Cài đặt → Đồng bộ thời gian**, Authen App có thể lấy thời gian qua HTTPS từ Google và Cloudflare để giảm sai mã TOTP khi đồng hồ Windows lệch. Không gửi khóa bí mật hoặc mã OTP trong yêu cầu. Có thể tắt tùy chọn hoặc nhấn **Đồng bộ lại ngay**. Nếu thất bại, dùng giờ Windows.

**Lưu ý:** Hãy giữ mã khôi phục (recovery codes) do từng website cung cấp và sao lưu trước khi gỡ tiện ích hoặc đổi máy. Nếu quên mật khẩu chính và không có bản sao lưu có thể giải mã, bạn sẽ không thể khôi phục các khóa 2FA. Nếu website báo mã sai, hãy đồng bộ lại ngày giờ trên máy tính.
