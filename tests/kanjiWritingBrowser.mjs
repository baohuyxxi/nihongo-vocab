import { createRequire } from "node:module"
import assert from "node:assert/strict"
import { checkWriting } from "../src/utils/checkWriting.js"
const { chromium, webkit } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_PATH || "playwright-core",
)
const base = process.env.WRITING_URL || "http://127.0.0.1:5179"
const key = "yasashi-n3-kanji:session:writing"
const engine = process.argv[2] === "webkit" ? webkit : chromium
const browser = await engine.launch(engine === chromium ? { channel: "chrome" } : {})
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, hasTouch: true })
  p.setDefaultTimeout(15000)
  const errors = []
  p.on("pageerror", (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  await p.addInitScript(() => {
    localStorage.setItem("app:migrations:clear-legacy-storage:2026-12-24", "1")
    localStorage.setItem("seasonal:enabled", "false")
  })
  const click = async (name) =>
    p.getByRole("button", { name, exact: typeof name === "string" }).click()
  const read = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), key)
  await p.goto(base + "/vocabulary?preset=yasashi")
  await p.getByRole("button", { name: "Kanji", exact: true }).waitFor()
  assert.equal(await p.getByText("🖌️ Luyện viết Kanji").count(), 0)
  await click("Kanji")
  await p.getByText("🖌️ Luyện viết Kanji").click()
  await click("Chương 1, Bài 3")
  await click("Chương 2, Bài 1")
  await p.getByText("Kanji đã chọn · 25/25").waitFor()
  await click("Bỏ chọn tất cả")
  await click("洗")
  await click("泊")
  await p.getByText("Kanji đã chọn · 2/25").waitFor()
  await click(/Bắt đầu ôn mới/)
  const pad = p.locator(".writing-pad")
  await pad.waitFor()
  const initial = await read()
  assert.equal(initial.questions.length, 2)
  console.log(
    "Start",
    initial.questions.map((q) => q.kanji),
  )
  const reference = (char) =>
    p.evaluate(async (char) => {
      const prefix = char.codePointAt(0).toString(16).padStart(5, "0").slice(0, 3)
      const json = await (await fetch("/kanjivg/" + prefix + ".json")).json()
      return json.glyphs[char].map((d) => {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
        path.setAttribute("d", d)
        const length = path.getTotalLength()
        return Array.from({ length: 33 }, (_, i) => {
          const { x, y } = path.getPointAtLength((length * i) / 32)
          return { x, y }
        })
      })
    }, char)
  for (const char of "泊海洗池注勉強") {
    const ref = await reference(char)
    const moved = ref.map((line) =>
      line.map(({ x, y }, i) => ({ x: x * 0.77 + 6 + Math.sin(i) * 0.16, y: y * 0.77 + 4 })),
    )
    assert.equal(checkWriting(moved, ref).grade, "good", char)
    assert.equal(checkWriting(ref.slice(1), ref).grade, "failed")
    for (let i = 0; i < ref.length; i++) {
      const reversed = ref.slice()
      reversed[i] = [...ref[i]].reverse()
      assert.notEqual(checkWriting(reversed, ref).grade, "good", char + i)
      for (let j = i + 1; j < ref.length; j++) {
        const swap = ref.slice()
        ;[swap[i], swap[j]] = [swap[j], swap[i]]
        assert.equal(checkWriting(swap, ref).grade, "failed", char + i + " " + j)
      }
    }
    const bent = structuredClone(ref)
    bent[0][16].x += 36
    assert.notEqual(checkWriting(bent, ref).grade, "good")
    console.log(char, ref.length, "ok")
  }
  for (const [width, height] of [
    [375, 812],
    [768, 1024],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height })
    const rect = await pad.boundingBox()
    assert.ok(Math.abs(rect.width - rect.height) < 1 && rect.width > 260)
    assert.ok(
      await pad.evaluate(
        (el) =>
          getComputedStyle(el).touchAction === "none" &&
          document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    )
    console.log("pad", width, rect.width)
  }
  await click("Mẫu")
  await click("Thứ tự")
  await click("Viết mẫu")
  assert.ok((await p.locator(".writing-demo").count()) >= 8)
  await click("Mẫu")
  await click("Thứ tự")
  async function draw(lines) {
    await pad.scrollIntoViewIfNeeded()
    const box = await pad.boundingBox()
    for (const line of lines) {
      for (const [i, { x, y }] of line.entries()) {
        await p.mouse.move(box.x + (x * box.width) / 109, box.y + (y * box.height) / 109)
        if (i === 0) await p.mouse.down()
      }
      await p.mouse.up()
    }
  }
  const ref = await reference(initial.questions[0].kanji)
  await draw([ref[0]])
  await click("Hoàn tác")
  await click("Làm lại")
  await click("Kiểm tra")
  await p.getByText("Chưa đạt", { exact: true }).waitFor()
  await click("Xóa hết")
  await draw(ref.map((line) => line.filter((_, i) => i % 2 === 0)))
  await click("Kiểm tra")
  await p.getByText("Tốt", { exact: true }).waitFor()
  assert.equal((await read()).progress.remaining, 1)
  await click(/Câu tiếp theo/)
  await p.reload()
  await pad.waitFor()
  assert.equal((await read()).reviewId, initial.reviewId)
  await click(/Thoát phiên/)
  await click(/Tiếp tục ôn/)
  await pad.waitFor()
  const saved = await read()
  assert.equal(saved.reviewId, initial.reviewId)
  assert.equal(saved.questions.length, 1)
  assert.equal(saved.results[0].attempts, 2)
  assert.ok(!JSON.stringify(saved).includes('"points"'))
  await draw(
    (await reference(saved.questions[0].kanji)).map((line) => line.filter((_, i) => i % 2 === 0)),
  )
  await click("Kiểm tra")
  await click(/Câu tiếp theo/)
  await p.getByText("Đã kết thúc phiên").waitFor()
  assert.equal((await read()).progress.completed, true)
  await p.reload()
  await p.getByText("Đã kết thúc phiên").waitFor()
  assert.deepEqual(errors, [])
  console.log(engine.name(), "passed")
} finally {
  await browser.close()
}
