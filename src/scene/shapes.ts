import { mulberry32 } from './rng'

export const TREE_HEIGHT = 7.4
export const TREE_RADIUS = 2.55

export function treePoint(rand: () => number, i: number, total: number) {
  const t = i / Math.max(1, total - 1)
  const y = t * TREE_HEIGHT - TREE_HEIGHT * 0.42
  const layer = Math.floor(t * 9)
  const layerT = (t * 9) % 1
  const radius = TREE_RADIUS * (1 - t * 0.92) * (0.72 + 0.28 * Math.sin(layerT * Math.PI))
  const angle = t * Math.PI * 18 + rand() * Math.PI * 2
  const surface = rand() > 0.22
  const r = surface ? radius * (0.78 + rand() * 0.24) : radius * Math.sqrt(rand()) * 0.92
  return {
    x: Math.cos(angle) * r,
    y: y + (rand() - 0.5) * 0.1,
    z: Math.sin(angle) * r,
    layer,
  }
}

export function scatterPoint(rand: () => number) {
  const arm = Math.floor(rand() * 4)
  const radius = 1.6 + rand() * 11
  const angle = arm * (Math.PI / 2) + radius * 0.38 + (rand() - 0.5) * 0.7
  return {
    x: Math.cos(angle) * radius,
    y: (rand() - 0.5) * 5.4 + Math.sin(radius * 0.4) * 0.6,
    z: Math.sin(angle) * radius,
  }
}

export function heartPoint(rand: () => number) {
  const t = rand() * Math.PI * 2
  const hx = 16 * Math.sin(t) ** 3
  const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
  const shell = rand() > 0.3
  const fill = shell ? 0.9 + rand() * 0.1 : Math.pow(rand(), 0.62) * 0.88
  const scale = 0.275
  const depth = (rand() - 0.5) * (shell ? 1.35 : 2.15)
  return {
    x: hx * scale * fill,
    y: hy * scale * fill + 0.15,
    z: depth * (0.55 + fill * 0.45),
  }
}

export function photoNebulaPoint(rand: () => number, index: number) {
  const arm = index % 3
  const radius = 1.4 + rand() * 7.2
  const angle = arm * 2.15 + radius * 0.48 + (rand() - 0.5) * 0.9
  return {
    x: Math.cos(angle) * radius,
    y: (rand() - 0.5) * 3.4 + Math.sin(angle * 1.6) * 0.55,
    z: Math.sin(angle) * radius * 0.42 - 1.6,
  }
}

export function driftPoint(rand: () => number) {
  const angle = rand() * Math.PI * 2
  const radius = 6.8 + rand() * 4.0
  const front = rand() > 0.42
  return {
    x: Math.cos(angle) * radius,
    y: (rand() - 0.5) * 8.2,
    z: Math.sin(angle) * radius * 0.72 + (front ? 1.6 : -2.2),
  }
}

export function photoPerimeterPoint(rand: () => number) {
  const angle = rand() * Math.PI * 2
  const radius = 7.2 + rand() * 3.6
  return {
    x: Math.cos(angle) * radius,
    y: (rand() - 0.5) * 5.6,
    z: -2.8 - rand() * 2.8,
  }
}

export function voxelCells() {
  const cells: { x: number; y: number; z: number; snow: boolean }[] = []
  const layers = 11
  for (let ly = 0; ly < layers; ly++) {
    const t = ly / (layers - 1)
    const radius = Math.round(5.2 * (1 - t * 0.88))
    for (let x = -radius; x <= radius; x++) {
      for (let z = -radius; z <= radius; z++) {
        if (x * x + z * z > radius * radius + 0.4) continue
        if ((x + z + ly) % 2 === 0 && radius > 2 && Math.abs(x) + Math.abs(z) > radius) continue
        cells.push({
          x: x * 0.46,
          y: ly * 0.48 - 2.85,
          z: z * 0.46,
          snow: ly > 8 || ((x + z + ly) % 3 === 0 && x * x + z * z > (radius - 1.2) * (radius - 1.2)),
        })
      }
    }
  }
  return cells
}

export function ornamentSlots(count: number, seed: number) {
  const rand = mulberry32(seed)
  const slots: { x: number; y: number; z: number; scale: number }[] = []
  for (let i = 0; i < count; i++) {
    const t = 0.08 + (i / count) * 0.82
    const y = t * TREE_HEIGHT - TREE_HEIGHT * 0.42
    const radius = TREE_RADIUS * (1 - t * 0.9) + 0.08
    const angle = i * 2.399 + rand() * 0.4
    slots.push({
      x: Math.cos(angle) * radius,
      y,
      z: Math.sin(angle) * radius,
      scale: 0.12 + rand() * 0.1,
    })
  }
  return slots
}

export function giftSlots(count: number, seed: number) {
  const rand = mulberry32(seed)
  const slots: { x: number; y: number; z: number; scale: number; rot: number }[] = []
  const base = Math.floor(count * 0.42)
  for (let i = 0; i < count; i++) {
    if (i < base) {
      const angle = (i / base) * Math.PI * 2 + rand() * 0.2
      const radius = 2.3 + rand() * 1.5
      slots.push({
        x: Math.cos(angle) * radius,
        y: -3.15 + rand() * 0.12,
        z: Math.sin(angle) * radius,
        scale: 0.42 + rand() * 0.38,
        rot: rand() * Math.PI,
      })
    } else {
      const t = rand()
      const y = t * TREE_HEIGHT - TREE_HEIGHT * 0.38
      const radius = TREE_RADIUS * (1 - t * 0.75) + 0.7 + rand() * 1.1
      const angle = rand() * Math.PI * 2
      slots.push({
        x: Math.cos(angle) * radius,
        y,
        z: Math.sin(angle) * radius,
        scale: 0.22 + rand() * 0.28,
        rot: rand() * Math.PI,
      })
    }
  }
  return slots
}
