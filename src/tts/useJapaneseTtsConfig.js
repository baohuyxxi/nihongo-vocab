import { useEffect, useState } from "react";
import { readStored, writeStored } from "../pages/Kaiwa/kaiwaState";
import { isJapaneseVoice } from "../utils/speak";
import { normalizeJapaneseTtsConfig, selectedJapaneseVoice } from "./JapaneseTtsContext";

const key = "japanese.tts.v1";
const legacyStorageKey = "kaiwa.voice.v2";

function systemVoices(synth) {
  const voices = synth.getVoices();
  return voices.filter((voice) => voice.voiceURI && isJapaneseVoice(voice)).map(({ name, voiceURI, default: isDefault }) => ({
    key: "webspeech:" + voiceURI,
    engine: "webspeech",
    uri: voiceURI,
    isDefault,
    label: name.replace(/^Microsoft\s+/i, "").replace(/\s+-\s+Japanese\b.*$/i, "").replace(/\s+\(Japanese(?:[^)]*)\)$/i, "").trim() || name,
  }));
}

function browserStorage() {
  try { return window.localStorage } catch { return null }
}

function initialConfig() {
  return normalizeJapaneseTtsConfig(readStored(browserStorage(), key) ??
    readStored(browserStorage(), legacyStorageKey) ?? {});
}

export default function useJapaneseTtsConfig() {
  const [initial] = useState(initialConfig);
  const [config, setConfig] = useState(initial);
  const [webVoices, setWebVoices] = useState([]);
  const [webLoading, setWebLoading] = useState(() =>
    Boolean(globalThis.speechSynthesis && globalThis.SpeechSynthesisUtterance));
  const voices = [...new Map(webVoices.map((voice) => [voice.key, voice])).values()];
  const selected = selectedJapaneseVoice(config, voices);
  const loading = webLoading;
  const emptyMessage = loading ? "Đang tải giọng tiếng Nhật…"
    : "Chưa có giọng tiếng Nhật. Bạn có thể thêm giọng tiếng Nhật trong cài đặt thiết bị.";

  useEffect(() => {
    const synth = globalThis.speechSynthesis;
    if (!synth || !globalThis.SpeechSynthesisUtterance) return;
    let published = [];
    let removalTimer;

    function publish(next) {
      published = next;
      setWebVoices(next);
    }

    function refresh() {
      const next = systemVoices(synth);
      const nextKeys = new Set(next.map(({ key }) => key));
      if (published.some(({ key }) => !nextKeys.has(key))) {
        // Confirm removals before replacing a list that may be temporarily incomplete.
        removalTimer ??= setTimeout(() => {
          removalTimer = undefined;
          publish(systemVoices(synth));
        }, 1500);
        return;
      }
      clearTimeout(removalTimer);
      removalTimer = undefined;
      publish(next);
    }

    synth.addEventListener("voiceschanged", refresh);
    window.addEventListener("focus", refresh);
    const timers = [0, 200, 650, 1500].map((delay) => setTimeout(() => {
      refresh();
      if (delay === 1500) setWebLoading(false);
    }, delay));
    return () => {
      clearTimeout(removalTimer);
      timers.forEach(clearTimeout);
      synth.removeEventListener("voiceschanged", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    // Leave storage empty on startup, including after clearing browser data.
    if (config !== initial) writeStored(browserStorage(), key, config);
  }, [config, initial]);

  return {
    config, voices, selected, emptyMessage, loading,
    update: (patch) => setConfig((previous) => ({ ...previous, ...patch })),
  };
}
