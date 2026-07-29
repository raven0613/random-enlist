import type {
  CharacterStats,
} from '../../service/character/characterTypes.ts'
import {
  getCharacterStatPresentation,
} from './characterStatPresentation.ts'
import './CharacterStatList.scss'

interface CharacterStatListProps {
  readonly stats: CharacterStats
  readonly className?: string
}

export function CharacterStatList({
  stats,
  className = '',
}: CharacterStatListProps) {
  const combinedClassName = [
    'character-stat-list',
    className,
  ].filter(Boolean).join(' ')

  return (
    <dl className={combinedClassName}>
      {getCharacterStatPresentation(stats).map((stat) => (
        <div key={stat.id}>
          <dt>{stat.label}</dt>
          <dd>{stat.value}</dd>
        </div>
      ))}
    </dl>
  )
}
