function position(value, max = Number.MAX_SAFE_INTEGER) {
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) value = Number(value)
  return Number.isSafeInteger(value) && value > 0 && value <= max ? value : null
}

export function vocabLocation(vocab = {}) {
  const { source, curriculum, lesson, chapter, unit, topic } = vocab
  const label = (book, ...parts) => ({ book, location: parts.filter(Boolean).join(' · ') })
  const part = (name, value, max) => {
    const n = position(value, max)
    return n && `${name} ${n}`
  }

  // GET /vocab still serializes Mimi Kara lessons as unit for unfiltered requests.
  const legacyMimi = !source && !curriculum && position(unit, 12)
  switch (source || curriculum || (legacyMimi && 'mimi_kara')) {
    case 'minna':
      return label('Minna no Nihongo', part('Bài', lesson, 50))
    case 'mimi_kara':
      return label('Mimi Kara Oboeru N3', part('Bài', lesson ?? unit, 12))
    case 'yasashi':
      return label('Yasashi Sensei N3', part('Chương', chapter, 9),
        part('Bài', lesson, position(chapter) === 9 ? 2 : 3))
    case 'sou_matome':
    case 'sou-matome-kanji':
    case 'sou-matome-n3-kanji':
      return label('Sou Matome Kanji N3', part('Tuần', vocab.week, 6), part('Ngày', vocab.day, 7))
    case 'custom':
      return label('Từ vựng cá nhân')
    default:
      if (typeof topic === 'string' && topic.trim()) return label(`Chủ đề: ${topic.trim()}`)
      return null
  }
}
