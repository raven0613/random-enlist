import {
  useState,
} from 'react'
import type {
  RoundSaveController,
} from '../../store/save/RoundSaveController.ts'

interface ResetAllRecordsPanelProps {
  readonly controller: RoundSaveController
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

export function ResetAllRecordsPanel({
  controller,
}: ResetAllRecordsPanelProps) {
  const [isConfirming, setIsConfirming] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  const [message, setMessage] = useState('')

  const resetAllRecords = async () => {
    setIsResetting(true)
    setMessage('')

    try {
      const result = await controller.resetAllRecords()

      if (!result.ok) {
        setMessage(result.message)
      }
    } catch (error: unknown) {
      setMessage(getErrorMessage(error))
    } finally {
      setIsResetting(false)
    }
  }

  return (
    <section className="save-reset">
      <p className="save-reset__eyebrow">Danger zone</p>
      <h3>重置所有紀錄</h3>

      {!isConfirming && (
        <>
          <p>
            完整刪除目前遊戲、所有局外進度、歷史與備份，
            然後從全新地下城重新開始。
          </p>
          <button
            className="save-reset__begin"
            onClick={() => {
              setMessage('')
              setIsConfirming(true)
            }}
            type="button"
          >
            重置所有紀錄
          </button>
        </>
      )}

      {isConfirming && (
        <div
          aria-labelledby="save-reset-confirmation-title"
          className="save-reset__confirmation"
          role="group"
        >
          <h4 id="save-reset-confirmation-title">
            確定要永久刪除存檔嗎？
          </h4>
          <p>
            本輪、所有現在及未來的局外進度、歷史與自動備份
            都會刪除，無法復原。如需保留，請先匯出轉移碼。
          </p>
          <div className="save-reset__actions">
            <button
              disabled={isResetting}
              onClick={() => {
                setIsConfirming(false)
                setMessage('')
              }}
              type="button"
            >
              返回
            </button>
            <button
              className="save-reset__confirm"
              disabled={isResetting}
              onClick={() => {
                void resetAllRecords()
              }}
              type="button"
            >
              {isResetting
                ? '正在刪除…'
                : '永久刪除並重新開始'}
            </button>
          </div>
        </div>
      )}

      {message.length > 0 && (
        <p className="save-reset__message" role="alert">
          {message}
        </p>
      )}
    </section>
  )
}
