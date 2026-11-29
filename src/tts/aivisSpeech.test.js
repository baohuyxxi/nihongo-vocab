import assert from "node:assert/strict";
import { test } from "node:test";
import { loadAivisSpeakers, resolveAivisSpeechUrl, synthesizeAivisSpeech } from "./aivisSpeech.js";
import { requestSpeechEngine } from "./localSpeechEngine.js";

test("AivisSpeech defaults to local HTTP only and accepts an explicit LAN URL", () => {
  const local = { hostname: "localhost", protocol: "http:" };
  const lan = { hostname: "192.168.1.10", protocol: "http:" };
  const production = { hostname: "app.vercel.app", protocol: "https:" };
  assert.equal(resolveAivisSpeechUrl(undefined, local), "http://127.0.0.1:10101");
  assert.equal(resolveAivisSpeechUrl(undefined, lan), "");
  assert.equal(resolveAivisSpeechUrl("http://127.0.0.1:10101", lan), "");
  assert.equal(resolveAivisSpeechUrl("http://192.168.1.10:10101", lan), "http://192.168.1.10:10101");
  assert.equal(resolveAivisSpeechUrl(undefined, production), "");
  assert.equal(resolveAivisSpeechUrl("http://192.168.1.10:10101", production), "");
});

test("AivisSpeech reads installed styles, preserves AudioQuery fields and caches only valid WAVs", async (context) => {
  const requests = [];
  const query = { accent_phrases: [], speedScale: 1, tempoDynamicsScale: 1.2, intonationScale: 0.8, pauseLength: null };
  let installed = true;
  let validWave = false;
  const wave = new Uint8Array(46);
  wave.set(new TextEncoder().encode("RIFF"));
  wave.set(new TextEncoder().encode("WAVE"), 8);
  context.mock.method(globalThis, "fetch", async (value, options) => {
    const url = new URL(value);
    requests.push({ url, options });
    if (url.pathname === "/version") return Response.json("1.0.0");
    if (url.pathname === "/speakers") return Response.json(installed ? [
      { speaker_uuid: "installed", name: "Installed", styles: [{ id: 1234, name: "Normal", type: "talk" }] },
    ] : []);
    if (url.pathname === "/audio_query") return Response.json(query);
    return new Response(validWave ? wave : "not a wave");
  });
  const { signal } = new AbortController();
  assert.deepEqual(await loadAivisSpeakers(signal), {
    version: "1.0.0",
    speakers: [{ id: "installed", name: "Installed", styles: [{ id: 1234, name: "Normal", type: "talk" }] }],
  });
  installed = false;
  assert.deepEqual((await loadAivisSpeakers(signal)).speakers, []);
  await assert.rejects(synthesizeAivisSpeech("こんにちは", 1234, 1.25, signal), /\/synthesis/);
  validWave = true;
  const audio = await synthesizeAivisSpeech("こんにちは", 1234, 1.25, signal);
  assert.equal(audio.type, "audio/wav");
  assert.equal(audio.size, wave.length);
  assert.equal(await synthesizeAivisSpeech("こんにちは", 1234, 1.25, signal), audio);
  assert.deepEqual(JSON.parse(requests.at(-1).options.body), { ...query, speedScale: 1.25 });
  assert.deepEqual(requests.map(({ url }) => url.pathname),
    ["/version", "/speakers", "/version", "/speakers", "/audio_query", "/synthesis", "/audio_query", "/synthesis"]);
  assert.equal(requests.at(-1).url.searchParams.get("speaker"), "1234");
  assert.ok(requests.every(({ url }) => url.port === "10101"));
});

test("an AivisSpeech request reports a timeout while the caller remains active", async (context) => {
  context.mock.method(globalThis, "fetch", (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  }));
  const { signal } = new AbortController();
  await assert.rejects(requestSpeechEngine("http://127.0.0.1:10101", "AivisSpeech", "/version", signal,
    (response) => response.json(), undefined, 10), /AivisSpeech.*\/version/);
  assert.equal(signal.aborted, false);
});
