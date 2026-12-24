import { fieldValue } from "../../utils/vocabTable"
import JapaneseSpeechButton from "../JapaneseSpeechButton"
import JPTableInput from "../JPTableInput"
import { useEffect, useRef, useState } from "react"
import { uploadMedia } from "../../services/upload.service"
import { ImagePlus } from "lucide-react"
export function TdJPInput({ value, onChange }) {
  return (
    <td>
      <JPTableInput
        value={value}
        onChange={onChange}
        className="vocab-field vocab-japanese"
      />
    </td>
  )
}

export function TdCenter({ children }) {
  return (
    <td className="vocab-row-number">
      {children}
    </td>
  )
}

export function TdInput({ value, onChange, label, className = "" }) {
  return (
    <td>
      <input
        className={"vocab-field " + className}
        title={value || undefined}
        aria-label={label}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
      />
    </td>
  )
}

function VocabularyAudioButton({ row }) {
  const text = fieldValue(row, "kana") || row.kanji || ""
  return <JapaneseSpeechButton text={text} />
}

export function TdAudio({ row }) {
  return (
    <td className="vocab-media-cell">
      <div className="vocab-media-content">
        <VocabularyAudioButton row={row} />
      </div>
    </td>
  )
}

export function TdJPInputM({ value, onChange, compact = false }) {
  return (

    <JPTableInput
      value={value}
      onChange={onChange}
      className={`
        w-full
        bg-transparent
        outline-none
        border border-gray-200
        rounded
        ${compact ? "px-2 py-1.5 text-lg" : "px-2 py-2 text-xl"}
        focus:bg-blue-50
      `}
    />

  )
}
export function TdInputM({
  value,
  onChange,
  placeholder,
  compact = false,
}) {
  return (
    <input
      className={`
        w-full
        bg-transparent
        outline-none
        border border-gray-200
        rounded
        ${compact ? "px-2 py-1.5 text-lg" : "px-2 py-2 text-xl"}
        focus:bg-blue-50
      `}
      value={value || ""}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

export function TdAudioM({ row }) {
  return (
    <div className="flex items-center gap-1 px-1">
      <VocabularyAudioButton row={row} />
    </div>
  )
}

export function TdImage({ value, onChange }) {
  const [pendingUrl, setPendingUrl] = useState("")
  const latestUpload = useRef(null)
  const preview = pendingUrl || value

  useEffect(() => () => { latestUpload.current = null }, [])

  useEffect(() => {
    if (pendingUrl) return () => URL.revokeObjectURL(pendingUrl)
  }, [pendingUrl])

  const handleFile = async (e) => {
    const file = e.target.files[0]
    if (!file) return

    const url = URL.createObjectURL(file)
    latestUpload.current = url
    setPendingUrl(url)

    try {
      const res = await uploadMedia(file)
      if (latestUpload.current === url) onChange(res.url)
    } catch (error) {
      console.error("Upload vocab image error:", error)
    } finally {
      if (latestUpload.current === url) setPendingUrl("")
    }
  }

  return (
    <td className="vocab-media-cell">
      <div className="vocab-media-content">

        <label className="vocab-image-control">

          {/* preview image */}
          {preview ? (
            <>
              <img
                loading="lazy"
                src={preview}
                alt=""
                className="vocab-thumbnail"
              />

              {/* hover overlay */}
              <div
                className="vocab-image-overlay"
              >
                <ImagePlus size={18} className="text-white drop-shadow" />
              </div>
            </>
          ) : (
            <div
              className="vocab-image-placeholder"
            >
              <ImagePlus size={20} />
            </div>
          )}

          <input
            type="file"
            accept="image/*"
            aria-label={preview ? "Thay ảnh từ vựng" : "Thêm ảnh từ vựng"}
            className="sr-only"
            onChange={handleFile}
          />
        </label>

      </div>
    </td>
  )
}
