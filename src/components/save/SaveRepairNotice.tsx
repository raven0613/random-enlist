import {
  useState,
} from 'react'
import type {
  SaveRepair,
} from '../../service/save/saveTypes.ts'

export function SaveRepairNotice({
  repairs,
}: {
  readonly repairs: readonly SaveRepair[]
}) {
  const [isVisible, setIsVisible] = useState(true)

  if (!isVisible || repairs.length === 0) {
    return null
  }

  return (
    <aside
      aria-live="polite"
      className="save-repair-notice"
    >
      <div>
        <strong>已自動修復存檔</strong>
        <p>
          共修復 {repairs.length} 個欄位；原始檔已保留在隔離區，
          不會被直接覆蓋。
        </p>
      </div>
      <details>
        <summary>查看修復內容</summary>
        <ul>
          {repairs.slice(0, 30).map((repair, index) => (
            <li key={`${repair.path}-${index}`}>
              <code>{repair.path}</code>
              <small>
                {repair.effect}（{repair.valueSummary}）
              </small>
            </li>
          ))}
        </ul>
        {repairs.length > 30 && (
          <p>另有 {repairs.length - 30} 個修復項目。</p>
        )}
      </details>
      <button
        onClick={() => {
          setIsVisible(false)
        }}
        type="button"
      >
        關閉
      </button>
    </aside>
  )
}
