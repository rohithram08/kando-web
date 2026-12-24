import type {PointerEvent,MouseEvent} from 'react'

// Keep vertical scrolling, pinch zoom and nested controls available.
// A gesture can reveal or navigate. It never writes a review grade.
export function cardSwipe(onSwipe:(step:number)=>void) {
  return {
    onPointerDown(e:PointerEvent<HTMLElement>) {
      const el=e.currentTarget
      delete el.dataset.gesture
      if (!e.isPrimary || e.button!==0 || (e.target as HTMLElement).closest('button,a,input,select,textarea,summary,label')) return
      el.dataset.gesture=[e.pointerId,e.clientX,e.clientY].join(',')
      el.setPointerCapture?.(e.pointerId)
    },
    onPointerCancel(e:PointerEvent<HTMLElement>) {delete e.currentTarget.dataset.gesture},
    onPointerUp(e:PointerEvent<HTMLElement>) {
      const el=e.currentTarget
      const [id,x,y]=(el.dataset.gesture||'').split(',').map(Number)
      delete el.dataset.gesture
      const dx=e.clientX-x
      if(!e.isPrimary || id!==e.pointerId || Math.abs(dx)<60 || Math.abs(dx)<1.6*Math.abs(e.clientY-y))return
      el.dataset.swipeUntil=String(Date.now()+400)
      onSwipe(dx<0?1:-1)
    },
    onClickCapture(e:MouseEvent<HTMLElement>) {
      if(e.detail && Number(e.currentTarget.dataset.swipeUntil)>Date.now()){
        e.preventDefault()
        e.stopPropagation()
        delete e.currentTarget.dataset.swipeUntil
      }
    }
  }
}
