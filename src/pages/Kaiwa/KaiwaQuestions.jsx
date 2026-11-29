import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { readStored, writeStored } from "./kaiwaState";
import useKaiwaPractice from "./useKaiwaPractice";
import { useJapaneseTts } from "../../tts/JapaneseTtsContext";

const key = "kaiwa.questions.v2";

export default function KaiwaQuestions() {
  const practice = useKaiwaPractice();
  const voice = useJapaneseTts();
  const [config, setConfig] = useState(() => {
    const { lessons, startLesson = null, endLesson = null, limit = "10", shuffle = true, autoplay = false } =
      readStored(localStorage, key) ?? {};
    return {
      startLesson: startLesson ?? (lessons?.length ? Math.min(...lessons) : null),
      endLesson: endLesson ?? (lessons?.length ? Math.max(...lessons) : null),
      limit, shuffle, autoplay,
    };
  });
  useEffect(() => {
    writeStored(localStorage, key, config);
  }, [config]);

  return <main className="mx-auto w-full max-w-5xl space-y-4 px-4 py-4 sm:px-6">
    {practice.error && <p role="alert" className="theme-panel rounded-xl p-3">{practice.error}</p>}
    {practice.warning && <p role="status">{practice.warning}</p>}
    <Outlet context={{ practice, voice, config, setConfig }} />
  </main>;
}
