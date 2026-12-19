# Explication automatique des questions de conjugaison (groupe du verbe + règle de la forme demandée).
RANGEES = {'う': 'わいうえお', 'く': 'かきくけこ', 'ぐ': 'がぎぐげご', 'す': 'さしすせそ', 'つ': 'たちつてと',
           'ぬ': 'なにぬねの', 'ぶ': 'ばびぶべぼ', 'む': 'まみむめも', 'る': 'らりるれろ'}
GROUPE1_EN_RU = {'帰る', '入る', '走る', '知る', '切る', '要る', '減る', '喋る', '滑る', '限る', '参る', '握る', '蹴る', '散る', '茂る'}
VOY_I_E = set('いきぎしじちぢにひびぴみりえけげせぜてでねへべぺめれ')
TE = {'う': 'って', 'つ': 'って', 'る': 'って', 'む': 'んで', 'ぶ': 'んで', 'ぬ': 'んで', 'く': 'いて', 'ぐ': 'いで', 'す': 'して'}

def groupe(base, bl):
    if base.endswith('する') or base == 'する': return 3, f"{base} est un verbe en する (groupe 3, irrégulier)"
    if base in ('来る', 'くる'): return 3, "来る est irrégulier (groupe 3)"
    if bl.endswith('る') and len(bl) >= 2 and bl[-2] in VOY_I_E and base not in GROUPE1_EN_RU:
        return 2, f"{base} est du groupe 2 (il finit par -{'iru' if bl[-2] in 'いきぎしじちぢにひびぴみり' else 'eru'})"
    if base in GROUPE1_EN_RU: return 1, f"{base} ressemble à un verbe du groupe 2 mais il est du groupe 1 (à retenir)"
    return 1, f"{base} est du groupe 1 (il finit par {bl[-1]})"

def change(bl, i):
    return RANGEES[bl[-1]][i]

def expliquer(base, bl, forme, mot):
    f = forme.lower()
    if base.endswith('い') and not base.endswith('ない') and 'ば' in f:
        return f"{base} est un adjectif en い : pour la forme en ば, い devient ければ → {mot}."
    g, gtxt = groupe(base, bl)
    fin = bl[-1]
    def r(t): return f"{gtxt}. {t} → {mot}."
    if 'forme en て' in f:
        if base == '行く': return f"{base} est du groupe 1 mais c'est l'exception de la forme en て : 行って (pas 行いて)."
        if g == 3: return f"{gtxt} : {'する devient して' if base.endswith('する') else '来る devient 来て (きて)'}" + (f" → {mot}." if base.endswith('する') and base != 'する' else '.')
        if g == 2: return r("Groupe 2 : on remplace る par て")
        return r(f"Pour la forme en て, {fin} devient {TE[fin]}")
    if 'forme en ない' in f:
        if base == 'ある': return "ある est irrégulier : son négatif est simplement ない."
        if g == 3: return f"{gtxt} : {'する → しない' if base.endswith('する') else '来る → 来ない (こない)'}."
        if g == 2: return r("Groupe 2 : on remplace る par ない")
        return r(f"Groupe 1 : {fin} passe en « a » ({change(bl,0)}) + ない" + (" (う devient わ, jamais あ)" if fin == 'う' else ''))
    if 'forme en ます' in f:
        if g == 2: return r("Groupe 2 : on remplace る par ます")
        if g == 3: return f"{gtxt} : します / 来ます (きます)."
        return r(f"Groupe 1 : {fin} passe en « i » ({change(bl,1)}) + ます")
    if 'dictionnaire' in f:
        return f"{base} : on enlève ます et on retrouve la forme du dictionnaire. 起き + ます → 起き + る (groupe 2) → {mot}."
    if 'potentiel' in f:
        if base.endswith('する'): return f"{gtxt} : le potentiel de する est できる."
        if g == 3: return f"{gtxt} : potentiel 来られる (こられる)."
        if g == 2: return r("Groupe 2 : る devient られる")
        return r(f"Groupe 1 : {fin} passe en « e » ({change(bl,3)}) + る")
    if 'factitif passif' in f:
        if g == 2: return r("Factitif passif, groupe 2 : る devient させられる")
        if fin == 'す': return r(f"Groupe 1 en す : さ + せられる")
        return r(f"Factitif passif, groupe 1 (forme courte) : {fin} passe en « a » ({change(bl,0)}) + される")
    if 'passi' in f:
        if base.endswith('する'): return f"{gtxt} : passif される."
        if g == 3: return f"{gtxt} : passif 来られる (こられる)."
        if g == 2: return r("Passif, groupe 2 : る devient られる")
        return r(f"Passif, groupe 1 : {fin} passe en « a » ({change(bl,0)}) + れる")
    if 'factiti' in f:
        if base.endswith('する'): return f"{gtxt} : factitif させる."
        if g == 3: return f"{gtxt} : factitif 来させる (こさせる)."
        if g == 2: return r("Factitif, groupe 2 : る devient させる")
        return r(f"Factitif, groupe 1 : {fin} passe en « a » ({change(bl,0)}) + せる")
    if 'volitive' in f:
        if base.endswith('する'): return f"{gtxt} : volitif しよう."
        if g == 3: return f"{gtxt} : volitif 来よう (こよう)."
        if g == 2: return r("Volitif, groupe 2 : る devient よう")
        return r(f"Volitif, groupe 1 : {fin} passe en « o » ({change(bl,4)}) + う")
    if 'prohibitive' in f:
        return f"Prohibitif : forme du dictionnaire + な → {mot} (« ne … pas ! »)."
    if 'impérative' in f:
        if base.endswith('する'): return f"{gtxt} : impératif しろ."
        if g == 3: return f"{gtxt} : impératif 来い (こい)."
        if g == 2: return r("Impératif, groupe 2 : る devient ろ")
        return r(f"Impératif, groupe 1 : {fin} passe en « e » ({change(bl,3)})")
    if 'forme en ば' in f:
        if base.endswith('する'): return f"{gtxt} : forme en ば すれば."
        if g == 3: return f"{gtxt} : forme en ば 来れば (くれば)."
        if g == 2: return r("Forme en ば, groupe 2 : る devient れば")
        return r(f"Forme en ば, groupe 1 : {fin} passe en « e » ({change(bl,3)}) + ば")
    return None
