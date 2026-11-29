import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as nextTick } from "node:timers/promises";
import { createKaiwaPlayback } from "./kaiwaPlayback.js";
import { loadSpeakers, resolveVoicevoxUrl, synthesize } from "./voicevox.js";

const item = {
  id: "question", jp: "Japanese text", audioUrl: "/unverified.wav", voice: { id: 42, speed: 1.15 },
};

test("stopping VOICEVOX aborts synthesis and ignores audio from the old question", async () => {
  let finish;
  let signal;
  const audio = [];
  const player = createKaiwaPlayback(() => {}, {
    generate(text, id, speed, requestSignal) {
      assert.deepEqual([text, id, speed], [item.jp, 42, 1.15]);
      signal = requestSignal;
      return new Promise((resolve) => { finish = resolve; });
    },
    makeAudio(url) { audio.push(url); },
  });

  player.play([item]);
  player.stop();
  assert.equal(signal.aborted, true);
  finish(new Blob(["old audio"]));
  await nextTick();
  assert.deepEqual(audio, []);
});

test("VOICEVOX waits for actual playback and retains prepared audio after autoplay is blocked", async () => {
  const statuses = [];
  let generationCount = 0;
  let playCount = 0;
  let paused = false;
  const media = {
    play() {
      if (++playCount === 1) return Promise.reject(new DOMException("Blocked", "NotAllowedError"));
      this.onplaying();
      return Promise.resolve();
    },
    pause() { paused = true; },
    removeAttribute() {},
    load() {},
  };
  const player = createKaiwaPlayback(({ status }) => statuses.push(status), {
    generate() {
      generationCount++;
      return Promise.resolve(new Blob(["voice"]));
    },
    makeAudio(url) {
      assert.match(url, /^blob:/);
      return media;
    },
  });

  player.play([item]);
  await nextTick();
  assert.deepEqual(statuses, ["loading", "blocked"]);
  player.play([item]);
  assert.deepEqual(statuses, ["loading", "blocked", "playing"]);
  assert.equal(generationCount, 1);
  player.stop();
  assert.equal(paused, true);
  assert.equal(media.onplaying, null);
});

test("a failed synthesis reports an error without using the clip or Web Speech", async () => {
  const states = [];
  const player = createKaiwaPlayback((state) => states.push(state), {
    generate: () => Promise.reject(new Error("offline")),
    makeAudio: () => assert.fail("unverified clip used"),
    speak: () => assert.fail("Web Speech used"),
    synth: { getVoices: () => [{ lang: "ja-JP" }] },
  });

  player.play([item]);
  await nextTick();
  assert.equal(states.at(-1).error, true);
  assert.equal(states.at(-1).status, "idle");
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
    generate: () => assert.fail("system voice requested VOICEVOX"),
    makeAudio: () => assert.fail("system voice requested a clip"),
    speak(text, speed, voice, callbacks) {
      assert.deepEqual([text, speed, voice], [item.jp, 0.85, voices[2]]);
      events = callbacks;
      return utterance;
    },
  });
  player.play([{ ...item, voice: { engine: "webspeech", uri: "ja-selected", speed: 0.85 } }]);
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
    generate: () => assert.fail("unexpected engine"),
  });
  player.play([{ ...item, voice: { engine: "webspeech", uri: "ja-selected", speed: 1 } }]);
  assert.equal(states.at(-1).error, true);
});

test("only local Vite dev uses the loopback default and LAN requires an explicit URL", () => {
  assert.equal(resolveVoicevoxUrl("", { hostname: "localhost" }, true), "http://127.0.0.1:50021");
  assert.equal(resolveVoicevoxUrl("", { hostname: "192.168.1.12" }, true), "");
  assert.equal(resolveVoicevoxUrl("", { hostname: "localhost" }, false), "");
  assert.equal(resolveVoicevoxUrl(" https://voice.example.com/ ", { hostname: "app.vercel.app" }, false),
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
