import {
  Assets,
  Rectangle,
  Texture,
} from 'pixi.js'
import characterPortraitSpriteUrl from '../../../assets/characters/characterPortraits.svg'
import {
  CHARACTER_PORTRAITS,
} from '../../../configs/character/characterPortraits.ts'
import type {
  CharacterPortraitId,
} from '../../../configs/character/characterPortraits.ts'

const CHARACTER_PORTRAIT_SIZE = 96

export type CharacterPortraitTextureMap = ReadonlyMap<
  CharacterPortraitId,
  Texture
>

export async function loadCharacterPortraitTextures(): Promise<
  Map<CharacterPortraitId, Texture>
> {
  const atlasTexture = await Assets.load<Texture>(
    characterPortraitSpriteUrl,
  )

  return new Map(
    CHARACTER_PORTRAITS.map(({ id }, index) => [
      id,
      new Texture({
        source: atlasTexture.source,
        frame: new Rectangle(
          index * CHARACTER_PORTRAIT_SIZE,
          0,
          CHARACTER_PORTRAIT_SIZE,
          CHARACTER_PORTRAIT_SIZE,
        ),
        label: `character-portrait-${id}`,
      }),
    ]),
  )
}

export function destroyCharacterPortraitTextures(
  textures: CharacterPortraitTextureMap,
): void {
  for (const texture of textures.values()) {
    texture.destroy(false)
  }
}
