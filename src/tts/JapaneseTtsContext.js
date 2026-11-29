import { createContext, useContext } from "react";

export const JapaneseTtsContext = createContext(null);

export function useJapaneseTts() {
  return useContext(JapaneseTtsContext);
}

export function normalizeJapaneseTtsConfig(saved = {}) {
  const { engine, webVoiceURI, voiceKey, mode, speed } = saved;
  const savedKey = voiceKey ?? (engine === "webspeech" && webVoiceURI ? "webspeech:" + webVoiceURI : null);
  const compatible = typeof savedKey === "string" && savedKey.startsWith("webspeech:");
  return {
    voiceKey: compatible ? savedKey : null,
    mode: mode === "random" ? "random" : "fixed",
    speed: Number.isFinite(speed) && speed > 0 ? speed : 1,
  };
}

export function selectedJapaneseVoice(config, voices) {
  return voices.find(({ key }) => key === config.voiceKey) ??
    voices.find(({ isDefault }) => isDefault) ?? voices[0];
}

export function selectPlaybackVoice(config, voices, random) {
  const choice = config.mode === "random" && random !== undefined
    ? voices[Math.floor(random * voices.length)]
    : selectedJapaneseVoice(config, voices);
  return choice ? { ...choice, speed: config.speed } : null;
}
