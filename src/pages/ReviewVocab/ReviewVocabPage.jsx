import { startWriting } from "../../services/writingSession"
import { useNavigate, useSearchParams }
  from "react-router-dom"

import ReviewConfig
  from "./ReviewConfig"

import useReviewConfig
  from "../../hooks/useReviewConfig"
import { createTypingSessionId } from "../../utils/typingSession"
import { resolveExamConfig } from "../../utils/typingExam"

import {
  clearReviewSession,
  clearN3ReviewSession,
  clearYasashiReviewProgress,
  clearYasashiReviewSession,
  clearFlashcardProgress,
  clearN3FlashcardProgress,
  getReviewSession,
  getN3ReviewSession,
  getYasashiReviewSession,
  isYasashiReviewSessionResumable,
  reviewResumeState,
} from "../../utils/reviewStorage"
import { readExamSnapshot } from "../../utils/typingExam"
import { useState } from "react"


export default function ReviewVocabPage() {
  const [params] = useSearchParams();
  const preset = params.get("preset");
  return <ReviewConfigScreen key={preset ?? ""} preset={preset} />;
}

function ReviewConfigScreen({ preset }) {

  const navigate =
    useNavigate()

  const review =
    useReviewConfig(preset)

  const sessionConfig = resolveExamConfig(review.config)
  const activeN3Source = sessionConfig.n3Source ?? null
  const [isStarting, setIsStarting] = useState(false)

  const book = review.kanjiBook
  const openBook = async resume => {
    if (!resume && book.request.mode==="writing"){
      try {
        setIsStarting(true)
        const reviewId = await startWriting(book.request)
        navigate("/review-session",{state:{kanjiRequest:{...book.request,reviewId}}})
      } catch (error) {
        setIsStarting(false)
        window.alert(error.response?.data?.message || error.message)
      }
      return
    }
    setIsStarting(true)
    navigate("/review-session", { state: {
      kanjiRequest: resume ? { ...book.saved.request, reviewId: book.saved.reviewId } : book.request,
    } })
  }
  const savedSession = book.active ? null : activeN3Source === "sou-matome-kanji"
    ? getN3ReviewSession()
    : activeN3Source === "yasashi"
      ? getYasashiReviewSession(sessionConfig)
      : getReviewSession()
  const savedSnapshot = savedSession?.examSessionId
    ? readExamSnapshot(savedSession.examSessionId)
    : savedSession
  const savedItems = savedSnapshot?.session?.mode === "flashcard"
    ? savedSnapshot.session.cards
    : savedSnapshot?.session?.questions
  const hasReviewSession = activeN3Source === "yasashi"
    ? Array.isArray(savedItems) && savedItems.length > 0 &&
      isYasashiReviewSessionResumable(savedSnapshot, sessionConfig)
    : Boolean(savedSession)

  /* ======================
      START NEW
  ====================== */

  const startReview = () => {
    if (isStarting || !review.canStart) return

    if (review.curriculumTab === "n3" && !activeN3Source) {
      window.alert("Vui lòng chọn rõ nguồn ôn tập N3: Mimi kara Oboeru hoặc Sou Matome N3 Kanji.")
      return
    }

    if (book.active) return openBook(false)
    review.saveConfig()

    if (activeN3Source === "yasashi") {
      clearYasashiReviewSession(sessionConfig)
      clearYasashiReviewProgress(sessionConfig)
    }

    if (review.mode === "typing" && review.typingMode === "exam") {
      setIsStarting(true)
      navigate("/review-session", {
        state: { examStart: { id: createTypingSessionId(), config: sessionConfig } },
      })
      return
    }

    if (activeN3Source === "sou-matome-kanji") {
      clearN3ReviewSession()
      clearN3FlashcardProgress()
    } else if (activeN3Source !== "yasashi") {
      clearReviewSession()
      clearFlashcardProgress()
    }

    setIsStarting(true)
    navigate("/review-session")
  }


  /* ======================
      CONTINUE
  ====================== */

  const onContinue = () => {
    if (book.active) return openBook(true)
    navigate("/review-session", {
      state: reviewResumeState(
        savedSession,
        activeN3Source === "sou-matome-kanji",
        activeN3Source === "yasashi",
      ),
    })
  }


  return (

    <ReviewConfig

      {...review}
      isStarting={isStarting}
      sessionN3Source={activeN3Source}

      onStart={
        startReview
      }

      onContinue={
        onContinue
      }

      hasSession={book.active ? Boolean(book.saved) : hasReviewSession}

    />

  )
}
