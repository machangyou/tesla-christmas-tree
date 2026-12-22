import * as THREE from 'three'
import type { BackgroundId } from '../types'

export function makeGlowTexture() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.7)')
  g.addColorStop(0.55, 'rgba(255,255,255,0.18)')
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

function drawFestiveCard(kind: number, title: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 640
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#f7f1e4'
  ctx.fillRect(0, 0, 512, 640)
  ctx.fillStyle = '#111318'
  ctx.fillRect(28, 28, 456, 500)

  if (kind === 0) {
    const sky = ctx.createLinearGradient(0, 28, 0, 528)
    sky.addColorStop(0, '#071428')
    sky.addColorStop(1, '#12304a')
    ctx.fillStyle = sky
    ctx.fillRect(28, 28, 456, 500)
    ctx.fillStyle = '#1f6a45'
    ctx.beginPath()
    ctx.moveTo(256, 90)
    ctx.lineTo(150, 430)
    ctx.lineTo(362, 430)
    ctx.fill()
    ctx.fillStyle = '#f4e7c5'
    ctx.beginPath()
    ctx.arc(256, 86, 16, 0, Math.PI * 2)
    ctx.fill()
  } else if (kind === 1) {
    ctx.fillStyle = '#102033'
    ctx.fillRect(28, 28, 456, 500)
    ctx.fillStyle = '#f4f7ff'
    ctx.beginPath()
    ctx.arc(256, 250, 70, 0, Math.PI * 2)
    ctx.arc(256, 150, 48, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#d64545'
    ctx.fillRect(214, 188, 84, 16)
  } else if (kind === 2) {
    ctx.fillStyle = '#1a1028'
    ctx.fillRect(28, 28, 456, 500)
    ctx.fillStyle = '#7b5cff'
    ctx.fillRect(150, 220, 210, 180)
    ctx.fillStyle = '#f4f7ff'
    ctx.fillRect(244, 220, 22, 180)
    ctx.fillRect(150, 292, 210, 22)
  } else if (kind === 3) {
    const sky = ctx.createLinearGradient(0, 28, 0, 528)
    sky.addColorStop(0, '#081018')
    sky.addColorStop(1, '#1a3040')
    ctx.fillStyle = sky
    ctx.fillRect(28, 28, 456, 500)
    ctx.fillStyle = 'rgba(80,255,200,0.35)'
    ctx.beginPath()
    ctx.ellipse(256, 180, 180, 50, 0.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e8fff6'
    for (let i = 0; i < 40; i++) {
      ctx.fillRect(40 + ((i * 47) % 430), 50 + ((i * 29) % 200), 2, 2)
    }
  } else if (kind === 4) {
    ctx.fillStyle = '#2a1014'
    ctx.fillRect(28, 28, 456, 500)
    ctx.fillStyle = '#f0d9a0'
    ctx.beginPath()
    ctx.arc(256, 260, 90, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#c0392b'
    ctx.fillRect(246, 150, 20, 50)
  } else {
    ctx.fillStyle = '#101820'
    ctx.fillRect(28, 28, 456, 500)
    ctx.strokeStyle = '#f4f7ff'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(256, 120)
    ctx.lineTo(256, 420)
    ctx.moveTo(140, 270)
    ctx.lineTo(372, 270)
    ctx.moveTo(176, 180)
    ctx.lineTo(336, 360)
    ctx.moveTo(336, 180)
    ctx.lineTo(176, 360)
    ctx.stroke()
  }

  ctx.fillStyle = '#3a3328'
  ctx.font = '28px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillText(title, 256, 580)
  return canvas
}

export function makeSamplePhotos() {
  const titles = ['冬夜松影', '雪人微笑', '礼物心愿', '极光来信', '暖金铃铛', '初雪星芒']
  return titles.map((title, i) => ({
    id: `sample-${i}`,
    title,
    src: drawFestiveCard(i, title).toDataURL('image/jpeg', 0.86),
  }))
}

export function makePolaroidTexture(image: HTMLImageElement, title: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 640
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#f6f1e6'
  ctx.fillRect(0, 0, 512, 640)
  const pad = 28
  const photoH = 500
  ctx.fillStyle = '#111'
  ctx.fillRect(pad, pad, 512 - pad * 2, photoH)
  const iw = image.width || 1
  const ih = image.height || 1
  const scale = Math.max((512 - pad * 2) / iw, photoH / ih)
  const dw = iw * scale
  const dh = ih * scale
  ctx.save()
  ctx.beginPath()
  ctx.rect(pad, pad, 512 - pad * 2, photoH)
  ctx.clip()
  ctx.drawImage(image, pad + (512 - pad * 2 - dw) / 2, pad + (photoH - dh) / 2, dw, dh)
  ctx.restore()
  ctx.fillStyle = '#3a3328'
  ctx.font = '26px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillText(title.slice(0, 16), 256, 580)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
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
