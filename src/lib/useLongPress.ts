import { useRef, type PointerEvent } from 'react'

/**
 * Press-and-hold handlers. Right-click (and Android's own long-press menu event)
 * triggers the same action, so it also works with a mouse.
 * `wasHeld()` tells a click handler to ignore the click that ends a hold.
 */
export function useLongPress(onHold: (() => void) | null, ms = 500) {
  const timer = useRef<number | null>(null)
  const held = useRef(false)
  const start = useRef({ x: 0, y: 0 })

  const cancel = () => {
    if (timer.current != null) window.clearTimeout(timer.current)
    timer.current = null
  }
  const fire = () => {
    cancel()
    if (held.current || !onHold) return
    held.current = true
    navigator.vibrate?.(30)
    onHold()
  }

  return {
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        held.current = false
        if (!onHold || e.button > 0) return
        start.current = { x: e.clientX, y: e.clientY }
        cancel()
        timer.current = window.setTimeout(fire, ms)
      },
      onPointerMove: (e: PointerEvent) => {
        if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) cancel()
      },
      onPointerUp: cancel,
      onPointerLeave: cancel,
      onPointerCancel: cancel,
      onContextMenu: (e: { preventDefault: () => void }) => {
        if (!onHold) return
        e.preventDefault()
        fire()
      },
    },
    wasHeld: () => held.current,
  }
}
