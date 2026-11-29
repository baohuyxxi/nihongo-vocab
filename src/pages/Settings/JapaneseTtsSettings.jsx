import { Volume2 } from "lucide-react";
import { button } from "../Kaiwa/KaiwaUi";
import useKaiwaAudio from "../Kaiwa/useKaiwaAudio";
import { useJapaneseTts } from "../../tts/JapaneseTtsContext";

const select = button + " theme-panel w-full min-w-0";

const speeds = [0.75, 1, 1.25, 1.5];

export default function JapaneseTtsSettings() {
  const voice = useJapaneseTts();
  const audio = useKaiwaAudio();
  const { selected, config } = voice;

  function change(patch) {
    audio.stop();
    voice.update(patch);
  }

  return <section className="theme-panel space-y-3 rounded-xl p-4 sm:p-5" aria-labelledby="japanese-tts-heading">
    <h2 id="japanese-tts-heading" className="text-base font-bold sm:text-lg">Giọng đọc tiếng Nhật</h2>
    <label className="grid gap-1 text-sm font-medium">
      Giọng tiếng Nhật
      <select className={select} value={voice.selected?.key ?? ""} disabled={!voice.voices.length}
        onChange={(event) => change({ voiceKey: event.target.value })}>
        {!voice.voices.length && <option value="">Chưa có giọng khả dụng</option>}
        {voice.voices.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    {!selected && <p role="status" className="theme-muted text-sm">{voice.emptyMessage}</p>}
    <div className="flex flex-wrap items-center gap-3">
      <label className="inline-flex items-center gap-2 text-sm font-medium">
        Chế độ
        <select className={button + " theme-panel"} value={voice.config.mode}
          onChange={(event) => change({ mode: event.target.value })}>
          <option value="fixed">Cố định</option>
          <option value="random">Ngẫu nhiên mỗi lượt phát</option>
        </select>
      </label>
      <label className="inline-flex items-center gap-2 text-sm font-medium">
        Tốc độ
        <select className={button + " theme-panel"} value={config.speed}
          onChange={(event) => change({ speed: Number(event.target.value) })}>
          {!speeds.includes(config.speed) && <option value={config.speed}>{config.speed}× (đã lưu)</option>}
          {speeds.map((speed) => <option key={speed} value={speed}>{speed}×</option>)}
        </select>
      </label>
      <button type="button" className={button} disabled={!selected || audio.status === "loading"}
        onClick={() => {
          const choice = voice.choose(true);
          if (choice) audio.play([{ id: "preview", jp: "こんにちは。日本語を練習しましょう。", voice: choice }]);
        }}>
        <Volume2 size={16} aria-hidden="true" /> Nghe thử
      </button>
      {audio.status !== "idle" && <button type="button" className={button} onClick={audio.stop}>Dừng</button>}
    </div>
    {audio.status === "loading" && <p role="status">Đang chuẩn bị âm thanh…</p>}
    {audio.status === "playing" && <p role="status">Đang phát · {audio.voiceLabel}</p>}
    {audio.status === "blocked" && <p role="status">Nhấn Nghe thử để phát âm thanh.</p>}
    {audio.error && <p role="alert">Không phát được giọng này. Hãy thử lại hoặc chọn giọng khác.</p>}
  </section>;
}
