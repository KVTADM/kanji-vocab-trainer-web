import re
from explique import expliquer
def pourquoi_item(it, pq):
    if it.get('base'):
        for k, t in pq:
            if k == it['mot']: return t
        return expliquer(it['base'], it['baseLecture'], it['sujet'], it['mot'])
    for k, t in pq:
        if k == it['mot']: return t
    for k, t in pq:
        if k in it['mot']: return t
    return None
