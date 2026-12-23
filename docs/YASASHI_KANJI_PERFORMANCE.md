# Yasashi Sensei N3 Kanji · Kiểm tra frontend 24/12/2026

## Network

Đếm riêng request Kanji trên Chrome với backend local, chọn ba bài chương 2, Flashcard Nhật → Việt, không giới hạn. Các hàng mô tả tình huống riêng, không cộng dồn.

| Thao tác | Trước | Sau |
|---|---:|---:|
| Vào trang từ vựng khi trước đó đã bật Kanji và lưu lựa chọn | 3 | 0 |
| Vào tab Kanji với bài đã chọn | 3 | 1 khi cache hết hạn hoặc trống, 0 khi còn hạn |
| Từ trang cấu hình đến thẻ đầu tiên, chưa có cache và phiên | 4 | 2 |
| Đã nhớ 10 lần | 10 | 0 |
| Chưa nhớ | 0 | 0 |
| Tải lại phiên Flashcard có snapshot hợp lệ | 1 | 0 |

Đã đo 4 request ban đầu và các số sau sửa trên trình duyệt. Số POST từng thẻ và tải lại trước sửa dựa trên nhánh gọi API cũ. Khi chưa lưu lựa chọn, bản cũ chỉ tải overview nếu Kanji đang bật.

Trang cấu hình bỏ cả GET entries và vocabulary. Tab Kanji chủ động tải GET /kanji-curriculum khi cần. Chỉ Quiz mới cần lấy thêm vocabulary cho cách đọc và Hán Việt khi tạo phiên. Phiên mới dùng POST /kanji/review-session. Không còn lấy chi tiết trước để lọc hướng hình ảnh hay cách đọc, nên cấu hình không có câu phù hợp có thể bị từ chối khi mở phiên.

## Mục lục, cache và tiến độ

- Trong src/constants/yasashiN3.js, YASASHI_KANJI_CHAPTERS dùng chung mục lục cố định với Yasashi. Tám chương đầu mỗi chương ba bài, chương 9 hai bài. YASASHI_KANJI_LESSONS là danh sách phẳng. Backend quyết định bài có dữ liệu qua vocabularyCount.
- IndexedDB V1.4 lưu overview riêng trong 5 phút. Hiển thị cache cũ trước khi cập nhật ngầm, gộp request cùng khóa, kiểm tra thứ tự phản hồi và hủy khi rời tab. Lựa chọn và nút mở phiên độc lập với overview.
- FlashcardReview dùng hàng đợi, index, repeatMap và FlashcardProgress hiện có. Lưu bộ thẻ một lần theo reviewId. Snapshot theo phạm vi lưu cấu hình, thứ tự ID, mặt thẻ, vị trí, luyện nghe, số đã nhớ, ID chưa nhớ còn trong hàng đợi, số lần lặp, thời gian và hoàn thành. Tiến độ tính theo thẻ, một từ có thể có nhiều hướng. Tải lại trang tổng kết vẫn giữ kết quả. Mở lại sau khi đã hoàn thành có thể nhận cùng reviewId do backend dùng lại cấu hình.
- Backend hiện chỉ hỗ trợ complete từng câu. Flashcard Yasashi Kanji không gửi POST complete, nên lịch sử máy chủ và thiết bị khác không nhận tiến độ này. Quiz và Typing giữ đồng bộ từng câu. Các lần thử tạo phiên dùng API local thông thường, có thể tạo bản ghi phiên. Không sửa backend, import hoặc deploy.

## So sánh response thực tế

Kích thước là byte UTF-8 của JSON đã giải nén. Mỗi chương chọn cả ba bài, hướng Nhật → Việt.

| Chế độ | Chương 1, 109 câu | Chương 2, 130 câu | Số trường mỗi câu |
|---|---:|---:|---:|
| Flashcard | 56.079 | 65.952 | 6 |
| Quiz | 36.404 | 44.368 | 8 |
| Typing | 78.906 | 94.165 | 19 |

Flashcard có từ dài tối đa 5 và 6 ký tự, nghĩa dài tối đa 30 và 36 ký tự. Cả hai chương đều có hiragana và readings, cách đọc dài tối đa 8 ký tự. Có 100 và 124 thẻ có ví dụ, tối đa 2 ví dụ. Có 98 và 123 thẻ có segments, tối đa 1 segment. Các mảng này có thể rỗng. Flashcard không có acceptedAnswers hoặc choices. Quiz có 1 đáp án chấp nhận và 4 lựa chọn, Typing có 1 đáp án chấp nhận và không có choices.

## Trang trống và giới hạn xác minh

Parse và chuẩn hóa hai bộ Flashcard thành công. Chưa có bằng chứng tràn bộ nhớ hay lỗi dữ liệu riêng chương 2. Đã rà soát lật thẻ 3D, animation, overflow, backdrop blur, giao diện tối và trạng thái tải. Màn hình tải phiên là khối nội dung bình thường. Chưa có bằng chứng lỗi compositor trên Safari nên giữ CSS.

Trong Chrome, mô phỏng lỗi ghi quota khi lật thẻ hoặc thiếu ResizeObserver đều làm mất giao diện trước sửa. Sau sửa, lỗi ghi chuyển sang bộ nhớ tạm và hiện cảnh báo có thể mất tiến độ khi tải lại. Nếu thiếu ResizeObserver, ứng dụng đo lại chữ khi cửa sổ đổi kích thước. Hai thử nghiệm này không xác định được nguyên nhân trên iPhone X.

Chưa có iPhone X Safari hoặc iPad Pro 9.7 Safari thật để kiểm tra. Khi có thiết bị, cần kiểm tra từng chương với Web Inspector, ghi phiên bản iOS, exception đầu tiên, dung lượng lưu trữ và dấu hiệu tab bị hệ điều hành đóng. Thử lại với giao diện sáng và tối, giữ dữ liệu phiên cũ để đối chiếu.

## Kiểm thử

- Chrome desktop và Chrome mô phỏng cảm ứng 375 × 812 trên Windows. Chương 2 đã kiểm tra phím điều hướng, lật, chưa nhớ, 10 lần đã nhớ, tải lại, thoát, tiếp tục, thẻ lặp cuối hàng, tổng kết 130/130, ôn lại và phiên 10 thẻ. Đã bật luyện nghe, đổi Furigana và kiểm tra hiển thị Hán Việt. Chưa đánh giá chất lượng âm thanh.
- Giữ overview chậm 9 giây vẫn vào được phiên và tiếp tục. Sáu bài, ba hướng tạo 714 thẻ. Sau một lần chưa nhớ và một lần đã nhớ, bộ thẻ chiếm 364.177 đơn vị UTF-16, tiến độ 32.178. Chặn API rồi tải lại vẫn khôi phục đúng thẻ ở 1/714.
- Quiz và Typing chương 2 mở và tải lại đúng câu đầu, không gọi lại API tạo phiên. Kiểm tra nhanh mở và lật Flashcard Minna, Mimi Kara, Yasashi Vocabulary và Sou Matome. Chưa chạy hết mọi chế độ của từng nguồn.
- npm run build thành công. Node test đạt 61/61. ESLint đạt trên các tệp nguồn đã sửa.
