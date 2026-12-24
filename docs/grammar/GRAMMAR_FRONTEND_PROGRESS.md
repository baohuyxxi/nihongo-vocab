# Checkpoint Grammar V2 · 24/12/2026

Đã hoàn thành triển khai frontend và kiểm thử cục bộ. Không còn bước build đang chạy. Vite kiểm thử tại http://127.0.0.1:5187/grammar với backend localhost:5000/api.

- Đã đọc contract, examples, search engine, kiến trúc, báo cáo backend. Rà soát V1, router, theme, JapaneseRubyText và TTS.
- Đã chuyển /grammar/* sang Catalog, Home, SearchBar, Results, Curriculum, Detail, Compare, Personal. Các route con gồm search, categories, curricula, curricula/:book/:lesson?, items/:key, compare/:key?, saved, history.
- Đã tích hợp 11 GET version, stats, index, curricula và chi tiết sách, items và chi tiết mẫu, search, suggest, comparisons và chi tiết nhóm.
- 13/13 test Node, ESLint module và build production đạt. Chrome chạy xong 12 truy vấn, bài học, chi tiết, so sánh, bookmark, lịch sử, cache, điều hướng và bốn viewport. Ảnh lưu trong screens. Kiểm tra mở nhanh Vocabulary, Kanji Worksheet, Kaiwa và Settings đạt.
- Vercel thiếu GET version. Trước phát hành cần xác nhận API đích, kiểm tra Safari, IME thật, TTS tiếng Nhật và phiên ôn tập đầy đủ. Xem lưu ý migration cũ trong [báo cáo](GRAMMAR_FRONTEND_IMPLEMENTATION_REPORT.md).
- Không sửa backend, .env, favicon hay dist. Không deploy hoặc commit.
