// A visual cue describes what to notice, not a claim about a character's origin.
// Both the spelling and the actual word must be in the cumulative course.
import {kanjiReading} from '../../kanjiWords'
import {exampleWord} from '../../levelGuard'

export const paths = [
  {title:'One little square', steps:[
    ['口','くち','mouth','Trace a square in the air. Open your mouth in the same shape.','n5v077','mouth'],
    ['日','ひ','day','Draw one line across the box. Think of a day on a calendar.','n5v1392','day'],
    ['目','め','eye','Now put two lines inside. Think of an eye between two lids.','n5v073','eye'],
    ['白い','しろい','white','Look at 日 again. A small stroke on top catches the white light.','n5v316','white'],
    ['百','ひゃく','one hundred','Stretch a line across the top of 白. Imagine a hundred sheets of white paper.','n5v477','hundred'],
    ['古い','ふるい','old','Find the original square again. Place 十 above it, like the roof of an old house.','n5v493','old'],
    ['早い','はやい','early','Put 十 below 日. The sun is already up early.','n5v456','early'],
    ['朝','あさ','morning','Find 早 on the left, with an extra 十 above it. The moon is still visible in the morning.','n5v091','morning'],
  ]},
  {title:'Fire & flowers', steps:[
    ['花','はな','flower','Look for the two shoots at the top of the flower.','n5v453','flower'],
    ['山','やま','mountain','Follow the three peaks. The middle peak is tallest.','n5v548','peak'],
    ['火よう日','かようび','Tuesday','The first sign means fire. Read it as か in the name of this weekday.','n5v209','fire'],
    ['火','ひ','fire','Look at the sparks on either side. Say ひ for fire on its own.','n4_279','fire'],
    ['花火','はなび','fireworks','Two characters make one word. Here the sound changes from ひ to び.','n4_640','burst','花 + 火'],
    ['火山','かざん','volcano','Fire meets mountain. Listen for the different readings か and ざん.','n2_256','lava','火 + 山'],
    ['炎','ほのお','flame','Stack two fire shapes to form one character. Read the whole shape as ほのお.','n3v1475','flame','火 + 火'],
  ]},
  {title:'Into the woods', steps:[
    ['木','き','tree','Trace the trunk down the middle, then follow the branches.','n5v216','tree'],
    ['休む','やすむ','to rest','Imagine a person leaning beside a tree for a rest.','n5v546','rest','人 + 木'],
    ['林','はやし','woods','Two trees side by side fit inside one square.','n4_189','woods','木 + 木'],
    ['森','もり','forest','Add a treetop above the pair. Three trees suggest a forest.','n4_257','forest','木 + 林'],
  ]},
]

export function lessonSteps(index, level) {
  return paths[index].steps.filter(([word]) =>
    word === kanjiReading('n5k025','N5','火')?.word || exampleWord(word,level))
}
