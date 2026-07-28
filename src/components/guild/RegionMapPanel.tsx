import './RegionMapPanel.scss'
import {
  useState,
} from 'react'
import {
  FORMATION_CONFIG,
} from '../../configs/combat/formationConfig.ts'
import {
  useRoundStore,
} from '../../store/useRoundStore.ts'

export function RegionMapPanel() {
  const [challengeError, setChallengeError] = useState<
    string | null
  >(null)
  const champion = useRoundStore((state) => state.champion)
  const battleStatus = useRoundStore(
    (state) => state.battleStatus,
  )
  const currentFormation = useRoundStore(
    (state) => state.currentFormation,
  )
  const startChampionChallenge = useRoundStore(
    (state) => state.startChampionChallenge,
  )
  const assignedMemberCount = currentFormation.slots.filter(
    ({ characterId }) => characterId !== null,
  ).length

  function handleChampionChallenge(): void {
    const result = startChampionChallenge()

    if (result.ok) {
      setChallengeError(null)
      return
    }

    switch (result.reason) {
      case 'battle_unavailable':
        setChallengeError('目前已有戰鬥進行中。')
        break
      case 'formation_incomplete':
        setChallengeError(
          `冠軍戰需要完整 ${FORMATION_CONFIG.maxPlayerFormationSize} 人現正編隊。`,
        )
        break
      case 'invalid_challenger':
        setChallengeError(`無法建立冠軍戰：${result.message}`)
        break
    }
  }

  return (
    <section
      className="region-map-panel"
      aria-labelledby="region-map-heading"
    >
      <header className="region-map-panel__heading">
        <div>
          <p className="section-kicker">Region Board</p>
          <h2 id="region-map-heading">區域地圖</h2>
        </div>
        <span>目前冠軍・維持 {champion.roundsDefended} 輪</span>
      </header>

      <div className="region-map-panel__canvas">
        <div className="region-map-panel__route" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="region-map-panel__champion">
          <div className="region-map-panel__champion-title">
            <span>Champion Trial</span>
            <strong>{champion.name}</strong>
          </div>
          <ol aria-label="目前冠軍成員">
            {champion.members.map((member) => (
              <li key={member.id}>
                <span>{member.name}</span>
                <small>
                  {member.rarity}・主動技 Lv.{member.activeSkillLevel}
                </small>
              </li>
            ))}
          </ol>
          <p>
            雙方基礎屬性統一換算為 SR 標準；技能與被動維持實際等級。
          </p>
          <button
            type="button"
            disabled={battleStatus !== 'preparing'}
            onClick={handleChampionChallenge}
          >
            {battleStatus === 'preparing'
              ? `以現正編隊挑戰（${assignedMemberCount}/${FORMATION_CONFIG.maxPlayerFormationSize}）`
              : '戰鬥進行中'}
          </button>
          {challengeError ? (
            <p
              className="region-map-panel__error"
              role="alert"
            >
              {challengeError}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  )
}
