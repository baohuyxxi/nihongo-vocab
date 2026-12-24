import { useContext } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { BookOpen, ChevronRight } from "lucide-react"
import { Library, useData } from "./state"
import { pageOf, query, encode, bookUrl, searchUrl, normalize } from "./model"
import { Status, List } from "./Common"
export function Home({ section }) {
  const { books, stats, history, learned } = useContext(Library)
  return (
    <>
      {!section && history.length > 0 && (
        <Link className="g-line" to={history[0].url}>
          Gần đây · {history[0].title}
        </Link>
      )}
      {section !== "categories" && (
        <>
          <h2>Giáo trình</h2>
          <div className="g-grid">
            {books.map((b) => (
              <Link className="g-book" to={bookUrl(b.key)} key={b.key}>
                <BookOpen />
                <div>
                  {b.title}
                  <small>{b.total} bài</small>
                </div>
                <ChevronRight size={18} />
              </Link>
            ))}
          </div>
        </>
      )}
      {!section && (
        <>
          <h2>
            JLPT <small>· {learned.length} mẫu đã học trên thiết bị</small>
          </h2>
          <div className="g-actions">
            {Object.entries(stats.levels).map(([level, count]) =>
              count ? (
                <Link key={level} to={searchUrl({ jlpt: level })}>
                  <b>{level}</b> · {count} mẫu
                </Link>
              ) : (
                <small key={level}>{level} · Chưa có</small>
              ),
            )}
          </div>
        </>
      )}
      {section !== "curricula" && (
        <>
          <h2>Chủ đề</h2>
          <div className="g-actions">
            {stats.categories.map((c) => (
              <Link key={c} to={searchUrl({ category: c })}>
                {c}
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  )
}
export function Curriculum() {
  const { book, lesson } = useParams()
  const [params] = useSearchParams()
  const r = useData("curricula/" + encode(book))
  const nodes = r.data?.nodes || [],
    i = nodes.findIndex((x) => x.key === lesson)
  const items = useData(
    lesson && i >= 0 ? "items?" + query({ book, lesson, page: pageOf(params), limit: 20 }) : null,
  )
  function link(x, label) {
    return (
      x && (
        <Link to={bookUrl(book, x.key)}>
          {label} {x.title}
        </Link>
      )
    )
  }
  return (
    <>
      <Status request={r} />
      {r.data && (
        <>
          <h1>
            <Link to={bookUrl(book)}>{r.data.title}</Link>
          </h1>
          <div className={lesson ? "g-lesson" : ""}>
            <details open={!lesson || window.matchMedia("(min-width: 940px)").matches}>
              <summary>Danh sách bài</summary>
              <div className={lesson ? "g-nodes" : "g-grid"}>
                {nodes.map((x) => (
                  <Link
                    className="g-line"
                    aria-current={x.key === lesson ? "page" : undefined}
                    key={x.key}
                    to={bookUrl(book, x.key)}
                  >
                    {[...(x.path || []), x.title].join(" › ")}
                    <small>
                      {x.count} mẫu {x.pages?.length > 0 && " · tr. " + x.pages.join("–")}
                    </small>
                  </Link>
                ))}
              </div>
            </details>
            {lesson &&
              (i < 0 ? (
                <p>Không tìm thấy bài học.</p>
              ) : (
                <div>
                  <h2>{nodes[i].title}</h2>
                  <div className="g-actions">
                    {link(nodes[i - 1], "←")}
                    {link(nodes[i + 1], "→")}
                    <Link to={searchUrl({ book, lesson })}>Tìm trong bài</Link>
                  </div>
                  <Status request={items} />
                  <List items={items.data} total={items.body?.total} />
                </div>
              ))}
          </div>
        </>
      )}
    </>
  )
}
export function Personal({ recent }) {
  const { saved, history, clear } = useContext(Library)
  const r = useData(!recent && saved.length ? "index" : null)
  const [params, set] = useSearchParams()
  const term = params.get("filter") || ""
  if (recent)
    return (
      <>
        <h1>Lịch sử trên thiết bị</h1>
        {history.length ? (
          <>
            <button onClick={clear}>Xóa lịch sử ngữ pháp</button>
            {history.map((h) => (
              <Link className="g-line" key={h.url} to={h.url}>
                {h.title}
                <small>{new Date(h.time).toLocaleString("vi-VN")}</small>
              </Link>
            ))}
          </>
        ) : (
          <p>Chưa có lịch sử.</p>
        )}
      </>
    )
  const page = pageOf(params),
    keys = new Set(saved),
    needle = normalize(term)
  const matches = r.data?.filter(
    (x) =>
      keys.has(x.key) &&
      (!needle ||
        Object.values(x.terms)
          .flat()
          .some((s) => s.includes(needle))),
  )
  return (
    <>
      <h1>Đã lưu trên thiết bị</h1>
      <Status request={r} />
      {!saved.length ? (
        <p>Chưa lưu mẫu nào.</p>
      ) : (
        <>
          <input
            type="search"
            aria-label="Tìm trong danh sách"
            placeholder="Tìm trong danh sách"
            value={term}
            onChange={(e) => {
              set(query({ filter: e.target.value }), { replace: true })
            }}
          />
          {matches && !matches.length && <p>Không có mẫu phù hợp.</p>}
          <List items={matches?.slice((page - 1) * 20, page * 20)} total={matches?.length} />
        </>
      )}
    </>
  )
}
