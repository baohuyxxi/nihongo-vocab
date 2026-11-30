import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Plus } from "lucide-react";
import { Link, Navigate, useOutletContext, useSearchParams } from "react-router-dom";
import { getKaiwaQuestion } from "../../services/kaiwaApi";
import AddSuggestedAnswerDialog from "./AddSuggestedAnswerDialog";
import { button, Japanese, panel, primary } from "./KaiwaUi";
import { nextUnassessedIndex } from "./kaiwaState";
import ShadowingPlayer from "./ShadowingPlayer";
import useKaiwaAudio from "./useKaiwaAudio";
import useKaiwaResource from "./useKaiwaResource";
import "./QuestionPractice.css";

function QuestionCard({ item, onAssess, saving, voice, autoplay }) {
  const audio = useKaiwaAudio();
  const autoPlayed = useRef(false);
  const cancelMic = useRef(null);
  const [showQuestion, setShowQuestion] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [openedSuggestions, setOpenedSuggestions] = useState(false);
  const [addingAnswer, setAddingAnswer] = useState(false);
  const [savedAnswers, setSavedAnswers] = useState(null);
  const currentQuestion = useKaiwaResource(item._id, getKaiwaQuestion);
  const { question } = item;
  const suggestedAnswers = savedAnswers ?? currentQuestion.value?.suggestedAnswers ?? item.suggestedAnswers ?? [];
  const { selected, choose } = voice;
  const { play, stop } = audio;

  useEffect(() => {
    if (!autoplay || !selected || autoPlayed.current) return;
    const timer = setTimeout(() => {
      if (autoPlayed.current) return;
      const choice = choose();
      if (!choice) return;
      autoPlayed.current = true;
      play([{ id: item._id, jp: question.jp, voice: choice }]);
    }, 0);
    return () => clearTimeout(timer);
  }, [autoplay, choose, item._id, play, question.jp, selected]);

  function beforePlay() {
    autoPlayed.current = true;
    cancelMic.current?.cancel();
    cancelMic.current = null;
  }

  function stopMedia() {
    beforePlay();
    stop();
  }

  const player = {
    voice, audio, beforePlay, disabled: saving,
    beforeListen(targetId, cancel) {
      stopMedia();
      cancelMic.current = { targetId, cancel };
    },
  };

  function assess(value) {
    stopMedia();
    onAssess(value);
  }

  return <>
    <section className={panel} aria-labelledby="kaiwa-question-title">
      <h2 id="kaiwa-question-title" className="text-lg font-semibold">Câu hỏi</h2>
      <ShadowingPlayer targetId={item._id} text={question} {...player} renderBelow={(transcript) =>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-2">
          <button type="button" className={button} aria-expanded={showQuestion} aria-controls="kaiwa-question-content"
            onClick={() => setShowQuestion((value) => !value)}>{showQuestion ? "Ẩn câu hỏi" : "Hiện câu hỏi"}</button>
          {transcript && <p className="min-w-0 basis-full break-words sm:flex-1">
            <span className="theme-muted mr-2 text-sm">Bạn đã đọc</span>
            <span lang="ja" className="text-lg">{transcript}</span>
          </p>}
        </div>
      } />
      <div id="kaiwa-question-content" hidden={!showQuestion} className="space-y-1">
        {showQuestion && <>
          <Japanese text={question.jp} reading={question.hiragana || question.reading} showReading />
          {question.vi && <p className="theme-muted break-words text-sm">{question.vi}</p>}
        </>}
      </div>
    </section>
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tự đánh giá">
      <button type="button" className={button + " min-h-12"} disabled={saving}
        onClick={() => assess("retry")}>Cần luyện lại</button>
      <button type="button" className={primary + " min-h-12 justify-center"} disabled={saving}
        onClick={() => assess("known")}>Đã đọc được</button>
    </div>
    <section className={panel} aria-labelledby="kaiwa-suggestions-title">
      <h2 id="kaiwa-suggestions-title" className="text-lg font-semibold">
        Câu trả lời gợi ý{suggestedAnswers.length > 0 &&
          <span className="theme-muted ml-2 text-sm font-normal">({suggestedAnswers.length})</span>}
      </h2>
      <button type="button" className={button} aria-expanded={showSuggestions} aria-controls="kaiwa-suggestions-content"
        onClick={() => {
          if (!showSuggestions) {
            setOpenedSuggestions(true);
          } else {
            if (cancelMic.current?.targetId.startsWith("suggestion:")) {
              cancelMic.current.cancel();
              cancelMic.current = null;
            }
            if (audio.activeId?.startsWith("suggestion:")) stop();
          }
          setShowSuggestions(!showSuggestions);
        }}>{showSuggestions ? "Thu gọn câu trả lời gợi ý" : "Xem câu trả lời gợi ý"}</button>
      <div id="kaiwa-suggestions-content" hidden={!showSuggestions}>
        {openedSuggestions && (suggestedAnswers.length ? <ul className="divide-y divide-slate-500/25">
          {suggestedAnswers.map((entry) => <li key={entry.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
            <Japanese text={entry.jp} reading={entry.hiragana || entry.reading} showReading />
            {entry.vi && <p className="theme-muted break-words text-sm">{entry.vi}</p>}
            {entry.explanation && <p className="theme-muted break-words text-sm">{entry.explanation}</p>}
            <ShadowingPlayer compact targetId={"suggestion:" + entry.id} text={entry} {...player} />
          </li>)}
        </ul> : <p className="theme-muted text-sm">Chưa có câu trả lời gợi ý.</p>)}
      </div>
      <div>
        <button type="button" className={button} disabled={saving} onClick={() => {
          stopMedia();
          setAddingAnswer(true);
        }}><Plus size={16} aria-hidden="true" /> Thêm câu trả lời</button>
      </div>
      {savedAnswers && <p role="status" className="theme-muted text-sm">Đã thêm câu trả lời vào cuối danh sách.</p>}
    </section>
    {addingAnswer && <AddSuggestedAnswerDialog questionId={item._id} onClose={() => setAddingAnswer(false)}
      onSaved={(answers) => {
        setSavedAnswers(answers);
        setAddingAnswer(false);
      }} />}
    {audio.error && <p role="alert" className="theme-muted text-sm">Không phát được âm thanh. Hãy thử lại.</p>}
  </>;
}

function PracticeHeader({ index, count, answered, retry }) {
  return <header className="space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Link className={button} to={retry ? "/kaiwa/questions/result" : "/kaiwa/questions"}>
        <ArrowLeft size={16} aria-hidden="true" /> {retry ? "Kết quả" : "Cấu hình"}
      </Link>
      <p className="theme-muted text-sm tabular-nums" aria-live="polite">
        Câu {index + 1}/{count} · Đã tự đánh giá {answered}/{count}
      </p>
    </div>
    <h1 className="text-xl font-bold sm:text-2xl">{retry ? "Luyện lại câu chưa nhớ" : "Luyện nghe và phát âm"}</h1>
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-500/20"
      role="progressbar" aria-label="Tiến độ tự đánh giá" aria-valuemin={0} aria-valuemax={count} aria-valuenow={answered}>
      <div className="h-full rounded-full bg-blue-600 motion-safe:transition-[width]"
        style={{ width: (answered / count * 100) + "%" }} />
    </div>
  </header>;
}

function RetryRound({ questions, voice, autoplay }) {
  const [answers, setAnswers] = useState({});
  const answered = Object.keys(answers).length;
  const index = Math.min(answered, questions.length - 1);
  const item = questions[index];

  return <>
    <PracticeHeader index={index} count={questions.length} answered={answered} retry />
    {answered === questions.length
      ? <Link className={primary} to="/kaiwa/questions/result">Xem kết quả</Link>
      : <QuestionCard key={item._id} item={item} voice={voice} autoplay={autoplay && index > 0}
        onAssess={(value) => setAnswers((previous) => Object.hasOwn(previous, item._id)
          ? previous : { ...previous, [item._id]: value })} />}
  </>;
}

function SessionRound({ practice, voice, autoplay }) {
  const { session, index: savedIndex, questions, saving } = practice;
  const answered = new Set(session.answers.map(({ questionId }) => questionId));
  const index = questions[savedIndex] && !answered.has(questions[savedIndex]._id)
    ? savedIndex : nextUnassessedIndex(questions.map(({ _id }) => _id), answered, savedIndex);
  const item = questions[index];
  const [openedQuestion] = useState(item?._id);
  const [moved, setMoved] = useState(false);
  if (!moved && item?._id !== openedQuestion) setMoved(true);

  return <>
    <PracticeHeader index={item ? index : questions.length - 1} count={questions.length} answered={session.answers.length} />
    {item
      ? <QuestionCard key={item._id} item={item} voice={voice} saving={saving} autoplay={autoplay && moved}
        onAssess={(value) => practice.assess(item._id, value)} />
      : <button type="button" className={primary} disabled={saving} onClick={practice.complete}>
        Hoàn thành phiên
      </button>}
  </>;
}

export default function QuestionPractice() {
  const { practice, voice, config } = useOutletContext();
  const [search] = useSearchParams();
  const { session, checking, questions } = practice;

  if (checking) return <p role="status">Đang tải phiên luyện tập…</p>;
  if (!session || !questions.length) return <Navigate to="/kaiwa/questions" replace />;
  if (session.status === "completed") {
    const retry = new Set(session.answers.filter(({ selfAssessment }) => selfAssessment === "retry")
      .map(({ questionId }) => questionId));
    const items = questions.filter(({ _id }) => retry.has(_id));
    if (search.get("review") === "retry" && items.length) {
      return <RetryRound key={session.sessionId} questions={items} voice={voice} autoplay={config.autoplay} />;
    }
    return <Navigate to="/kaiwa/questions/result" replace />;
  }
  return <SessionRound key={session.sessionId} practice={practice} voice={voice} autoplay={config.autoplay} />;
}
