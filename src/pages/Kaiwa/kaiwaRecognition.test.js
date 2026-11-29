import assert from "node:assert/strict";
import { test } from "node:test";
import { answerMaxLength, createKaiwaRecognition } from "./kaiwaRecognition.js";

function setup() {
  const instances = [];
  const states = [];
  class Recognition {
    constructor() { instances.push(this); }
    start() { this.started = true; }
    stop() { this.stopped = true; }
    abort() { this.aborted = true; }
  }
  const controller = createKaiwaRecognition(Recognition, (state) => states.push(state));
  return { controller, instances, states };
}

const result = (transcript, isFinal) => Object.assign([{ transcript }], { isFinal });

test("collects final Japanese segments once and replaces interim text while stopping gracefully", () => {
  const { controller, instances, states } = setup();
  controller.start();
  controller.start();
  const [recognition] = instances;
  assert.equal(instances.length, 1);
  assert.equal(recognition.lang, "ja-JP");
  assert.equal(recognition.continuous, true);
  assert.equal(recognition.interimResults, true);
  assert.equal(states.at(-1).phase, "starting");
  recognition.onaudiostart();
  assert.equal(states.at(-1).permission, "granted");
  recognition.onresult({ results: [result("今日は晴れです。", true), result("こう", false)] });
  recognition.onresult({ results: [result("今日は晴れです。", true), result("公園", false)] });
  assert.equal(states.at(-1).transcript, "今日は晴れです。");
  assert.equal(states.at(-1).interim, "公園");
  controller.stop();
  assert.equal(recognition.stopped, true);
  assert.equal(recognition.aborted, undefined);
  recognition.onresult({ results: [result("今日は晴れです。", true), result("公園に行きます。", true)] });
  recognition.onend();
  assert.equal(states.at(-1).transcript, "今日は晴れです。公園に行きます。");
  assert.equal(states.at(-1).phase, "recognized");
  assert.equal(states.at(-1).interim, "");
  assert.equal(recognition.onresult, null);
});

test("retry starts with a clean transcript and ignores callbacks after navigation", () => {
  const { controller, instances, states } = setup();
  controller.start();
  const [denied] = instances;
  denied.onerror({ error: "not-allowed" });
  assert.equal(states.at(-1).permission, "denied");
  assert.equal(states.at(-1).phase, "error");
  assert.equal(states.at(-1).transcript, "");

  controller.start();
  const retry = instances[1];
  const lateResult = retry.onresult;
  retry.onaudiostart();
  assert.equal(states.at(-1).transcript, "");
  retry.onresult({ results: [result("あ".repeat(answerMaxLength + 1), true)] });
  assert.equal(states.at(-1).transcript.length, answerMaxLength);
  controller.dispose();
  lateResult({ results: [result("古い結果", true)] });
  assert.equal(retry.aborted, true);
  assert.equal(retry.onend, null);
  assert.equal(states.at(-1).transcript.length, answerMaxLength);
});

test("silence and network failures end recognition without automatically starting another turn", () => {
  const { controller, instances, states } = setup();
  controller.start();
  instances[0].onaudiostart();
  instances[0].onaudioend();
  assert.equal(states.at(-1).phase, "stopping");
  instances[0].onend();
  assert.equal(states.at(-1).phase, "error");
  assert.match(states.at(-1).error, /Chưa nhận diện/);
  controller.start();
  instances[1].onaudiostart();
  instances[1].onresult({ results: [result("はい。", true)] });
  instances[1].onerror({ error: "network" });
  assert.equal(instances.length, 2);
  assert.match(states.at(-1).error, /Kết nối/);
  assert.equal(states.at(-1).transcript, "はい。");
});
