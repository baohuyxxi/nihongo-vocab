import "./QuestionPractice.css";
import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { readStored, writeStored } from "./kaiwaState";
import useKaiwaPractice from "./useKaiwaPractice";

const key = "kaiwa.questions.v2";

export default function KaiwaQuestions() {
  const practice = useKaiwaPractice();

  const [config, setConfig] = useState(() => {
    const {
      textbook,
      mode,
      reading = true,
      translation = false,
      follow = true,
      lessons,
      startLesson = null,
      endLesson = null,
      limit = "10",
      shuffle = true,
      autoplay = false,
    } = readStored(localStorage, key) ?? {};
    return {
      startLesson: startLesson ?? (lessons?.length ? Math.min(...lessons) : null),
      endLesson: endLesson ?? (lessons?.length ? Math.max(...lessons) : null),
      textbook,
      mode: mode === "listen" ? "listen" : "read",
      reading,
      translation,
      follow,
      limit,
      shuffle,
      autoplay,
    };
  });
  useEffect(() => {
    writeStored(localStorage, key, config);
  }, [config]);

  return (
    <main className="kaiwa-body mx-auto w-full max-w-5xl space-y-4 min-w-0 px-4 pt-4 pb-[calc(2rem+env(safe-area-inset-bottom))] [overflow-wrap:anywhere] sm:px-6">
      {practice.error && (
        <p role="alert" className="theme-panel rounded-xl p-3">
          {practice.error}
        </p>
      )}
      {practice.warning && <p role="status">{practice.warning}</p>}
      <Outlet context={{ practice, config, setConfig }} />
    </main>
  );
}
