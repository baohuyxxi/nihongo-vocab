export default function GroupedLessonSelector({
  groups, groupKey, itemKey, groupLabel, itemLabel, selected, onChange, isDisabled = () => false,
}) {
  const matches = (a, b) => a[groupKey] === b[groupKey] && a[itemKey] === b[itemKey]
  const isSelected = (item) => selected.some((entry) => matches(entry, item))

  return (
    <div className="grid grid-cols-1 min-[560px]:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
      {groups.map(({ id, items }) => {
        const title = `${groupLabel} ${id}`
        const count = items.filter(isSelected).length
        const enabled = items.filter(item => !isDisabled(item))
        const all = count > 0 && count === enabled.length
        const toggleGroup = () => {
          const rest = selected.filter((entry) => entry[groupKey] !== id)
          onChange(all ? rest : [...rest, ...enabled])
        }

        return (
          <div key={id} className="rounded-2xl border border-gray-200 bg-gray-50 p-3 shadow-sm sm:p-4">
            <label className="mb-3 flex min-h-11 items-center gap-2.5 cursor-pointer text-sm sm:text-base font-semibold text-gray-800">
              <input
                type="checkbox"
                aria-label={`Chọn cả ${title.toLowerCase()}`}
                className="h-5 w-5 shrink-0 accent-blue-600"
                disabled={!enabled.length}
                checked={all}
                ref={(node) => { if (node) node.indeterminate = count > 0 && !all }}
                onChange={toggleGroup}
              />
              {title}
              <span className="ml-auto rounded-full bg-white px-2.5 py-1 text-xs font-medium tabular-nums text-gray-600 shadow-sm">
                {count}/{enabled.length}
              </span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {items.map((item) => {
                const checked = isSelected(item)
                const label = `${itemLabel} ${item[itemKey]}`
                return (
                  <button
                    key={item[itemKey]}
                    type="button"
                    aria-label={`${title}, ${label}`}
                    disabled={isDisabled(item)}
                    aria-pressed={checked}
                    onClick={() => onChange(checked
                      ? selected.filter((entry) => !matches(entry, item))
                      : [...selected, item])}
                    className={`disabled:opacity-50 disabled:cursor-not-allowed min-h-12 rounded-xl border px-1 text-xs sm:min-h-14 sm:text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${checked
                      ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                      : "bg-white border-gray-200 text-gray-700 hover:border-blue-500 hover:bg-blue-50 active:bg-blue-100"}`}
                  >
                    {label}
                    {isDisabled(item) && <small className="block">Chưa có dữ liệu</small>}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
