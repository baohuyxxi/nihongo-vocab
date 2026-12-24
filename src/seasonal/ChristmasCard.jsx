import { useLayoutEffect, useRef, useState } from "react"
import { ArrowRight, X } from "lucide-react"
import { Lights } from "./Decorations"
import Snowfall from "./Snowfall"

function Pine({ x, y, scale = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path stroke="#553849" strokeWidth="9" d="M0 0v-24"/>
      {[0, 1, 2].map(i => (
        <g key={i} transform={`translate(0 ${-12 - i * 26}) scale(${1 - i * 0.17})`}>
          <path fill={["#075255", "#0b7166", "#15917c"][i]} d="M0-65Q-14-26-46-6Q0 10 46-6Q14-26 0-65"/>
          <path fill="#dcf5ff" d="M0-65Q-9-41-26-25Q-17-19-10-26Q0-14 10-26Q17-19 26-25Q9-41 0-65"/>
          <path stroke="#ffc66d" fill="none" d="M-28-21Q0-2 28-21"/>
          {[-22, -8, 8, 22].map((cx, j) => <circle key={cx} cx={cx} cy={Math.abs(cx) / -2 - 7} r="3.8" fill={j % 2 ? "#ff7569" : "#ffe49b"}/>)}
        </g>
      ))}
      <path fill="#ffdf86" d="M0-119L4-111L13-110L6-103L8-94L0-99L-8-94L-6-103L-13-110L-4-111Z"/>
    </g>
  )
}

function WinterScene() {
  return (
    <svg aria-hidden="true" viewBox="0 0 480 156" className="block w-full">
      <circle cx="307" cy="47" r="39" fill="#ffdf95" opacity=".09"/>
      <circle cx="307" cy="47" r="28" fill="#ffefbd"/>
      <path fill="#5485a3" d="M0 117L84 50L138 98L192 64L236 106L320 66L358 97L417 49L480 104V156H0Z"/>
      <path fill="#cce7f5" d="M0 95Q96 86 237 124Q410 72 480 100V156H0Z"/>
      <Pine x={45} y={126} scale={0.69}/><Pine x={414} y={115} scale={0.8}/>
      <Pine x={466} y={135} scale={0.54}/>
      <g transform="translate(302 80)">
        <path fill="#b45245" d="M-31 35V0L0-26L31 0V35Z"/>
        <path stroke="white" strokeWidth="9" strokeLinecap="round" d="M-38 4L0-29L38 4"/>
        <path stroke="#ffd579" strokeWidth="12" d="M-15 9v14M13 9v14"/>
      </g>
      <path fill="#f3fbff" d="M0 135Q85 96 223 125Q328 89 480 139V156H0Z"/>
      <Pine x={148} y={141} scale={1.12}/>
      <g transform="translate(232 112)">
        <path stroke="#5c3940" strokeWidth="3" d="M-15 4L-37-12M16 5L36-17"/>
        <g fill="white" stroke="#d1e6f4" strokeWidth="2"><circle r="25"/><circle cy="-31" r="19"/></g>
        <path stroke="#e44948" strokeWidth="8" strokeLinecap="round" d="M-16-17Q0-12 16-17M9-15L15 3"/>
        <path fill="#143153" d="M-22-45H-12V-62H12V-45H22V-40H-22Z"/>
        <circle cx="-7" cy="-33" r="2"/><circle cx="6" cy="-33" r="2"/>
        <path fill="#f69238" d="M0-30L-15-26L0-24Z"/>
        <circle cy="1" r="2.6"/><circle cy="11" r="2.6"/>
      </g>
      <path fill="#b4d7ec" d="M0 143Q110 131 204 142T480 143V156H0Z"/>
      <path fill="#ea4b4c" d="M78 117h34v27H78Z"/><path fill="#ffc653" d="M107 127h24v20h-24Z"/>
      <path stroke="#fff3c4" strokeWidth="4" d="M95 117v27M78 126h34M119 127v20M107 134h24"/>
    </svg>
  )
}

export default function ChristmasCard({ onDismiss }) {
  const ref = useRef(null)
  const [closing, setClosing] = useState(false)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  function close() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) onDismiss()
    else setClosing(true)
  }

  function handleKey(event) {
    if (event.key === "Escape") {
      event.preventDefault()
      close()
    } else if (event.key === "Tab") {
      const buttons = ref.current.querySelectorAll("button")
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      if (document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault()
        const next = event.shiftKey ? last : first
        next.focus()
      }
    }
  }

  return (
    <dialog ref={ref} className="holiday-card" data-closing={closing}
      aria-labelledby="holiday-title" aria-describedby="holiday-wish"
      onKeyDown={handleKey}
      onClose={onDismiss}
      onCancel={e => { e.preventDefault(); close() }}
      onAnimationEnd={e => { if (e.animationName === "holiday-out") onDismiss() }}>
      <div className="holiday-sky">
        <Lights />
        <Snowfall compact />
        <button type="button" aria-label="Đóng lời chúc" onClick={close}
          className="absolute right-1 top-2 z-10 grid h-11 w-11 place-items-center rounded-full hover:bg-white/10">
          <X size={20} />
        </button>
        <h2 id="holiday-title" lang="en">Merry Christmas!</h2>
        <p lang="ja" className="text-sm font-semibold tracking-widest">メリークリスマス！</p>
        <WinterScene />
      </div>
      <div className="holiday-message">
        <p lang="ja" className="font-bold">素敵なクリスマスをお過ごしください。</p>
        <p id="holiday-wish" lang="vi" className="mx-auto mt-3 max-w-sm text-sm leading-relaxed sm:text-base">
          Chúc mọi người một mùa Giáng sinh an lành, ấm áp và tràn đầy niềm vui. Chúc hành trình chinh phục tiếng Nhật của bạn ngày càng tiến bộ!
        </p>
        <button type="button" onClick={close}>
          Tiếp tục học tập <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    </dialog>
  )
}
