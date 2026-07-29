import {
  Fragment,
  type ReactNode,
  useEffect,
  useState,
  useSyncExternalStore,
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
import {
  SaveRepairNotice,
} from './SaveRepairNotice.tsx'
import './SaveSystem.scss'

function RecoveryScreen() {
  const snapshot = browserRoundSaveController.getSnapshot()
  const [message, setMessage] = useState('')
  const [isRecovering, setIsRecovering] = useState(false)

  if (snapshot.status !== 'recovery') {
    return null
  }

  const recover = async () => {
    setIsRecovering(true)
    setMessage('')
    const result =
      await browserRoundSaveController.recoverPrevious()

    if (!result.ok) {
      setMessage(result.message)
    }
    setIsRecovering(false)
  }

  return (
    <main className="save-bootstrap save-bootstrap--recovery">
      <section>
        <p className="save-bootstrap__eyebrow">Save recovery</p>
        <h1>存檔未通過驗證</h1>
        <p>
          遊戲已停止載入，異常存檔沒有被覆蓋。你可以先匯出原檔，
          再嘗試上一份備份或匯入其他存檔。
        </p>

        <ul className="save-bootstrap__issues">
          {snapshot.issues.slice(0, 30).map((issue, index) => (
            <li key={`${issue.code}-${issue.path}-${index}`}>
              <code>{issue.path}</code>
              <span>{issue.code}</span>
              <small>應為：{issue.expected}</small>
            </li>
          ))}
        </ul>

        {snapshot.issues.length > 30 && (
          <p>另有 {snapshot.issues.length - 30} 項異常。</p>
        )}

        <div className="save-bootstrap__actions">
          <button
            disabled={!snapshot.canRecoverPrevious || isRecovering}
            onClick={() => {
              void recover()
            }}
            type="button"
          >
            讀取上一份備份
          </button>
        </div>

        {message.length > 0 && (
          <p role="alert">{message}</p>
        )}

        <SaveTransferPanel
          controller={browserRoundSaveController}
          exportInvalid
        />

        <ResetAllRecordsPanel
          controller={browserRoundSaveController}
        />
      </section>
    </main>
  )
}

export function SaveBootstrap({
  children,
}: {
  readonly children: ReactNode
}) {
  const snapshot = useSyncExternalStore(
    browserRoundSaveController.subscribe,
    browserRoundSaveController.getSnapshot,
    browserRoundSaveController.getSnapshot,
  )

  useEffect(() => {
    void browserRoundSaveController.initialize()
  }, [])

  if (snapshot.status === 'ready') {
    return (
      <Fragment key={snapshot.saveId}>
        <SaveRepairNotice repairs={snapshot.repairs} />
        {children}
      </Fragment>
    )
  }

  if (snapshot.status === 'recovery') {
    return <RecoveryScreen />
  }

  if (snapshot.status === 'error') {
    return (
      <main className="save-bootstrap">
        <section>
          <p className="save-bootstrap__eyebrow">Save unavailable</p>
          <h1>無法啟用瀏覽器存檔</h1>
          <p role="alert">{snapshot.message}</p>
          <p>
            為避免進度在未保存的情況下繼續，遊戲目前不會啟動。
          </p>
          <div className="save-bootstrap__actions">
            <button
              onClick={() => {
                void browserRoundSaveController.retry()
              }}
              type="button"
            >
              重試存檔
            </button>
          </div>
          <SaveTransferPanel
            controller={browserRoundSaveController}
          />
        </section>
      </main>
    )
  }

  return (
    <main className="save-bootstrap">
      <section>
        <p className="save-bootstrap__eyebrow">Loading save</p>
        <h1>正在讀取存檔…</h1>
      </section>
    </main>
  )
}
