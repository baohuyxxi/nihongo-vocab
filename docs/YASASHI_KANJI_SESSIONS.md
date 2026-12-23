# Phiên Yasashi Kanji · 24/12/2026

Tài liệu này cập nhật phần lưu phiên và tab trong báo cáo hiệu năng. Chỉ thay đổi frontend.

## LocalStorage

Đặt K = `yasashi-n3-kanji`. Trước đây mỗi cấu hình có khóa `K:vocabulary:<bài>:<mode>:<hướng>:<limit>` và có thể phát sinh thêm `K:<reviewId>:cards`, `K:<reviewId>` hoặc `typingReviewProgress_v7:K:<reviewId>`. Số bản ghi tăng theo cấu hình và phiên.

| Chế độ | Snapshot | Tiến độ |
|---|---|---|
| Flashcard | `yasashi-n3-kanji:session:flashcard` | `yasashi-n3-kanji:progress:flashcard` |
| Quiz | `yasashi-n3-kanji:session:quiz` | `yasashi-n3-kanji:progress:quiz` |
| Typing | `yasashi-n3-kanji:session:typing` | `typingReviewProgress_v7:yasashi-n3-kanji` |

Mỗi chế độ giữ một phiên gần nhất. Tách tiến độ để tránh ghi lại nội dung toàn bộ thẻ mỗi lần lật. Typing dùng hàm getTypingProgressKey hiện có. Khi đã học cả ba chế độ, Chrome ghi nhận 6 bản ghi phiên và tiến độ, cộng 5 khóa tùy chọn `K:pairs`, `K:mode`, `K:directions`, `K:limit`, `K:enabled`. Khóa cuối lưu tab Kanji khi true, mặc định false cho Từ vựng. Cache overview vẫn ở IndexedDB.

Khi vào Kanji, migration kiểm tra namespace, cấu hình, hạn dùng, câu hỏi và tiến độ. Chọn phiên hợp lệ chưa hoàn thành gần nhất của mỗi chế độ theo updatedAt, sau đó dùng thời điểm của tiến độ, startTime hoặc ước tính từ hạn 7 ngày nếu thiếu thời gian. Khi thiếu timestamp, thứ tự sử dụng thực tế không thể xác minh tuyệt đối. Ghi dữ liệu thay thế trước khi dọn khóa cũ. Chỉ dọn khóa phụ theo mẫu ID MongoDB thuộc Yasashi Kanji. Bản ghi không nhận diện được có thể được giữ lại. Không dùng localStorage.clear().

## Tiếp tục và bắt đầu mới

- Tiếp tục ôn xuất hiện khi có phiên hợp lệ của chế độ đang chọn. Dùng cấu hình và câu hỏi đã lưu dù người dùng vừa đổi lựa chọn. Tải lại phiên dựa vào khóa điều hướng. Hai luồng này không POST tạo phiên.
- Bắt đầu ôn mới gửi đúng cấu hình hiện tại, không gửi reviewId. Nếu trả cùng ID đang lưu, đã hoàn thành, đã có tiến độ, lỗi HTTP hoặc dữ liệu không hợp lệ, giữ phiên cũ. Khi nhận ID khác với bộ câu hỏi đầy đủ, thay snapshot và đặt lại tiến độ riêng của chế độ đó.
- Đối chiếu mục sessionKey trong [hợp đồng API](KANJI_API_CONTRACT.md) và hàm yasashiSession trong backend. Hai POST local liên tiếp cùng cấu hình trả cùng reviewId và expiresAt. Backend tra sessionKey duy nhất và chỉ tạo khi chưa có. Không thể đảm bảo một ID lạ chưa từng được cấp trên thiết bị khác hay trong cấu hình đã bị thay thế nếu tiến độ máy chủ vẫn bằng 0.
- Đề xuất backend hỗ trợ forceNew rõ ràng, cấp reviewId khác và trả cờ created. Cần xử lý ràng buộc unique của sessionKey để giữ phiên cũ khi tạo thất bại và tránh ghi đè phiên người dùng khác. Chưa sửa backend.

## Xác minh

- Chrome với API local, hai cấu hình 10 và 20 từ cho từng chế độ. Sau thay thế, cả ba bắt đầu ở câu đầu. Quiz và Typing tiếp tục đúng câu 2. Riêng phản hồi complete cho câu Quiz được mô phỏng để không ghi đáp án lên lịch sử dùng chung.
- Flashcard chương 2 giữ tiến độ 1/130, hàng đợi chưa nhớ và vị trí sau tải lại và thoát. Khi backend trả cùng ID, phiên cũ vẫn tiếp tục được. Chặn POST tạo phiên Typing cũng giữ được phiên trước đó. Hai tab được khôi phục sau tải lại.
- Migration trên Chrome với hai bộ thẻ cũ giảm từ 4 bản ghi xuống 2, giữ đúng mặt và vị trí thẻ của phiên gần nhất. Nút tiếp tục ẩn sau khi hoàn thành. Kiểm thử tự động bao gồm migration Quiz, Typing, lỗi quota và tính độc lập của khóa nguồn khác.
- Đã mở và lật Flashcard Minna, Mimi Kara, Yasashi Vocabulary và Sou Matome trên Chrome. Build thành công, ESLint đạt trên tệp thay đổi và Node test đạt 61/61. Không import hay deploy. API local có thể lưu lịch sử mở phiên khi kiểm thử.
