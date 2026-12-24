import { useContext, useEffect } from "react"
import { Link, useParams } from "react-router-dom"
import JapaneseSpeechButton from "../../components/JapaneseSpeechButton"
import JapaneseRubyText from "../../components/JapaneseRubyText"
import { Library, useData } from "./state"
import { encode, itemUrl, searchUrl, segmentsOf } from "./model"
import { Meta, Save, Status } from "./Common"

function Example({ example }) {
  const { settings } = useContext(Library)
  return (
    <div className="g-example">
      <JapaneseSpeechButton text={example.hiragana || example.jp} className="float-right" />
      <p lang="ja">
        {segmentsOf(example).map(({ text, reading, left, right }, i) => {
          const base =
            right > left ? (
              <>
                {text.slice(0, left)}
                <mark>{text.slice(left, right)}</mark>
                {text.slice(right)}
              </>
            ) : (
              text
            )
          if (!settings.ruby || !reading) return <span key={i}>{base}</span>
          if (right > left && (left || right < text.length))
            return (
              <ruby key={i}>
                {base}
                <rt>{reading}</rt>
              </ruby>
            )
          const word = <JapaneseRubyText kanji={text} segments={[{ text, furigana: reading }]} />
          return right > left ? <mark key={i}>{word}</mark> : <span key={i}>{word}</span>
        })}
      </p>
      {settings.kana && <small lang="ja">{example.hiragana}</small>}
      {settings.vi && <p>{example.vi}</p>}
    </div>
  )
}
function Preferences() {
  const { settings, configure } = useContext(Library)
  return (
    <div className="g-actions">
      {Object.entries({ ruby: "Furigana", vi: "Nghĩa ví dụ", kana: "Hiragana", romaji: "Romaji" }).map(
        ([key, label]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={!!settings[key]}
              onChange={() => configure({ ...settings, [key]: !settings[key] })}
            />{" "}
            {label}
          </label>
        ),
      )}
    </div>
  )
}
function Article({ item: x, compact }) {
  const { settings, learned, learn } = useContext(Library)
  const done = learned.includes(x.key)
  return (
    <article className="g-panel">
      <div className="g-row">
        <div>
          <Link to={itemUrl(x.key)}>
            <h1 lang="ja">{x.pattern}</h1>
          </Link>
          {settings.romaji && x.romaji}
          <p>{x.meaning}</p>
        </div>
        <Save id={x.key} />
      </div>
      <Meta item={x} />
      <div className="g-actions">
        {x.categories?.map((c) => (
          <Link key={c} to={searchUrl({ category: c })}>
            {c}
          </Link>
        ))}
        {x.groupKey && <Link to={searchUrl({ group: x.groupKey })}>Nhóm {x.groupKey}</Link>}
      </div>
      {!compact && <Preferences />}
      {x.formations?.length > 0 && (
        <>
          <h2>Cấu trúc</h2>
          {x.formations.map((s, i) => (
            <b className="block" key={i} lang="ja">
              {s}
            </b>
          ))}
        </>
      )}
      {x.explanation && (
        <>
          <h2>Cách dùng</h2>
          <p>{x.explanation}</p>
        </>
      )}
      {x.rows?.length > 0 && (
        <table>
          <tbody>
            {x.rows.map(({ label, form }, i) => (
              <tr key={i}>
                <th>{label}</th>
                <td lang="ja">{form}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {x.examples?.length > 0 && (
        <>
          <h2>Ví dụ</h2>
          {x.examples.map((example, i) => (
            <Example key={i} example={example} />
          ))}
        </>
      )}
      {x.notes?.length > 0 && (
        <>
          <h2>Lưu ý</h2>
          {x.notes.map((s, i) => (
            <p key={i}>{s}</p>
          ))}
        </>
      )}
      {Object.entries({
        requires: "Học trước",
        related: "Liên quan",
        siblings: "Cùng nhóm",
        comparisons: "So sánh",
      }).map(
        ([name, title]) =>
          x[name]?.length > 0 && (
            <section key={name}>
              <h2>{title}</h2>
              {x[name].map((ref) => {
                const id = typeof ref === "string" ? ref : ref.key
                return (
                  <Link
                    className="g-line"
                    key={id}
                    to={name === "comparisons" ? "/grammar/compare/" + encode(id) : itemUrl(id)}
                  >
                    {ref.title || ref.pattern || id} {ref.meaning && " · " + ref.meaning}
                  </Link>
                )
              })}
            </section>
          ),
      )}
      {!compact && (
        <details>
          <summary>Thông tin tra cứu</summary>
          {[x.key, ...(x.aliases || []), ...(x.keywords || [])].join(" · ")}
        </details>
      )}
      <button
        aria-pressed={done}
        onClick={() => learn(done ? learned.filter((k) => k !== x.key) : [...learned, x.key])}
      >
        {done ? "✓ Đã học" : "Đánh dấu đã học"}
      </button>
    </article>
  )
}
export function Detail() {
  const { key } = useParams()
  const request = useData("items/" + encode(key))
  const { record } = useContext(Library)
  useEffect(() => {
    if (request.data) record(itemUrl(key), request.data.pattern + " · " + request.data.meaning)
  }, [request.data, key, record])
  return (
    <>
      <Status request={request} />
      {request.data && <Article item={request.data} />}
    </>
  )
}
export function Compare() {
  const { key } = useParams()
  const r = useData(key ? "comparisons/" + encode(key) : "comparisons")
  return (
    <>
      <Status request={r} />
      {r.data &&
        (key ? (
          <>
            <h1>{r.data.title}</h1>
            <p className="g-contrast">{r.data.contrast}</p>
            <Preferences />
            <div className="g-columns">
              {r.data.members.map((x) => (
                <Article compact key={x.key} item={x} />
              ))}
            </div>
          </>
        ) : (
          <>
            <h1>So sánh ngữ pháp</h1>
            {r.data.map((x) => (
              <Link className="g-line" key={x.key} to={"/grammar/compare/" + encode(x.key)}>
                <b>
                  {x.title} · {x.members.length} mẫu
                </b>
                <p>{x.contrast}</p>
              </Link>
            ))}
          </>
        ))}
    </>
  )
}
