export const YASASHI_CHAPTERS = Array.from({ length: 9 }, (_, index) => ({
  id: index + 1,
  items: Array.from({ length: index === 8 ? 2 : 3 }, (_, i) => ({
    chapter: index + 1,
    lesson: i + 1,
  })),
}))
