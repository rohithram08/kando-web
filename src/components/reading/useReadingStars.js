import {useCallback, useEffect, useRef, useState} from 'react'
import {post} from '../../api/client'

function validStars(values) {
  return Object.fromEntries(Object.entries(values || {}).filter(([key,value]) =>
    /^(0|[1-9]\d{0,2})$/.test(key) && [1,2,3].includes(value)))
}

function read(key) {
  try {
    const raw=JSON.parse(localStorage.getItem(key) || '{}')
    // Import the original device-only map once when the learner returns.
    return {generation:raw.generation || 0, stars:validStars(raw.stars || raw)}
  } catch { return {generation:0,stars:{}} }
}

export function mergeStars(current, incoming) {
  if (current.generation !== incoming.generation)
    return current.generation > incoming.generation ? current : incoming
  const stars={...current.stars}
  for (const [key,value] of Object.entries(incoming.stars))
    stars[key]=Math.max(value,stars[key] || 0)
  return {generation:current.generation,stars}
}

// ReadingPage remounts practice for each account and level.
export function useReadingStars(owner,level) {
  const key='kando:sentence-stars:v1:'+(owner||'guest')+':'+level
  const [state,setState]=useState(()=>read(key))
  const current=useRef(state)
  const [status,setStatus]=useState(owner?'Syncing…':'Saved on this device.')
  const running=useRef(null)
  const persist=useCallback(next=>{
    current.current=next
    setState(next)
    try { localStorage.setItem(key,JSON.stringify(next)); return true } catch { return false }
  },[key])
  const sync=useCallback(async ()=>{
    if(!owner) return
    running.current?.abort()
    const request=new AbortController()
    running.current=request
    setStatus('Syncing…')
    const local=mergeStars(current.current,read(key))
    try {
      const response=await post('/reading/practice/sync',{owner,level,...local},{signal:request.signal})
      if(request.signal.aborted)return
      if(response?.owner!==owner || response.level!==level ||
         !Number.isInteger(response.generation) || response.generation<local.generation || !response.stars)
        throw new Error('Unexpected practice response')
      const remote={generation:response.generation,stars:validStars(response.stars)}
      persist(mergeStars(mergeStars(current.current,read(key)),remote))
      setStatus('Saved to your account.')
    } catch {
      if(!request.signal.aborted)setStatus('Sync pending. Reconnect or retry.')
    }
  },[key,owner,level,persist])
  useEffect(()=>{
    if(!owner)return
    sync()
    window.addEventListener('online',sync)
    window.addEventListener('focus',sync)
    return ()=>{
      running.current?.abort()
      window.removeEventListener('online',sync)
      window.removeEventListener('focus',sync)
    }
  },[owner,sync])
  function award(group,stars) {
    const base=mergeStars(current.current,read(key))
    const stored=persist(mergeStars(base,{generation:base.generation,stars:{[group]:stars}}))
    if(owner)sync()
    else if(!stored)setStatus('Progress available for this session only.')
  }
  return {stars:state.stars,award,status,sync}
}
