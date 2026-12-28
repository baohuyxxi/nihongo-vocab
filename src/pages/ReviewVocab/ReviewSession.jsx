import WritingReview from "./writing/WritingReview"

import { isKanjiBook, invalidate, recordAnswer } from "../../utils/yasashiKanjiStorage"
import { errorText } from "../../adapters/yasashiKanji"
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import FlashcardReview from "./FlashcardReview";
import QuizReview from "./QuizReview";
import TypingReview from "./TypingReview";
import TypingExam from "./TypingExam";

import useReviewSession from "../../hooks/useReviewSession";
import {
  getReviewConfig,
  getN3ReviewConfig,
  saveReviewConfig,
  saveN3ReviewConfig,
  getYasashiFlashcardProgressKey,
  getYasashiQuizProgressKey,
} from "../../utils/reviewStorage";

import {
  completeKanjiQuestion, saveKanjiAnswer,
} from "../../services/kanjiCurriculum.service";


export default function ReviewSession() {
  const navigate = useNavigate();

  const {
    reviewConfig,
    session,
    loading,
    error,
    continueReview,
  } = useReviewSession();

  const book = isKanjiBook(reviewConfig)
  const [saveError, setSaveError] = useState("")
  const [invalid, setInvalid] = useState(false)
  const [saving, setSaving] = useState(false)
  const lock = useRef(false)
  const remaining = useRef(null)
  const saveAnswer = async ({ id, itemId, itemType, direction }) => {
    if (lock.current || invalid) throw new Error("Không thể lưu lúc này.")
    lock.current = true
    setSaving(true)
    setSaveError("")
    try {
      if (Date.parse(session.expiresAt) <= Date.now()) {
        throw Object.assign(new Error("Phiên đã hết hạn."), { response: { status: 410 } })
      }
      remaining.current ??= new Map(session.pending)
      if (!remaining.current.has(id)) throw new Error("Câu đã được lưu. Hãy tải lại phiên.")
      const response = await saveKanjiAnswer({ reviewId: session.reviewId, itemId, itemType, direction })
      recordAnswer(response, reviewConfig, session, { id, itemId, itemType }, remaining.current)
    } catch (err) {
      const expired = [404, 410].includes(err.response?.status)
      if (expired) {
        invalidate(reviewConfig, session.reviewId)
        setInvalid(true)
      }
      setSaveError(errorText(err) + (expired ? "" : " Hãy thử lại thao tác vừa rồi."))
      throw err
    } finally {
      lock.current = false
      setSaving(false)
    }
  }

  const isN3KanjiSession =
    reviewConfig?.n3Source === "sou-matome-kanji";
  const isYasashiSession = reviewConfig?.n3Source === "yasashi";
  const yasashiFlashcardProgressKey = isYasashiSession
    ? getYasashiFlashcardProgressKey(reviewConfig)
    : null;

  const mode = session?.mode || reviewConfig?.mode;
  const [furiganaOverride, setFuriganaOverride] = useState(null);
  const showFurigana = furiganaOverride ??
    getReviewConfig()?.showFurigana ??
    (reviewConfig?.showFurigana !== false);

  const setShowFurigana = (value) => {
    setFuriganaOverride(value);
    try {
      const draft = getReviewConfig();
      if (draft) {
        saveReviewConfig({ ...draft, showFurigana: value });
      }
      if (isN3KanjiSession) {
        saveN3ReviewConfig({
          ...(getN3ReviewConfig() ?? reviewConfig),
          showFurigana: value,
        });
      }
    } catch (error) {
      console.warn("Không thể lưu cài đặt Furigana:", error);
    }
  };

  const handleFlashcardResult = async (card, isKnown) => {
    if (
      !isN3KanjiSession ||
      !session?.reviewId ||
      !card?.itemType ||
      !card?.itemId ||
      !isKnown
    ) {
      return;
    }

    await completeKanjiQuestion({
      reviewId: session.reviewId,
      itemType: card.itemType,
      itemId: card.itemId,
    });
  };

  /* =========================================
     NO CONFIG
  ========================================= */

  if (!reviewConfig) {
    return (
      <div className="rounded-xl bg-white p-6 text-center shadow">
        <p className="mb-4">
          ⚠️ Không có cấu hình ôn tập
        </p>

        <button
          onClick={() => navigate("/vocabulary")}
          className="text-blue-600 underline"
        >
          ← Quay lại chọn bài
        </button>
      </div>
    );
  }

  /* =========================================
     LOADING
  ========================================= */

  if (loading) {
    return (
      <div className="rounded-xl bg-white p-6 text-center shadow">
        ⏳ Đang tải phiên ôn tập...
      </div>
    );
  }

  /* =========================================
     ERROR
  ========================================= */

  if (error || !session) {
    return (
      <div className="rounded-xl bg-white p-6 text-center shadow">
        <p className="mb-4 text-red-600">
          {error || "Không tìm thấy phiên ôn tập"}
        </p>

        <button
          onClick={() => navigate("/vocabulary")}
          className="text-blue-600 underline"
        >
          ← Quay lại
        </button>
      </div>
    );
  }

  /* =========================================
     MAIN
  ========================================= */

  return (
    <div
      className="
        mx-auto flex w-full max-w-6xl
        flex-col gap-2 rounded-xl
        bg-white p-3 shadow-sm
        sm:gap-3 sm:p-4
      "
    >
      {/* HEADER */}

      <div
        className="
          flex shrink-0 items-center
          justify-between gap-2
          border-b pb-2 text-xs sm:text-sm
        "
      >
        <button
          onClick={() => navigate("/vocabulary")}
          className="shrink-0 text-blue-600 hover:underline"
        >
          ← Thoát phiên
        </button>

        <div className="truncate text-right text-gray-500">
          {mode==="writing" ? "🖌️ Luyện viết" : "🧠 "+mode}

          {" • "}

          📚 {book || isYasashiSession
            ? (reviewConfig.yasashiPairs || []).length
            : (reviewConfig.lessons || []).length} bài

          {" • "}

          {mode==="writing" ? (session.remote ? "Lưu trên máy chủ" : "Lưu trên thiết bị") : "🔁 "+(reviewConfig.directions || []).join(", ")}
        </div>
      </div>

      {book && saveError && <p role="alert" className="text-red-600">{saveError}</p>}
      <div inert={book && (saving || invalid)} className="contents">
      {book && mode === "writing" && <WritingReview key={session.reviewId} session={session} />}
      {/* FLASHCARD */}

      {mode === "flashcard" && (
        <FlashcardReview
          cards={session.cards || []}
          localSession={book ? session : undefined}
          onContinue={continueReview}
          onResult={book ? undefined : handleFlashcardResult}
          progressKey={book ? session.typingSessionId : isYasashiSession
              ? yasashiFlashcardProgressKey
              : isN3KanjiSession
                ? "n3FlashcardProgress"
                : "flashcardProgress"
          }
          sessionStorageKey={book ? session.typingSessionId : isYasashiSession
              ? yasashiFlashcardProgressKey
              : isN3KanjiSession
                ? "n3ReviewSessionData"
                : "reviewSessionData"
          }
          persistCompletedProgress={book || isYasashiSession}
          showFurigana={showFurigana}
          setShowFurigana={setShowFurigana}
        />
      )}

      {/* QUIZ */}

      {mode === "quiz" && (
        <QuizReview onResult={book ? saveAnswer : undefined}
          questions={session.questions || []}
          showFurigana={showFurigana}
          progressStorageKey={book ? session.typingSessionId :
            isYasashiSession ? getYasashiQuizProgressKey(reviewConfig) : undefined
          }
        />
      )}

      {/* TYPING */}

      {mode === "typing" && (
        session.exam ? (
          <TypingExam
            key={session.exam.examSessionId}
            session={session}
            onBack={() => navigate("/vocabulary")}
          />
        ) : (
          <TypingReview onResult={book ? saveAnswer : undefined} showFurigana={showFurigana}
            key={session.typingSessionId}
            questions={session.questions}
            sessionId={session.typingSessionId}
          />
        )
      )}
      </div>
    </div>
  );
}
