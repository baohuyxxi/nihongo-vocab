# Luyện viết Kanji Yasashi N3

Triển khai backend cùng phiên bản trước khi bật giao diện mới. Các phiên viết cũ trên thiết bị vẫn dùng bản lưu cục bộ đến khi kết thúc. Không cần migration.

## V1.1 · Luyện viết và tự đánh giá

Kiểm tra cho nhận xét về chữ vừa viết. Chỉ Đã nhớ (2) mới hoàn thành một chữ. Chưa nhớ (1) giữ chữ trong danh sách cần luyện, chuyển tới chữ chưa nhớ kế tiếp và quay vòng khi cần. Nếu chỉ còn một chữ, thao tác này mở lượt luyện mới cho chính chữ đó. Có thể thay đổi đánh giá khi phiên còn hoạt động. Nút trước/sau chỉ di chuyển và xóa vùng vẽ. Vị trí lưu trên trình duyệt theo reviewId và revision. Nếu mất bản lưu, máy chủ khôi phục danh sách và kết quả, giao diện mở chữ còn lại đầu tiên.

Bản cũ so từng nét độc lập, loại cả chữ khi lệch thứ tự và đếm mỗi lần nhấc bút thành một nét. V1.1 chuẩn hóa chung và lấy 33 điểm cách đều theo độ dài cung. Thuật toán ghép một-một tối thiểu hóa tổng sai lệch vị trí, cho phép phát hiện hoán đổi và đánh giá hướng riêng. Sai thứ tự hoặc đảo hướng với cấu trúc còn phù hợp nhận Cần cải thiện. Thiếu nét, lệch cấu trúc lớn hoặc thừa nét lớn nhận Chưa đạt.

Các ngưỡng ở src/utils/writingTolerance.js. Sai số đầu/cuối tăng từ 16% lên 20% cạnh dài toàn chữ, sai số trung bình mỗi nét từ 11,5% lên 14%, độ dài chấp nhận 42–195% thay cho 50–165%. Độ cong có trần 18% thay cho 14,5%. Vẫn kiểm tra trung bình toàn chữ để tránh đạt khi nhiều nét cùng lệch.

Raw strokes là các đường gốc trong bộ nhớ của WritingPad và WritingReview. Undo/Redo tác động từng đường. Effective strokes chỉ được tạo khi kiểm tra. Hai lần viết liên tiếp cách nhau tối đa 1,6 giây phải cùng khớp rõ ràng với một nét mẫu, cùng hướng, tương đồng về độ dài, điểm đầu/cuối và ít nhất 85% điểm tương ứng gần nhau. Giữ đường sau cho việc chấm và báo số lượt đồ lại. Khi thiếu thời gian hoặc có nhiều nét mẫu cạnh tranh, ưu tiên giữ riêng. Đây là quy tắc hình học, có thể bỏ sót nét đồ muộn hoặc nét sửa ngắn.

## API

- Dùng `GET /api/kanji-curriculum` và `GET /api/kanji-curriculum/entries` để chọn chương, bài và chữ. Trường `Kanji.strokes` chỉ là số nét.
- Tạo bằng `POST /api/kanji/review-session` với `curriculum: "yasashi-n3-kanji"`, `mode: "writing"`, `contentType: "kanji"`, `selections` gồm các cặp chapter/lesson, `kanjiIds`, `limit` (null cho tất cả), `clientId` dạng UUID và `directions` gồm một giá trị meaning, reading hoặc combined.
- Tiếp tục bằng cùng endpoint với riêng `reviewId`. Máy chủ trả các câu còn lại, kết quả tích lũy, revision và tiến độ. Mỗi trình duyệt giữ liên kết đến phiên viết mới nhất. Một cấu hình đang hoạt động trên cùng thiết bị dùng lại cùng phiên. Sau khi hoàn thành, tạo lại sẽ có ID mới. TTL là 7 ngày từ khi tạo.
- POST /api/kanji/review-session/complete giữ reviewId, itemId, revision, seconds và bổ sung action. Với check gửi grade, order, direction, shape, chỉ cập nhật lần viết. Với known hoặc retry, cập nhật results[].memory độc lập và giữ điểm lần kiểm tra trước. Mỗi chữ có một kết quả. Các yêu cầu V1 không có action vẫn theo quy tắc cũ. Khi gặp HTTP 409, tải lại để lấy revision hiện tại.
- Dữ liệu phiên trả thêm data.deck theo thứ tự selectedIds. data.questions vẫn chỉ gồm chữ chưa hoàn thành. Triển khai backend V1.1 trước frontend. Bộ patch V1 cũ không chứa các thay đổi V1.1. Backend cần src/services/kanjiWriting.service.js và src/models/KanjiReviewHistory.js mới. Không cần migration.

## Dữ liệu và kiểm thử

Đường SVG đã trích xuất nằm ở `public/kanjivg`. Xem nguồn, phiên bản và giấy phép CC BY-SA 3.0 trong `NOTICE.txt`. Bộ chấm chạy trên trình duyệt, lấy mẫu theo độ dài cung và chuẩn hóa vị trí, tỉ lệ toàn chữ. Máy chủ chỉ lưu kết quả tự luyện do trình duyệt gửi. Nét vẽ đang viết dở sẽ mất khi tải lại.

Chạy thử với backend riêng có dữ liệu Yasashi chương 1 bài 3 và chương 2 bài 1. Đặt VITE_KANJI_PROXY trỏ tới backend, chạy Vite tại 127.0.0.1:5179 và đặt PLAYWRIGHT_PATH trỏ tới playwright-core có Chrome và WebKit tương thích. Kịch bản tạo phiên thật trong cơ sở dữ liệu kiểm thử.

```sh
node tests/kanjiWritingBrowser.mjs
node tests/kanjiWritingBrowser.mjs webkit
```
