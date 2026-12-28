# Kaiwa V2 · Báo cáo frontend

## 1. Kiến trúc trước khi nâng cấp

React Router đã có /kaiwa, /kaiwa/dialogue, /kaiwa/questions và hai route con practice, result. KaiwaQuestions cung cấp cấu hình và useKaiwaPractice qua Outlet. kaiwaApi dùng Axios chung. Bộ phát createKaiwaPlayback, Web Speech, shadowingMatch, JapaneseTtsProvider và các hàm đọc ghi storage đã có sẵn.

## 2. Kết quả audit

Đã đối chiếu KAIWA_V2_REPORT.md, routes, model Dialogue, Question, PracticeSession, kaiwaFields, các service Kaiwa, Admin và Evaluation, mẫu JSON minna-v2 và tests/kaiwaV2.test.js bên backend. Handler HTTP nằm trực tiếp trong router. Không sửa server hoặc ngân hàng.

Bản cũ chia sách theo mốc bài cố định, tải lại câu hỏi khi chuyển câu, dùng luyện đọc cho cả câu hỏi, lưu cả thứ tự và nháp trong tab, luyện lại bằng vòng cục bộ. Trang hội thoại hiện trạng thái chờ dù đã có DialoguePlayer. Có form thêm câu trả lời, chưa có form quản trị tạo câu hỏi trong các route Kaiwa. API trả followUps, không có trường followUpQuestions. API thống kê chỉ đếm isActive=true và không trả tổng số bài toàn giáo trình.

## 3. Kiến trúc hiện tại

Giữ nguyên route và Outlet. Trang cấu hình lấy thống kê từng quyển, tách lựa chọn hiển thị khỏi payload tạo phiên. Session quản lý trạng thái server. QuestionCard quản lý câu chính và ngữ cảnh phụ. FreeAnswer tách khỏi ShadowingPlayer. Trang hội thoại lấy danh sách rồi tải nội dung bài đã chọn. Role-play hiển thị trạng thái đang phát triển.

## 4. Tệp thay đổi

Trong src/pages/Kaiwa, đã sửa KaiwaPage.jsx, KaiwaQuestions.jsx, KaiwaUi.jsx, DialoguePlayer.jsx, LessonRangeSlider.css, QuestionConfigPage.jsx, QuestionPractice.jsx, QuestionPractice.css, QuestionResultPage.jsx, ShadowingPlayer.jsx, lessonRange.js, useKaiwaPractice.js và useKaiwaResource.js.

Ngoài ra có src/services/kaiwaApi.js, src/services/api.js (fallback khi thiếu URL dùng /api trên production và giữ cấu hình dev), src/pages/Settings/SettingsFooter.jsx. Không chỉnh .env. Tệp mới gồm các mục dưới đây, src/pages/Kaiwa/lessonRange.test.js, tests/kaiwaBrowser.mjs và báo cáo này.

## 5. Component, hook và service mới

- PracticeOptions.jsx, CustomQuestions.jsx, QuestionCard.jsx, FreeAnswer.jsx, SuggestedAnswers.jsx trong src/pages/Kaiwa.
- usePracticeMedia.js phối hợp giữa audio và micro. Dùng lại useKaiwaAudio và useKaiwaRecognition.
- kaiwaEvaluation.js và EvaluationFeedback.jsx chuẩn bị đầu vào và hiển thị cho provider tương lai. Chưa gắn vào luồng luyện.
- src/services/kaiwaCache.js quản lý dữ liệu nội dung và các GET đang chạy.

## 6. API đã tích hợp

Các đường dẫn bên dưới tính từ /api/kaiwa.

| Phương thức | Đường dẫn | Mục đích |
|---|---|---|
| GET | /questions/stats?textbook=… | Thống kê từng quyển |
| GET | /questions | Tra cứu thủ công theo textbook, lesson, q, limit |
| GET | /dialogues và /dialogues/:id | Danh sách và lượt thoại |
| POST | /admin/questions | Tạo câu custom với x-admin-key |
| POST | /questions/:id/suggested-answers | Bổ sung mẫu với x-admin-key và Idempotency-Key |
| POST | /practice-sessions | Tạo phiên |
| GET, PATCH | /practice-sessions/:id | Khôi phục hoặc lưu đánh giá |
| POST | /practice-sessions/:id/complete, /cancel, /retry | Kết thúc, hủy, tạo phiên luyện lại |

Không gọi GET /questions/:id khi chuyển câu. Không gửi khóa quản trị vào storage.

## 7. Hợp đồng đã xác minh

- API thành công trả success, message, data. Tạo phiên và retry trả 201. GET và PATCH trả 200.
- Stats trả textbook, lessons gồm lesson, total, textbookCount, customCount và totalQuestions ở bản mới. Thiếu totalQuestions thì dùng tổng các dòng, giới hạn lựa chọn tất cả ở 50 câu và tắt lọc từ khóa cùng trường mở rộng. Đây là dấu hiệu tương thích theo báo cáo backend, chưa có API khai báo phiên bản.
- Tạo phiên gửi textbook (minna_1 hoặc minna_2), lessons (mảng tối đa 50 bài hoặc all cho toàn quyển), source all, limit (1–50 hoặc all tối đa 1000 câu), shuffle boolean. Backend kiểm tra thêm kích thước 3,5 MB. Không gửi tùy chọn trình bày.
- data có sessionId, accessToken khi tạo, textbook, lessons, config, questionIds, questions, answers, currentIndex, status, startedAt, completedAt. question có jp và tùy chọn reading, vi. suggestedAnswers có id, jp và tùy chọn reading, vi, explanation, answerType. followUps chứa jp, reading, vi và relatedAnswers tham chiếu id mẫu.
- PATCH gửi questionId, selfAssessment known hoặc retry và userAnswer tối đa 1000 ký tự. Các thao tác phiên dùng Authorization Bearer. Retry trả sessionId và token mới. Không gửi âm thanh.
- Custom gửi source custom, textbook, lesson, question, suggestedAnswers với id riêng và tùy chọn topic, followUps. Form giới hạn 12 mẫu và 12 câu phụ theo schema. Sau khi tạo, làm mới thống kê và danh sách theo bài. Phiên đang luyện dùng snapshot ban đầu.

## 8. Phiên và lỗi

localStorage giữ cấu hình kaiwa.questions.v2. sessionStorage giữ một tham chiếu kaiwa.practice.v2 gồm sessionId, token, startedAt, index. Tiếp tục trong cùng màn hình dùng phiên đã tải, reload dùng GET. Mất tab hoặc xóa sessionStorage có thể làm mất quyền truy cập vì chưa có tra cứu theo tài khoản. TTL 30 ngày. Phiên completed mở kết quả, cancelled bị loại khỏi luồng luyện. Phiên mới thay thế tham chiếu cũ sau khi POST thành công.

Khóa thao tác trong khi ghi, không retry POST tự động. Lỗi tạo phiên giữ nguyên trang và lựa chọn. Xử lý 400, 401/403, 404, 409, 413, 422, 500, 503 và mất mạng. Khi ghi gặp 409, lấy lại phiên từ server. Nếu /retry hoặc /cancel trả 404, vô hiệu hóa thao tác và giữ tham chiếu để kiểm tra lại. Lỗi mạng không xóa phiên. Backend không cho sửa tự đánh giá đã lưu và yêu cầu đánh giá đủ trước khi hoàn thành. Điều hướng tự do không tự gán kết quả.

## 9. Cache và SWR

Dùng lại readStored, writeStored và useKaiwaResource. Cache kaiwa:content:v2 theo API base URL, bộ nhớ và localStorage. Hiển thị dữ liệu đã lưu, gọi GET nền và dùng chung promise theo key. Chỉ lưu phản hồi thành công. Khi cập nhật thất bại giữ bản cũ kèm cảnh báo. Áp dụng cho thống kê, danh sách và chi tiết hội thoại. Settings xóa cache nội dung Kaiwa và Ngữ pháp, giữ cấu hình và tiến độ. Session, transcript và mutation không thuộc cache.

## 10. Âm thanh và nhận diện

TTS dùng giọng và tốc độ chung, ưu tiên reading, hiragana rồi jp. Dùng clip khi có audioUrl. Phát toàn hội thoại, từng câu, lặp, tạm dừng. Khi phát âm thanh sẽ hủy lượt nhận diện, khi mở micro sẽ dừng âm thanh. Component giải phóng tài nguyên khi chuyển câu hoặc rời trang. Trình duyệt có thể chặn autoplay.

Tự trả lời không so với mẫu. Văn bản nhận diện được thu gọn và chỉ gửi khi người học chọn lưu kèm đánh giá. Mỗi mẫu có lượt nhận diện riêng, tỷ lệ khớp văn bản dùng shadowingMatch. Không đánh giá phát âm, ngữ nghĩa hoặc ngữ pháp.

## 11. Giao diện

Chọn quyển, khoảng bài, số câu và chế độ Nghe và đọc hoặc Chỉ nghe. Các nút Hiragana, nghĩa, nghe lại, tự trả lời và xem mẫu nằm trong phần luyện. Phím mũi tên trái/phải chuyển câu khi không nhập liệu hay mở hộp thoại. Câu phụ phụ thuộc mẫu chỉ mở khi người học chọn ý của mẫu đó. Câu phụ không thay đổi tiến độ chính. Trang tổng kết liệt kê các câu cần luyện lại. Không tính thời gian nói từ khoảng startedAt đến completedAt vì có thể gồm thời gian nghỉ.

## 12. Build, lint và kiểm thử

- npm run build với VITE_API_URL=/api thành công.
- node --test "src/**/*.test.js" đạt 74/74. Dự án không khai báo npm test.
- ESLint riêng các tệp Kaiwa, API và Settings đã sửa đạt. npm run lint toàn repo còn 44 lỗi, 8 cảnh báo tại 16 tệp ngoài phạm vi, gồm JPInput, MindMap, TopicManager, GrammarStructure và VocabStudy.
- tests/kaiwaBrowser.mjs chạy Chrome và WebKit với router Express thật, MongoDB cục bộ riêng, dữ liệu custom chỉ dành cho test, tự dọn database. Bao gồm phạm vi trống, chọn tất cả, inactive, hai chế độ, double-click, 500, reload, resume, câu trước/sau, mẫu, câu tiếp nối, known/retry, kết thúc, luyện lại, hủy, xung đột 409, mất mạng, hết hạn phía client, SWR khi 503, hội thoại và tạo custom nhiều mẫu.
- Web Speech và TTS dùng đối tượng mô phỏng trong test. Các lỗi mạng, 500 và 503 do Playwright tạo. Chưa xác minh âm thanh thực, micro vật lý hoặc dịch vụ sản xuất. Không chạy script import hay kích hoạt dữ liệu V2.

## 13. Responsive

Kiểm tra tràn ngang bằng Playwright ở 375×812, 768×1024, 1024×768 và 1440×900 trên Chrome và WebKit cho cấu hình, phần luyện có mẫu, kết quả và hội thoại. Kiểm tra chuyển theme tối/sáng. Sử dụng biến font Nhật của Settings và safe-area. Đây là viewport mô phỏng. Cần kiểm tra trên iPhone X và iPad thật về quyền mic, giọng Nhật đã cài, font, safe-area, xoay màn hình và phát tự động.

## 14. Đã hoàn thành

Luồng luyện nghe và trả lời, tự đánh giá, nhiều mẫu, luyện đọc, câu phụ theo ngữ cảnh, quản lý phiên, tổng kết, custom, hội thoại mẫu, SWR, xử lý lỗi và cấu hình chung đã được nối với contract local.

## 15. Còn chờ backend

Chưa deploy, chưa kích hoạt 125 câu. Lỗi POST 500 production chưa được sửa hoặc xác nhận lại trong nhiệm vụ này. API chưa có tổng bài toàn giáo trình, thống kê thời gian luyện thực, lưu tiến độ riêng cho câu phụ, mẫu trả lời lồng trong câu phụ, phiên role-play hoặc endpoint đánh giá AI. Không tự tạo dữ liệu thay thế.

## 16. Chạy local

Chạy backend với MongoDB thử nghiệm và PORT của môi trường. Không dùng database production. Ví dụ PowerShell ở repo frontend khi server đang chạy cổng 6000, chọn cổng thực tế nếu khác.

```powershell
$env:VITE_API_URL = "http://127.0.0.1:6000/api"
npm.cmd run dev
```

Mở /kaiwa. Nếu database chưa có nội dung active, trang hiển thị trạng thái trống. Để chạy kiểm thử độc lập, cần repo backend cùng cấp đã cài dependencies, MongoDB local cổng 27017, Playwright Core, Chrome và WebKit tương thích. Đặt PLAYWRIGHT_PATH trỏ tới playwright-core nếu chưa có trong node_modules rồi chạy node tests/kaiwaBrowser.mjs. Test tự mở Vite trên 5198 và Express trên cổng tạm.

## 17. Sau khi backend được deploy

1. Xác nhận VITE_API_URL của bản build trỏ tới API đã triển khai, hoặc /api khi có proxy cùng origin. Loại URL local khỏi cấu hình môi trường production.
2. Kiểm tra stats cả hai quyển và trạng thái trống trước khi nội dung được duyệt. Chỉ dùng các bài đã được cấp phép thử.
3. Với môi trường cho phép ghi, xác nhận POST tạo phiên trả 201, reload GET đúng ID, PATCH đánh giá, hoàn tất và retry. Thử hủy ở phiên riêng. Không ghi token, khóa hay transcript vào log.
4. Kiểm tra lại quyền micro, autoplay, font, theme và bố cục trên thiết bị thật. Thử mất mạng và khôi phục. Kiểm tra xóa cache giữ tiến độ.
5. Nếu vẫn gặp 500, ghi thời điểm, method, path và HTTP status để phía backend đối chiếu log Vercel. Không gửi lại POST liên tục.
