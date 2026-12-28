import { useRef } from "react";
import { useJapaneseTts } from "../../tts/JapaneseTtsContext";
import useKaiwaAudio from "./useKaiwaAudio";
export default function usePracticeMedia(disabled = false) {
  const audio = useKaiwaAudio(),
    voice = useJapaneseTts();
  const current = useRef(null);
  const interacted = useRef(false);
  function beforePlay() {
    interacted.current = true;
    current.current?.();
    current.current = null;
  }
  function stop() {
    beforePlay();
    audio.stop();
  }
  function beforeListen(_, cancel) {
    stop();
    current.current = cancel;
  }
  function play(items, loop = false) {
    beforePlay();
    audio.play(
      items.map((item) => ({
        ...item,
        jp: item.reading || item.hiragana || item.jp,
        voice: item.audioUrl ? null : voice.choose(),
      })),
      loop,
    );
  }
  function reset() {
    stop();
    interacted.current = false;
  }
  return { reset, voice, audio, beforeListen, disabled, stop, play, interacted };
}
