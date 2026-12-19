// Leçons de grammaire (19/12/2026) : données complètes et cohérentes avec les tests.
// À lancer depuis la racine du dépôt : node tests/lecons.test.js
const fs = require('fs');
global.window = {};
eval(fs.readFileSync(__dirname + '/../grammaire-data.js', 'utf8'));
eval(fs.readFileSync(__dirname + '/../lecons-data.js', 'utf8'));
const G = window.KVT_GRAMMAIRE, L = window.KVT_LECONS;
const cas = [];
const essai = (nom, fn) => cas.push({ nom, fn });
essai('Bases, S1 et S2 ont chacun une leçon complète', () => {
  const attendus = G.sections.filter(s => ['bases', 's1', 's2'].includes(s.id)).flatMap(s => s.themes);
  const sans = attendus.filter(t => !L[t]);
  if (sans.length) throw new Error('sans leçon : ' + sans.join(', '));
  Object.keys(L).forEach(t => { if (!G.themes.some(x => x.id === t)) throw new Error('leçon sans test : ' + t); });
});
essai('chaque leçon : idée, points (titre + texte), résumé ; exemples avec traduction et lecture en kana', () => {
  Object.entries(L).forEach(([t, l]) => {
    if (!l.idee || l.idee.length < 40) throw new Error(t + ' : idée trop courte');
    if (!l.points.length || !l.resume.length) throw new Error(t + ' : vide');
    l.points.forEach(p => {
      if (!p.titre || !p.texte) throw new Error(t + ' : point incomplet');
      (p.exemples || []).forEach(e => {
        if (e.length !== 3 || !e[1]) throw new Error(t + ' : exemple incomplet ' + e[0]);
        if (/[一-鿿々]/.test(e[2])) throw new Error(t + ' : lecture avec kanji ' + e[2]);
      });
      if (p.tableau) p.tableau.lignes.forEach(l2 => { if (l2.length !== p.tableau.tete.length) throw new Error(t + ' : ligne de tableau ' + l2.join('|')); });
    });
  });
});
essai('chaque question des tests qui ont une leçon a son explication « Pourquoi ? »', () => {
  const sans = G.items.filter(i => L[i.theme] && (!i.pq || i.pq.length < 8));
  if (sans.length) throw new Error(sans.length + ' sans explication : ' + sans.slice(0, 3).map(i => i.mot).join(' | '));
});
essai('les exemples des leçons ne donnent pas les réponses des tests', () => {
  const phrases = new Set(G.items.filter(i => i.cloze).map(i => i.mot.replace('___', i.lecture.split('/')[0])));
  Object.entries(L).forEach(([t, l]) => l.points.forEach(p => (p.exemples || []).forEach(e => { if (phrases.has(e[0])) throw new Error(t + ' : ' + e[0]); })));
});
let ok = 0;
cas.forEach(({ nom, fn }) => { try { fn(); ok++; console.log('  OK     ' + nom); } catch (e) { console.log('  ECHEC  ' + nom + ' -> ' + e.message); } });
console.log(`\n  ${ok}/${cas.length} passent`);
process.exit(ok === cas.length ? 0 : 1);
