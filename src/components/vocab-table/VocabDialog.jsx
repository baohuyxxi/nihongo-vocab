import { useEffect, useRef } from "react"
import { X } from "lucide-react"

export default function VocabDialog({ title, children, close, busy }) {
  const ref = useRef(null)
  useEffect(() => {
    const node = ref.current
    node.showModal()
    return () => node.close()
  }, [])
  return <dialog ref={ref} className="vocab-dialog" aria-label={title}
    onCancel={event => { event.preventDefault(); if (!busy) close() }}>
    <header><h2>{title}</h2><button aria-label="Đóng" className="vocab-control" disabled={busy}
      onClick={close}><X size={18} /></button></header>
    {children}
  </dialog>
}
