export type HandGesture = 'fist' | 'palm' | 'heart' | 'peace' | 'none'

export interface HandFrame {
  gesture: HandGesture
  x: number
  y: number
  z: number
}

type Landmark = { x: number; y: number; z: number }

function dist(a: Landmark, b: Landmark) {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.hypot(dx, dy)
}

function fingerExtended(lm: Landmark[], tip: number, pip: number, mcp: number) {
  return dist(lm[tip], lm[mcp]) > dist(lm[pip], lm[mcp]) * 1.15
}

export function classifyHand(lm: Landmark[]): HandGesture {
  const index = fingerExtended(lm, 8, 6, 5)
  const middle = fingerExtended(lm, 12, 10, 9)
  const ring = fingerExtended(lm, 16, 14, 13)
  const pinky = fingerExtended(lm, 20, 18, 17)
  const thumbOpen = dist(lm[4], lm[17]) > dist(lm[3], lm[17]) * 1.05
  const pinch = dist(lm[4], lm[8]) < 0.07
  const extended = [index, middle, ring, pinky].filter(Boolean).length

  if (pinch && !middle && !ring && !pinky) return 'heart'
  if (index && middle && !ring && !pinky) return 'peace'
  if (extended >= 4 && thumbOpen) return 'palm'
  if (extended <= 1 && !thumbOpen) return 'fist'
  return 'none'
}

export class HandTracker {
  private video: HTMLVideoElement
  private stream: MediaStream | null = null
  private landmarker: { detectForVideo: (video: HTMLVideoElement, ts: number) => { landmarks: Landmark[][] } } | null =
    null
  private raf = 0
  private running = false
  private lastGesture: HandGesture = 'none'
  private stable = 0
  onFrame: ((frame: HandFrame) => void) | null = null

  constructor(video: HTMLVideoElement) {
    this.video = video
  }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('当前浏览器不支持摄像头')
    }
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    })
    this.video.srcObject = this.stream
    this.video.playsInline = true
    this.video.muted = true
    await this.video.play()
    await this.loadLandmarker()
    this.running = true
    this.loop()
  }

  stop() {
    this.running = false
    cancelAnimationFrame(this.raf)
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    this.video.srcObject = null
  }

  private async loadLandmarker() {
    const vision = (await import(
      /* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/+esm'
    )) as {
      FilesetResolver: { forVisionTasks: (path: string) => Promise<unknown> }
      HandLandmarker: {
        createFromOptions: (
          fileset: unknown,
          options: Record<string, unknown>,
        ) => Promise<{ detectForVideo: (video: HTMLVideoElement, ts: number) => { landmarks: Landmark[][] } }>
      }
    }
    const fileset = await vision.FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm',
    )
    this.landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numHands: 1,
    })
  }

  private loop = () => {
    if (!this.running) return
    this.raf = requestAnimationFrame(this.loop)
    if (!this.landmarker || this.video.readyState < 2) return
    const result = this.landmarker.detectForVideo(this.video, performance.now())
    const lm = result.landmarks[0]
    if (!lm) {
      this.onFrame?.({ gesture: 'none', x: 0.5, y: 0.5, z: 0 })
      return
    }
    const gesture = classifyHand(lm)
    if (gesture === this.lastGesture) this.stable += 1
    else {
      this.lastGesture = gesture
      this.stable = 0
    }
    const wrist = lm[0]
    this.onFrame?.({
      gesture: this.stable >= 3 ? gesture : 'none',
      x: wrist.x,
      y: wrist.y,
      z: wrist.z,
    })
  }
}
