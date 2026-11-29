import { requestSpeechEngine, resolveLocalEngineUrl } from "./localSpeechEngine.js";

const localUrl = "http://127.0.0.1:10101";
const cache = new Map();
const maxEntries = 40;

export function resolveAivisSpeechUrl(value, location) {
  return resolveLocalEngineUrl(value, location, localUrl);
}

export const aivisSpeechUrl = resolveAivisSpeechUrl(import.meta.env?.VITE_AIVIS_SPEECH_URL,
  globalThis.location ?? { hostname: "localhost", protocol: "http:" });

function request(path, signal, read, options, timeout) {
  if (!aivisSpeechUrl) throw new Error("Chưa cấu hình địa chỉ AivisSpeech cho thiết bị này.");
  let url;
  try {
    url = new URL(aivisSpeechUrl);
  } catch {
    throw new Error("VITE_AIVIS_SPEECH_URL không hợp lệ.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash ||
      url.port === "50021") {
    throw new Error("VITE_AIVIS_SPEECH_URL phải trỏ tới HTTP(S) của AivisSpeech.");
  }
  return requestSpeechEngine(aivisSpeechUrl, "AivisSpeech", path, signal, read, options, timeout);
}

export async function loadAivisSpeakers(signal) {
  const version = await request("/version", signal, (response) => response.json());
  const speakers = await request("/speakers", signal, (response) => response.json());
  if (typeof version !== "string" || !Array.isArray(speakers)) {
    throw new Error("Dữ liệu phiên bản hoặc danh sách giọng AivisSpeech không hợp lệ.");
  }
  return {
    version,
    speakers: speakers.filter((speaker) => speaker?.speaker_uuid && speaker.name && Array.isArray(speaker.styles))
      .map((speaker) => ({
        id: speaker.speaker_uuid,
        name: speaker.name,
        styles: speaker.styles.filter((style) => style?.name && Number.isSafeInteger(style.id) &&
          style.id >= 0 && (!style.type || style.type === "talk")),
      })).filter(({ styles }) => styles.length),
  };
}

async function readWave(response) {
  const blob = await response.blob();
  const header = new DataView(await blob.slice(0, 12).arrayBuffer());
  if (blob.size < 44 || header.getUint32(0) !== 0x52494646 || header.getUint32(8) !== 0x57415645) {
    throw new Error("Expected RIFF/WAVE audio");
  }
  return blob.type === "audio/wav" ? blob : new Blob([blob], { type: "audio/wav" });
}

export async function synthesizeAivisSpeech(text, styleId, speed, signal) {
  if (signal.aborted) throw new DOMException("Request aborted", "AbortError");
  const key = JSON.stringify([aivisSpeechUrl, text, styleId, speed]);
  const cached = cache.get(key);
  if (cached) {
    cache.delete(key);
    cache.set(key, cached);
    return cached;
  }

  const query = await request("/audio_query?" + new URLSearchParams({ text, speaker: styleId }), signal,
    async (response) => {
      const data = await response.json();
      if (!Array.isArray(data?.accent_phrases) || !Number.isFinite(data.speedScale)) {
        throw new Error("Invalid AivisSpeech AudioQuery");
      }
      return data;
    }, { method: "POST" });
  if (query.speedScale !== speed) query.speedScale = speed;
  const audio = await request("/synthesis?" + new URLSearchParams({ speaker: styleId }), signal, readWave, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(query),
  }, 30000);
  cache.set(key, audio);
  if (cache.size > maxEntries) cache.delete(cache.keys().next().value);
  return audio;
}
// Legacy AivisSpeech integration, retained outside the active playback path.
