import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createKaiwaRecognition, idleRecognition } from "./kaiwaRecognition";

export default function useKaiwaRecognition() {
  const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
  const secure = globalThis.isSecureContext !== false;
  const supported = secure && typeof Recognition === "function";
  const [state, setState] = useState(idleRecognition);
  const controller = useRef(null);

  useLayoutEffect(() => () => {
    controller.current?.dispose();
    controller.current = null;
  }, []);

  useEffect(() => {
    function onVisibilityChange() {
      if (document.hidden) controller.current?.cancel();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  return {
    ...state,
    supported,
    secure,
    active: ["starting", "listening", "stopping"].includes(state.phase),
    start() {
      if (!supported) return;
      controller.current ??= createKaiwaRecognition(Recognition, setState);
      controller.current.start();
    },
    stop: () => controller.current?.stop(),
    cancel: () => controller.current?.cancel(),
  };
}
