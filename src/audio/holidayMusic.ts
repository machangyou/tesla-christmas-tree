type Note = { freq: number; dur: number; gap?: number }

const N = {
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
}

const JINGLE: Note[] = [
  { freq: N.E4, dur: 0.22 },
  { freq: N.E4, dur: 0.22 },
  { freq: N.E4, dur: 0.42 },
  { freq: N.E4, dur: 0.22 },
  { freq: N.E4, dur: 0.22 },
  { freq: N.E4, dur: 0.42 },
  { freq: N.E4, dur: 0.22 },
  { freq: N.G4, dur: 0.22 },
  { freq: N.C4, dur: 0.32 },
  { freq: N.D4, dur: 0.16 },
  { freq: N.E4, dur: 0.7, gap: 0.12 },
  { freq: N.F4, dur: 0.22 },
  { freq: N.F4, dur: 0.22 },
  { freq: N.F4, dur: 0.32 },
  { freq: N.F4, dur: 0.16 },
  { freq: N.F4, dur: 0.22 },
  { freq: N.E4, dur: 0.22 },
  { freq: N.E4, dur: 0.22 },
  { freq: N.E4, dur: 0.16 },
  { freq: N.E4, dur: 0.16 },
  { freq: N.E4, dur: 0.22 },
  { freq: N.D4, dur: 0.22 },
  { freq: N.D4, dur: 0.22 },
  { freq: N.E4, dur: 0.22 },
  { freq: N.D4, dur: 0.42 },
  { freq: N.G4, dur: 0.7, gap: 0.16 },
]

const SILENT: Note[] = [
  { freq: N.G4, dur: 0.55 },
  { freq: N.A4, dur: 0.28 },
  { freq: N.G4, dur: 0.55 },
  { freq: N.E4, dur: 1.05, gap: 0.08 },
  { freq: N.G4, dur: 0.55 },
  { freq: N.A4, dur: 0.28 },
  { freq: N.G4, dur: 0.55 },
  { freq: N.E4, dur: 1.05, gap: 0.08 },
  { freq: N.D5, dur: 0.7 },
  { freq: N.D5, dur: 0.35 },
  { freq: N.B4, dur: 1.05, gap: 0.08 },
  { freq: N.C5, dur: 0.7 },
  { freq: N.C5, dur: 0.35 },
  { freq: N.G4, dur: 1.05, gap: 0.12 },
]

export class HolidayMusic {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private timer: number | null = null
  private playing = false
  private song: 'jingle' | 'silent' = 'jingle'
  private step = 0

  get isPlaying() {
    return this.playing
  }

  async toggle() {
    if (this.playing) {
      this.stop()
      return false
    }
    await this.start()
    return true
  }

  async start() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctx) return
      this.ctx = new Ctx()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0.16
      this.master.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume()
    this.playing = true
    this.step = 0
    this.schedule()
  }

  stop() {
    this.playing = false
    if (this.timer !== null) {
      window.clearTimeout(this.timer)
      this.timer = null
    }
  }

  dispose() {
    this.stop()
    void this.ctx?.close()
    this.ctx = null
    this.master = null
  }

  private schedule() {
    if (!this.playing || !this.ctx || !this.master) return
    const melody = this.song === 'jingle' ? JINGLE : SILENT
    const note = melody[this.step % melody.length]
    this.playNote(note.freq, note.dur)
    this.playBell(note.freq * 2, note.dur * 0.7)
    if (this.step % 4 === 0) this.playPad(this.song === 'jingle' ? N.C4 : N.G4)
    this.step += 1
    if (this.step % melody.length === 0) {
      this.song = this.song === 'jingle' ? 'silent' : 'jingle'
    }
    const wait = (note.dur + (note.gap ?? 0.04)) * 1000
    this.timer = window.setTimeout(() => this.schedule(), wait)
  }

  private playNote(freq: number, dur: number) {
    if (!this.ctx || !this.master) return
    const now = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.55, now + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    osc.connect(gain)
    gain.connect(this.master)
    osc.start(now)
    osc.stop(now + dur + 0.02)
  }

  private playBell(freq: number, dur: number) {
    if (!this.ctx || !this.master) return
    const now = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    osc.connect(gain)
    gain.connect(this.master)
    osc.start(now)
    osc.stop(now + dur + 0.02)
  }

  private playPad(freq: number) {
    if (!this.ctx || !this.master) return
    const now = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq / 2
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.08)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4)
    osc.connect(gain)
    gain.connect(this.master)
    osc.start(now)
    osc.stop(now + 1.45)
  }
}
