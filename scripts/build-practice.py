"""Build offline practice indexes with SudachiPy 0.7.0 and SudachiDict-core 20261015. Run from kando-web.
Only exact source lemmas count. A kana reading never authorizes another kanji.
No tokenizer or dictionary download is required in a learner's browser.
"""
from pathlib import Path
import json, re, functools, sys
from sudachipy import dictionary

def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))

def rows(kind, n):
    return read(f'content/{kind}/n{n}.json')

def kana(s):
    return ''.join(chr(ord(c)-96) if 'ァ' <= c <= 'ヶ' else c for c in s)

levels = range(5, 0, -1)
words, chars = {}, {}
for n in levels:
    for row in rows('vocabulary', n):
        for key in (row['word'], row['reading']):
            if key: words.setdefault(key, n)
    for row in rows('kanji', n):
        chars.setdefault(row['kanji'], n)

tokenizer = dictionary.Dictionary().tokenizer()
han = re.compile('[一-鿿々㐀-䶿]')
particles = set('は が の か を に も で と から まで へ や よ ね な て ば し だけ だって って けど けれど けれども ので のに でも たり ずつ くらい ぐらい より など しか ん たら ところ なら そう'.split())
aux = set('です ます だ た ない たい ぬ う ん らしい いる ある する なる くれる くださる これ それ どう お ご さん 私たち よう こと もの できる'.split())
later = {'れる':4,'られる':4,'せる':4,'させる':4,'ず':4,'べき':3,'まい':2}
def allowed(w,n):
    return all(chars.get(c,0)>=n for c in han.findall(w))

@functools.lru_cache(maxsize=None)
def analyze(jp):
    return [(t.surface(),t.dictionary_form(),t.reading_form(),t.part_of_speech()[0]) for t in tokenizer.tokenize(jp)]

def check(jp,n):
    if not jp or re.search(r'[^ぁ-ゖァ-ヶー一-鿿々、。！？「」・？！ 　]',jp): return
    out, reading, terms = [], [], set()
    tokens=analyze(jp)
    for i,(s,base,pron,pos) in enumerate(tokens):
        if pos in ('記号','補助記号','空白'):
            if s not in '、。！？「」・ 　': return
            out.append(s); reading.append(s); continue
        if not re.fullmatch('[ァ-ヶー]+',pron) or pron=='*' or base=='*': return
        if not (words.get(base,0)>=n or words.get(s,0)>=n or
                (not han.search(base) and words.get(kana(pron),0)>=n) or
                (pos=='助詞' and s in particles) or
                (pos in ('助動詞','接頭詞','動詞','名詞') and base in aux) or
                (pos=='助動詞' and later.get(base,0)>=n)): return
        if pos not in ('助詞','助動詞','接頭辞','接尾辞'): terms.update([s,base])
        # 何を and 何が use なに. Do not rewrite counters such as 何日.
        if s=='何' and i+1<len(tokens) and tokens[i+1][0] in ('を','が','に','か','も','は') and tokens[i+1][3]=='助詞':
            pron='ナニ'
        if s in ('何か','何も'): pron='ナニ'+pron[-1]
        if s=='私': pron='ワタシ'
        if s=='日本': pron='ニホン'
        out.append(s if allowed(s,n) else kana(pron))
        reading.append(kana(pron))
    return ''.join(out), ''.join(reading), terms

def useful(jp):
    return not (jp.startswith('ここに') and jp.endswith('があります。')) and not re.search(r'^[^。、]+があります。$|を確認します。$|を使います。$|の表現です。$|について相談がある|喜んで。どのような|この点について|かしこまりました。順',jp)

contexts=read('scripts/context-headwords.json')

def make(n):
    vs=rows('vocabulary',n)
    by_word={}
    for x in vs:
        by_word.setdefault(x['word'],[]).append(x['id'])
    examples={}
    sources={}
    def add(jp,en,source,owner=None):
        if owner and (jp.startswith('よく') or (jp.endswith('は学生です。') and jp!='私は学生です。') or '「' in jp): return
        if not jp or not en or not useful(jp) or len(jp)>65 or re.search('[一-鿿ぁ-ゖァ-ヶ]',en): return
        if not owner and (len(jp)<7 or jp[-1] not in '。？！'): return
        result=check(jp,n)
        if not result: return
        text,reading,terms=result
        for term in sorted(terms):
            for key in by_word.get(term,[]):
                if key!=owner and (len(term)==1 and not han.search(term) or term in particles or term in aux): continue
                if key in examples and (sources[key]==key or key!=owner and len(text)>=len(examples[key][0])): continue
                examples[key]=[text,reading,en]
                sources[key]=source
    en=read('content/translations/en/vocabulary.json')
    for x in vs:
        if x['id'] in contexts: continue
        add(x['example']['jp'],en.get(x['id'],{}).get('example'),x['id'],x['id'])
    for idx,pair in enumerate(read('src/content/warmups.json')):
        add(pair[0],pair[1],f'warmup-{idx}-a')
        add(pair[2],pair[3],f'warmup-{idx}-b')
    for m in levels:
        for story in read(f'public/data/reading/v1/n{m}_stories.json'):
            for line in story['sentences']:
                if '「' not in line['japanese'] and '」' not in line['japanese']:
                    add(line['japanese'],line.get('translation'),line['id'])
    grammar={}
    patterns={(m,p):(jp,en) for m,p,jp,en in read('scripts/practice-patterns.json')}
    for g in rows('grammar',n):
        for i,e in enumerate(g['examples']):
            replacement=patterns.get((str(n),g['pattern']))
            if i==0 and replacement:
                jp,en_text=replacement
                a=check(jp,n)
                if a:
                    grammar[g['id']+'.0']=[a[0],a[1],en_text]
                    add(jp,en_text,g['id'])
                    continue
            if useful(e['jp']):
                a=check(e['jp'],n)
                if a: grammar[g['id']+'.'+str(i)]=list(a[:2])
    for key,(rank,text,reading,english,original,credit) in read('scripts/extra-examples.json').items():
        if rank!=n: continue
        result=check(original,n)
        if not result or result[:2]!=(text,reading) or not credit.startswith('CC-BY'):
            raise ValueError(f'Check sentence {key}')
        if key not in examples:
            examples[key]=[text,reading,english]
            sources[key]='tatoeba-'+key
    # A human-authored line may fill a gap only if the target lemma and all
    # surrounding vocabulary pass the same grade checks as the source text.
    for term,jp,translation in read('scripts/short-examples.json'):
        if term not in by_word: continue
        result=check(jp,n)
        if not result or term not in result[2]: continue
        for key in by_word[term]:
            if key not in examples:
                examples[key]=[result[0],result[1],translation]
                sources[key]='short-'+key
    # Reviewed frames bind to the exact headword and reading. Some counters,
    # fixed expressions and conjugated forms are split by the tokenizer.
    supplements=read('scripts/usage-examples.json')
    for row in vs:
        key=row['id']
        if key not in supplements: continue
        word,reading,text,pron,english,kind=supplements[key]
        if (word!=row['word'] or not allowed(text,n) or not english.strip()
                or not re.fullmatch('[ぁ-ゖー、。？！「」・]+',pron)
                or re.search('[ぁ-鿿]',english) or not text.strip()):
            raise ValueError(f'Invalid supplement {key}')
        if kind in ('pattern','topic','count','authored','collocation','person','places'):
            head=re.split('[、;；／/]',re.sub('［[^］]*～[^］]*］','',word).replace('［','').replace('］',''))[0].strip('～－。')
            if head not in text and reading.split(' / ')[0] not in pron:
                result=check(text,n)
                if not result or head not in result[2]: raise ValueError(f'Target mismatch {key}')
        examples[key]=[text,pron,english]
        sources[key]='usage-'+kind
    # Contexts are bound to individual catalog IDs, including homographs.
    # Counter forms and compound names can have a different spoken anchor.
    for row in vs:
        key=row['id']
        if key not in contexts: continue
        word,reading,anchor,original,*exceptions=contexts[key]
        # Only tolerate tokenizer splits on this specific source line. They
        # never authorize a new term in another example or a different level.
        unresolved=[]
        for surface,base,sound,pos in analyze(original):
            if surface in word or base in word or pos in ('記号','補助記号','空白'): continue
            if (max(words.get(term,0) for term in (base,surface,kana(sound)))>=n
                    or (pos=='助詞' and surface in particles) or base in aux
                    or later.get(base,0)>=n): continue
            unresolved.append(surface)
        if unresolved!=(exceptions[0] if exceptions else []):
            raise ValueError(f'Review context terms {key}: {unresolved}')
        text=row['example']['jp']
        pron=row['example']['reading']
        english=en[key]['example']
        if ([word,reading]!=[row['word'],row['reading']] or not anchor
                or not (anchor in text or anchor in pron) or not allowed(text,n)
                or not re.fullmatch('[ぁ-ゖー、。？！「」・…]+',pron)
                or not re.fullmatch('[ぁ-ゖァ-ヶ一-鿿々ー、。？！「」・…]+',text)
                or not english.strip() or re.search('[ぁ-鿿]',english)):
            raise ValueError(f'Invalid contextual example {key}: {text}, {pron}')
        examples[key]=[text,pron,english]
        sources[key]='usage-context'
    for key,item in examples.items():
        item.append(sources[key])
    compounds={}
    reference_ids=set(read('src/content/practice/recall.json')['referenceIds'])
    current={k['kanji'] for k in rows('kanji',n)}
    for m in range(5,n-1,-1):
        for word in rows('vocabulary',m):
            if word['id'] in reference_ids: continue
            value=word['word']
            meaning=en.get(word['id'],{}).get('meaning','')
            if not meaning or not word['reading'] or not allowed(value,n) or not re.fullmatch('[一-鿿ぁ-ゖァ-ヶー]+',value): continue
            for ch in sorted(set(han.findall(value))):
                if ch not in current: continue
                choices=compounds.setdefault(ch,[])
                if len(choices)<5 and not any(e[0]==value for e in choices):
                    choices.append([value,word['reading'],meaning,word.get('romaji','')])
    result={'vocab':examples,'grammar':grammar,'compounds':compounds}
    print(n,len(examples),len(grammar),len(set(sources.values())),sum(len(x)==3 for x in grammar.values()),flush=True)
    path=Path(f'src/content/practice/n{n}.json')
    path.parent.mkdir(exist_ok=True)
    data=json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n'
    if '--check' in sys.argv:
        assert path.read_text(encoding='utf-8')==data, path
    else:
        path.write_text(data,encoding='utf-8',newline='\n')

if __name__=='__main__':
    for n in levels: make(n)
