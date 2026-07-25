export const CHARACTER_PORTRAITS = [
  {
    id: 'ember',
    displayName: '赤焰',
  },
  {
    id: 'tide',
    displayName: '潮汐',
  },
  {
    id: 'moss',
    displayName: '青苔',
  },
  {
    id: 'dawn',
    displayName: '晨光',
  },
  {
    id: 'violet',
    displayName: '紫晶',
  },
  {
    id: 'cobalt',
    displayName: '鈷藍',
  },
  {
    id: 'sand',
    displayName: '砂岩',
  },
  {
    id: 'rose',
    displayName: '薔薇',
  },
] as const

export type CharacterPortraitConfig =
  (typeof CHARACTER_PORTRAITS)[number]
export type CharacterPortraitId = CharacterPortraitConfig['id']
