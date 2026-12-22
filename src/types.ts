export type TreeMode = 'solid' | 'voxel' | 'particles'
export type GiftMode = 'tree' | 'always' | 'burst'
export type PaletteId = 'gold' | 'cyber' | 'aurora' | 'candy' | 'iridescent' | 'sparkle'
export type BackgroundId = 'default' | 'deep' | 'aurora' | 'warm' | 'snow' | 'wine' | 'custom'
export type MorphMode = 'assemble' | 'scatter' | 'photo' | 'heart'

export interface Palette {
  id: PaletteId
  label: string
  swatch: string
  foliage: string
  snow: string
  particle: string[]
  lights: string[]
  baubles: string[]
  cones: string[]
  gifts: string[]
  ribbons: string[]
  star: string
  glow: string
}

export interface PhotoItem {
  id: string
  src: string
  title: string
}

