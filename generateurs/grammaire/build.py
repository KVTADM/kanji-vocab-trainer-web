# Regenere grammaire-data.js : python3 generateurs/grammaire/build.py grammaire-data.js
# lectures.json : lecture en kana de chaque phrase complete (calculee avec MeCab/UniDic puis corrigee),
# utilisee par la page Traduction pour noter une reponse tapee en kana.
import sys, os, json
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import lib, bases, s1, s2, s3a, s3b, s4, n5n4, n3n1
lect = json.load(open(os.path.join(ICI, 'lectures.json'), encoding='utf8'))
manque = []
for it in lib.ITEMS:
    if it.get('cloze'):
        complet = it['mot'].replace('___', it['lecture'].split('/')[0].strip())
        if complet in lect: it['pl'] = lect[complet]
        else: manque.append(complet)
assert not manque, manque
print(len(lib.ITEMS), 'questions ;', sum(1 for i in lib.ITEMS if 'pl' in i), 'phrases avec lecture')
lib.ecrire(sys.argv[1])
