import { sameWritingScope } from "../../services/writingSession"
import { useRef } from "react";

import ReviewOptions from "../../components/reviewConfig/ReviewOptions";

import ReviewContent from "../../components/reviewConfig/ReviewContent";

export default function ReviewConfig({
  selectedLessons,
  setSelectedLessons,

  selectedTopics,
  setSelectedTopics,

  selectedUnits,
  setSelectedUnits,

  selectedN3Topics,
  setSelectedN3Topics,

  selectedKanjiPairs,
  setSelectedKanjiPairs,

  n3Tab, setN3Tab, yasashiPairs, setYasashiPairs,
  setN3Source,
  sessionN3Source,
  kanjiBook, isYasashi,
  yasashiVocabCount,
  yasashiStatsLoading,
  yasashiStatsError,
  yasashiProgress,
  canStart,
  isStarting,

  selectedPartsOfSpeech,
  setSelectedPartsOfSpeech,

  curriculumTab,
  setCurriculumTab,

  mode,
  setMode,

  directions,
  setDirections,

  typingMode,
  setTypingMode,
  examDurationMinutes,
  setExamDurationMinutes,

  reviewLimit,
  setReviewLimit,

  showFurigana,
  setShowFurigana,

  onStart,
  onContinue,

  hasSession,
}) {
  const isDragging = useRef(false);

  const dragMode = useRef("add");
  const matchingWriting = kanjiBook?.active && sameWritingScope(kanjiBook.saved?.request,kanjiBook.request)
  const isExamSelected = mode === "typing" && typingMode === "exam";

  return (
    <div className="space-y-6 sm:space-y-8 min-w-0 max-w-full overflow-x-hidden">
      <div
        className="
          grid
          grid-cols-1
          gap-4
          min-w-0
          max-w-full
          overflow-x-hidden
          md:gap-5
          lg:grid-cols-[minmax(220px,0.82fr)_minmax(0,1.68fr)]
          xl:gap-6
        "
      >
        <ReviewOptions kanjiBook={kanjiBook}
          mode={mode}
          setMode={setMode}
          directions={directions}
          setDirections={setDirections}
          typingMode={typingMode}
          setTypingMode={setTypingMode}
          examDurationMinutes={examDurationMinutes}
          setExamDurationMinutes={setExamDurationMinutes}
          reviewLimit={reviewLimit}
          setReviewLimit={setReviewLimit}
          n3Source={sessionN3Source}
          progressData={isYasashi ? yasashiProgress : undefined}
          showFurigana={showFurigana}
          setShowFurigana={setShowFurigana}
        />

        <ReviewContent kanjiBook={kanjiBook}
          selectedLessons={selectedLessons}
          setSelectedLessons={setSelectedLessons}
          selectedTopics={selectedTopics}
          setSelectedTopics={setSelectedTopics}
          selectedPartsOfSpeech={selectedPartsOfSpeech}
          setSelectedPartsOfSpeech={setSelectedPartsOfSpeech}
          selectedUnits={selectedUnits}
          setSelectedUnits={setSelectedUnits}
          selectedN3Topics={selectedN3Topics}
          setSelectedN3Topics={setSelectedN3Topics}
          selectedKanjiPairs={selectedKanjiPairs}
          setSelectedKanjiPairs={setSelectedKanjiPairs}
          n3Tab={n3Tab}
          setN3Tab={setN3Tab}
          yasashiPairs={yasashiPairs}
          setYasashiPairs={setYasashiPairs}
          yasashiVocabCount={yasashiVocabCount}
          yasashiStatsLoading={yasashiStatsLoading}
          yasashiStatsError={yasashiStatsError}
          setN3Source={setN3Source}
          curriculumTab={curriculumTab}
          setCurriculumTab={setCurriculumTab}
          isDragging={isDragging}
          dragMode={dragMode}
        />
      </div>

      <div
        className="
          flex
          flex-col
          sm:flex-row
          justify-center
          gap-3
          w-full
        "
      >
        {(!kanjiBook?.active || hasSession) && <button
          type="button"
          onClick={onContinue}
          disabled={!hasSession}
          className="
            inline-flex
            items-center
            justify-center
            gap-2
            px-5
            py-3
            min-h-[44px]
            rounded-xl
            bg-gray-100
            text-gray-700
            border
            border-gray-300
            text-sm
            sm:text-base
            font-semibold
            hover:bg-gray-200
            transition
            disabled:opacity-50
            disabled:cursor-not-allowed
            w-full
            sm:w-auto
          "
        >
          ▶️ Tiếp tục ôn
        </button>}

        {!matchingWriting && <button
          type="button"
          onClick={onStart}
          disabled={!canStart || isStarting}
          className="
            inline-flex
            items-center
            justify-center
            gap-2
            px-5
            py-3
            min-h-[44px]
            rounded-xl
            bg-blue-600
            text-white
            text-sm
            sm:text-base
            font-semibold
            hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed
            w-full
            sm:w-auto
          "
        >
          {!kanjiBook?.active && isExamSelected ? "📝 Bắt đầu kiểm tra" : "🚀 Bắt đầu ôn mới"}
        </button>}
      </div>
    </div>
  );
}
