import { Volume2 } from "lucide-react";
import { button } from "./KaiwaUi";
import { selectPlaybackVoice, speeds } from "./useKaiwaVoiceConfig";

const select = button + " theme-panel w-full min-w-0";

export function VoiceSpeed({ voice, onChange }) {
  return <label className="inline-flex items-center gap-2 text-sm font-medium">
    Tốc độ
    <select className={button + " theme-panel"} value={voice.config.speed}
      onChange={(event) => onChange({ speed: Number(event.target.value) })}>
      {speeds.map((speed) => <option key={speed} value={speed}>{speed}×</option>)}
    </select>
  </label>;
}

export default function KaiwaVoiceSettings({ voice, audio, showSpeed = true }) {
  const selected = selectPlaybackVoice(voice);

  function change(patch) {
    audio.stop();
    voice.update(patch);
  }

  return <div className="space-y-3">
    <label className="grid gap-1 text-sm font-medium">
      Giọng tiếng Nhật
      <select className={select} value={voice.selected?.key ?? ""} disabled={!voice.voices.length}
        onChange={(event) => change({ voiceKey: event.target.value })}>
        {!voice.voices.length && <option value="">Chưa có giọng khả dụng</option>}
        {voice.voices.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    {!selected && <p role="status" className="theme-muted text-sm">{voice.emptyMessage}</p>}
    {voice.notice && <p role="status" className="theme-muted text-sm">{voice.notice}</p>}
    <div className="flex flex-wrap items-center gap-3">
      <label className="inline-flex items-center gap-2 text-sm font-medium">
        Chế độ
        <select className={button + " theme-panel"} value={voice.config.mode}
          onChange={(event) => change({ mode: event.target.value })}>
          <option value="fixed">Cố định</option>
          <option value="random">Ngẫu nhiên mỗi câu</option>
        </select>
      </label>
      {showSpeed && <VoiceSpeed voice={voice} onChange={change} />}
      <button type="button" className={button} disabled={!selected || audio.status === "loading"}
        onClick={() => audio.play([{ id: "preview", jp: "こんにちは。日本語を練習しましょう。", voice: selected }])}>
        <Volume2 size={16} aria-hidden="true" /> Nghe thử
      </button>
      {audio.status !== "idle" && <button type="button" className={button} onClick={audio.stop}>Dừng</button>}
    </div>
    {audio.status === "loading" && <p role="status">Đang chuẩn bị âm thanh…</p>}
    {audio.status === "playing" && <p role="status">Đang phát · {audio.voiceLabel}</p>}
    {audio.status === "blocked" && <p role="status">Nhấn Nghe thử để phát âm thanh.</p>}
    {audio.error && <p role="alert">Không phát được giọng này. Hãy thử lại hoặc chọn giọng khác.</p>}
  </div>;
}
