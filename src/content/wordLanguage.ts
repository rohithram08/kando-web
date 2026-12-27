import {getCurriculumTranslation} from '../i18n/translationResolver'
import ta from '../../content/translations/ta/vocabulary.json'
import hi from '../../content/translations/hi/vocabulary.json'
import en from '../../content/translations/en/vocabulary.json'
type Line = {machine?:boolean;meaning?:string;example?:string}
const resources:Record<string,Record<string,Line>>={ta,hi,en}
export function wordMeaning(id:string,meaning:string,language:string) {
  if(language==='en') return meaning
  return (resources[language]?.[id] || getCurriculumTranslation(id,language))?.meaning || meaning
}
export function machineMeaning(id:string,language:string) {
  return language!=='en' && (resources[language]?.[id] || getCurriculumTranslation(id,language))?.machine===true
}
export function sentenceMeaning(id:string,english:string|undefined,language:string) {
  // A replacement sentence must never inherit the unrelated original translation.
  if(!english || language==='en' || english!==resources.en[id]?.example) return english
  return resources[language]?.[id]?.example || english
}
