import { useCallback, useEffect, useRef } from "react";
import { createKaiwaPlayback } from "../pages/Kaiwa/kaiwaPlayback";
import { useJapaneseTts } from "./JapaneseTtsContext";

export default function useJapaneseSpeech() {
  const { choose, selected } = useJapaneseTts();
  const player = useRef(null);
  const stop = useCallback(() => player.current?.stop(), []);
  const speak = useCallback((text) => {
    if (typeof text !== "string" || !text.trim()) return;
    const voice = choose();
    if (!voice) return;
    player.current ??= createKaiwaPlayback(() => {});
    player.current.play([{ id: text, jp: text, voice }]);
  }, [choose]);

  useEffect(() => stop, [stop]);
  return { speak, stop, available: Boolean(selected) };
}
