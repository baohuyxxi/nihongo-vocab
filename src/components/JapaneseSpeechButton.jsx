import { Volume2 } from "lucide-react";
import useJapaneseSpeech from "../tts/useJapaneseSpeech";

export default function JapaneseSpeechButton({ text, label = "Phát âm tiếng Nhật", className = "" }) {
  const { available, speak } = useJapaneseSpeech();
  if (typeof text !== "string" || !text.trim()) return null;
  return <button type="button" aria-label={label} title={label} disabled={!available}
    className={"inline-flex size-9 shrink-0 items-center justify-center rounded-lg hover:bg-slate-500/10 disabled:opacity-50 " + className}
    onClick={() => speak(text)}>
    <Volume2 size={18} aria-hidden="true" />
  </button>;
}
