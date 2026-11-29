import VocabRowDesktop from "./VocabRowDesktop"

export default function VocabTableDesktop({
  rows,
  onChange,
  onKanaChange,
}) {
  return (
    <table className="vocab-data-table" aria-label="Bảng từ vựng">
      <colgroup>
        <col className="vocab-col-number" />
        <col className="vocab-col-kana" />
        <col className="vocab-col-phonetic" />
        <col className="vocab-col-kanji" />
        <col className="vocab-col-han-viet" />
        <col className="vocab-col-pos" />
        <col className="vocab-col-english" />
        <col />
        <col className="vocab-col-media" />
        <col className="vocab-col-media" />
      </colgroup>

      <thead>
        <tr>
          <Th>STT</Th>
          <Th>Hiragana / Katakana</Th>
          <Th>Phiên âm</Th>
          <Th>Kanji</Th>
          <Th>Hán Việt</Th>
          <Th>Từ loại</Th>
          <Th>Tiếng Anh</Th>
          <Th>Nghĩa</Th>
          <Th>Hình ảnh</Th>
          <Th>Âm thanh</Th>
        </tr>
      </thead>

      <tbody>
        {rows.map((row, i) => (
          <VocabRowDesktop
            key={row._id ?? i}
            index={i}
            row={row}
            onChange={onChange}
            onKanaChange={onKanaChange}
          />
        ))}
      </tbody>
    </table>
  )
}

function Th({ children }) {
  return (
    <th scope="col">
      {children}
    </th>
  )
}
