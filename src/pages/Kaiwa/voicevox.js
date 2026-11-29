const loopbackUrl = "http://127.0.0.1:50021";
const cache = new Map();
const maxEntries = 40;

export function resolveVoicevoxUrl(value, location, dev) {
  const configured = value?.trim();
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(location?.hostname);
  return (configured || (dev && loopback ? loopbackUrl : "")).replace(/\/+$/, "");
}

const engine = resolveVoicevoxUrl(
  import.meta.env?.VITE_VOICEVOX_URL,
  globalThis.location,
  import.meta.env?.DEV,
) || (import.meta.env ? "" : loopbackUrl);

export const voicevoxUrl = engine;

function endpoint() {
  if (!engine) throw new Error("Chưa cấu hình VITE_VOICEVOX_URL cho môi trường này.");
  let url;
  try {
    url = new URL(engine);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
      throw new Error("Invalid engine URL");
    }
  } catch {
    throw new Error("VITE_VOICEVOX_URL phải là địa chỉ HTTP hoặc HTTPS hợp lệ.");
  }
  if (globalThis.location?.protocol === "https:" && url.protocol !== "https:") {
    throw new Error("Trang đang dùng HTTPS. Hãy cấu hình URL VOICEVOX HTTPS hoặc chọn giọng hệ thống.");
  }
  return engine;
}

async function request(path, signal, read, options, timeoutMs = 8000) {
  const base = endpoint();
  const route = path.split("?")[0];
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal.aborted) abort();
  signal.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, timeoutMs);
  try {
    let response;
    try {
      response = await fetch(base + path, { ...options, signal: controller.signal });
    } catch (error) {
      if (controller.signal.aborted) throw error;
      throw new Error("Không kết nối được " + route + ". Kiểm tra Engine, mạng và CORS.");
    }
    if (!response.ok) throw new Error(route + " trả về HTTP " + response.status + ".");
    try {
      const value = await read(response);
      if (controller.signal.aborted) throw new DOMException("Request aborted", "AbortError");
      return value;
    } catch (error) {
      if (controller.signal.aborted) throw error;
      throw new Error("Dữ liệu từ " + route + " không hợp lệ.");
    }
  } catch (error) {
    if (signal.aborted) throw error;
    if (controller.signal.aborted) throw new Error("VOICEVOX hết thời gian chờ tại " + route + ".");
    throw error;
  } finally {
    signal.removeEventListener("abort", abort);
    clearTimeout(timeout);
  }
}

export async function loadSpeakers(signal) {
  const version = await request("/version", signal, (response) => response.json());
  const speakers = await request("/speakers", signal, (response) => response.json());
  if (typeof version !== "string" || !Array.isArray(speakers)) {
    throw new Error("URL đã cấu hình không trả dữ liệu VOICEVOX hợp lệ.");
  }
  return {
    version,
    speakers: speakers.filter((speaker) => Array.isArray(speaker?.styles)).map((speaker) => ({
      id: speaker.speaker_uuid,
      name: speaker.name,
      styles: speaker.styles.filter(({ type, id }) =>
        (!type || type === "talk") && Number.isInteger(id)),
    })).filter(({ styles }) => styles.length),
  };
}

export async function synthesize(text, speaker, speed, signal) {
  if (signal.aborted) throw new DOMException("Request aborted", "AbortError");
  const key = JSON.stringify([engine, text, speaker, speed]);
  const cached = cache.get(key);
  if (cached) {
    cache.delete(key);
    cache.set(key, cached);
    return cached;
  }

  const queryParams = new URLSearchParams({ text, speaker });
  const query = await request("/audio_query?" + queryParams, signal, (response) => response.json(), { method: "POST" });
  const audio = await request("/synthesis?" + new URLSearchParams({ speaker }), signal, (response) => response.blob(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...query, speedScale: speed }),
  }, 30000);
  cache.set(key, audio);
  if (cache.size > maxEntries) cache.delete(cache.keys().next().value);
  return audio;
}
