"""Select additional examples from the ManyThings jpn-eng.zip bilingual export.
Run from the web root after build-practice.py. Only selected pairs and credits ship.
"""
from pathlib import Path
import json, re, sys, zipfile, runpy
from collections import defaultdict

base=runpy.run_path('scripts/build-practice.py',run_name='practice')
check,read,rows,kana=(base[x] for x in ('check','read','rows','kana'))
terms=defaultdict(list)
english=read('content/translations/en/vocabulary.json')
indexes={}
levels=range(5,0,-1)
for n in levels:
    index=read(f'src/content/practice/n{n}.json')['vocab']
    indexes[n]=index
    for v in rows('vocabulary',n):
        key=v['id']
        word=v['word']
        if key in index or not re.fullmatch('[ぁ-ゖァ-ヶー一-鿿]+',word): continue
        meanings=english[key]['meaning'].lower()
        heads=set(re.findall(r"[a-z]{3,}",re.sub(r'\([^)]*\)','',meanings)))-set('the and his her she him you for one not with verb from thing person someone something other into that this such like its who what when about used some etc have make'.split())
        if heads: terms[word].append((n,key,heads,kana(v['reading'])))
deny=re.compile(r'\b(?:tom|mary|john|boston|jack|johnson|peter|jackson|terror\w*|killed?|death|dying|died?|dead|gun\w*|war|crime\w*|criminal\w*|beer|wine|drunk\w*|alcohol\w*|sak[eé]|tobacco|smok\w*|cigar\w*|drug\w*|wife|husband|girlfriend|boyfriend|affair|romantic|date|marri\w*|sex\w*|kiss\w*|nud\w*|naked|porn\w*|love|breast\w*|pregnan\w*|abort\w*|rap[eiy]\w*|bully\w*|abuse\w*|assault\w*|attack\w*|hit|bomb\w*|shot|shoot\w*|murder\w*|prison\w*|stab\w*|weapon\w*|blood\w*|viol\w*|wound\w*|harm\w*|hat\w*|insult\w*|dangerous|racis\w*|stupid|idiot\w*|fool\w*|silly|hell|damn\w*|poison\w*|fight\w*|threat\w*|army|battle\w*|sword\w*|bitch\w*|shit\w*|ass|fuck\w*|crazy|suicid\w*|assassin\w*|asshole\w*|ugly|fat|lazy|stole\w*|steal\w*|lie|liar|divorc\w*|slave\w*|religio\w*|god|devil|politic\w*|gambl\w*|rob\w*|drown\w*|worse|awful|shut|dumb|loser)\b',re.I)
pairs={}
with zipfile.ZipFile(sys.argv[1]) as archive:
    for line in archive.open('jpn.txt'):
        eng,jp,credit=line.decode('utf8').strip().split('\t')
        if len(jp)>31 or len(jp)<5 or len(eng)>80 or jp[-1] not in '。？' or deny.search(eng): continue
        if re.search('[殺死暴酒煙銃嫌裸毒打殴病嘘汚戦薬盗胸痴犯奴盗金馬鹿]|トム|メアリ|お前|おまえ|あいつ|彼女|わよ',jp): continue
        if not re.fullmatch('[ぁ-ゖァ-ヶー一-鿿々、。？]+',jp): continue
        tokens=base['analyze'](jp)
        for surface,lemma,pron,pos in tokens:
            if surface!=lemma or surface not in terms or pos in ('助詞','助動詞','接頭辞','接尾辞'): continue
            for n,key,heads,rd in terms[surface]:
                if kana(pron)!=rd or jp.count(surface)!=1: continue
                if not any(token.rstrip('s') in heads or token in heads for token in re.findall('[a-z]+',eng.lower())): continue
                if n>=4 and (len(jp)>20 or re.search('べき|にもかかわらず|わけ|はず|ように|という|ばかり|そうだ|ながら|しかな|らしい|なければ|じゃん|のに|そうです|かもしれ|れる|させ|られ|んなら',jp)): continue
                result=check(jp,n)
                if not result:continue
                text,reading,_=result
                target=surface if base['allowed'](surface,n) else rd
                if text.count(target)!=1:continue
                cost=len(text)+len(eng)*0.15+4*(jp!=text)
                if key not in pairs or cost<pairs[key][0]:
                    pairs[key]=(cost,[n,text,reading,eng,jp,credit])
out={key:pairs[key][1] for key in sorted(pairs)}
print('Tatoeba candidates',len(out))
Path(sys.argv[2]).write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
