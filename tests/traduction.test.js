// Page Traduction (15/12/2026) : notation des phrases en thème (japonais) et en version (français).
// À lancer depuis la racine du dépôt : node tests/traduction.test.js
const fs = require('fs');
const app = fs.readFileSync(__dirname + '/../app.js', 'utf8');
function extraire(debut) {
  const i = app.indexOf(debut);
  if (i < 0) throw new Error('introuvable : ' + debut);
  let j = app.indexOf('{', i), n = 0;
  for (; j < app.length; j++) { if (app[j] === '{') n++; else if (app[j] === '}' && --n === 0) break; }
  return app.slice(i, app.indexOf('\n', j)) + '\n';
}
const morceaux = ['function editWeight(', 'function substitutionCost(', 'function levenshtein(', 'function toHiragana(', 'function sansEspaces(',
  'function sansPonctuationJp(', 'function uniformiserDzu(', 'function similarity(', 'function normaliserSens(', 'function plageMotDansPhrase('].map(extraire).join('');
const ligne = extraire('const KANA_CLOSE_PAIRS');
global.window = { KVT_PHRASES: {} };
global.localStorage = { getItem: () => null, setItem: () => {} };
eval(fs.readFileSync(__dirname + '/../grammaire-data.js', 'utf8'));
let DB = { vocab: [{ id: 'x1', mot: '映画', lecture: 'えいが', sens: 'film' }, { id: 'x2', mot: '見る', lecture: 'みる', sens: 'voir' }], settings: { semesters: [] } };
const PRATIQUE_VOCAB = window.KVT_GRAMMAIRE.items, PRATIQUE_THEMES = window.KVT_GRAMMAIRE.themes, GRAMMAIRE_SECTIONS = window.KVT_GRAMMAIRE.sections;
const cas = [];
const essai = (nom, fn) => cas.push({ nom, fn });
eval(ligne + morceaux + fs.readFileSync(__dirname + '/../traduction.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/traduction.cases.js', 'utf8'));
let ok = 0;
cas.forEach(({ nom, fn }) => { try { fn(); ok++; console.log('  OK     ' + nom); } catch (e) { console.log('  ECHEC  ' + nom + ' -> ' + e.message); } });
console.log(`\n  ${ok}/${cas.length} passent`);
process.exit(ok === cas.length ? 0 : 1);
