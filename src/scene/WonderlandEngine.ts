import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { PALETTES } from '../palettes'
import type { BackgroundId, GiftMode, MorphMode, Palette, PaletteId, PhotoItem, TreeMode } from '../types'
import { clamp, lerp, mulberry32 } from './rng'
import {
  TREE_HEIGHT,
  driftPoint,
  giftSlots,
  heartPoint,
  ornamentSlots,
  photoNebulaPoint,
  photoPerimeterPoint,
  scatterPoint,
  treePoint,
  voxelCells,
} from './shapes'
import {
  loadImage,
  makeBackgroundTexture,
  makeGlowTexture,
  makePolaroidTexture,
  makeStarTexture,
} from './textures'

const PARTICLE_COUNT = 11000
const SNOW_COUNT = 1600
const STAR_COUNT = 900
const BAUBLE_COUNT = 86
const CONE_COUNT = 42
const SNOWBALL_COUNT = 36
const GIFT_COUNT = 46
const LIGHT_COUNT = 240
const HEART_COLORS = ['#ff7aa8', '#f497b6', '#ffb8cb', '#ffdca8', '#fff4e6']

type MorphBuffers = {
  assemble: Float32Array
  scatter: Float32Array
  heart: Float32Array
  photo: Float32Array
}

export class WonderlandEngine {
  readonly canvas: HTMLCanvasElement
  private renderer: THREE.WebGLRenderer
  private composer: EffectComposer
  private bloom: UnrealBloomPass
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private clock = new THREE.Clock()
  private root = new THREE.Group()
  private treeGroup = new THREE.Group()
  private voxelMesh: THREE.InstancedMesh
  private pineGroup = new THREE.Group()
  private particles: THREE.Points
  private particleMat: THREE.ShaderMaterial
  private snow: THREE.Points
  private stars: THREE.Points
  private baubles: THREE.InstancedMesh
  private cones: THREE.InstancedMesh
  private snowballs: THREE.InstancedMesh
  private lights: THREE.Points
  private gifts: THREE.Group[] = []
  private photos: THREE.Group = new THREE.Group()
  private starMesh: THREE.Mesh
  private starGlow: THREE.Sprite
  private bgSphere: THREE.Mesh
  private glowTex: THREE.Texture
  private starTex: THREE.Texture
  private dummy = new THREE.Object3D()
  private raf = 0
  private disposed = false

  private treeMode: TreeMode = 'solid'
  private giftMode: GiftMode = 'tree'
  private palette: Palette = PALETTES.cyber
  private morph: MorphMode = 'assemble'
  private background: BackgroundId = 'default'
  private customBg: string | null = null

  private particlePos: Float32Array
  private particleMorph: MorphBuffers
  private baubleMorph: MorphBuffers
  private coneMorph: MorphBuffers
  private snowballMorph: MorphBuffers
  private giftMorph: MorphBuffers
  private lightMorph: MorphBuffers
  private raycaster = new THREE.Raycaster()
  private pointerNdc = new THREE.Vector2()
  private photoFocus = 0
  private photoFocusTarget = 0
  private photoHold = 0
  private clickStart = { x: 0, y: 0 }

  private rotY = 0.35
  private rotX = 0.08
  private targetRotY = 0.35
  private targetRotX = 0.08
  private zoom = 11.2
  private targetZoom = 11.2
  private autoRotate = true
  private dragging = false
  private lastPointer = { x: 0, y: 0 }
  private pinchStart = 0
  private pinchZoom = 11.2
  private pointers = new Map<number, { x: number; y: number }>()
  private morphBlend = 1
  private heartBeat = 0

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    this.renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.18

    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 80)
    this.camera.position.set(0, 0.4, this.zoom)
    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.42, 0.38, 0.28)
    this.composer.addPass(this.bloom)

    this.glowTex = makeGlowTexture()
    this.starTex = makeStarTexture()

    this.scene.fog = new THREE.FogExp2(0x05070f, 0.018)
    this.scene.add(new THREE.AmbientLight(0x8aa0c8, 0.45))
    const key = new THREE.DirectionalLight(0xffffff, 1.15)
    key.position.set(4, 8, 6)
    this.scene.add(key)
    const rim = new THREE.PointLight(0x88ccff, 18, 24)
    rim.position.set(0, 3.5, 0)
    this.scene.add(rim)

    this.bgSphere = new THREE.Mesh(
      new THREE.SphereGeometry(40, 32, 24),
      new THREE.MeshBasicMaterial({ map: makeBackgroundTexture('default'), side: THREE.BackSide, depthWrite: false }),
    )
    this.scene.add(this.bgSphere)

    this.stars = this.makeStars()
    this.scene.add(this.stars)
    this.snow = this.makeSnow()
    this.scene.add(this.snow)

    this.scene.add(this.root)
    this.root.add(this.treeGroup)
    this.buildPine()
    this.voxelMesh = this.buildVoxels()
    this.treeGroup.add(this.voxelMesh)

    this.particleMorph = this.buildParticleMorphs()
    this.particlePos = this.particleMorph.assemble.slice()
    const particleGeo = new THREE.BufferGeometry()
    particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePos, 3))
    particleGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(PARTICLE_COUNT * 3), 3))
    particleGeo.setAttribute('size', new THREE.BufferAttribute(new Float32Array(PARTICLE_COUNT), 1))
    this.particleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      uniforms: {
        uMap: { value: this.glowTex },
        uTime: { value: 0 },
        uGain: { value: 1.05 },
        uPointScale: { value: 460 },
      },
      vertexShader: `
        attribute float size;
        varying vec3 vColor;
        uniform float uTime;
        uniform float uPointScale;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float twinkle = 0.82 + 0.18 * sin(uTime * 2.6 + position.x * 7.0 + position.y * 4.0);
          gl_PointSize = size * twinkle * (uPointScale / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uGain;
        varying vec3 vColor;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float alpha = smoothstep(0.02, 0.55, tex.a);
          gl_FragColor = vec4(vColor * uGain, alpha * tex.a);
        }
      `,
    })
    this.particles = new THREE.Points(particleGeo, this.particleMat)
    this.root.add(this.particles)

    this.baubleMorph = this.buildOrnamentMorphs(BAUBLE_COUNT, 11)
    this.coneMorph = this.buildOrnamentMorphs(CONE_COUNT, 29)
    this.snowballMorph = this.buildOrnamentMorphs(SNOWBALL_COUNT, 53)
    this.giftMorph = this.buildGiftMorphs()
    this.lightMorph = this.buildLightMorphs()

    this.baubles = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshStandardMaterial({ metalness: 0.85, roughness: 0.18, vertexColors: false }),
      BAUBLE_COUNT,
    )
    this.baubles.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BAUBLE_COUNT * 3), 3)
    this.cones = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.7, 1.6, 8),
      new THREE.MeshStandardMaterial({ metalness: 0.35, roughness: 0.4 }),
      CONE_COUNT,
    )
    this.cones.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CONE_COUNT * 3), 3)
    this.snowballs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#f4f7ff', roughness: 0.42, metalness: 0.08 }),
      SNOWBALL_COUNT,
    )
    this.seedInstanced(this.baubles, this.baubleMorph.assemble, BAUBLE_COUNT, 0.16)
    this.seedInstanced(this.cones, this.coneMorph.assemble, CONE_COUNT, 0.18)
    this.seedInstanced(this.snowballs, this.snowballMorph.assemble, SNOWBALL_COUNT, 0.13)
    this.root.add(this.baubles, this.cones, this.snowballs)

    this.lights = this.makeLights()
    this.root.add(this.lights)

    this.buildGifts()
    this.root.add(this.photos)

    const starShape = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.38 : 0.16
      const a = -Math.PI / 2 + (i * Math.PI) / 5
      const x = Math.cos(a) * r
      const y = Math.sin(a) * r
      if (i === 0) starShape.moveTo(x, y)
      else starShape.lineTo(x, y)
    }
    starShape.closePath()
    this.starMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(starShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 1 }),
      new THREE.MeshStandardMaterial({
        color: this.palette.star,
        emissive: this.palette.glow,
        emissiveIntensity: 1.4,
        metalness: 0.6,
        roughness: 0.2,
      }),
    )
    this.starMesh.position.set(0, TREE_HEIGHT * 0.58 + 0.15, 0)
    this.starGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.starTex,
        color: this.palette.star,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.starGlow.scale.set(1.35, 1.35, 1)
    this.starGlow.position.copy(this.starMesh.position)
    this.treeGroup.add(this.starMesh, this.starGlow)

    this.applyPalette(PALETTES.cyber)
    this.applyTreeMode('solid')
    this.bindInput()
    this.resize()
  }

  start() {
    this.clock.start()
    const loop = () => {
      if (this.disposed) return
      this.raf = requestAnimationFrame(loop)
      this.tick()
    }
    loop()
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.unbindInput()
    this.renderer.dispose()
    this.glowTex.dispose()
    this.starTex.dispose()
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    this.camera.aspect = w / Math.max(1, h)
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
    this.composer.setSize(w, h)
    this.bloom.setSize(w, h)
  }

  setTreeMode(mode: TreeMode) {
    this.treeMode = mode
    this.applyTreeMode(mode)
  }

  setGiftMode(mode: GiftMode) {
    this.giftMode = mode
  }

  setPalette(id: PaletteId) {
    this.palette = PALETTES[id]
    this.applyPalette(this.palette)
  }

  setMorph(mode: MorphMode) {
    this.morph = mode
    this.morphBlend = 0
    this.photoHold = 0
    this.refreshParticleSize()
    this.applyMorphColors()
    if (mode === 'heart' || mode === 'photo') {
      this.targetRotY = 0
      this.targetRotX = 0.02
    }
  }

  focusPhoto(index: number) {
    const count = this.photos.children.length
    if (!count) return
    this.photoFocusTarget = ((index % count) + count) % count
    this.photoHold = 4.5
  }

  setBackground(id: BackgroundId, custom?: string | null) {
    this.background = id
    if (custom !== undefined) this.customBg = custom
    void this.refreshBackground()
  }

  rotateBy(dx: number, dy = 0) {
    this.targetRotY += dx
    this.targetRotX = clamp(this.targetRotX + dy, -0.45, 0.55)
    this.autoRotate = false
  }

  zoomBy(delta: number) {
    this.targetZoom = clamp(this.targetZoom + delta, 6.2, 18)
  }

  resetView() {
    this.targetZoom = 11.2
    this.targetRotX = 0.08
    this.autoRotate = true
  }

  async setPhotos(items: PhotoItem[]) {
    while (this.photos.children.length) {
      const child = this.photos.children[0]
      this.photos.remove(child)
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        if (mesh.geometry) mesh.geometry.dispose()
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose())
        else mat?.dispose()
      })
    }
    const shown = items.slice(0, 12)
    for (let i = 0; i < shown.length; i++) {
      const item = shown[i]
      try {
        const img = await loadImage(item.src)
        const tex = makePolaroidTexture(img, item.title)
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(1.28, 1.6),
          new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }),
        )
        mesh.userData.photoIndex = i
        const group = new THREE.Group()
        group.add(mesh)
        group.userData.photoIndex = i
        this.photos.add(group)
      } catch {
        // skip broken images
      }
    }
  }

  private seedInstanced(mesh: THREE.InstancedMesh, positions: Float32Array, count: number, scale: number) {
    for (let i = 0; i < count; i++) {
      this.dummy.position.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2])
      this.dummy.rotation.set(0, 0, 0)
      this.dummy.scale.setScalar(scale)
      this.dummy.updateMatrix()
      mesh.setMatrixAt(i, this.dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }

  private applyTreeMode(mode: TreeMode) {
    this.pineGroup.visible = mode === 'solid'
    this.voxelMesh.visible = mode === 'voxel'
    this.starMesh.visible = mode !== 'particles'
    this.starGlow.visible = true
    this.refreshParticleSize()
  }

  private refreshParticleSize() {
    const sizeAttr = this.particles.geometry.getAttribute('size') as THREE.BufferAttribute
    const rand = mulberry32(91)
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      if (this.morph === 'heart') {
        const sparkle = rand() < 0.15
        sizeAttr.setX(i, sparkle ? 0.15 + rand() * 0.04 : 0.078 + rand() * 0.024)
      } else if (this.morph === 'photo') {
        sizeAttr.setX(i, 0.042 + rand() * 0.024)
      } else if (this.morph === 'scatter') {
        sizeAttr.setX(i, 0.055)
      } else {
        const base = this.treeMode === 'particles' ? 0.09 : this.treeMode === 'voxel' ? 0.028 : 0.062
        sizeAttr.setX(i, base)
      }
    }
    sizeAttr.needsUpdate = true
  }

  private applyMorphColors() {
    const colorAttr = this.particles.geometry.getAttribute('color') as THREE.BufferAttribute
    const rand = mulberry32(this.morph === 'heart' ? 17 : 42)
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const hex =
        this.morph === 'heart'
          ? HEART_COLORS[Math.floor(rand() * HEART_COLORS.length)]
          : this.morph === 'photo'
            ? ['#d7e7ff', '#ffffff', '#f4d7ea', '#c9ddff'][Math.floor(rand() * 4)]
            : this.palette.particle[Math.floor(rand() * this.palette.particle.length)]
      const c = new THREE.Color(hex)
      colorAttr.setXYZ(i, c.r, c.g, c.b)
    }
    colorAttr.needsUpdate = true
    this.particleMat.uniforms.uGain.value = this.morph === 'heart' ? 1.12 : this.morph === 'photo' ? 0.86 : 1.05
    this.particleMat.uniforms.uPointScale.value = this.morph === 'heart' ? 560 : 460

    const lightColors = this.lights.geometry.getAttribute('color') as THREE.BufferAttribute
    for (let i = 0; i < LIGHT_COUNT; i++) {
      const hex =
        this.morph === 'heart'
          ? HEART_COLORS[i % HEART_COLORS.length]
          : this.palette.lights[i % this.palette.lights.length]
      const c = new THREE.Color(hex)
      lightColors.setXYZ(i, c.r, c.g, c.b)
    }
    lightColors.needsUpdate = true
  }

  private applyPalette(palette: Palette) {
    const foliage = new THREE.Color(palette.foliage)
    this.pineGroup.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.isMesh && mesh.material && (mesh.material as THREE.MeshStandardMaterial).userData?.foliage) {
        ;(mesh.material as THREE.MeshStandardMaterial).color.copy(foliage)
      }
    })
    this.applyMorphColors()

    const baubleColors = palette.baubles.map((c) => new THREE.Color(c))
    for (let i = 0; i < BAUBLE_COUNT; i++) this.baubles.setColorAt(i, baubleColors[i % baubleColors.length])
    if (this.baubles.instanceColor) this.baubles.instanceColor.needsUpdate = true

    const coneColors = palette.cones.map((c) => new THREE.Color(c))
    for (let i = 0; i < CONE_COUNT; i++) this.cones.setColorAt(i, coneColors[i % coneColors.length])
    if (this.cones.instanceColor) this.cones.instanceColor.needsUpdate = true

    const lightColors = this.lights.geometry.getAttribute('color') as THREE.BufferAttribute
    for (let i = 0; i < LIGHT_COUNT; i++) {
      const c = new THREE.Color(palette.lights[i % palette.lights.length])
      lightColors.setXYZ(i, c.r, c.g, c.b)
    }
    lightColors.needsUpdate = true

    this.gifts.forEach((gift, i) => {
      const box = gift.children[0] as THREE.Mesh
      const ribbon = gift.children[1] as THREE.Mesh
      const bow = gift.children[2] as THREE.Mesh
      const ribbon2 = gift.children[3] as THREE.Mesh
      ;(box.material as THREE.MeshStandardMaterial).color.set(palette.gifts[i % palette.gifts.length])
      const ribbonColor = palette.ribbons[i % palette.ribbons.length]
      ;(ribbon.material as THREE.MeshStandardMaterial).color.set(ribbonColor)
      ;(bow.material as THREE.MeshStandardMaterial).color.set(ribbonColor)
      ;(ribbon2.material as THREE.MeshStandardMaterial).color.set(ribbonColor)
    })

    const starMat = this.starMesh.material as THREE.MeshStandardMaterial
    starMat.color.set(palette.star)
    starMat.emissive.set(palette.glow)
    ;(this.starGlow.material as THREE.SpriteMaterial).color.set(palette.star)

    const voxelMat = this.voxelMesh.material as THREE.MeshStandardMaterial
    voxelMat.color.set(palette.foliage)
    voxelMat.emissive.set(palette.glow)
    voxelMat.emissiveIntensity = 0.28
    const snow = new THREE.Color(palette.snow)
    const cells = voxelCells()
    for (let i = 0; i < cells.length; i++) {
      const tint = cells[i].snow
        ? snow
        : foliage.clone().lerp(new THREE.Color(palette.lights[i % palette.lights.length]), 0.28 + (i % 5) * 0.08)
      this.voxelMesh.setColorAt(i, tint)
    }
    if (this.voxelMesh.instanceColor) this.voxelMesh.instanceColor.needsUpdate = true
  }

  private async refreshBackground() {
    const mat = this.bgSphere.material as THREE.MeshBasicMaterial
    mat.map?.dispose()
    if (this.background === 'custom' && this.customBg) {
      try {
        const img = await loadImage(this.customBg)
        mat.map = makeBackgroundTexture('custom', img)
      } catch {
        mat.map = makeBackgroundTexture('default')
      }
    } else {
      mat.map = makeBackgroundTexture(this.background === 'custom' ? 'default' : this.background)
    }
    mat.needsUpdate = true
    const fogColor =
      this.background === 'warm' ? 0x1a0c08 : this.background === 'wine' ? 0x14060c : this.background === 'snow' ? 0x0b1424 : 0x05070f
    this.scene.fog = new THREE.FogExp2(fogColor, 0.018)
    this.renderer.setClearColor(fogColor, 1)
  }

  private buildPine() {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.28, 1.1, 10),
      new THREE.MeshStandardMaterial({ color: '#4a2e1c', roughness: 0.9 }),
    )
    trunk.position.y = -3.35
    this.pineGroup.add(trunk)

    const layers = 9
    for (let i = 0; i < layers; i++) {
      const t = i / (layers - 1)
      const radius = 2.35 * (1 - t * 0.84)
      const height = 1.55 - t * 0.4
      const mat = new THREE.MeshStandardMaterial({
        color: this.palette.foliage,
        roughness: 0.68,
        metalness: 0.08,
        emissive: this.palette.foliage,
        emissiveIntensity: 0.18,
        flatShading: true,
      })
      mat.userData.foliage = true
      const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 18), mat)
      cone.position.y = -2.62 + i * 0.68
      this.pineGroup.add(cone)
    }
    this.treeGroup.add(this.pineGroup)
  }

  private buildVoxels() {
    const cells = voxelCells()
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.4, 0.4, 0.4),
      new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.18, emissiveIntensity: 0.35 }),
      cells.length,
    )
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cells.length * 3), 3)
    cells.forEach((cell, i) => {
      this.dummy.position.set(cell.x, cell.y, cell.z)
      this.dummy.rotation.set(0, 0, 0)
      this.dummy.scale.setScalar(0.78)
      this.dummy.updateMatrix()
      mesh.setMatrixAt(i, this.dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.visible = false
    return mesh
  }

  private buildParticleMorphs(): MorphBuffers {
    const assemble = new Float32Array(PARTICLE_COUNT * 3)
    const scatter = new Float32Array(PARTICLE_COUNT * 3)
    const heart = new Float32Array(PARTICLE_COUNT * 3)
    const photo = new Float32Array(PARTICLE_COUNT * 3)
    const rand = mulberry32(7)
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const t = treePoint(rand, i, PARTICLE_COUNT)
      assemble.set([t.x, t.y, t.z], i * 3)
      const s = scatterPoint(rand)
      scatter.set([s.x, s.y, s.z], i * 3)
      const h = heartPoint(rand)
      heart.set([h.x, h.y, h.z], i * 3)
      const p = photoNebulaPoint(rand, i)
      photo.set([p.x, p.y, p.z], i * 3)
    }
    return { assemble, scatter, heart, photo }
  }

  private buildOrnamentMorphs(count: number, seed: number): MorphBuffers {
    const assemble = new Float32Array(count * 3)
    const scatter = new Float32Array(count * 3)
    const heart = new Float32Array(count * 3)
    const photo = new Float32Array(count * 3)
    const slots = ornamentSlots(count, seed)
    const rand = mulberry32(seed + 99)
    slots.forEach((slot, i) => {
      assemble.set([slot.x, slot.y, slot.z], i * 3)
      const s = scatterPoint(rand)
      scatter.set([s.x * 0.7, s.y, s.z * 0.7], i * 3)
      const h = driftPoint(rand)
      heart.set([h.x, h.y, h.z], i * 3)
      const p = photoPerimeterPoint(rand)
      photo.set([p.x, p.y, p.z], i * 3)
    })
    return { assemble, scatter, heart, photo }
  }

  private buildGiftMorphs(): MorphBuffers {
    const assemble = new Float32Array(GIFT_COUNT * 3)
    const scatter = new Float32Array(GIFT_COUNT * 3)
    const heart = new Float32Array(GIFT_COUNT * 3)
    const photo = new Float32Array(GIFT_COUNT * 3)
    const slots = giftSlots(GIFT_COUNT, 5)
    const rand = mulberry32(77)
    slots.forEach((slot, i) => {
      assemble.set([slot.x, slot.y, slot.z], i * 3)
      const s = scatterPoint(rand)
      scatter.set([s.x * 0.62, s.y * 0.8, s.z * 0.62], i * 3)
      const h = driftPoint(rand)
      heart.set([h.x, h.y, h.z], i * 3)
      const p = photoPerimeterPoint(rand)
      photo.set([p.x, p.y, p.z], i * 3)
    })
    return { assemble, scatter, heart, photo }
  }

  private buildLightMorphs(): MorphBuffers {
    const assemble = new Float32Array(LIGHT_COUNT * 3)
    const scatter = new Float32Array(LIGHT_COUNT * 3)
    const heart = new Float32Array(LIGHT_COUNT * 3)
    const photo = new Float32Array(LIGHT_COUNT * 3)
    const rand = mulberry32(3)
    for (let i = 0; i < LIGHT_COUNT; i++) {
      const t = i / LIGHT_COUNT
      const y = t * TREE_HEIGHT - TREE_HEIGHT * 0.42
      const radius = 2.35 * (1 - t * 0.9) + 0.05
      const angle = t * Math.PI * 14
      assemble.set([Math.cos(angle) * radius, y, Math.sin(angle) * radius], i * 3)
      const s = scatterPoint(rand)
      scatter.set([s.x, s.y, s.z], i * 3)
      const h = heartPoint(rand)
      heart.set([h.x * 1.02, h.y * 1.02, h.z], i * 3)
      const p = photoNebulaPoint(rand, i)
      photo.set([p.x, p.y, p.z], i * 3)
    }
    return { assemble, scatter, heart, photo }
  }

  private makeStars() {
    const pos = new Float32Array(STAR_COUNT * 3)
    const rand = mulberry32(21)
    for (let i = 0; i < STAR_COUNT; i++) {
      const r = 18 + rand() * 18
      const theta = rand() * Math.PI * 2
      const phi = Math.acos(2 * rand() - 1)
      pos.set([r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)], i * 3)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.08,
        map: this.glowTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
  }

  private makeSnow() {
    const pos = new Float32Array(SNOW_COUNT * 3)
    const rand = mulberry32(13)
    for (let i = 0; i < SNOW_COUNT; i++) {
      pos.set([(rand() - 0.5) * 28, rand() * 16 - 6, (rand() - 0.5) * 28], i * 3)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xeaf4ff,
        size: 0.07,
        map: this.glowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      }),
    )
  }

  private makeLights() {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(this.lightMorph.assemble.slice(), 3))
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(LIGHT_COUNT * 3), 3))
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.12,
        map: this.glowTex,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
  }

  private buildGifts() {
    const slots = giftSlots(GIFT_COUNT, 5)
    for (let i = 0; i < GIFT_COUNT; i++) {
      const group = new THREE.Group()
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1, 0.82, 1),
        new THREE.MeshStandardMaterial({ color: '#7a4dff', roughness: 0.35, metalness: 0.18 }),
      )
      const ribbon = new THREE.Mesh(
        new THREE.BoxGeometry(1.04, 0.86, 0.16),
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, metalness: 0.25 }),
      )
      const ribbon2 = ribbon.clone()
      ribbon2.rotation.y = Math.PI / 2
      const bow = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.045, 8, 16),
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.28, metalness: 0.3 }),
      )
      bow.position.y = 0.48
      bow.rotation.x = Math.PI / 2
      group.add(box, ribbon, bow)
      group.add(ribbon2)
      group.scale.setScalar(slots[i].scale)
      group.rotation.y = slots[i].rot
      group.position.set(slots[i].x, slots[i].y, slots[i].z)
      group.userData.scale = slots[i].scale
      this.gifts.push(group)
      this.root.add(group)
    }
  }

  private morphTarget(buf: MorphBuffers) {
    if (this.morph === 'scatter') return buf.scatter
    if (this.morph === 'heart') return buf.heart
    if (this.morph === 'photo') return buf.photo
    return buf.assemble
  }

  private giftsVisible() {
    if (this.morph === 'heart' || this.morph === 'photo') return true
    if (this.giftMode === 'always') return true
    if (this.giftMode === 'burst') return this.morph === 'scatter'
    return this.morph === 'assemble' || this.morph === 'scatter'
  }

  private tick() {
    const dt = Math.min(0.033, this.clock.getDelta())
    const t = this.clock.elapsedTime
    this.particleMat.uniforms.uTime.value = t
    this.heartBeat = this.morph === 'heart' ? 1 + Math.sin(t * 2.4) * 0.025 : 1

    if (this.morph === 'heart' || this.morph === 'photo') {
      if (!this.dragging) {
        this.targetRotY = lerp(this.targetRotY, 0, 1 - Math.exp(-dt * 1.6))
        this.targetRotX = lerp(this.targetRotX, 0.02, 1 - Math.exp(-dt * 1.6))
      }
    } else if (this.autoRotate && !this.dragging) {
      this.targetRotY += dt * 0.12
    }
    this.rotY = lerp(this.rotY, this.targetRotY, 1 - Math.exp(-dt * 6))
    this.rotX = lerp(this.rotX, this.targetRotX, 1 - Math.exp(-dt * 6))
    this.zoom = lerp(this.zoom, this.targetZoom, 1 - Math.exp(-dt * 6))
    this.root.rotation.y = this.rotY
    this.root.rotation.x = this.rotX
    this.camera.position.set(0, 0.35, this.zoom)
    this.camera.lookAt(0, 0.2, 0)

    this.morphBlend = Math.min(1, this.morphBlend + dt * 1.35)
    const k = 1 - Math.exp(-dt * 5.2)
    this.lerpPoints(this.particles.geometry, this.particlePos, this.morphTarget(this.particleMorph), k, this.heartBeat)
    this.lerpPoints(
      this.lights.geometry,
      this.lights.geometry.getAttribute('position').array as Float32Array,
      this.morphTarget(this.lightMorph),
      k,
      this.heartBeat,
    )

    this.updateInstanced(this.baubles, this.baubleMorph, BAUBLE_COUNT, k, 0.16)
    this.updateInstanced(this.cones, this.coneMorph, CONE_COUNT, k, 0.18)
    this.updateInstanced(this.snowballs, this.snowballMorph, SNOWBALL_COUNT, k, 0.13)

    const showGifts = this.giftsVisible()
    const giftTarget = this.morphTarget(this.giftMorph)
    this.gifts.forEach((gift, i) => {
      gift.visible = showGifts
      const ix = i * 3
      gift.position.x = lerp(gift.position.x, giftTarget[ix] * this.heartBeat, k)
      gift.position.y = lerp(gift.position.y, giftTarget[ix + 1] * this.heartBeat, k)
      gift.position.z = lerp(gift.position.z, giftTarget[ix + 2] * this.heartBeat, k)
      gift.rotation.y += dt * (this.morph === 'scatter' || this.morph === 'heart' ? 0.55 : 0.15)
      gift.rotation.x += dt * (this.morph === 'heart' ? 0.22 : 0.04)
      const baseScale = gift.userData.scale as number
      const modeScale = this.morph === 'heart' || this.morph === 'photo' ? 0.7 : 1
      gift.scale.setScalar(lerp(gift.scale.x, baseScale * modeScale, k))
    })

    if (this.morph === 'assemble') {
      this.treeGroup.visible = true
      this.treeGroup.scale.setScalar(lerp(this.treeGroup.scale.x, 1, k))
    } else {
      this.treeGroup.visible = false
      this.treeGroup.scale.setScalar(0.001)
    }

    this.photos.visible = this.morph === 'photo'
    this.updatePhotoGallery(dt, t)

    this.bloom.strength = this.morph === 'photo' ? 0.14 : this.morph === 'heart' ? 0.24 : 0.42
    this.bloom.threshold = this.morph === 'heart' ? 0.36 : 0.28
    this.starGlow.scale.setScalar(1.15 + Math.sin(t * 2.4) * 0.12)
    this.updateSnow(dt)
    this.stars.rotation.y += dt * 0.01
    const ornamentsVisible =
      this.morph === 'heart' || this.morph === 'photo' || this.morph === 'scatter'
        ? true
        : this.treeMode !== 'particles'
    this.baubles.visible = ornamentsVisible
    this.cones.visible = ornamentsVisible
    this.snowballs.visible = ornamentsVisible
    this.lights.visible = this.morph !== 'photo'
    this.composer.render()
  }

  private updatePhotoGallery(dt: number, t: number) {
    const count = this.photos.children.length
    if (!count) return
    if (this.photoHold > 0) this.photoHold -= dt
    else if (this.morph === 'photo') this.photoFocusTarget += dt * 0.08
    this.photoFocus = lerp(this.photoFocus, this.photoFocusTarget, 1 - Math.exp(-dt * 3.2))
    this.photos.children.forEach((child, i) => {
      let offset = i - this.photoFocus
      offset = ((offset + count / 2) % count) - count / 2
      const angle = offset * 0.38
      const hero = Math.abs(offset) < 0.45
      const radius = 4.8
      child.position.set(
        Math.sin(angle) * radius,
        Math.sin(t * 0.8 + i) * 0.08 + (hero ? 0.12 : -0.08),
        Math.cos(angle) * 1.5 + 1.6 + (hero ? 0.9 : 0),
      )
      child.rotation.set(hero ? -0.04 : 0.02, -angle * 0.85, offset * 0.03)
      const scale = hero ? 1.22 : 0.92
      child.scale.setScalar(lerp(child.scale.x || 1, scale, 1 - Math.exp(-dt * 4)))
    })
  }

  private lerpPoints(
    geo: THREE.BufferGeometry,
    current: Float32Array,
    target: Float32Array,
    k: number,
    scale: number,
  ) {
    const attr = geo.getAttribute('position') as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    for (let i = 0; i < arr.length; i++) {
      arr[i] = lerp(arr[i], target[i] * scale, k)
      current[i] = arr[i]
    }
    attr.needsUpdate = true
  }

  private updateInstanced(
    mesh: THREE.InstancedMesh,
    morph: MorphBuffers,
    count: number,
    k: number,
    baseScale: number,
  ) {
    const target = this.morphTarget(morph)
    const hide = this.morph !== 'assemble' && this.treeMode === 'voxel' && mesh === this.baubles ? 0.7 : 1
    for (let i = 0; i < count; i++) {
      mesh.getMatrixAt(i, this.dummy.matrix)
      this.dummy.matrix.decompose(this.dummy.position, this.dummy.quaternion, this.dummy.scale)
      const ix = i * 3
      this.dummy.position.x = lerp(this.dummy.position.x, target[ix] * this.heartBeat, k)
      this.dummy.position.y = lerp(this.dummy.position.y, target[ix + 1] * this.heartBeat, k)
      this.dummy.position.z = lerp(this.dummy.position.z, target[ix + 2] * this.heartBeat, k)
      this.dummy.scale.setScalar(baseScale * hide)
      this.dummy.rotation.y += this.morph === 'heart' ? 0.03 : 0.01
      this.dummy.rotation.x += this.morph === 'heart' ? 0.012 : 0
      this.dummy.updateMatrix()
      mesh.setMatrixAt(i, this.dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }

  private updateSnow(dt: number) {
    const attr = this.snow.geometry.getAttribute('position') as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    const speed = this.background === 'snow' ? 1.8 : 1.15
    for (let i = 0; i < SNOW_COUNT; i++) {
      const iy = i * 3 + 1
      arr[iy] -= dt * speed * (0.6 + (i % 5) * 0.12)
      arr[i * 3] += Math.sin(this.clock.elapsedTime + i) * dt * 0.15
      if (arr[iy] < -7) arr[iy] = 9
    }
    attr.needsUpdate = true
  }

  private bindInput() {
    const el = this.canvas
    el.addEventListener('pointerdown', this.onPointerDown)
    window.addEventListener('pointermove', this.onPointerMove)
    window.addEventListener('pointerup', this.onPointerUp)
    window.addEventListener('pointercancel', this.onPointerUp)
    el.addEventListener('wheel', this.onWheel, { passive: false })
    el.addEventListener('dblclick', this.onDblClick)
    window.addEventListener('resize', this.onResize)
  }

  private unbindInput() {
    const el = this.canvas
    el.removeEventListener('pointerdown', this.onPointerDown)
    window.removeEventListener('pointermove', this.onPointerMove)
    window.removeEventListener('pointerup', this.onPointerUp)
    window.removeEventListener('pointercancel', this.onPointerUp)
    el.removeEventListener('wheel', this.onWheel)
    el.removeEventListener('dblclick', this.onDblClick)
    window.removeEventListener('resize', this.onResize)
  }

  private onResize = () => this.resize()

  private onDblClick = () => this.resetView()

  private onWheel = (e: WheelEvent) => {
    e.preventDefault()
    this.zoomBy(e.deltaY * 0.01)
  }

  private onPointerDown = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId)
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    this.dragging = true
    this.autoRotate = false
    this.lastPointer = { x: e.clientX, y: e.clientY }
    this.clickStart = { x: e.clientX, y: e.clientY }
    if (this.pointers.size === 2) {
      const pts = [...this.pointers.values()]
      this.pinchStart = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      this.pinchZoom = this.targetZoom
    }
  }

  private onPointerMove = (e: PointerEvent) => {
    if (!this.pointers.has(e.pointerId)) return
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (this.pointers.size === 2) {
      const pts = [...this.pointers.values()]
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      if (this.pinchStart > 0) this.targetZoom = clamp(this.pinchZoom * (this.pinchStart / dist), 6.2, 18)
      return
    }
    const dx = e.clientX - this.lastPointer.x
    const dy = e.clientY - this.lastPointer.y
    this.lastPointer = { x: e.clientX, y: e.clientY }
    this.targetRotY += dx * 0.005
    this.targetRotX = clamp(this.targetRotX + dy * 0.003, -0.45, 0.55)
  }

  private onPointerUp = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId)
    if (this.pointers.size === 0) this.dragging = false
    const moved = Math.hypot(e.clientX - this.clickStart.x, e.clientY - this.clickStart.y)
    if (moved < 8 && this.morph === 'photo') this.pickPhoto(e.clientX, e.clientY)
  }

  private pickPhoto(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect()
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointerNdc, this.camera)
    const hits = this.raycaster.intersectObjects(this.photos.children, true)
    const hit = hits[0]?.object
    const index = hit?.userData.photoIndex
    if (typeof index === 'number') this.focusPhoto(index)
  }
}
