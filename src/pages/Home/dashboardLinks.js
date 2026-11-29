import { BookOpen, ClipboardCheck, Headphones, Languages, Library, Table2 } from "lucide-react";

export const actions = [
  { label: "Ôn từ vựng", description: "Flashcard, Quiz và Typing.", to: "/vocabulary", icon: Library, tone: "blue" },
  { label: "Luyện Kanji", description: "Âm On/Kun, từ ghép và phiếu luyện viết.", to: "/my-lessons/kanji-worksheet", icon: Languages, tone: "violet" },
  { label: "Luyện Kaiwa", description: "Nghe và trả lời tiếng Nhật.", to: "/kaiwa", icon: Headphones, tone: "green" },
  { label: "Kiểm tra", description: "Kiểm tra từ vựng có giới hạn thời gian.", to: "/vocabulary?preset=exam", icon: ClipboardCheck, tone: "blue" },
  { label: "Ngữ pháp", description: "Tra cứu và học các mẫu câu.", to: "/grammar/", icon: BookOpen, tone: "green" },
  { label: "Bảng từ vựng", description: "Tra cứu và quản lý từ vựng.", to: "/vocab-table", icon: Table2, tone: "violet" },
];

export const textbooks = [
  { label: "Minna no Nihongo", description: "Từ vựng, ngữ pháp, hội thoại và luyện nghe.", detail: "N5–N4 · 50 bài", cover: "みんなの日本語", to: "/textbooks/minna", tone: "blue" },
  { label: "Mimi Kara Oboeru", description: "Học từ vựng theo Unit.", detail: "N3", cover: "耳から覚える", to: "/vocabulary?preset=mimi-kara", tone: "green" },
  { label: "Sou Matome Kanji", description: "Hán tự, âm On/Kun và từ ghép.", detail: "N3", cover: "総まとめ漢字", to: "/vocabulary?preset=sou-matome-kanji", tone: "violet" },
];
