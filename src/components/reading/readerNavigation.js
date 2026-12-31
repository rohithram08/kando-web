import { useLayoutEffect, useRef } from 'react'

export function focusReaderItem(element, block = 'center') {
  if (!element) return
  element.focus({ preventScroll: true })
  element.scrollIntoView?.({ block, inline: 'nearest', behavior: 'instant' })
}

// Keep page turns and returns local to this path. Loading and star sync must
// never move focus away from search, audio controls or a different screen.
export function usePathFocus() {
  const path = useRef(null)
  const pending = useRef(null)
  useLayoutEffect(() => {
    if (pending.current === null || !path.current) return
    const nodes = path.current.querySelectorAll('.reading-stop')
    const target = nodes[pending.current < 0 ? nodes.length - 1 : pending.current]
    if (target) {
      pending.current = null
      focusReaderItem(target)
    }
  })
  return { path, pending }
}

export function readerKey(event) {
  return !event.defaultPrevented && !event.isComposing && !event.nativeEvent?.isComposing &&
    !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey &&
    !event.target.closest('input, textarea, select, [contenteditable], [role="slider"]')
}

// A horizontal touch drag can turn a page. Keep native taps, text selection,
// browser-edge gestures, vertical scrolling and pinch zoom independent.
export function useReaderSwipe(turn) {
  const start = useRef(null)
  const suppressClick = useRef(false)
  return {
    style: { touchAction: 'pan-y pinch-zoom' },
    onPointerDown(event) {
      start.current = null
      suppressClick.current = false
      if (event.pointerType !== 'touch' || !event.isPrimary || event.clientX < 24 ||
          event.clientX > window.innerWidth - 24 ||
          event.target.closest('a, input, select, textarea, button:not(.reading-stop), [role="button"]')) return
      start.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    },
    onPointerCancel() { start.current = null },
    onPointerUp(event) {
      const from = start.current
      start.current = null
      if (!from || event.pointerId !== from.id || window.getSelection()?.toString()) return
      const dx = event.clientX - from.x
      if (Math.abs(dx) < 72 || Math.abs(dx) < 2 * Math.abs(event.clientY - from.y)) return
      suppressClick.current = true
      turn(dx < 0 ? 1 : -1)
    },
    onClickCapture(event) {
      if (suppressClick.current && event.detail) {
        suppressClick.current = false
        event.preventDefault()
        event.stopPropagation()
      }
    },
  }
}
