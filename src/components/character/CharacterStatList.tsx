import type {
  CharacterStats,
} from '../../service/character/characterTypes.ts'
import {
  getCharacterStatPresentation,
} from './characterStatPresentation.ts'
import type {
  CharacterStatPresentation,
} from './characterStatPresentation.ts'
import './CharacterStatList.scss'

type CharacterStatListProps = {
  readonly className?: string
} & (
  | {
      readonly items: readonly CharacterStatPresentation[]
      readonly stats?: never
    }
  | {
      readonly items?: never
      readonly stats: CharacterStats
    }
)

export function CharacterStatList(
  props: CharacterStatListProps,
) {
  const className = props.className ?? ''
  const items = props.items
    ?? getCharacterStatPresentation(props.stats)
  const combinedClassName = [
    'character-stat-list',
    className,
  ].filter(Boolean).join(' ')

  return (
    <dl className={combinedClassName}>
      {items.map((stat) => (
        <div key={stat.id}>
          <dt>{stat.label}</dt>
          <dd>{stat.value}</dd>
        </div>
      ))}
    </dl>
  )
}
