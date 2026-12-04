"use client"

import { useEffect, useRef } from "react"

export function HeroBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    let W = 0
    let H = 0
    let t = 0
    let frame = 0
    let rafId = 0

    const grain = document.createElement("canvas")
    grain.width = 256
    grain.height = 256
    const gCtx = grain.getContext("2d")

    function refreshGrain() {
      if (!gCtx) return
      const id = gCtx.createImageData(256, 256)
      for (let i = 0; i < id.data.length; i += 4) {
        const v = (Math.random() * 20) | 0
        id.data[i] = v
        id.data[i + 1] = v
        id.data[i + 2] = v
        id.data[i + 3] = 18
      }
      gCtx.putImageData(id, 0, 0)
    }
    refreshGrain()

    function resize() {
      if (!canvas) return
      W = canvas.width = window.innerWidth
      H = canvas.height = window.innerHeight
    }
    window.addEventListener("resize", resize)
    resize()

    const orbs = [
      { bx: 0.5, by: 0.42, ox: 0.18, oy: 0.11, r: 0.52, speed: 0.19, phase: 0.0, alpha: 0.11, col: "72,138,18" },
      { bx: 0.28, by: 0.68, ox: 0.1, oy: 0.14, r: 0.32, speed: 0.27, phase: 1.8, alpha: 0.07, col: "140,215,28" },
      { bx: 0.76, by: 0.3, ox: 0.12, oy: 0.09, r: 0.28, speed: 0.21, phase: 3.3, alpha: 0.06, col: "50,100,10" },
    ]

    const COLS = 52
    const ROWS = 32
    const ripples = [
      { bx: 0.5, by: 0.5, ox: 0.28, oy: 0.2, sp: 0.6, ph: 0.0 },
      { bx: 0.3, by: 0.72, ox: 0.18, oy: 0.25, sp: 0.9, ph: 2.1 },
    ]

    const parts = Array.from({ length: 55 }, () => ({
      x: Math.random(),
      y: Math.random(),
      sz: Math.random() * 1.1 + 0.35,
      spd: Math.random() * 0.00022 + 0.00008,
      ang: Math.random() * Math.PI * 2,
      aspdMax: (Math.random() * 0.0012 + 0.0003) * (Math.random() < 0.5 ? 1 : -1),
      op: Math.random() * 0.28 + 0.06,
      ph: Math.random() * Math.PI * 2,
    }))

    const streaks = Array.from({ length: 6 }, () => ({
      y: Math.random(),
      spd: (Math.random() * 0.00015 + 0.00005) * (Math.random() < 0.5 ? 1 : -1),
      len: Math.random() * 0.18 + 0.06,
      op: Math.random() * 0.06 + 0.015,
      ph: Math.random() * Math.PI * 2,
    }))

    function draw() {
      if (!ctx) return
      t += 0.0075
      frame += 1

      ctx.fillStyle = "#050a04"
      ctx.fillRect(0, 0, W, H)

      for (const o of orbs) {
        const cx = (o.bx + Math.sin(t * o.speed + o.phase) * o.ox) * W
        const cy = (o.by + Math.cos(t * o.speed * 0.73 + o.phase) * o.oy) * H
        const rPx = o.r * Math.min(W, H)
        const breath = 0.88 + 0.12 * Math.sin(t * 0.4 + o.phase)
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rPx * breath)
        g.addColorStop(0, `rgba(${o.col},${o.alpha})`)
        g.addColorStop(0.45, `rgba(${o.col},${o.alpha * 0.4})`)
        g.addColorStop(1, "rgba(0,0,0,0)")
        ctx.fillStyle = g
        ctx.fillRect(0, 0, W, H)
      }

      const sx = W / COLS
      const sy = H / ROWS
      const rPos = ripples.map((r) => ({
        x: (r.bx + Math.sin(t * r.sp * 0.5 + r.ph) * r.ox) * W,
        y: (r.by + Math.cos(t * r.sp * 0.4 + r.ph) * r.oy) * H,
        sp: r.sp,
        ph: r.ph,
      }))

      for (let i = 0; i <= COLS; i++) {
        for (let j = 0; j <= ROWS; j++) {
          const bx = i * sx
          const by = j * sy
          let wave = 0
          for (const rp of rPos) {
            const dx = bx - rp.x
            const dy = by - rp.y
            const d = Math.sqrt(dx * dx + dy * dy)
            wave += Math.sin(d * 0.013 - t * rp.sp * 3.2 + rp.ph) / (1 + d * 0.0018)
          }
          wave /= rPos.length
          const alpha = Math.max(0, 0.035 + wave * 0.065)
          const size = Math.max(0, 0.75 + wave * 0.55)
          if (alpha < 0.008) continue
          ctx.beginPath()
          ctx.arc(bx, by, size, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(196,241,53,${alpha.toFixed(3)})`
          ctx.fill()
        }
      }

      for (const s of streaks) {
        s.y += s.spd
        if (s.y < 0) s.y = 1
        if (s.y > 1) s.y = 0
        const alpha = s.op * (0.5 + 0.5 * Math.sin(t * 0.9 + s.ph))
        if (alpha < 0.005) continue
        const y0 = s.y * H
        const x0 = (0.5 - s.len * 0.5) * W
        const x1 = (0.5 + s.len * 0.5) * W
        const lg = ctx.createLinearGradient(x0, 0, x1, 0)
        lg.addColorStop(0, "rgba(196,241,53,0)")
        lg.addColorStop(0.5, `rgba(196,241,53,${alpha.toFixed(3)})`)
        lg.addColorStop(1, "rgba(196,241,53,0)")
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1, y0)
        ctx.strokeStyle = lg
        ctx.lineWidth = 1
        ctx.stroke()
      }

      for (const p of parts) {
        p.ang += p.aspdMax * (0.6 + 0.4 * Math.sin(t + p.ph))
        p.x += Math.cos(p.ang) * p.spd
        p.y += Math.sin(p.ang) * p.spd
        if (p.x < 0) p.x = 1
        if (p.x > 1) p.x = 0
        if (p.y < 0) p.y = 1
        if (p.y > 1) p.y = 0

        const px = p.x * W
        const py = p.y * H
        const alpha = p.op * (0.55 + 0.45 * Math.sin(t * 1.4 + p.ph))

        if (p.sz > 0.7) {
          const gr = ctx.createRadialGradient(px, py, 0, px, py, p.sz * 5)
          gr.addColorStop(0, `rgba(196,241,53,${(alpha * 0.4).toFixed(3)})`)
          gr.addColorStop(1, "rgba(196,241,53,0)")
          ctx.fillStyle = gr
          ctx.beginPath()
          ctx.arc(px, py, p.sz * 5, 0, Math.PI * 2)
          ctx.fill()
        }

        ctx.beginPath()
        ctx.arc(px, py, p.sz, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(196,241,53,${alpha.toFixed(3)})`
        ctx.fill()
      }

      if (frame % 3 === 0) refreshGrain()
      const pat = ctx.createPattern(grain, "repeat")
      if (pat) {
        ctx.fillStyle = pat
        ctx.globalCompositeOperation = "overlay"
        ctx.fillRect(0, 0, W, H)
        ctx.globalCompositeOperation = "source-over"
      }

      const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.9)
      vg.addColorStop(0, "rgba(0,0,0,0)")
      vg.addColorStop(1, "rgba(0,0,0,0.6)")
      ctx.fillStyle = vg
      ctx.fillRect(0, 0, W, H)

      rafId = requestAnimationFrame(draw)
    }

    rafId = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener("resize", resize)
    }
  }, [])

  return <canvas ref={canvasRef} className="hero-canvas" aria-hidden="true" />
}
