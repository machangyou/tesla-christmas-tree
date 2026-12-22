import * as THREE from 'three'
import type { BackgroundId } from '../types'
import { mulberry32 } from './rng'

export function makeGlowTexture() {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.18, 'rgba(255,255,255,0.85)')
  g.addColorStop(0.42, 'rgba(255,255,255,0.22)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

export function makeStarTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, size, size)
  ctx.translate(size / 2, size / 2)
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 108 : 44
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 120)
  glow.addColorStop(0, 'rgba(255,255,255,1)')
  glow.addColorStop(0.45, 'rgba(255,244,210,0.95)')
  glow.addColorStop(1, 'rgba(255,220,140,0)')
  ctx.fillStyle = glow
  ctx.fill()
  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function paintSky(ctx: CanvasRenderingContext2D, w: number, h: number, top: string, bottom: string) {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, top)
  g.addColorStop(1, bottom)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

export function makeBackgroundTexture(kind: BackgroundId, custom?: HTMLImageElement | null) {
  const w = 1024
  const h = 1024
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  if (kind === 'custom' && custom) {
    const scale = Math.max(w / custom.width, h / custom.height)
    const dw = custom.width * scale
    const dh = custom.height * scale
    ctx.drawImage(custom, (w - dw) / 2, (h - dh) / 2, dw, dh)
    ctx.fillStyle = 'rgba(4,6,14,0.38)'
    ctx.fillRect(0, 0, w, h)
  } else if (kind === 'deep') {
    paintSky(ctx, w, h, '#02030a', '#071428')
  } else if (kind === 'aurora') {
    paintSky(ctx, w, h, '#031018', '#061820')
    const bands = [
      ['rgba(40,255,190,0.22)', 180],
      ['rgba(90,140,255,0.18)', 280],
      ['rgba(180,90,255,0.16)', 360],
    ] as const
    for (const [color, y] of bands) {
      const g = ctx.createLinearGradient(0, y, 0, y + 220)
      g.addColorStop(0, 'rgba(0,0,0,0)')
      g.addColorStop(0.5, color)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, y, w, 220)
    }
  } else if (kind === 'warm') {
    paintSky(ctx, w, h, '#1a0c08', '#3a1c10')
    const g = ctx.createRadialGradient(w * 0.5, h * 0.75, 20, w * 0.5, h * 0.75, 520)
    g.addColorStop(0, 'rgba(255,160,70,0.28)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  } else if (kind === 'snow') {
    paintSky(ctx, w, h, '#0b1424', '#1a2c44')
  } else if (kind === 'wine') {
    paintSky(ctx, w, h, '#14060c', '#3a1020')
    const g = ctx.createRadialGradient(w * 0.5, h * 0.6, 10, w * 0.5, h * 0.6, 480)
    g.addColorStop(0, 'rgba(180,40,70,0.22)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  } else {
    paintSky(ctx, w, h, '#03040a', '#070b16')
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function noiseDots(ctx: CanvasRenderingContext2D, rand: () => number, count: number, color: string, w: number, h: number) {
  ctx.fillStyle = color
  for (let i = 0; i < count; i++) {
    const s = 1 + rand() * 2.2
    ctx.globalAlpha = 0.25 + rand() * 0.7
    ctx.fillRect(rand() * w, rand() * h, s, s)
  }
  ctx.globalAlpha = 1
}

function drawPine(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, color: string) {
  ctx.fillStyle = color
  for (let i = 0; i < 4; i++) {
    const w = (70 - i * 12) * scale
    const top = y - (90 - i * 18) * scale
    ctx.beginPath()
    ctx.moveTo(x, top)
    ctx.lineTo(x - w, y - i * 22 * scale)
    ctx.lineTo(x + w, y - i * 22 * scale)
    ctx.closePath()
    ctx.fill()
  }
}

function drawScene(kind: number) {
  const size = 1024
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const rand = mulberry32(40 + kind * 17)

  if (kind === 0) {
    paintSky(ctx, size, size, '#06101c', '#16324a')
    for (let i = 0; i < 4; i++) {
      const g = ctx.createLinearGradient(0, 80 + i * 40, 0, 280 + i * 50)
      g.addColorStop(0, 'rgba(0,0,0,0)')
      g.addColorStop(0.5, i % 2 ? 'rgba(90,255,190,0.28)' : 'rgba(120,160,255,0.22)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 60 + i * 36, size, 220)
    }
    ctx.fillStyle = '#dfeaf8'
    ctx.fillRect(0, 720, size, 304)
    ctx.fillStyle = '#1a2430'
    ctx.fillRect(390, 560, 250, 180)
    ctx.fillStyle = '#3a2418'
    ctx.beginPath()
    ctx.moveTo(360, 570)
    ctx.lineTo(515, 470)
    ctx.lineTo(670, 570)
    ctx.fill()
    ctx.fillStyle = '#f0c36a'
    ctx.fillRect(490, 620, 42, 52)
    drawPine(ctx, 180, 760, 1.5, '#163828')
    drawPine(ctx, 860, 780, 1.7, '#122e22')
    noiseDots(ctx, rand, 180, '#ffffff', size, 700)
  } else if (kind === 1) {
    paintSky(ctx, size, size, '#1a0c08', '#3a1a10')
    for (let i = 0; i < 70; i++) {
      const x = rand() * size
      const y = rand() * size
      const r = 18 + rand() * 70
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      const warm = rand() > 0.4
      g.addColorStop(0, warm ? 'rgba(255,210,120,0.85)' : 'rgba(255,140,80,0.7)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (kind === 2) {
    paintSky(ctx, size, size, '#0a1424', '#1c3148')
    ctx.fillStyle = '#e8eef6'
    ctx.fillRect(0, 680, size, 344)
    ctx.fillStyle = '#243044'
    ctx.fillRect(0, 640, size, 50)
    for (let i = 0; i < 6; i++) {
      const x = 80 + i * 160
      ctx.fillStyle = '#2a3344'
      ctx.fillRect(x, 430, 18, 230)
      const glow = ctx.createRadialGradient(x + 9, 420, 4, x + 9, 420, 70)
      glow.addColorStop(0, 'rgba(255,220,140,0.95)')
      glow.addColorStop(1, 'rgba(255,180,80,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(x + 9, 420, 70, 0, Math.PI * 2)
      ctx.fill()
    }
    noiseDots(ctx, rand, 220, '#ffffff', size, 680)
  } else if (kind === 3) {
    paintSky(ctx, size, size, '#0b1220', '#1a2740')
    ctx.fillStyle = '#f4f0d8'
    ctx.beginPath()
    ctx.arc(760, 180, 70, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(220,230,255,0.35)'
    ctx.lineWidth = 18
    ctx.beginPath()
    ctx.arc(512, 540, 280, 0, Math.PI * 2)
    ctx.stroke()
    const glass = ctx.createRadialGradient(512, 500, 40, 512, 540, 280)
    glass.addColorStop(0, 'rgba(180,210,255,0.08)')
    glass.addColorStop(1, 'rgba(20,30,50,0.35)')
    ctx.fillStyle = glass
    ctx.beginPath()
    ctx.arc(512, 540, 270, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#eef4ff'
    ctx.fillRect(300, 700, 424, 40)
    drawPine(ctx, 512, 700, 1.3, '#1d4a34')
    noiseDots(ctx, rand, 160, '#ffe7a8', size, size)
  } else if (kind === 4) {
    paintSky(ctx, size, size, '#070814', '#1a1030')
    const bursts = [
      [280, 280, '#ff8ab8'],
      [720, 240, '#ffd27a'],
      [520, 420, '#9ad7ff'],
    ] as const
    for (const [x, y, color] of bursts) {
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2
        const len = 70 + rand() * 90
        ctx.strokeStyle = color
        ctx.globalAlpha = 0.75
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
    noiseDots(ctx, rand, 120, '#ffffff', size, size)
  } else {
    paintSky(ctx, size, size, '#0c1410', '#1a2a22')
    ctx.strokeStyle = '#1f4a32'
    ctx.lineWidth = 18
    ctx.beginPath()
    ctx.moveTo(80, 820)
    ctx.quadraticCurveTo(300, 420, 520, 260)
    ctx.quadraticCurveTo(760, 140, 980, 220)
    ctx.stroke()
    for (let i = 0; i < 28; i++) {
      const x = 120 + i * 30
      const y = 700 - i * 16 + Math.sin(i) * 30
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 22)
      glow.addColorStop(0, 'rgba(255,230,150,0.95)')
      glow.addColorStop(1, 'rgba(255,180,60,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(x, y, 22, 0, Math.PI * 2)
      ctx.fill()
    }
    noiseDots(ctx, rand, 90, '#d8ffe8', size, size)
  }

  return canvas
}

export function makeSamplePhotos() {
  const titles = ['极光木屋', '暖金灯火', '雪夜街灯', '月光雪球', '午夜烟火', '灯串松枝']
  return titles.map((title, i) => ({
    id: `sample-${i}`,
    title,
    src: drawScene(i).toDataURL('image/jpeg', 0.9),
  }))
}

export function makePolaroidTexture(image: HTMLImageElement, title: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1280
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#faf7f2'
  ctx.fillRect(0, 0, 1024, 1280)
  ctx.strokeStyle = 'rgba(90, 74, 52, 0.18)'
  ctx.lineWidth = 4
  ctx.strokeRect(18, 18, 988, 1244)

  const pad = 56
  const photoH = 980
  ctx.fillStyle = '#16120e'
  ctx.fillRect(pad, pad, 1024 - pad * 2, photoH)
  const iw = image.naturalWidth || image.width || 1
  const ih = image.naturalHeight || image.height || 1
  const scale = Math.max((1024 - pad * 2) / iw, photoH / ih)
  const dw = iw * scale
  const dh = ih * scale
  ctx.save()
  ctx.beginPath()
  ctx.rect(pad, pad, 1024 - pad * 2, photoH)
  ctx.clip()
  ctx.drawImage(image, pad + (1024 - pad * 2 - dw) / 2, pad + (photoH - dh) / 2, dw, dh)
  ctx.restore()
  ctx.strokeStyle = 'rgba(40, 32, 24, 0.22)'
  ctx.lineWidth = 3
  ctx.strokeRect(pad, pad, 1024 - pad * 2, photoH)

  ctx.fillStyle = '#3d3428'
  ctx.font = '48px Georgia, "Songti SC", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(title.slice(0, 16), 512, 1158)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image load failed'))
    img.src = src
  })
}
