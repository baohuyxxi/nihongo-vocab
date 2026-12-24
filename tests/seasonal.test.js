import test from "node:test"
import assert from "node:assert/strict"
import { selectEvent, readFlag, saveFlag, preferenceKey } from "../src/seasonal/calendar.js"

import { christmas } from "../src/seasonal/schedules.js"

test("Vietnam midnight boundaries and annual dismissal keys", () => {
  const key = iso => selectEvent([christmas], new Date(iso))?.key
  assert.equal(key("2026-12-23T16:59:59Z"), undefined)
  assert.equal(key("2026-12-23T17:00:00Z"), "seasonal:christmas:2026:dismissed")
  assert.equal(key("2026-12-30T16:59:59Z"), "seasonal:christmas:2026:dismissed")
  assert.equal(key("2026-12-30T17:00:00Z"), undefined)
  assert.equal(key("2027-12-24T00:00:00Z"), "seasonal:christmas:2027:dismissed")
})

test("Christmas auto-opens only on Dec 24 while effects last through Dec 30", () => {
  const at = iso => selectEvent([christmas], new Date(iso))
  assert.equal(at("2026-12-23T17:00:00Z").autoDialog, true)
  assert.equal(at("2026-12-24T16:59:59Z").autoDialog, true)
  for (let day = 25; day <= 30; day++) {
    const season = at(`2026-12-${day}T00:00:00+07:00`)
    assert.equal(season.event, christmas)
    assert.equal(season.autoDialog, false)
  }
  assert.equal(at("2027-12-23T17:00:00Z").autoDialog, true)
})

test("year crossing uses the starting year, fixed dates, priority and disabled events", () => {
  const winter = { ...christmas, id: "winter", endExclusive: { month: 1, day: 2 }, priority: 120 }
  const fixed = { ...winter, id: "fixed", recurring: false, priority: 150,
    start: { year: 2026, month: 12, day: 24 }, endExclusive: { year: 2027, month: 1, day: 1 } }
  const events = [christmas, winter, fixed, { ...fixed, enabled: false, priority: 500 }]
  const at = date => selectEvent(events, new Date(date))
  assert.equal(at("2026-12-24").event, fixed)
  assert.equal(at("2027-01-01").key, "seasonal:winter:2026:dismissed")
  assert.equal(at("2027-01-02"), null)
  assert.equal(at("2027-12-24").event, winter)
  assert.equal(selectEvent(events, new Date("2026-04-01"), "christmas").key, "preview:christmas")
})

test("default on, persisted off and blocked storage", t => {
  const data = new Map()
  globalThis.window = { localStorage: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  } }
  t.after(() => { delete globalThis.window })
  assert.equal(readFlag(preferenceKey, true), true)
  saveFlag(preferenceKey, false)
  assert.equal(readFlag(preferenceKey, true), false)
  Object.defineProperty(window, "localStorage", { get() { throw Error("blocked") } })
  assert.equal(readFlag(preferenceKey, true), true)
  saveFlag(preferenceKey, true)
})
