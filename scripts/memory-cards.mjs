// Build the same ordered index for account and guest study. Never deduplicate by spelling.
import fs from 'node:fs'
import {toHiragana,toRomaji} from 'wanakana'
import {icons as openmoji} from '@iconify-json/openmoji'
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const bridges=read('scripts/picture-bridges.json')
const overrides=read('scripts/illustration-overrides.json')
const cues=read('scripts/meaning-cues.json')
const anchors=Object.entries({
  family:'mother father sister son family parent brother daughter grandmother grandfather aunt uncle sibling cousin child husband wife relative niece nephew',
  calendar:'Monday Tuesday Wednesday Thursday Friday Saturday Sunday month January February March April June July August September October November December week yesterday tomorrow weekend',
  abacus:'zero one two three four five six seven eight nine ten hundred thousand million number counter first second third fourth fifth sixth seventh eighth ninth tenth',
  'red-question-mark':'why who where how which what question ask reason',
  handshake:'meet visit introduce guest visitor greet exchange together lend borrow rent promise',
  'money-bag':'wallet purse cash currency yen pay charge fee bank coin deposit price',
  'running-shoe':'shoes shoe footwear boot boots walk walking run',
  'glass-of-milk':'milk dairy cream',
  'cup-with-straw':'cup glass juice soda beverage drink',
  house:'apartment building residence roof wall floor kitchen hall entrance room house window door garden balcony ceiling',
  'bust-in-silhouette':'head adult lady woman man boy girl youth citizen people person someone individual',
  'open-book':'katakana hiragana dictionary kanji kana alphabet syllable grammar language meaning words vocabulary read expression translation',
  'cherry-blossom':'flower bloom cherry blossom spring petals',
  bus:'traffic bus intersection taxi crossing vehicle road route street highway tram railway',
  soap:'soap wash clean dirty cleaning detergent scrub',
  bathtub:'bath bathe bathtub soak',
  shower:'shower rinse',
  'fork-and-knife':'food sweet breakfast meal lunch dinner restaurant delicious taste cook hungry eating fruit',
  'stop-sign':'no never refusal refuse deny prohibit stop finish enough against',
  hospital:'pain hurt painful sick illness medicine healthy doctor dental hospital fever patient sore',
  'musical-notes':'song sound music voice listen loud noise dance instrument concert sing',
  'graduation-cap':'study school learn teacher classroom education teach exam knowledge student lecture lesson test training',
  'world-map':'Japan America France India England Italy Germany Korea China country town city place area region island village prefecture district capital',
  'straight-ruler':'wide narrow tall long thin thick short deep large small size width length high low nearby distance height',
  'thought-balloon':'think feel idea hope want wish feeling emotion mind imagine believe suppose forget remember opinion',
  'hourglass-not-done':'time soon still already almost moment now often duration period delay wait early late recently immediately gradually finally',
  'repeat-button':'also usually normally same change turn again repeat next return then another more twice'
}).flatMap(([pic,list])=>list.toLowerCase().split(' ').map(token=>[token,pic]))
const reference = new Set('n3v558 n3v1314 n2_395 n2_1207 n1_568 n1_896 n5v160 n5v299 n5v632 n5v942 n5v957 n4_573 n4_914 n4_1138 n4_1174 n3v608 n3v640 n3v684 n3v721 n3v739 n3v1324 n3v1399 n3v1617 n2_922 n2_1115 n1_790 n1_813 n1_837 n1_1042 n5v319 n5v843 n5v956 n4_193 n4_1208 n3v323 n3v889 n3v994 n3v1018 n3v1019 n3v1036 n2_497 n2_551 n2_1391 n1_149 n1_1087 n1_1452 n2_1492 n1_358 n1_365 n1_1090'.split(' '))
const levels=[5,4,3,2,1]
// Use a known component as a secondary clue only. A kanji gloss never
// establishes the translation of an entire compound.
const characters=read('content/translations/en/kanji.json')
const components=new Map()
const raw=levels.flatMap(n=>read('content/vocabulary/n'+n+'.json'))
const en=read('content/translations/en/vocabulary.json'),ta=read('content/translations/ta/vocabulary.json')
const seen=new Map(),art={},used=new Set(),notes=[],totals=[]
const labels="あ:ame:umbrella:rain い:inu:dog:dog う:usagi:rabbit:rabbit え:enpitsu:pencil:pencil お:onigiri:rice-ball:rice_ball\nか:kasa:umbrella-with-rain-drops:umbrella き:ki:deciduous-tree:tree く:kuma:bear:bear け:keki:shortcake:cake こ:kori:ice:ice\nさ:sakana:fish:fish し:shika:deer:deer す:suika:watermelon:watermelon せ:sekai:globe-showing-asia-australia:world そ:sora:sun-behind-cloud:sky\nた:tako:octopus:octopus ち:chizu:world-map:map つ:tsuki:crescent-moon:moon て:te:raised-hand:hand と:tori:bird:bird\nな:nasu:eggplant:eggplant に:ninjin:carrot:carrot ぬ:nuigurumi:teddy-bear:teddy ね:neko:cat:cat の:noto:notebook:notebook\nは:hana:cherry-blossom:flower ひ:hi:fire:fire ふ:fune:ship:ship へ:hebi:snake:snake ほ:hoshi:star:star\nま:mame:beans:beans み:mikan:tangerine:orange む:mushi:bug:bug め:me:eye:eye も:momo:peach:peach\nや:yama:mountain:mountain ゆ:yuki:snowflake:snow よ:yoru:night-with-stars:night\nら:raion:lion:lion り:ringo:red-apple:apple る:rubi:gem-stone:ruby れ:remon:lemon:lemon ろ:roketto:rocket:rocket\nわ:wani:crocodile:crocodile を:o:orange-circle:ring ん:nn:speaker-low-volume:hum\nが:gakkou:school:school ぎ:gita:guitar:guitar ぐ:gurobu:baseball:baseball げ:geta:thong-sandal:sandal ご:gohan:cooked-rice:rice\nざ:zakuro:cherries:cherries じ:jitensha:bicycle:bicycle ず:zubon:jeans:jeans ぜ:zebura:zebra:zebra ぞ:zou:elephant:elephant\nだ:dango:dango:dumplings ぢ:jishaku:magnet:magnet づ:tsuzumi:drum:drum で:densha:train:train ど:doa:door:door\nば:banana:banana:banana び:bin:baby-bottle:bottle ぶ:budou:grapes:grapes べ:beru:bell:bell ぼ:boushi:top-hat:hat\nぱ:pan:bread:bread ぴ:piano:musical-keyboard:piano ぷ:purin:custard:pudding ぺ:pen:pen:pen ぽ:posuto:postbox:mailbox\nきゃ:kyabetsu:leafy-green:cabbage きゅ:kyuuri:cucumber:cucumber きょ:kyoryu:t-rex:dinosaur\nしゃ:shashin:camera:camera しゅ:shuzu:running-shoe:shoe しょ:shoten:books:bookstore\nちゃ:cha:teacup-without-handle:tea ちゅ:churippu:tulip:tulip ちょ:cho:butterfly:butterfly\nじゃ:jagaimo:potato:potato じゅ:jusu:beverage-box:juice じょ:jogi:straight-ruler:ruler\nぎゅ:gyunyu:glass-of-milk:milk ぎょ:gyo:fishing-pole:fishing びょ:byoin:hospital:hospital\nひゃ:hyaku:hundred-points:hundred りゅ:ryu:dragon:dragon りょ:ryoko:luggage:suitcase\nっ:pause:pause-button:pause ー:stretch:musical-note:long_note"
const sounds=Object.fromEntries(labels.split(/\s+/).map(x=>{const [key,,pic,name]=x.split(':');return [key,[pic,name.replaceAll('_',' '),x.split(':')[1]]]}))
const hints=Object.fromEntries("私:mirror あなた:person 彼:boy 彼女:girl 食べる:fork-and-knife 飲む:glass-of-milk 行く:footprints 来る:waving-hand 見る:eyes 聞く:ear 話す:speaking-head 読む:open-book 書く:pencil 買う:shopping-bags 使う:hammer 勉強する:books 仕事する:briefcase 起きる:alarm-clock 寝る:sleeping-face 帰る:house 大きい:elephant 小さい:ant 暑い:sun 寒い:snowman 美味しい:face-savoring-food 面白い:face-with-tears-of-joy かわいい:baby-chick 高い:mountain 安い:coin 難しい:puzzle-piece 易しい:check-mark-button ご飯:cooked-rice パン:bread 水:droplet お茶:teacup-without-handle コーヒー:hot-beverage 学校:school 病院:hospital スーパー:shopping-cart レストラン:fork-and-knife-with-plate 今日:calendar 明日:sunrise 昨日:back-arrow 今:stopwatch 毎日:spiral-calendar 一つ:one-oclock 何:red-question-mark どこ:world-map いつ:alarm-clock だれ:bust-in-silhouette\nsee:eyes watch:watch listen:ear eat:fork-and-knife drink:glass-of-milk smile:grinning-face laugh:face-with-tears-of-joy read:open-book run:person-running sleep:sleeping-face write:pencil walk:footprints swim:person-swimming play:game-die fly:airplane cook:cooking buy:shopping-bags sell:money-bag money:money-bag car:automobile bus:bus work:briefcase speak:speaking-head think:thought-balloon love:red-heart heart:red-heart idea:light-bulb child:child learn:books study:books teach:teacher teacher:teacher student:student family:family home:house house:house time:alarm-clock date:calendar day:sun night:night-with-stars summer:sun weather:sun-behind-cloud winter:snowman rain:umbrella-with-rain-drops snow:snowflake sun:sun moon:full-moon star:star wind:wind-face sea:water-wave ocean:water-wave fire:fire water:droplet tree:deciduous-tree grass:herb flower:blossom book:closed-book paper:page-facing-up letter:envelope phone:telephone pen:pen picture:framed-picture food:cooked-rice meal:cooked-rice rice:cooked-rice tea:teacup-without-handle coffee:hot-beverage apple:red-apple bread:bread music:musical-note sport:soccer-ball game:game-die train:train station:station shop:convenience-store building:office-building travel:luggage country:globe-showing-asia-australia world:globe-showing-asia-australia earth:globe-showing-asia-australia language:speech-balloon word:speech-balloon sound:speaker-high-volume voice:microphone question:red-question-mark answer:check-mark-button important:exclamation-question-mark problem:puzzle-piece change:counterclockwise-arrows-button increase:chart-increasing decrease:chart-decreasing hand:raised-hand foot:foot eye:eye nose:nose mouth:mouth face:slightly-smiling-face person:person dog:dog cat:cat animal:paw-prints bird:bird fish:fish mouse:mouse horse:horse monkey:monkey rabbit:rabbit smile:smiling-face-with-smiling-eyes happy:grinning-face sad:crying-face angry:angry-face surprised:astonished-face cold:cold-face hot:hot-face fast:rocket slow:snail difficult:puzzle-piece easy:check-mark-button strong:flexed-biceps good:thumbs-up bad:thumbs-down red:red-circle green:green-circle yellow:yellow-circle blue:blue-circle white:white-circle black:black-circle right:right-arrow left:left-arrow up:up-arrow down:down-arrow open:unlocked close:locked success:trophy goal:bullseye plan:clipboard law:balance-scale justice:balance-scale company:office-building business:briefcase history:scroll event:calendar city:cityscape road:motorway school:school hospital:hospital doctor:health-worker help:handshake friend:handshake friendship:handshake research:microscope test:memo science:test-tube computer:laptop health:stethoscope idea:light-bulb reason:thought-balloon result:clipboard method:toolbox example:open-book energy:high-voltage light:light-bulb heavy:rock ordinary:house beautiful:cherry-blossom clean:soap remember:brain memory:brain time:stopwatch direction:compass place:round-pushpin location:round-pushpin order:clipboard stop:stop-sign start:chequered-flag finish:chequered-flag".split(/\s+/).map(x=>x.split(':')))
const icons='panda fox frog rabbit koala penguin owl tiger octopus dinosaur robot bear cat dog lion mouse elephant unicorn dolphin turtle whale monkey hamster'.replace('dinosaur','t-rex').split(' ')
const books='open-book books notebook closed-book blue-book memo scroll'.split(' ')
const marks='bookmark shield pencil pen fountain-pen paperclip round-pushpin file-folder'.split(' ')
const props='balloon sparkles rainbow umbrella rocket crown bicycle sailboat kite snowflake strawberry star drum carrot banana watermelon sunflower guitar train red-apple gift pizza'.replace(' gift ',' wrapped-gift ').split(' ')
function use(pic){
  const asset=openmoji.icons[pic]
  if(!asset || /<(?:script|foreignObject|image|style)|\bon\w+=|href=(?!"#)/i.test(asset.body))throw Error('Check icon '+pic)
  art[pic]=asset.body
  return pic
}
const recallFallbacks={},referenceIds=[]
const originals = new Map()
for(const item of raw) originals.set(item.word,(originals.get(item.word)||0)+1)
const safety=/\b(?:suicide|suicidal|murder|kill|sexual|sex|rape|erotic|pornography|genital|prostitute|naked|nude|alcohol|tobacco|cigarettes?|drunk|drunken|violence|weapon|pistol|gun|terrorism|idiot|stupid|abuse|insult|vulgar|bloody|obscene|damn|shit|asshole|hate|death|die|dead)\b/i
const okKana=/^[ぁ-ゖァ-ヶー]+$/u
const words=new Map([['賛成','さんせい'],['CD','しーでぃー'],['DVD','でぃーぶいでぃー'],['ATM','えーてぃーえむ'],['JR','じぇいあーる'],['NHK','えぬえいちけー']])
for(const n of levels){
  const ambiguousComponent=new Set(['道','理','息','細','茶','料','芝','足','本'])
  for(const k of read('content/kanji/n'+n+'.json')){
    if(ambiguousComponent.has(k.kanji))continue
    const gloss=characters[k.id]?.meaning?.toLowerCase().split(/[,;/]/)[0].trim()
    const icon=anchors.find(([token])=>token===gloss)?.[1]||hints[gloss]
    if(icon&&gloss&&!components.has(k.kanji))components.set(k.kanji,[k.kanji,gloss,icon])
  }
  const level='N'+n,rows=raw.filter(v=>v.level===level),contexts=read('src/content/practice/n'+n+'.json').vocab
  const cards=rows.map((v,i)=>{
    if(seen.has(v.id))throw Error('Duplicate ID '+v.id)
    seen.set(v.id,true)
    let meaning=en[v.id]?.meaning?.trim()||'',reading=words.get(v.word)||v.reading,flag=''
    if(okKana.test(v.word) && /^[A-Za-z]/.test(reading)){
      meaning=reading+' '+meaning
      reading=v.word
    }
    if(v.word==='易しい')meaning='easy / simple'
    if(v.word==='より、ほう'){reading='より';meaning='used for comparison'}
    if(v.word==='じゃ/じゃあ'){reading='じゃ/じゃあ';meaning='well then'}
    if(okKana.test(v.word) && /^\(1\)$/.test(reading))reading=v.word
    if(v.word==='いただく'||v.word==='ふと')reading=v.word
    if(v.word==='暖かい')reading='あたたかい'
    if(v.word==='５年生')reading='ごねんせい'
    if(v.word==='iPS細胞')reading='あいぴーえすさいぼう'
    if(v.word==='２、３日')reading='にさんにち'
    if(v.word==='ABCストア')reading='えーびーしーすとあ'
    if(v.word==='ノー'){reading='のー';meaning='no'}
    if(v.word==='１０４')reading='いちぜろよん'
    if(v.word==='１１０番')reading='ひゃくとおばん'
    if(v.word==='１１９番')reading='ひゃくじゅうきゅうばん'
    const forms=reading.replace(/[「」・…]/gu,'').replace(/［[^］]*[～〜][^］]*］/gu,'').replace(/[［］]/gu,'')
      .split(/[;；、／/]/u).map(s=>s.trim().replace(/^[～〜－]+|[～〜。！？]+$/gu,''))
    const normalized=forms.every(k=>okKana.test(k))?forms.map(k=>toHiragana(k,{passRomaji:true})):[]
    const kana=normalized[0]||''
    const beats=kana.match(/[ぁ-ゖー][ゃゅょぁぃぅぇぉ]?/gu)||[]
    if(!kana||!beats.length||!meaning||/https?:|www\.|\b(vulgar)\b/i.test(meaning))flag='Source review'
    if(okKana.test(v.word) && /^\([a-z]+\)$/i.test(reading)){flag='Source review'}
    if(reference.has(v.id)){
      if(flag)throw Error('Invalid reference '+v.id)
      flag='Reference'
    } else if(safety.test(meaning))flag='Age review'
    const coreMeaning=meaning.replace(/\([^)]*\)|\[[^\]]*\]|（[^）]*）|［[^］]*］/g,' ').replace(/\s+/g,' ').trim()||meaning
    const iconName=coreMeaning.toLowerCase().split(/[,;/]/)[0].trim().replace(/^(?:a|an|the) /,'').replaceAll(' ','-')
    const nouns=new Set('abacus alarm-clock ambulance astronaut automobile baby balloon bank basket battery beans bed bell bicycle bone books boy brain brick broom bucket bus-stop butter butterfly calendar camera candle candy canned-food castle chair cherry-blossom chicken chopsticks church cinema clapping-hands cloud coat coin compass construction convenience-store cooking crown department-store desert door drum dvd e-mail ear egg elephant elevator emergency-exit envelope exit factory farmer fireworks flute fog footprints fountain-pen gear giraffe girl glasses goldfish grapes guard guitar handshake headache helicopter hotel hut ice ice-cream judge kangaroo key ladder lemon light-bulb lighthouse lipstick locomotive luggage magnet man microscope mirror mobile-phone mosquito mountain newspaper notebook onion panda pencil police-car post-office prince princess radio rainbow receipt ribbon ring robot rock rose salt sandwich satellite scarf scientist scissors screwdriver shield shinto-shrine ship shoe shopping-cart snake snowman socks spider spoon spring star strawberry sun sunglasses telephone telescope television tent thermometer toilet tomato train tree truck turtle umbrella violin watermelon whale woman'.split(' '))
    const hint=(nouns.has(iconName)&&openmoji.icons[iconName]?iconName:null)||hints[v.word]||coreMeaning.toLowerCase().split(/[,;/]/).map(w=>hints[w.trim().replace(/^(?:an?|the|to) /,'')]).find(x=>typeof x==='string')
    const chain=beats.map(b=>sounds[b]||sounds[b[0]]).filter(Boolean)
    if(chain.length!==beats.length || !chain.length)flag='Source review'
    const gloss=coreMeaning.toLowerCase().match(/[a-z]+/g)||[]
    const fullGloss=meaning.toLowerCase().match(/[a-z]+/g)||[]
    const topic=anchors.find(([token])=>gloss.includes(token))?.[1]
    const [pic,kind]=cues[v.id]||[]
    const direct=hint||(kind==='gloss'?pic:null)
    const link=(!flag&&!direct&&!topic&&!pic&&!overrides[v.word])?
      Array.from(v.word,c=>components.get(c)).find(Boolean):undefined
    const bridge=bridges[v.id]
    if(bridge && v.word!==bridge[0])throw Error('Review picture for '+v.id)
    const focus=bridge?.[1]||overrides[v.word]||direct||topic||pic||link?.[2]||anchors.find(([token])=>fullGloss.includes(token))?.[1]
    if(!focus&&!flag)throw Error('Missing meaning cue '+v.id)
    const cue=flag?'reference':direct&&focus===direct?'meaning':'association'
    const seed=(i+1)*37+n*679
    // The main illustration must stand alone when the sound strip is hidden.
    const route=chain.map(s=>s[0])
    const companions=flag?books:icons
    const objects=flag?marks:[...new Set([...route,...props])]
    let scene
    const start=flag?notes.length:seed
    for(let step=0;step<companions.length*objects.length;step++){
      const actor=companions[(start+step)%companions.length]
      const prop=objects[Math.floor(((flag?start:0)+step)/companions.length)%objects.length]
      const key=[actor,flag?'shield':focus,prop]
      if(!flag && (actor===focus || prop===actor || prop===focus))continue
      if(used.has(key.join('|')))continue
      used.add(key.join('|'))
      scene=[...key,...route]
      break
    }
    if(!scene)throw Error('No distinct illustration for '+v.id)
    scene.forEach(use)
    const ex=contexts[v.id]
    const example=ex && !safety.test(ex[2]) && !/\b(?:beer|wine|shoot|war|pistol|corpse|suicide|drunkard|bomb|sword)\b/i.test(ex[2]) && !flag ? ex.slice(0,3) : undefined
    if(flag&&flag!=='Reference')throw Error('Unresolved '+v.id)
    if(flag)notes.push({id:v.id,level,flag,word:v.word,reading:v.reading,meaning:en[v.id]?.meaning})
    return {id:v.id,word:v.word,level,index:i,meaning,reading:normalized.join(' / '),romaji:normalized.map(x=>toRomaji(x)).join(' / '),
      duplicate:originals.get(v.word)>1||undefined,beats,scene,
      keys:chain.map(s=>s[2]),clue:chain.map(s=>s[1]),cue,component:link?.slice(0,2),literal:!!direct,example,practiceKind:example && ex[3]?.startsWith('usage-') ? ex[3].slice(6) : undefined,flag:flag||undefined}
  })
  const target='public/data/memory/'
  function write(name,obj){
    const file=target+name+'.json',json=JSON.stringify(obj)+'\n'
    if(process.argv.includes('--check')){
      if(fs.readFileSync(file,'utf8').trimEnd()!==json.trimEnd()) throw Error('Rebuild '+file)
    }else {fs.mkdirSync(target,{recursive:true});fs.writeFileSync(file,json)}
  }
  write(level,cards)
  for(const card of cards){
    if(card.flag)referenceIds.push(card.id)
    else if(!/^[ぁ-ゖァ-ヶー]+$/u.test(rows[card.index].reading)){
      recallFallbacks[card.id]=[card.level,card.word,card.reading]
    }
  }
  if(n===1){
    const file='src/content/practice/recall.json'
    const value=JSON.stringify({referenceIds,recallFallbacks})+'\n'
    if(process.argv.includes('--check')){
      if(fs.readFileSync(file,'utf8').trimEnd()!==value.trimEnd())throw Error('Rebuild '+file)
    }else fs.writeFileSync(file,value)
  }
  totals.push([level,cards.length,cards.filter(c=>!c.flag).length,cards.filter(c=>c.literal&&!c.flag).length,cards.filter(c=>c.example).length,cards.filter(c=>ta[c.id]?.meaning&&!c.flag).length])
  if(n===1){write('art',art);console.table(totals);console.log('Source / unique scenes / distinct spellings / reference',raw.length,used.size,originals.size,notes.length)
    if(process.argv.includes('--report'))fs.writeFileSync(process.argv[process.argv.indexOf('--report')+1],JSON.stringify({totals,notes},null,2))
  }
}
if(seen.size!==raw.length||used.size!==raw.length||!raw.length)throw Error('Incomplete catalog')
