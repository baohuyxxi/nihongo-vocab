const endpoint = "/api/japanese-tts";

export async function loadAzureVoices(signal) {
  const response = await fetch(endpoint, { signal });
  if (!response.ok) throw new Error("Không tải được giọng Azure Speech.");
  const { voices } = await response.json();
  return voices.map(({ id, label }) => ({
    key: "azure:" + id, engine: "azure", id, label,
  }));
}

export async function synthesizeAzure(text, voice, speed, signal) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice, speed }),
    signal,
  });
  if (!response.ok) throw new Error("Không phát được giọng Azure Speech.");
  return response.blob();
}
// Legacy Azure integration, retained outside the active voice catalog.
