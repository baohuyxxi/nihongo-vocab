import { useContext } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Bookmark, ChevronLeft, ChevronRight } from "lucide-react"
import { Library } from "./state"
import { bookUrl, itemUrl, pageOf, filters, query } from "./model"
const errors = {
  400: "Từ khóa hoặc mã không hợp lệ.",
  404: "Không tìm thấy nội dung này.",
  503: "Dữ liệu đang cập nhật.",
  500: "Máy chủ gặp lỗi.",
}
export function Status({ request: r }) {
  if (r.loading) return <p role="status">Đang tải…</p>
  if (r.error)
    return (
      <p role="alert">
        {errors[r.error] || "Không tải được dữ liệu. Kiểm tra kết nối."} {r.body && "Đang dùng bản lưu."}{" "}
        <button onClick={r.retry}>Thử lại</button>
      </p>
    )
  if (r.data?.length === 0) return <p role="status">Không có kết quả.</p>
}
export function Save({ id }) {
  const { saved, save } = useContext(Library)
  const on = saved.includes(id)
  return (
    <button
      aria-label={on ? "Bỏ lưu" : "Lưu mẫu"}
      aria-pressed={on}
      onClick={() => save(on ? saved.filter((k) => k !== id) : [id, ...saved])}
    >
      <Bookmark size={19} fill={on ? "currentColor" : "none"} />
    </button>
  )
}
const types = {
  pattern: "Khớp mẫu",
  alias: "Tên khác",
  sentence: "Nhận diện trong câu",
  prefix: "Khớp đầu mẫu",
  partial: "Khớp một phần",
  keyword: "Từ khóa",
  category: "Phân loại",
  meaning: "Ý nghĩa",
  fuzzy: "Gần đúng",
  context: "Ngữ cảnh",
}
export function Meta({ item }) {
  const { books } = useContext(Library)
  const [params] = useSearchParams()
  const { book, lesson } = filters(params)
  const rank = (x) => Number((!book || x.book === book) && (!lesson || x.node === lesson))
  return (
    <div className="g-meta">
      {item.jlpt}{" "}
      {item.locations
        ?.slice()
        .sort((a, b) => rank(b) - rank(a))
        .map((x) => (
          <Link key={x.book + "/" + x.node} to={bookUrl(x.book, x.node)}>
            {books.find((b) => b.key === x.book)?.title || x.book} ·{" "}
            {/^[0-9]+$/.test(x.node) ? "Bài " : ""}
            {x.node}
          </Link>
        ))}{" "}
      {types[item.type]}
    </div>
  )
}
export function List({ items, total, limit = 20 }) {
  const [params] = useSearchParams()
  const page = pageOf(params)
  const url = (p) => "?" + query({ ...Object.fromEntries(params), page: p })
  return (
    <>
      {items?.map((item) => (
        <article className="g-row" key={item.key}>
          <div>
            <Link to={itemUrl(item.key)}>
              <strong lang="ja">{item.pattern}</strong>
              <br />
              {item.meaning}
            </Link>
            <Meta item={item} />
          </div>
          <Save id={item.key} />
        </article>
      ))}
      {Boolean(total > limit || page > 1) && (
        <div className="g-actions">
          {page > 1 && (
            <Link aria-label="Trang trước" to={url(page - 1)}>
              <ChevronLeft />
            </Link>
          )}
          Trang {page} / {Math.ceil(total / limit) || 1}
          {page * limit < total && (
            <Link aria-label="Trang sau" to={url(page + 1)}>
              <ChevronRight />
            </Link>
          )}
        </div>
      )}
    </>
  )
}
