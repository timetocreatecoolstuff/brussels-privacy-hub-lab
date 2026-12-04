'use client'

import { useEffect, useRef } from 'react'

const TUBES_MODULE_URL = 'https://cdn.jsdelivr.net/npm/threejs-components@0.0.19/build/cursors/tubes1.min.js'

const VUB_BLUE = '#2b4497'
const BPH_ORANGE = '#e85d04'

type TubesApp = { dispose?: () => void }
type TubesFactory = (canvas: HTMLCanvasElement, options: unknown) => TubesApp

export function TubesBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const probe = document.createElement('canvas')
    if (!probe.getContext('webgl2') && !probe.getContext('webgl')) return

    let cancelled = false
    let app: TubesApp | undefined

    const url = TUBES_MODULE_URL
    import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)
      .then((mod: { default: TubesFactory }) => {
        if (cancelled || !canvasRef.current) return
        app = mod.default(canvasRef.current, {
          tubes: {
            colors: [VUB_BLUE, BPH_ORANGE, VUB_BLUE],
            lights: {
              intensity: 200,
              colors: [BPH_ORANGE, '#ff8a3d', VUB_BLUE, '#5b7fd6'],
            },
          },
        })
      })
      .catch(() => {
        // Decorative background is optional if offline or blocked.
      })

    return () => {
      cancelled = true
      app?.dispose?.()
    }
  }, [])

  // The library's bloom pass always outputs an opaque black frame. Inverting it (black -> white),
  // rotating hues back and multiplying onto the page keeps the tubes on a light background.
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 block h-full w-full mix-blend-multiply [filter:invert(1)_hue-rotate(180deg)]"
    />
  )
}
