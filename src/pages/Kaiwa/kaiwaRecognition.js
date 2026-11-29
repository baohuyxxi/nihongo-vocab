export const answerMaxLength = 1000;
export const idleRecognition = { phase: "idle", transcript: "", interim: "", error: "", permission: "unknown" };

const messages = {
  "not-allowed": "Hãy cấp quyền dùng micro trong cài đặt của trình duyệt rồi thử lại.",
  "service-not-allowed": "Trình duyệt chưa cho phép nhận diện giọng nói. Hãy kiểm tra cài đặt quyền.",
  "audio-capture": "Không tìm thấy micro khả dụng. Hãy kiểm tra thiết bị và thử lại.",
  "no-speech": "Chưa nhận diện được giọng nói. Hãy thử lại.",
  "network": "Kết nối nhận diện giọng nói bị gián đoạn. Hãy thử lại.",
  "aborted": "Nhận diện giọng nói đã dừng bất ngờ. Hãy thử lại.",
  "language-not-supported": "Trình duyệt này chưa hỗ trợ nhận diện tiếng Nhật.",
};

export function createKaiwaRecognition(Recognition, publish) {
  let turn;
  let state = idleRecognition;

  function update(patch) {
    state = { ...state, ...patch };
    publish(state);
  }

  function release(abort = false) {
    if (!turn) return;
    const { recognition, timer } = turn;
    turn = undefined;
    clearTimeout(timer);
    recognition.onaudiostart = recognition.onaudioend = recognition.onresult =
      recognition.onnomatch = recognition.onerror = recognition.onend = null;
    if (abort) {
      try { recognition.abort(); } catch { /* The browser already ended the session. */ }
    }
  }

  function finish(error = "", abort = false) {
    const recognized = Boolean(turn?.finalText);
    release(abort);
    update({ phase: error ? "error" : recognized ? "recognized" : "idle", interim: "", error });
  }

  function watch(current, duration, message) {
    clearTimeout(current.timer);
    current.timer = setTimeout(() => {
      if (turn === current) finish(current.finalText ? "" : message, true);
    }, duration);
  }

  return {
    start() {
      if (turn || !Recognition) return;
      try {
        const recognition = new Recognition();
        recognition.lang = "ja-JP";
        recognition.continuous = true;
        recognition.interimResults = true;
        const current = { recognition, finalText: "" };
        turn = current;
        update({ phase: "starting", transcript: "", interim: "", error: "" });

        function listening() {
          if (turn !== current || state.phase !== "starting") return;
          update({ phase: "listening", permission: "granted" });
          watch(current, 20000, messages["no-speech"]);
        }

        recognition.onaudiostart = listening;
        recognition.onaudioend = () => {
          if (turn === current && state.phase === "listening") {
            update({ phase: "stopping" });
            watch(current, 5000, messages["no-speech"]);
          }
        };
        recognition.onresult = ({ results }) => {
          if (turn !== current) return;
          listening();
          let finalText = "";
          let interim = "";
          // The result list includes earlier final segments and replaces obsolete interim segments.
          for (const result of Array.from(results)) {
            const text = result[0]?.transcript ?? "";
            if (result.isFinal) finalText += text;
            else interim += text;
          }
          finalText = finalText.slice(0, answerMaxLength);
          current.finalText = finalText;
          update({ transcript: finalText, interim: interim.slice(0, answerMaxLength) });
          if (state.phase === "listening") watch(current, 20000, messages["no-speech"]);
        };
        recognition.onnomatch = () => {
          if (turn === current && !current.finalText) finish(messages["no-speech"], true);
        };
        recognition.onerror = ({ error }) => {
          if (turn !== current) return;
          if (error === "not-allowed" || error === "service-not-allowed") update({ permission: "denied" });
          finish(messages[error] ?? "Không thể nhận diện giọng nói. Hãy thử lại.", true);
        };
        recognition.onend = () => {
          if (turn !== current) return;
          finish(current.finalText || current.stoppedByUser ? "" : messages["no-speech"]);
        };
        watch(current, 30000, "Micro chưa bắt đầu. Hãy kiểm tra quyền sử dụng micro rồi thử lại.");
        recognition.start();
      } catch (error) {
        if (["NotAllowedError", "SecurityError"].includes(error.name)) {
          update({ permission: "denied" });
          finish(messages["not-allowed"], true);
        } else {
          finish("Không thể bắt đầu nhận diện. Hãy kiểm tra micro rồi thử lại.", true);
        }
      }
    },
    stop() {
      if (!turn || state.phase === "stopping") return;
      turn.stoppedByUser = true;
      update({ phase: "stopping" });
      watch(turn, 5000, "Nhận diện đã dừng. Hãy thử nói lại nếu chưa có kết quả.");
      try {
        turn.recognition.stop();
      } catch {
        finish("Không thể dừng nhận diện bình thường. Hãy thử lại.", true);
      }
    },
    cancel() {
      if (turn) finish("", true);
    },
    dispose() {
      release(true);
    },
  };
}
