'use client'

import { useEffect, useRef } from 'react'

interface Dot {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  size: number
  tone: 'orange' | 'navy'
}

const FOV = 520
const DEPTH_SPAN = 340
const LINK_DIST = 145
const GRAVITY_RADIUS = 190

function createDots(width: number, height: number): Dot[] {
  const count = Math.max(42, Math.min(78, Math.round((width * height) / 22000)))
  const spreadX = Math.max(width * 0.72, 640)
  const spreadY = Math.max(height * 0.72, 480)

  return Array.from({ length: count }, (_, i) => ({
    x: (Math.random() - 0.5) * spreadX,
    y: (Math.random() - 0.5) * spreadY,
    z: (Math.random() - 0.5) * DEPTH_SPAN,
    vx: (Math.random() - 0.5) * 0.24,
    vy: (Math.random() - 0.5) * 0.24,
    vz: (Math.random() - 0.5) * 0.18,
    size: i % 5 === 0 ? 2.2 : 1.5 + Math.random() * 1.1,
    tone: i % 4 === 0 ? 'navy' : 'orange',
  }))
}

function drawAmbientGlow(ctx: CanvasRenderingContext2D, width: number, height: number, t: number) {
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)

  const dx = Math.sin(t * 0.0003) * width * 0.04
  const dy = Math.cos(t * 0.00025) * height * 0.04

  // Soft warm orange corner gradients so empty white feels rich while tubes stay crisp in multiply blend
  const topLeft = ctx.createRadialGradient(
    width * 0.14 + dx,
    height * 0.18 + dy,
    0,
    width * 0.14 + dx,
    height * 0.18 + dy,
    Math.max(width, height) * 0.48,
  )
  topLeft.addColorStop(0, 'rgba(249, 115, 22, 0.13)')
  topLeft.addColorStop(0.55, 'rgba(253, 186, 116, 0.05)')
  topLeft.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = topLeft
  ctx.fillRect(0, 0, width, height)

  const bottomRight = ctx.createRadialGradient(
    width * 0.86 - dx,
    height * 0.84 - dy,
    0,
    width * 0.86 - dx,
    height * 0.84 - dy,
    Math.max(width, height) * 0.48,
  )
  bottomRight.addColorStop(0, 'rgba(234, 88, 12, 0.12)')
  bottomRight.addColorStop(0.55, 'rgba(254, 215, 170, 0.05)')
  bottomRight.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = bottomRight
  ctx.fillRect(0, 0, width, height)
}

export function PrivacyMeshBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let dots = createDots(width, height)
    const pointer = { x: width * 0.5, y: height * 0.5, active: false }
    let rafId = 0

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      dots = createDots(width, height)
    }

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.active = true
    }

    const onPointerLeave = () => {
      pointer.active = false
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave)

    const render = (t: number) => {
      drawAmbientGlow(ctx, width, height, t)

      const halfW = width * 0.5
      const halfH = height * 0.5
      const boundX = Math.max(width * 0.42, 380)
      const boundY = Math.max(height * 0.42, 280)
      const boundZ = DEPTH_SPAN * 0.52

      const projected: { sx: number; sy: number; scale: number; alpha: number; dot: Dot }[] = []

      for (const dot of dots) {
        if (!reducedMotion) {
          dot.x += dot.vx
          dot.y += dot.vy
          dot.z += dot.vz

          if (dot.x > boundX || dot.x < -boundX) dot.vx *= -1
          if (dot.y > boundY || dot.y < -boundY) dot.vy *= -1
          if (dot.z > boundZ || dot.z < -boundZ) dot.vz *= -1
        }

        const depth = FOV + dot.z + DEPTH_SPAN * 0.45
        if (depth <= 40) continue
        const scale = FOV / depth
        let sx = halfW + dot.x * scale
        let sy = halfH + dot.y * scale

        if (pointer.active && !reducedMotion) {
          const dx = pointer.x - sx
          const dy = pointer.y - sy
          const dist = Math.hypot(dx, dy)
          if (dist < GRAVITY_RADIUS && dist > 1) {
            const pull = Math.pow(1 - dist / GRAVITY_RADIUS, 1.8) * 18
            sx += (dx / dist) * pull
            sy += (dy / dist) * pull
          }
        }

        const alpha = Math.max(0.14, Math.min(0.42, 0.52 - depth / (FOV + DEPTH_SPAN * 1.4)))
        projected.push({ sx, sy, scale, alpha, dot })
      }

      // Delicate spiderweb connections + pointer gravity tethers
      ctx.lineWidth = 0.8
      for (let i = 0; i < projected.length; i++) {
        const a = projected[i]
        for (let j = i + 1; j < projected.length; j++) {
          const b = projected[j]
          const dist = Math.hypot(a.sx - b.sx, a.sy - b.sy)
          if (dist > LINK_DIST) continue
          const linkAlpha = (1 - dist / LINK_DIST) * Math.min(a.alpha, b.alpha) * 0.48
          ctx.strokeStyle =
            a.dot.tone === 'navy' && b.dot.tone === 'navy'
              ? `rgba(43, 65, 136, ${linkAlpha.toFixed(3)})`
              : `rgba(232, 93, 4, ${linkAlpha.toFixed(3)})`
          ctx.beginPath()
          ctx.moveTo(a.sx, a.sy)
          ctx.lineTo(b.sx, b.sy)
          ctx.stroke()
        }

        if (pointer.active) {
          const pDist = Math.hypot(pointer.x - a.sx, pointer.y - a.sy)
          if (pDist < GRAVITY_RADIUS) {
            const pAlpha = (1 - pDist / GRAVITY_RADIUS) * 0.24
            ctx.strokeStyle = `rgba(232, 93, 4, ${pAlpha.toFixed(3)})`
            ctx.beginPath()
            ctx.moveTo(pointer.x, pointer.y)
            ctx.lineTo(a.sx, a.sy)
            ctx.stroke()
          }
        }
      }

      for (const p of projected) {
        const r = Math.max(1, p.dot.size * p.scale)
        ctx.fillStyle =
          p.dot.tone === 'navy'
            ? `rgba(43, 65, 136, ${p.alpha.toFixed(3)})`
            : `rgba(232, 93, 4, ${p.alpha.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2)
        ctx.fill()
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(render)
      }
    }

    if (reducedMotion) {
      render(0)
    } else {
      rafId = window.requestAnimationFrame(render)
    }

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [])

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-20 block h-full w-full" />
}

