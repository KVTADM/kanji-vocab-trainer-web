const item = (id) => tradItemGram(PRATIQUE_VOCAB.find(v => v.id === id) || PRATIQUE_VOCAB.find(v => v.cloze && v.mot.includes(id)));
const pct = (s, it, sens) => Math.round(tradNoter(s, it, sens || 'theme').pct * 100);

essai('toutes les phrases de grammaire ont une lecture alignable sur la phrase', () => {
  const ko = PRATIQUE_VOCAB.filter(v => v.cloze).map(tradItemGram).filter(it => !it || !tradAligner(it.jp, it.lec));
  if (ko.length) throw new Error(ko.length + ' phrases : ' + ko.slice(0, 3).map(i => i && i.jp).join(' | '));
});
essai('thème : la phrase exacte vaut 100 %, en kana comme en kanji, avec ou sans ponctuation', () => {
  const it = item('図書館___勉強します');
  if (pct(it.jp, it) !== 100) throw new Error('kanji ' + pct(it.jp, it));
  if (pct(it.lec.replace(/[。、]/g, ''), it) !== 100) throw new Error('kana ' + pct(it.lec, it));
  if (pct('としょかんで勉強します', it) !== 100) throw new Error('mélange kana/kanji');
});
essai('thème : sans le point de grammaire attendu, la note reste sous 60 %', () => {
  const it = item('図書館___勉強します');
  const r = tradNoterJp('としょかんに べんきょうします', it);
  if (r.gramOk !== false || r.pct > 0.6) throw new Error(JSON.stringify([r.gramOk, r.pct]));
});
essai('thème : un mot de la phrase oublié baisse la note sans la ruiner', () => {
  const it = item('図書館___勉強します');
  const r = tradNoterJp('ここでべんきょうします', it);
  if (!(r.pct > 0.4 && r.pct < 0.9)) throw new Error(r.pct);
  if (!r.unites.some(u => u.t.startsWith('図書館') && !u.ok)) throw new Error('図書館 doit être signalé manquant');
});
essai('thème : un kanji hors de la phrase attendue est lu grâce au vocabulaire', () => {
  if (tradLectureSaisie('映画を見る', null) !== 'えいがをみる') throw new Error(tradLectureSaisie('映画を見る', null));
});
essai('thème : lectures équivalentes acceptées (わたくし/わたし, なに/なん)', () => {
  const it = item('私___学生です');
  if (pct('わたくしもがくせいです', it) !== 100) throw new Error('わたくし');
});
essai('version : traduction exacte, autre formulation, mot manquant, négation inversée', () => {
  const it = { fr: "J'étudie à la bibliothèque." };
  if (pct("J'étudie à la bibliothèque", it, 'version') !== 100) throw new Error('exacte');
  if (pct('je travaille a la bibliotheque', it, 'version') < 50) throw new Error('proche');
  const r = tradNoterFr('je suis à la bibliothèque', it);
  if (!r.manquants.includes('etudie')) throw new Error('manquant ' + r.manquants);
  const n = tradNoterFr("Je n'étudie pas à la bibliothèque", it);
  if (!n.negation || n.pct > 0.7) throw new Error('négation ' + n.pct);
});
essai('version : verbes irréguliers et synonymes courants', () => {
  const it = { fr: 'Je vais au cinéma avec un ami.' };
  if (pct('nous allons au cinema avec un copain', it, 'version') < 80) throw new Error(pct('nous allons au cinema avec un copain', it, 'version'));
  const it2 = { fr: 'Je regarde la télévision.' };
  if (pct('je vois la television', it2, 'version') !== 100) throw new Error('regarder/voir');
});
essai('réponse vide : 0 point dans les deux sens', () => {
  const it = item('図書館___勉強します');
  if (tradNoter('', it, 'theme').pct !== 0 || tradNoter('  ', it, 'version').pct !== 0) throw new Error('vide');
});
