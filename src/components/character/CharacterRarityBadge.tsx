import {
  CHARACTER_RARITIES,
} from '../../configs/character/characterRarities.ts'
import type {
  CharacterRarityId,
} from '../../configs/character/characterRarities.ts'
import './CharacterRarityBadge.scss'

interface CharacterRarityBadgeProps {
  readonly rarityId: CharacterRarityId
}

export function CharacterRarityBadge({
  rarityId,
}: CharacterRarityBadgeProps) {
  const rarity = CHARACTER_RARITIES.find(({ id }) => id === rarityId)

  if (!rarity) {
    throw new Error(
      `Cannot render character rarity: config "${rarityId}" was not found`,
    )
  }

  return (
    <span
      className="character-rarity-badge"
      style={{
        borderColor: rarity.displayColor,
        color: rarity.displayColor,
      }}
    >
      {rarity.displayName}
    </span>
  )
}
