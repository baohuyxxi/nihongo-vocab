import VocabRowDesktop from "./VocabRowDesktop"
import { labels } from "../../utils/vocabTable"

const widths = { kana: 176, image: 80, meaning: 210, "example.jp": 210, "example.vi": 210, phoneticVi: 154 }

export default function VocabTableDesktop({ rows, columns, ...actions }) {
  const minimum = 180 + columns.reduce((sum, key) => sum + (widths[key] || 128), 0)
  return <table className="vocab-data-table" style={{ minWidth: minimum }} aria-label="Bảng từ vựng">
    <colgroup>
      <col className="vocab-col-number" />
      {columns.map(key => <col key={key} style={{ width: key === "meaning" ? undefined : widths[key] || 128 }} />)}
      <col className="vocab-col-media" /><col className="vocab-col-media" />
    </colgroup>
    <thead><tr>
      <th scope="col">STT</th>
      {columns.map(key => <th scope="col" key={key}>{labels[key]}</th>)}
      <th scope="col">Loa</th><th scope="col">Sửa</th>
    </tr></thead>
    <tbody>{rows.map((row, index) =>
      <VocabRowDesktop key={row._id || row._key} row={row} index={index} columns={columns} {...actions} />
    )}</tbody>
  </table>
}
