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
  assert.equal(initial.remote, true)
  assert.match(initial.reviewId, /^[a-f0-9]{24}$/)
  const endpoint = new URL("/api/kanji/review-session", base).href
  const clientId = await p.evaluate(() => localStorage.getItem("yasashi-n3-kanji:writing:client"))
  const duplicate = await p.request.post(endpoint, {
    data: { ...initial.request, clientId, kanjiIds: [...initial.request.kanjiIds].reverse() },
  })
  assert.equal((await duplicate.json()).reviewId, initial.reviewId)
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
  for (const char of "泊海洗池注忙情心勉強") {
    const ref = await reference(char)
    const timed = (lines) =>
      lines.map((line, j) => line.map((p, i) => ({ ...p, t: j * 450 + i * 8 })))
    for (const scale of [0.55, 1.36]) {
      const natural = ref.map((line, j) =>
        line.map(({ x, y }, i) => ({
          x: scale * (x + Math.cos(j) * 1.3) + 8,
          y: scale * (y + Math.sin(i / 10) * 1.6) - 11,
        })),
      )
      assert.equal(checkWriting(natural, ref).grade, "good", char + " scale")
    }
    const raw = timed(ref)
    assert.equal(checkWriting(raw, ref).effectiveCount, ref.length, char + " distinct")
    for (const repeats of [1, 3]) {
      const copy = ref[0].map((p) => ({ ...p, x: p.x + 0.65, y: p.y + 0.5 }))
      const drawn = timed([ref[0], ...Array(repeats).fill(copy), ...ref.slice(1)])
      const result = checkWriting(drawn, ref)
      assert.equal(result.retraces, repeats, char + " retrace")
      assert.equal(result.effectiveCount, ref.length)
      assert.equal(result.grade, "improve")
      assert.equal(drawn.length, ref.length + repeats)
    }
    const delayed = timed([ref[0], ...ref])
    delayed[0].forEach((p) => (p.t -= 3000))
    assert.equal(checkWriting(delayed, ref).retraces, 0)
    const important = ref.reduce(
      (a, l, i) =>
        l.length && Math.hypot(l[0].x - l.at(-1).x, l[0].y - l.at(-1).y) > a.size
          ? { i, size: Math.hypot(l[0].x - l.at(-1).x, l[0].y - l.at(-1).y) }
          : a,
      { size: 0 },
    )
    assert.equal(
      checkWriting(
        ref.filter((_, i) => i !== important.i),
        ref,
      ).grade,
      "failed",
    )
    const curved = structuredClone(ref)
    curved[0].forEach((p, i) => (p.x += Math.sin((Math.PI * i) / 32) * 2))
    assert.notEqual(checkWriting(curved, ref).grade, "failed")
    const separate = [
      [
        [1, 1],
        [100, 1],
      ],
      [
        [1, 3],
        [100, 3],
      ],
      [
        [40, 0],
        [40, 100],
      ],
    ].map((l) => l.map(([x, y]) => ({ x, y })))
    assert.equal(checkWriting(timed(separate), separate).effectiveCount, 3)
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
        assert.equal(checkWriting(swap, ref).grade, "improve", char + i + " " + j)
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
    [1024, 768],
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
  const waitSaved = async (revision) =>
    p.waitForFunction(
      ([key, n]) => JSON.parse(localStorage.getItem(key))?.revision === n,
      [key, revision],
    )
  await click("Kanji tiếp theo")
  assert.equal((await read()).index, 1)
  assert.equal((await read()).revision, 0)
  await p.reload()
  await pad.waitFor()
  assert.equal((await read()).index, 1)
  await click("Kanji trước")
  const ref = await reference(initial.questions[0].kanji)
  await draw([ref[0]])
  await click("Hoàn tác")
  await click("Làm lại")
  await click("Kiểm tra")
  await p.getByText("Chưa đạt", { exact: true }).waitFor()
  await waitSaved(1)
  await click("Kanji tiếp theo")
  await p.getByText("Đã viết 0 nét", { exact: true }).waitFor()
  assert.equal((await read()).progress.remaining, 2)
  await click("Kanji trước")
  await draw(ref.map((line) => line.filter((_, i) => i % 2 === 0)))
  await click("Kiểm tra")
  await p.getByText("Tốt", { exact: true }).waitFor()
  await waitSaved(2)
  assert.equal((await read()).progress.remaining, 2)
  await p.getByRole("button", { name: "Kanji tiếp theo" }).focus()
  await p.keyboard.press("2")
  assert.equal((await read()).revision, 2)
  await p.locator("h1").filter({ hasText: "Luyện viết Kanji" }).first().click()
  await p.keyboard.press("1")
  await waitSaved(3)
  assert.equal((await read()).results[0].memory, "retry")
  assert.equal((await read()).results[0].grade, "good")
  assert.equal((await read()).index, 1)
  await click(/Thoát phiên/)
  await click(/Tiếp tục ôn/)
  await pad.waitFor()
  assert.equal((await read()).index, 1)
  await p.locator("h1").filter({ hasText: "Luyện viết Kanji" }).first().click()
  await p.keyboard.press("2")
  await waitSaved(4)
  assert.equal((await read()).progress.remaining, 1)
  assert.equal((await read()).index, 0)
  assert.equal((await read()).results.find((x) => x.memory === "known").attempts, 0)
  const stale = await p.request.post(endpoint + "/complete", {
    data: {
      reviewId: initial.reviewId,
      itemId: initial.questions[0].id,
      revision: 0,
      grade: "good",
      order: true,
      direction: true,
      shape: true,
      seconds: 1,
    },
  })
  assert.equal(stale.status(), 409)

  // Force recovery from MongoDB using only the reviewId in navigation state.
  await p.evaluate((key) => localStorage.removeItem(key), key)
  await p.reload()
  await pad.waitFor()
  assert.equal((await read()).reviewId, initial.reviewId)
  await click(/Thoát phiên/)
  await click(/Tiếp tục ôn/)
  await pad.waitFor()
  const saved = await read()
  assert.equal(saved.reviewId, initial.reviewId)
  assert.equal(saved.questions.length, 1)
  assert.equal(saved.results.find((r) => r.memory === "retry").attempts, 2)
  assert.ok(!JSON.stringify(saved).includes('"points"'))
  await draw(
    (await reference(saved.questions[0].kanji)).map((line) => line.filter((_, i) => i % 2 === 0)),
  )
  await click("Kiểm tra")
  await waitSaved(5)
  await click(/Chưa nhớ/)
  await waitSaved(6)
  assert.equal((await read()).progress.remaining, 1)
  assert.equal((await read()).results.length, 2)
  await click(/Đã nhớ/)
  await p.getByText("Đã kết thúc phiên").waitFor()
  assert.equal((await read()).progress.completed, true)
  await p.reload()
  await p.getByText("Đã kết thúc phiên").waitFor()
  assert.deepEqual(errors, [])
  console.log(engine.name(), "passed")
} finally {
  await browser.close()
}
