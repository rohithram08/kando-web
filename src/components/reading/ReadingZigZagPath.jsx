import React, { useCallback, useLayoutEffect, useRef, useState } from 'react'
import './readingPath.css'
import { focusReaderItem, readerKey, useReaderSwipe } from './readerNavigation'

/**
 * Interactive Zig-Zag Joint Path container.
 * Measures circular node anchors cleanly via ResizeObserver and draws smooth
 * SVG S-joints connecting alternating Left <-> Right stepping stones.
 */
export default function ReadingZigZagPath({ children, className = '', pathRef = null, onTurn = null }) {
  const ownRef = useRef(null)
  const containerRef = pathRef || ownRef
  const swipe = useReaderSwipe(step => onTurn?.(step))

  function navigatePath(event) {
    if (!readerKey(event) || !event.target.matches('.reading-stop')) return
    const nodes = Array.from(containerRef.current.querySelectorAll('.reading-stop'))
    const index = nodes.indexOf(event.target)
    if (event.key === 'PageDown' || event.key === 'PageUp') {
      if (!onTurn) return
      event.preventDefault()
      if (!event.repeat) onTurn(event.key === 'PageDown' ? 1 : -1)
      return
    }
    const target = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: nodes.length - 1 }[event.key]
    if (typeof target !== 'number') return
    event.preventDefault()
    if (nodes[target]) focusReaderItem(nodes[target], 'nearest')
  }
  const [joints, setJoints] = useState([])
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 })

  const measureJoints = useCallback(() => {
    const container = containerRef.current
    if (!container) return
    const box = container.getBoundingClientRect()
    if (!box.width || !box.height) return

    const circles = Array.from(container.querySelectorAll('[data-zigzag-circle]'))
    if (circles.length < 2) {
      setDimensions({ width: box.width, height: box.height })
      setJoints([])
      return
    }

    const nextJoints = []
    for (let i = 0; i < circles.length - 1; i++) {
      const a = circles[i].getBoundingClientRect()
      const b = circles[i + 1].getBoundingClientRect()
      const x1 = a.left - box.left + a.width / 2
      const y1 = a.top - box.top + a.height / 2
      const x2 = b.left - box.left + b.width / 2
      const y2 = b.top - box.top + b.height / 2
      const dy = y2 - y1
      const cY1 = y1 + dy * 0.55
      const cY2 = y2 - dy * 0.55
      const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${cY1.toFixed(1)}, ${x2.toFixed(1)} ${cY2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`

      const currState = circles[i].getAttribute('data-zigzag-state') || 'upcoming'
      const nextState = circles[i + 1].getAttribute('data-zigzag-state') || 'upcoming'
      let jointState = 'upcoming'
      if (currState === 'mastered' && (nextState === 'mastered' || nextState === 'completed')) {
        jointState = 'mastered'
      } else if (currState === 'mastered' || currState === 'completed') {
        jointState = nextState === 'active' ? 'active' : 'completed'
      } else if (nextState === 'active') {
        jointState = 'active'
      }

      nextJoints.push({ id: `joint-${i}`, d, state: jointState })
    }

    setDimensions({ width: box.width, height: box.height })
    setJoints(nextJoints)
  }, [containerRef])

  useLayoutEffect(() => {
    measureJoints()
    const container = containerRef.current
    if (!container) return

    let observer
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => measureJoints())
      observer.observe(container)
    }
    window.addEventListener('resize', measureJoints)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measureJoints)
    }
  }, [children, containerRef, measureJoints])

  return (
    <div ref={containerRef} className={`reading-path zigzag-trail ${className}`} onKeyDown={navigatePath} {...swipe}>
      {joints.length > 0 && dimensions.width > 0 && dimensions.height > 0 && (
        <svg
          className="zigzag-svg"
          viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {joints.map((joint) => (
            <g key={joint.id}>
              <path className="zigzag-joint-rail" d={joint.d} />
              <path className="zigzag-joint-path" data-state={joint.state} d={joint.d} />
            </g>
          ))}
        </svg>
      )}
      <div className="zigzag-rows">{children}</div>
    </div>
  )
}
