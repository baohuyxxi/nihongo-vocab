# Bàn giao Grammar V2 · 24/12/2026

## Kiến trúc và phạm vi

AppRoutes.jsx nạp lười src/pages/Grammar/index.jsx tại /grammar/*. Sidebar và dashboard giữ đường dẫn cũ. URL dạng /grammar/?lesson=46 dùng bộ lọc lesson. V1 từng ép lesson về số, tải toàn bộ dữ liệu vào grammar_cache và tìm trong trình duyệt. Đã ngắt route tới src/pages/GrammarPage. Giữ nguyên thư mục đó, useGrammarCache.js, grammar.service.js, grammarSearch.js và các tiện ích dùng chung trên đĩa. V2 không đọc cache V1.

| Đường dẫn | Thành phần chính | Dữ liệu |
|---|---|---|
| /grammar | Catalog, Home, SearchBar | Thống kê, sách, JLPT, chủ đề, mục gần đây |
| /grammar/search | Results, List, Meta, Save | Kết quả hoặc duyệt danh mục, lọc và phân trang |
| /grammar/categories | Home | Chủ đề |
| /grammar/curricula | Home | Giáo trình |
| /grammar/curricula/:book | Curriculum | Node theo thứ tự máy chủ |
| /grammar/curricula/:book/:lesson | Curriculum, List | Bài trước, sau, mẫu theo order |
| /grammar/items/:key | Detail, Article, Preferences, Example | Kiến thức, bảng rows, ví dụ, quan hệ |
| /grammar/compare và /grammar/compare/:key | Compare, Article | Danh sách nhóm, contrast và các thành viên |
| /grammar/saved | Personal | Bookmark và lọc chỉ mục cục bộ |
| /grammar/history | Personal | Lịch sử trên thiết bị |

Các file mới trong src/pages/Grammar gồm index.jsx quản lý phiên bản, context và route con, Browse.jsx chứa Home, Curriculum, Personal, Search.jsx chứa thanh tìm và Results, Common.jsx chứa các thành phần danh sách và Status, Reading.jsx chứa chi tiết và so sánh, state.js chứa hook, model.js xử lý URL, chuẩn hóa, lưu trữ và tách đoạn, grammar.css dùng biến theme toàn cục. Thêm src/services/grammarV2.service.js. File nguồn có sẵn duy nhất chỉnh cho V2 là src/routes/AppRoutes.jsx. Không thêm dependency vào dự án.

## API và tìm kiếm

Dùng 11 GET công khai dưới VITE_API_URL/grammar/v2 với VITE_API_URL đã gồm /api. Axios riêng kế thừa baseURL và timeout vì interceptor chung chỉ trả res.data. Không có thao tác ghi phía server.

- /version lấy data.version và kiểm tra schemaVersion 2. /stats và /curricula chạy song song khi cần. /curricula/:key cung cấp nodes, path, pages và count.
- /suggest dùng keyword, limit 8, chờ 300 ms, dừng khi ghép chữ, hỗ trợ phím mũi tên, Enter và Escape. Kiểm tra tối đa 250 đơn vị UTF-16. Hủy khi hết người dùng chung request và bỏ phản hồi đến trễ.
- /search nhận q và mode auto, keyword, exact hoặc sentence. /items dùng khi duyệt không có q. URL lưu jlpt, category, book, lesson, group và page. Đổi lọc về trang đầu. Mỗi trang lấy 20 mục, total ở ngoài data. Giữ thứ tự server, ưu tiên vị trí phù hợp, giữ tất cả nghĩa theo key. Chỉ dùng type để giải thích. Phân tích câu phụ thuộc luật backend.
- /items/:key cung cấp preview liên quan. /comparisons trả key thành viên, /comparisons/:key trả object có quan hệ dạng key. Các key này liên kết trực tiếp để tránh tải từng mục. Bảng chia thể đi qua category chia thể và rows của từng mục.
- /index chỉ tải cho danh sách đã lưu có dữ liệu. Chuẩn hóa từ khóa cục bộ, lọc terms của key đã lưu và hiển thị 20 mục mỗi trang. Không dùng để phân tích câu.

## Cache và lưu trữ

Kiểm tra phiên bản khi vào module và khi cửa sổ lấy lại focus hoặc online. Khi gặp lệch phiên bản, từ chối phản hồi và kiểm tra lại có giới hạn 15 giây. Đổi version xóa cache RAM và tạo lại Catalog. Cache RAM tối đa 100 phản hồi theo đường dẫn và query, bỏ qua suggest. Chia sẻ Promise, hủy qua AbortController. Hiển thị lỗi theo HTTP và nút thử lại.

- grammar:v2:cache:<baseURL>version, index, stats, curricula dùng URL đầy đủ sau tiền tố. Lưu ETag cho version và index nếu trình duyệt đọc được. 304 dùng lại body. Nếu preflight bị chặn, thử lại một lần không có header. Kiểm tra version JSON trong mọi trường hợp.
- grammar:v2:saved và grammar:v2:progress lưu mảng key. grammar:v2:settings lưu lựa chọn ruby, kana, vi, romaji. grammar:v2:history giữ tối đa 60 URL, tiêu đề và thời gian. Xóa lịch sử chỉ ghi mảng rỗng vào key này. Không có tài khoản người học trong luồng hiện tại, dữ liệu thuộc trình duyệt.
- Khi mất mạng có thể dùng bản lưu đã có. Chi tiết và kết quả tìm kiếm chỉ ở RAM. Không hỗ trợ khởi động toàn bộ ứng dụng ngoại tuyến. Không thêm lệnh xóa toàn bộ storage. Cần lưu ý src/bootstrap.js hiện có migration toàn ứng dụng xóa storage một lần nếu thiếu cờ ngày 24/12. Giữ nguyên hành vi ngoài Grammar và test tương ứng.

## Hiển thị và mở rộng

CSS grid tự xuống hàng ở màn hình hẹp. Danh sách bài thu gọn dưới 940 px, phía trên dùng cột 190 px. Khoảng trống cho menu di động và safe area. Dùng JapaneseRubyText với adapter reading sang furigana, giữ nguyên ruby khi điểm nhấn cắt giữa segment. Thiếu segment thì hiển thị jp. JapaneseSpeechButton sử dụng giọng toàn cục với hiragana hoặc jp, vô hiệu hóa khi thiếu giọng và dừng qua hook chung khi tháo component.

Để thêm N3–N1, backend xuất bản sách, nodes theo thứ tự mong muốn, entries, nhãn JLPT, chủ đề và version mới theo contract. Không cần sửa frontend khi cấu trúc dữ liệu giữ nguyên. Key node chuỗi, ví dụ w1-d2. Kiểm tra /stats, /curricula, /items với book và lesson sau cập nhật. Khi thay quy tắc chuẩn hóa terms cần cập nhật model.js và kiểm thử.

## Kiểm chứng

- GET thật tại localhost:5000/api/grammar/v2 trả schema 2 và version trùng API Examples. Không thấy sai khác về cấu trúc ở các luồng đã chạy. Máy chủ nihongo-vocab-server.vercel.app trả HTML Cannot GET /api/grammar/v2/version. Cần cung cấp route V2 trên môi trường đích trước khi dùng tại đó. Kiểm tra CORS expose ETag và cho phép If-None-Match nếu dùng khác origin.
- node --test tests/*.test.js đạt 13/13, gồm tests/grammarV2.test.js và tests/grammarCache.test.js. Fixture từ API Examples và Axios adapter kiểm tra 304, cache đổi version, dedup, hủy, offline. Có kiểm tra key chữ, highlight, chuẩn hóa và storage hỏng.
- tests/grammarBrowser.mjs chạy bằng Chrome headless với playwright-core cài tạm, biến PLAYWRIGHT_PATH trỏ đến package nếu ở ngoài project. Đặt GRAMMAR_URL tới trang /grammar trên Vite dùng API local. Ảnh chụp thật trong [screens](screens/), gồm [trang chủ](screens/1440.png), [chi tiết](screens/375.png), [bài học](screens/768.png), [so sánh](screens/1024.png) và [bộ lọc](screens/filters.png).
- Cả 12 truy vấn trong yêu cầu có kết quả đầu khớp response API. Hai câu với そう trả sou.look và sou.report. Đã kiểm tra các mode, IME mô phỏng, phản hồi chậm, Escape, URL, Back/Forward, bài 1/25/26/46/50, nhiều locations, 404, nhóm 2–4 mẫu, rows, lưu và bỏ lưu sau reload, xóa lịch sử, phân trang, mất kết nối API mô phỏng. Không có tràn ngang khung Grammar tại các viewport đã đo.
- Chưa xác minh Safari/iOS thật, bàn phím ảo và giọng đọc thực tế. Chưa chạy hết các phiên Flashcard, Quiz, Typing, Exam, Vocabulary Review hoặc đánh giá tải hàng nghìn mẫu. Không có Review Grammar phía server, đồng bộ cloud hay bộ chia động từ tự động. Không sửa backend, MongoDB, favicon hoặc cấu hình môi trường, không deploy, commit hay push.
- ESLint đạt cho module và service. npm run build -- --outDir node_modules/.cache/grammar-final thành công trong 14,55 giây. Giữ nguyên dist. Chrome mở được /vocabulary, /kanji-worksheet, /kaiwa, /settings mà không có pageerror. Đây là kiểm tra tải trang, chưa kiểm tra toàn bộ thao tác học.
