import { memo, useEffect, useRef } from "react"

import {
  TdAudio,
  TdCenter,
  TdInput,
  TdJPInput,
  TdImage,
} from "./cells"

import { PART_OF_SPEECH } from "../../constants/partOfSpeech"

function VocabRowDesktop({
  index,
  row,
  onChange,
  onKanaChange,
}) {
  const meaningRef = useRef(null)

  useEffect(() => {
    if (meaningRef.current) {
      meaningRef.current.style.height = "auto"

      meaningRef.current.style.height =
        meaningRef.current.scrollHeight + "px"
    }
  }, [row.meaning])
  return (
    <tr>
      {/* STT */}
      <TdCenter>
        {/* nếu có n3Order */}
        {row.n3Order ? row.n3Order : index + 1}
      </TdCenter>

      {/* HIRA / KATA */}
      <TdJPInput
        value={row.hiragana || row.katakana}
        onChange={(v) => onKanaChange(index, v)}
      />

      {/* PHIÊN ÂM */}
      <TdInput
        label="Phiên âm"
        value={row.phoneticVi || ""}
        onChange={(v) =>
          onChange(
            index,
            "phoneticVi",
            v
          )
        }
      />

      {/* KANJI */}
      <TdInput
        label="Kanji"
        className="vocab-japanese"
        value={row.kanji || ""}
        onChange={(v) =>
          onChange(
            index,
            "kanji",
            v
          )
        }
      />

      {/* HÁN VIỆT */}
      <TdInput
        label="Hán Việt"
        value={row.hanViet || ""}
        onChange={(v) =>
          onChange(
            index,
            "hanViet",
            v
          )
        }
      />

      {/* TỪ LOẠI */}
      <td>
        <select
          aria-label="Từ loại"
          value={row.partOfSpeech || ""}
          onChange={(e) =>
            onChange(
              index,
              "partOfSpeech",
              e.target.value
            )
          }
          className="vocab-field vocab-pos"
        >
          <option value="">
            Chọn
          </option>

          {PART_OF_SPEECH.map(
            (item) => (
              <option
                key={item.key}
                value={item.key}
              >
                {item.label}
              </option>
            )
          )}
        </select>
      </td>

      {/* TIẾNG ANH */}
      <TdInput
        label="Tiếng Anh"
        value={row.english || ""}
        onChange={(v) =>
          onChange(
            index,
            "english",
            v
          )
        }
      />

      {/* NGHĨA */}
      <td>
        <textarea
          aria-label="Nghĩa"
          ref={meaningRef}
          className="vocab-field vocab-meaning"
          rows={1}
          value={row.meaning || ""}
          onChange={(e) =>
            onChange(
              index,
              "meaning",
              e.target.value
            )
          }
        />
      </td>

      {/* HÌNH ẢNH */}
      <TdImage
        value={row.image}
        onChange={(v) =>
          onChange(
            index,
            "image",
            v
          )
        }
      />

      {/* AUDIO */}
      <TdAudio row={row} />
    </tr>
  )
}
export default memo(VocabRowDesktop)
