import { useCallback, useLayoutEffect, useRef } from "react";
import { JapaneseTtsContext, selectPlaybackVoice } from "./JapaneseTtsContext";
import useJapaneseTtsConfig from "./useJapaneseTtsConfig";
import { isJapaneseVoice } from "../utils/speak";

export default function JapaneseTtsProvider({ children }) {
  const settings = useJapaneseTtsConfig();
  const latest = useRef(settings);
  useLayoutEffect(() => {
    latest.current = settings;
  }, [settings]);

  const choose = useCallback((preview = false) => {
    const current = latest.current;
    const systemUris = new Set((globalThis.speechSynthesis?.getVoices() ?? [])
      .filter(isJapaneseVoice)
      .map(({ voiceURI }) => voiceURI));
    const voices = current.voices.filter(({ uri }) => systemUris.has(uri));
    return selectPlaybackVoice(current.config, voices, preview ? undefined : Math.random());
  }, []);

  return <JapaneseTtsContext.Provider value={{ ...settings, choose }}>
    {children}
  </JapaneseTtsContext.Provider>;
}
