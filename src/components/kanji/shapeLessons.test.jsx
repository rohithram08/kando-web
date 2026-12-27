import React from 'react'
import {describe,it,expect,vi} from 'vitest'
import {render,screen,fireEvent} from '@testing-library/react'
import {lessonSteps} from './lessonPaths.js'
import ShapeLessons from './ShapeLessons'

vi.mock('../../services/audioService',()=>({audioService:{speak:vi.fn(),stop:vi.fn()}}))
describe('Picture lessons',()=>{
  it('keeps later course spellings out of beginner practice',()=>{
    const words=(i,level)=>lessonSteps(i,level).map(row=>row[0])
    expect(words(0,'N5')).toEqual(['口','日','目','白い','百','古い','早い'])
    expect(words(0,'N4')).toContain('朝')
    expect(words(1,'N5')).not.toContain('花火')
    expect(words(1,'N4')).toContain('花火')
    expect(words(1,'N4')).not.toContain('火山')
    expect(words(1,'N2')).toContain('火山')
    expect(words(1,'N2')).not.toContain('炎')
    expect(words(1,'N1')).toContain('炎')
    expect(words(2,'N4')).toEqual(['木','休む','林','森'])
  })
  it('hides both pronunciation and spelling until reveal and saves only on request',async()=>{
    const onPractice=vi.fn()
    const row={id:'test',kanji:'口'}
    render(<ShapeLessons items={[row]} level="N5" activeLang="en" onPractice={onPractice}/>)
    fireEvent.click(screen.getByText('Test myself'))
    expect(screen.queryByText('くち')).toBeNull()
    expect(screen.queryByText('口')).toBeNull()
    fireEvent.click(screen.getByText('Reveal answer'))
    expect(screen.getByText('くち')).toBeTruthy()
    expect(onPractice).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('Mark practiced'))
    expect(await screen.findByText('Practiced ✓')).toBeTruthy()
    expect(onPractice).toHaveBeenCalledWith(row)
    fireEvent.keyDown(screen.getByText('Next'),{key:'ArrowRight'})
    expect(screen.getByText('ひ')).toBeTruthy()
  })
})
