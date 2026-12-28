# Font chữ tiếng Nhật trong Minna

## Cách dùng

Vào **Cài đặt → Giao diện → Font chữ tiếng Nhật**. Chọn một trong năm thẻ để áp dụng ngay. Trạng thái tải và bản xem trước nằm cạnh danh sách trên màn hình rộng hoặc bên dưới trên điện thoại. **Khôi phục font mặc định** chọn lại UD Digi Kyokasho. Nếu không có font này, giao diện báo rõ việc dùng font dự phòng.

![Đối chiếu cùng bộ chữ trên Chrome Windows](japanese-font-samples.png)

Ảnh trên là kết quả trình duyệt vẽ chữ thật trên máy Windows thử nghiệm có cài UD. Trong ứng dụng, phần xem trước dùng văn bản sống.

## Nguồn và quyền sử dụng

| Lựa chọn | Nguồn | Trọng lượng | Tình trạng |
| --- | --- | --- | --- |
| UD Digi Kyokasho | [Microsoft Typography](https://learn.microsoft.com/en-us/typography/font-list/ud-digi-kyokasho) | R 400, B 700 | Chỉ dùng bản cài sẵn mà trình duyệt truy cập được |
| Noto Sans JP | [OFL của Noto Sans JP](https://github.com/google/fonts/blob/main/ofl/notosansjp/OFL.txt) | Biến thiên 100–900 | WOFF2 tự lưu trữ |
| Noto Serif JP | [OFL của Noto Serif JP](https://github.com/google/fonts/blob/main/ofl/notoserifjp/OFL.txt) | Biến thiên 200–900 | WOFF2 tự lưu trữ |
| Klee One | [OFL của Klee One](https://github.com/google/fonts/blob/main/ofl/kleeone/OFL.txt) | 400, 600 | WOFF2 tự lưu trữ |
| BIZ UDPGothic | [OFL của BIZ UDPGothic](https://github.com/google/fonts/blob/main/ofl/bizudpgothic/OFL.txt) | 400, 700 | WOFF2 tự lưu trữ |

[Quyền phân phối font Windows](https://learn.microsoft.com/en-us/typography/fonts/font-faq) không mặc nhiên bao gồm tự lưu trữ webfont. Không trích xuất, chuyển đổi hay đóng gói UD từ Windows. Muốn dùng UD trên thiết bị chưa cài, cần nhà cung cấp cấp file WOFF2 Regular/Bold và giấy phép webfont cho phép tự lưu trữ trên tên miền triển khai, hoặc dịch vụ nhúng hợp lệ. Chưa có các tài sản đó. Cần thêm nguồn được cấp phép vào cấu hình UD khi có quyền. Không đổi ID mặc định sang font khác.

Bốn bộ còn lại lấy nguyên bản từ @fontsource-variable/noto-sans-jp, @fontsource-variable/noto-serif-jp, @fontsource/klee-one và @fontsource/biz-udpgothic, cùng phiên bản 6.0.0. [SIL OFL 1.1](https://openfontlicense.org/open-font-license-official-text/) cho phép nhúng và phân phối kèm phần mềm theo điều kiện giấy phép. Giữ nguyên thông báo bản quyền và bản giấy phép của từng gói trong public/fonts/japanese. Không thêm dependency runtime hay yêu cầu CDN.

## Cơ chế

- src/contexts/japaneseFont.js quản lý ID, tên, kiểu chữ, nguồn, trọng lượng, trạng thái, bộ nhớ tải và đồng bộ giữa tab. Khóa localStorage riêng là nihongo-vocab-japanese-font. ID trống hoặc không hợp lệ dùng ud-kyokasho. Khi không ghi được, lựa chọn vẫn có hiệu lực trong trang hiện tại. Không gọi API.
- src/index.jsx khởi tạo trước khi dựng React. Tailwind dùng biến --font-japanese trước chuỗi font UI gốc. FontFace chỉ áp dụng cho các dải Unicode tiếng Nhật, gồm kana, Han, dấu câu Nhật và dạng chữ toàn chiều rộng. Ký tự Latin, dấu tiếng Việt, emoji và icon giao diện vẫn dùng font UI. Cách này bao phủ cả nội dung API mới thêm, ruby, rt và input mà không sửa văn bản. Chữ Hán dùng chung Unicode với tiếng Trung cũng chịu cấu hình này. Hình ảnh và đường nét SVG không phải chữ nên không đổi.
- Font được đăng ký theo nhu cầu với display swap. Xác minh tải mặt thường trước khi báo sẵn sàng. Trọng lượng thiếu được trình duyệt ghép với mặt gần nhất, chẳng hạn 500 dùng 400 trên cặp 400/700 và 700 dùng 600 trên Klee One. Kiểu đậm có thể được trình duyệt tổng hợp khi không có trọng lượng tương ứng. Các thành phần tự co chữ đo lại sau khi thay font hoặc tải xong.
- Bộ tài sản gồm 32 WOFF2 và 4 giấy phép, tổng 11.672.068 byte trên đĩa. Mỗi font có mặt chính và các phần bổ sung 70, 80, 87 cho 亻, 忄, 氵 độc lập. Trình duyệt yêu cầu phần bổ sung theo glyph. Hai phần 6 và 21 cho mẫu 海 và 泊 trên mỗi thẻ chỉ được nạp khi mở Cài đặt, tối đa 131.440 byte cho tám tệp mẫu. Thẻ chưa tải được mẫu ghi “Mẫu chung”. Không dùng trạng thái tải mẫu để kết luận font chính đã sẵn sàng.

## Tệp thay đổi trong phạm vi font

- Thêm src/contexts/japaneseFont.js, src/pages/Settings/JapaneseFontSettings.jsx, public/fonts/japanese/, tests/japaneseFontBrowser.mjs, báo cáo này và docs/japanese-font-samples.png.
- Sửa src/index.jsx, src/index.css, tailwind.config.js và src/pages/Settings/SettingsPage.jsx để khởi tạo, áp dụng và chọn font.
- Sửa src/components/flashcard/KanjiText.jsx, src/components/flashcard/FlashCardBackKanji.jsx, src/utils/observeTextSize.js và src/pages/MyLessons/KanjiWorksheet/kanji-worksheet.css để bỏ ghi đè riêng và đo lại chữ.
- Không thay đổi backend, dữ liệu, cách đọc, nội dung furigana hoặc thuật toán ôn tập.

## Xác minh và giới hạn

- Build Vite production trong node_modules/.cache/jp-build. ESLint các tệp JS và JSX liên quan. Bộ Node chạy bằng node --test tests/*.test.js.
- Chạy node tests/japaneseFontBrowser.mjs node_modules/.cache/jp-build với playwright-core có sẵn hoặc trỏ PLAYWRIGHT_PATH tới gói. Chrome và WebKit trên Windows kiểm tra năm lựa chọn, đổi font tức thì, F5, chuyển sang Grammar, khôi phục mặc định, ID lạ, mô phỏng thiếu UD và lỗi tải webfont rồi thử lại. Kiểm tra giao diện sáng/tối ở 375×812, 768×1024 và 1440×900. Kiểm tra component KanjiText và FlashcardJapaneseText có ruby, chiều rộng và cỡ chữ ở kích thước iPad.
- Chrome DevTools xác nhận UD Digi Kyokasho N-R và N-B thực sự vẽ 42 glyph mẫu trên máy thử. Các chữ 泊, 海, 洗, 池, 注, 泳 và 湖 hiển thị bộ Thủy trong chữ. Khi hiển thị rời, ba bộ 氵, 亻, 忄 dùng Microsoft YaHei trên máy thử với UD. Bốn webfont có đủ năm bộ rời sau khi thêm phần bổ sung. So sánh font thực tế của “Tiếng Việt English 🔊” không thấy thay đổi khi chuyển font. Ký tự hiếm ngoài tập đã kiểm tra có thể dùng fallback theo thiết bị.
- WebKit trên Windows không thay thế Safari thật. Chưa xác nhận trực tiếp trên macOS, iPhone X hoặc iPad Pro 9.7, chưa kiểm tra từng màn hình với dữ liệu production hoặc bản in vật lý.
- Kết quả cuối cùng ngày 28/12/2026 đạt build production, ESLint, 13/13 test Node và hai lượt kiểm tra trình duyệt Chrome, WebKit. Một lượt WebKit trước đó hết thời gian chờ nút ổn định ở mốc 10 giây. Chạy lại với ngưỡng 30 giây đã đạt, không bỏ bước kiểm tra.
