const nouns={'t-rex':'dinosaur','wrapped-gift':'present','red-apple':'apple'}
const name=word=>nouns[word]||word.replaceAll('-',' ')
export const special={
  '竜頭蛇尾':'A roaring dragon races ahead, but its tail shrinks to a tiny snake. A bold start ends weakly.',
  '矛盾':'Two judges weigh opposite claims. Each says the other cannot be true. The scales tip back and forth.',
  '四面楚歌':'The compass spins. Unfriendly voices come from all four directions. There is no ally in sight.',
  '払拭':'A sponge sweeps across a foggy mirror. The doubt disappears with the last streak.',
  '優柔不断':'The compass needle swings left and right. Even at the crossroads it cannot choose a direction.',
  '脆弱':'A paper shield folds in the breeze. Imagine how vulnerable it would be.',
  '臨機応変':'The path changes with every step. A quick turn of the compass finds a new way through.',
  '意外':'A tiny surprise jumps out of the last sound. You never expected that ending.',
  '宿題':'A book follows you home from school. The pages open on your desk before you can hide.',
  '影響':'A small swirl spins the leaves around it. Look at how one movement affects the others.',
  '傾向':'Plot one point per sound. The dots start to lean in the same direction. You have spotted a trend.',
  '橋':'Imagine stepping across the bridge on ha and reaching the far side on shi.',
  '漫画':'A comic opens with a big man sound. On ga the next panel springs to life.',
  '数学':'Slide the beads to count the sounds. Each beat solves part of the maths problem.',
  '天気':'Look up at the sky. Say ten, then ki as the weather changes.',
  '機会':'A key appears just as a tiny door opens. Catch the opportunity before it closes.',
  '大好き':'Imagine a heart that grows with every sound until it fills the page.',
  '鍵':'A key clicks twice in a lock. Ka turns it and gi opens the door.',
  '時計':'Count to, ke, i as three ticks on an imaginary clock.',
  '帽子':'A hat bounces twice on the long first sound and settles on shi.',
  '私':'The mirror asks “Who is wa-ta-shi?” Point at your own reflection and say “Me!”',
  'あなた':'Imagine handing a friend a note. It says “A-na-ta!” Point to the friend as you say “you”.',
  '食べる':'A talking fork chants ta-be-ru. Every time it reaches ru, another bite vanishes.',
  '飲む':'Two bubbles pop in a glass. Sip on no, swallow on mu.',
  '学校':'A school bell rings ga, pauses for one beat, then holds kō until the doors open.',
  '猫':'A cat follows a trail of ice cubes. Call ne for the cat and ko for the cold cube.',
  '水':'A tiny orange splashes into water. Hear mi as it falls and zu as the ripples spread.',
  'パン':'The bread lands with a soft pan! Hold the last nasal sound for a beat.',
  '小さい':'A tiny ant sneezes chi-i-sa-i. Each beat makes its footsteps smaller.',
  '帰る':'A little frog hops home in three jumps. Say ka, e, ru as it lands.'
}
export function story(card){
  if(card.flag)return ''
  const [actor,focus,prop]=card.scene
  const first=card.clue[0],last=card.clue.at(-1)
  const steps=card.beats.join(' · ')
  const mission='Say '+steps+' and recall “'+card.meaning+'”.'
  const picture=name(focus)
  const partner=name(actor)
  const hooks={
    books:'A stack of books opens one page per beat.',
    'light-bulb':'The bulb flashes as the last clue makes sense.',
    calendar:'A new picture appears on the calendar each day.',
    family:'The family passes a sound from person to person.',
    compass:'A compass points from the first clue to the last.',
    key:'Each beat turns the key a little farther.',
    pencil:'A pencil sketches the word one sound at a time.',
    'open-book':'The sound clues jump out of a storybook.',
    'hourglass-not-done':'Say the clues before the last grain of sand falls.',
    footsteps:'Step on one footprint per sound.',
    abacus:'Slide a bead across the abacus for each beat.',
    'money-bag':'Drop a coin into the bag for each sound.',
    'repeat-button':'Loop the sound trail twice and hide it.',
    'world-map':'Trace a path across the map, stopping at each sound.',
    'puzzle-piece':'Each sound snaps into place like a puzzle piece.',
    'balance-scale':'Balance the first sound against the last one.',
    'alarm-clock':'An alarm rings in the rhythm of the word.',
    seedling:'A seed sprouts another leaf with each beat.',
    'musical-notes':'Sing the clues to an imaginary tune.',
    'chart-increasing':'Each beat adds a taller bar to the chart.',
    'magnifying-glass-tilted-left':'Find each clue under the magnifying glass.',
    'speech-balloon':'The speech bubble fills up one sound at a time.',
    'thought-balloon':'A thought bubble catches each sound as it floats past.',
  }
  const route=card.clue.length===1
    ? 'Tap the '+first+' once for '+card.beats[0]+'.'
    : 'Start with '+first+' ('+card.beats[0]+') and finish with '+last+' ('+card.beats.at(-1)+').'
  const trail='The '+partner+' touches the '+name(prop)+'. '+route
  if(special[card.word])return special[card.word]+(card.duplicate?' '+trail:'')
  if(card.component){
    const [character,gloss]=card.component
    return 'Spot '+character+' ('+gloss+') inside the word. Use the '+picture+' to recall that part first. '+trail+' '+mission
  }
  const actions=['uncovers','draws','points to','dreams about','looks for','finds']
  const intro=hooks[focus]||'The '+partner+' '+actions[card.index%6]+' the '+picture+'.'
  return intro+' '+trail+' '+mission
}
export const modes=['Picture → word','Word → meaning','Meaning → word','Missing word','Picture only','Picture → reading']
// Quoted classroom questions teach the form of a word. They are kept out of
// usage examples, translations and cloze exercises. Only use the current
// catalog reading here, since the display spelling may contain advanced kanji.
export function classroomLine(card){
  if(card.flag || card.example)return null
  const term=card.reading.split(' / ')[0]
  const quote='「'+term+'」'
  const advanced=['N3','N2','N1'].includes(card.level)
  if(/^[～－]/.test(card.word))
    return [quote+'の前に何が来ますか。','What comes before “'+term+'”?','Try adding a word or a number before this ending.']
  if(/[～－]$/.test(card.word))
    return [quote+'の後に何が来ますか。','What comes after “'+term+'”?','Try completing this expression.']
  if(card.duplicate)
    return [quote+'のいみがわかりますか。','Do you know the meaning of “'+term+'”?','Compare the meaning here with another card for this spelling.']
  if(card.beats.length>=6 || /[。？！]$/.test(card.word))
    return ['もういちど'+quote+'といってください。','Please say “'+term+'” once more.','Read slowly, then say it again without looking.']
  if(advanced && card.index%3===0)
    return [quote+'を使って文を作ってください。','Please make a sentence using “'+term+'”.','Try saying it about your day.']
  if(card.index%3===1)
    return [quote+'と書いてください。','Please write “'+term+'”.','Cover the word and try writing it from memory.']
  return [quote+'といいましたか。','Did you say “'+term+'”?','Repeat the word and give its meaning from memory.']
}
export function gap(card){
  if(card.flag)return null
  const [text,,translation]=card.example||[]
  if(!text || !translation)return null
  for(const form of [card.word,card.reading.split(' / ')[0]]){
    if(form.length>=2 && text.split(form).length===2)return [text.replace(form,' ＿＿ '),translation]
  }
  return null
}
export function choices(card,all){
  if(card.flag)return []
  const distractors=[]
  const spelling=new Set([card.word]),meaning=new Set([card.meaning]),sound=new Set([card.reading])
  for(let i=1;i<all.length&&distractors.length<3;i++){
    const c=all[(i+card.index*17)%all.length]
    if(c.flag||spelling.has(c.word)||meaning.has(c.meaning)||sound.has(c.reading))continue
    distractors.push(c);spelling.add(c.word);meaning.add(c.meaning);sound.add(c.reading)
  }
  const pos=crypto.getRandomValues(new Uint8Array(1))[0]%4
  distractors.splice(pos,0,card)
  return distractors
}
export function note(card){
  if(card.beats.includes('っ'))return 'Pause for one beat before the next consonant.'
  if(card.beats.includes('ー'))return 'Hold the previous vowel for one more beat.'
  if(card.beats.includes('ん'))return 'Give ん a beat of its own.'
  if(card.beats.some(b=>b.length>1))return 'Say the small kana together with the preceding sound.'
  return 'Tap once for each sound picture, then say the whole word smoothly.'
}
