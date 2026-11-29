export function resolveLocalEngineUrl(value, location, loopbackUrl) {
  const configured = (value?.trim() ?? "").replace(/\/+$/, "");
  const loopback = ["localhost", "127.0.0.1", "[::1]"];
  if (!location) return configured;
  if (!configured) {
    return location.protocol === "http:" && loopback.includes(location.hostname) ? loopbackUrl : "";
  }
  let url;
  try {
    url = new URL(configured);
  } catch {
    return configured;
  }
  if (loopback.includes(url.hostname) && !loopback.includes(location.hostname)) return "";
  if (location.protocol === "https:" && url.protocol !== "https:") return "";
  return configured;
}

export async function requestSpeechEngine(base, engineName, path, signal, read, options, timeoutMs = 8000) {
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
    if (controller.signal.aborted) throw new Error(engineName + " hết thời gian chờ tại " + route + ".");
    throw error;
  } finally {
    signal.removeEventListener("abort", abort);
    clearTimeout(timeout);
  }
}

