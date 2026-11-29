import { useEffect } from "react"

export default function useFlashcardKeyboard({
    next,
    prev,
    flip,
    markKnown,
    markUnknown,
    speak,
}) {
    useEffect(() => {
        const handleKey = (e) => {
            if (e.defaultPrevented || e.target?.closest?.("input:not([type=checkbox]), select, textarea, [contenteditable=true]")) return
            if (e.key === " " && e.target?.closest?.("button, input[type=checkbox]")) return
            switch (e.key) {
                case "ArrowRight":
                    next()
                    break
                case "ArrowLeft":
                    prev()
                    break
                case " ":
                case "ArrowUp":
                    e.preventDefault()
                    flip()
                    break
                case "ArrowDown":
                    e.preventDefault()
                    flip()
                    break
                case "0":
                    e.preventDefault()
                    flip()
                    break
                case "1":
                    markUnknown()
                    break
                case "2":
                    markKnown()
                    break
                case "3":
                    speak?.()
                    break
                default:
                    break
            }
        }

        window.addEventListener("keydown", handleKey)
        return () => window.removeEventListener("keydown", handleKey)
    }, [next, prev, flip, markKnown, markUnknown, speak])
}
