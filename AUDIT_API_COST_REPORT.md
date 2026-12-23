# Kiểm toán API và chi phí Minna no Nihongo

Ngày 17/12/2026 · Phân tích tĩnh trên máy phát triển

**Không tìm thấy luồng gọi Google Cloud trong mã hiện có.** Ưu tiên đối chiếu hóa đơn với dự án và SKU thực tế. Trong ứng dụng, nơi cần kiểm soát trước tiên là upload Cloudinary. Mỗi tệp được chuyển tới nhà cung cấp trước khi controller xử lý, chưa thấy giới hạn ở tầng ứng dụng.

## 1. Tổng quan

| Chỉ số | Kết quả |
|---|---|
| Dịch vụ bên ngoài có luồng sử dụng hiện tại | **6** gồm Vercel, MongoDB Atlas, Cloudinary, Placehold, Web Speech tổng hợp và Web Speech nhận dạng |
| Có khả năng phát sinh phí hạ tầng trong 6 mục | **3** gồm Vercel, Atlas, Cloudinary. Chưa xác định gói, định mức hay số tiền |
| Google Cloud có bằng chứng tích hợp trực tiếp | **0** |
| Chưa xác định nhà cung cấp hoặc trạng thái mạng khi chạy | **2/6** là hai chức năng Web Speech |
| Tích hợp bổ sung không thấy nối vào luồng hiện tại | **4** gồm Azure Speech, VOICEVOX, AivisSpeech và jsDelivr qua Hanzi Writer |

Tổng cộng 10 mục kiểm kê. Đếm theo dịch vụ, gộp hai phần hosting Vercel, tách TTS và STT vì khác trigger. Không cộng API nội bộ hay URL media tùy dữ liệu thành nhà cung cấp mới. “Đang dùng” nghĩa là có đường gọi trong mã hoặc cấu hình build phù hợp. Không có log để xác nhận lưu lượng production. Hai engine tự host có thể tiêu tốn tài nguyên và Azure có thể tính phí nếu đưa trở lại.

FE là thư mục chứa báo cáo, BE là `../nihongo-vocab-server`. Đường dẫn mã dưới đây tính từ `src/` của từng bên, trừ tệp ghi rõ ở gốc. Đã rà mã, routes, scripts, cấu hình, tên biến môi trường, manifest, lockfile, tài nguyên và bản FE dist sẵn có. Đọc thêm mã thư viện ở nơi SDK tự tạo request. Không chạy app, build, test, script hay truy vấn dịch vụ. Không có dữ liệu hóa đơn, biến triển khai từ xa, nội dung DB hoặc lịch sử các bản deploy. Không tra đơn giá.

## 2. Danh sách API và dịch vụ

| Dịch vụ và nhà cung cấp | File, hàm và endpoint | Trigger và tần suất | Chi phí, rủi ro và trạng thái |
|---|---|---|---|
| Hosting và Functions · Vercel | FE gốc vercel.json:2–4, services/api.js:3–13, axios.create với VITE_API_URL. BE gốc vercel.json:2–13 chuyển tới server.js, routes/index.js:14–30 đăng ký /api/* | Tải SPA, chunk, tài nguyên và mỗi request API. Bản FE dist/assets chứa hostname backend vercel.app | Có thể tính theo tài nguyên và lưu lượng, trung bình. Có cấu hình và đích build, chưa xác nhận deploy đang chạy |
| MongoDB Atlas · MongoDB | BE server.js:11 → config/db.js:5 mongoose.connect(MONGO_URI). Tên miền trong cấu hình cục bộ khớp Atlas. controllers/vocab.controller.js:338 và services/vocab/vocab.crud.service.js:101–167 đọc, ghi theo lô | Khởi tạo tiến trình hoặc instance mới, sau đó truy vấn theo route. Một HTTP request có thể tạo nhiều thao tác DB | Có thể tính theo cụm, tài nguyên, lưu trữ và truyền dữ liệu, cao. Đang dùng |
| Media · Cloudinary | FE pages/Settings/VocabManager/VocabImageManager.jsx:615 → components/ImageUpload.jsx:21 hoặc components/vocab-table/cells.jsx:126 → services/upload.service.js:7–12 uploadMedia → POST /api/cloudinary/upload. BE routes/cloudinary.routes.js:7 → middleware/upload.js:5–13 → node_modules/multer-storage-cloudinary/lib/index.js:128 uploader.upload_stream → controllers/cloudinary.controller.js:3–18 | Một POST ứng dụng và một luồng upload cho mỗi tệp được xử lý. Trình duyệt tải riêng ảnh từ URL đã lưu | Có thể tính theo dung lượng, phân phối và xử lý, cao. Đang dùng |
| Ảnh thay thế · Placehold | FE pages/MyLessons/TopicManager/TopicManagerPage.jsx:149–182 fetchData tạo https://placehold.co/600x400?text=… khi thiếu ảnh. VocabularyDraggable.jsx:90 và TopicManagerPage.jsx:685–687 hiển thị img | Trình duyệt tải khi render ảnh, phụ thuộc URL và HTTP cache. Tạo chuỗi URL chưa gửi request | Chưa xác định đơn giá, thấp. Đang dùng có điều kiện |
| Web Speech TTS · trình duyệt hoặc hệ điều hành | FE App.jsx:8 → tts/useJapaneseTtsConfig.js:9–16,36–75 systemVoices và refresh → getVoices(). utils/speak.js:4–18 speakJP → speechSynthesis.speak | Liệt kê giọng khi mount, focus, voiceschanged. Phát khi bấm hoặc tự đọc theo thẻ, câu, vòng lặp | Không thấy khóa thanh toán của ứng dụng. Thấp về phí trực tiếp, đang dùng, xử lý local hay mạng tùy giọng |
| Web Speech STT · trình duyệt hoặc hệ điều hành | FE pages/Kaiwa/ShadowingPlayer.jsx:46 → useKaiwaRecognition.js:5–7,29–32 → kaiwaRecognition.js:49–63,102 recognition.start() | Một lần start mỗi lượt hợp lệ, continuous và interimResults bật. Chặn lượt chồng, hủy khi ẩn trang ở useKaiwaRecognition.js:16–22 | Không thấy tài khoản tính phí trong mã. Thấp về phí trực tiếp, đang dùng khi được hỗ trợ, số request mạng chưa rõ |
| Azure Speech · Microsoft | FE tts/azureSpeech.js:1–19 loadAzureVoices và synthesizeAzure → GET/POST /api/japanese-tts. tts/legacy/azureEndpoint.js:34–42,50–91 voices và japaneseTts → {region}.tts.speech.microsoft.com/cognitiveservices/voices/list hoặc /v1 | Nếu được nối lại, tải danh sách hoặc tổng hợp theo yêu cầu. Không thấy caller hiện tại hay route triển khai | Có thể tính phí nếu kích hoạt, thấp hiện tại. Mã cũ |
| VOICEVOX · máy chủ do bên triển khai chọn | FE pages/Kaiwa/voicevox.js:4–15,40–75 loadSpeakers, synthesize → /version, /speakers, /audio_query, /synthesis | Nếu kích hoạt, 2 GET khởi tạo thành công, 2 POST mỗi cache miss, 0 khi trúng cache | Chi phí máy chủ chưa rõ, thấp. Không thấy caller ngoài kiểm thử |
| AivisSpeech · máy chủ do bên triển khai chọn | FE tts/aivisSpeech.js:3–11,29–31,56–81 loadAivisSpeakers và synthesizeAivisSpeech, cùng bốn đường dẫn trên qua tts/localSpeechEngine.js:29 fetch | Tương tự VOICEVOX. Mỗi engine có Map tối đa 40 mục trong bộ nhớ | Chi phí máy chủ chưa rõ, thấp. Không thấy caller ngoài kiểm thử |
| Dữ liệu nét chữ · jsDelivr | FE components/flashcard/KanjiItem.jsx:68–78 HanziWriter.loadCharacterData và create, components/test.jsx:25. FE node_modules/hanzi-writer/dist/hanzi-writer.js:2198–2209 tạo XMLHttpRequest GET cdn.jsdelivr.net/npm/hanzi-writer-data@…/{char}.json | Có thể tải theo ký tự khi dựng bộ viết nét. KanjiStrokePlayer.jsx:237 dùng KanjiItem nhưng không thấy trang gọi player hay URL CDN trong dist | Chưa xác định giá, thấp. SDK có mã gọi, chưa thấy luồng hoạt động |

**Media theo dữ liệu.** FE pages/Kaiwa/kaiwaPlayback.js:7,49–69,121–125 tạo Audio nếu có audioUrl và không chọn giọng. Trình duyệt có thể tải từng phần hoặc dùng cache. Ảnh item.image cũng có thể trỏ sang bên thứ ba. Không thể xác định mọi hostname hoặc quy chi phí cho Google từ các trường động này.

## 3. Google Cloud

Không phát hiện SDK Google, khóa dạng Google API, cấu hình service account, project ID Google được khai báo rõ, hoặc URL gọi Google trong mã ứng dụng, manifest, lockfile và bản build đã kiểm tra. Đã tìm dấu hiệu googleapis, @google-cloud, @google, Gemini, Vertex AI, Firebase, Speech, Translation, Vision, Storage, Maps, Cloud Run, App Engine và Compute Engine. Không thấy cấu hình triển khai GCP, API thanh toán hoặc dịch vụ AI từ xa trong hai cây mã. Tìm kiếm tĩnh không loại trừ hostname tùy chỉnh, giá trị runtime hay thông tin xác thực từng tồn tại trong lịch sử.

| Điểm kiểm tra | Bằng chứng |
|---|---|
| Mở trang | FE index.html: cuối tệp → index.jsx:7–11 → App.jsx:6–10. Provider lấy giọng qua Web Speech. Bốn timer tại tts/useJapaneseTtsConfig.js:65–68 gọi refresh sau 0, 200, 650, 1500 ms. Không có fetch Google ở đây |
| Phát âm và micro | FE utils/speak.js:6–18 và pages/Kaiwa/kaiwaRecognition.js:49–55,102 dùng API trình duyệt. Tên giọng hoặc trình duyệt của Google không chứng minh có request mang danh tính dự án Google Cloud của chủ ứng dụng |
| Backend khởi động | BE server.js:9–18 gọi connectDB và initCloudinary. config/cloudinary.js:6–14 chỉ cấu hình SDK. Không upload khi khởi động. routes/index.js:14–30 không có proxy Google hay TTS |
| Môi trường | FE .env có VITE_API_URL, ADMIN_API_KEY. BE .env có PORT, MONGO_URI, CLOUDINARY_NAME, CLOUDINARY_KEY, CLOUDINARY_SECRET, ADMIN_API_KEY. Không thấy GOOGLE_APPLICATION_CREDENTIALS, GOOGLE_CLOUD_PROJECT hay GOOGLE_API_KEY. Không xuất giá trị |
| Triển khai | Hai vercel.json ở gốc, FE vite.config.js:4–15 cấu hình dev và HMR. Không thấy .env.local, .env.production, Dockerfile, docker-compose.yml hay lịch cron trong cấu hình đã kiểm tra |

**Kết luận về khoản trừ tiền.** Chưa có bằng chứng quy khoản phí Google Cloud cho API nào trong phiên bản này. Không thể xác nhận số dư bằng 0 hoặc loại trừ dự án khác, tài nguyên chạy độc lập, bản cũ hay khóa bị dùng ngoài ứng dụng chỉ bằng source.

## 4. Phân tích chi phí và số request

Các con số dưới đây đếm thao tác do mã phát ra khi thành công, tách từng chức năng. Chưa gồm HTML, JS, CSS, ảnh, preflight, chuyển hướng, truy vấn DB nội bộ hoặc lưu lượng do trình duyệt tự quản.

| Kịch bản | Số lần và cơ chế |
|---|---|
| Mở Ngữ pháp | 1 GET /api/grammar mỗi lần mount, kể cả có grammar_cache trong localStorage. FE pages/GrammarPage/index.jsx:19 → hooks/useGrammarCache.js:15–50 → services/grammar.service.js:11–22. Retry thủ công thêm 1. Cleanup chỉ bỏ qua kết quả |
| Mở cấu hình câu hỏi Kaiwa | 2 GET /api/kaiwa/questions/stats song song cho hai sách. FE pages/Kaiwa/QuestionConfigPage.jsx:25, lessonRange.js:1, useKaiwaLessonStats.js:5–11, services/kaiwaApi.js:19–20. Có thể thêm 1 GET khôi phục nếu có phiên lưu theo useKaiwaPractice.js:32–47 |
| 100 từ vựng thông thường | Nếu backend trả đủ trong một phiên mới, 1 GET /api/vocab/review-session với limit, không gọi riêng từng từ để lấy bộ đề. FE hooks/useReviewSession.js:293–315,347–427 và services/vocab.service.js:26–27. Khôi phục dữ liệu cục bộ có thể bỏ qua tải mới. saveExamSnapshot dùng localStorage ở utils/typingExam.js:53 |
| 100 thẻ nghe | Nếu mỗi thẻ đủ điều kiện được đọc đúng một lần thì 100 lần speak, 0 request trực tiếp đến Cloud TTS trong luồng này. Lặp thẻ hoặc bấm đọc thêm làm tăng số lượt. FE pages/ReviewVocab/FlashcardReview.jsx:284–296 |
| 100 câu Kaiwa có tự đánh giá | Nếu tạo 1 phiên chứa đủ 100 câu, lưu mỗi câu một lần và hoàn tất, có 1 POST + 100 PATCH + 1 POST = 102 request, ngoài tải cấu hình. Khi lỗi có thể thêm GET đối chiếu. FE pages/Kaiwa/useKaiwaPractice.js:129,153–156,178–182 và services/kaiwaApi.js:27–35 |
| Một câu hội thoại | 1 lần speak hoặc phát clip theo lựa chọn. Lỗi clip có nhánh chuyển sang giọng đọc. DialoguePlayer.jsx:25,52–54 cho phát cả danh sách, một câu hoặc lặp. kaiwaPlayback.js:63–69,99,121–125,136–142 giữ nguyên chỉ số khi lặp. Không có số lượt cố định khi bật lặp |
| Một lượt micro | 1 start nếu hỗ trợ và chưa có lượt đang chạy. Không thấy POST gửi audio tới backend trong hook. Không suy ra số gói mạng hoặc thời lượng tính phí từ start |
| Refresh | Các effect mount chạy lại. FE index.jsx:7–11 không bọc StrictMode. useKaiwaResource.js:8–23 hủy bằng AbortController khi đổi dependency hoặc unmount, không bảo đảm server chưa xử lý. Chưa thấy cache request dùng chung trong services/api.js:3–13 |

**Theo request và người dùng**, lượng gọi API tăng theo số phiên, lượt tự đánh giá, tải lại và upload. Chưa thấy tính tiền trực tiếp theo tài khoản người học. **Theo thời gian và tài nguyên**, cần xem gói MongoDB, thời gian xử lý Functions, số instance, truy vấn và truyền dữ liệu. **Theo dung lượng**, cần xem DB, ảnh đã upload, lượt tải media và tài nguyên tĩnh. Không đủ dữ liệu để chuyển các số đếm này thành tiền.

## 5. Phát hiện rủi ro

1. **Cao · Upload Cloudinary.** BE server.js:16–19 bật cors() và express.json(). routes/cloudinary.routes.js:7 đặt upload.single trước controller, middleware/upload.js:5–13 giới hạn định dạng nhưng không đặt limits.fileSize, xác thực hay quota. Nếu public và không có bảo vệ phía hosting, request lặp có thể tiêu hao storage và băng thông. Không thấy lệnh destroy tài sản cũ trong BE khi đổi ảnh.
2. **Cao · Ghi hàng loạt.** BE routes/vocab.routes.js:37–43 có create, update, bulk/save, bulk/create và delete. Không thấy middleware xác thực hoặc giới hạn tốc độ tại các route này. services/vocab/vocab.crud.service.js:101–126,167 dùng insertMany, map và bulkWrite. controllers/grammar.controller.js:185 cũng có bulkWrite. Giới hạn JSON không thay thế quota theo người dùng.
3. **Trung bình · Tải tự động.** Các GET thống kê và ngữ pháp ở phần 4 chạy lại khi remount. FE services/api.js:3–13 có timeout 30 giây, interceptor trả lỗi, chưa có gộp request trùng. BE routes/kaiwa.routes.js:29–34,53 không thấy rate limiter. Các route admin có ensureAdminAccess ở dòng 36,41 và phiên riêng có Authorization ở dòng 54–56.
4. **Trung bình · Tác vụ thủ công.** BE scripts/auditVocabularyCurriculum.js:1–11, importYasashi.js:58–87,108–113, migrateVocabularyCurriculum.js:49, cleanupSouMatomeN3Week1Day1.js:254–260 và kaiwaAdmin.js:32–35 có thể đọc, ghi hoặc xóa nhiều dữ liệu. Không thấy server.js hoặc lệnh dev tự lên lịch chạy chúng.
5. **Thấp với Google Cloud · Tự phát và lặp.** FE pages/Kaiwa/QuestionPractice.jsx:28–39 dùng autoPlayed để chặn phát trùng. FlashcardReview.jsx:288–296 dọn timer. Vòng lặp do người dùng chọn có thể phát liên tục, cần chú ý nếu nguồn là clip tính băng thông. Hai interval ở components/flashcard/FlashcardTimer.jsx:44 và pages/ReviewVocab/TypingExam.jsx:107 phục vụ đồng hồ. Không thấy polling HTTP định kỳ, retry vô hạn, cron, WebSocket nghiệp vụ hay worker gọi API trả phí.

Không phát hiện khóa Google hoặc thông tin đăng nhập Cloudinary hardcode trong mã ứng dụng đã kiểm tra. Các biến Cloudinary được đọc tại BE config/cloudinary.js:9–11. Không thể xác định khóa cũ còn hiệu lực hay được tái sử dụng ở hệ thống khác. Không suy ra hai biến cùng tên có cùng giá trị.

## 6. API và cấu hình có dấu hiệu không còn dùng

- **Azure** còn client và handler trong FE tts/legacy, không thấy file phục vụ /api/japanese-tts ở thư mục api gốc hoặc BE routes/index.js. AZURE_SPEECH_KEY và AZURE_SPEECH_REGION chỉ được đọc ở tts/legacy/azureEndpoint.js:55–56, không thấy trong hai .env.
- **VOICEVOX và AivisSpeech** có VITE_VOICEVOX_URL và VITE_AIVIS_SPEECH_URL trong mã, vắng trong .env. FE tts/useJapaneseTtsConfig.js:25–34 chỉ tạo danh sách giọng hệ thống. **Hanzi Writer** có import nhưng chưa thấy đường từ trang đang dùng tới player như phần 2.
- **ADMIN_API_KEY phía FE** không thấy được đọc trong src. BE services/kanjiCurriculum.service.js:68–74 vẫn dùng biến cùng tên, bao gồm bảo vệ import ở controllers/kanjiCurriculum.controller.js:56. KAIWA_ADMIN_MONGO_URI dành cho BE scripts/kaiwaAdmin.js:32, không thấy trong .env hiện tại.
- **BE package.json** khai báo require nhưng không thấy import package này. services/japaneseAnalyzer.service.js:2–19 dùng createRequire từ node:module và đặt KUROMOJI_ENABLED = false. Kuromoji là thư viện cục bộ. mongodb vẫn được dùng trong scripts, mongoose dùng ở server.
- **FE services/review.service.js:6–13** có getReviewVocab trỏ /vocab/review, chưa thấy caller. Luồng đang dùng gọi /vocab/review-session ở services/vocab.service.js:26–27 và BE routes/vocab.routes.js:33–34.

## 7. Đề xuất xử lý

1. **Đối chiếu Google Cloud trước.** Lọc đúng ngày phát sinh, tài khoản thanh toán, project ID, dịch vụ, SKU, vị trí và lượng sử dụng. So khớp với tài nguyên, log và danh tính gọi trong cùng khoảng thời gian. Nếu SKU là compute hoặc lưu trữ, kiểm tra tài nguyên tồn tại độc lập với lượt mở trang. Nếu là API, kiểm tra credential và quota tương ứng. Chỉ tắt dịch vụ hoặc thu hồi khóa sau khi xác nhận chủ sở hữu và phụ thuộc.
2. **Bảo vệ upload trước khi nhận tệp.** Xác thực, giới hạn theo người dùng và IP, kích thước, loại tệp, tổng dung lượng và số lượt. Theo dõi tài sản mồ côi bằng public_id, kiểm tra tham chiếu trước khi dọn. Đặt cảnh báo mức dùng Cloudinary, Vercel và Atlas.
3. **Giữ API học tập và MongoDB**, giới hạn batch, phân trang, phân quyền thao tác ghi, theo dõi truy vấn chậm và số kết nối. Cache ngắn hạn thống kê theo sách và ngữ pháp theo phiên bản, gộp GET đang chạy. Không cache dùng chung dữ liệu phiên riêng.
4. **Giữ Web Speech nếu đáp ứng nhu cầu.** Có thể giới hạn số lần lặp, ưu tiên clip được cache và dùng ảnh placeholder nội bộ. Nếu bật TTS tính phí, đặt quota ký tự, cache theo văn bản, giọng, tốc độ và chặn request trùng trước khi triển khai.
5. **Xác minh bản deploy cũ** trước khi gỡ Azure, các engine dự phòng, package hoặc biến không dùng. Không đưa khóa quản trị vào biến VITE_*. Chưa thực hiện bất kỳ đề xuất nào.
