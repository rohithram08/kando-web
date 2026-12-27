import {it,expect,vi} from 'vitest'
import {loadCurriculumLocale} from '../../i18n/translationResolver'
import {wordMeaning,machineMeaning,sentenceMeaning} from '../wordLanguage'

it('loads a selected pack once, skips rejected entries and never reuses the previous language',async()=>{
  const fetchPack=vi.fn(async()=>({ok:true,json:async()=>({n5v079:'gato',n5v078:null})}))
  vi.stubGlobal('fetch',fetchPack)
  try {
    await loadCurriculumLocale('en')
    expect(wordMeaning('n5v079','cat','en')).toEqual('cat')
    expect(fetchPack).not.toHaveBeenCalled()
    await Promise.all([loadCurriculumLocale('es'),loadCurriculumLocale('ES')])
    expect(fetchPack).toHaveBeenCalledTimes(1)
    expect(fetchPack).toHaveBeenCalledWith('/data/meanings/v1/es.json')
    expect(wordMeaning('n5v079','cat','es')).toBe('gato')
    expect(machineMeaning('n5v079','es')).toBe(true)
    expect(machineMeaning('n5v078','es')).toBe(false)
    expect(wordMeaning('n5v078','dog','es')).toBe('dog')
    expect(wordMeaning('n5v079','cat','en')).toBe('cat')
    expect(sentenceMeaning('n5v079','The cat sleeps.','es')).toBe('The cat sleeps.')
    expect(machineMeaning('n5v680','ta')).toBe(true)
    expect(machineMeaning('n5v001','hi')).toBe(false)
  } finally {vi.unstubAllGlobals()}
})
