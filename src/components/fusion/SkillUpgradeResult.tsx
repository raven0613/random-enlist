import {
  useEffect,
  useRef,
} from 'react'
import {
  AbilityGrowthButton,
} from '../character/AbilityGrowthButton.tsx'
import {
  useAbilityGrowthModal,
} from '../character/abilityGrowthModalContext.ts'
import type {
  ActiveSkillBranch,
} from '../../configs/combat/activeSkills.ts'
import './SkillUpgradeResult.scss'

export interface SkillUpgradeResultData {
  readonly abilityId: string
  readonly characterName: string
  readonly currentBranch: ActiveSkillBranch | null
  readonly description: string
  readonly displayName: string
  readonly fromLevel: number
  readonly gainedLevelEffects: readonly {
    readonly level: number
    readonly description: string
  }[]
  readonly kind: 'active_skill' | 'passive_ability'
  readonly toLevel: number
}

interface SkillUpgradeResultProps {
  readonly result: SkillUpgradeResultData
  readonly onClose: () => void
}

export function SkillUpgradeResult({
  result,
  onClose,
}: SkillUpgradeResultProps) {
  const { isAbilityGrowthModalActive } =
    useAbilityGrowthModal()
  const dialogRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape'
        && !isAbilityGrowthModalActive()
      ) {
        onClose()
      }
    }

    dialogRef.current?.focus()
    globalThis.addEventListener('keydown', handleKeyDown)

    return () => {
      globalThis.removeEventListener('keydown', handleKeyDown)
    }
  }, [isAbilityGrowthModalActive, onClose])

  return (
    <div
      className="skill-upgrade-result"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <section
        className="skill-upgrade-result__dialog"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="skill-upgrade-result-heading"
        tabIndex={-1}
      >
        <p className="section-kicker">Skill Upgraded</p>
        <h2 id="skill-upgrade-result-heading">技能升級了</h2>
        <span>{result.characterName}</span>
        <h3>{result.displayName}</h3>
        <strong>
          Lv.{result.fromLevel} → Lv.{result.toLevel}
        </strong>
        <p>{result.description}</p>
        {result.gainedLevelEffects.length > 0 ? (
          <dl>
            {result.gainedLevelEffects.map((levelEffect) => (
              <div key={levelEffect.level}>
                <dt>Lv.{levelEffect.level}</dt>
                <dd>{levelEffect.description}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <AbilityGrowthButton
          abilityId={result.abilityId}
          currentBranch={result.currentBranch}
          displayName={result.displayName}
          kind={result.kind}
        />
        <button type="button" onClick={onClose}>
          知道了
        </button>
      </section>
    </div>
  )
}
