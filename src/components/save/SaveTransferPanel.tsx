import {
  useState,
} from 'react'
import {
  SAVE_CONFIG,
} from '../../configs/save/saveConfig.ts'
import type {
  RoundSaveController,
} from '../../store/save/RoundSaveController.ts'

interface SaveTransferPanelProps {
  readonly controller: RoundSaveController
  readonly exportInvalid?: boolean
  readonly onImported?: () => void
}

export function SaveTransferPanel({
  controller,
  exportInvalid = false,
  onImported,
}: SaveTransferPanelProps) {
  const [transferCode, setTransferCode] = useState('')
  const [message, setMessage] = useState('')
  const [issues, setIssues] = useState<readonly {
    readonly code: string
    readonly path: string
  }[]>([])
  const [isBusy, setIsBusy] = useState(false)

  const exportSave = async () => {
    setIsBusy(true)
    setMessage('')

    try {
      const code = exportInvalid
        ? await controller.exportInvalidActive()
        : await controller.exportCurrent()
      setTransferCode(code)
      setIssues([])
      setMessage('已產生轉移碼，請複製並妥善保存。')
    } catch (error: unknown) {
      setMessage(
        error instanceof Error ? error.message : String(error),
      )
    } finally {
      setIsBusy(false)
    }
  }

  const importSave = async () => {
    setIsBusy(true)
    setMessage('')
    setIssues([])

    try {
      const result = await controller.importCode(transferCode)

      if (!result.ok) {
        setMessage(result.message)
        setIssues(result.issues ?? [])
        return
      }

      setMessage(
        result.warnings === undefined
          ? '存檔已成功匯入。'
          : `存檔已成功匯入。注意：${
              result.warnings
                .map(({ message: warning }) => warning)
                .join('；')
            }`,
      )
      onImported?.()
    } catch (error: unknown) {
      setMessage(
        error instanceof Error ? error.message : String(error),
      )
    } finally {
      setIsBusy(false)
    }
  }

  const copyCode = async () => {
    try {
      await globalThis.navigator.clipboard.writeText(transferCode)
      setMessage('轉移碼已複製。')
    } catch (error: unknown) {
      setMessage(
        `無法自動複製：${
          error instanceof Error ? error.message : String(error)
        }`,
      )
    }
  }

  const downloadCode = () => {
    const blob = new Blob([transferCode], {
      type: 'text/plain;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'random-enlist-save.txt'
    anchor.click()
    URL.revokeObjectURL(url)
    setMessage('存檔檔案已下載。')
  }

  const readFile = async (file: File | undefined) => {
    if (file === undefined) {
      return
    }

    if (file.size > SAVE_CONFIG.maximumEncodedCharacters) {
      setMessage('存檔檔案超過允許大小。')
      return
    }

    try {
      setTransferCode(await file.text())
      setMessage('已讀取存檔檔案，按「匯入並驗證」才會套用。')
    } catch (error: unknown) {
      setMessage(
        error instanceof Error ? error.message : String(error),
      )
    }
  }

  return (
    <section className="save-transfer">
      <label htmlFor="save-transfer-code">存檔轉移碼</label>
      <textarea
        id="save-transfer-code"
        maxLength={SAVE_CONFIG.maximumEncodedCharacters}
        onChange={(event) => {
          setTransferCode(event.target.value)
        }}
        placeholder="在這裡貼上或產生 RE1 開頭的轉移碼"
        rows={7}
        spellCheck={false}
        value={transferCode}
      />

      <div className="save-transfer__actions">
        <button
          disabled={isBusy}
          onClick={() => {
            void exportSave()
          }}
          type="button"
        >
          {exportInvalid ? '匯出異常原檔' : '產生轉移碼'}
        </button>
        <button
          disabled={isBusy || transferCode.trim().length === 0}
          onClick={() => {
            void importSave()
          }}
          type="button"
        >
          匯入並驗證
        </button>
        <button
          disabled={isBusy || transferCode.length === 0}
          onClick={() => {
            void copyCode()
          }}
          type="button"
        >
          複製
        </button>
        <button
          disabled={isBusy || transferCode.length === 0}
          onClick={downloadCode}
          type="button"
        >
          下載檔案
        </button>
      </div>

      <label className="save-transfer__file">
        從檔案讀取
        <input
          accept=".txt,.save,text/plain"
          disabled={isBusy}
          onChange={(event) => {
            void readFile(event.target.files?.[0])
            event.target.value = ''
          }}
          type="file"
        />
      </label>

      {message.length > 0 && (
        <p className="save-transfer__message" role="status">
          {message}
        </p>
      )}

      {issues.length > 0 && (
        <ul className="save-transfer__issues">
          {issues.slice(0, 20).map((issue, index) => (
            <li key={`${issue.code}-${issue.path}-${index}`}>
              {issue.path}：{issue.code}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
