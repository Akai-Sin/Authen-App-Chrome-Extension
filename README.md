# Authen App — Tiện ích xác thực 2FA cho Google Chrome

**Nền tảng:** Google Chrome / Manifest V3 · **Ngôn ngữ:** Tiếng Việt

Authen App là tiện ích mở rộng tạo mã xác thực **TOTP / HOTP** theo RFC 6238 / RFC 4226. Giao diện và tên các bản cập nhật không hiển thị số phiên bản. Số kỹ thuật bắt buộc vẫn được lưu trong manifest để Chrome quản lý cập nhật.

## Tính năng

- Tạo mã TOTP/HOTP, quét QR và nhập QR chuyển tài khoản từ Google Authenticator.
- Mã hóa kho tài khoản bằng AES-256-GCM; sao lưu, khôi phục và đổi mật khẩu chính.
- Sắp xếp tài khoản bằng kéo thả, tự cuộn khi kéo sát mép danh sách; lưu thứ tự trong kho mã hóa.
- Popup 420 × 580 px, ẩn thanh cuộn nhưng vẫn cuộn được; hạt sáng chuyển động chậm từ dưới lên.
- Không tự khóa theo thời gian; chỉ khóa thủ công hoặc khi phiên Chrome/extension kết thúc.
- Đồng bộ thời gian tùy chọn qua HTTPS với Google và Cloudflare, không gửi mã OTP hay khóa bí mật.

## Cập nhật ứng dụng mà không mất dữ liệu

1. **Xuất bản sao lưu mã hóa** trong Cài đặt trước khi thay đổi file.
2. Giải nén gói Authen App mới, ghi đè vào **đúng thư mục** của extension đang cài.
3. Vào `chrome://extensions` rồi bấm **Reload / Tải lại**.
4. Không gỡ extension hoặc thay đổi thư mục/ID khi chưa có bản sao lưu có thể khôi phục.

## Cài đặt trên Chrome

1. Giải nén file ZIP của bản hiện tại.
2. Vào thanh địa chỉ Chrome, nhập **`chrome://extensions`** và nhấn Enter.
3. Bật **Chế độ dành cho nhà phát triển (Developer mode)** ở góc trên bên phải.
4. Chọn **Tải tiện ích đã giải nén (Load unpacked)**.
5. Chọn **thư mục đã giải nén có file `manifest.json`**, không chọn file ZIP.
6. Nhấn biểu tượng **Extensions** hình mảnh ghép trên thanh công cụ Chrome, ghim **Authen App**, sau đó mở tiện ích.
7. Lần đầu khởi chạy, tạo mật khẩu chính dài từ 12 ký tự (nên dùng cụm mật khẩu dài).

> Gói này là mã nguồn tiện ích để cài bằng **Load unpacked**; không phải bản đã phát hành trên Chrome Web Store. Chrome có thể hiện nhắc nhở về chế độ nhà phát triển.

## Thêm tài khoản xác thực

Mở Authen App → **Thêm**. Có ba cách:

- **Nhập thủ công:** Điền dịch vụ, tên tài khoản/email, khóa bí mật **Base32** (setup key) mà dịch vụ cung cấp. Mặc định chọn TOTP, SHA-1, 6 chữ số, 30 giây.
- **Quét QR:** Tải ảnh PNG/JPG/WEBP của QR hoặc chọn **Bật camera quét QR**. Ứng dụng đọc QR ngay tại máy, không gửi lên máy chủ. Trên Windows có thể dùng **Win + Shift + S** để chụp QR, lưu thành file hình ảnh rồi tải vào tiện ích.
- **Liên kết OTP:** Dán link có dạng `otpauth://totp/...` hoặc `otpauth://hotp/...`.

Authen App còn nhận QR xuất tài khoản theo **Google Authenticator** (`otpauth-migration://`). Nếu Google Authenticator hiển thị nhiều QR `1/3`, `2/3`, `3/3`, hãy nhập lần lượt **tất cả các QR**. Mỗi QR được nhập và gộp vào kho, tài khoản trùng bị bỏ qua.

**Quan trọng:** Khi tạo 2FA trên website, hãy giữ phương thức khôi phục (recovery codes) mà website đưa cho bạn. Thử đăng nhập bằng mã mới trước khi hoàn tất việc chuyển thiết bị.

## Sử dụng mã OTP

- **TOTP:** Mã xuất hiện tự động; vòng đếm và thanh tiến trình cho biết số giây còn lại trước khi đổi mã.
- **HOTP:** Mã thay đổi theo bộ đếm thay vì thời gian. Khi sao chép mã HOTP, Authen App tự tăng bộ đếm và hiện mã tiếp theo. Hãy dùng HOTP đúng theo thiết lập của dịch vụ.
- Nhấn trực tiếp lên **mã OTP** hoặc biểu tượng **Sao chép**, rồi dán vào website bằng **Ctrl + V**.
- Nhấn nút **⋯** bên cạnh tài khoản để sửa thông tin hoặc xóa.
- Có thể tìm kiếm nhanh theo dịch vụ hoặc tên tài khoản.
- Nếu mã không được website chấp nhận, kiểm tra **ngày/giờ và múi giờ tự động của Windows** và đảm bảo khóa bí mật, thuật toán, số chữ số và chu kỳ trùng với website.

## Sao lưu, đổi mật khẩu và phục hồi

- Mở **Cài đặt (biểu tượng bánh răng)** → **Xuất bản sao lưu mã hóa** để nhận file `Authen-App-Backup-YYYY-MM-DD.json`.
- File sao lưu **đã mã hóa**, không chứa khóa bí mật dưới dạng văn bản dễ đọc. Để khôi phục, bạn cần **mật khẩu chính tại thời điểm xuất file**.
- Trên Chrome khác, sau khi tạo kho mới, dùng **Nhập bản sao lưu** và điền mật khẩu của file. Các tài khoản được **gộp**, không ghi đè tài khoản đang có.
- Trong Cài đặt, bạn cũng có thể **đổi mật khẩu chính** sau khi xác minh mật khẩu hiện tại. Bản sao lưu **cũ** vẫn yêu cầu mật khẩu cũ.
- Bấm biểu tượng **ổ khóa** để khóa ngay. Extension không còn tự khóa khi không thao tác: khóa chỉ trở lại khi kết thúc phiên Chrome hoặc extension được tải lại/tắt/cập nhật.

**CẢNH BÁO:** Nếu quên mật khẩu chính và không có một bản sao lưu có thể giải mã, bạn **không thể khôi phục** khóa OTP. **Gỡ tiện ích/xóa dữ liệu Chrome có thể xóa kho cục bộ**. Luôn sao lưu trước khi gỡ hoặc đổi máy. Không lưu file sao lưu và mật khẩu cùng nơi.

## Bảo mật và quyền truy cập

- **TOTP/HOTP** chuẩn, hỗ trợ **SHA-1, SHA-256, SHA-512; 6 hoặc 8 chữ số**.
- Bí mật tài khoản được mã hóa bằng **AES-256-GCM**; khóa mật khẩu dẫn xuất bằng **PBKDF2-HMAC-SHA-256** với 600.000 vòng cho kho mới; kho cũ được nâng cấp sau khi mở khóa bằng mật khẩu hiện tại, muối ngẫu nhiên và IV ngẫu nhiên riêng cho từng lần lưu.
- Kho mã hóa lưu trong **`chrome.storage.local`**; khóa giải mã chỉ giữ tạm trong **`chrome.storage.session`** cho đến khi khóa thủ công hoặc Chrome xóa phiên (khi đóng/restart, tải lại, tắt/cập nhật extension).
- Extension dùng quyền **`storage`** để lưu kho mã hóa và chỉ xin **`optional_host_permissions`** khi bạn chủ động bật đồng bộ HTTPS tới `www.google.com` và `www.cloudflare.com` để đọc thời gian mạng. Mặc định không kết nối các máy chủ thời gian khi chưa bật tùy chọn. Không gửi khóa bí mật, OTP, tài khoản hoặc mật khẩu đến các máy chủ này. Không có đồng bộ kho qua Google Account hoặc Cloudflare.
- Khi khóa bằng nút, phiên cũng bị thu hồi trên các cửa sổ Authen App khác đang mở.
- Dữ liệu kho được tuần tự hóa ghi bằng Web Locks để tránh ghi đè giữa các cửa sổ.
- HOTP cập nhật bộ đếm trong kho trước khi phát mã vào clipboard; bản sao lưu có bộ đếm HOTP mới hơn được gộp theo hướng không giảm bộ đếm.
- Với khóa Base32 dưới 128 bit, ứng dụng cảnh báo nhưng vẫn giữ tương thích với dịch vụ cũ. Ảnh QR được kiểm tra kích thước trước khi giải mã.
- Camera chỉ được dùng **sau khi bạn bấm bật camera và cho phép truy cập**. Ảnh/QR được xử lý cục bộ.
- Vì extension hoạt động độc lập, **không có đồng bộ Google Authenticator hoặc Google Account tự động**. Hỗ trợ **nhập** QR chuyển tài khoản của Google, nhưng **xuất** dưới dạng file sao lưu riêng của Authen App.

## Những lưu ý kỹ thuật

- Mã TOTP cần thời gian chuẩn. Authen App có thể hiệu chỉnh giờ qua HTTPS từ Google/Cloudflare, có nút đồng bộ lại trong Cài đặt; khi không thể xác thực giờ mạng, dùng giờ hệ thống làm dự phòng.
- Quét camera phụ thuộc chất lượng camera, ánh sáng và độ sắc nét của QR; nếu khó nhận dạng, nên tải hình QR rõ nét.
- Import QR Google Authenticator yêu cầu quét đủ các QR của cùng đợt chuyển tài khoản; không tải dữ liệu từ Google Cloud.
- Nếu bạn cài lại bằng thư mục/ID extension khác, kho lưu cục bộ không được tự động chuyển; hãy dùng file sao lưu.
- Không lưu một bản chụp QR thiết lập tài khoản 2FA ở nơi người khác có thể đọc.

## Cấu trúc mã nguồn

- `manifest.json` — Khai báo Chrome Extension Manifest V3. Chrome yêu cầu số phiên bản nội bộ để quản lý cập nhật; số này không được hiển thị trong giao diện Authen App.
- `popup.html` / `styles.css` / `popup.js` — Giao diện và các thao tác của extension.
- `totp.js` — Bộ tạo HOTP/TOTP và phân tích link otpauth.
- `crypto-vault.js` — Mã hóa, giải mã và quản lý kho tài khoản.
- `qr-decoder.js` / `qr-reed-solomon.js` / `qr-rs-table.js` — Đọc QR chạy offline và sửa lỗi.
- `google-migration.js` — Phân tích QR chuyển tài khoản Google Authenticator.
- `icons/` — Bộ icon PNG 16, 32, 48, 128 px.

**Kiểm thử trước khi đóng gói:** chạy bộ kiểm thử tự động, gồm RFC 4226/6238, mã hóa, QR nhiều kích cỡ, các góc xoay, QR có lỗi điểm ảnh, và Google Authenticator migration. Chưa kiểm thử trực tiếp trên máy Chrome/Windows của người dùng.


**Bảo mật:** Khóa 1 cửa sổ sẽ thu hồi phiên của mọi cửa sổ đang mở. Các thay đổi kho được tuần tự hóa, tránh ghi đè giữa nhiều trang. HOTP được ghi bộ đếm trước khi sao chép; thao tác đổi mật khẩu đòi xác nhận mật khẩu cũ. Cụm mật khẩu mới cần tối thiểu 12 ký tự. Kho cũ được nâng hệ số dẫn xuất khóa sau lần mở khóa thành công.

## Kiểm thử mã nguồn

Có thể chạy `npm install` rồi `npm test` trong thư mục mã nguồn để kiểm tra các vector RFC, mã hóa kho, QR, khóa phiên, bảo vệ ghi dữ liệu và các điều kiện bảo mật. Các kiểm thử không dùng khóa OTP cá nhân.
