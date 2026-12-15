export const SOU_MATOME_WEEKS = Array.from({ length: 6 }, (_, index) => ({
  id: index + 1,
  items: Array.from({ length: 6 }, (_, i) => ({
    week: index + 1,
    day: i + 1,
  })),
}))
