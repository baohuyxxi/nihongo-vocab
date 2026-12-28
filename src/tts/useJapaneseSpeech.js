import { useCallback, useEffect, useRef, useState } from "react";
import { createKaiwaPlayback } from "../pages/Kaiwa/kaiwaPlayback";
import { useJapaneseTts } from "./JapaneseTtsContext";

export default function useJapaneseSpeech({ allowLanguageFallback = false } = {}) {
  const { choose, selected } = useJapaneseTts();
  const player = useRef(null);
  const [speechError, setSpeechError] = useState("");
  const stop = useCallback(() => player.current?.stop(), []);
  const speak = useCallback((text) => {
    if (typeof text !== "string" || !text.trim()) return;
    const voice = choose();
    // Mobile browsers may expose no voice list until the first user-initiated utterance.
    // With no explicit voice the player asks the system for ja-JP synchronously.
    if (!voice && !allowLanguageFallback) return;
    player.current ??= createKaiwaPlayback(({ status, error, message }) => {
      if (!allowLanguageFallback) return;
      if (status === "blocked") setSpeechError("Trình duyệt đã chặn phát âm. Hãy chạm lại vào loa.");
      else if (error) setSpeechError(message || "Không phát được tiếng Nhật. Hãy kiểm tra giọng đọc tiếng Nhật trên thiết bị.");
      else setSpeechError("");
    });
    player.current.play([{ id: text, jp: text, voice }]);
  }, [choose, allowLanguageFallback]);

  useEffect(() => stop, [stop]);
  return { speak, stop, speechError, available: Boolean(selected) };
}
