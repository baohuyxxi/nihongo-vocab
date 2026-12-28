# Grammar V2 – SWR và cache bền vững

Ngày 28/12/2026. Phạm vi frontend, giữ nguyên 11 GET trong [hợp đồng](grammar/GRAMMAR_API_CONTRACT.md). Không thêm dependency runtime.

## Kết quả đo

Chrome headless, bundle esbuild production của module Grammar và SettingsFooter. Hai bản dùng cùng fixture [API Examples](grammar/GRAMMAR_API_EXAMPLES.json), cùng độ trễ giả lập 150 ms/request, cùng máy. Thời gian tính từ trước khi dựng React tới lần DOM có thẻ giáo trình đầu tiên, không tính tải bundle. Một lượt đối chiếu trước/sau, không phải p95 hay số liệu production.

| Thao tác | Trước | Sau |
| --- | ---: | ---: |
| Mở Grammar lần đầu | 3 GET | 3 GET |
| Thời gian lần đầu | 639,5 ms | 373,4 ms |
| F5 trang chủ | 1 GET | 1 GET |
| Thời gian sau F5 | 189,8 ms | 13,3 ms |
| Chuyển nhanh So sánh → Lịch sử → Đã lưu → Tra cứu → So sánh | 3 GET | 2 GET |
| Lặp lại chuỗi trên ngay sau đó | 1 GET | 0 GET |
| Cache bền vững tại trang chủ | 1.769 byte | 1.832 byte |
| Sau chuỗi tab và mở chi tiết tokoro.after | 1.769 byte | 6.793 byte |

Đếm GET bắt đầu, kể cả request bị hủy. Số lần gọi thay đổi theo tốc độ chuyển tab và thời điểm kiểm tra version. Dung lượng là tổng byte UTF-8 của khóa và giá trị JSON trong localStorage và IndexedDB của cache V2, không tính overhead DB, RAM hoặc dữ liệu cá nhân. Mức tăng do lưu thêm danh sách và chi tiết. Fixture index chỉ chứa một mục, không suy rộng ra toàn bộ dữ liệu thật.

## Thiết kế

- Router vẫn nạp lười /grammar/*. Trước đây trang chờ version rồi mới dựng Catalog và thay key Catalog khi version đổi. Nay version, stats và curricula chạy song song. Dữ liệu có sẵn hiện ngay từ RAM hoặc localStorage, dữ liệu lớn hiện khi IndexedDB đọc xong, không chờ mạng. Không remount Catalog khi đổi version. isLoading dùng khi trống, isValidating dùng khi đã có nội dung. Lỗi cập nhật giữ bản đang xem.
- Dùng lại client Axios riêng, hook useData và tiện ích read/write. grammarV2.cache.js quản lý lưu trữ, grammarV2.service.js quản lý HTTP, chia sẻ promise và hủy truy vấn. Không dùng grammar_cache của V1. Khóa gồm namespace grammar:v2:cache, base URL, endpoint và query đã encode theo model.js. Mỗi khóa giữ phiên bản thành công mới nhất trong body.version. cached chỉ nhận đúng phiên bản, stale vẫn cho xem phiên bản cũ. Không nhân bản toàn bộ DB theo từng version.
- Trang kiểm tra /version khi mở module, điều hướng hoặc focus sau khoảng 15 giây, khi online và khi phát hiện lệch version. Không polling. /version xác thực chung các tài nguyên cùng phiên bản, không tải lại từng body nếu version giữ nguyên. Khi đổi phiên bản, hook đang mở cập nhật trước, khóa khác cập nhật khi truy cập. /version và /index gửi If-None-Match nếu đọc được ETag. 304 dùng lại body đã kiểm tra. Nếu lỗi kết nối với header điều kiện, thử tối đa một lần không kèm header khi trình duyệt chưa báo offline.
- RAM tối đa 110 khóa. localStorage giữ metadata version, stats và curricula. IndexedDB grammar:v2:cache có resources tối đa 160 và queries tối đa 48, loại theo timestamp, cập nhật mốc truy cập truy vấn khi đọc lại. Index localStorage cũ được chuyển sau lần xác thực và ghi DB thành công. Khi bị chặn lưu hoặc hết quota, RAM vẫn hoạt động. Giới hạn theo số bản ghi, không theo byte.
- Tra cứu dùng index khi nhập, chuẩn hóa và lọc tại máy theo JLPT, chủ đề, nhóm, sách và bài cùng vị trí. Ưu tiên gợi ý đã cache theo truy vấn, debounce suggest 300 ms, bỏ qua kết quả cũ. Gợi ý cục bộ có thể xếp khác backend. Kết quả gửi tìm kiếm vẫn theo /search với auto, keyword, exact hoặc sentence. Các trang danh sách, chi tiết, so sánh, bài học và bảng chia dùng hook chung. Đã lưu lọc index bằng khóa cá nhân. Lịch sử đọc cục bộ. Không hardcode giáo trình hoặc cấp độ.
- Cài đặt trước đây gọi localStorage.clear(). Nút hiện chỉ xóa cache Grammar V2, hủy job, vô hiệu hóa ghi đang chờ, báo tab khác bỏ RAM qua storage event. Giữ saved, history, progress, settings, review và các module khác. Không reload ứng dụng. Không sửa migration khởi động cũ trong bootstrap.js.

## Kiểm thử và giới hạn

13/13 test Node đạt. ESLint các tệp JS/JSX liên quan, Chrome và build Vite production đều đạt. Build vào node_modules/.cache/grammar-swr-verified, không thay dist.

- node --test tests/*.test.js kiểm tra cache, 304, dedup, hủy, mismatch, dữ liệu lỗi, xóa có chọn lọc và các kiểm tra sẵn có.
- node tests/grammarSWR.mjs chạy với Chrome và playwright-core qua PLAYWRIGHT_PATH hoặc package cục bộ. Test cô lập dùng BrowserRouter, fixture HTTP, không ghi backend. Đã đóng hẳn Chrome, mở lại cùng hồ sơ tạm và đọc chi tiết từ IndexedDB khi chặn API. Kiểm tra mở lần đầu, F5, chuyển tab, gợi ý nhanh, debounce, lỗi mạng, HTTP 500, thay version thêm giáo trình N3 giả lập, giữ từ khóa, sửa bản ghi IndexedDB hỏng, tìm theo câu và xóa cache qua dialog. Số đo trước thay đổi lấy từ bundle cũ trong cùng môi trường.
- Chrome giả lập 375×812, 768×1024 và 1024×768 không tràn ngang trong các trang thử. Test chỉ kiểm tra bố cục module với CSS Grammar và thuộc tính theme. Chưa kiểm tra Safari, iPhone/iPad thật, IME thật, màu toàn ứng dụng hoặc API production. IndexedDB và localStorage phụ thuộc chính sách lưu trữ trình duyệt. Không hỗ trợ tải ứng dụng từ mạng khi hoàn toàn offline nếu HTML/JS chưa khả dụng.

