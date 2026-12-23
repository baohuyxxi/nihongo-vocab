export const YASASHI_CHAPTERS = Array.from({ length: 9 }, (_, index) => ({
  id: index + 1,
  items: Array.from({ length: index === 8 ? 2 : 3 }, (_, i) => ({
    chapter: index + 1,
    lesson: i + 1,
  })),
}))

// Kanji shares the fixed 3 × 8 + 2 outline. Availability comes from the overview.
export const YASASHI_KANJI_CHAPTERS = YASASHI_CHAPTERS
export const YASASHI_KANJI_LESSONS = YASASHI_KANJI_CHAPTERS.flatMap(group => group.items)
