/// <reference types="vite/client" />

declare module 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/+esm' {
  export const FilesetResolver: {
    forVisionTasks: (path: string) => Promise<unknown>
  }
  export const HandLandmarker: {
    createFromOptions: (
      fileset: unknown,
      options: Record<string, unknown>,
    ) => Promise<{
      detectForVideo: (
        video: HTMLVideoElement,
        ts: number,
      ) => { landmarks: { x: number; y: number; z: number }[][] }
    }>
  }
}
