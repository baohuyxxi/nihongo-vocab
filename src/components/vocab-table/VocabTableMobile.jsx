import VocabRowMobile from "./VocabRowMobile"

export default function VocabTableMobile({ rows, columns, edit }) {
  return <div className="word-list">{rows.map((row, index) =>
    <VocabRowMobile key={row._id || row._key} row={row} index={index} edit={edit} columns={columns} />
  )}</div>
}
