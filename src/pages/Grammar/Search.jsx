import { useContext, useRef, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { Search, X, SlidersHorizontal } from "lucide-react"
import { Library, useData } from "./state"
import { normalize, filters, encode, query, pageOf, itemUrl, searchUrl } from "./model"
import { Status, List } from "./Common"
export function SearchBar() {
  const [params] = useSearchParams(),
    go = useNavigate()
  const [value, set] = useState(params.get("q") || "")
  const [mode, choose] = useState(params.get("mode") || "auto")
  const [open, show] = useState(false),
    [ime, compose] = useState(false),
    [active, select] = useState(-1)
  const input = useRef(null)
  const q = value.trim()
  const visible = open && !ime && q && value.length <= 250
  const request = useData(
    visible ? "suggest?" + query({ ...filters(params), q, mode: "keyword", limit: 8 }) : null,
    300,
  )
  const index = useData(visible ? "index" : null)
  const needle = normalize(q)
  const { jlpt, category, book, lesson, group } = filters(params)
  const options =
    request.data ??
    (needle && visible
      ? index.data
          ?.filter(
            (x) =>
              (!jlpt || jlpt === x.jlpt) &&
              (!group || group === x.groupKey) &&
              (!category || x.categories.includes(category)) &&
              (!(book || lesson) ||
                x.locations.some(
                  (l) => (!book || l.book === book) && (!lesson || l.node === lesson),
                )) &&
              Object.values(x.terms).some((terms) => terms.some((t) => t.includes(needle))),
          )
          .slice(0, 8)
      : null) ??
    []
  function submit(e) {
    e.preventDefault()
    if (!q || ime || value.length > 250) return
    show(false)
    go(options[active] ? itemUrl(options[active].key) : searchUrl({ ...filters(params), q, mode }))
  }
  function keys(e) {
    if (ime || e.nativeEvent.isComposing || e.keyCode === 229) {
      if (e.key === "Enter") e.preventDefault()
      return
    }
    if (e.key === "Escape") {
      show(false)
      select(-1)
    }
    if (["ArrowDown", "ArrowUp"].includes(e.key) && options.length) {
      e.preventDefault()
      const i =
        e.key === "ArrowDown"
          ? (active + 1) % options.length
          : (active <= 0 ? options.length : active) - 1
      select(i)
      document.getElementById("gv-opt-" + i)?.scrollIntoView({ block: "nearest" })
    }
  }
  return (
    <form
      onSubmit={submit}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          show(false)
          select(-1)
        }
      }}
    >
      <div className="g-search">
        <input
          role="combobox"
          aria-label="Tra ngữ pháp"
          aria-autocomplete="list"
          aria-expanded={!!visible}
          aria-controls="gv-options"
          aria-activedescendant={options[active] ? "gv-opt-" + active : undefined}
          ref={input}
          value={value}
          placeholder="Từ khóa, mẫu hoặc câu Nhật…"
          onCompositionStart={() => {
            compose(true)
            select(-1)
          }}
          onCompositionEnd={(e) => {
            compose(false)
            set(e.currentTarget.value)
            show(true)
          }}
          onFocus={() => show(true)}
          onClick={() => show(true)}
          onChange={(e) => {
            set(e.target.value)
            show(true)
            select(-1)
          }}
          onKeyDown={keys}
        />
        {value && (
          <button
            type="button"
            aria-label="Xóa nội dung"
            onClick={() => {
              set("")
              select(-1)
              input.current.focus()
            }}
          >
            <X size={18} />
          </button>
        )}
        <button
          className="g-primary"
          aria-label="Tìm kiếm"
          disabled={!q || ime || value.length > 250}
        >
          <Search size={21} />
        </button>
        {visible && (
          <div className="g-popup" id="gv-options" role="listbox">
            {!options.length && <Status request={request} />}
            {options.map((x, i) => (
              <Link
                role="option"
                aria-selected={active === i}
                id={"gv-opt-" + i}
                key={x.key}
                to={itemUrl(x.key)}
                onMouseDown={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  if (e.pointerType === "touch") e.currentTarget.focus({ preventScroll: true })
                }}
                onClick={() => show(false)}
              >
                <b lang="ja">{x.pattern}</b> · {x.meaning}
              </Link>
            ))}
          </div>
        )}
      </div>
      {value.length > 250 && <p role="alert">Tối đa 250 đơn vị UTF-16.</p>}
      <div className="g-actions">
        <select
          onFocus={() => {
            show(false)
            select(-1)
          }}
          aria-label="Chế độ tìm"
          value={mode}
          onChange={(e) => {
            choose(e.target.value)
            show(false)
            select(-1)
          }}
        >
          <option value="auto">Tự động</option>
          <option value="sentence">Phân tích câu</option>
          <option value="exact">Chính xác</option>
          <option value="keyword">Từ khóa</option>
        </select>
        {mode === "sentence" && <small>Chỉ gợi ý các cấu trúc nhận diện được.</small>}
      </div>
    </form>
  )
}
export function Results() {
  const { books, stats } = useContext(Library)
  const [params, set] = useSearchParams()
  const f = filters(params),
    q = params.get("q")?.trim(),
    mode = params.get("mode") || "auto"
  const book = useData(f.book ? "curricula/" + encode(f.book) : null)
  const invalid =
    [...Object.values(f), q].some((x) => x?.length > 250) ||
    !["auto", "sentence", "keyword", "exact"].includes(mode)
  const request = useData(
    invalid
      ? null
      : (q ? "search?" : "items?") +
          query({ ...f, q, mode: q ? mode : null, page: pageOf(params), limit: 20 }),
  )
  function change(next) {
    set(query({ q, mode: q ? mode : null, ...next }))
  }
  function field(name, label, options) {
    return (
      <select
        aria-label={label}
        value={f[name] || ""}
        onChange={(e) =>
          change({ ...f, [name]: e.target.value, ...(name === "book" ? { lesson: null } : {}) })
        }
      >
        <option value="">{label}</option>
        {f[name] && !options.some((x) => (x.key || x) === f[name]) && <option>{f[name]}</option>}
        {options.map((x) => (
          <option key={x.key || x} value={x.key || x}>
            {x.title || x}
          </option>
        ))}
      </select>
    )
  }
  return (
    <>
      <details className="g-panel" open={!!Object.keys(f).length}>
        <summary>
          <SlidersHorizontal size={16} /> Bộ lọc · {Object.values(f).join(" / ") || "Tất cả"}
        </summary>
        <div className="g-actions">
          {field("jlpt", "JLPT", Object.keys(stats.levels))}
          {field("category", "Chủ đề", stats.categories)}
          {field("book", "Giáo trình", books)}
          {(f.book || f.lesson) && field("lesson", "Bài học", book.data?.nodes || [])}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              change({ ...f, group: e.target.elements.group.value.trim() })
            }}
          >
            <input
              aria-label="Mã nhóm"
              name="group"
              placeholder="Mã nhóm"
              maxLength={250}
              defaultValue={f.group}
            />
            <button>Lọc nhóm</button>
          </form>
          <button onClick={() => change({})}>Xóa bộ lọc</button>
        </div>
        <Status request={book} />
      </details>
      {invalid ? (
        <p role="alert">Giá trị tìm kiếm không hợp lệ.</p>
      ) : (
        <>
          <h2>
            {request.body?.total ?? ""} kết quả {q && "cho “" + q + "”"}
          </h2>
          <Status request={request} />
          <List items={request.data} total={request.body?.total} />
        </>
      )}
    </>
  )
}
