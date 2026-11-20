# Authen App — Tiện ích xác thực 2FA cho Google Chrome

**Phiên bản:** 1.2.3 · **Nền tảng:** Google Chrome 110+ / Manifest V3 · **Ngôn ngữ:** Tiếng Việt

Authen App là tiện ích mở rộng mã nguồn JavaScript, chạy ngay trong Chrome. Ứng dụng tạo mã xác thực **TOTP / HOTP** theo tiêu chuẩn RFC 6238 / RFC 4226, tương tự các ứng dụng authenticator trên điện thoại.

## Cập nhật v1.2.3 — Khóa thủ công hoặc khi kết thúc phiên Chrome

- Bỏ hoàn toàn cơ chế tự khóa sau 15 phút và mọi bộ đếm thời gian không hoạt động.
- Sau khi mở khóa, có thể đóng/mở popup nhiều lần mà không cần nhập lại mật khẩu, miễn là phiên Chrome và extension đang chạy.
- Chỉ khóa khi bấm biểu tượng **Khóa** hoặc Chrome xóa phiên lưu trong `chrome.storage.session` (khi đóng/restart Chrome, tắt, tải lại hay cập nhật extension).
- Khóa giải mã chỉ giữ trong bộ nhớ phiên của Chrome, **không lưu xuống `chrome.storage.local`**; kho tài khoản vẫn được mã hóa như trước.
- Bản cập nhật/Reload tiện ích sẽ xóa trạng thái phiên mở khóa nhưng không làm mất kho tài khoản đã mã hóa.

## Cập nhật v1.2.2 — Tự cuộn khi kéo thả tài khoản 2FA

- Kéo tay nắm tài khoản đến sát mép trên hoặc dưới vùng nội dung: danh sách tự động cuộn lên hoặc xuống để chọn vị trí ở xa.
- Giữ con trỏ ở mép: cuộn tiếp tục tự động dù không di chuyển chuột; càng sát mép càng cuộn nhanh, tối đa khoảng 430 px/giây.
- Tự dừng cuộn khi rời vùng cuộn, thả chuột hoặc chạm đầu/cuối danh sách; không còn bộ đếm đang chạy sau khi kết thúc kéo.
- Khi thả chuột trong vùng danh sách, thứ tự mới được lưu vào kho mã hóa; hủy thao tác sẽ không lưu thay đổi.
- Không thay đổi thuật toán mã OTP, thời gian tự khóa, màu nền, kích thước popup hoặc quyền extension.

## Cập nhật v1.2.1 — Gọn giao diện sắp xếp tài khoản

- Ẩn dòng hướng dẫn kéo thả dưới ô tìm kiếm; giữ nguyên kéo thả và phím mũi tên trên tay nắm sắp xếp.

## Cập nhật v1.2.0 — Kéo thả sắp xếp tài khoản 2FA

- Nhấn giữ biểu tượng **⠿** nằm bên trái thẻ tài khoản rồi kéo lên/xuống để đổi thứ tự; thả chuột để lưu.
- Có thể dùng **Tab** chọn biểu tượng kéo và nhấn **↑ / ↓** để đổi thứ tự mà không cần chuột.
- Thứ tự được lưu **bên trong kho AES-256-GCM đã mã hóa**, không lưu khóa hay tên tài khoản trong dữ liệu không mã hóa.
- Khi nhập tài khoản mới, chúng sẽ nằm cuối danh sách đã được sắp xếp thủ công. Trước lần kéo đầu, danh sách cũ vẫn mặc định sắp xếp theo tên như các bản trước.
- Để tránh thay đổi thứ tự ngoài ý muốn, vui lòng xóa từ khóa tìm kiếm trước khi kéo thả.
- Giữ nguyên popup 420 × 580 px, thanh cuộn ẩn và hiệu ứng hạt bay chậm.

## Cập nhật v1.1.9 — Sửa popup bị co chỉ còn một dải ở phía trên

- Khắc phục lỗi hiển thị của v1.1.8 do đặt chiều cao popup theo `100vh` khiến Chrome có thể tính toán kích thước sai và co popup chỉ còn một dải hẹp.
- Đặt kích thước cửa sổ popup ổn định **420 × 580 CSS px**, đồng thời cho vùng nội dung cuộn độc lập.
- Vẫn **ẩn thanh cuộn bên phải**, không làm mất khả năng cuộn bằng chuột/touchpad trong danh sách hay hộp cài đặt.
- Không sửa chức năng TOTP/HOTP, mã hóa, QR hay hoạt ảnh hạt.

## Cập nhật v1.1.8 — Ẩn thanh cuộn dọc trong popup

- Ẩn thanh cuộn dọc bên phải giao diện Chrome Extension, kể cả khi danh sách tài khoản hoặc cửa sổ chỉnh sửa dài hơn chiều cao popup.
- **Không khóa thao tác cuộn:** vẫn cuộn được bằng con lăn, touchpad và bàn phím khi nội dung vượt quá chiều cao.
- Giữ nguyên background tối, tốc độ hạt (32/44 giây), hệ thống mã OTP và dữ liệu mã hóa.
- Tăng phiên bản manifest để có thể tải bản cập nhật lên Chrome Web Store.

## Cập nhật v1.1.7 — Giảm thêm tốc độ hạt bay

- Hạt gần tăng chu kỳ từ **22 lên 32 giây** (tốc độ bay giảm ~31%).
- Hạt xa tăng chu kỳ từ **30 lên 44 giây** (tốc độ bay giảm ~32%).
- Giữ nguyên chuyển động thẳng từ dưới lên, hiệu ứng lặp liền mạch, màu nền tối, kích thước và độ sáng hạt.
- Không thay đổi thuật toán mã OTP, lưu trữ mã hóa hay quyền extension.

## Cập nhật v1.1.6 — Ẩn phiên bản góc dưới, hạt bay chậm hơn

- Gỡ chữ phiên bản `v1.1.3` ở góc dưới bên phải của danh sách tài khoản, giữ lại nhãn lưu trữ mã hóa và ngoại tuyến.
- Hạt gần bay từ dưới lên trong 22 giây thay vì 18 giây (chậm hơn ~18%); hạt xa trong 30 giây thay vì 24 giây (chậm hơn 20%).
- Giữ nguyên lớp nền tối, màu sắc/kích thước hạt, hiệu ứng lặp nối tiếp và tất cả chức năng 2FA.

## Cập nhật v1.1.5 — Hạt bay từ dưới lên, không còn xoay nền

- Bỏ lớp `conic-gradient` xoay ở giữa nền; hai dải màu xanh ngọc/tím chỉ dịch chuyển êm, **không xoay**.
- Các hạt sáng **bay thẳng từ dưới lên trên**, gần đi nhanh hơn (18 giây/chu kỳ) và xa đi chậm hơn (24 giây/chu kỳ).
- Mỗi lớp hạt được nhân đôi với khoảng cách bằng đúng chiều dài chu kỳ **620px** để hiệu ứng lặp liên tục, không nhảy vị trí ở điểm nối.
- Giữ kích thước, độ sáng hạt và tông nền tối của v1.1.4, không sửa thuật toán OTP/QR hay cách lưu kho.
- Tôn trọng tùy chọn giảm chuyển động của hệ thống (`prefers-reduced-motion`).

## Cập nhật v1.1.4 — Nền tối hơn, hạt nhỏ và dịu hơn

- Hạ độ sáng hai lớp aurora xanh ngọc/tím, vùng sáng khuếch tán và hiệu ứng ánh sáng xoay để nền tổng thể tối hơn nhưng vẫn chuyển động trong 8–9,5 giây.
- Hạt gần giảm từ **5 px xuống 4,2 px**, hạt xa từ **3,5 px xuống 3 px**; giảm nhẹ độ sáng lõi và kích thước quầng sáng.
- Giữ nguyên cơ chế hoạt ảnh CSS và hỗ trợ `prefers-reduced-motion`; không thay đổi mã tạo OTP, kho dữ liệu, hay quyền truy cập.

## Cập nhật v1.1.2 — Sửa gradient động trông như đứng yên

- Nguyên nhân: ở v1.1.1, chuyển động 24–32 giây quá chậm và vùng sáng chủ yếu nằm sát mép popup. Gradient nền ở giữa vẫn gần như tĩnh.
- Thêm **2 dải gradient xanh ngọc và tím lớn** di chuyển xuyên khu vực trung tâm, chu kỳ khoảng 8–9,5 giây để thấy rõ chuyển động trong một lần mở popup.
- Tăng tốc nhẹ hạt sao và vùng sáng ngoại vi; chuyển động không gây giật/nhảy nhờ CSS transform và opacity. Không thêm quyền truy cập hoặc tải tài nguyên từ Internet.
- Khi Windows/Chrome bật **Reduce motion / Giảm chuyển động**, hiệu ứng sẽ chủ động đứng yên để đáp ứng trợ năng. Muốn thấy chuyển động, hãy kiểm tra Settings → Accessibility → Visual effects → Animation effects (Windows 11).
- Không thay đổi mã tạo OTP, kho mật khẩu hay dữ liệu 2FA.

## Cập nhật v1.1.1 — Hạn chế mã 2FA hết hạn khi sao chép

- Sao chép mã TOTP được tạo mới trực tiếp, không lấy từ bộ nhớ đệm.
- Nếu thời gian còn lại dưới 4 giây, tự chờ chu kỳ mới rồi mới sao chép.
- Kiểm tra lại thời hạn sau khi WebCrypto chạy xong và sau khi ghi clipboard.
- Cảnh báo màu cam trong 5 giây cuối, thêm hướng dẫn xử lý mã bị từ chối tại Cài đặt.
- **Lưu ý:** Extension không thể xác định bí mật 2FA trên website hay kiểm tra độ lệch đồng hồ với máy chủ khi chạy offline. Nếu website báo mã sai liên tục, cần kiểm tra lại khóa và đồng bộ giờ Windows.

## Cập nhật v1.1.0 — Nền chuyển động nhẹ

- Aurora gradient xanh ngọc / tím thay đổi vị trí thật chậm.
- Các hạt ánh sáng nhỏ chuyển động và nhấp nháy tinh tế dưới lớp nội dung.
- Hiệu ứng chỉ dùng CSS `transform` và `opacity` để tránh vòng lặp JavaScript làm chậm việc tạo mã OTP.
- Tôn trọng tùy chọn hệ thống **Reduce motion**: tự tắt hiệu ứng chuyển động khi người dùng cần giảm hoạt ảnh.
- Không thay đổi cách lưu dữ liệu mã hóa hoặc quyền truy cập của extension.

**Cập nhật từ 1.0.0 hoặc 1.1.0:** Thay thế file trong đúng thư mục extension đang cài (giữ nguyên thư mục/ID), vào `chrome://extensions` và bấm **Reload / Tải lại** trên Authen App. Dữ liệu thông thường vẫn được giữ nếu extension ID không đổi, nhưng hãy sao lưu mã hóa trước khi cập nhật.

## 1. Cài đặt trên Chrome

1. Giải nén file ZIP của bản hiện tại.
2. Vào thanh địa chỉ Chrome, nhập **`chrome://extensions`** và nhấn Enter.
3. Bật **Chế độ dành cho nhà phát triển (Developer mode)** ở góc trên bên phải.
4. Chọn **Tải tiện ích đã giải nén (Load unpacked)**.
5. Chọn **thư mục đã giải nén có file `manifest.json`**, không chọn file ZIP.
6. Nhấn biểu tượng **Extensions** hình mảnh ghép trên thanh công cụ Chrome, ghim **Authen App**, sau đó mở tiện ích.
7. Lần đầu khởi chạy, tạo mật khẩu chính dài từ 8 ký tự.

> Gói này là mã nguồn tiện ích để cài bằng **Load unpacked**; không phải bản đã phát hành trên Chrome Web Store. Chrome có thể hiện nhắc nhở về chế độ nhà phát triển.

## 2. Thêm tài khoản xác thực

Mở Authen App → **Thêm**. Có ba cách:

- **Nhập thủ công:** Điền dịch vụ, tên tài khoản/email, khóa bí mật **Base32** (setup key) mà dịch vụ cung cấp. Mặc định chọn TOTP, SHA-1, 6 chữ số, 30 giây.
- **Quét QR:** Tải ảnh PNG/JPG/WEBP của QR hoặc chọn **Bật camera quét QR**. Ứng dụng đọc QR ngay tại máy, không gửi lên máy chủ. Trên Windows có thể dùng **Win + Shift + S** để chụp QR, lưu thành file hình ảnh rồi tải vào tiện ích.
- **Liên kết OTP:** Dán link có dạng `otpauth://totp/...` hoặc `otpauth://hotp/...`.

Authen App còn nhận QR xuất tài khoản theo **Google Authenticator** (`otpauth-migration://`). Nếu Google Authenticator hiển thị nhiều QR `1/3`, `2/3`, `3/3`, hãy nhập lần lượt **tất cả các QR**. Mỗi QR được nhập và gộp vào kho, tài khoản trùng bị bỏ qua.

**Quan trọng:** Khi tạo 2FA trên website, hãy giữ phương thức khôi phục (recovery codes) mà website đưa cho bạn. Thử đăng nhập bằng mã mới trước khi hoàn tất việc chuyển thiết bị.

## 3. Sử dụng mã OTP

- **TOTP:** Mã xuất hiện tự động; vòng đếm và thanh tiến trình cho biết số giây còn lại trước khi đổi mã.
- **HOTP:** Mã thay đổi theo bộ đếm thay vì thời gian. Khi sao chép mã HOTP, Authen App tự tăng bộ đếm và hiện mã tiếp theo. Hãy dùng HOTP đúng theo thiết lập của dịch vụ.
- Nhấn trực tiếp lên **mã OTP** hoặc biểu tượng **Sao chép**, rồi dán vào website bằng **Ctrl + V**.
- Nhấn nút **⋯** bên cạnh tài khoản để sửa thông tin hoặc xóa.
- Có thể tìm kiếm nhanh theo dịch vụ hoặc tên tài khoản.
- Nếu mã không được website chấp nhận, kiểm tra **ngày/giờ và múi giờ tự động của Windows** và đảm bảo khóa bí mật, thuật toán, số chữ số và chu kỳ trùng với website.

## 4. Sao lưu, đổi mật khẩu và phục hồi

- Mở **Cài đặt (biểu tượng bánh răng)** → **Xuất bản sao lưu mã hóa** để nhận file `Authen-App-Backup-YYYY-MM-DD.json`.
- File sao lưu **đã mã hóa**, không chứa khóa bí mật dưới dạng văn bản dễ đọc. Để khôi phục, bạn cần **mật khẩu chính tại thời điểm xuất file**.
- Trên Chrome khác, sau khi tạo kho mới, dùng **Nhập bản sao lưu** và điền mật khẩu của file. Các tài khoản được **gộp**, không ghi đè tài khoản đang có.
- Trong Cài đặt, bạn cũng có thể **đổi mật khẩu chính**. Bản sao lưu **cũ** vẫn yêu cầu mật khẩu cũ.
- Bấm biểu tượng **ổ khóa** để khóa ngay. Extension không còn tự khóa khi không thao tác: khóa chỉ trở lại khi kết thúc phiên Chrome hoặc extension được tải lại/tắt/cập nhật.

**CẢNH BÁO:** Nếu quên mật khẩu chính và không có một bản sao lưu có thể giải mã, bạn **không thể khôi phục** khóa OTP. **Gỡ tiện ích/xóa dữ liệu Chrome có thể xóa kho cục bộ**. Luôn sao lưu trước khi gỡ hoặc đổi máy. Không lưu file sao lưu và mật khẩu cùng nơi.

## 5. Bảo mật và quyền truy cập

- **TOTP/HOTP** chuẩn, hỗ trợ **SHA-1, SHA-256, SHA-512; 6 hoặc 8 chữ số**.
- Bí mật tài khoản được mã hóa bằng **AES-256-GCM**; khóa mật khẩu dẫn xuất bằng **PBKDF2-HMAC-SHA-256** với 350.000 vòng, muối ngẫu nhiên và IV ngẫu nhiên riêng cho từng lần lưu.
- Kho mã hóa lưu trong **`chrome.storage.local`**; khóa giải mã chỉ giữ tạm trong **`chrome.storage.session`** cho đến khi khóa thủ công hoặc Chrome xóa phiên (khi đóng/restart, tải lại, tắt/cập nhật extension).
- Extension chỉ yêu cầu quyền **`storage`**. **Không yêu cầu host permissions**, không đọc website, không có máy chủ/cloud đồng bộ, không có mã theo dõi hay phụ thuộc vào CDN.
- Camera chỉ được dùng **sau khi bạn bấm bật camera và cho phép truy cập**. Ảnh/QR được xử lý cục bộ.
- Vì extension hoạt động độc lập, **không có đồng bộ Google Authenticator hoặc Google Account tự động**. Hỗ trợ **nhập** QR chuyển tài khoản của Google, nhưng **xuất** dưới dạng file sao lưu riêng của Authen App.

## 6. Những lưu ý kỹ thuật

- Mã TOTP phụ thuộc vào đồng hồ hệ thống chính xác.
- Quét camera phụ thuộc chất lượng camera, ánh sáng và độ sắc nét của QR; nếu khó nhận dạng, nên tải hình QR rõ nét.
- Import QR Google Authenticator yêu cầu quét đủ các QR của cùng đợt chuyển tài khoản; không tải dữ liệu từ Google Cloud.
- Nếu bạn cài lại bằng thư mục/ID extension khác, kho lưu cục bộ không được tự động chuyển; hãy dùng file sao lưu.
- Không lưu một bản chụp QR thiết lập tài khoản 2FA ở nơi người khác có thể đọc.

## 7. Cấu trúc mã nguồn

- `manifest.json` — Khai báo Chrome Extension Manifest V3.
- `popup.html` / `styles.css` / `popup.js` — Giao diện và các thao tác của extension.
- `totp.js` — Bộ tạo HOTP/TOTP và phân tích link otpauth.
- `crypto-vault.js` — Mã hóa, giải mã và quản lý kho tài khoản.
- `qr-decoder.js` / `qr-reed-solomon.js` / `qr-rs-table.js` — Đọc QR chạy offline và sửa lỗi.
- `google-migration.js` — Phân tích QR chuyển tài khoản Google Authenticator.
- `icons/` — Bộ icon PNG 16, 32, 48, 128 px.

**Kiểm thử trước khi đóng gói:** chạy bộ kiểm thử tự động, gồm RFC 4226/6238, mã hóa, QR nhiều kích cỡ, các góc xoay, QR có lỗi điểm ảnh, và Google Authenticator migration. Chưa kiểm thử trực tiếp trên máy Chrome/Windows của người dùng.

## Cập nhật v1.1.3 — Hạt nền sáng và lớn hơn

- Hạt gần tăng lên 5 px, hạt xa 3.5 px (chưa kể quầng sáng).
- Mỗi hạt có phần lõi sáng và quầng sáng mềm, rõ hơn trên nền gradient.
- Vẫn chỉ dùng 2 lớp sao chuyển động bằng CSS transform/opacity, không dùng JavaScript để vẽ theo khung hình.
- Nếu bật tùy chọn giảm chuyển động của hệ điều hành, nền sẽ dừng chuyển động theo tùy chọn trợ năng.
