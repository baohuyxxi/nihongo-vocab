import assert from "node:assert/strict";
import { test } from "node:test";
import { createKaiwaPlayback } from "./kaiwaPlayback.js";
import { loadSpeakers, resolveVoicevoxUrl, synthesize } from "./voicevox.js";
import { normalizeJapaneseTtsConfig, selectPlaybackVoice } from "../../tts/JapaneseTtsContext.js";
import { isJapaneseVoice } from "../../utils/speak.js";

test("global playback restores browser voices, ignores old engine IDs and snapshots speed", () => {
  const first = { key: "webspeech:first", uri: "first", isDefault: true };
  const second = { key: "webspeech:second", uri: "second" };
  const voices = [first, second];
  const config = normalizeJapaneseTtsConfig({ voiceKey: second.key, speed: 1.25, mode: "random" });
  const choice = selectPlaybackVoice(config, voices, 0.1);
  config.speed = 0.75;
  assert.deepEqual(choice, { ...first, speed: 1.25 });
  assert.deepEqual(selectPlaybackVoice(config, voices, 0.9), { ...second, speed: 0.75 });
  assert.deepEqual(selectPlaybackVoice(config, voices), { ...second, speed: 0.75 });
  assert.equal(selectPlaybackVoice(config, [], 0.1), null);
  const retired = normalizeJapaneseTtsConfig({ voiceKey: "aivis:42", speed: 0.75 });
  assert.equal(retired.voiceKey, null);
  assert.deepEqual(selectPlaybackVoice(retired, voices), { ...first, speed: 0.75 });
  assert.deepEqual(["ja", "ja-JP", "en-US"].filter((lang) => isJapaneseVoice({ lang })), ["ja", "ja-JP"]);
});

test("dialogue plays each recording in order and cancels another player's browser speech", () => {
  const voice = { voiceURI: "test", lang: "ja" };
  let cancelled = false;
  const speech = createKaiwaPlayback(() => {}, {
    synth: { getVoices: () => [voice], cancel() { cancelled = true; } },
    speak() { return {}; },
  });
  const played = [];
  const media = { play() {}, pause() {}, removeAttribute() {}, load() {} };
  const dialogue = createKaiwaPlayback(() => {}, {
    makeAudio(url) { played.push(url); return media; },
  });
  speech.play([{ id: "global", jp: "text", voice: { engine: "webspeech", uri: "test", speed: 1 } }]);
  dialogue.play([{ id: 1, audioUrl: "/speaker-a.wav" }, { id: 2, audioUrl: "/speaker-b.wav" }]);
  assert.equal(cancelled, true);
  media.onended();
  assert.deepEqual(played, ["/speaker-a.wav", "/speaker-b.wav"]);
  dialogue.stop();
});

test("VOICEVOX cache separates text, style ID and synthesis speed", async (context) => {
  const requests = [];
  context.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ url: new URL(url), body: options.body });
    return new Response(options.body ? "wave" : "{}");
  });
  const { signal } = new AbortController();
  const first = await synthesize("cache", 42, 1, signal);
  assert.equal(await synthesize("cache", 42, 1, signal), first);
  await synthesize("cache", 43, 1, signal);
  await synthesize("cache", 42, 1.15, signal);
  await synthesize("another", 42, 1, signal);

  assert.equal(requests.length, 8);
  assert.equal(requests[2].url.searchParams.get("speaker"), "43");
  assert.equal(JSON.parse(requests[5].body).speedScale, 1.15);
  assert.equal(requests[6].url.searchParams.get("text"), "another");
});

test("Web Speech uses the selected Japanese voice and stops the utterance on navigation", () => {
  const states = [];
  const voices = [
    { lang: "en-US", voiceURI: "en" },
    { lang: "ja-JP", voiceURI: "ja-default" },
    { lang: "ja-JP", voiceURI: "ja-selected" },
  ];
  let events;
  let stopped = false;
  const utterance = {};
  const player = createKaiwaPlayback((state) => states.push(state), {
    synth: { getVoices: () => voices, cancel: () => { stopped = true; } },
    makeAudio: () => assert.fail("system voice requested a clip"),
    speak(text, speed, voice, callbacks) {
      assert.deepEqual([text, speed, voice], ["Japanese text", 0.85, voices[2]]);
      events = callbacks;
      return utterance;
    },
  });
  player.play([{ id: "question", jp: "Japanese text", voice: { engine: "webspeech", uri: "ja-selected", speed: 0.85 } }]);
  assert.equal(states.at(-1).status, "loading");
  events.onStart();
  assert.equal(states.at(-1).status, "playing");
  player.stop();
  assert.equal(stopped, true);
  events.onStart();
  assert.equal(states.at(-1).status, "idle");
});

test("Web Speech with a missing Japanese voice does not read with a substitute", () => {
  const states = [];
  const player = createKaiwaPlayback((state) => states.push(state), {
    synth: { getVoices: () => [{ lang: "en-US", voiceURI: "en" }] },
    speak: () => assert.fail("unexpected voice"),
  });
  player.play([{ id: "question", jp: "Japanese text", voice: { engine: "webspeech", uri: "ja-selected", speed: 1 } }]);
  assert.equal(states.at(-1).error, true);
});

test("VOICEVOX defaults to loopback on local HTTP and requires a reachable endpoint elsewhere", () => {
  const local = { hostname: "localhost", protocol: "http:" };
  const production = { hostname: "app.vercel.app", protocol: "https:" };
  assert.equal(resolveVoicevoxUrl("", local), "http://127.0.0.1:50021");
  assert.equal(resolveVoicevoxUrl("http://127.0.0.1:50021", local), "http://127.0.0.1:50021");
  assert.equal(resolveVoicevoxUrl("http://127.0.0.1:50021", production), "");
  assert.equal(resolveVoicevoxUrl("http://voice.example.com", production), "");
  assert.equal(resolveVoicevoxUrl("", production), "");
  const lan = { hostname: "192.168.1.10", protocol: "http:" };
  assert.equal(resolveVoicevoxUrl("", lan), "");
  assert.equal(resolveVoicevoxUrl("http://127.0.0.1:50021", lan), "");
  assert.equal(resolveVoicevoxUrl("http://192.168.1.10:50021", lan), "http://192.168.1.10:50021");
  assert.equal(resolveVoicevoxUrl(" https://voice.example.com/ ", production),
    "https://voice.example.com");
});

test("VOICEVOX checks version, keeps reading styles and reports endpoint HTTP errors", async (context) => {
  const paths = [];
  let failing = false;
  context.mock.method(globalThis, "fetch", async (value) => {
    const { pathname } = new URL(value);
    paths.push(pathname);
    if (failing) return new Response(null, { status: 503 });
    if (pathname === "/version") return Response.json("1.0.0");
    return Response.json([{ speaker_uuid: "speaker", name: "Voice", styles: [
      { id: 0, type: "talk", name: "Normal" }, { id: 2, type: "sing", name: "Song" },
    ] }]);
  });
  const { signal } = new AbortController();
  assert.deepEqual(await loadSpeakers(signal), {
    version: "1.0.0", speakers: [{ id: "speaker", name: "Voice", styles: [{ id: 0, type: "talk", name: "Normal" }] }],
  });
  assert.deepEqual(paths, ["/version", "/speakers"]);
  failing = true;
  await assert.rejects(loadSpeakers(signal), /\/version.*HTTP 503/);
});
