import type {
  BattlePartyMemberPresentation,
} from './battleHudPresentation.ts'
import {
  BattlePartyMemberStatus,
} from './BattlePartyMemberStatus.tsx'

interface BattlePartyStatusProps {
  readonly members:
    readonly BattlePartyMemberPresentation[]
}

export function BattlePartyStatus({
  members,
}: BattlePartyStatusProps) {
  return (
    <section
      className="battle-party-status"
      aria-label="我方即時戰鬥狀態"
    >
      {members.map((member) => (
        <BattlePartyMemberStatus
          key={member.instanceId}
          member={member}
        />
      ))}
    </section>
  )
}
