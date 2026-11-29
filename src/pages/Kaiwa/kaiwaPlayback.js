import { synthesize } from "./voicevox.js";
import { speakJP } from "../../utils/speak.js";

export const idlePlayback = { status: "idle", activeId: null, error: false };

export function createKaiwaPlayback(publish, {
  makeAudio = (url) => new Audio(url),
  synth = globalThis.speechSynthesis,
  speak = speakJP,
  generate = synthesize,
} = {}) {
  let queue = [];
  let index = 0;
  let repeat = false;
  let rate = 1;
  let sound = null;
  let paused = false;
  let nextOnResume = null;

  function release() {
    const previous = sound;
    sound = null;
    previous?.controller?.abort();
    clearTimeout(previous?.timeout);
    if (previous?.media) {
      previous.media.onended = null;
      previous.media.onerror = null;
      previous.media.onplaying = null;
      previous.media.onwaiting = null;
      previous.media.pause();
      previous.media.removeAttribute("src");
      previous.media.load();
    }
    if (previous?.url) URL.revokeObjectURL(previous.url);
    if (previous?.utterance) {
      previous.utterance.onstart = null;
      previous.utterance.onend = null;
      previous.utterance.onerror = null;
      synth?.cancel();
      if (synth?.paused) synth.resume();
    }
  }

  function stop(notify = true) {
    release();
    queue = [];
    paused = false;
    nextOnResume = null;
    if (notify) publish(idlePlayback);
  }

  function playCurrent(useClip = true) {
    release();
    const item = queue[index];
    if (!item) return stop();

    const current = {};
    sound = current;
    if (!item.voice) publish({ status: "playing", activeId: item.id, error: false, voiceLabel: item.voice?.label });
    const advance = () => {
      if (sound !== current) return;
      if (paused) {
        nextOnResume = advance;
        return;
      }
      if (!repeat) index++;
      playCurrent();
    };
    const fail = (message) => {
      if (sound !== current) return;
      if (!item.voice && current.media && item.jp && synth) {
        if (paused) nextOnResume = () => playCurrent(false);
        else playCurrent(false);
        return;
      }
      stop(false);
      publish({ ...idlePlayback, error: true, message: typeof message === "string" ? message : undefined });
    };

    function playMedia(url, mediaRate) {
      const media = makeAudio(url);
      current.media = media;
      media.playbackRate = mediaRate;
      media.onended = advance;
      media.onerror = fail;
      media.onplaying = () => {
        if (sound === current && !paused) {
          publish({ status: "playing", activeId: item.id, error: false, voiceLabel: item.voice?.label });
        }
      };
      media.onwaiting = () => {
        if (sound === current && !paused && item.voice) {
          publish({ status: "loading", activeId: item.id, error: false });
        }
      };
      current.playMedia = () => {
        current.blocked = false;
        media.play()?.catch((error) => {
          if (sound !== current || paused) return;
          if (item.voice && error?.name === "NotAllowedError") {
            current.blocked = true;
            publish({ status: "blocked", activeId: item.id, error: false });
          } else {
            fail();
          }
        });
      };
      current.playMedia();
    }

    async function playVoice() {
      const controller = new AbortController();
      current.controller = controller;
      publish({ status: "loading", activeId: item.id, error: false });
      try {
        const blob = await generate(item.jp, item.voice.id, item.voice.speed, controller.signal);
        if (sound !== current) return;
        if (controller.signal.aborted) return;
        current.url = URL.createObjectURL(blob);
        playMedia(current.url, 1);
      } catch (error) {
        fail(error.message);
      }
    }

    function playSystemVoice() {
      const voice = synth?.getVoices().find(({ voiceURI, lang }) =>
        voiceURI === item.voice.uri && /^ja(?:[-_]|$)/i.test(lang));
      if (!voice) return fail("Giọng tiếng Nhật đã chọn không còn khả dụng.");
      publish({ status: "loading", activeId: item.id, error: false });
      current.timeout = setTimeout(() => fail("Giọng hệ thống chưa bắt đầu đọc. Hãy nhấn phát để thử lại."), 10000);
      current.utterance = speak(item.jp, item.voice.speed, voice, {
        onStart() {
          if (sound !== current) return;
          clearTimeout(current.timeout);
          publish({ status: "playing", activeId: item.id, error: false, voiceLabel: item.voice?.label });
        },
        onEnd: advance,
        onError(event) {
          if (event.error === "not-allowed" && sound === current) {
            stop(false);
            publish({ status: "blocked", activeId: item.id, error: false });
          } else {
            fail("Giọng hệ thống không đọc được câu này. Hãy thử lại hoặc chọn giọng Nhật khác.");
          }
        },
      });
      if (!current.utterance) fail("Không khởi động được Web Speech API.");
    }

    try {
      if (item.voice?.engine === "webspeech") {
        playSystemVoice();
      } else if (item.voice) {
        void playVoice();
      } else if (useClip && item.audioUrl) {
        playMedia(item.audioUrl, rate);
      } else if (item.jp && synth) {
        const voice = synth.getVoices().find((candidate) => /^ja(?:[-_]|$)/i.test(candidate.lang));
        current.utterance = speak(item.jp, rate, voice, { onEnd: advance, onError: fail });
        if (!current.utterance) fail();
      } else {
        fail();
      }
    } catch {
      fail();
    }
  }

  return {
    play(items, loop = false) {
      const [next] = items;
      const previous = queue[index];
      if (sound?.blocked && next && next.id === previous.id && next.jp === previous.jp &&
          next.voice?.id === previous.voice.id && next.voice?.speed === previous.voice.speed) {
        sound.playMedia();
        return;
      }
      stop(false);
      queue = items;
      index = 0;
      repeat = loop;
      playCurrent();
    },
    stop,
    togglePause() {
      if (!sound) return;
      paused = !paused;
      const current = sound;
      publish({ status: paused ? "paused" : "playing", activeId: queue[index].id, error: false });
      if (!paused && nextOnResume) {
        const resume = nextOnResume;
        nextOnResume = null;
        resume();
      } else if (current.media) {
        if (paused) current.media.pause();
        else current.media.play()?.catch(() => current.media?.onerror?.());
      } else if (paused) {
        synth.pause();
      } else {
        synth.resume();
      }
    },
    setRate(value) {
      rate = value;
      if (sound?.media) sound.media.playbackRate = rate;
    },
  };
}
