import re, json
SECTIONS, THEMES, ITEMS = [], [], []
KANA = re.compile(r'^[ぁ-ゖァ-ヺー・ 　/]+$')
def section(sid, label, onglet, desc=''):
    SECTIONS.append({'id': sid, 'label': label, 'onglet': onglet, 'desc': desc, 'themes': []})
def theme(tid, label):
    sec = SECTIONS[-1]
    THEMES.append({'id': tid, 'label': label, 'section': sec['id']})
    sec['themes'].append(tid)
    return tid
def _n(th): return sum(1 for x in ITEMS if x['theme'] == th) + 1
def _chk(sujet, rappel, where):
    assert 4 <= len(sujet) <= 60, ('sujet', len(sujet), sujet, where)
    assert 20 <= len(rappel) <= 200, ('rappel', len(rappel), rappel, where)
def _rep(rep, where):
    for a in rep.split('/'):
        assert KANA.match(a.strip()), ('reponse non kana', rep, where)
def cloze(th, sujet, rappel, rows):
    _chk(sujet, rappel, th)
    for ph, rep, fr in rows:
        ph = re.sub(r'\s*___\s*', '___', ph)
        assert ph.count('___') == 1, ('trou', ph)
        _rep(rep, ph)
        complet = ph.replace('___', rep.split('/')[0].strip())
        ITEMS.append({'id': f'gr-{th}-{_n(th):02d}', 'theme': th, 'mot': ph, 'lecture': rep, 'sens': fr,
                      'note': 'Phrase complète : ' + complet, 'sujet': sujet, 'rappel': rappel, 'cloze': True})
def conj(th, rappel, rows):
    # (base, base_lecture, forme, reponse_kanji, reponse_kana, sens_fr)
    for base, bl, forme, mot, kana, fr in rows:
        _chk(forme, rappel, th); _rep(kana, mot)
        ITEMS.append({'id': f'gr-{th}-{_n(th):02d}', 'theme': th, 'mot': mot, 'lecture': kana,
                      'sens': f'{forme} de {base} : {fr}', 'note': f'{base} → {mot}', 'sujet': forme,
                      'rappel': rappel, 'base': base, 'baseLecture': bl})
def trad(th, sujet, rappel, rows):
    _chk(sujet, rappel, th)
    for expr, sens, ex in rows:
        r = ('Exemple : ' + ex) if ex else rappel
        _chk(sujet, r, expr)
        ITEMS.append({'id': f'gr-{th}-{_n(th):02d}', 'theme': th, 'mot': expr, 'lecture': expr, 'sens': sens,
                      'sujet': sujet, 'rappel': r, 'reponse': 'sens'})
def lect(th, sujet, rappel, rows):
    _chk(sujet, rappel, th)
    for mot, lec, sens in rows:
        _rep(lec, mot)
        ITEMS.append({'id': f'gr-{th}-{_n(th):02d}', 'theme': th, 'mot': mot, 'lecture': lec, 'sens': sens,
                      'sujet': sujet, 'rappel': rappel})
def ecrire(path):
    for t in THEMES:
        n = sum(1 for x in ITEMS if x['theme'] == t['id'])
        assert n == 15, (t['id'], n)
    ids = [x['id'] for x in ITEMS]; assert len(ids) == len(set(ids))
    data = {'sections': SECTIONS, 'themes': THEMES, 'items': ITEMS}
    js = ('// Tableau « Grammaire » (15/12/2026) : sections (Bases, semestres, JLPT), tests et questions.\n'
          '// Généré par generateurs/grammaire/build.py — ne pas modifier à la main.\n'
          'window.KVT_GRAMMAIRE = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
    open(path, 'w').write(js)
    return len(SECTIONS), len(THEMES), len(ITEMS)
