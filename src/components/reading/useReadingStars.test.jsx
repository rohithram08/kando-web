import {act,renderHook,waitFor} from '@testing-library/react'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {post} from '../../api/client'
import {useReadingStars,mergeStars} from './useReadingStars'

vi.mock('../../api/client',()=>({post:vi.fn()}))
describe('reader practice synchronization',()=>{
  const key='kando:sentence-stars:v1:a:N5'
  beforeEach(()=>{localStorage.clear();vi.resetAllMocks()})
  afterEach(()=>localStorage.clear())
  it('keeps the highest result per set and honors server resets',()=>{
    const local={generation:0,stars:{0:3,1:2}}
    expect(mergeStars(local,{generation:0,stars:{0:1,2:2}}).stars).toEqual({0:3,1:2,2:2})
    expect(mergeStars(local,{generation:1,stars:{}}).stars).toEqual({})
  })
  it('imports old local stars, merges another device and retries on reconnect',async()=>{
    localStorage.setItem(key,JSON.stringify({0:2}))
    post.mockRejectedValueOnce(new Error('offline')).mockImplementation(async (_,data)=>({...data,stars:{...data.stars,3:3}}))
    const {result,unmount}=renderHook(()=>useReadingStars('a','N5'))
    await waitFor(()=>expect(result.current.status).toContain('pending'))
    expect(result.current.stars).toEqual({0:2})
    act(()=>window.dispatchEvent(new Event('online')))
    await waitFor(()=>expect(result.current.stars).toEqual({0:2,3:3}))
    await act(async()=>result.current.award(3,1))
    expect(result.current.stars[3]).toBe(3)
    expect(post.mock.calls.at(-1)[1]).toEqual({owner:'a',level:'N5',generation:0,stars:{0:2,3:3}})
    unmount()
  })
  it('never sends guest scores or accepts another account response',async()=>{
    const guest=renderHook(()=>useReadingStars(null,'N5'))
    act(()=>guest.result.current.award(0,3))
    expect(post).not.toHaveBeenCalled()
    guest.unmount()
    post.mockResolvedValue({owner:'b',level:'N5',generation:1,stars:{0:3}})
    const {result,unmount}=renderHook(()=>useReadingStars('a','N5'))
    await waitFor(()=>expect(result.current.status).toContain('pending'))
    expect(result.current.stars).toEqual({})
    unmount()
  })
})
