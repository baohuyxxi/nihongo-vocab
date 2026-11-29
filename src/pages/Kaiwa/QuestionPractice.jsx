import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Headphones, Play, RotateCcw, SlidersHorizontal, Square, Volume2, X } from "lucide-react";
import { Link, Navigate, useOutletContext, useSearchParams } from "react-router-dom";
import JapaneseIMEInput from "../../components/JapaneseIMEInput";
import { button, Japanese, panel, primary } from "./KaiwaUi";
import KaiwaVoiceSettings, { VoiceSpeed } from "./KaiwaVoiceSettings";
import useKaiwaAudio from "./useKaiwaAudio";
import { selectPlaybackVoice } from "./useKaiwaVoiceConfig";

function QuestionAudio({ item, index, audio, voice, selected, play, onSettings }) {
  const playing = audio.status === "playing" && audio.activeId === item._id;
  const loading = audio.status === "loading" && audio.activeId === item._id;
  const blocked = audio.status === "blocked" && audio.activeId === item._id;
  const unavailable = !selected && !voice.loading;

  return <section className="rounded-3xl bg-blue-500/10 px-4 py-4 text-center sm:py-5" aria-label="Âm thanh câu hỏi">
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <p className="font-semibold">Câu {index + 1}</p>
      <VoiceSpeed voice={voice} onChange={(patch) => {
        audio.stop();
        voice.update(patch);
      }} />
    </div>
    <div className="my-2 flex items-center justify-center gap-4">
      <Waveform playing={playing} />
      <button type="button" onClick={play} disabled={!selected || loading}
        aria-label={playing ? "Phát lại câu hỏi" : "Nghe câu hỏi"}
        className="grid size-20 place-items-center rounded-full bg-blue-700 text-white shadow-lg hover:bg-blue-800 disabled:opacity-50">
        <Play size={31} fill="currentColor" aria-hidden="true" />
      </button>
      <Waveform playing={playing} />
    </div>
    <p role="status" className="font-semibold">
      {loading ? "Đang chuẩn bị âm thanh…" : playing ? "Đang phát" : "Nghe câu hỏi"}
    </p>
    {blocked && <p role="status" className="text-sm">Trình duyệt cần thao tác phát. Hãy nhấn nút nghe.</p>}
    <p className="theme-muted text-sm">
      {playing ? audio.voiceLabel : selected?.label ?? (voice.loading ? "Đang tải giọng tiếng Nhật…" : "")}
    </p>
    <div className="mt-3 flex justify-center gap-2">
      <button type="button" className={button} disabled={!selected || loading} onClick={play}>
        <RotateCcw size={16} aria-hidden="true" /> Phát lại
      </button>
      <button type="button" className={button} disabled={audio.status === "idle"} onClick={audio.stop}>
        <Square size={16} aria-hidden="true" /> Dừng
      </button>
    </div>
    {(unavailable || audio.error) && <div className="mt-3 space-y-2">
      <p role="alert">{audio.error
        ? "Không phát được giọng này. Hãy thử lại hoặc chọn giọng khác."
        : voice.emptyMessage}</p>
      <button type="button" className={button} onClick={onSettings}>Chọn giọng đọc</button>
    </div>}
  </section>;
}

function AudioSettingsDialog({ voice, audio, onClose }) {
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return <dialog ref={dialog} aria-labelledby="kaiwa-audio-settings-title"
    onCancel={(event) => {
      event.preventDefault();
      onClose();
    }}
    className="theme-panel fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none overflow-y-auto rounded-t-2xl p-4 shadow-2xl backdrop:bg-slate-950/55 sm:inset-0 sm:m-auto sm:w-11/12 sm:max-w-xl sm:rounded-2xl"
    style={{ maxHeight: "min(85vh, 38rem)" }}>
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 id="kaiwa-audio-settings-title" className="text-lg font-bold">Cài đặt âm thanh</h2>
      <button type="button" className={button} onClick={onClose} aria-label="Đóng cài đặt âm thanh">
        <X size={18} aria-hidden="true" />
      </button>
    </div>
    <KaiwaVoiceSettings voice={voice} audio={audio} showSpeed={false} />
  </dialog>;
}

function Waveform({ playing }) {
  return <div className="flex h-10 items-center gap-1" aria-hidden="true">
    {[12, 26, 39, 21, 12].map((height, i) => <span key={i}
      className={"w-1 rounded-full bg-blue-500/60 " + (playing ? "motion-safe:animate-pulse" : "")}
      style={{ height, animationDelay: i * 110 + "ms" }} />)}
  </div>;
}

function RevealButton({ open, toggle, children }) {
  return <button type="button" className={button} aria-expanded={open} onClick={() => toggle(!open)}>
    {open ? "Ẩn" : "Hiện"} {children}
  </button>;
}

function QuestionCard({ item, index, answer, draft, onDraft, onAssess, saving, voice, autoplay, progress }) {
  const audio = useKaiwaAudio();
  const input = useRef(null);
  const autoPlayed = useRef(false);
  const [settings, setSettings] = useState(false);
  const [showQuestionJP, setShowQuestionJP] = useState(false);
  const [showQuestionVI, setShowQuestionVI] = useState(false);
  const [showSuggestedAnswers, setShowSuggestedAnswers] = useState(false);
  const [showInput, setShowInput] = useState(false);
  const [random] = useState(() => Math.random());
  const selected = useMemo(() => selectPlaybackVoice(voice, random), [voice, random]);
  const { play, stop } = audio;

  useEffect(() => {
    if (!autoplay || !selected || autoPlayed.current) return;
    const timer = setTimeout(() => {
      if (autoPlayed.current) return;
      autoPlayed.current = true;
      play([{ id: item._id, jp: item.question.jp, voice: selected }]);
    }, 0);
    return () => clearTimeout(timer);
  }, [autoplay, item, play, selected]);

  function playText(id, jp) {
    autoPlayed.current = true;
    if (selected) play([{ id, jp, voice: selected }]);
  }

  function toggleSettings(open) {
    autoPlayed.current = true;
    stop();
    setSettings(open);
  }

  return <>
    <PracticeHeader index={index} {...progress}>
      <button type="button" className={button} aria-haspopup="dialog" aria-expanded={settings}
        onClick={() => toggleSettings(true)}>
        <SlidersHorizontal size={17} /> Cài đặt âm thanh
      </button>
    </PracticeHeader>
    {settings && <AudioSettingsDialog voice={voice} audio={audio} onClose={() => toggleSettings(false)} />}
    <QuestionAudio item={item} index={index} audio={audio} voice={voice} selected={selected}
      onSettings={() => toggleSettings(true)} play={() => playText(item._id, item.question.jp)} />
    <section className={panel}>
      <p className="font-medium"><Headphones size={17} className="mr-2 inline" />Tự trả lời thành tiếng rồi chọn mức tự đánh giá.</p>
      {answer ? <p role="status" className="font-medium">
        Đã lưu · {answer.selfAssessment === "known" ? "Đã trả lời được" : "Cần luyện lại"}
      </p> : <div className="grid grid-cols-2 gap-2">
        <button type="button" className={button + " min-h-12"} disabled={saving}
          onClick={() => onAssess("retry")}>Cần luyện lại</button>
        <button type="button" className={primary + " min-h-12"} disabled={saving}
          onClick={() => onAssess("known")}>Đã trả lời được</button>
      </div>}
      <div className="flex flex-wrap gap-2">
        <RevealButton open={showQuestionJP} toggle={setShowQuestionJP}>tiếng Nhật</RevealButton>
        <RevealButton open={showQuestionVI} toggle={setShowQuestionVI}>nghĩa Việt</RevealButton>
        <RevealButton open={showSuggestedAnswers} toggle={setShowSuggestedAnswers}>câu trả lời gợi ý</RevealButton>
        <RevealButton open={showInput} toggle={setShowInput}>ô nhập tùy chọn</RevealButton>
      </div>
      {showQuestionJP && <Japanese text={item.question.jp} reading={item.question.reading} showReading />}
      {showQuestionVI && <p className="break-words">{item.question.vi}</p>}
      {showInput && <div className="space-y-1">
        <label htmlFor="kaiwa-answer" className="text-sm font-medium">Câu trả lời tiếng Nhật</label>
        <JapaneseIMEInput id="kaiwa-answer" ref={input} direction="vi_jp"
          value={answer?.userAnswer ?? draft} onChange={onDraft}
          disabled={saving || Boolean(answer)} showSubmit={false} maxLength={1000} />
      </div>}
      {showSuggestedAnswers && <div className="space-y-2">
        <h2 className="font-semibold">Câu trả lời gợi ý</h2>
        {!item.suggestedAnswers?.length && <p className="theme-muted">Chưa có câu trả lời gợi ý.</p>}
        {item.suggestedAnswers?.map((suggestion) => <div key={suggestion.id}
          className="flex flex-wrap items-start justify-between gap-2 rounded-xl bg-slate-500/10 p-3">
          <div className="min-w-0">
            <Japanese text={suggestion.jp} reading={suggestion.reading} showReading />
            {suggestion.vi && <p>{suggestion.vi}</p>}
            {suggestion.explanation && <p className="theme-muted text-sm">{suggestion.explanation}</p>}
          </div>
          <button type="button" className={button} disabled={!selected}
            onClick={() => playText("suggestion:" + suggestion.id, suggestion.jp)}>
            <Volume2 size={17} aria-hidden="true" /> Nghe câu mẫu
          </button>
        </div>)}
      </div>}
    </section>
  </>;
}

function PracticeHeader({ index, count, answered, retry, children }) {
  return <header className="space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Link className={button} to={retry ? "/kaiwa/questions/result" : "/kaiwa/questions"}>
        <ArrowLeft size={16} /> {retry ? "Kết quả" : "Cấu hình"}
      </Link>
      <p className="theme-muted text-sm" aria-live="polite">
        Câu {index + 1}/{count} · Đã tự đánh giá {answered}/{count}
      </p>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-2xl font-bold">{retry ? "Luyện lại câu chưa nhớ" : "Nghe & trả lời"}</h1>
      {children}
    </div>
    <div className="h-2.5 overflow-hidden rounded-full bg-slate-500/20"
      role="progressbar" aria-label="Tiến độ tự đánh giá" aria-valuemin={0} aria-valuemax={count} aria-valuenow={answered}>
      <div className="h-full rounded-full bg-blue-600 motion-safe:transition-[width]"
        style={{ width: (answered / count * 100) + "%" }} />
    </div>
  </header>;
}

function Navigation({ index, count, onMove, disabled, children }) {
  return <nav className="flex flex-wrap items-center gap-2" aria-label="Điều hướng câu hỏi">
    <button type="button" className={button} disabled={disabled || index === 0} onClick={() => onMove(index - 1)}>
      <ChevronLeft size={18} /> Câu trước
    </button>
    <button type="button" className={button} disabled={disabled || index >= count - 1} onClick={() => onMove(index + 1)}>
      Câu tiếp <ChevronRight size={18} />
    </button>
    {children}
  </nav>;
}

function RetryRound({ questions, voice, autoplay }) {
  const [index, setIndex] = useState(0);
  const [moved, setMoved] = useState(false);
  const [drafts, setDrafts] = useState({});
  const [answers, setAnswers] = useState({});
  const item = questions[index];

  function move(nextIndex) {
    setMoved(true);
    setIndex(nextIndex);
  }

  return <>
    <QuestionCard key={item._id} item={item} index={index} voice={voice} autoplay={autoplay && moved}
      progress={{ count: questions.length, answered: Object.keys(answers).length, retry: true }}
      answer={answers[item._id]} draft={drafts[item._id] ?? ""}
      onDraft={(value) => setDrafts((previous) => ({ ...previous, [item._id]: value }))}
      onAssess={(selfAssessment) => {
        const next = { ...answers, [item._id]: { selfAssessment, userAnswer: drafts[item._id] ?? "" } };
        setAnswers(next);
        const nextIndex = questions.findIndex(({ _id }) => !next[_id]);
        if (nextIndex >= 0) move(nextIndex);
      }} />
    <Navigation count={questions.length} index={index} onMove={move}>
      {Object.keys(answers).length === questions.length &&
        <Link className={primary} to="/kaiwa/questions/result">Xem kết quả</Link>}
    </Navigation>
  </>;
}

function SessionRound({ practice, voice, autoplay }) {
  const { session, index, questions, saving } = practice;
  const item = questions[index];
  const [openedIndex] = useState(index);
  const [moved, setMoved] = useState(false);

  // Once a new question is shown, autoplay also applies when returning to the first one.
  if (!moved && index !== openedIndex) setMoved(true);

  return <>
    <QuestionCard key={item._id} item={item} index={index} voice={voice} autoplay={autoplay && moved}
      progress={{ count: questions.length, answered: session.answers.length }}
      answer={session.answers.find(({ questionId }) => questionId === item._id)}
      draft={practice.drafts[item._id] ?? ""} saving={saving}
      onDraft={(value) => practice.draft(item._id, value)}
      onAssess={(value) => practice.assess(item._id, value)} />
    <Navigation count={questions.length} index={index} onMove={practice.navigate} disabled={saving}>
      {session.answers.length === questions.length &&
        <button type="button" className={primary} disabled={saving} onClick={practice.complete}>
          Hoàn thành phiên
        </button>}
    </Navigation>
  </>;
}

export default function QuestionPractice() {
  const { practice, voice, config } = useOutletContext();
  const [search] = useSearchParams();
  const { session, checking, questions, index } = practice;

  if (checking) return <p role="status">Đang tải phiên luyện tập…</p>;
  if (!session || !questions[index]) return <Navigate to="/kaiwa/questions" replace />;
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
