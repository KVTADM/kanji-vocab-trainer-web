// Scénarios pour les 3 nouveaux modes (17/09/2026) : Écriture, Traduction,
// Vocabulaire pratique.

function baseDB() {
  return {
    motsMasques: [],
    settings: {
      semesters: [{ id: 's1', label: 'Semestre 1', weeks: 2 }],
      pointsPerWord: 10
    },
    kanjiGroups: [
      { id: 'g1', semesterId: 's1', week: 1, kanji: '水' },
      { id: 'g2', semesterId: 's1', week: 1, kanji: '火' }
    ],
    vocab: [
      { id: 'v1', kanjiGroupId: 'g1', mot: '水曜日', lecture: 'すいようび', sens: 'mercredi' },
      { id: 'v2', kanjiGroupId: 'g1', mot: '水', lecture: 'みず', sens: 'eau' },
      { id: 'v3', kanjiGroupId: 'g2', mot: '門', lecture: 'もん / かど', sens: 'porte' }
    ],
    scores: {}, scoresKanji: {}, scoresKana: {},
    inProgress: {}, inProgressKanji: {}, inProgressKana: {}
  };
}

// ================= Écriture =================
// Stateless par choix explicite de Paul : pas de score, pas de reprise.

essai('startEcritureQuiz met en file tous les mots de la semaine', () => {
  DB = baseDB();
  startEcritureQuiz('s1', 1);
  if (quizSession.mode !== 'ecriture') throw new Error('mode incorrect : ' + quizSession.mode);
  if (quizSession.queue.length !== 3) throw new Error('attendu 3 mots, obtenu ' + quizSession.queue.length);
  if (quizSession.index !== 0 || quizSession.revealed !== false) throw new Error('etat initial incorrect');
});

essai('startEcritureQuiz respecte le filtre "Mots" (simple vs kanji groupe)', () => {
  DB = baseDB();
  // 水曜日 est un mot a kanji groupes (plusieurs kanji colles), 水 et 門 sont simples.
  startEcritureQuiz('s1', 1, 'simple');
  if (quizSession.queue.length !== 2) throw new Error('attendu 2 mots simples, obtenu ' + quizSession.queue.length);
  if (quizSession.queue.includes('v1')) throw new Error('v1 (mot groupe) ne devrait pas etre inclus');
});

essai('startEcritureQuiz respecte le masquage personnel (mot masque exclu)', () => {
  DB = baseDB();
  DB.motsMasques = ['v2'];
  startEcritureQuiz('s1', 1);
  if (quizSession.queue.includes('v2')) throw new Error('v2 est masque, ne devrait pas apparaitre');
  if (quizSession.queue.length !== 2) throw new Error('attendu 2 mots (3 - 1 masque)');
});

essai('startEcritureQuiz ne cree ni score ni progression sauvegardee (stateless)', () => {
  DB = baseDB();
  global.persistCalls = 0;
  startEcritureQuiz('s1', 1);
  if (DB.scoresEcriture || DB.inProgressEcriture) throw new Error('le mode Ecriture ne doit rien persister');
  if (global.persistCalls !== 0) throw new Error('persist() ne doit jamais etre appele par ce mode');
});

// ================= Traduction =================

essai('scoreTraductionAnswer accepte la reponse en kanji', () => {
  DB = baseDB();
  const v = DB.vocab.find(x => x.id === 'v2'); // 水 / みず
  const r = scoreTraductionAnswer('水', v);
  if (r.pct < 0.99) throw new Error('reponse en kanji devrait scorer ~100%, obtenu ' + r.pct);
});

essai('scoreTraductionAnswer accepte la reponse en kana (lecture)', () => {
  DB = baseDB();
  const v = DB.vocab.find(x => x.id === 'v2'); // 水 / みず
  const r = scoreTraductionAnswer('みず', v);
  if (r.pct < 0.99) throw new Error('reponse en kana devrait scorer ~100%, obtenu ' + r.pct);
});

essai('scoreTraductionAnswer accepte n\'importe laquelle des lectures multiples (門 = もん ou かど)', () => {
  DB = baseDB();
  const v = DB.vocab.find(x => x.id === 'v3'); // 門, lecture "もん / かど"
  const r1 = scoreTraductionAnswer('もん', v);
  const r2 = scoreTraductionAnswer('かど', v);
  if (r1.pct < 0.99) throw new Error('もん devrait scorer ~100%, obtenu ' + r1.pct);
  if (r2.pct < 0.99) throw new Error('かど devrait scorer ~100%, obtenu ' + r2.pct);
});

essai('scoreTraductionAnswer penalise une reponse fausse', () => {
  DB = baseDB();
  const v = DB.vocab.find(x => x.id === 'v2');
  const r = scoreTraductionAnswer('ぜんぜんちがう', v);
  if (r.pct > 0.3) throw new Error('une reponse totalement fausse ne devrait pas scorer haut, obtenu ' + r.pct);
});

essai('recordTraductionSessionResult est isole de DB.scores/DB.scoresKanji/DB.scoresKana', () => {
  DB = baseDB();
  recordTraductionSessionResult('s1', 1, 25, 30, 83);
  if (Object.keys(DB.scores).length !== 0) throw new Error('DB.scores ne doit pas etre touche');
  if (Object.keys(DB.scoresKanji).length !== 0) throw new Error('DB.scoresKanji ne doit pas etre touche');
  if (Object.keys(DB.scoresKana).length !== 0) throw new Error('DB.scoresKana ne doit pas etre touche');
  const entry = getTraductionScoreEntry('s1', 1);
  if (!entry || entry.best.pct !== 83) throw new Error('le score Traduction devrait etre enregistre a part');
});

essai('recordTraductionSessionResult garde le meilleur score sur plusieurs tentatives', () => {
  DB = baseDB();
  recordTraductionSessionResult('s1', 1, 10, 30, 33);
  recordTraductionSessionResult('s1', 1, 27, 30, 90);
  recordTraductionSessionResult('s1', 1, 15, 30, 50);
  const entry = getTraductionScoreEntry('s1', 1);
  if (entry.best.pct !== 90) throw new Error('attendu meilleur score 90, obtenu ' + entry.best.pct);
  if (entry.history.length !== 3) throw new Error('les 3 tentatives devraient etre dans l\'historique');
});

essai('saveTraductionInProgress puis getValidTraductionInProgress retrouve la session', () => {
  DB = baseDB();
  startTraductionQuiz('s1', 1);
  quizSession.answers.push({ mot: '水', lecture: 'みず', sens: 'eau', userAnswer: 'みず', points: 10, pct: 1 });
  saveTraductionInProgress();
  const saved = getValidTraductionInProgress('s1', 1);
  if (!saved) throw new Error('la session sauvegardee devrait etre valide');
  if (saved.index !== 1) throw new Error('index de reprise incorrect : ' + saved.index);
});

essai('clearTraductionInProgress supprime bien la sauvegarde', () => {
  DB = baseDB();
  startTraductionQuiz('s1', 1);
  quizSession.answers.push({ mot: '水', lecture: 'みず', sens: 'eau', userAnswer: 'みず', points: 10, pct: 1 });
  saveTraductionInProgress();
  clearTraductionInProgress('s1', 1);
  if (getValidTraductionInProgress('s1', 1)) throw new Error('la sauvegarde devrait avoir disparu');
});

essai('getValidTraductionInProgress ignore une sauvegarde perimee (vocabulaire different)', () => {
  DB = baseDB();
  DB.inProgressTraduction = {
    's1-w1': { queue: ['v1', 'v2', 'v-inexistant'], index: 1, answers: [{}], totals: { points: 0, maxPoints: 30 }, hardcore: false, verbeFilter: 'tous' }
  };
  if (getValidTraductionInProgress('s1', 1)) throw new Error('une file avec un id disparu ne devrait plus etre valide');
});

essai('startTraductionQuiz (forceRestart) ignore une sauvegarde existante', () => {
  DB = baseDB();
  startTraductionQuiz('s1', 1);
  quizSession.answers.push({ mot: '水', lecture: 'みず', sens: 'eau', userAnswer: 'みず', points: 10, pct: 1 });
  saveTraductionInProgress();
  startTraductionQuiz('s1', 1, true);
  if (quizSession.index !== 0) throw new Error('forceRestart devrait repartir de zero, index=' + quizSession.index);
});

// ================= Grammaire (ex-Vocabulaire pratique, 15/12/2026) =================

essai('Grammaire : themes coherents entre questions et liste des themes, sans champ vide', () => {
  const themesTrouves = new Set(PRATIQUE_VOCAB.map(v => v.theme));
  const themesAttendus = new Set(PRATIQUE_THEMES.map(t => t.id));
  if (themesTrouves.size !== themesAttendus.size || [...themesTrouves].some(t => !themesAttendus.has(t))) {
    throw new Error('themes incoherents entre PRATIQUE_VOCAB et PRATIQUE_THEMES');
  }
  const incomplet = PRATIQUE_VOCAB.find(v => !v.id || !v.mot || !v.lecture || !v.sens);
  if (incomplet) throw new Error('entree incomplete : ' + JSON.stringify(incomplet));
});

essai('PRATIQUE_VOCAB a des ids tous uniques', () => {
  const ids = new Set(PRATIQUE_VOCAB.map(v => v.id));
  if (ids.size !== PRATIQUE_VOCAB.length) throw new Error('des ids sont dupliques');
});

essai('getPratiqueList filtre correctement par theme', () => {
  const compteurs = getPratiqueList('b-compteurs1');
  if (compteurs.length === 0) throw new Error('le theme compteurs ne devrait pas etre vide');
  if (compteurs.some(v => v.theme !== 'b-compteurs1')) throw new Error('getPratiqueList a laisse passer un autre theme');
});

essai('startPratiqueQuiz met en file tous les mots du theme choisi', () => {
  DB = baseDB();
  startPratiqueQuiz('b-couleurs');
  if (quizSession.mode !== 'pratique' || quizSession.theme !== 'b-couleurs') throw new Error('etat de session incorrect');
  if (quizSession.queue.length !== getPratiqueList('b-couleurs').length) {
    throw new Error('taille de file incorrecte : ' + quizSession.queue.length);
  }
});

essai('recordPratiqueSessionResult est isole de DB.scores/DB.scoresTraduction', () => {
  DB = baseDB();
  recordPratiqueSessionResult('b-heure', 20, 27 * 10, 74);
  recordTraductionSessionResult('s1', 1, 5, 30, 17);
  if (Object.keys(DB.scores).length !== 0) throw new Error('DB.scores ne doit pas etre touche');
  const entryPratique = getPratiqueScoreEntry('b-heure');
  const entryTraduction = getTraductionScoreEntry('s1', 1);
  if (!entryPratique || entryPratique.best.pct !== 74) throw new Error('score pratique incorrect');
  if (!entryTraduction || entryTraduction.best.pct !== 17) throw new Error('les deux namespaces ne doivent pas se melanger');
});

essai('savePratiqueInProgress / getValidPratiqueInProgress / clearPratiqueInProgress font un aller-retour correct', () => {
  DB = baseDB();
  startPratiqueQuiz('b-compteurs1');
  quizSession.answers.push({ mot: 'x', lecture: 'y', sens: 'z', userAnswer: 'y', points: 10, pct: 1 });
  savePratiqueInProgress();
  const saved = getValidPratiqueInProgress('b-compteurs1');
  if (!saved || saved.index !== 1) throw new Error('reprise pratique incorrecte');
  clearPratiqueInProgress('b-compteurs1');
  if (getValidPratiqueInProgress('b-compteurs1')) throw new Error('la sauvegarde pratique devrait avoir disparu');
});

essai('un compte sans DB.scoresPratique/DB.inProgressPratique (avant migration) ne plante pas', () => {
  DB = baseDB();
  if (getPratiqueScoreEntry('b-compteurs1') !== null) throw new Error('attendu null sans DB.scoresPratique');
  if (getValidPratiqueInProgress('b-compteurs1') !== null) throw new Error('attendu null sans DB.inProgressPratique');
});

// ---------- Chrono par quiz (rang 2 de la feuille de route, 22/09/2026) ----------
essai('recordTraductionSessionResult enregistre la duree passee en 6e argument', () => {
  DB = { scoresTraduction: {} };
  recordTraductionSessionResult('s1', 9, 27, 30, 90, 88000);
  const entry = getTraductionScoreEntry('s1', 9);
  if (entry.best.dureeMs !== 88000) throw new Error(JSON.stringify(entry));
});

essai('recordPratiqueSessionResult enregistre la duree passee en 5e argument', () => {
  DB = { scoresPratique: {} };
  recordPratiqueSessionResult('b-heure', 250, 270, 92, 60000);
  const entry = getPratiqueScoreEntry('b-heure');
  if (entry.best.dureeMs !== 60000) throw new Error(JSON.stringify(entry));
});

// Double reponse : sens francais assoupli (signalement du 28/09/2026).
essai('scoreSens : casse, accents, parentheses, alternatives et ordre tolérés', () => {
  DB = baseDB();
  const ok = (saisie, sens) => {
    const r = scoreSens(saisie, sens);
    if (r.pct !== 1) throw new Error('"' + saisie + '" pour "' + sens + '" -> ' + r.pct);
  };
  ok('identique', 'identique, égal');
  ok('Descendre', "Descendre (d'un véhicule, d'un escalier)");
  ok("descendre d'un vehicule d'un escalier", "Descendre (d'un véhicule, d'un escalier)");
  ok('droite gauche', 'gauche, droite');
  ok('egal', 'identique, égal');
  ok('SOUTIEN', 'Soutien / support.');
  ok('se promener aux alentours de la gare', 'Se promener aux alentours de la gare');
  const faux = scoreSens('voiture', 'gauche, droite');
  if (faux.pct > 0.5) throw new Error('une reponse fausse passe : ' + faux.pct);
  const vide = scoreSens('', 'gauche, droite');
  if (vide.pct !== 0) throw new Error('une reponse vide rapporte des points : ' + vide.pct);
});

essai('durée de session : une pause (session reprise le lendemain) ne compte pas', () => {
  const t = { startedAt: Date.now() - 30000 };
  noterActivite(t);                                  // 1re réponse après 30 s
  t.derniereActivite = Date.now() - 24 * 3600 * 1000; // puis 24 h de pause
  noterActivite(t);
  const d = dureeSessionMs(t);
  if (d > 30000 + DUREE_PLAFOND_ENTRE_REPONSES_MS + 1000 || d < 30000) throw new Error('durée=' + d);
  if (dureeSessionMs({ startedAt: Date.now() - 5000 }) < 5000) throw new Error('repli sur startedAt cassé');
});

// ---------- Classement et % (29/09/2026) ----------

essai('calculerPct / formatPct : 1 décimale si pas rond, 100 % réservé au sans-faute', () => {
  if (calculerPct(390, 400) !== 97.5) throw new Error('390/400 = ' + calculerPct(390, 400));
  if (calculerPct(569, 570) !== 99.8) throw new Error('569/570 = ' + calculerPct(569, 570));
  if (calculerPct(5699, 5700) !== 99.9) throw new Error('presque parfait doit plafonner à 99,9 : ' + calculerPct(5699, 5700));
  if (calculerPct(10, 10) !== 100 || calculerPct(0, 0) !== 0) throw new Error('bornes');
  if (formatPct(97.5) !== '97,5 %' || formatPct(100) !== '100 %' || formatPct(84) !== '84 %') throw new Error(formatPct(97.5) + '|' + formatPct(100));
});

essai('comparerResultats : %, puis difficulté, puis temps', () => {
  const r = (pct, difficulte, dureeMs) => ({ pct, difficulte, dureeMs });
  if (!(comparerResultats(r(100, 'difficile', 90000), r(100, 'normal', 30000)) > 0)) throw new Error('Difficile devrait battre Normal à % égal');
  if (!(comparerResultats(r(100, 'facile', 10000), r(100, 'normal', 60000)) < 0)) throw new Error('Facile devrait perdre même plus rapide');
  if (!(comparerResultats(r(100, 'normal', 60000), r(80, 'difficile', 1000)) > 0)) throw new Error('le % passe avant la difficulté');
  if (!(comparerResultats(r(90, 'normal', 40000), r(90, 'normal', 50000)) > 0)) throw new Error('le plus rapide gagne');
});

essai('meilleurPourClassement ignore les sessions filtrées ; nbEssais compte les recommencements', () => {
  DB = baseDB();
  const hist = [
    { pct: 100, verbeFilter: 'simple', difficulte: 'normal' },
    { pct: 80, verbeFilter: 'tous', difficulte: 'normal' },
    { pct: 70 } // ancienne tentative sans filtre enregistre = "tous"
  ];
  if (meilleurPourClassement(hist).pct !== 80) throw new Error('la session filtrée à 100 % ne doit pas compter');
  if (meilleurPourClassement([{ pct: 100, verbeFilter: 'simple' }]) !== null) throw new Error('rien d\'éligible -> null');
  noterRecommencement('vocab', 's1', 3); noterRecommencement('vocab', 's1', 3);
  if (nbEssais({ history: hist }, 'vocab', 's1', 3) !== 5) throw new Error('3 terminées + 2 recommencées = 5, obtenu ' + nbEssais({ history: hist }, 'vocab', 's1', 3));
});

essai('rechercherVocab : kanji, kana, romaji et français (sans accents) ; mots masqués exclus', () => {
  DB = baseDB();
  DB.kanjiGroups.push({ id: 'g9', semesterId: 's1', week: 2, kanji: '験' });
  DB.vocab.push({ id: 'v9', kanjiGroupId: 'g9', mot: '試験', lecture: 'しけん', sens: 'Examen, épreuve' });
  const ids = (q) => rechercherVocab(q).map(r => r.v.id);
  if (!ids('試験').includes('v9')) throw new Error('kanji');
  if (!ids('しけん').includes('v9')) throw new Error('kana');
  if (!ids('shiken').includes('v9')) throw new Error('romaji');
  if (!ids('EPREUVE').includes('v9')) throw new Error('français sans accent');
  if (ids('').length) throw new Error('requête vide');
  DB.motsMasques = ['v9'];
  if (ids('試験').includes('v9')) throw new Error('mot masqué trouvé');
});


essai('trace : fleches precedent/suivant parcourent les kanji de la semaine et s\'arretent aux bords', () => {
  modalTraceListe = ['日', '月', '火'];
  modalTraceKanji = '日';
  if (traceKanjiVoisin(-1)) throw new Error('pas de precedent avant le premier');
  if (!traceKanjiVoisin(1) || modalTraceKanji !== '月') throw new Error('suivant 日 -> 月');
  if (!traceKanjiVoisin(1) || modalTraceKanji !== '火') throw new Error('suivant 月 -> 火');
  if (traceKanjiVoisin(1)) throw new Error('pas de suivant apres le dernier');
  if (!traceKanjiVoisin(-1) || modalTraceKanji !== '月') throw new Error('precedent 火 -> 月');
  const html = htmlNavTraceKanji();
  if (!html.includes('2 / 3')) throw new Error('position affichee incorrecte : ' + html);
  if (html.includes('btnTracePrec" aria-label="Kanji precedent" title="Kanji precedent (fleche gauche)" disabled')) throw new Error('precedent ne devrait pas etre desactive au milieu');
  modalTraceListe = null;
  if (htmlNavTraceKanji() !== '') throw new Error('pas de fleches hors page Vocabulaire');
  if (traceKanjiVoisin(1)) throw new Error('pas de navigation sans liste');
  modalTraceKanji = null;
});

essai('cartes du vocabulaire pratique : couleur de palier selon le meilleur score', () => {
  DB = baseDB();
  DB.scoresPratique = { 'b-compteurs1': { best: { points: 10, maxPoints: 10, pct: 100, history: [] }, history: [] }, 'b-couleurs': { best: { points: 2, maxPoints: 10, pct: 20 }, history: [] }, 'b-heure': { best: { points: 6, maxPoints: 10, pct: 60 }, history: [] } };
  const html = buildPratiqueCardsHtml('review-week-card', 'r');
  const carte = (t) => (html.split('\n').find(l => l.includes('data-theme="' + t + '"')) || '');
  if (!carte('b-compteurs1').includes('palier-parfait')) throw new Error('compteurs 100% devrait etre palier-parfait');
  if (!carte('b-couleurs').includes('palier-faible')) throw new Error('couleurs 20% devrait etre palier-faible');
  if (!carte('b-heure').includes('palier-moyen')) throw new Error('heure 60% devrait etre palier-moyen');
  if (carte('b-compteurs2').includes('palier')) throw new Error('un theme sans score ne doit pas avoir de palier');
});

essai('traduction : le sens est decoupe hors parentheses, une definition par ligne', () => {
  const p = decouperSens('cohue, encombrement');
  if (p.length !== 2 || p[0] !== 'cohue' || p[1] !== 'encombrement') throw new Error('decoupe : ' + JSON.stringify(p));
  const q = decouperSens('un (objet, generique)');
  if (q.length !== 1 || q[0] !== 'un (objet, generique)') throw new Error('virgule entre parentheses coupee : ' + JSON.stringify(q));
  if (decouperSens('a; b, c').length !== 3) throw new Error('point-virgule');
  if (decouperSens('').length !== 0) throw new Error('vide');
  const h = htmlSensTraduction('cohue, encombrement');
  if ((h.match(/sens-trad-ligne/g) || []).length !== 2) throw new Error('2 lignes attendues');
  if (!htmlSensTraduction('<b>x</b>').includes('&lt;b&gt;')) throw new Error('echappement HTML');
  if (classeTailleSens(['abc']) !== '' || classeTailleSens(['a'.repeat(30)]) !== 'sens-trad--long' || classeTailleSens(['a'.repeat(50)]) !== 'sens-trad--tres-long') throw new Error('classes de taille');
});

essai('reponse vide : message habituel + bouton "Je ne sais pas" seulement dans ce cas', () => {
  if (verifierSaisieJp('') !== MSG_REPONSE_VIDE || verifierSaisieJp('   ') !== MSG_REPONSE_VIDE) throw new Error('message vide attendu');
  quizSession = { warning: MSG_REPONSE_VIDE };
  if (!htmlBoutonPasser().includes('btn-passer-sans-reponse')) throw new Error('bouton attendu apres une validation vide');
  quizSession = { warning: 'Ta réponse contient du kanji' };
  if (htmlBoutonPasser() !== '') throw new Error('pas de bouton pour un autre avertissement');
  quizSession = null;
  if (htmlBoutonPasser() !== '') throw new Error('pas de bouton sans session');
});

essai('reponse vide : chaque mode sait noter une reponse vide (0 point, pas d\'erreur)', () => {
  const v = { mot: '学校', lecture: 'がっこう', sens: 'ecole' };
  [scoreAnswer('', v.lecture), scoreTraductionAnswer('', v), scoreDoubleAnswer('', '', v)].forEach((r, i) => {
    if (!r || r.points !== 0) throw new Error('mode ' + i + ' : une reponse vide doit valoir 0 point');
  });
});

essai('indications de cours : chaque mot a un sujet et un rappel courts, affiches avant la reponse', () => {
  PRATIQUE_VOCAB.forEach(v => {
    if (!v.sujet || v.sujet.length < 4 || v.sujet.length > 60) throw new Error('sujet invalide : ' + v.id + ' ' + v.sujet);
    if (!v.rappel || v.rappel.length < 20 || v.rappel.length > 200) throw new Error('rappel invalide : ' + v.id);
    if (/Nombre de base/.test(v.note || '')) throw new Error('note parasite : ' + v.id);
  });
  const h1 = htmlIndiceCours(PRATIQUE_VOCAB[0], true);
  if (h1.indexOf('indice-cours__sujet') < 0 || h1.indexOf('indice-cours__rappel') < 0) throw new Error('sujet + rappel attendus');
  const h2 = htmlIndiceCours(PRATIQUE_VOCAB[0], false);
  if (h2.indexOf('indice-cours__rappel') >= 0) throw new Error('rappel masque attendu (mode difficile / apres reponse)');
  if (htmlIndiceCours({ mot: 'x' }, true) !== '') throw new Error('entree sans sujet : rien a afficher');
});

essai('Ecriture : resultat perso = somme des notes 10/5/0, sans enregistrement', () => {
  const r = calculerResultatEcriture([{ id: 'a', note: 10 }, { id: 'b', note: 5 }, { id: 'c', note: 0 }]);
  if (r.total !== 15 || r.max !== 30 || r.pct !== 50) throw new Error(JSON.stringify(r));
  if (calculerResultatEcriture([]).pct !== 0) throw new Error('liste vide');
});
essai('Fin de test : bouton semaine suivante seulement s il existe une semaine suivante non vide', () => {
  if (htmlBoutonSemaineSuivante(null) !== '') throw new Error('sans session : rien');
  if (htmlBoutonSemaineSuivante({ semesterId: 'inconnu', week: 1 }) !== '') throw new Error('semestre inconnu : rien');
});

essai('retours du 05/10 : le meilleur resultat affiche est celui du classement (sessions completes)', () => {
  const entry = { best: null, history: [
    { pct: 100, points: 10, maxPoints: 10, verbeFilter: 'kanji_groupe', dureeMs: 1000 },
    { pct: 80, points: 8, maxPoints: 10, verbeFilter: 'tous', dureeMs: 2000 }
  ] };
  majMeilleurResultat(entry, entry.history[1]);
  if (entry.best.pct !== 80) throw new Error('le meilleur doit venir d une session complete : ' + entry.best.pct);
  const seul = { best: null, history: [{ pct: 90, verbeFilter: 'simple' }] };
  majMeilleurResultat(seul, seul.history[0]);
  if (seul.best.pct !== 90) throw new Error('sans session complete, on garde la meilleure');
});
essai('ecran de fin : correction complete, gains, progression et bouton recommencer', () => {
  const rec = htmlRecapReponses({ answers: [{ mot: '書', lecture: 'か', sens: 'écrire', userAnswer: 'か', points: 5, pct: 1 }, { mot: '読', lecture: 'よ', sens: 'lire', userAnswer: '', points: 0, pct: 0 }] });
  if (rec.indexOf('Correction complète') < 0 || rec.indexOf('recap-ok') < 0 || rec.indexOf('recap-bad') < 0) throw new Error('recap incomplet');
  if (htmlRecapReponses({ answers: [] }) !== '') throw new Error('rien sans reponses');
  const ex = htmlExtrasResultat({ gains: { xp: 120, pieces: 8 } }, { best: { pct: 90 }, history: [{ pct: 70, dureeMs: 90000 }, { pct: 90, dureeMs: 60000 }] });
  if (ex.indexOf('+120 XP') < 0 || ex.indexOf('+20 %') < 0 || ex.indexOf('plus vite') < 0) throw new Error(ex);
  if (htmlBoutonRecommencerFin().indexOf('btnRecommencerFin') < 0) throw new Error('bouton recommencer');
});
essai('Traduction : les cartes de semaine portent la couleur de palier', () => {
  if (classePalierPct(100) !== 'palier-parfait' || classePalierPct(50) !== 'palier-moyen') throw new Error('paliers');
});

// Conjugaison (toutes les formes) et Expressions en て (traduction) -- 24/10/2026, listes de Paul.
essai('Entrees a plusieurs mots (縁側、外側、内側...) : un seul des mots suffit', () => {
  const seed = JSON.parse(require('fs').readFileSync(__dirname + '/../seed-data.json', 'utf8'));
  const l = seed.vocab.filter(v => v.mot.includes('、'));
  if (l.length !== 6) throw new Error('6 entrees attendues, trouve ' + l.length);
  l.forEach(v => {
    if (v.lecture.includes('、')) throw new Error('lecture avec 、 : ' + v.id);
    v.lecture.split('/').forEach(a => {
      if (scoreAnswer(a.trim(), v.lecture).pct < 0.99) throw new Error(v.mot + ' : ' + a.trim() + ' refuse');
    });
  });
});

essai('Voix : kana/katakana, chiffres, homophone en kanji, "です", et le mot "passe"', () => {
  DB.vocab = [{ id: 'h', mot: '火', lecture: 'ひ', sens: 'feu' }, { id: 'a', mot: '日', lecture: 'ひ', sens: 'jour' }];
  const v = { mot: '学生', lecture: 'がくせい' }, tr = { mot: '三日', lecture: 'みっか' }, hi = { mot: '日', lecture: 'ひ' };
  if (voixCorrespond(['がくせい'], v) !== 0) throw new Error('kana');
  if (voixCorrespond(['ガクセイ。'], v) !== 0) throw new Error('katakana/ponctuation');
  if (voixCorrespond(['学生です'], v) !== 0) throw new Error('です');
  if (voixCorrespond(['学校', 'がくせい'], v) !== 1) throw new Error('2e proposition');
  if (voixCorrespond(['3日'], tr) !== 0) throw new Error('chiffre');
  if (voixCorrespond(['火'], hi) !== 0) throw new Error('homophone');
  if (voixCorrespond(['ひ'], hi) !== 0) throw new Error('kana seul');
  if (voixCorrespond(['ひー'], hi) !== 0 || voixCorrespond(['日は'], hi) !== 0) throw new Error('son long / particule collee');
  if (voixCorrespond(['まえに'], { mot: '前', lecture: 'まえ' }) !== 0 || voixCorrespond(['マエ'], { mot: '前', lecture: 'まえ' }) !== 0) throw new Error('まえ');
  if (voixCorrespond(['がっこう'], v) !== -1) throw new Error('mauvais mot accepte');
  if (voixCorrespond(['く'], { mot: '国', lecture: 'くに' }) !== -1) throw new Error('syllabe seule acceptee');
  ['パス', 'ぱす', 'パッセ', 'パース', 'バス', 'passe', 'Pass', 'スキップ', '次', 'つぎ', 'スイバン', 'スワン', 'suivant'].forEach(t => { if (!voixEstPasse([t])) throw new Error('passe non reconnu : ' + t); });
  if (voixEstPasse(['がくせい']) || voixEstPasse(['ぱんだ'])) throw new Error('faux passe');
  if (chiffresEnKanji('12月 20日 5') !== '十二月 二十日 五') throw new Error('nombres : ' + chiffresEnKanji('12月 20日 5'));
});

essai('Voix : un autre mot connu (反対に, 文化) n\'est pas accepte pour 反対 / 文 ; chiffres dans le mot (97億人)', () => {
  DB.vocab = [{ id: '1', mot: '反対', lecture: 'はんたい', sens: 'x' }, { id: '2', mot: '反対に', lecture: 'はんたいに', sens: 'x' }, { id: '3', mot: '文', lecture: 'ぶん', sens: 'x' }, { id: '4', mot: '文化', lecture: 'ぶんか', sens: 'x' }];
  if (voixCorrespond(['はんたいに'], { mot: '反対', lecture: 'はんたい' }) !== -1) throw new Error('反対に accepte pour 反対');
  if (voixCorrespond(['ぶんか'], { mot: '文', lecture: 'ぶん' }) !== -1) throw new Error('文化 accepte pour 文');
  if (voixCorrespond(['はんたい'], { mot: '反対', lecture: 'はんたい' }) !== 0) throw new Error('bon mot refuse');
  if (voixCorrespond(['97億人'], { mot: '97億人', lecture: 'きゅうじゅうななおくにん' }) !== 0) throw new Error('chiffres');
});

essai('Touche "question suivante" : toutes les touches permises (Maj/Ctrl/Echap/Tab inclus), libelles lisibles', () => {
  if (TOUCHE_SUIVANT_DEFAUT !== 'ArrowRight') throw new Error('defaut');
  ['ArrowRight', 'Space', 'KeyN', 'Digit3', 'F2', 'Enter', 'Numpad5', 'Backspace', 'Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Backquote'].forEach(c => { if (!toucheSuivantValide(c)) throw new Error(c + ' refusee'); });
  ['', 'Unidentified', 'DeadCircumflex', null, undefined].forEach(c => { if (toucheSuivantValide(c)) throw new Error(c + ' acceptee'); });
  if (normaliserToucheSuivant('ShiftLeft') !== 'Shift' || normaliserToucheSuivant('ShiftRight') !== 'Shift' || normaliserToucheSuivant('ControlRight') !== 'Control' || normaliserToucheSuivant('MetaLeft') !== 'Meta' || normaliserToucheSuivant('AltRight') !== 'Alt') throw new Error('gauche/droite');
  if (normaliserToucheSuivant('KeyN') !== 'KeyN' || normaliserToucheSuivant('ArrowLeft') !== 'ArrowLeft') throw new Error('touches normales modifiees');
  if (libelleToucheSuivant('ArrowRight') !== '→ (flèche droite)' || libelleToucheSuivant('Space') !== 'Espace') throw new Error('libelle fleche/espace');
  if (libelleToucheSuivant('KeyN') !== 'N' || libelleToucheSuivant('Digit3') !== '3' || libelleToucheSuivant('F2') !== 'F2') throw new Error('libelle lettre/chiffre/F2');
  if (libelleToucheSuivant('Shift') !== 'Maj (Shift)' || libelleToucheSuivant('Escape') !== 'Échap') throw new Error('libelle Maj/Echap');
  if (libelleToucheSuivant('') !== 'aucune (désactivée)') throw new Error('libelle vide');
});

essai('Precision de sens : separee de la traduction, non exigee a la saisie', () => {
  const s = separerPrecisionSens('monter, se lever (aller plus haut : prix ou étage)');
  if (s.base !== 'monter, se lever' || s.precision !== 'aller plus haut : prix ou étage') throw new Error(JSON.stringify(s));
  if (separerPrecisionSens('réponse').precision !== '' || separerPrecisionSens('réponse').base !== 'réponse') throw new Error('sans parenthese');
  const h = htmlSensTraduction('réponse, solution (à un exercice ou un problème)');
  if (!/sens-trad-precision">\(à un exercice ou un problème\)</.test(h) || (h.match(/sens-trad-ligne/g) || []).length !== 2) throw new Error(h);
  if (scoreSens('réponse', 'réponse (à une question ou une enquête)').pct < 0.99) throw new Error('la parenthese est exigee');
  if (scoreSens('monter', 'monter, gravir (grimper pas à pas : escalier ou montagne)').pct < 0.99) throw new Error('alternative refusee');
});

essai('Traductions precisees : dans une meme semaine (L0 a L2), plus aucun sens strictement identique entre deux mots', () => {
  const seed = JSON.parse(require('fs').readFileSync(__dirname + '/../seed-data.json', 'utf8'));
  const G = {}; seed.kanjiGroups.forEach(g => { G[g.id] = g; });
  const vus = {}; const pb = [];
  seed.vocab.forEach(v => {
    const g = G[v.kanjiGroupId];
    if (!g || !['l0-s1', 'l0-s2', 's1', 's2', 's3', 's4'].includes(g.semesterId)) return;
    const k = g.semesterId + ':' + g.week + ':' + v.sens.trim().toLowerCase();
    if (vus[k] && vus[k] !== v.mot) pb.push(vus[k] + ' / ' + v.mot + ' = ' + v.sens);
    vus[k] = v.mot;
  });
  if (pb.length) throw new Error(pb.slice(0, 5).join(' ; '));
  const g = id => seed.vocab.find(v => v.id === id).sens;
  if (g('v-l0s2-w6-03-01') !== 'réponse (à une question ou une enquête)' || g('v-l0s2-w6-03-04') !== 'réponse (mot courant)') throw new Error('回答 / 答え');
  seed.vocab.forEach(v => { (v.sens.match(/\(([^)]*)\)/g) || []).forEach(p => { if (/^\([^)]*$/.test(p)) throw new Error('parenthese : ' + v.sens); }); });
});

essai('Traductions claires (L0 a L2) : deux mots differents qui partagent une traduction ont une precision entre parentheses', () => {
  const seed = JSON.parse(require('fs').readFileSync(__dirname + '/../seed-data.json', 'utf8'));
  const G = {}; seed.kanjiGroups.forEach(g => { G[g.id] = g; });
  const idx = {};
  seed.vocab.forEach(v => {
    const g = G[v.kanjiGroupId];
    if (!g || !['l0-s1', 'l0-s2', 's1', 's2', 's3', 's4'].includes(g.semesterId) || v.sens.includes('(')) return;
    v.sens.split(/[\/,;]/).map(normaliserSens).filter(Boolean).forEach(a => { (idx[a] = idx[a] || new Set()).add(v.mot); });
  });
  const pb = Object.entries(idx).filter(([, s]) => s.size > 1).map(([a, s]) => a + ' : ' + [...s].join(' / '));
  if (pb.length) throw new Error(pb.length + ' cas, ex. ' + pb.slice(0, 4).join(' ; '));
});

essai('Traductions a double sens precisees (鶏肉 = poulet la viande...) et pas de separateur dans une parenthese (L0 a L2)', () => {
  const seed = JSON.parse(require('fs').readFileSync(__dirname + '/../seed-data.json', 'utf8'));
  const s = id => seed.vocab.find(v => v.id === id).sens;
  if (s('v-l0s2-w7-02-06') !== 'poulet (la viande)' || s('v-l0s2-w7-02-05') !== 'porc (la viande)') throw new Error('鶏肉 / 豚肉');
  if (s('v-mrhvk4vh1muh8') !== 'manger, boire (honorifique)') throw new Error('召しあがる');
  if (s('v-l0s2-w7-01-03') !== 'entrée (porte ou accès pour entrer : contraire de 出口)' || scoreSens('entrée', s('v-l0s2-w7-01-03')).pct < 0.99) throw new Error('入口');
  if (scoreSens('poulet', s('v-l0s2-w7-02-06')).pct < 0.99) throw new Error('poulet refuse');
  const G = {}; seed.kanjiGroups.forEach(g => { G[g.id] = g; });
  const pb = seed.vocab.filter(v => G[v.kanjiGroupId] && ['l0-s1', 'l0-s2', 's1', 's2', 's3', 's4'].includes(G[v.kanjiGroupId].semesterId)
    && /\([^()]*[,\/;][^()]*\)/.test(v.sens)).map(v => v.mot + ' = ' + v.sens);
  if (pb.length) throw new Error(pb.length + ' : ' + pb.slice(0, 4).join(' ; '));
  if (scoreSens('liquide', 'Froid (au toucher : objet ou liquide)').pct > 0.6) throw new Error('le mot de la parenthese est accepte');
});

essai('Phrase d\'exemple : le mot etudie est retrouve et mis en evidence (conjugaisons, kana, furigana)', () => {
  const t = (ph, v) => { const p = plageMotDansPhrase(ph, v); return p ? [...ph].slice(p[0], p[1]).join('') : null; };
  if (t('鶏肉と野菜を食べます。', { mot: '鶏肉', lecture: 'とりにく' }) !== '鶏肉') throw new Error('mot tel quel');
  if (t('毎朝パンを食べました。', { mot: '食べる', lecture: 'たべる' }) !== '食べ') throw new Error('verbe conjugue');
  if (t('この山は高くないです。', { mot: '高い', lecture: 'たかい' }) !== '高') throw new Error('adjectif');
  if (t('ボールが坂をころがります。', { mot: 'ころがる', lecture: 'ころがる' }) !== 'ころが') throw new Error('verbe en kana');
  if (t('私と妹は仲が良いです。', { mot: '仲良し', lecture: 'なかよし' }) !== null) throw new Error('faux positif');
  const h = furiganaPhrase('鶏肉が好きです。', 'とりにくがすきです。', [0, 2]);
  if (!/^<mark class="phrase-exemple__mot"><ruby>鶏肉<rt>とりにく<\/rt><\/ruby><\/mark>が/.test(h)) throw new Error(h);
  if (/<mark/.test(furiganaPhrase('鶏肉が好きです。', 'とりにくがすきです。'))) throw new Error('mark sans plage');
});

essai('Revision aleatoire : tirage dans les semaines choisies, libelle, reprise, nombre de questions', () => {
  const ancien = DB;
  try {
    const groupes = [], vocab = [];
    [['l0-s1', 1], ['l0-s1', 2], ['l0-s2', 1], ['l0-s2', 2]].forEach(([s, w], k) => {
      groupes.push({ id: 'g' + k, semesterId: s, week: w, kanji: '字' });
      for (let i = 0; i < 30; i++) vocab.push({ id: `v${k}-${i}`, kanjiGroupId: 'g' + k, mot: '字' + i, lecture: 'じ', sens: 'x' });
    });
    DB = { settings: { pointsPerWord: 10, semesters: [{ id: 'l0-s1', label: 'Semestre 1 Débutant', weeks: 2 }, { id: 'l0-s2', label: 'Semestre 2 Débutant', weeks: 3 }] },
      kanjiGroups: groupes, vocab, motsMasques: [], inProgress: {}, inProgressTraduction: {}, inProgressDouble: {} };
    const cles = ['l0-s1|1', 'l0-s1|2', 'l0-s2|2'];
    if (poolAleatoire(cles).length !== 90) throw new Error('pool ' + poolAleatoire(cles).length);
    if (libelleSelectionAleatoire(cles) !== 'Semestre 1 Débutant + Semestre 2 Débutant S2') throw new Error(libelleSelectionAleatoire(cles));
    if (libelleSelectionAleatoire(['l0-s2|1', 'l0-s2|2']) !== 'Semestre 2 Débutant') throw new Error('semestre entier (semaine 3 vide ignoree)');
    startAleatoire('traduction', cles, 25);
    if (quizSession.mode !== 'traduction' || quizSession.queue.length !== 25 || !quizSession.nonClasse || !quizSession.aleatoire) throw new Error('session');
    if (quizSession.totals.maxPoints !== 250 || new Set(quizSession.queue).size !== 25) throw new Error('points ou doublons');
    const ids = new Set(poolAleatoire(cles));
    if (!quizSession.queue.every(id => ids.has(id))) throw new Error('mot hors selection');
    if (titreSemaineSession(quizSession) !== 'Révision aléatoire · Semestre 1 Débutant + Semestre 2 Débutant S2') throw new Error(titreSemaineSession(quizSession));
    quizSession.answers = [{ mot: 'x' }, { mot: 'y' }]; quizSession.totals.points = 20;
    saveTraductionInProgress();
    const r = repriseAleatoire();
    if (!r || r.saved.index !== 2 || r.meta.mode !== 'traduction') throw new Error('reprise');
    quizSession = null;
    if (!reprendreAleatoire() || quizSession.index !== 2 || quizSession.totals.points !== 20 || !quizSession.aleatoire || !quizSession.nonClasse) throw new Error('reprise session');
    startAleatoire('vocab', ['l0-s1|1'], 100);
    if (quizSession.queue.length !== 30 || quizSession.mode) throw new Error('plafond au nombre de mots / mode vocab');
    if (repriseAleatoire()) throw new Error('ancienne reprise traduction non effacee');
    startAleatoire('double', cles, 0);
    if (quizSession.mode !== 'double' || quizSession.queue.length !== 90) throw new Error('tout');
    if (getValidInProgress('l0-s1', 1) !== null) throw new Error('semaine normale touchee');
  } finally { DB = ancien; quizSession = null; }
});

// ================= Tableau Grammaire (15/12/2026) =================
essai('Grammaire : chaque test compte 15 questions, ids uniques, chaque theme dans une seule section', () => {
  const vus = new Map();
  GRAMMAIRE_SECTIONS.forEach(sec => sec.themes.forEach(t => {
    if (vus.has(t)) throw new Error('theme dans deux sections : ' + t);
    vus.set(t, sec.id);
  }));
  PRATIQUE_THEMES.forEach(t => {
    if (!vus.has(t.id)) throw new Error('theme hors section : ' + t.id);
    const n = getPratiqueList(t.id).length;
    if (n !== 15) throw new Error(t.id + ' : ' + n + ' questions au lieu de 15');
  });
  const ids = new Set(PRATIQUE_VOCAB.map(v => v.id));
  if (ids.size !== PRATIQUE_VOCAB.length) throw new Error('ids dupliques');
});

essai('Grammaire : sections Bases + S1 a S4 (Cursus) et N5 a N1 (JLPT), dans cet ordre', () => {
  const cursus = GRAMMAIRE_SECTIONS.filter(s => s.onglet === 'cursus').map(s => s.id).join(',');
  const jlpt = GRAMMAIRE_SECTIONS.filter(s => s.onglet === 'jlpt').map(s => s.id).join(',');
  if (cursus !== 'bases,s1,s2,s3,s4') throw new Error('cursus : ' + cursus);
  if (jlpt !== 'n5,n4,n3,n2,n1') throw new Error('jlpt : ' + jlpt);
  if (GRAMMAIRE_SECTIONS.find(s => s.id === 's1').themes.length !== 11) throw new Error('S1 : un test par cours (11)');
  if (GRAMMAIRE_SECTIONS.find(s => s.id === 's2').themes.length !== 11) throw new Error('S2 : un test par cours (11)');
});

essai('Grammaire : phrases a trous avec un seul trou, reponses en kana, phrase complete en note', () => {
  const kana = /^[\u3040-\u30ffー・\/ ]+$/;
  PRATIQUE_VOCAB.forEach(v => {
    if (!kana.test(v.lecture)) throw new Error('reponse non kana : ' + v.id + ' ' + v.lecture);
    if (v.cloze) {
      if (v.mot.split('___').length !== 2) throw new Error('un seul trou attendu : ' + v.id);
      const rep = v.lecture.split('/')[0];
      if (!v.note || v.note.indexOf(v.mot.replace('___', rep)) < 0) throw new Error('phrase complete absente : ' + v.id);
    }
    if (v.base && v.base === v.mot) throw new Error('la base ne doit pas etre la reponse : ' + v.id);
  });
});

essai('Grammaire : quelques reponses cles (formes et particules)', () => {
  const t = (id, mot) => getPratiqueList(id).find(v => v.mot === mot);
  const a = t('n4-1', '来られる');
  if (!a || a.lecture !== 'こられる' || a.base !== '来る') throw new Error('potentiel de 来る');
  const b = t('n5-2', 'よくない');
  if (!b || b.base !== 'いい') throw new Error('negatif de いい');
  if (scoreAnswer('ぐらい', 'ぐらい/くらい').pct < 0.99 || scoreAnswer('くらい', 'ぐらい/くらい').pct < 0.99) throw new Error('les deux variantes doivent passer');
});

essai('Grammaire : cartes filtrees par section, libelle en questions, session de 15', () => {
  DB = baseDB();
  const html = buildPratiqueCardsHtml('review-week-card', 'r', ['n5-1', 'n5-2']);
  if ((html.match(/data-theme="/g) || []).length !== 2) throw new Error('2 cartes attendues');
  if (html.indexOf('15 questions') < 0) throw new Error('libelle 15 questions attendu');
  startPratiqueQuiz('s1-c01');
  if (quizSession.queue.length !== 15) throw new Error('15 questions attendues : ' + quizSession.queue.length);
});
