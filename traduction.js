// ---------- Page « Traduction » (15/12/2026, demande de Paul) ----------
// Thème (français -> japonais) ou version (japonais -> français), sur des phrases tirées au hasard
// selon le niveau : les phrases du tableau Grammaire (une par point de grammaire, rangées par cours
// de semestre ou par niveau JLPT) et les phrases d'exemple du vocabulaire (rangées par semaine).
// Notation propre aux phrases : en thème, la saisie (kana ou kanji) est ramenée en kana, puis on regarde
// le point de grammaire attendu, les mots de la phrase (dans n'importe quel ordre) et la ressemblance
// globale ; en version, on compare les mots porteurs de sens (racines, synonymes, formes irrégulières).
// Après chaque réponse : la phrase attendue avec furigana, le point de grammaire et le vocabulaire expliqués.
// Données de l'utilisateur : DB.tradPhrases = { enCours, historique } (hors classement).

const TRAD_NOMBRES = [10, 20, 30, 50];
const TRAD_GRAM_PAR_SEMESTRE = { s1: 's1', s2: 's2', s3: 's3', s4: 's4', 'jlpt-n5': 'n5', 'jlpt-n4': 'n4', 'jlpt-n3': 'n3', 'jlpt-n2': 'n2', 'jlpt-n1': 'n1' };
const TRAD_ORDRE_JLPT = ['n5', 'n4', 'n3', 'n2', 'n1'];
const TRAD_PREFS_DEFAUT = { sens: 'theme', onglet: 'cursus', source: 'tout', nombre: 10 };
let tradPrefs = (() => {
  try { return Object.assign({}, TRAD_PREFS_DEFAUT, JSON.parse(localStorage.getItem('kvtTradPrefs') || '{}')); }
  catch (e) { return Object.assign({}, TRAD_PREFS_DEFAUT); }
})();
let tradChoix = {};          // id du niveau -> { semId, gram: Set(themes), semaines: Set(numéros) }
let tradEnQuiz = false;      // false = écran de choix ; true = session affichée
let tradResultat = null;     // dernière session terminée (écran de fin)
let tradFurigana = false;    // version : furigana affichés sur la phrase à traduire
let tradIndice = false;      // thème : indice affiché pour la phrase en cours
let tradAvertissement = '';
let tradCacheSemaines = null;

function tradSauverPrefs() { try { localStorage.setItem('kvtTradPrefs', JSON.stringify(tradPrefs)); } catch (e) { /* facultatif */ } }
function tradDonnees() {
  if (!DB.tradPhrases || typeof DB.tradPhrases !== 'object') DB.tradPhrases = { enCours: null, historique: [] };
  if (!Array.isArray(DB.tradPhrases.historique)) DB.tradPhrases.historique = [];
  return DB.tradPhrases;
}

// ----- Phrases disponibles -----
function tradItemGram(v) {
  if (!v || !v.cloze || !v.pl) return null;
  const reps = String(v.lecture).split('/').map(s => s.trim()).filter(Boolean);
  const avant = v.mot.split('___')[0];
  const debut = [...avant].length;
  return { cle: 'g:' + v.id, src: 'g', jp: v.mot.replace('___', reps[0]), lec: v.pl, fr: v.sens, plage: [debut, debut + [...reps[0]].length], reps, debutTrou: debut, v };
}
function tradItemVocab(v) {
  const p = v && typeof window !== 'undefined' && window.KVT_PHRASES && window.KVT_PHRASES[v.id];
  if (!p || !p[0] || !p[1] || !p[2]) return null;
  return { cle: 'v:' + v.id, src: 'v', jp: p[0], lec: p[1], fr: p[2], plage: plageMotDansPhrase(p[0], v), v };
}
function tradItemsTheme(themeId) {
  return PRATIQUE_VOCAB.filter(v => v.theme === themeId).map(tradItemGram).filter(Boolean);
}
function tradItemsSemaine(semId, w) {
  if (!tradCacheSemaines) tradCacheSemaines = {};
  const k = semId + '|' + w;
  if (!tradCacheSemaines[k]) tradCacheSemaines[k] = getVocabForWeek(semId, w).map(tradItemVocab).filter(Boolean);
  return tradCacheSemaines[k];
}
function tradItemDepuisCle(cle) {
  const id = String(cle || '').slice(2);
  if (cle.startsWith('g:')) return tradItemGram(PRATIQUE_VOCAB.find(v => v.id === id));
  if (cle.startsWith('v:')) return tradItemVocab(DB.vocab.find(v => v.id === id));
  return null;
}
function tradLibelleTheme(themeId) {
  const t = PRATIQUE_THEMES.find(x => x.id === themeId);
  return t ? t.label : themeId;
}

// Niveaux proposés : les semestres (Cursus) ou modules JLPT de l'utilisateur, plus les niveaux JLPT
// qui n'existent qu'en grammaire (N3 à N1). Chacun réunit ses cours de grammaire et ses semaines.
function tradNiveaux(onglet) {
  const jlpt = onglet === 'jlpt';
  const liste = DB.settings.semesters.filter(s => s.id.startsWith('jlpt') === jlpt)
    .map(s => ({ id: s.id, label: s.label, semId: s.id, weeks: Number(s.weeks) || 0, gram: TRAD_GRAM_PAR_SEMESTRE[s.id] || null }));
  if (jlpt) {
    TRAD_ORDRE_JLPT.forEach(n => { if (!liste.some(x => x.gram === n)) liste.push({ id: 'jlpt-' + n, label: 'JLPT ' + n.toUpperCase(), semId: null, weeks: 0, gram: n }); });
    const rang = x => { const i = TRAD_ORDRE_JLPT.indexOf(x.gram); return i < 0 ? 99 : i; };
    liste.sort((a, b) => rang(a) - rang(b));
  }
  return liste.map(n => {
    const sec = n.gram ? GRAMMAIRE_SECTIONS.find(s => s.id === n.gram) : null;
    const themes = sec ? sec.themes.map(t => ({ id: t, label: tradLibelleTheme(t), n: tradItemsTheme(t).length })).filter(t => t.n > 0) : [];
    const semaines = [];
    for (let w = 1; n.semId && w <= n.weeks; w++) { const c = tradItemsSemaine(n.semId, w).length; if (c) semaines.push({ w, n: c }); }
    return Object.assign(n, { themes, semaines, total: themes.reduce((a, t) => a + t.n, 0) + semaines.reduce((a, s) => a + s.n, 0) });
  }).filter(n => n.total > 0);
}
function tradCoursCourt(label) {
  const m = String(label).match(/^(Cours \d+|Unité \d+[^·]*|N\d)\s*·\s*(.*)$/);
  return m ? m[2] : label;
}
// Seuls les niveaux de l'onglet affiché (Semestres ou JLPT) comptent : ce qu'on voit est ce qu'on lance.
function tradPool(niveaux) {
  const items = [], vus = new Set();
  const ajouter = it => { if (it && !vus.has(it.jp)) { vus.add(it.jp); items.push(it); } };
  (niveaux || tradNiveaux(tradPrefs.onglet)).map(n => tradChoix[n.id]).filter(Boolean).forEach(c => {
    if (tradPrefs.source !== 'voc') c.gram.forEach(t => tradItemsTheme(t).forEach(ajouter));
    if (tradPrefs.source !== 'gram' && c.semId) c.semaines.forEach(w => tradItemsSemaine(c.semId, w).forEach(ajouter));
  });
  return items;
}
function tradLibelleSelection(niveaux) {
  const parts = [];
  niveaux.forEach(n => {
    const c = tradChoix[n.id];
    if (!c) return;
    const complet = c.gram.size === n.themes.length && c.semaines.size === n.semaines.length;
    parts.push(n.label + (complet ? '' : ' (sélection)'));
  });
  return parts.join(', ') || 'Traduction';
}

// ----- Notation : thème (réponse en japonais) -----
// Même alignement que furiganaPhrase() : chaque suite de kanji de la phrase reçoit sa part de la lecture.
function tradAligner(phrase, lecture) {
  if (!phrase || !lecture) return null;
  const enHira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const RUN = /[一-鿿々〻ヵヶ0-9A-Za-z０-９Ａ-Ｚａ-ｚ]/;
  const FACULT = /[「」『』（）()・＝=、。，…！？!?％%\s]/;
  const morceaux = [];
  for (const ch of phrase) {
    const type = RUN.test(ch) ? 'run' : FACULT.test(ch) ? 'opt' : 'lit';
    const d = morceaux[morceaux.length - 1];
    if (d && d.type === 'run' && type === 'run') d.t += ch;
    else morceaux.push({ type, t: ch });
  }
  const lec = [...enHira(lecture).replace(/\s+/g, '')];
  const n = morceaux.length, L = lec.length, INF = 1e9;
  const cout = Array.from({ length: n + 1 }, () => new Array(L + 1).fill(INF));
  const choix = Array.from({ length: n + 1 }, () => new Array(L + 1).fill(null));
  cout[0][0] = 0;
  for (let i = 0; i < n; i++) {
    const m = morceaux[i], cible = [...enHira(m.t)];
    for (let p = 0; p <= L; p++) {
      const c0 = cout[i][p];
      if (c0 >= INF) continue;
      if (m.type === 'run') {
        const nb = [...m.t].length;
        for (let q = p + 1; q <= L && q - p <= nb * 6; q++) {
          const c = c0 + Math.abs(q - p - 2 * nb) + (q - p < nb ? 5 : 0);
          if (c < cout[i + 1][q]) { cout[i + 1][q] = c; choix[i + 1][q] = p; }
        }
      } else {
        if (p + cible.length <= L && cible.every((x, k) => lec[p + k] === x) && c0 < cout[i + 1][p + cible.length]) {
          cout[i + 1][p + cible.length] = c0; choix[i + 1][p + cible.length] = p;
        }
        if (m.type === 'opt' && c0 < cout[i + 1][p]) { cout[i + 1][p] = c0; choix[i + 1][p] = p; }
      }
    }
  }
  if (cout[n][L] >= INF) return null;
  const parts = new Array(n);
  let p = L;
  for (let i = n; i > 0; i--) { const q = choix[i][p]; parts[i - 1] = lec.slice(q, p).join(''); p = q; }
  return morceaux.map((m, i) => ({ t: m.t, r: parts[i], type: m.type }));
}
// Forme de comparaison : hiragana, sans espaces ni ponctuation, chiffres normalisés, et quelques
// lectures équivalentes ramenées à une seule (わたくし/わたし, なに/なん, あす/あした, じゅうふん/じゅっぷん).
function tradNormJp(s) {
  return uniformiserDzu(toHiragana(sansEspaces(sansPonctuationJp(String(s || '').trim()))))
    .replace(/わたくし/g, 'わたし').replace(/なに/g, 'なん').replace(/あす(?!こ)/g, 'あした')
    .replace(/じゅうふん|じっぷん/g, 'じゅっぷん');
}
let tradIndexKanji = null;
function tradIndexVocab() {
  if (tradIndexKanji) return tradIndexKanji;
  const vus = new Set();
  tradIndexKanji = [];
  (DB.vocab || []).forEach(v => {
    const lec = String(v.lecture || '').split(/\s*\/\s*/)[0].replace(/[〜～\s]/g, '');
    String(v.mot || '').replace(/[〜～\s]/g, '').split(/[、,\/／]/).forEach(m => {
      if (!m || !/[一-鿿々]/.test(m) || !lec || /[一-鿿]/.test(lec) || vus.has(m)) return;
      vus.add(m); tradIndexKanji.push([m, lec]);
    });
  });
  tradIndexKanji.sort((a, b) => b[0].length - a[0].length);
  return tradIndexKanji;
}
// Saisie (kana et/ou kanji) -> lecture en kana : les kanji de la phrase attendue d'abord (avec la
// lecture de la phrase), puis ceux du vocabulaire de l'app pour un mot différent mais juste.
function tradLectureSaisie(saisie, segs) {
  let s = String(saisie || '').normalize('NFKC');
  if (/[一-鿿々]/.test(s) && segs) {
    segs.filter(g => g.type === 'run' && /[一-鿿々]/.test(g.t)).sort((a, b) => b.t.length - a.t.length)
      .forEach(g => { if (s.includes(g.t)) s = s.split(g.t).join(g.r); });
  }
  if (/[一-鿿々]/.test(s)) {
    for (const [m, l] of tradIndexVocab()) { if (s.includes(m)) s = s.split(m).join(l); if (!/[一-鿿々]/.test(s)) break; }
  }
  return tradNormJp(s);
}
// Unités de sens de la phrase attendue : chaque groupe de kanji avec le début de son okurigana
// (食べ -> たべ, 図書館 -> としょかん) et chaque mot en katakana. On les cherche dans la saisie, dans
// n'importe quel ordre : un mot bien choisi compte même si la phrase est tournée autrement.
function tradUnites(it, segs) {
  if (!segs) return [];
  const car = [...it.jp];
  const unites = [];
  // 1) Les mots du vocabulaire de l'app trouvés dans la phrase (un groupe de kanji peut en contenir plusieurs).
  tradVocabDeLaPhrase(it).forEach(({ v, p }) => {
    const t = car.slice(p[0], p[1]).join('');
    const mot = String(v.mot).replace(/[〜～\s]/g, '').split(/[、,\/／]/)[0];
    const lec = String(v.lecture || '').split(/\s*\/\s*/)[0].replace(/[〜～\s]/g, '');
    let r = null;
    if (!/[一-鿿々]/.test(t)) r = t;
    else if (t === mot) r = lec;
    else if (mot.startsWith(t) && /^[ぁ-ゖ]+$/.test(mot.slice(t.length)) && lec.length > mot.length - t.length) r = lec.slice(0, lec.length - [...mot.slice(t.length)].length);
    if (r) unites.push({ t, r: tradNormJp(r), lecture: r, p });
  });
  const couvert = k => unites.some(u => k >= u.p[0] && k < u.p[1]);
  // 2) Les autres groupes de kanji (avec le début de leur okurigana) et les mots en katakana.
  let pos = 0;
  for (let i = 0; i < segs.length; i++) {
    const g = segs[i], deb = pos, nb = [...g.t].length;
    pos += nb;
    if (g.type === 'run' && /[一-鿿々]/.test(g.t)) {
      if ([...Array(nb).keys()].some(k => couvert(deb + k))) continue;
      let t = g.t, r = g.r;
      const suite = segs[i + 1];
      if (suite && suite.type === 'lit' && /^[ぁ-ゖ]$/.test(suite.t)) { t += suite.t; r += suite.t; }
      unites.push({ t, r: tradNormJp(r), lecture: r, p: [deb, deb + nb] });
    } else if (g.type === 'lit' && /^[ァ-ヺー]$/.test(g.t)) {
      let t = g.t;
      while (segs[i + 1] && segs[i + 1].type === 'lit' && /^[ァ-ヺー]$/.test(segs[i + 1].t)) { i++; t += segs[i].t; pos++; }
      if (!couvert(deb) && [...t].length >= 2) unites.push({ t, r: tradNormJp(t), lecture: toHiragana(t), p: [deb, pos] });
    }
  }
  return unites.filter(u => [...u.r].length >= 2).sort((a, b) => a.p[0] - b.p[0]);
}
// Point de grammaire présent ? La réponse du trou (ou une de ses variantes), précédée du dernier son
// de la phrase avant le trou quand elle est courte (を, が, て…), pour ne pas compter une particule
// identique placée ailleurs.
function tradCleGram(it, segs) {
  if (it.src !== 'g' || !segs) return null;
  let pos = 0, avant = '';
  for (const g of segs) {
    const nb = [...g.t].length;
    if (pos + nb > it.debutTrou) break;
    avant += g.r; pos += nb;
  }
  const av = [...tradNormJp(avant)];
  const ctx = av.slice(-1).join(''), motAvant = av.slice(-3).join('');
  return it.reps.map(r => { const rn = tradNormJp(r); return { avecCtx: [...rn].length >= 3 ? rn : ctx + rn, seul: rn, motAvant }; });
}
// Le point est là si on retrouve la réponse juste après le même son ; si l'apprenant a changé le mot
// qui précède (autre nom, autre verbe), la réponse seule suffit.
function tradGramPresent(lu, cles) {
  return cles.some(c => lu.includes(c.avecCtx) || (!!c.motAvant && !lu.includes(c.motAvant) && lu.includes(c.seul)));
}
function tradNoterJp(saisie, it) {
  const segs = tradAligner(it.jp, it.lec);
  const attendu = tradNormJp(it.lec);
  const lu = tradLectureSaisie(saisie, segs);
  if (!lu) return { pct: 0, lu, unites: tradUnites(it, segs).map(u => Object.assign(u, { ok: false })), gramOk: it.src === 'g' ? false : null, sim: 0 };
  const sim = similarity(lu, attendu);
  const unites = tradUnites(it, segs).map(u => Object.assign(u, { ok: lu.includes(u.r) }));
  const cov = unites.length ? unites.filter(u => u.ok).length / unites.length : sim;
  const cles = tradCleGram(it, segs);
  const gramOk = cles ? tradGramPresent(lu, cles) : null;
  let pct = gramOk === null ? 0.6 * cov + 0.4 * sim : 0.4 * (gramOk ? 1 : 0) + 0.3 * cov + 0.3 * sim;
  if (gramOk === false) pct = Math.min(pct, 0.6);
  if (lu === attendu || sim >= 0.97) pct = 1;
  return { pct: Math.max(0, Math.min(1, pct)), lu, unites, gramOk, sim };
}

// ----- Notation : version (réponse en français) -----
const TRAD_FR_VIDES = new Set(('le la les l un une des de du d au aux a et ou en dans sur sous pour par avec ce cet cette ces c ' +
  'se s sa son ses mon ma mes ton ta tes notre nos votre vos leur leurs je j tu il elle on nous vous ils elles me m te t lui ' +
  'y que qu qui quoi dont est sont suis es etes sommes etait etaient ete etre ai as avons avez ont avait avaient eu avoir ' +
  'tres bien deja aussi cela ca ceci donc alors ne n pas jamais rien aucun aucune').split(' '));
const TRAD_FR_NEGATION = /\b(pas|jamais|rien|aucun|aucune|guere|personne)\b/;
const TRAD_FR_FORMES = (() => {
  const m = {};
  const groupe = (base, formes) => formes.split(' ').forEach(f => { m[f] = base; });
  groupe('aller', 'vais vas va allons allez vont irai iras ira irons irez iront allais allait allions alliez allaient alle allee alles allees aller');
  groupe('faire', 'fais fait faisons faites font ferai feras fera ferons ferez feront faisais faisait faire');
  groupe('pouvoir', 'peux peut pouvons pouvez peuvent pu pourrai pourra pourrais pourrait pouvais pouvait pouvoir');
  groupe('vouloir', 'veux veut voulons voulez veulent voulu voudrais voudrait voudrions voulais voulait vouloir');
  groupe('venir', 'viens vient venons venez viennent venu venue venus viendrai viendra venais venait venir');
  groupe('prendre', 'prends prend prenons prenez prennent pris prise prendrai prendra prenais prenait prendre');
  groupe('dire', 'dis dit disons dites disent dirai dira disais disait dire');
  groupe('devoir', 'dois doit devons devez doivent du dus devrai devra devrais devrait devais devait devoir');
  groupe('savoir', 'sais sait savons savez savent su saurai saura savais savait savoir');
  groupe('voir', 'vois voit voyons voyez voient vu vue vus verrai verra voyais voyait voir regarder regarde regardes regardons regardez regardent regarde regardait regardais');
  groupe('mettre', 'mets met mettons mettez mettent mis mise mettrai mettra mettais mettait mettre');
  groupe('lire', 'lis lit lisons lisez lisent lu lue lirai lira lisais lisait lire');
  groupe('ecrire', 'ecris ecrit ecrivons ecrivez ecrivent ecrite ecrirai ecrira ecrivais ecrivait ecrire');
  groupe('boire', 'bois boit buvons buvez boivent bu boirai boira buvais buvait boire');
  groupe('ami', 'ami amie amis amies copain copine copains copines pote potes');
  groupe('enfant', 'enfant enfants gamin gamins gosse gosses');
  groupe('prof', 'prof profs professeur professeurs enseignant enseignante enseignants');
  groupe('livre', 'livre livres bouquin bouquins');
  groupe('travail', 'travail travaux boulot taf');
  groupe('voiture', 'voiture voitures auto autos');
  groupe('telephone', 'telephone telephones portable portables mobile');
  groupe('maison', 'maison maisons domicile');
  groupe('restaurant', 'restaurant restaurants resto restos');
  groupe('aimer', 'aime aimes aimons aimez aiment aimer aimais aimait adore adores adorons adorez adorent adorer');
  groupe('demain', 'demain');
  return m;
})();
const TRAD_FR_PREFIXES = [['travaill', 'travail'], ['bosse', 'travail'], ['commenc', 'debut'], ['demarr', 'debut'], ['termin', 'fini'], ['achev', 'fini'], ['apprec', 'aimer'], ['telephon', 'telephone']];
const TRAD_FR_SUFFIXES = ['issements', 'issement', 'eraient', 'assions', 'ations', 'ements', 'aient', 'ation', 'ement', 'euses', 'erons', 'erez', 'eras', 'erai', 'era', 'euse', 'ions', 'iez', 'ees', 'eux', 'ent', 'ait', 'ais', 'ons', 'ant', 'ez', 'er', 'ir', 'ee', 'es', 'e', 's', 'x'];
function tradRacineFr(w) {
  if (TRAD_FR_FORMES[w]) return TRAD_FR_FORMES[w];
  for (const [p, c] of TRAD_FR_PREFIXES) if (w.startsWith(p)) return c;
  for (const suf of TRAD_FR_SUFFIXES) if (w.length - suf.length >= 3 && w.endsWith(suf)) return w.slice(0, -suf.length);
  return w;
}
function tradMotsFr(texte) {
  return normaliserSens(String(texte || '').replace(/\([^)]*\)/g, ' ').replace(/['’]/g, ' ')).split(' ')
    .filter(w => w && !TRAD_FR_VIDES.has(w) && !/^\d+$/.test(w)).map(w => ({ w, r: tradRacineFr(w) }));
}
function tradRacinesProches(a, b) {
  if (a === b) return true;
  const [c, l] = a.length <= b.length ? [a, b] : [b, a];
  if (c.length >= 4 && l.startsWith(c)) return true;
  return c.length >= 5 && levenshtein(a, b) <= 1;
}
function tradNoterFr(saisie, it) {
  const attendu = String(it.fr || '').replace(/\([^)]*\)/g, ' ');
  const E = tradMotsFr(attendu), I = tradMotsFr(saisie);
  if (!normaliserSens(saisie)) return { pct: 0, manquants: E.map(x => x.w), negation: false };
  const trouves = E.filter(e => I.some(i => tradRacinesProches(e.r, i.r)));
  const justes = I.filter(i => E.some(e => tradRacinesProches(e.r, i.r)));
  const rappel = E.length ? trouves.length / E.length : 1;
  const precision = I.length ? justes.length / I.length : 0;
  let pct = E.length ? 0.75 * rappel + 0.25 * precision : 0;
  const negation = TRAD_FR_NEGATION.test(normaliserSens(attendu)) !== TRAD_FR_NEGATION.test(normaliserSens(saisie));
  if (negation) pct *= 0.6;
  else if (rappel === 1 && precision >= 0.75) pct = 1;
  const simTexte = similarity(normaliserSens(saisie), normaliserSens(attendu));
  pct = Math.max(pct, simTexte >= 0.9 ? simTexte : 0);
  const vusR = new Set();
  const manquants = E.filter(e => !trouves.includes(e) && !vusR.has(e.r) && vusR.add(e.r)).map(e => e.w);
  return { pct: Math.max(0, Math.min(1, pct)), manquants, negation };
}
function tradNoter(saisie, it, sens) { return sens === 'version' ? tradNoterFr(saisie, it) : tradNoterJp(saisie, it); }
function tradVerdict(pct) {
  if (pct >= 0.9) return { cls: 'good', txt: 'Excellent' };
  if (pct >= 0.7) return { cls: 'good', txt: 'Bien — quelques différences' };
  if (pct >= 0.4) return { cls: 'mid', txt: 'En partie juste' };
  return { cls: 'bad', txt: 'À revoir' };
}

// ----- Explications après la réponse -----
function tradPhraseJpHtml(it, avecFurigana) {
  const furi = avecFurigana ? furiganaPhrase(it.jp, it.lec, it.plage) : null;
  if (furi) return furi;
  const p = it.plage;
  return p ? envelopperMotEtudie([...it.jp].map((c, k) => ({ h: escapeHtml(c), dans: k >= p[0] && k < p[1] }))) : escapeHtml(it.jp);
}
// Vocabulaire de l'app présent dans la phrase (mots à kanji, du plus long au plus court, sans recouvrement).
function tradVocabDeLaPhrase(it) {
  const pris = [], res = [];
  const vus = new Set();
  const cands = (DB.vocab || []).filter(v => v.mot && /[一-鿿々]/.test(v.mot) && !vus.has(v.mot) && vus.add(v.mot))
    .map(v => ({ v, p: it.jp.includes(String(v.mot).replace(/[〜～\s]/g, '').split(/[、,\/／]/)[0]) || /[ぁ-ゖ]$/.test(v.mot) ? plageMotDansPhrase(it.jp, v) : null }))
    .filter(x => x.p && x.p[1] - x.p[0] >= 1 && /[一-鿿々]/.test([...it.jp].slice(x.p[0], x.p[1]).join('')))
    .sort((a, b) => (b.p[1] - b.p[0]) - (a.p[1] - a.p[0]));
  cands.forEach(x => {
    if (pris.some(([d, f]) => x.p[0] < f && x.p[1] > d)) return;
    pris.push(x.p); res.push(x);
  });
  return res.sort((a, b) => a.p[0] - b.p[0]);
}
function tradOrigine(it) {
  if (it.src === 'g') {
    const t = PRATIQUE_THEMES.find(x => x.id === it.v.theme);
    const sec = t && GRAMMAIRE_SECTIONS.find(s => s.id === t.section);
    return (sec ? sec.label + ' · ' : '') + (t ? t.label : '');
  }
  const g = (DB.kanjiGroups || []).find(k => k.id === it.v.kanjiGroupId);
  const sem = g && DB.settings.semesters.find(s => s.id === g.semesterId);
  return g ? `${sem ? sem.label : g.semesterId} · semaine ${g.week}` : '';
}
function tradExplicationHtml(it, r, sens) {
  let h = '';
  if (it.src === 'g') {
    const car = [...it.jp];
    const kanji = c => /[一-鿿々]/.test(c || '');
    let d = it.plage[0], f = it.plage[1];
    if (kanji(car[d - 1])) { while (d > 0 && kanji(car[d - 1])) d--; } else d = Math.max(0, d - 2);
    if (kanji(car[f])) { while (f < car.length && kanji(car[f])) f++; } else f = Math.min(car.length, f + 1);
    const morceau = car.slice(d, f).join('').replace(/[、。]/g, '');
    // La partie du rappel de cours qui parle de cette réponse (ex. « で lieu d'action ou moyen »).
    const precis = String(it.v.rappel).replace(/\.$/, '').split(/[,;.]\s*(?=[〜ぁ-ゖァ-ヺ])|\s(?=〜)/).map(x => x.trim()).filter(x => it.reps.some(rp => x.includes(rp)) && x.length < 90);
    h += `<div class="trad-explic__bloc"><div class="trad-explic__titre">Point de grammaire · ${escapeHtml(it.v.sujet)}</div>
      <p>Ici, c'est <mark class="phrase-exemple__mot" lang="ja">${escapeHtml(it.reps[0])}</mark> qui porte le point travaillé, dans « <span lang="ja">${escapeHtml(morceau)}</span> »${it.v.pq ? '' : (precis.length ? ` : <strong>${escapeHtml(precis[0])}</strong>` : '')}.${it.v.pq ? ` ${escapeHtml(it.v.pq)}` : ''}${it.reps.length > 1 ? ` Accepté aussi : ${it.reps.slice(1).map(escapeHtml).join(', ')}.` : ''}</p>
      <p class="trad-explic__note">Rappel du cours : ${escapeHtml(it.v.rappel)}</p>
      ${typeof boutonLecon === 'function' ? `<p>${boutonLecon(it.v.theme)}</p>` : ''}
      ${sens === 'theme' && r.gramOk === false ? `<p class="trad-explic__alerte">Ce point n'apparaît pas dans ta réponse : c'est lui que la phrase faisait travailler.</p>` : ''}</div>`;
  } else {
    h += `<div class="trad-explic__bloc"><div class="trad-explic__titre">Mot étudié</div>
      <p><strong lang="ja">${escapeHtml(it.v.mot)}</strong> <span lang="ja">(${escapeHtml(it.v.lecture)})</span> — ${escapeHtml(it.v.sens)}</p></div>`;
  }
  const vocab = tradVocabDeLaPhrase(it).map(x => x.v).filter(v => it.src !== 'v' || v.id !== it.v.id).slice(0, 8);
  if (vocab.length) {
    h += `<div class="trad-explic__bloc"><div class="trad-explic__titre">Vocabulaire de la phrase</div><ul class="trad-explic__vocab">${vocab.map(v =>
      `<li><span lang="ja">${escapeHtml(v.mot)}</span> <span class="trad-explic__lec" lang="ja">${escapeHtml(v.lecture)}</span> ${escapeHtml(v.sens)}</li>`).join('')}</ul></div>`;
  }
  if (sens === 'theme' && r.unites && r.unites.length) {
    h += `<div class="trad-explic__bloc"><div class="trad-explic__titre">Mots attendus dans ta réponse</div><div class="trad-unites">${r.unites.map(u =>
      `<span class="trad-unite ${u.ok ? 'ok' : 'ko'}" lang="ja">${u.ok ? '✓' : '✗'} ${escapeHtml(u.t)}<small>${escapeHtml(u.lecture)}</small></span>`).join('')}</div>
      <p class="trad-explic__note">Un mot trouvé compte même si l'ordre ou la tournure diffère. Tu peux écrire en kana ou en kanji.</p></div>`;
  }
  if (sens === 'version' && (r.manquants && r.manquants.length || r.negation)) {
    h += `<div class="trad-explic__bloc"><div class="trad-explic__titre">À vérifier</div>${r.manquants.length ? `<p>Idées absentes de ta traduction : ${r.manquants.map(w => `<strong>${escapeHtml(w)}</strong>`).join(', ')}.</p>` : ''}${r.negation ? '<p class="trad-explic__alerte">Le sens est inversé : la phrase est à la forme ' + (TRAD_FR_NEGATION.test(normaliserSens(it.fr)) ? 'négative' : 'affirmative') + '.</p>' : ''}
      <p class="trad-explic__note">Les synonymes et une autre tournure sont acceptés : seules les idées comptent.</p></div>`;
  }
  return h;
}

// ----- Écrans -----
function renderTraduction() {
  const el = $('#view-traduction');
  if (!el) return;
  tradCacheSemaines = null;
  const d = tradDonnees();
  if (tradEnQuiz && d.enCours) return renderTradQuestion(el, d.enCours);
  tradEnQuiz = false;
  if (tradResultat) return renderTradResultat(el, tradResultat);
  renderTradChoix(el, d);
}
function tradBoutonsSegment(nom, options, valeur) {
  return `<div class="trad-segment" role="group">${options.map(([v, titre, sous]) =>
    `<button type="button" class="trad-segment__btn ${valeur === v ? 'actif' : ''}" data-${nom}="${v}" aria-pressed="${valeur === v}"><span>${titre}</span>${sous ? `<small>${sous}</small>` : ''}</button>`).join('')}</div>`;
}
function renderTradChoix(el, d) {
  const niveaux = tradNiveaux(tradPrefs.onglet);
  const tous = niveaux;
  const pool = tradPool(niveaux);
  const nb = Math.min(tradPrefs.nombre, pool.length);
  const ec = d.enCours;
  let h = `<h2>Traduction</h2>`;
  if (ec) {
    h += `<div class="card resume-card trad-reprise"><div><strong>Session en cours</strong><div class="trad-muted">${escapeHtml(ec.label)} · ${ec.sens === 'version' ? 'version' : 'thème'} · ${ec.index}/${ec.queue.length}</div></div>
      <div class="trad-reprise__btns"><button class="secondary" id="btnTradAbandon" type="button">Abandonner</button><button class="primary" id="btnTradReprendre" type="button">Reprendre</button></div></div>`;
  }
  h += `<div class="card trad-config">
    <div class="trad-etape"><div class="trad-etape__titre">1. Sens de traduction</div>
      ${tradBoutonsSegment('sens', [['theme', 'Thème', 'français → japonais'], ['version', 'Version', 'japonais → français']], tradPrefs.sens)}</div>
    <div class="trad-etape"><div class="trad-etape__titre trad-etape__titre--ligne">2. Niveau
      <span class="mode-toggle trad-onglets"><button type="button" class="mode-toggle-btn ${tradPrefs.onglet === 'cursus' ? 'active' : ''}" data-trad-onglet="cursus">Semestres</button><button type="button" class="mode-toggle-btn ${tradPrefs.onglet === 'jlpt' ? 'active' : ''}" data-trad-onglet="jlpt">JLPT</button></span></div>
      <div class="trad-niveaux">${niveaux.map(n => `<button type="button" class="trad-niveau ${tradChoix[n.id] ? 'actif' : ''}" data-niveau="${escapeHtml(n.id)}" aria-pressed="${!!tradChoix[n.id]}"><span>${escapeHtml(n.label)}</span><small>${n.total} phrases</small></button>`).join('') || '<p class="trad-muted">Aucune phrase pour cet onglet.</p>'}</div>
      ${niveaux.filter(n => tradChoix[n.id]).map(n => tradDetailNiveauHtml(n)).join('')}
    </div>
    <div class="trad-etape trad-etape--rangee">
      <div><div class="trad-etape__titre">3. Phrases</div>${tradBoutonsSegment('source', [['tout', 'Toutes'], ['gram', 'Grammaire'], ['voc', 'Vocabulaire']], tradPrefs.source)}</div>
      <div><div class="trad-etape__titre">4. Nombre</div><div class="trad-nombres">${TRAD_NOMBRES.map(x => `<button type="button" class="trad-nombre ${tradPrefs.nombre === x ? 'actif' : ''}" data-nombre="${x}">${x}</button>`).join('')}</div></div>
    </div>
    <div class="trad-lancer"><span class="trad-muted">${pool.length ? `${pool.length} phrase${pool.length > 1 ? 's' : ''} disponible${pool.length > 1 ? 's' : ''}${pool.length < tradPrefs.nombre ? ` — la session en comptera ${nb}` : ''}` : 'Choisis au moins un niveau.'}</span>
      <button class="primary" id="btnTradLancer" type="button" ${pool.length ? '' : 'disabled'}>${ec ? 'Nouvelle session' : 'Lancer'} (${nb})</button></div>
  </div>`;
  const hist = d.historique.slice(-6).reverse();
  if (hist.length) {
    h += `<div class="card"><h3>Tes dernières traductions</h3><ul class="trad-historique">${hist.map(x => `<li class="${classePalierPct(x.pct)}"><span>${escapeHtml(x.label)} · ${x.sens === 'version' ? 'version' : 'thème'} · ${x.n} phrases</span><strong>${formatPct(x.pct)}</strong><small>${new Date(x.date).toLocaleDateString('fr-FR')}</small></li>`).join('')}</ul></div>`;
  }
  el.innerHTML = h;
  $$('#view-traduction [data-sens]').forEach(b => b.addEventListener('click', () => { tradPrefs.sens = b.dataset.sens; tradSauverPrefs(); renderTraduction(); }));
  $$('#view-traduction [data-source]').forEach(b => b.addEventListener('click', () => { tradPrefs.source = b.dataset.source; tradSauverPrefs(); renderTraduction(); }));
  $$('#view-traduction [data-trad-onglet]').forEach(b => b.addEventListener('click', () => { tradPrefs.onglet = b.dataset.tradOnglet; tradSauverPrefs(); renderTraduction(); }));
  $$('#view-traduction [data-nombre]').forEach(b => b.addEventListener('click', () => { tradPrefs.nombre = Number(b.dataset.nombre); tradSauverPrefs(); renderTraduction(); }));
  $$('#view-traduction [data-niveau]').forEach(b => b.addEventListener('click', () => {
    const n = niveaux.find(x => x.id === b.dataset.niveau);
    if (tradChoix[n.id]) delete tradChoix[n.id];
    else tradChoix[n.id] = { semId: n.semId, gram: new Set(n.themes.map(t => t.id)), semaines: new Set(n.semaines.map(s => s.w)) };
    renderTraduction();
  }));
  $$('#view-traduction [data-detail]').forEach(b => b.addEventListener('click', () => {
    const [nivId, type, val] = b.dataset.detail.split('|');
    const c = tradChoix[nivId], n = niveaux.find(x => x.id === nivId);
    if (!c || !n) return;
    const ens = type === 'g' ? c.gram : c.semaines;
    if (val === '*') { const tout = type === 'g' ? n.themes.map(t => t.id) : n.semaines.map(s => s.w); const plein = ens.size === tout.length; ens.clear(); if (!plein) tout.forEach(x => ens.add(x)); }
    else { const v = type === 'g' ? val : Number(val); if (ens.has(v)) ens.delete(v); else ens.add(v); }
    renderTraduction();
  }));
  const lancer = $('#btnTradLancer');
  if (lancer) lancer.addEventListener('click', () => tradLancer(tous));
  if ($('#btnTradReprendre')) $('#btnTradReprendre').addEventListener('click', () => { tradEnQuiz = true; tradIndice = false; renderTraduction(); });
  if ($('#btnTradAbandon')) $('#btnTradAbandon').addEventListener('click', async () => { tradDonnees().enCours = null; await persist(); renderTraduction(); });
}
function tradDetailNiveauHtml(n) {
  const c = tradChoix[n.id];
  const groupe = (titre, type, liste, estPris, lib) => liste.length ? `<div class="trad-detail__groupe"><div class="trad-detail__tete">${titre}
      <button type="button" class="lien-retour" data-detail="${escapeHtml(n.id)}|${type}|*">${liste.every(estPris) ? 'Aucun' : 'Tout'}</button></div>
      <div class="trad-puces">${liste.map(x => `<button type="button" class="trad-puce ${estPris(x) ? 'actif' : ''}" data-detail="${escapeHtml(n.id)}|${type}|${type === 'g' ? x.id : x.w}" aria-pressed="${estPris(x)}" title="${x.n} phrase${x.n > 1 ? 's' : ''}">${lib(x)}</button>`).join('')}</div></div>` : '';
  return `<div class="trad-detail"><div class="trad-detail__nom">${escapeHtml(n.label)}</div>
    ${tradPrefs.source !== 'voc' ? groupe('Points de grammaire', 'g', n.themes, t => c.gram.has(t.id), t => escapeHtml(tradCoursCourt(t.label))) : ''}
    ${tradPrefs.source !== 'gram' ? groupe('Semaines (vocabulaire)', 's', n.semaines, s => c.semaines.has(s.w), s => 'S' + s.w) : ''}
  </div>`;
}
async function tradLancer(tous) {
  const pool = shuffle(tradPool(tous)).slice(0, tradPrefs.nombre);
  if (!pool.length) return;
  tradDonnees().enCours = { sens: tradPrefs.sens, label: tradLibelleSelection(tous), queue: pool.map(it => it.cle), index: 0, reponses: [], soumis: false, points: 0, max: 0, debut: Date.now(), gains: { xp: 0, pieces: 0 } };
  tradEnQuiz = true; tradResultat = null; tradIndice = false; tradAvertissement = '';
  await persist();
  renderTraduction();
  window.scrollTo({ top: 0 });
}

function renderTradQuestion(el, s) {
  // Phrases disparues (données mises à jour entre-temps) : on les retire de la file.
  while (s.index < s.queue.length && !tradItemDepuisCle(s.queue[s.index])) { s.queue.splice(s.index, 1); }
  if (s.index >= s.queue.length) return tradTerminer();
  const it = tradItemDepuisCle(s.queue[s.index]);
  const theme = s.sens !== 'version';
  const rep = s.soumis ? s.reponses[s.reponses.length - 1] : null;
  const r = rep ? tradNoter(rep.saisie, it, s.sens) : null;
  const v = r ? tradVerdict(r.pct) : null;
  const pctAv = Math.round((s.index / s.queue.length) * 100);
  const indice = it.src === 'g' ? `Point de grammaire : ${escapeHtml(it.v.sujet)}` : `Mot à utiliser : <span lang="ja">${escapeHtml(it.v.mot)}</span> (${escapeHtml(it.v.sens)})`;
  el.innerHTML = `
    <h2>Traduction — ${escapeHtml(s.label)}</h2>
    <div class="flashcard-wrap trad-quiz">
      <div class="session-progress"><div style="font-size:12px; color:var(--muted);">${s.index + 1} / ${s.queue.length} · ${theme ? 'Thème (français → japonais)' : 'Version (japonais → français)'}</div>
        <div class="progress-bar"><div class="progress-fill" style="width:${pctAv}%"></div></div></div>
      <div class="flashcard trad-carte">
        <div class="trad-origine">${escapeHtml(tradOrigine(it))}</div>
        <div class="trad-consigne">${theme ? 'Traduis en japonais' : 'Traduis en français'}</div>
        <div class="trad-source ${theme ? '' : 'trad-source--jp'}" ${theme ? '' : 'lang="ja"'}>${theme ? escapeHtml(it.fr) : tradPhraseJpHtml(Object.assign({}, it, { plage: null }), tradFurigana)}</div>
        ${!s.soumis ? `
          <div class="trad-aides">${theme ? `<button type="button" class="lien-retour" id="btnTradIndice">${tradIndice ? 'Masquer l’indice' : 'Indice'}</button>` : `<button type="button" class="lien-retour" id="btnTradFuri">${tradFurigana ? 'Masquer les furigana' : 'Afficher les furigana'}</button>`}${typeof boutonAudio === 'function' && !theme ? boutonAudio(it.jp, 'Écouter la phrase') : ''}</div>
          ${theme && tradIndice ? `<div class="trad-indice">${indice}</div>` : ''}
          ${tradAvertissement ? `<div class="quiz-feedback bad">${escapeHtml(tradAvertissement)}</div>` : ''}
          <textarea id="tradSaisie" class="trad-saisie" rows="2" ${theme ? 'lang="ja" placeholder="En japonais : romaji (converti en kana), kana ou kanji"' : 'placeholder="Ta traduction en français"'} autocomplete="off" autocapitalize="off" spellcheck="${theme ? 'false' : 'true'}"></textarea>
        ` : `
          <div class="quiz-feedback ${v.cls} trad-verdict"><strong>${v.txt}</strong> · ${formatPct(Math.round(r.pct * 100))} · ${rep.points}/10 points</div>
          <div class="trad-comparaison">
            <div><div class="trad-comparaison__tete">Ta réponse</div><div class="trad-comparaison__texte" ${theme ? 'lang="ja"' : ''}>${escapeHtml(rep.saisie) || '<em>(sans réponse)</em>'}</div></div>
            <div><div class="trad-comparaison__tete">Traduction attendue</div><div class="trad-comparaison__texte" ${theme ? 'lang="ja"' : ''}>${theme ? tradPhraseJpHtml(it, true) : escapeHtml(it.fr)}</div>
              ${theme ? `<div class="trad-muted trad-lecture" lang="ja">${escapeHtml(it.lec)}</div>` : `<div class="trad-muted" lang="ja">${tradPhraseJpHtml(it, true)}</div>`}</div>
          </div>
          <div class="trad-explic">${tradExplicationHtml(it, r, s.sens)}</div>
        `}
      </div>
      ${!s.soumis ? `<div class="trad-actions"><button class="secondary" id="btnTradPasser" type="button">Je ne sais pas</button><button class="primary" id="btnTradValider" type="button">Valider</button></div>`
        : `<button class="primary" id="btnTradSuivante" type="button" style="margin-top:18px;">${s.index + 1 >= s.queue.length ? 'Voir le résultat' : 'Phrase suivante'}</button>`}
      <div class="quiz-actions-bas"><button class="secondary" id="btnTradQuitter" type="button">Quitter (reprendre plus tard)</button></div>
    </div>`;
  if (!s.soumis) {
    const champ = $('#tradSaisie');
    if (theme) activerSaisieKanaDirecte(champ, false);
    champ.focus();
    champ.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); tradValider(false); }
    });
    $('#btnTradValider').addEventListener('click', () => tradValider(false));
    $('#btnTradPasser').addEventListener('click', () => tradValider(true));
    if ($('#btnTradIndice')) $('#btnTradIndice').addEventListener('click', () => { tradIndice = !tradIndice; const val = champ.value; renderTraduction(); $('#tradSaisie').value = val; });
    if ($('#btnTradFuri')) $('#btnTradFuri').addEventListener('click', () => { tradFurigana = !tradFurigana; const val = champ.value; renderTraduction(); $('#tradSaisie').value = val; });
  } else {
    const b = $('#btnTradSuivante');
    b.addEventListener('click', tradSuivante);
    b.focus({ preventScroll: true });
  }
  $('#btnTradQuitter').addEventListener('click', () => { tradEnQuiz = false; renderTraduction(); });
}
async function tradValider(passer) {
  const s = tradDonnees().enCours;
  if (!s || s.soumis) return;
  const it = tradItemDepuisCle(s.queue[s.index]);
  const champ = $('#tradSaisie');
  let val = passer ? '' : (champ ? champ.value : '');
  if (s.sens !== 'version') val = finaliserKana(val.trim(), false);
  val = val.trim();
  if (!passer) {
    if (!val) { tradAvertissement = MSG_REPONSE_VIDE + ' (ou « Je ne sais pas »)'; return renderTraduction(); }
    if (s.sens !== 'version' && aDesLettresLatines(val)) { tradAvertissement = "Ta réponse contient des lettres latines qui n'ont pas pu être converties en kana. Corrige-la (romaji accepté : ka, shi, tsu…)."; renderTraduction(); $('#tradSaisie').value = val; return; }
  }
  tradAvertissement = '';
  const r = tradNoter(val, it, s.sens);
  const points = Math.round(r.pct * 10);
  s.reponses.push({ cle: it.cle, saisie: val, pct: Math.round(r.pct * 100), points });
  s.points += points; s.max += 10; s.soumis = true;
  if (typeof gagnerXp === 'function') s.gains.xp += gagnerXp(points, null) || 0;
  if (typeof gagnerPieces === 'function') s.gains.pieces += gagnerPieces(points, null) || 0;
  await persist();
  renderTraduction();
}
async function tradSuivante() {
  const s = tradDonnees().enCours;
  if (!s || !s.soumis) return;
  s.index++; s.soumis = false; tradIndice = false;
  if (s.index >= s.queue.length) return tradTerminer();
  await persist();
  renderTraduction();
  window.scrollTo({ top: 0 });
}
async function tradTerminer() {
  const d = tradDonnees();
  const s = d.enCours;
  if (!s) return renderTraduction();
  d.enCours = null; tradEnQuiz = false;
  if (s.reponses.length) {
    const pct = s.max ? calculerPct(s.points, s.max) : 0;
    d.historique.push({ date: new Date().toISOString(), label: s.label, sens: s.sens, n: s.reponses.length, pct, points: s.points, max: s.max, dureeMs: Date.now() - s.debut });
    if (d.historique.length > 50) d.historique.splice(0, d.historique.length - 50);
    tradResultat = Object.assign({}, s, { pct, dureeMs: Date.now() - s.debut });
  }
  await persist();
  if (typeof celebrerProgressionSiBesoin === 'function') setTimeout(celebrerProgressionSiBesoin, 300);
  renderTraduction();
  window.scrollTo({ top: 0 });
}
function renderTradResultat(el, s) {
  const etat = s.pct >= 100 ? 'perfect' : (s.pct >= 70 ? 'good' : 'low');
  const theme = s.sens !== 'version';
  el.innerHTML = `
    <h2>Traduction — ${escapeHtml(s.label)}</h2>
    <div class="trad-resultat"><div class="kvt-result kvt-result--${etat}">
      <div class="kvt-result__badge">${theme ? 'Thème · français → japonais' : 'Version · japonais → français'}</div>
      <div class="kvt-result__pct">${formatPct(s.pct)}</div>
      <div class="kvt-result__points">${s.points} / ${s.max} points · ${s.reponses.length} phrases</div>
      ${s.gains && (s.gains.xp || s.gains.pieces) ? `<div class="kvt-result__gains">+${s.gains.xp || 0} XP · +${s.gains.pieces || 0} pièces</div>` : ''}
      ${Number.isFinite(s.dureeMs) ? `<div class="kvt-result__duree">Terminé en ${formatDuree(s.dureeMs)}</div>` : ''}
      <button class="kvt-result__btn" type="button" id="btnTradRefaire">Nouvelle série (même choix)</button>
      <button class="kvt-result__btn" type="button" id="btnTradRetour">Retour aux choix</button>
    </div></div>
    <div class="card"><h3>Correction</h3><ol class="trad-recap">${s.reponses.map(rep => {
      const it = tradItemDepuisCle(rep.cle);
      if (!it) return '';
      return `<li class="${classePalierPct(rep.pct)}"><div class="trad-recap__q" ${theme ? '' : 'lang="ja"'}>${theme ? escapeHtml(it.fr) : escapeHtml(it.jp)}</div>
        <div class="trad-recap__r"><span class="trad-muted">Toi :</span> <span ${theme ? 'lang="ja"' : ''}>${escapeHtml(rep.saisie) || '<em>(sans réponse)</em>'}</span></div>
        <div class="trad-recap__r"><span class="trad-muted">Attendu :</span> <span ${theme ? 'lang="ja"' : ''}>${theme ? escapeHtml(it.jp) : escapeHtml(it.fr)}</span></div>
        <strong class="trad-recap__pct">${formatPct(rep.pct)}</strong></li>`;
    }).join('')}</ol></div>`;
  $('#btnTradRetour').addEventListener('click', () => { tradResultat = null; renderTraduction(); });
  $('#btnTradRefaire').addEventListener('click', () => {
    tradResultat = null;
    const tous = tradNiveaux(tradPrefs.onglet);
    if (tradPool(tous).length) tradLancer(tous); else renderTraduction();
  });
}
// Touche « question suivante » des réglages : même comportement que dans les autres tests.
function tradActionToucheSuivante(e) {
  const s = DB && DB.tradPhrases && DB.tradPhrases.enCours;
  if (!tradEnQuiz || !s) return false;
  const cible = e.target;
  const dansChamp = cible && /^(INPUT|TEXTAREA|SELECT)$/.test(cible.tagName);
  if (s.soumis) { if (dansChamp) return false; tradSuivante(); return true; }
  const code = DB.settings.toucheSuivant;
  if (dansChamp && !/^(Shift|Control|Alt|Meta|Escape|Tab|CapsLock|F\d{1,2})$/.test(code)) return false;
  tradValider(true);
  return true;
}
