import { useLayoutEffect, useRef, useState } from 'react'

/**
 * Keeps its content inside the window by sliding it sideways by the minimum amount (8px margin).
 * Each floating layer is wrapped on its own, so narrow layers stay centred on the pet.
 */
export function Fit({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [dx, setDx] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const left = r.left - dx, right = r.right - dx
    const next = left < 8 ? 8 - left : right > globalThis.innerWidth - 8 ? globalThis.innerWidth - 8 - right : 0
    if (Math.abs(next - dx) > 0.5) setDx(next)
  })
  return <div ref={ref} className="dsh-pets-fit" style={dx ? { transform: `translateX(${Math.round(dx)}px)` } : undefined}>{children}</div>
}
