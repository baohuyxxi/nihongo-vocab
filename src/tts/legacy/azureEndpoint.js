const names = new Map([
  ["ja-JP-NanamiNeural", "Nanami"],
  ["ja-JP-KeitaNeural", "Keita"],
  ["ja-JP-AoiNeural", "Aoi"],
  ["ja-JP-DaichiNeural", "Daichi"],
]);

const xmlEntities = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
let catalog;

function json(res, status, value) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(value));
}

async function readBody(req) {
  if (req.body !== undefined) {
    const value = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
    return value.length <= 8192 ? JSON.parse(value) : null;
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 8192) {
      req.resume();
      return null;
    }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function voices(endpoint, key) {
  if (catalog?.endpoint === endpoint && catalog.key === key && catalog.expires > Date.now()) {
    return catalog.voices;
  }
  const response = await fetch(endpoint + "/cognitiveservices/voices/list", {
    headers: { "Ocp-Apim-Subscription-Key": key },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Azure voice list failed");
  const available = new Set((await response.json()).filter(({ Locale }) => Locale === "ja-JP")
    .map(({ ShortName }) => ShortName));
  const list = Array.from(names, ([id, label]) => ({ id, label })).filter(({ id }) => available.has(id));
  catalog = { endpoint, key, voices: list, expires: Date.now() + 300_000 };
  return list;
}

export default function handler(req, res) {
  return japaneseTts(req, res, process.env);
}

export async function japaneseTts(req, res, env) {
  const key = env.AZURE_SPEECH_KEY?.trim();
  const region = env.AZURE_SPEECH_REGION?.trim().toLowerCase();
  if (!key || !region || !/^[a-z0-9-]+$/.test(region)) {
    return json(res, req.method === "GET" ? 200 : 503, { voices: [], enabled: false });
  }
  const endpoint = "https://" + region + ".tts.speech.microsoft.com";
  try {
    if (req.method === "GET") return json(res, 200, { voices: await voices(endpoint, key) });
    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return json(res, 405, { error: "Phương thức không được hỗ trợ." });
    }
    const payload = await readBody(req).catch(() => null);
    const text = typeof payload?.text === "string" ? payload.text.trim() : "";
    const { voice, speed } = payload ?? {};
    if (!text || text.length > 1000 || !names.has(voice) ||
        !Number.isFinite(speed) || speed < 0.5 || speed > 2) {
      return json(res, 400, { error: "Nội dung, giọng hoặc tốc độ đọc không hợp lệ." });
    }
    if (!(await voices(endpoint, key)).some(({ id }) => id === voice)) {
      return json(res, 400, { error: "Giọng đọc này hiện không khả dụng." });
    }
    const rate = Math.round((speed - 1) * 100);
    const escaped = text.replace(/[&<>]/g, (char) => xmlEntities[char]);
    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ja-JP"><voice name="${voice}"><prosody rate="${rate >= 0 ? "+" : ""}${rate}%">${escaped}</prosody></voice></speak>`;
    const response = await fetch(endpoint + "/cognitiveservices/v1", {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "minna-vocab",
      },
      body: ssml,
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error("Azure synthesis failed");
    const audio = Buffer.from(await response.arrayBuffer());
    res.writeHead(200, { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" });
    res.end(audio);
  } catch {
    json(res, 502, { error: "Không kết nối được Azure Speech." });
  }
}
import { Buffer } from "node:buffer";
import process from "node:process";

// Legacy Azure endpoint, kept for rollback.
