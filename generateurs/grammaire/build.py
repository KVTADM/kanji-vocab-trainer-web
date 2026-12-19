# Regenere grammaire-data.js et lecons-data.js :
#   python3 generateurs/grammaire/build.py grammaire-data.js
# lectures.json : lecture en kana de chaque phrase complete (MeCab/UniDic puis corrigee a la main),
# utilisee par la page Traduction. lectures_lecons.json : idem pour les exemples des lecons.
# Lecons (lecons_*.py) : une par test, avec l'explication de chaque question (pq).
import sys, os, json
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import lib, bases, s1, s2, s3a, s3b, s4, n5n4, n3n1
import lec, attacher
import lecons_bases, lecons_s1a, lecons_s1b, lecons_s1c, lecons_s2a, lecons_s2b, lecons_s2c
lect = json.load(open(os.path.join(ICI, 'lectures.json'), encoding='utf8'))
manque = []
for it in lib.ITEMS:
    if it.get('cloze'):
        complet = it['mot'].replace('___', it['lecture'].split('/')[0].strip())
        if complet in lect: it['pl'] = lect[complet]
        else: manque.append(complet)
assert not manque, manque
# Explication de chaque question (themes qui ont une lecon).
sans = []
for it in lib.ITEMS:
    if it['theme'] in lec.LECONS:
        t = attacher.pourquoi_item(it, lec.POURQUOI.get(it['theme'], []))
        if t: it['pq'] = t
        else: sans.append(it['mot'])
assert not sans, sans
ids = {t['id'] for t in lib.THEMES}
assert set(lec.LECONS) <= ids, set(lec.LECONS) - ids
lex = json.load(open(os.path.join(ICI, 'lectures_lecons.json'), encoding='utf8'))
for tid, L in lec.LECONS.items():
    for p in L['points']:
        assert p['titre'] and p['texte'], (tid, p['titre'])
        for e in p.get('exemples', []):
            assert e[0] in lex, ('lecture manquante', e[0])
            if len(e) == 2: e.append(lex[e[0]])
print(len(lib.ITEMS), 'questions ;', sum(1 for i in lib.ITEMS if 'pl' in i), 'phrases avec lecture ;',
      sum(1 for i in lib.ITEMS if 'pq' in i), 'explications ;', len(lec.LECONS), 'lecons')
lib.ecrire(sys.argv[1])
sortie = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), 'lecons-data.js')
open(sortie, 'w', encoding='utf8').write(
    '// Lecons du tableau Grammaire (19/12/2026) : une par test, exemples avec lecture.\n'
    '// Genere par generateurs/grammaire/build.py — ne pas modifier a la main.\n'
    'window.KVT_LECONS = ' + json.dumps(lec.LECONS, ensure_ascii=False, separators=(',', ':')) + ';\n')
