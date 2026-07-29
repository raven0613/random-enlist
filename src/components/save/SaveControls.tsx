import {
  useState,
} from 'react'
import {
  browserRoundSaveController,
} from '../../store/save/browserRoundSaveController.ts'
import {
  ResetAllRecordsPanel,
} from './ResetAllRecordsPanel.tsx'
import {
  SaveTransferPanel,
} from './SaveTransferPanel.tsx'
import './SaveSystem.scss'

export function SaveControls() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <button
        className="save-controls__open"
        onClick={() => {
          setIsOpen(true)
        }}
        type="button"
      >
        存檔
      </button>

      {isOpen && (
        <div
          aria-label="存檔管理"
          aria-modal="true"
          className="save-dialog"
          role="dialog"
        >
          <div className="save-dialog__panel">
            <header>
              <div>
                <p>Browser save</p>
                <h2>存檔轉移</h2>
              </div>
              <button
                aria-label="關閉存檔管理"
                onClick={() => {
                  setIsOpen(false)
                }}
                type="button"
              >
                ×
              </button>
            </header>

            <p>
              轉移碼包含完整存檔與完整性校驗，但不是密碼保護；
              取得轉移碼的人可以讀取與修改內容。
            </p>

            <SaveTransferPanel
              controller={browserRoundSaveController}
              onImported={() => {
                setIsOpen(false)
              }}
            />

            <ResetAllRecordsPanel
              controller={browserRoundSaveController}
            />
          </div>
        </div>
      )}
    </>
  )
}
