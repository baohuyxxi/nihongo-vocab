import { useEffect, useSyncExternalStore } from "react"
import {
  chooseFont,
  defaultFont,
  getFontState,
  japaneseFonts,
  loadFontSamples,
  resolveFont,
  subscribeFont,
} from "../../contexts/japaneseFont"

function statusText(font, status) {
  if (status === "failed")
    return font.local ? "Không tìm thấy trên thiết bị" : "Tải lỗi · Chọn để thử lại"
  if (status === "loading") return "Đang tải…"
  if (status === "partial") return "Thiếu một phần font"
  if (status === "ready") return "Sẵn sàng"
  return font.local ? "Cần cài trên thiết bị" : "Chọn để tải"
}

export default function JapaneseFontSettings() {
  useEffect(loadFontSamples, [])
  const { selected, statuses, saved, samples } = useSyncExternalStore(subscribeFont, getFontState)
  const current = resolveFont(selected)
  const state = statuses[selected]

  return (
    <section
      className="mt-5 border-t border-[var(--color-border-secondary)] pt-4"
      aria-labelledby="jp-font-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="jp-font-heading" className="font-semibold">
          Font chữ tiếng Nhật
        </h3>
        <button
          type="button"
          className="theme-selector-option rounded-lg px-3 py-2 text-sm font-medium"
          onClick={() => chooseFont(defaultFont)}
        >
          Khôi phục font mặc định
        </button>
      </div>
      <p className="theme-muted mt-1 text-sm">
        Chọn font để xem trước và áp dụng cho chữ Nhật trong toàn ứng dụng.
      </p>
      <div className="mt-4 grid min-w-0 items-start gap-4 lg:grid-cols-2">
        <div role="group" aria-labelledby="jp-font-heading" className="grid min-w-0 gap-2">
          {japaneseFonts.map((font) => {
            const status = statuses[font.id]
            const active = selected === font.id
            const ready = status === "ready" || status === "partial"
            const sample = ready ? font.family : samples[font.id]
            return (
              <button
                key={font.id}
                type="button"
                aria-pressed={active}
                className="theme-selector-option flex w-full min-w-0 items-center gap-3 rounded-lg p-3 text-left"
                onClick={() => chooseFont(font.id)}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">
                    {font.name}{" "}
                    {font.id === defaultFont && (
                      <span className="theme-muted text-xs">· Mặc định</span>
                    )}
                  </span>
                  <span className="theme-muted block text-xs leading-relaxed">
                    <span lang="ja">{font.japanese}</span> · {font.description}
                  </span>
                  <span className="mt-1 block text-xs">
                    {active && "✓ Đã chọn · "}
                    {statusText(font, status)}
                  </span>
                </span>
                <span className="shrink-0 text-center">
                  <span
                    lang="ja"
                    className="block text-2xl font-normal"
                    style={sample ? { "--font-japanese": '"' + sample + '"' } : undefined}
                  >
                    <span className="font-japanese">泊海</span>
                  </span>
                  {!sample && <span className="theme-muted block text-xs">Mẫu chung</span>}
                </span>
              </button>
            )
          })}
        </div>
        <div className="min-w-0 rounded-xl bg-[var(--color-background-secondary)] p-4">
          <h4 className="text-sm font-semibold">Xem trước · {current.name}</h4>
          <p role="status" className="theme-muted mt-1 text-xs leading-relaxed">
            {state === "failed"
              ? current.local
                ? "Trình duyệt không truy cập được UD Digi Kyokasho. Đang dùng font dự phòng của thiết bị."
                : "Không tải được font. Đang dùng font dự phòng của thiết bị."
              : state === "loading"
                ? "Đang tải font. Tạm hiển thị bằng font dự phòng."
                : state === "partial"
                  ? "Một số ký tự hoặc nét đậm đang dùng font dự phòng."
                  : "Đang hiển thị bằng " + current.name + "."}
          </p>
          {!saved && (
            <p role="alert" className="text-sm">
              Trình duyệt không cho lưu lựa chọn này.
            </p>
          )}
          <div
            lang="ja"
            className="font-japanese mt-4 space-y-3 break-words text-xl leading-relaxed"
          >
            <p className="text-3xl leading-relaxed sm:text-4xl">
              <span className="inline-block">泊 海 洗 池</span>{" "}
              <span className="inline-block">注 文 勉 強</span>
            </p>
            <p>あいうえお かきくけこ</p>
            <p>アイウエオ カキクケコ</p>
            <p>毎日、日本語を勉強しています。</p>
            <p className="text-2xl font-medium">泊まる</p>
          </div>
        </div>
      </div>
    </section>
  )
}
