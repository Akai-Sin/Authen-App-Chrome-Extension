# Authen App

Tiện ích tạo và quản lý mã xác thực hai bước (TOTP/HOTP) trên Google Chrome.

## Cài đặt

1. Tại [GitHub Authen App](https://github.com/Akai-Sin/Authen-App-Chrome-Extension), chọn **Code → Download ZIP** và giải nén.
2. Mở Chrome và truy cập `chrome://extensions`.
3. Bật **Developer mode** (Chế độ dành cho nhà phát triển).
4. Nhấn **Load unpacked** (Tải tiện ích đã giải nén), sau đó chọn thư mục chứa `manifest.json`.
5. Ghim **Authen App** lên thanh công cụ Chrome và mở tiện ích.
6. Lần đầu sử dụng, tạo **mật khẩu chính có ít nhất 12 ký tự**.

**Cập nhật:** Trước tiên, xuất bản sao lưu mã hóa trong Cài đặt. Giải nén bản mới và ghi đè vào **đúng thư mục extension cũ**, rồi nhấn **Reload** tại `chrome://extensions`. Không gỡ extension cũ khi chưa sao lưu dữ liệu.

## Hướng dẫn sử dụng

### Thêm tài khoản 2FA

Mở **Authen App → Thêm** và chọn một cách:

- **Nhập thủ công:** Điền tên dịch vụ, tài khoản và khóa bí mật (Setup Key/Base32).
- **Quét mã QR:** Chọn ảnh QR hoặc bật camera để quét.
- **Nhập liên kết OTP:** Dán liên kết `otpauth://` được dịch vụ cung cấp.

Để chuyển tài khoản từ **Google Authenticator**, sử dụng chức năng xuất QR trong Google Authenticator rồi quét bằng Authen App. Nếu có nhiều mã QR, cần quét **đầy đủ tất cả mã**.

### Lấy mã và quản lý tài khoản

- Nhấn mã OTP hoặc biểu tượng **Sao chép**, sau đó dán vào trang đăng nhập.
- Mã **TOTP** tự thay đổi theo thời gian; mã **HOTP** tăng bộ đếm khi sao chép.
- Dùng ô tìm kiếm để tìm tài khoản, nút **⋯** để sửa/xóa, hoặc kéo tay nắm bên cạnh tài khoản để đổi thứ tự. Khi kéo gần mép danh sách, tiện ích tự cuộn.

### Sao lưu, khôi phục và đổi mật khẩu

- Vào **Cài đặt → Xuất bản sao lưu mã hóa** để lưu dữ liệu.
- Để khôi phục, chọn **Nhập bản sao lưu** và điền **mật khẩu đã dùng khi xuất bản sao lưu**.
- Để thay mật khẩu chính, vào **Cài đặt → Đổi mật khẩu**, nhập mật khẩu hiện tại và mật khẩu mới.

### Khóa và đồng bộ thời gian

- Nhấn biểu tượng **ổ khóa** để khóa ngay. Authen App không tự khóa sau thời gian không thao tác; phiên được khóa lại khi Chrome kết thúc phiên hoặc extension bị tải lại/tắt/cập nhật.
- Authen App **tự đồng bộ giờ Google** khi mở; nếu Google không phản hồi, tự dùng **Cloudflare dự phòng**. Nhấn **Cài đặt → Đồng bộ thời gian → Đồng bộ thời gian ngay** để thử lại. TOTP không dùng giờ Windows. Nếu cả hai nguồn không thể cung cấp giờ hợp lệ và mốc giờ mạng hết hạn, mã TOTP sẽ tạm ẩn.

**Lưu ý:** Hãy giữ mã khôi phục 2FA do các dịch vụ cấp và sao lưu dữ liệu trước khi đổi máy hoặc gỡ tiện ích. Nếu mất mật khẩu chính và không có bản sao lưu có thể giải mã, bạn có thể mất quyền truy cập các mã 2FA. Dữ liệu Authen App không tự đồng bộ với tài khoản Google.
