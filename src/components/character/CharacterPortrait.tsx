import type {
  CharacterData,
} from '../../service/character/characterTypes.ts'
import characterPortraitSpriteUrl from '../../assets/characters/characterPortraits.svg'
import './CharacterPortrait.scss'

interface CharacterPortraitProps {
  readonly character: Pick<
    CharacterData,
    'name' | 'portraitId'
  >
  readonly className?: string
}

export function CharacterPortrait({
  character,
  className = '',
}: CharacterPortraitProps) {
  const combinedClassName = [
    'character-portrait',
    className,
  ].filter(Boolean).join(' ')

  return (
    <svg
      className={combinedClassName}
      viewBox="0 0 96 96"
      role="img"
      aria-label={`${character.name}的角色圖片`}
    >
      <use
        href={
          `${characterPortraitSpriteUrl}#portrait-${character.portraitId}`
        }
      />
    </svg>
  )
}
