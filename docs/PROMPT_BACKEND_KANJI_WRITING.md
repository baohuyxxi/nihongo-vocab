# Hoàn thiện backend Luyện viết Kanji Yasashi Sensei N3

Bạn đang làm việc trong repo Node.js, Express, MongoDB, Mongoose `nihongo-vocab-server`. Hãy kiểm tra, triển khai phần còn thiếu và chạy kiểm thử thực tế cho chế độ Writing. Frontend đã tích hợp theo hợp đồng bên dưới. Hãy thực hiện đến khi có kết quả kiểm thử và báo cáo, không dừng ở kế hoạch.

## 1. Kiểm tra trước khi sửa

Kiểm tra git status và diff. Đọc routes, controller, service ôn Kanji, service Yasashi, các model Kanji, KanjiVocabulary, KanjiCurriculumEntry và KanjiReviewHistory. Xác nhận route thực tế trong src/routes/index.js.

Bản vá đi kèm `kanji-writing-backend.patch` chứa thay đổi cho đúng ba tệp sau.

- src/models/KanjiReviewHistory.js
- src/services/kanjiReview.service.js
- src/services/kanjiWriting.service.js (tệp mới, nhớ đưa vào thay đổi bàn giao)

Workspace gốc đã có các thay đổi này. Nếu dùng chính workspace đó, hãy rà soát và bổ sung kiểm thử. Nếu dùng checkout khác, chạy từ gốc backend với đường dẫn thực của patch.

```sh
git apply --reverse --check kanji-writing-backend.patch
git apply --check kanji-writing-backend.patch
```

Đây là hai phép kiểm tra độc lập. Nếu kiểm tra ngược thành công thì mã đã có, bỏ qua bước áp dụng. Chỉ chạy `git apply kanji-writing-backend.patch` khi kiểm tra xuôi thành công và mã chưa có. Nếu cả hai thất bại, đối chiếu từng phần và tích hợp thủ công, giữ nguyên các chỉnh sửa khác. Không reset repo. Nếu không nhận được patch, triển khai theo hợp đồng dưới đây.

## 2. Hợp đồng frontend

Giữ nguyên API lấy giáo trình và danh sách chữ qua GET /api/kanji-curriculum và GET /api/kanji-curriculum/entries. Dùng dữ liệu thật từ lessonEntries, chỉ nhận Kanji đang hoạt động, thuộc đúng cặp chương và bài đã chọn, có đủ nghĩa hoặc cách đọc theo hướng. Không tạo endpoint mới.

### POST /api/kanji/review-session

Ví dụ dưới đây dùng ký hiệu giữ chỗ. Khi test hãy lấy ID thật từ entries và UUID của thiết bị thử nghiệm.

```json
{
  "curriculum": "yasashi-n3-kanji",
  "contentType": "kanji",
  "mode": "writing",
  "selections": [{"chapter": 1, "lesson": 3}, {"chapter": 2, "lesson": 1}],
  "kanjiIds": ["<ObjectId của Kanji thứ nhất>", "<ObjectId của Kanji thứ hai>"],
  "directions": ["combined"],
  "limit": null,
  "clientId": "<UUID>"
}
```

- Chỉ nhận một hướng meaning, reading hoặc combined. Limit nguyên dương hoặc null để lấy tất cả. Loại ID trùng trước khi chọn ngẫu nhiên. Lưu thứ tự câu để resume không bị xáo lại.
- Cùng clientId và cấu hình tương đương phải dùng lại phiên đang hoạt động, kể cả khi đổi thứ tự mảng ID hoặc gửi đồng thời. Thiết bị khác không dùng chung phiên. Phiên đã hoàn thành hoặc hết hạn cho phép tạo ID mới. Dùng TTL 7 ngày hiện có.
- Resume gửi riêng `{"reviewId":"<ID phiên>"}` tới cùng endpoint. Không yêu cầu gửi lại cấu hình, kể cả khi phiên đã hoàn thành. Không tạo phiên khi ID sai, hết hạn hoặc không tồn tại.
- Trả ở cấp gốc success, reviewId, expiresAt, curriculum, mode, contentType, selections, kanjiIds, directions, limit, progress và data. Giữ nguyên danh sách kanjiIds của cấu hình kể cả khi limit nhỏ hơn số chữ đã chọn.
- progress gồm total, selectedVocabs, reviewedVocabs, remaining, completed. data gồm mode, revision, questions và results. revision bắt đầu từ 0. questions chỉ chứa câu còn lại. Mỗi câu có id là ID Kanji dạng chuỗi, kanji, direction, các mảng meanings, hanViet, on, kun và examples. Mỗi ví dụ có word, hiragana, meaning. Dùng mảng rỗng khi không có ví dụ.

### POST /api/kanji/review-session/complete

```json
{
  "reviewId": "<ID phiên>",
  "itemId": "<ID Kanji đầu hàng đợi>",
  "revision": 0,
  "seconds": 12,
  "grade": "good",
  "order": true,
  "direction": true,
  "shape": true
}
```

Ở đây direction là cờ đúng hướng nét. Frontend chấm hình học bằng KanjiVG và gửi kết quả tự luyện. Backend chỉ lưu trường hợp lệ, không lưu nét thô, ảnh Canvas hay SVG.

- good khi cả ba cờ đúng. failed khi sai thứ tự hoặc thiếu nét. improve khi đúng thứ tự nhưng sai hướng hoặc hình dạng. ungraded dành cho chữ thiếu mẫu, không tính đạt.
- failed và improve giữ nguyên câu để thử lại. good và ungraded chuyển câu. Tăng revision sau mỗi lần ghi hợp lệ. Cập nhật nguyên tử theo reviewId, revision và trạng thái để chống ghi trùng. Từ chối sai câu hoặc revision cũ bằng HTTP 409, phiên hết hạn còn trong DB bằng 410, ID không tồn tại bằng 404, payload sai bằng 400.
- Trả success và data gồm reviewId, revision mới, completed (đã chuyển khỏi câu hiện tại), result. result gồm kanjiId, grade, order, direction, shape, seconds và attempts tích lũy, completions, needsPractice. ungraded không tăng attempts hay completions. Khi hết câu, đặt trạng thái phiên completed.

## 3. Kiểm thử và bàn giao

Thêm test hồi quy backend cho Writing trong repo. Chạy test Kanji hiện có và kiểm thử HTTP với MongoDB riêng dùng dữ liệu Yasashi thật. Không dùng DB production, không tạo mock API, không sửa dữ liệu Minna hay Yasashi. Không đổi hành vi Flashcard, Quiz, Typing hoặc Sou Matome. Không cần migration cho các trường tùy chọn mới.

Kiểm tra cả ba hướng, giới hạn câu, ID ngoài bài, hai yêu cầu tạo đồng thời, thử sai rồi đúng, ghi lại revision cũ, reload bằng reviewId, thiếu mẫu, kết thúc và tạo lại. Ưu tiên 泊, 海, 洗, 池, 注, 勉, 強 nếu có trong dữ liệu. Đảm bảo kết quả lưu không chứa points hoặc ảnh.

Báo cáo tệp đã sửa, API thực tế, lệnh test và kết quả, phần chưa kiểm chứng, yêu cầu triển khai và thay đổi frontend nếu thật sự cần. Phân biệt rõ chạy cục bộ với đã triển khai lên máy chủ. Không tự deploy.
