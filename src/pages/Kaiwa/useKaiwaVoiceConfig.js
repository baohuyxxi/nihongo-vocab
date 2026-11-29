import { useEffect, useState } from "react";
import { readStored, writeStored } from "./kaiwaState";
import useKaiwaResource from "./useKaiwaResource";
import { loadSpeakers, voicevoxUrl } from "./voicevox";

const key = "kaiwa.voice.v2";
export const speeds = [0.7, 0.85, 1, 1.15, 1.3];

function systemVoices() {
  if (!globalThis.SpeechSynthesisUtterance) return [];
  const voices = globalThis.speechSynthesis?.getVoices() ?? [];
  return voices.filter(({ lang }) => /^ja(?:[-_]|$)/i.test(lang)).map(({ name, voiceURI }) => ({
    key: "webspeech:" + voiceURI,
    engine: "webspeech",
    uri: voiceURI,
    label: name.replace(/^Microsoft\s+/i, "").replace(/\s+-\s+Japanese\b.*$/i, "").trim() || name,
  }));
}

function initialConfig() {
  const { engine, speakerId, webVoiceURI, voiceKey, mode = "fixed", speed = 1 } =
    readStored(localStorage, key) ?? {};
  const legacyKey = engine === "webspeech"
    ? (webVoiceURI ? "webspeech:" + webVoiceURI : null)
    : (Number.isInteger(speakerId) ? "voicevox:" + speakerId : null);
  return { voiceKey: voiceKey ?? legacyKey, mode, speed };
}

export default function useKaiwaVoiceConfig() {
  const [config, setConfig] = useState(initialConfig);
  const [webVoices, setWebVoices] = useState(systemVoices);
  const [webLoading, setWebLoading] = useState(() =>
    Boolean(globalThis.speechSynthesis && globalThis.SpeechSynthesisUtterance));
  const resource = useKaiwaResource(voicevoxUrl ? "voicevox" : null, loadSpeakers);
  const engineVoices = (resource.value?.speakers ?? []).flatMap(({ name, styles }) =>
    styles.map(({ id, name: style }) => ({
      key: "voicevox:" + id,
      engine: "voicevox",
      id,
      label: styles.length > 1 ? name + " · " + style : name,
    })));
  const voices = [...new Map([...webVoices, ...engineVoices].map((voice) => [voice.key, voice])).values()];
  const preferred = voices.find((voice) => voice.key === config.voiceKey);
  const selected = preferred ?? voices[0];
  const loading = webLoading || resource.loading;
  const waitingForPreferred = config.voiceKey?.startsWith("voicevox:") ? resource.loading : webLoading;
  const notice = config.voiceKey && !preferred && selected && !waitingForPreferred
    ? "Giọng đã lưu không khả dụng. Đang chọn " + selected.label + "." : "";
  const emptyMessage = loading ? "Đang tải giọng tiếng Nhật…"
    : "Chưa có giọng tiếng Nhật. Bạn có thể thêm giọng tiếng Nhật trong cài đặt thiết bị.";

  useEffect(() => {
    const synth = globalThis.speechSynthesis;
    if (!synth || !globalThis.SpeechSynthesisUtterance) return;
    const timers = [];
    function refresh(final = false) {
      const next = systemVoices();
      setWebVoices(next);
      if (next.length || final) {
        timers.forEach(clearTimeout);
        setWebLoading(false);
      }
    }
    const onVoicesChanged = () => refresh();
    synth.addEventListener?.("voiceschanged", onVoicesChanged);
    [0, 200, 650, 1500].forEach((delay, i) => {
      timers.push(setTimeout(() => refresh(i === 3), delay));
    });
    return () => {
      timers.forEach(clearTimeout);
      synth.removeEventListener?.("voiceschanged", onVoicesChanged);
    };
  }, []);

  useEffect(() => {
    writeStored(localStorage, key, config);
  }, [config]);

  return {
    config, voices, selected, notice, emptyMessage, loading,
    update: (patch) => setConfig((previous) => ({ ...previous, ...patch })),
  };
}

export function selectPlaybackVoice(voice, random) {
  const { config, voices, selected } = voice;
  const choice = config.mode === "random" && random !== undefined
    ? voices[Math.floor(random * voices.length)] : selected;
  return choice ? { ...choice, speed: config.speed } : null;
}
