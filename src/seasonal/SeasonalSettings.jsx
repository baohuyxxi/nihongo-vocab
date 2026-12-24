import { Sparkles } from "lucide-react"
import { useSeasonalEvent } from "./context"

export default function SeasonalSettings() {
  const { event, enabled, toggle, replay } = useSeasonalEvent()
  return (
    <section className="theme-panel rounded-xl p-4 sm:p-5" aria-labelledby="festive-heading">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 id="festive-heading" className="text-base font-bold sm:text-lg">Hiệu ứng lễ hội</h2>
          <p id="festive-description" className="theme-muted mt-1 text-sm">
            Trang trí ứng dụng và hiển thị các hiệu ứng đặc biệt trong những dịp lễ.
          </p>
        </div>
        <button type="button" role="switch" aria-checked={enabled} aria-labelledby="festive-heading"
          aria-describedby="festive-description" onClick={toggle} className="shrink-0 py-2.5">
          <span className={`block w-11 rounded-full p-0.5 ${enabled ? "bg-blue-600" : "bg-slate-500"}`}>
            <span className={`block h-5 w-5 rounded-full bg-white shadow motion-safe:transition-transform ${enabled ? "translate-x-5" : ""}`} />
          </span>
        </button>
      </div>
      {enabled && event?.dialog && (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <span className="flex items-center gap-1.5 font-medium"><Sparkles size={16} aria-hidden="true" />{event.name}</span>
          <button type="button" onClick={replay} className="theme-selector-option rounded-lg px-3 py-2 font-semibold">
            Xem lại lời chúc
          </button>
        </div>
      )}
    </section>
  )
}
