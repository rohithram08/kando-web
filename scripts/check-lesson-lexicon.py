"""Audit the actual primary examples. Run from kando-web, using the build-practice dependencies.
A word introduced in a character's own lesson never enters the global vocabulary bank.
"""
import runpy
from types import SimpleNamespace
import json
import re
import subprocess
import sys
from pathlib import Path

course = SimpleNamespace(**runpy.run_path(str(Path(__file__).with_name('build-practice.py'))))
kanji = {r['id']: r for n in course.levels for r in course.rows('kanji',n)}
grammar = {r['id']: r for n in course.levels for r in course.rows('grammar',n)}
words = course.words
# Exact course spellings that Sudachi splits, including mixed kana renderings.
spellings = {'お茶':'お茶','お酒':'お酒','お皿':'お皿','お正月':'［お］正月','さく文':'作文',
             '火よう日':'火曜日','土よう日':'土曜日','友だち':'友達','しつ問':'質問',
             '約そく':'約束','反たい':'反対','医しゃ':'医者','じゅ業':'授業'}
# Productive forms absent as standalone dictionary entries. They apply only in
# the named construction. The token must occur inside the listed inflected span.
forms = {
 'n5_g022':'読んだり','n5_g049':'食べすぎ','n4_g112':'出たがって','n4_g151':'読める',
 'n3_g007':'行けます','n3_g026':'書き上げた','n3_g027':'ねむれなかった','n3_g029':'助け合った',
 'n3_g033':'行ける','n3_g034':'あそべない','n3_g053':'歩けない','n3_g061':'読みかけ',
 'n3_g071':'かきこんだ','n3_g093':'書き直した','n3_g119':'さがせます','n3_g168':'読めない',
 'n3_g170':'食べすぎ','n2g018':'にともなって','n2g036':'乗れなかった','n2g052':'勝てない',
 'n2g062':'ぬきで','n2g074':'泥まみれ','n2g084':'には及びません','n2g096':'おりに',
 'n2g125':'もどれる','n2g143':'ふまえて','n2g151':'言いかけて','n2g154':'よぎなくされた',
 'n2g163':'大人ぶって','n1g021':'守るべき','n1g022':'続けるべき','n1g023':'よぎなくされた',
 'n1g025':'きわまりない','n1g030':'すごせる 幸せのきわみ','n1g040':'会えて',
 'n1g044':'よぎなくさせた','n1g048':'よかった','n1g050':'ありがとうございます',
 'n1g052':'断れない','n1g054':'休めない','n1g069':'休んでばかり','n1g075':'名前すら',
 'n1g101':'わざわざ来る','n1g116':'読めない','n1g121':'行けない','n1g128':'しりめに',
 'n1g133':'早かれ遅かれ','n1g139':'大人びて','n1g140':'大人ぶって','n1g142':'泥まみれ',
 'n1g155':'続けるべき','n1k643':'不肖ながら','n1k941':'会えて'
}
# Specific subject readings and names. Do not allow them in another lesson.
targets = {
 'n5k032':'「くさ」','n3k081':'固い','n3k148':'複数','n3k239':'両手',
 'n2k032':'そう快','n2k272':'即日','n2k279':'官庁','n2k302':'孤島','n2k303':'傲る',
 'n2k357':'吟じた','n1k031':'羞じる','n1k076':'太郎','n1k126':'奈ら','n1k178':'託し',
 'n1k185':'先駆け','n1k197':'顧み','n1k312':'恒例','n1k456':'剛毅','n1k553':'伯父',
 'n1k623':'喝采','n1k638':'相互扶助','n1k639':'戯れる','n1k678':'堪え','n1k745':'虜囚',
 'n1k826':'浩二','n1k850':'庄や'
}

def issues(jp,n):
    start = 0
    for surface,base,pron,pos in course.analyze(jp):
        end = start + len(surface)
        if not (pos in ('記号','補助記号','空白') or words.get(base,0)>=n or words.get(surface,0)>=n or
                (not course.han.search(base) and words.get(course.kana(pron),0)>=n) or
                (pos=='助詞' and surface in course.particles) or
                (pos in ('助動詞','接頭詞','動詞','名詞') and base in course.aux) or
                (pos=='助動詞' and course.later.get(base,0)>=n)):
            yield start,end,surface,base
        start=end

def evidence(key,n,jp,token):
    start,end,surface,base = token
    def inside(span):
        return any(m.start()<=start and end<=m.end() for m in re.finditer(re.escape(span),jp))
    for display,original in spellings.items():
        if inside(display) and words.get(original,0)>=n:
            return 'course spelling '+original
    for m in re.finditer(r'[一二三四五六七八九十百千万]+(?:円|時|位|つ|人)?',jp):
        if m.start()<=start and end<=m.end():
            return 'number or counter '+m.group()
    for span in forms.get(key,'').split():
        if inside(span): return 'construction '+span
    if key in grammar and surface in grammar[key]['pattern']:
        return 'grammar target '+grammar[key]['pattern']
    if key in kanji:
        item = kanji[key]
        glyph = item['kanji']
        if inside('「'+glyph+'」'): return 'quoted character '+glyph
        if key in targets and inside(targets[key]): return 'lesson reading '+targets[key]
        # Never excuse a higher-level dictionary word just because it uses this glyph.
        if words.get(base) or words.get(surface): return None
        for example in item['examples']:
            word=example['word']
            if glyph in word and (inside(word) or base==word):
                return 'lesson compound '+word
        if glyph==surface: return 'target character '+glyph
    return None

def audit(rows):
    seen=set()
    results={}
    problems=[]
    for level,key,subject,jp,en in rows:
        n=int(level[1])
        item=(kanji if key in kanji else grammar)[key]
        if key in seen or item['level']!=level or not jp or not en or course.han.search(en) or not course.allowed(jp,n):
            raise ValueError((key,jp,en))
        seen.add(key)
        for token in issues(jp,n):
            decision=evidence(key,n,jp,token)
            if decision:
                results.setdefault(key,[]).append(decision)
            else:
                problems.append([key,token[2],jp])
    if seen!=set(kanji)|set(grammar): raise ValueError('Incomplete course')
    if problems:
        for row in problems: print(*row)
        raise ValueError(f'{len(problems)} unresolved tokens')
    return results

if __name__=='__main__':
    data=subprocess.check_output(['node','scripts/check-study-coverage.mjs','--lessons'])
    rows=json.loads(data)
    results=audit(rows)
    print(f'{len(rows)} primary examples checked, {len(results)} use lesson-specific or grammatical evidence')
    if '--report' in sys.argv:
        Path(sys.argv[sys.argv.index('--report')+1]).write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8')
