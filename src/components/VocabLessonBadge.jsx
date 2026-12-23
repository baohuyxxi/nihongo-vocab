import { vocabLocation } from '../utils/vocabLocation'

export default function VocabLessonBadge({ vocab }) {
  const info = vocab && vocabLocation(vocab)
  if (!info) return null

  return <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs [overflow-wrap:anywhere]">
    <span className="text-gray-600">{info.book}</span>
    {info.location && <span className="rounded-xl bg-blue-100 px-2 py-1 font-medium text-blue-700">
      {info.location}
    </span>}
  </div>
}
