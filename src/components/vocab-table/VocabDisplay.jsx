import { fields, groups, labels, supported } from "../../utils/vocabTable"
import VocabDialog from "./VocabDialog"
import VocabRowMobile from "./VocabRowMobile"

export default function VocabDisplay({ visible, columns, setVisible, sou, row, close }) {
  const select = keys => setVisible(Object.fromEntries(fields.map(key => [key, keys.includes(key)])))
  return <VocabDialog title="Hiển thị" close={close}>
    <div className="word-display">
      <div className="word-actions">
        <button className="vocab-control" onClick={() => select(fields)}>Chọn tất cả</button>
        <button className="vocab-control" onClick={() => select([])}>Bỏ chọn tất cả</button>
        <button className="vocab-control" onClick={() => select(["kana", "kanji"])}>Chỉ hiện tiếng Nhật</button>
      </div>
      {groups.map(([name, keys]) => <fieldset key={name}>
        <legend>{name}</legend>
        {keys.filter(key => supported(key, sou)).map(key => <label key={key}>
          <input type="checkbox" checked={visible[key]} onChange={() => setVisible({ ...visible, [key]: !visible[key] })} />
          {labels[key]}
        </label>)}
      </fieldset>)}
      <h3>Xem trước</h3>
      {row ? <VocabRowMobile row={row} index={0} columns={columns} preview /> : <p>Chưa có từ để xem trước.</p>}
    </div>
    <footer><button className="vocab-control vocab-primary" onClick={close}>Xong</button></footer>
  </VocabDialog>
}
