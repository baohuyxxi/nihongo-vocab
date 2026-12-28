export default function WritingSelection({ selection }) {
  const { items, selected, choose, loading, error, retry } = selection
  if (loading) return <p role="status">Đang tải danh sách Kanji…</p>
  if (error)
    return (
      <p role="alert">
        {error} <button onClick={retry}>Thử lại</button>
      </p>
    )
  if (!items.length) return <p>Không có Kanji đủ dữ liệu cho hướng này.</p>
  return (
    <section className="theme-panel rounded-xl p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">
          Kanji đã chọn · {selected.length}/{items.length}
        </h3>
        <button
          type="button"
          className="theme-selector-option min-h-11 rounded-lg px-3 text-sm"
          onClick={() => choose(selected.length === items.length ? [] : items.map((k) => k._id))}
        >
          {selected.length === items.length ? "Bỏ chọn tất cả" : "Chọn tất cả"}
        </button>
      </div>
      <div className="mt-2 flex max-h-64 flex-wrap gap-2 overflow-y-auto p-1">
        {items.map(({ _id: id, kanji }) => {
          const active = selected.includes(id)
          return (
            <button
              key={id}
              lang="ja"
              type="button"
              aria-pressed={active}
              className="theme-selector-option size-12 rounded-lg text-2xl"
              onClick={() => choose(active ? selected.filter((x) => x !== id) : [...selected, id])}
            >
              {kanji}
            </button>
          )
        })}
      </div>
    </section>
  )
}
