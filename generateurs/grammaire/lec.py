# Leçons du tableau Grammaire : une par test. Structure commune, écrite à la main.
LECONS = {}
POURQUOI = {}
def L(tid, idee, points, resume, pourquoi=None):
    assert tid not in LECONS, tid
    LECONS[tid] = {'idee': idee, 'points': points, 'resume': resume}
    if pourquoi: POURQUOI[tid] = pourquoi
def P(titre, texte, tableau=None, exemples=(), pieges=()):
    d = {'titre': titre, 'texte': texte}
    if tableau: d['tableau'] = {'tete': list(tableau[0]), 'lignes': [list(l) for l in tableau[1]]}
    if exemples: d['exemples'] = [list(e) for e in exemples]
    if pieges: d['pieges'] = list(pieges)
    return d
