// Requires the sibling backend, local MongoDB and Playwright. Uses only an isolated test database.
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { createServer } from "vite";
import routes from "../../nihongo-vocab-server/src/routes/kaiwa.routes.js";
import Question from "../../nihongo-vocab-server/src/models/KaiwaQuestion.js";
import Dialogue from "../../nihongo-vocab-server/src/models/KaiwaDialogue.js";
const serverRequire = createRequire(new URL("../../nihongo-vocab-server/package.json", import.meta.url));
const mongoose = serverRequire("mongoose"),
  express = serverRequire("express");
const { chromium, webkit } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_PATH || "playwright-core",
);
const db = "kaiwa_ui_" + randomUUID().replaceAll("-", "");
const key = randomUUID();
process.env.ADMIN_API_KEY = key;
await mongoose.connect("mongodb://127.0.0.1:27017/" + db, { serverSelectionTimeoutMS: 3500 });
let server, vite;
try {
  const app = express();
  app.use(serverRequire("cors")(), express.json());
  app.use("/api/kaiwa", routes);
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const api = "http://127.0.0.1:" + server.address().port + "/api";
  process.env.VITE_API_URL = api;
  vite = await createServer({ server: { host: "127.0.0.1", port: 5198, strictPort: true } });
  await vite.listen();
  const root = "http://127.0.0.1:5198/kaiwa";
  const common = { textbook: "minna_1", source: "custom", lesson: 1, order: 1 };
  await Question.create(
    {
      ...common,
      question: { jp: "何ですか。", reading: "なんですか。", vi: "Đây là gì?" },
      suggestedAnswers: [
        { id: "a", jp: "本です。", reading: "ほんです。", answerType: "short" },
        { id: "b", jp: "ペンです。" },
      ],
      followUps: [{ jp: "どんな本ですか。", relatedAnswers: ["a"] }],
    },
    {
      ...common,
      lesson: 3,
      question: { jp: "元気ですか。" },
      suggestedAnswers: [{ id: "c", jp: "はい。" }],
    },
    { ...common, lesson: 2, isActive: false, question: { jp: "いいですか。" } },
  );
  await Dialogue.create({
    textbook: "minna_1",
    lesson: 1,
    source: "custom",
    title: "会話",
    speakers: [{ id: "a", name: "A" }],
    lines: [{ id: "s", order: 1, speakerId: "a", jp: "こんにちは。" }],
  });
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch(engine === chromium ? { channel: "chrome" } : {});
    try {
      const p = await browser.newPage();
      p.setDefaultTimeout(18000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      let starts = 0;
      p.on("request", (r) => {
        if (r.url().endsWith("/practice-sessions") && r.method() === "POST") starts++;
      });
      await p.addInitScript(() => {
        localStorage.setItem("app:migrations:clear-legacy-storage:2026-12-24", "1");
        localStorage.setItem("seasonal:enabled", "false");
        localStorage.setItem("nihongo-vocab-theme", sessionStorage.light ? "light" : "dark");
        window.spoken = [];
        Object.defineProperty(window, "speechSynthesis", {
          value: {
            getVoices: () => [{ name: "ja", voiceURI: "ja", lang: "ja-JP" }],
            addEventListener() {},
            removeEventListener() {},
            cancel() {},
            speak(u) {
              window.spoken.push(u.text);
              u.onstart?.();
            },
          },
        });
        window.SpeechSynthesisUtterance = class {
          constructor(text) {
            this.text = text;
          }
        };
        window.SpeechRecognition = class {
          start() {
            if (window.denied) return this.onerror({ error: "not-allowed" });
            this.onaudiostart();
            this.onresult({ results: [{ 0: { transcript: "ほんです" }, isFinal: true }] });
          }
          stop() {
            this.onend();
          }
          abort() {
            window.aborted = true;
          }
        };
      });
      const click = (name) => p.getByRole("button", { name, exact: true }).first().click();
      const see = async (text) => {
        try {
          await p.getByText(text, { exact: true }).first().waitFor();
        } catch (err) {
          console.log(errors, await p.locator("body").innerText());
          throw err;
        }
      };
      const view = async () => {
        for (const [width, height] of [
          [375, 812],
          [768, 1024],
          [1024, 768],
          [1440, 900],
        ]) {
          await p.setViewportSize({ width, height });
          assert.ok(
            await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
            "overflow " + width,
          );
        }
      };
      await p.goto(root + "/questions");
      await see("2 câu khả dụng");
      await view();
      await click("Minna 2");
      await see("Chưa có câu hỏi đang hoạt động trong quyển này.");
      await click("Minna 1");
      await p.getByLabel("Bài bắt đầu", { exact: true }).press("ArrowRight");
      await p.getByLabel("Bài kết thúc", { exact: true }).press("ArrowLeft");
      await see("Phạm vi này chưa có câu hỏi. Hãy chọn bài khác.");
      await click("Chọn tất cả");
      await see("2 câu khả dụng");
      await click("Chỉ nghe");
      await p.getByText("Xáo trộn câu hỏi").click();
      await p.getByText("Tự động phát khi chuyển câu").click();
      await p.reload();
      await see("2 câu khả dụng");
      assert.equal(
        await p.getByRole("button", { name: "Chỉ nghe" }).getAttribute("aria-pressed"),
        "true",
      );
      const endpoint = api + "/kaiwa/practice-sessions";
      await p.route(endpoint, (r) => r.fulfill({ status: 500, json: { success: false } }), { times: 1 });
      await click("Bắt đầu");
      await see("Máy chủ Kaiwa gặp lỗi (500). Hãy thử lại sau.");
      assert.ok(p.url().endsWith("/questions"));
      await p.getByRole("button", { name: "Bắt đầu", exact: true }).evaluate((b) => {
        b.click();
        b.click();
      });
      await see("Hiện câu hỏi");
      assert.equal(starts, 2);
      assert.equal(await p.getByText("何ですか。").count(), 0);
      await p.waitForFunction(() => window.spoken.includes("なんですか。"));
      await click("Hiện câu hỏi");
      await see("何ですか。");
      await click("Tự trả lời");
      await click("Dừng nhận diện");
      assert.equal(await p.locator("output").count(), 0);
      await click("Xem câu trả lời tham khảo");
      await see("Trả lời ngắn");
      await see("Cách trả lời 2");
      await click("Phát câu mẫu");
      await click("Đọc câu mẫu");
      await click("Dừng nhận diện");
      await see("Độ khớp văn bản nhận diện · 100%");
      assert.equal(await p.locator("output:not(:empty)").count(), 1);
      await view();
      await click("Luyện câu hỏi tiếp nối theo ý này");
      await click("Hiện câu hỏi");
      await see("どんな本ですか。");
      await click("Quay lại câu chính");
      await click("Thử lại");
      await click("Câu tiếp theo");
      await see("Bài 3 · Câu 2/2");
      assert.ok(await p.evaluate(() => window.aborted));
      await click("Câu trước");
      await click("Cần luyện lại");
      await see("Bài 3 · Câu 2/2");
      const ref = () => p.evaluate(() => JSON.parse(sessionStorage.getItem("kaiwa.practice.v2")));
      const saved = await ref();
      assert.equal(saved.drafts, undefined);
      await p.reload();
      await see("Bài 3 · Câu 2/2");
      await p.getByRole("link", { name: "Quay lại", exact: true }).click();
      await click("Tiếp tục");
      assert.equal((await ref()).sessionId, saved.sessionId);
      await p.evaluate(() => (window.denied = true));
      await click("Tự trả lời");
      await see("Hãy cấp quyền dùng micro trong cài đặt của trình duyệt rồi thử lại.");
      await click("Đã trả lời được");
      await click("Hoàn thành phiên");
      await see("Đã hoàn thành phiên");
      await view();
      await click("Luyện lại câu chưa nhớ");
      await see("Bài 1 · Câu 1/1");
      assert.notEqual((await ref()).sessionId, saved.sessionId);
      p.once("dialog", (d) => d.accept());
      await click("Hủy phiên");
      await see("Phiên đã hủy.");
      await p.goto(root + "/dialogue");
      await see("こんにちは。");
      await click("Nghe toàn bộ");
      await view();
      await p.evaluate(() => (sessionStorage.light = "1"));
      await p.route("**/questions/stats?*", (r) => r.fulfill({ status: 503, json: { success: false } }));
      await p.goto(root + "/questions");
      await see("2 câu khả dụng");
      await p.getByText(/Đang dùng thống kê đã lưu/).waitFor();
      assert.equal(await p.locator("html").getAttribute("data-theme"), "light");
      await p.unroute("**/questions/stats?*");
      await click("Thử lại");
      await p.getByText(/Đang dùng thống kê đã lưu/).waitFor({ state: "hidden" });
      await click("Nghe và đọc");
      await p.evaluate(() => {
        Object.defineProperty(window, "SpeechRecognition", { value: undefined });
        Object.defineProperty(window, "webkitSpeechRecognition", { value: undefined });
      });
      await click("Bắt đầu");
      await see("何ですか。");
      await p.getByText(/Trình duyệt chưa hỗ trợ nhận diện/).waitFor();
      const current = await ref();
      const response = await p.request.patch(endpoint + "/" + current.sessionId, {
        headers: { Authorization: "Bearer " + current.token },
        data: {
          questionId: String((await Question.findOne({ lesson: 1 }))._id),
          selfAssessment: "retry",
        },
      });
      assert.equal(response.status(), 200);
      await click("Đã trả lời được");
      await see("Phiên đã thay đổi. Đã tải lại tiến độ từ máy chủ.");
      await p.route("**/practice-sessions/*", (r) => r.abort(), { times: 1 });
      await p.reload();
      await see("Thử tải lại phiên");
      assert.equal((await ref()).sessionId, current.sessionId);
      await click("Thử tải lại phiên");
      await see("Tiếp tục");
      await p.evaluate(() => {
        const k = "kaiwa.practice.v2";
        sessionStorage.setItem(
          k,
          JSON.stringify({ ...JSON.parse(sessionStorage.getItem(k)), startedAt: new Date(0) }),
        );
      });
      await p.reload();
      await see("Phiên đã hết hạn hoặc không còn truy cập được. Hãy bắt đầu phiên mới.");
      await p.getByText("Tra cứu và thêm câu hỏi").click();
      await p.getByText("Tạo câu hỏi · Quản trị viên").click();
      await p.locator('[name="lesson"]').fill(engine === chromium ? "4" : "5");
      await p.locator('[name="questionjp"]').fill("どうですか。");
      await p.locator('[name="key"]').fill(key);
      await click("+ Thêm câu trả lời mẫu");
      await p.locator('[name="1jp"]').fill("はい。");
      await click("+ Thêm câu trả lời mẫu");
      await p.locator('[name="2jp"]').fill("いいえ。");
      await click("+ Thêm câu hỏi tiếp nối");
      await p.locator('[name="3jp"]').fill("なぜですか。");
      await click("Tạo câu hỏi");
      await see("Đã thêm câu hỏi. Phiên đang luyện giữ nguyên nội dung.");
      await click("Chọn tất cả");
      await see("3 câu khả dụng");
      await Question.deleteOne({ source: "custom", "question.jp": "どうですか。" });
      await p.route("**/questions/stats?*", async (route) => {
        const res = await route.fetch();
        const json = await res.json();
        delete json.data.totalQuestions;
        await route.fulfill({ response: res, json });
      });
      await p.reload();
      await p.getByPlaceholder("Tìm theo số bài").waitFor({ state: "attached" });
      await p.getByText("Tra cứu và thêm câu hỏi").click();
      await click("Xem danh sách");
      await see("何ですか。");
      assert.deepEqual(errors, []);
      console.log(engine.name(), "passed");
    } finally {
      await browser.close();
    }
  }
} finally {
  await vite?.close();
  server?.close();
  if (mongoose.connection.name === db) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
