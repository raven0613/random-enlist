import type {
  CSSProperties,
} from 'react'
import {
  CHARACTER_RARITIES,
} from '../../configs/character/characterRarities.ts'
import type {
  CharacterRarityId,
} from '../../configs/character/characterRarities.ts'
import type {
  CharacterData,
} from '../../service/character/characterTypes.ts'
import {
  CharacterPortrait,
} from './CharacterPortrait.tsx'
import './CharacterPortraitFrame.scss'

interface CharacterPortraitFrameProps {
  readonly character: Pick<CharacterData, 'name' | 'portraitId'>
  readonly rarityId: CharacterRarityId
  readonly className?: string
  readonly showRarityLabel?: boolean
}

type CharacterPortraitFrameStyle = CSSProperties & {
  readonly '--character-rarity-color': string
}

export function CharacterPortraitFrame({
  character,
  rarityId,
  className = '',
  showRarityLabel = true,
}: CharacterPortraitFrameProps) {
  const rarity = CHARACTER_RARITIES.find(
    ({ id }) => id === rarityId,
  )

  if (!rarity) {
    throw new Error(
      `Cannot render character portrait frame: rarity config "${rarityId}" was not found`,
    )
  }

  const combinedClassName = [
    'character-portrait-frame',
    className,
  ].filter(Boolean).join(' ')
  const style: CharacterPortraitFrameStyle = {
    '--character-rarity-color': rarity.displayColor,
  }

  return (
    <span
      className={combinedClassName}
      style={style}
    >
      <CharacterPortrait
        character={character}
        className="character-portrait-frame__portrait"
      />
      {showRarityLabel ? (
        <span className="character-portrait-frame__rarity">
          {rarity.displayName}
        </span>
      ) : null}
    </span>
  )
}
