import { clearKaiwaCache } from "../../services/kaiwaCache"
import { clearGrammarCache } from "../../services/grammarV2.service"
import { useRef } from "react"
import { CalendarDays, Info, Trash2 } from "lucide-react"

const buildTime = new Date(import.meta.env.BUILD_TIME)
const timeZone = "Asia/Ho_Chi_Minh"
const time = buildTime.toLocaleTimeString("en-GB", {
    timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
})
const date = buildTime.toLocaleDateString("en-GB", { timeZone })

async function clearCache(event) {
    const dialog = event.currentTarget.closest('dialog')
    try {
        clearKaiwaCache()
        await clearGrammarCache()
    } catch {
        window.alert("Trình duyệt đang chặn truy cập bộ nhớ cục bộ.")
        return
    }
    dialog?.close()
}

export default function SettingsFooter() {
    const dialog = useRef(null)

    return (
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--color-border-secondary)] py-4">
            <div className="theme-muted space-y-2 text-xs sm:text-sm">
                <p className="flex items-center gap-2">
                    <Info size={16} aria-hidden="true" />
                    Phiên bản: v{import.meta.env.APP_VERSION}
                </p>
                <p className="flex items-center gap-2">
                    <CalendarDays size={16} className="shrink-0" aria-hidden="true" />
                    <span>Cập nhật lần cuối: <time dateTime={buildTime.toISOString()}>{time} - {date}</time></span>
                </p>
            </div>
            <button
                type="button"
                onClick={() => dialog.current.showModal()}
                className="inline-flex items-center gap-2 rounded-lg border border-red-400 px-4 py-2.5 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50"
            >
                <Trash2 size={16} aria-hidden="true" />
                Xóa bộ nhớ đệm
            </button>
            <dialog
                ref={dialog}
                aria-labelledby="clear-cache-title"
                aria-describedby="clear-cache-description"
                className="theme-panel m-auto w-[calc(100%-2rem)] max-w-md rounded-xl p-5 backdrop:bg-black/50"
            >
                <h2 id="clear-cache-title" className="text-lg font-bold">Xóa bộ nhớ đệm?</h2>
                <p id="clear-cache-description" className="theme-muted mt-3 text-sm leading-6">
                    Chỉ xóa bộ nhớ đệm Ngữ pháp V2 và Kaiwa. Các mẫu đã lưu, lịch sử, tiến độ học và cài đặt cá nhân vẫn được giữ lại.
                </p>
                <div className="mt-5 flex flex-wrap justify-end gap-3 text-sm font-semibold">
                    <button type="button" className="theme-selector-option rounded-lg px-4 py-2.5" onClick={() => dialog.current.close()}>
                        Hủy
                    </button>
                    <button type="button" className="rounded-lg bg-red-600 px-4 py-2.5 text-white hover:bg-red-700" onClick={clearCache}>
                        Xóa bộ nhớ đệm
                    </button>
                </div>
            </dialog>
        </footer>
    )
}
