// Curated visual memory hooks and structural component guides for Kanji.
// Note: These are visual study cues to aid recall, not etymological claims.

export interface KanjiPart {
  glyph: string;
  label: string;
}

export interface KanjiMnemonicInfo {
  kanji: string;
  parts: KanjiPart[];
  equation?: string;
  hook: string;
}

// Verified visual radical/part hints usable as component distractors & fallbacks
export const COMMON_RADICALS: Record<string, string> = {
  '氵': 'water drops',
  '火': 'fire',
  '木': 'tree / wood',
  '日': 'sun / day',
  '月': 'moon / month',
  '山': 'mountain',
  '川': 'river',
  '口': 'mouth / opening',
  '目': 'eye',
  '耳': 'ear',
  '手': 'hand',
  '扌': 'hand',
  '足': 'foot',
  '心': 'heart / mind',
  '忄': 'heart / feeling',
  '亻': 'person',
  '人': 'person',
  '女': 'woman',
  '子': 'child',
  '言': 'words / speech',
  '訁': 'words',
  '糸': 'thread',
  '金': 'metal / gold',
  '釒': 'metal',
  '土': 'earth / soil',
  '石': 'stone',
  '田': 'rice field',
  '力': 'power',
  '雨': 'rain',
  '車': 'wheel / vehicle',
  '門': 'gate',
  '辶': 'road / movement',
  '食': 'food',
  '飠': 'food / eat',
  '艹': 'grass / plant',
  '竹': 'bamboo',
  '魚': 'fish',
  '鳥': 'bird',
  '馬': 'horse',
  '見': 'see',
  '立': 'stand',
  '貝': 'shell / value',
  '刀': 'blade',
  '刂': 'blade',
  '宀': 'roof',
  '广': 'shelter',
  '疒': 'illness',
  '衤': 'clothing',
  '示': 'spirit / altar',
  '礻': 'altar',
};

const CURATED_LIST: Array<[string, Array<[string, string]>, string, string | undefined]> = [
  ['一', [['一', '1 horizontal stroke']], 'One single horizontal brushstroke — the number one.', undefined],
  ['二', [['二', '2 parallel bars']], 'Two horizontal bars stacked like two shelves.', undefined],
  ['三', [['三', '3 parallel bars']], 'Three horizontal bars layered together.', undefined],
  ['四', [['囗', 'box'], ['儿', 'two inner legs']], 'Four corners of a box with legs tucked inside.', '囗 + 儿'],
  ['五', [['五', 'crossed bars']], 'Five strokes criss-crossing between top and bottom bars.', undefined],
  ['六', [['亠', 'lid'], ['ハ', 'two legs']], 'A top hat balanced over two wide legs.', '亠 + ハ'],
  ['七', [['七', 'bent 7']], 'Flip an upside-down 7 with a horizontal crossbar.', undefined],
  ['八', [['八', 'two open strokes']], 'Two strokes splitting outward into eight directions.', undefined],
  ['九', [['九', 'curved hook']], 'A bent hook reaching up like the letter nine.', undefined],
  ['十', [['一', 'across'], ['丨', 'down']], 'Two crossed lines forming a complete ten count.', undefined],
  ['百', [['一', 'one'], ['白', 'white']], 'One line stretched across 白 (white) — one hundred sheets of white paper.', '一 + 白'],
  ['千', [['ノ', 'tick'], ['十', 'ten']], 'A sharp top tick adds two zeros to 十 (ten) -> 1,000.', 'ノ + 十'],
  ['万', [['一', 'top'], ['𠂊', 'sweeping bend']], 'One vast sweeping stroke holding ten thousand things.', undefined],
  ['日', [['囗', 'frame'], ['一', 'middle beam']], 'A bright sun framed inside a square window.', undefined],
  ['月', [['冂', 'arc'], ['二', 'two ribs']], 'A slender crescent moon with glowing cloud bands.', undefined],
  ['火', [['人', 'central flame'], ['丶', 'two sparks']], 'Sparks jumping off both sides of a central flame.', undefined],
  ['水', [['丨', 'center stream'], ['ハ', 'splashes']], 'A flowing river stream throwing water droplets left and right.', undefined],
  ['木', [['十', 'trunk + branches'], ['八', 'roots']], 'A sturdy tree trunk with branches and grounded roots.', undefined],
  ['金', [['亼', 'roof'], ['土', 'earth'], ['丷', 'nuggets']], 'Precious metal nuggets buried in earth under a mine roof.', '亼 + 土 + 丷'],
  ['土', [['十', 'sprout'], ['一', 'ground line']], 'A cross rising above a flat layer of soil and earth.', '十 + 一'],
  ['山', [['山', 'three peaks']], 'Three mountain ridges with the middle summit tallest.', undefined],
  ['川', [['川', 'three streams']], 'Three flowing currents bending down a river channel.', undefined],
  ['田', [['囗', 'field border'], ['十', 'irrigation paths']], 'A divided rice paddy criss-crossed by walking paths.', '囗 + 十'],
  ['人', [['ノ', 'stride'], ['㇏', 'support']], 'A person standing upright on two walking legs.', undefined],
  ['口', [['囗', 'open square']], 'A wide-open square mouth calling out.', undefined],
  ['目', [['囗', 'lid'], ['二', 'pupils/bars']], 'Turn an eye sideways to see two lines inside the socket.', undefined],
  ['耳', [['耳', 'outer ear + folds']], 'Curved outer shell of an ear catching sounds.', undefined],
  ['手', [['手', 'fingers + palm']], 'Five stretched fingers attached to a palm and wrist.', undefined],
  ['足', [['口', 'knee'], ['止', 'foot step']], 'Kneecap above a stepping foot moving forward.', '口 + 止'],
  ['力', [['力', 'flexed arm']], 'A flexed muscular arm showing power and strength.', undefined],
  ['男', [['田', 'rice field'], ['力', 'power']], 'Strength applied out in the fields — man.', '田 + 力'],
  ['女', [['女', 'seated grace']], 'Curved crossing strokes forming the silhouette of a woman.', undefined],
  ['子', [['了', 'head & body'], ['一', 'outstretched arms']], 'A small child stretching both arms wide.', '了 + 一'],
  ['学', [['⺌', 'three sparks'], ['冖', 'roof'], ['子', 'child']], 'A child sitting under a school roof while ideas spark above.', '⺌ + 冖 + 子'],
  ['校', [['木', 'wood'], ['交', 'cross/mix']], 'Wooden building where students cross paths to study — school.', '木 + 交'],
  ['先', [['ノ', 'step'], ['土', 'earth'], ['儿', 'legs']], 'Walking feet stepping ahead before everyone else.', undefined],
  ['生', [['生', 'sprout rising']], 'Fresh shoots pushing through soil into life.', undefined],
  ['年', [['年', 'harvest stalk']], 'A tall grain sheaf bundled for the yearly harvest.', undefined],
  ['時', [['日', 'sun'], ['寺', 'temple']], 'The sun passing over the temple clock marks the hour and time.', '日 + 寺'],
  ['分', [['八', 'split'], ['刀', 'blade']], 'A sharp blade dividing one whole into clear parts and minutes.', '八 + 刀'],
  ['半', [['八', 'two halves'], ['十', 'cut line']], 'Sliced cleanly down the middle into two equal halves.', undefined],
  ['今', [['亼', 'roof'], ['ラ', 'moment']], 'Standing right under this present moment — now.', undefined],
  ['本', [['木', 'tree'], ['一', 'root mark']], 'A slash across the base of a tree points straight to its origin and book paper.', '木 + 一'],
  ['何', [['亻', 'person'], ['可', 'can/what?']], 'A person tilting their head asking what can this be?', '亻 + 可'],
  ['上', [['上', 'mark above line']], 'A pointer standing above the horizontal baseline — up.', undefined],
  ['下', [['下', 'mark below line']], 'A pointer hanging beneath the horizontal baseline — down.', undefined],
  ['中', [['口', 'box'], ['丨', 'center pin']], 'A vertical line piercing directly through the center.', '口 + 丨'],
  ['外', [['夕', 'evening'], ['卜', 'divining rod']], 'Looking outside beneath the evening sky.', '夕 + 卜'],
  ['大', [['一', 'wide arms'], ['人', 'person']], 'A person stretching both arms wide — big!', '人 + 一'],
  ['小', [['小', 'tiny center + drops']], 'Something tiny squeezed between two small dots.', undefined],
  ['高', [['亠', 'roof'], ['口', 'windows']], 'A tall tower stacked with upper and lower stories.', undefined],
  ['安', [['宀', 'roof'], ['女', 'woman']], 'Peaceful calm resting safely beneath a home roof — safe / cheap.', '宀 + 女'],
  ['新', [['立', 'stand'], ['木', 'tree'], ['斤', 'axe']], 'Cutting fresh green wood with an axe to build something new.', '立 + 木 + 斤'],
  ['古', [['十', 'ten generations'], ['口', 'mouth']], 'Stories passed through ten mouths — very old.', '十 + 口'],
  ['白', [['ノ', 'sunbeam'], ['日', 'sun']], 'A bright ray hitting the sun turning everything pure white.', 'ノ + 日'],
  ['見', [['目', 'eye'], ['儿', 'legs']], 'A big eye walking around on legs to see the world.', '目 + 儿'],
  ['行', [['彳', 'step'], ['亍', 'street']], 'Left foot and right foot crossing an avenue to go.', '彳 + 亍'],
  ['来', [['米', 'grain sprout']], 'Fresh grain coming up from the soil — come.', undefined],
  ['帰', [['刂', 'pack'], ['彐', 'broom'], ['巾', 'cloth']], 'Sweeping up and folding things before returning home.', undefined],
  ['食', [['亼', 'lid'], ['良', 'good meal']], 'Lifting the lid on a warm, delicious bowl to eat.', undefined],
  ['飲', [['飠', 'food'], ['欠', 'open mouth']], 'Opening your mouth wide over a cup to drink.', '飠 + 欠'],
  ['話', [['言', 'words'], ['舌', 'tongue']], 'Your tongue forming spoken words to talk and speak.', '言 + 舌'],
  ['語', [['言', 'words'], ['吾', 'I/five mouths']], 'Shared words spoken by many mouths form a language.', '言 + 吾'],
  ['読', [['言', 'words'], ['売', 'sell']], 'Sharing written words with readers — to read.', '言 + 売'],
  ['書', [['聿', 'brush hand'], ['日', 'paper sheet']], 'A hand gripping an ink brush over a bright sheet to write.', undefined],
  ['聞', [['門', 'gate'], ['耳', 'ear']], 'Pressing your ear to a wooden gate to listen and hear.', '門 + 耳'],
  ['買', [['罒', 'net'], ['貝', 'money shell']], 'Carrying coins in a shopping net to buy goods.', '罒 + 貝'],
  ['休', [['亻', 'person'], ['木', 'tree']], 'A traveler leaning comfortably beside a shady tree to rest.', '亻 + 木'],
  ['花', [['艹', 'grass'], ['化', 'transform']], 'Plants transforming overnight into colorful flowers.', '艹 + 化'],
  ['名', [['夕', 'dusk'], ['口', 'mouth']], 'Calling your name out loud in the dark evening so friends recognize you.', '夕 + 口'],
  ['車', [['車', 'two wheels + axle']], 'View a cart from above: two wheels joined by a central axle.', undefined],
  ['駅', [['馬', 'horse'], ['尺', 'post/measure']], 'Where relay horses once stopped — today’s train station.', '馬 + 尺'],
  ['電', [['雨', 'rain'], ['申', 'lightning bolt']], 'A jagged bolt darting below rain clouds — electricity.', '雨 + 申'],
  ['天', [['一', 'sky'], ['大', 'person']], 'The endless sky towering above even the biggest person.', '一 + 大'],
  ['気', [['气', 'rising vapor'], ['メ', 'steam']], 'Swirling energy and steam rising into the air — spirit.', undefined],
  ['雨', [['雨', 'sky + four drops']], 'Raindrops falling neatly beneath a cloud window.', undefined],
  ['国', [['囗', 'border'], ['玉', 'jade treasure']], 'A prized jewel guarded inside national borders — country.', '囗 + 玉'],
  ['友', [['ナ', 'reaching hand'], ['又', 'helping hand']], 'Two hands clasping together in friendship.', undefined],
  ['母', [['母', 'nourishing home']], 'Warm embrace caring for little ones — mother.', undefined],
  ['父', [['父', 'crossed tools']], 'Two crossed working tools held firmly — father.', undefined],
  ['毎', [['𠂉', 'hairpin'], ['母', 'mother']], 'Something a mother checks carefully every single morning.', undefined],
  ['早', [['日', 'sun'], ['十', 'cross/horizon']], 'The bright sun just peeking above the horizon early.', '日 + 十'],
  ['朝', [['十日十', 'early dawn'], ['月', 'moon']], 'The crescent moon still lingers alongside the rising morning sun.', '早 + 月'],
  ['林', [['木', 'tree'], ['木', 'tree']], 'Two trees standing side by side form quiet woods.', '木 + 木'],
  ['森', [['木', 'top tree'], ['林', 'two trees']], 'Three lush trees stacked together make a deep forest.', '木 + 林'],
  ['明', [['日', 'sun'], ['月', 'moon']], 'Sun and moon shining side by side make everything bright!', '日 + 月'],
  ['好', [['女', 'woman'], ['子', 'child']], 'Warm affection between parent and child — to like / love.', '女 + 子'],
  ['岩', [['山', 'mountain'], ['石', 'stone']], 'A massive stone jutting out of a mountain cliff — rock / crag.', '山 + 石'],
  ['火山', [['火', 'fire'], ['山', 'mountain']], 'Fire erupting inside a mountain.', '火 + 山'],
  ['炎', [['火', 'upper fire'], ['火', 'lower fire']], 'Stacked fires roaring tall — blaze / flame.', '火 + 火'],
  ['音', [['立', 'stand'], ['日', 'mouth/box']], 'Sound waves echoing cleanly from a standing speaker box.', '立 + 日'],
  ['暗', [['日', 'sun'], ['音', 'sound']], 'When the sun dims and only quiet sounds remain — dark.', '日 + 音'],
  ['晴', [['日', 'sun'], ['青', 'blue sky']], 'A bright sun shining across a clear blue sky!', '日 + 青'],
  ['海', [['氵', 'water'], ['毎', 'every']], 'Water reaching every shore across the globe — sea / ocean.', '氵 + 毎'],
  ['泳', [['氵', 'water'], ['永', 'eternal flow']], 'Gliding continuously through deep water — swim.', '氵 + 永'],
  ['洗', [['氵', 'water'], ['先', 'first']], 'Using clean water first thing to wash.', '氵 + 先'],
  ['池', [['氵', 'water'], ['也', 'basin']], 'Calm water pooling inside a wide basin — pond.', '氵 + 也'],
  ['映', [['日', 'light'], ['央', 'center screen']], 'Shining bright light onto the center screen to reflect & project.', '日 + 央'],
  ['思', [['田', 'brain cells'], ['心', 'heart']], 'Ideas crisscrossing the mind above a feeling heart — think.', '田 + 心'],
  ['意', [['音', 'sound'], ['心', 'heart']], 'Sounds rising from deep inside the heart — meaning / intention.', '音 + 心'],
  ['忘', [['亡', 'gone'], ['心', 'heart']], 'When something slips straight out of your mind/heart — forget.', '亡 + 心'],
  ['忙', [['忄', 'heart'], ['亡', 'gone']], 'A racing heart with no moment left — busy.', '忄 + 亡'],
  ['楽', [['白', 'drum'], ['幺', 'bells'], ['木', 'wood stand']], 'Wooden instruments bringing joyful music and comfort — fun / easy.', undefined],
  ['歌', [['可', 'melody'], ['欠', 'open mouth']], 'Opening your mouth wide in repeat verses to sing a song.', undefined],
  ['習', [['羽', 'wings'], ['白', 'day']], 'A young bird flapping white wings day after day to learn.', '羽 + 白'],
  ['教', [['孝', 'filial/guide'], ['攵', 'tap/pointer']], 'Guiding a student step-by-step with a gentle pointer — teach.', '孝 + 攵'],
  ['室', [['宀', 'roof'], ['至', 'arrive']], 'A sheltered indoor space where people arrive — room.', '宀 + 至'],
  ['家', [['宀', 'roof'], ['豕', 'hearth/boar']], 'Cozy living quarters sheltered securely beneath one roof — house / home.', '宀 + 豕'],
  ['族', [['方', 'banner'], ['矢', 'arrows']], 'People gathering under one shared banner — family / tribe.', '方 + 矢'],
  ['親', [['立', 'stand'], ['木', 'tree'], ['見', 'watch']], 'Standing quietly by a tree watching over someone dear — parent / close.', '立 + 木 + 見'],
  ['町', [['田', 'field'], ['丁', 'street block']], 'Neat street blocks laid out beside fields — town.', '田 + 丁'],
  ['村', [['木', 'wood'], ['寸', 'measure']], 'Measured clusters of wooden cottages — village.', '木 + 寸'],
  ['店', [['广', 'awning roof'], ['占', 'booth']], 'A welcoming counter set neatly under an awning — shop.', '广 + 占'],
  ['病', [['疒', 'illness bed'], ['丙', 'fever glow']], 'Resting beneath a fever shelter during an illness.', '疒 + 丙'],
  ['院', [['阝', 'mound/wall'], ['完', 'complete']], 'A large walled complex housing institutions like a hospital.', '阝 + 完'],
  ['薬', [['艹', 'herbs'], ['楽', 'comfort']], 'Healing herbs mixed to bring relief — medicine.', '艹 + 楽'],
  ['旅', [['方', 'flag'], ['氏', 'travelers']], 'Setting out together on a long journey and trip.', undefined],
  ['走', [['土', 'ground'], ['止', 'foot stride']], 'Arms pumping fast over dirt trails — run.', undefined],
  ['起', [['走', 'move'], ['己', 'self']], 'Getting yourself up and moving at daybreak — wake / get up.', '走 + 己'],
  ['寝', [['宀', 'roof'], ['夢/床', 'bedding']], 'Tucking beneath a quiet roof to sleep deeply.', undefined],
  ['起', [['走', 'stride'], ['己', 'self']], 'Lifting yourself off the mat to wake and rise.', '走 + 己'],
  ['着', [['羊', 'wool coat'], ['目', 'eye']], 'Putting warm layers on or arriving right on sight.', undefined],
  ['持', [['扌', 'hand'], ['寺', 'temple']], 'Holding steadily in your hand just as firmly as temple pillars.', '扌 + 寺'],
  ['待', [['彳', 'step'], ['寺', 'temple']], 'Pausing patiently at the temple steps to wait.', '彳 + 寺'],
  ['作', [['亻', 'person'], ['乍', 'craft']], 'A skilled maker shaping materials by hand — make.', '亻 + 乍'],
  ['使', [['亻', 'person'], ['吏', 'envoy']], 'Sending an active helper out to use tools and serve.', '亻 + 吏'],
  ['住', [['亻', 'person'], ['主', 'master']], 'Where a person stays and settles in as host — live.', '亻 + 主'],
  ['体', [['亻', 'person'], ['本', 'root']], 'A person’s root structure — their physical body.', '亻 + 本'],
  ['信', [['亻', 'person'], ['言', 'word']], 'A person standing firmly behind their word — believe / trust.', '亻 + 言'],
  ['働', [['亻', 'person'], ['動', 'move']], 'A person putting energy into movement — work.', '亻 + 動'],
  ['鉄', [['金', 'metal'], ['失', 'forged']], 'Strong forged metal — iron / steel / railway.', '金 + 失'],
  ['銀', [['金', 'metal'], ['艮', 'gleam']], 'Bright gleaming metal — silver.', '金 + 艮'],
  ['鏡', [['金', 'polished metal'], ['竟', 'clear finish']], 'Finely polished metal reflecting clearly — mirror.', '金 + 竟'],
  ['鳴', [['口', 'mouth/beak'], ['鳥', 'bird']], 'A bird opening its beak to sing and chirp.', '口 + 鳥'],
  ['集', [['隹', 'birds'], ['木', 'tree']], 'Flocks of birds perching together on one tree — gather.', '隹 + 木'],
  ['橋', [['木', 'wood'], ['喬', 'high arch']], 'A high wooden span arching cleanly across a river — bridge.', '木 + 喬'],
  ['桜', [['木', 'tree'], ['ツ', 'petals'], ['女', 'grace']], 'Delicate spring petals blooming gracefully on a cherry tree.', undefined],
  ['雪', [['雨', 'rain'], ['彐', 'sweep']], 'Winter flakes soft enough to sweep gently after rainfall — snow.', '雨 + 彐'],
  ['雷', [['雨', 'rain clouds'], ['田', 'rumbling earth']], 'Rain clouds shaking the fields below with thunder & lightning.', '雨 + 田'],
  ['霧', [['雨', 'mist'], ['務', 'veil']], 'Low-hanging dampness veiling the horizon — fog / mist.', '雨 + 務'],
  ['星', [['日', 'sunlight'], ['生', 'born']], 'Tiny bright points born across the sky — star.', '日 + 生'],
  ['光', [['⺌', 'rays'], ['儿', 'shining legs']], 'Bright beams radiating outward — light.', undefined],
  ['秋', [['禾', 'grain'], ['火', 'harvest fire']], 'Golden grain and blazing red leaves signal autumn.', '禾 + 火'],
  ['春', [['三', 'sunbeams'], ['人', 'sprout'], ['日', 'warm sun']], 'Warm sunshine coaxing life up in spring.', undefined],
  ['冬', [['夂', 'cold trail'], ['ン', 'two ice drops']], 'Frozen drops hanging in the cold — winter.', undefined],
  ['暖', [['日', 'sun'], ['爰', 'helping warmth']], 'Gentle sunlight sharing comfort — warm.', '日 + 爰'],
  ['涼', [['氵', 'water'], ['京', 'breeze/capital']], 'Refreshing cool splashes beside summer shade.', '氵 + 京'],
  ['太', [['大', 'big'], ['丶', 'extra dot']], 'Big 大 plus an extra hearty dot — fat / thick.', '大 + 丶'],
];

const CURATED_MAP = new Map<string, KanjiMnemonicInfo>();
for (const [kanji, parts, hook, equation] of CURATED_LIST) {
  if (!CURATED_MAP.has(kanji)) {
    CURATED_MAP.set(kanji, {
      kanji,
      parts: parts.map(([glyph, label]) => ({ glyph, label })),
      equation,
      hook,
    });
  }
}

export function getKanjiMnemonic(item: {
  kanji: string;
  meaning?: string;
  radical?: string;
  strokeCount?: number;
}): KanjiMnemonicInfo {
  const hit = CURATED_MAP.get(item.kanji);
  if (hit) return hit;

  const rad = item.radical?.trim() || '';
  const radLabel = rad ? COMMON_RADICALS[rad] : undefined;
  const parts: KanjiPart[] = rad
    ? [{ glyph: rad, label: radLabel || 'radical' }]
    : [{ glyph: item.kanji, label: `${item.strokeCount || '?'} strokes` }];

  const meaningText = item.meaning ? `“${item.meaning}”` : 'this concept';
  const hook = radLabel
    ? `Spot the ${rad} (${radLabel}) component inside ${item.kanji} as a memory anchor for ${meaningText}.`
    : `Notice the balanced ${item.strokeCount || ''}-stroke structure of ${item.kanji} and pair it with ${meaningText} aloud.`;

  return {
    kanji: item.kanji,
    parts,
    hook,
  };
}

export function getAllCuratedMnemonics(): KanjiMnemonicInfo[] {
  return Array.from(CURATED_MAP.values());
}
