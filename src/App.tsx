import { useEffect, useMemo, useRef, useState } from 'react'
import { HolidayMusic } from './audio/holidayMusic'
import { HandTracker } from './gestures/handTracker'
import { BACKGROUNDS, PALETTE_LIST } from './palettes'
import { WonderlandEngine } from './scene/WonderlandEngine'
import { makeSamplePhotos } from './scene/textures'
import type { BackgroundId, GiftMode, MorphMode, PaletteId, PhotoItem, TreeMode } from './types'

const TREE_MODES: { id: TreeMode; label: string }[] = [
  { id: 'solid', label: '实体树' },
  { id: 'voxel', label: '方块树' },
  { id: 'particles', label: '纯粒子' },
]

const GIFT_MODES: { id: GiftMode; label: string }[] = [
  { id: 'tree', label: '贴树' },
  { id: 'always', label: '常驻' },
  { id: 'burst', label: '仅爆散' },
]

const MORPHS: { id: MorphMode; label: string }[] = [
  { id: 'assemble', label: '聚合' },
  { id: 'scatter', label: '爆散' },
  { id: 'photo', label: '照片' },
  { id: 'heart', label: '比心' },
]

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const engineRef = useRef<WonderlandEngine | null>(null)
  const musicRef = useRef<HolidayMusic | null>(null)
  const trackerRef = useRef<HandTracker | null>(null)
  const bgInputRef = useRef<HTMLInputElement>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)

  const [treeMode, setTreeMode] = useState<TreeMode>('solid')
  const [giftMode, setGiftMode] = useState<GiftMode>('tree')
  const [palette, setPalette] = useState<PaletteId>('cyber')
  const [background, setBackground] = useState<BackgroundId>('default')
  const [customBg, setCustomBg] = useState<string | null>(null)
  const [morph, setMorph] = useState<MorphMode>('assemble')
  const [uiHidden, setUiHidden] = useState(false)
  const [musicOn, setMusicOn] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const [blessOpen, setBlessOpen] = useState(false)
  const [albumOpen, setAlbumOpen] = useState(false)
  const [greeting, setGreeting] = useState('圣诞快乐 · 愿你被温柔以待')
  const [draftGreeting, setDraftGreeting] = useState(greeting)
  const [showGreeting, setShowGreeting] = useState(false)
  const [photos, setPhotos] = useState<PhotoItem[]>(() => makeSamplePhotos())
  const [cameraOn, setCameraOn] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const lastHandX = useRef<number | null>(null)

  const photoCount = photos.length

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const engine = new WonderlandEngine(canvas)
    engineRef.current = engine
    engine.start()
    void engine.setPhotos(photos)
    musicRef.current = new HolidayMusic()
    const onResize = () => engine.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      engine.dispose()
      musicRef.current?.dispose()
      trackerRef.current?.stop()
      engineRef.current = null
    }
    // photos applied in a later effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    engineRef.current?.setTreeMode(treeMode)
  }, [treeMode])
  useEffect(() => {
    engineRef.current?.setGiftMode(giftMode)
  }, [giftMode])
  useEffect(() => {
    engineRef.current?.setPalette(palette)
  }, [palette])
  useEffect(() => {
    engineRef.current?.setMorph(morph)
  }, [morph])
  useEffect(() => {
    engineRef.current?.setBackground(background, customBg)
  }, [background, customBg])
  useEffect(() => {
    void engineRef.current?.setPhotos(photos)
  }, [photos])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 2800)
    return () => window.clearTimeout(id)
  }, [toast])

  const statusText = useMemo(() => {
    if (morph === 'scatter') return '星河爆散'
    if (morph === 'heart') return '心意绽放'
    if (morph === 'photo') return '流光相册'
    return '形态聚合'
  }, [morph])

  async function toggleMusic() {
    const music = musicRef.current
    if (!music) return
    const on = await music.toggle()
    setMusicOn(on)
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
      else await document.exitFullscreen()
    } catch {
      setToast('当前浏览器无法进入全屏')
    }
  }

  function onUploadBackground(file: File | undefined) {
    if (!file) return
    const url = URL.createObjectURL(file)
    setCustomBg(url)
    setBackground('custom')
  }

  async function onUploadPhotos(files: FileList | null) {
    if (!files?.length) return
    const next: PhotoItem[] = []
    for (const file of Array.from(files).slice(0, 12)) {
      next.push({
        id: `${file.name}-${file.size}-${Math.random().toString(16).slice(2)}`,
        title: file.name.replace(/\.[^.]+$/, '').slice(0, 16) || '我的照片',
        src: URL.createObjectURL(file),
      })
    }
    setPhotos((prev) => [...next, ...prev].slice(0, 12))
    setMorph('photo')
    setToast(`已加入 ${next.length} 张照片`)
  }

  async function toggleCamera() {
    if (cameraOn) {
      trackerRef.current?.stop()
      trackerRef.current = null
      setCameraOn(false)
      lastHandX.current = null
      return
    }
    const video = videoRef.current
    if (!video) return
    const tracker = new HandTracker(video)
    tracker.onFrame = (frame) => {
      if (frame.gesture === 'fist') setMorph('assemble')
      if (frame.gesture === 'palm') setMorph('scatter')
      if (frame.gesture === 'heart' || frame.gesture === 'peace') setMorph('heart')
      if (frame.gesture !== 'none') {
        if (lastHandX.current !== null) {
          const dx = frame.x - lastHandX.current
          engineRef.current?.rotateBy(-dx * 2.4)
        }
        lastHandX.current = frame.x
        engineRef.current?.zoomBy((0.5 - frame.y) * 0.02)
      } else {
        lastHandX.current = null
      }
    }
    try {
      await tracker.start()
      trackerRef.current = tracker
      setCameraOn(true)
      setToast('手控已开启：握拳聚合，张掌爆散，比心成心')
    } catch (err) {
      tracker.stop()
      const message = err instanceof Error ? err.message : '无法开启摄像头'
      setToast(`${message}。车机上可直接使用屏幕按钮。`)
    }
  }

  return (
    <div className="stage">
      <canvas ref={canvasRef} />
      <video ref={videoRef} className="cam-preview" style={{ display: cameraOn ? 'block' : 'none' }} />

      {uiHidden ? (
        <button className="restore" onClick={() => setUiHidden(false)} aria-label="显示界面">
          ✦
        </button>
      ) : (
        <div className="ui">
          <div className="topbar">
            <div className="brand">✦ Gesture · Wonderland</div>
            <div className="top-actions">
              <button className={`icon-btn ${musicOn ? 'on' : ''}`} onClick={() => void toggleMusic()} data-testid="music">
                ♪
              </button>
              <button className="icon-btn" onClick={() => { setDraftGreeting(greeting); setBlessOpen(true) }} data-testid="bless">
                祝福
              </button>
              <button className="icon-btn" onClick={() => setGuideOpen(true)} data-testid="guide">
                玩法指南
              </button>
              <button className="icon-btn" onClick={() => setUiHidden(true)} data-testid="hide-ui">
                隐藏界面
              </button>
              <button className="icon-btn" onClick={() => void toggleFullscreen()} data-testid="fullscreen">
                全屏
              </button>
            </div>
          </div>

          <div className="side">
            <div className="kicker">圣诞奇境</div>
            <h1 className="title">
              Christmas
              <br />
              Wonderland
            </h1>
            <div className="subtitle">{statusText}</div>

            <div className="panel">
              <div className="row-label">配色</div>
              <div className="pills">
                {PALETTE_LIST.map((item) => (
                  <button
                    key={item.id}
                    className={`pill ${palette === item.id ? 'on' : ''}`}
                    onClick={() => setPalette(item.id)}
                    data-testid={`palette-${item.id}`}
                  >
                    <span className="swatch" style={{ background: item.swatch, color: item.swatch }} />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="panel">
              <div className="row-label">树体</div>
              <div className="pills">
                {TREE_MODES.map((item) => (
                  <button
                    key={item.id}
                    className={`pill ${treeMode === item.id ? 'on' : ''}`}
                    onClick={() => setTreeMode(item.id)}
                    data-testid={`tree-${item.id}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="row-label" style={{ marginTop: 12 }}>
                礼盒
              </div>
              <div className="pills">
                {GIFT_MODES.map((item) => (
                  <button
                    key={item.id}
                    className={`pill ${giftMode === item.id ? 'on' : ''}`}
                    onClick={() => setGiftMode(item.id)}
                    data-testid={`gift-${item.id}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="panel">
              <div className="row-label">背景</div>
              <div className="pills">
                {BACKGROUNDS.map((item) => (
                  <button
                    key={item.id}
                    className={`pill ${background === item.id ? 'on' : ''}`}
                    onClick={() => setBackground(item.id)}
                    data-testid={`bg-${item.id}`}
                  >
                    {item.label}
                  </button>
                ))}
                <button className={`pill ${background === 'custom' ? 'on' : ''}`} onClick={() => bgInputRef.current?.click()}>
                  上传图片
                </button>
              </div>
            </div>
          </div>

          <div className="bottom-left">
            <div className="album-bar">
              <button className="pill" onClick={() => setAlbumOpen(true)} data-testid="album">
                相册
              </button>
              <button className="pill" onClick={() => photoInputRef.current?.click()} data-testid="upload-photo">
                上传照片
              </button>
            </div>
          </div>

          <div className="hint">拖动旋转 · 双指缩放</div>

          <div className="bottom-right">
            <div className="morph-bar">
              {MORPHS.map((item) => (
                <button
                  key={item.id}
                  className={`pill ${morph === item.id ? 'on' : ''}`}
                  onClick={() => {
                    engineRef.current?.setMorph(item.id)
                    setMorph(item.id)
                  }}
                  data-testid={`morph-${item.id}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button className={`pill ${cameraOn ? 'on' : ''}`} onClick={() => void toggleCamera()} data-testid="camera">
              {cameraOn ? '关闭摄像头手控' : '开启摄像头手控'}
            </button>
          </div>

          {showGreeting && <div className="greeting">{greeting}</div>}
          {toast && <div className="toast">{toast}</div>}

          {guideOpen && (
            <div className="modal-backdrop" onClick={() => setGuideOpen(false)}>
              <div className="modal" onClick={(e) => e.stopPropagation()}>
                <h2>玩法指南</h2>
                <p>停车后再使用车机浏览器。全部功能免费，没有倒计时、登录或付费墙。</p>
                <ul>
                  <li>拖动画面旋转，滚轮或双指缩放，双击恢复默认视角。</li>
                  <li>聚合：粒子与礼物回到圣诞树。</li>
                  <li>爆散：化作旋转星河。</li>
                  <li>照片：拍立得相册环绕展示，可上传本机照片。</li>
                  <li>比心：粒子凝聚成跳动的光心。</li>
                  <li>摄像头可选：握拳聚合，张开手掌爆散，比心或剪刀手进入比心，手掌横移旋转。</li>
                  <li>车机若无摄像头，使用右下角按钮即可完成全部操作。</li>
                </ul>
                <div className="modal-actions">
                  <button className="pill on" onClick={() => setGuideOpen(false)}>
                    知道了
                  </button>
                </div>
              </div>
            </div>
          )}

          {blessOpen && (
            <div className="modal-backdrop" onClick={() => setBlessOpen(false)}>
              <div className="modal" onClick={(e) => e.stopPropagation()}>
                <h2>写下祝福</h2>
                <textarea value={draftGreeting} onChange={(e) => setDraftGreeting(e.target.value)} maxLength={48} />
                <div className="modal-actions">
                  <button className="pill" onClick={() => setBlessOpen(false)}>
                    取消
                  </button>
                  <button
                    className="pill on"
                    onClick={() => {
                      setGreeting(draftGreeting.trim() || '圣诞快乐')
                      setShowGreeting(true)
                      setBlessOpen(false)
                    }}
                  >
                    展示祝福
                  </button>
                </div>
              </div>
            </div>
          )}

          {albumOpen && (
            <div className="modal-backdrop" onClick={() => setAlbumOpen(false)}>
              <div className="modal" onClick={(e) => e.stopPropagation()}>
                <h2>节日相册</h2>
                <p>当前 {photoCount} 张。默认提供节日样片，上传的照片只保存在本机浏览器内存中。</p>
                <div className="modal-actions">
                  <button className="pill" onClick={() => photoInputRef.current?.click()}>
                    上传照片
                  </button>
                  <button
                    className="pill on"
                    onClick={() => {
                      setMorph('photo')
                      setAlbumOpen(false)
                    }}
                  >
                    打开相册形态
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <input
        ref={bgInputRef}
        className="hidden-input"
        type="file"
        accept="image/*"
        onChange={(e) => onUploadBackground(e.target.files?.[0])}
      />
      <input
        ref={photoInputRef}
        className="hidden-input"
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => void onUploadPhotos(e.target.files)}
      />
    </div>
  )
}
