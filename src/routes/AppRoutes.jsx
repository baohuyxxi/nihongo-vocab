import React, { Suspense, lazy } from "react";
import { Routes, Route } from "react-router-dom";

// Lazy load pages
const Home = lazy(() => import("../pages/Home"));
const MinnaPage = lazy(() => import("../pages/Home/MinnaPage"));
const Lesson = lazy(() => import("../pages/Lesson"));
const Review = lazy(() => import("../pages/Review"));
const ReviewVocabPage = lazy(() => import("../pages/ReviewVocab/ReviewVocabPage"));

const ReviewSession = lazy(() => import("../pages/ReviewVocab/ReviewSession"));


const VocabularyTable = lazy(() => import("../pages/SettingVocab/VocabularyTable"));

// VocabStudy
const VocabularyStudy = lazy(() => import("../pages/VocabStudy/VocabularyStudy"));

const MindMapPage = lazy(() => import("../pages/MindMap/MindMapPage"));

const MyLessons = lazy(() => import("../pages/MyLessons/MyLessons"));
const Adverbs = lazy(() => import("../pages/MyLessons/Adverbs"));
const VerbConjugation = lazy(() => import("../pages/MyLessons/VerbConjugation"));
const Homophones = lazy(() => import("../pages/MyLessons/Homophones"))
const VocabStudied  = lazy(() => import("../pages/MyLessons/VocabStudied/VocabStudied"))
const TopicManagerPage = lazy(() => import("../pages/MyLessons/TopicManager/TopicManagerPage"))
const KaiwaPage = lazy(() => import("../pages/Kaiwa/KaiwaPage"))
const KaiwaQuestions = lazy(() => import("../pages/Kaiwa/KaiwaQuestions"))
const QuestionConfig = lazy(() => import("../pages/Kaiwa/QuestionConfigPage"))
const QuestionPractice = lazy(() => import("../pages/Kaiwa/QuestionPractice"))
const QuestionResult = lazy(() => import("../pages/Kaiwa/QuestionResultPage"))
const GrammarPage = lazy(() => import("../pages/GrammarPage/index"))
const KanjiFrequencyPage  = lazy(() => import("../pages/MyLessons/KanjiFrequency/KanjiFrequency"))

const SettingsPage = lazy(() => import("../pages/Settings/SettingsPage"));
const VocabManager = lazy(() => import("../pages/Settings/VocabManager/VocabManager"));
const KanjiWorksheetPage = lazy(() => import("../pages/MyLessons/KanjiWorksheet/KanjiWorksheetPage"))
export default function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <Home />
          </Suspense>
        }
      />

      <Route path="/textbooks/minna" element={
        <Suspense fallback={<div>Đang tải…</div>}><MinnaPage /></Suspense>
      } />
      <Route
        path="/lesson/:lessonNumber"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <Lesson />
          </Suspense>
        }
      />
      <Route
        path="/vocabulary"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <ReviewVocabPage />
          </Suspense>
        }
      />

      <Route
        path="/review-session"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <ReviewSession />
          </Suspense>
        }
      />
      <Route
        path="/vocab-table"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <VocabularyTable />
          </Suspense>
        }
      />

      <Route
        path="/vocab-study"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <VocabularyStudy />
          </Suspense>
        }
      />

      <Route
        path="/my-lessons/mind-map"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <MindMapPage />
          </Suspense>
        }
      />

      <Route
        path="/my-lessons"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <MyLessons />
          </Suspense>
        }
      />
      <Route
        path="/my-lessons/adverbs"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <Adverbs />
          </Suspense>
        }
      />
      <Route
        path="/my-lessons/verb-conjugation"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <VerbConjugation />
          </Suspense>
        }
      />

      <Route
        path="/my-lessons/homophones"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <Homophones />
          </Suspense>
        }
      />
      <Route
        path="/my-lessons/vocab-studied"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <VocabStudied />
          </Suspense>
        }
      />
      <Route
        path="/my-lessons/topic-manager"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <TopicManagerPage />
          </Suspense>
        }
      />
      <Route
        path="/kaiwa"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <KaiwaPage />
          </Suspense>
        }
      />
      <Route path="/kaiwa/dialogue" element={
        <Suspense fallback={<div>Loading...</div>}><KaiwaPage dialogue /></Suspense>
      } />
      <Route path="/kaiwa/questions" element={
        <Suspense fallback={<div>Loading...</div>}><KaiwaQuestions /></Suspense>
      }>
        <Route index element={<QuestionConfig />} />
        <Route path="practice" element={<QuestionPractice />} />
        <Route path="result" element={<QuestionResult />} />
      </Route>
      <Route
        path="/grammar/"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <GrammarPage />
          </Suspense>
        }
      />
      <Route
        path="/my-lessons/kanji-frequency"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <KanjiFrequencyPage />
          </Suspense>
        }
      />
      <Route
        path="/my-lessons/kanji-worksheet"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <KanjiWorksheetPage />
          </Suspense>
        }
      />
      <Route
        path="/kanji-worksheet"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <KanjiWorksheetPage />
          </Suspense>
        }
      />
      <Route
        path="/settings"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <SettingsPage />
          </Suspense>
        }
      />
      <Route
        path="/settings/vocabulary"
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <VocabManager />
          </Suspense>
        }
      />
    </Routes>
  );
}
