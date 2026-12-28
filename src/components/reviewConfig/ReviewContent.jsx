import WritingSelection from "./WritingSelection"
import { TOPICS } from "../../constants/topics";
import { N3_TOPICS } from "../../constants/n3Units";
import { PART_OF_SPEECH } from "../../constants/partOfSpeech";
import GroupedLessonSelector from "./GroupedLessonSelector";
import { SOU_MATOME_WEEKS } from "../../constants/souMatomeN3";
import { YASASHI_CHAPTERS, YASASHI_KANJI_CHAPTERS } from "../../constants/yasashiN3";

const BOOKS = [
  ["mimi-kara", "Mimi Kara Oboeru", "12 Unit"],
  ["yasashi_n3", "Yasashi Sensei", "9 chương · 26 bài"],
  ["sou-matome-kanji", "Sou Matome", "6 tuần · 36 ngày"],
];

const LESSON_COUNT = 50;

const VALID_CURRICULUM_TABS = ["minna", "n3", "mixed"];

const TABS = [
  { key: "minna", label: "N5 / N4" },
  { key: "n3", label: "N3" },
  { key: "mixed", label: "Tổng hợp" },
];

export default function ReviewContent({
  selectedLessons = [],
  setSelectedLessons,

  selectedTopics = [],
  setSelectedTopics,

  selectedUnits = [],
  setSelectedUnits,

  selectedKanjiPairs = [],
  setSelectedKanjiPairs = () => {},

  selectedPartsOfSpeech = [],
  setSelectedPartsOfSpeech,

  curriculumTab = "minna",
  setCurriculumTab,
  n3Tab, setN3Tab, yasashiPairs, setYasashiPairs,
  setN3Source,
  kanjiBook,

  isDragging: isDraggingRef,
  dragMode: dragModeRef,
}) {
  const activeTab = VALID_CURRICULUM_TABS.includes(curriculumTab)
    ? curriculumTab
    : "minna";

  const handleTabChange = (nextTab) => {
    if (!VALID_CURRICULUM_TABS.includes(nextTab)) return;

    setCurriculumTab?.(nextTab);
  };

  const handleN3TabChange = (nextTab) => {
    setN3Tab(nextTab)
    setN3Source(nextTab === "yasashi_n3" ? "yasashi" : nextTab)
  }

  // Reset các lựa chọn theo tab hiện tại.
  // Không xóa chế độ ôn, hướng ôn hay các cấu hình khác.
  const selectedCount = kanjiBook?.active ? yasashiPairs.length :
    (activeTab !== "n3"
      ? selectedLessons.length +
        selectedTopics.length +
        selectedPartsOfSpeech.length
      : 0) +
    (activeTab !== "minna"
      ? selectedUnits.length + selectedKanjiPairs.length + (activeTab === "n3" ? yasashiPairs.length : 0)
      : 0);

  const handleResetSelection = () => {
    if (kanjiBook?.active) return setYasashiPairs([])
    if (activeTab !== "n3") {
      setSelectedLessons([]);
      setSelectedTopics([]);
      setSelectedPartsOfSpeech([]);
    }

    if (activeTab !== "minna") {
      setSelectedUnits([]);
      setSelectedKanjiPairs([]);
    }

    if (activeTab === "n3") setYasashiPairs([]);

    if (isDraggingRef) isDraggingRef.current = false;
    if (dragModeRef) dragModeRef.current = null;
  };

  // =========================
  // LESSON
  // =========================

  const toggleLesson = (lesson, forceMode) => {
    setSelectedLessons((prev) => {
      const exists = prev.includes(lesson);

      if (forceMode === "add" && !exists) {
        return [...prev, lesson];
      }

      if (forceMode === "remove" && exists) {
        return prev.filter((l) => l !== lesson);
      }

      if (forceMode) return prev;

      return exists
        ? prev.filter((l) => l !== lesson)
        : [...prev, lesson];
    });
  };

  // =========================
  // MINNA TOPICS
  // =========================

  const toggleTopic = (key) => {
    setSelectedTopics((prev) =>
      prev.includes(key)
        ? prev.filter((t) => t !== key)
        : [...prev, key],
    );
  };

  // =========================
  // N3 UNITS
  // =========================

  const toggleUnit = (unit) => {
    setN3Source("mimi-kara");
    setSelectedUnits((prev) => prev.includes(unit)
      ? prev.filter((u) => u !== unit)
      : [...prev, unit]);
  };

  // =========================
  // PART OF SPEECH
  // =========================

  const togglePartOfSpeech = (key) => {
    setSelectedPartsOfSpeech((prev) =>
      prev.includes(key)
        ? prev.filter((t) => t !== key)
        : [...prev, key],
    );
  };

  return (
    <section className="min-w-0 w-full bg-white rounded-xl shadow p-3 sm:p-4 md:p-5 space-y-5 md:space-y-6">
      <div className={`flex items-center justify-between gap-3 ${kanjiBook?.active ? "flex-wrap" : ""}`}>
        <h2 className="font-semibold flex items-center gap-2 text-sm sm:text-base">
          📚 <span>Chọn nội dung ôn</span>
        </h2>

        <button
          type="button"
          onClick={handleResetSelection}
          disabled={selectedCount === 0}
          title="Bỏ chọn nội dung trong tab hiện tại"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs sm:text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span aria-hidden="true">↺</span>
          <span>Đặt lại ({selectedCount})</span>
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Curriculum selector"
        className="grid w-full grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 border border-gray-200 min-w-0"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;

          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-pressed={isActive}
              onClick={() => handleTabChange(tab.key)}
              className={`
                min-h-[44px] rounded-lg px-2 text-[11px] sm:text-xs md:text-sm font-medium transition
                whitespace-nowrap touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500
                ${
                  isActive
                    ? "bg-white text-gray-800 shadow-sm"
                    : "text-gray-500 hover:text-gray-700"
                }
              `}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab !== "n3" && (
        <div>
          <h3 className="text-sm font-medium mb-2 text-gray-600">
            Bài Minna (1–50)
          </h3>

          <div
            className="
              grid gap-2 select-none
              grid-cols-4 sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-10
            "
            onMouseUp={() => {
              isDraggingRef.current = false;
            }}
            onMouseLeave={() => {
              isDraggingRef.current = false;
            }}
          >
            {Array.from(
              { length: LESSON_COUNT },
              (_, i) => i + 1,
            ).map((lesson) => {
              const checked = selectedLessons.includes(lesson);

              return (
                <div
                  key={lesson}
                  className={`
                    aspect-square flex items-center justify-center
                    rounded-lg border cursor-pointer text-[11px] sm:text-xs
                    font-medium transition select-none
                    min-h-[32px]
                    ${
                      checked
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-gray-100 hover:bg-gray-200"
                    }
                  `}
                  onMouseDown={() => {
                    isDraggingRef.current = true;

                    dragModeRef.current = checked
                      ? "remove"
                      : "add";

                    toggleLesson(lesson, dragModeRef.current);
                  }}
                  onMouseEnter={() => {
                    if (!isDraggingRef.current) return;

                    toggleLesson(lesson, dragModeRef.current);
                  }}
                >
                  {lesson}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === "n3" && (
        <div role="tablist" aria-label="Giáo trình N3" className={`grid gap-1 sm:gap-2 ${kanjiBook?.active
          ? "grid-cols-1 min-[430px]:grid-cols-3"
          : "grid-cols-3"}`}>
          {BOOKS.map(([key, name, summary]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={n3Tab === key}
              onClick={() => handleN3TabChange(key)}
              className={`rounded-lg border px-1 py-2 text-xs sm:text-sm font-medium transition-colors ${kanjiBook?.active
                ? "max-[430px]:flex max-[430px]:items-center max-[430px]:justify-between max-[430px]:px-3 max-[430px]:min-h-11"
                : ""} ${n3Tab === key
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-gray-200 bg-gray-50 text-gray-700 hover:border-blue-500"}`}
            >
              {name}
              <span className="block mt-0.5 text-[10px] sm:text-xs font-normal opacity-90">{summary}</span>
            </button>
          ))}
        </div>
      )}

      {activeTab === "n3" && n3Tab === "yasashi_n3" && (
        <div className="space-y-3">
          {kanjiBook && (
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {["Từ vựng", "Kanji"].map((label, i) => (
                <button key={label} type="button" aria-pressed={kanjiBook.active === Boolean(i)}
                  className="rounded-lg px-5 py-2 text-sm font-semibold aria-pressed:bg-blue-600 aria-pressed:text-white"
                  onClick={() => kanjiBook.toggle(Boolean(i))}>{label}</button>
              ))}
            </div>
          )}
          {kanjiBook?.active && kanjiBook.error && (
            <p role="alert">{kanjiBook.error} <button onClick={kanjiBook.retry}>Thử lại</button></p>
          )}
          <GroupedLessonSelector
            groups={kanjiBook?.active ? YASASHI_KANJI_CHAPTERS : YASASHI_CHAPTERS}
            groupKey="chapter" itemKey="lesson"
            groupLabel="Chương" itemLabel="Bài"
            isDisabled={kanjiBook?.active ? kanjiBook.disabled : undefined}
            selected={yasashiPairs} onChange={setYasashiPairs}
          />
          {kanjiBook?.active && kanjiBook.request.mode === "writing" && yasashiPairs.length > 0 && (
            <WritingSelection selection={kanjiBook.selection} />
          )}
        </div>
      )}

      {(activeTab === "mixed" || (activeTab === "n3" && n3Tab === "mimi-kara")) && (
        <div>
          <h3 className="text-sm font-medium mb-2 text-gray-600">
            Mimi kara Oboeru – N3 (12 Unit)
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
            {N3_TOPICS.map((item) => {
              const checked = selectedUnits.includes(item.unit);

              return (
                <button
                  key={item.unit}
                  type="button"
                  onClick={() => toggleUnit(item.unit)}
                  title={`${item.label} - ${item.meaning}`}
                  className={`
                    px-2 py-3 rounded-lg border
                    text-xs sm:text-sm font-medium transition
                    min-h-[72px] leading-tight text-center
                    ${
                      checked
                        ? "bg-orange-500 text-white border-orange-500"
                        : "bg-gray-100 hover:bg-gray-200"
                    }
                  `}
                >
                  <div>Unit {item.unit}</div>

                  <div
                    className={`
                      text-xs mt-1
                      ${
                        checked
                          ? "text-orange-100"
                          : "text-gray-500"
                      }
                    `}
                  >
                    {item.label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {(activeTab === "mixed" || (activeTab === "n3" && n3Tab === "sou-matome-kanji")) && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-gray-600">
            Sou Matome N3 – Kanji · Đã chọn {selectedKanjiPairs.length}/36 ngày
          </h3>
          <GroupedLessonSelector
            groups={SOU_MATOME_WEEKS}
            groupKey="week" itemKey="day"
            groupLabel="Tuần" itemLabel="Ngày"
            selected={selectedKanjiPairs}
            onChange={(pairs) => {
              setN3Source("sou-matome-kanji");
              setSelectedKanjiPairs(pairs);
            }}
          />
        </div>
      )}

      {activeTab !== "n3" && (
        <div>
          <h3 className="text-sm font-medium mb-2 text-gray-600">
            Chủ đề mở rộng
          </h3>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2">
            {TOPICS.map((item) => {
              const checked = selectedTopics.includes(item.key);

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleTopic(item.key)}
                  className={`
                    px-3 py-2 rounded-lg border
                    text-xs sm:text-sm cursor-pointer transition text-center
                    min-h-[44px] leading-snug
                    ${
                      checked
                        ? "bg-green-600 text-white border-green-600"
                        : "bg-gray-100 hover:bg-gray-200"
                    }
                  `}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeTab !== "n3" && (
        <div>
          <h3 className="text-sm font-medium mb-2 text-gray-600">
            Loại từ
          </h3>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2">
            {PART_OF_SPEECH.map((item) => {
              const checked = selectedPartsOfSpeech.includes(item.key);

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => togglePartOfSpeech(item.key)}
                  className={`
                    px-3 py-2 rounded-lg border
                    text-xs sm:text-sm cursor-pointer transition text-center
                    min-h-[44px] leading-snug
                    ${
                      checked
                        ? "bg-purple-600 text-white border-purple-600"
                        : "bg-gray-100 hover:bg-gray-200"
                    }
                  `}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
