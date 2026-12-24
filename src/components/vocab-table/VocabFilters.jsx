import { ChevronLeft, ChevronRight } from "lucide-react"
import { TOPICS } from "../../constants/topics"
import { N3_TOPICS } from "../../constants/n3Units"
import { YASASHI_CHAPTERS } from "../../constants/yasashiN3"
import { SOU_MATOME_WEEKS } from "../../constants/souMatomeN3"
import { books } from "../../utils/vocabTable"

function Filter({ label, value, options, onChange }) {
  return <select aria-label={label} className="vocab-control vocab-filter" value={value}
    onChange={event => onChange(event.target.value)}>
    {options.map(([id, name]) => <option value={id} key={id}>{name}</option>)}
  </select>
}

export default function VocabFilters({ scope, change, busy }) {
  const { source, week, day, chapter, lesson, topic } = scope
  const chapters = week ? SOU_MATOME_WEEKS : YASASHI_CHAPTERS
  const unit = week ? "Tuần" : "Chương"
  const item = week ? "Ngày" : "Bài"
  const minna = source === "minna"
  const setLesson = value => change({ source, lesson: value })
  return <fieldset className="vocab-filters" disabled={busy}>
    <Filter label="Giáo trình" value={source} options={Object.entries(books)} onChange={value => change({ source: value })} />
    <div className="vocab-positions">
      {minna ? <>
        <button aria-label="Bài trước" className="vocab-control vocab-icon-control" disabled={!lesson || lesson <= 1}
          onClick={() => setLesson(lesson - 1)}><ChevronLeft size={18} /></button>
        <Filter label="Bài học Minna" value={lesson || ""} onChange={setLesson}
          options={[["", "Bài học"], ...Array.from({ length: 50 }, (_, i) => [i + 1, "Bài " + (i + 1)])]} />
        <button aria-label="Bài sau" className="vocab-control vocab-icon-control" disabled={!lesson || lesson >= 50}
          onClick={() => setLesson(lesson + 1)}><ChevronRight size={18} /></button>
        <Filter label="Topic" value={topic || ""} options={[["", "Chủ đề"], ...TOPICS.map(t => [t.key, t.label])]}
          onChange={value => change(value ? { topic: value } : { lesson: 1 })} />
      </> : source === "mimi_kara" ?
        <Filter label="N3 Unit" value={lesson} onChange={setLesson}
          options={N3_TOPICS.map(t => [t.unit, "Unit " + t.unit + " – " + t.label])} /> :
        <>
          <Filter label={unit} value={week || chapter} options={chapters.map(({ id }) => [id, unit + " " + id])}
            onChange={value => change({ source, [week ? "week" : "chapter"]: value })} />
          <Filter label={item} value={day || lesson}
            options={chapters[(week || chapter) - 1].items.map((_, i) => [i + 1, item + " " + (i + 1)])}
            onChange={value => change({ ...scope, [week ? "day" : "lesson"]: value })} />
        </>}
    </div>
  </fieldset>
}
