// ============================================================
// Kanji Vocab Trainer — logique du renderer (aucune dépendance externe)
// Structure : Semestre 3 / Semestre 4, 12 semaines chacun, ~22 kanji par
// semaine, vocabulaire par kanji, quiz à saisie libre avec score par
// similarité, meilleur score + historique sauvegardés par semaine.
// ============================================================

let DB = null;
let currentView = 'communaute';
let quizSession = null;     // { semesterId, week, queue, index, submitted, lastAnswer, lastResult, totals }
let importPreview = null;   // { rows, errors } — résultat de l'analyse avant import
let rechercheVocabTexte = '';
let browsingWeek = null;    // { semesterId, week } — semaine affichée dans l'onglet Vocabulaire (fusionné : mots + fiches)
let learnImportPreview = null; // { rows, errors } — résultat de l'analyse avant import des fiches (anciennement onglet Apprendre, fusionné dans Vocabulaire)
let reviewPickerMode = 'vocab'; // 'vocab' | 'kanji' | 'kana' — mode choisi sur l'écran de démarrage de Réviser (kanji seul et kana ajoutés le 09/09/2026)
let reviewVerbeFilter = 'tous'; // 'tous' | 'sans_verbe' | 'verbe_seul' — filtre "avec/sans verbe de base" (09/09/2026), pertinent seulement en mode vocabulaire
// Vue du tableau : 'voc' (scores Vocabulaire) ou 'trad' (scores Traduction) — bouton sous la barre d'XP.
let dashboardTable = (() => { try { return localStorage.getItem('kvtDashboardTable') === 'trad' ? 'trad' : 'voc'; } catch (e) { return 'voc'; } })();
let dashboardMode = 'cursus';  // 'cursus' (S0-S6) ou 'jlpt' (modules JLPT) — bascule en haut à droite de l'Accueil
let selectionAleatoire = null; // Set des cles 'semestre|semaine' choisies en mode « Sélection aléatoire » du tableau de bord (null = mode inactif)
let modalAleatoireOuverte = false; // fenetre de lancement d'une revision aleatoire
let modalSemaineOuverte = null; // { semesterId, week } — modale de choix ouverte sur une carte du Tableau de bord (09/09/2026), voir renderDashboard()
let modalMotsMasquesOuvert = false; // modale "Mots masqués" ouverte depuis Vocabulaire (17/09/2026), voir renderVocab()
let modalTraceListe = null; // kanji de la semaine parcourue (page Vocabulaire) : permet les fleches precedent/suivant dans la modale de trace, ou null (pas de navigation)
let modalTraceKanji = null; // caractere(s) kanji affiche(s) dans la modale de trace des traits (tache #13, KanjiVG), ou null si fermee

// Semestres repliables sur le Tableau de bord (28/09/2026, demande de Paul :
// "les voir a la maniere d'un fichier pour mieux voir ceux de son choix").
// Purement une préférence d'affichage locale -- volontairement PAS dans
// DB.settings (donc pas synchronisée cloud, ni poussée sur les autres
// appareils) : replier un semestre sur son téléphone ne doit pas le replier
// sur son PC. localStorage plutôt qu'un simple `let` pour survivre à un
// rechargement de page.
const KVT_SEMESTRES_REPLIES_CLE = 'kvtSemestresReplies';
function chargerSemestresReplies() {
  try {
    const brut = JSON.parse(localStorage.getItem(KVT_SEMESTRES_REPLIES_CLE) || '[]');
    return new Set(Array.isArray(brut) ? brut : []);
  } catch (e) {
    return new Set();
  }
}
let semestresReplies = chargerSemestresReplies();
function sauvegarderSemestresReplies() {
  try { localStorage.setItem(KVT_SEMESTRES_REPLIES_CLE, JSON.stringify([...semestresReplies])); } catch (e) { /* stockage indisponible : tant pis, juste pas persisté */ }
}

const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

function uid(prefix) {
  return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function showToast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 1800);
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// Registre des lectures (poli/humble/familier, 22/09/2026) : quelques mots
// du cursus (参る, 申す, お母さん...) melangeaient jusque-la ce renseignement
// directement dans le champ "sens" affiche pendant le quiz (ex : "Dire
// (humble)"). Deplace ici dans un champ dedie vocab.registre (voir
// REGISTRE_A_PRECISER dans webapi.js) pour un badge visuel plutot qu'une
// parenthese dans la traduction -- affiche partout ou mot/lecture/sens
// sont montres (tableau de traduction, cartes de quiz).
const REGISTRE_LABELS = { poli: 'poli', humble: 'humble', familier: 'familier', litteraire: 'litteraire', courant: 'courant', soutenu: 'soutenu' };
// Precisions sur un mot (liste de Paul, 30/09/2026, suite de la demande sur le
// registre) : "compteur" (ex. 一台 -> il faut penser au compteur) et "lecture
// particuliere" (ex. 一人 = ひとり, 二十歳 = はたち : la lecture n'est pas
// celle qu'on deduirait des kanji). Champ vocab.indice, pose par la migration
// INDICES_A_PRECISER de webapi.js.
const INDICE_LABELS = { 'compteur': 'compteur', 'chiffre': 'chiffre', 'lecture-speciale': 'lecture particulière', 'kun': "kun'yomi", 'on': "on'yomi" };
function indiceBadge(v) {
  if (!v || !v.indice || !INDICE_LABELS[v.indice]) return '';
  return `<span class="registre-badge indice-badge indice-${escapeHtml(v.indice)}" title="${v.indice === 'compteur' ? 'Ce mot est un compteur : pense à la lecture propre à ce compteur.' : (v.indice === 'kun' ? 'Ce kanji a plusieurs lectures : ici on attend la lecture japonaise (kun\'yomi).' : v.indice === 'on' ? 'Ce kanji a plusieurs lectures : ici on attend la lecture chinoise (on\'yomi).' : v.indice === 'chiffre' ? 'Ce mot est un chiffre (nombre), pas un compteur.' : 'La lecture de ce mot est particulière : elle ne se déduit pas des kanji.')}">${INDICE_LABELS[v.indice]}</span>`;
}
function boutonAudioMot(v) { return v ? boutonAudio(String(v.lecture || v.mot).split(/\s*[\/,]\s*/)[0], 'Écouter le mot') : ''; }
// Audio (voix du navigateur, japonais). Aucun fichier : speechSynthesis.
function boutonAudio(texte, titre) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !texte) return '';
  return `<button type="button" class="btn-audio" data-audio="${escapeHtml(texte)}" title="${titre}" aria-label="${titre}"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" stroke="none"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/></svg></button>`;
}
// Choisit la voix japonaise la plus naturelle disponible : les voix « Natural »,
// « Neural », « Online », « Premium » ou « Enhanced » sonnent bien mieux que les
// voix compactes par defaut.
function meilleureVoixJaponaise(voix) {
  const ja = (voix || []).filter(x => /^ja/i.test(x.lang));
  const note = x => {
    const n = x.name || '';
    let sc = 0;
    if (/natural|neural|online/i.test(n)) sc += 10;
    if (/premium|enhanced|améliorée|ameliorée/i.test(n)) sc += 8;
    if (/google/i.test(n)) sc += 6;
    if (/kyoko|o-ren|nanami|keita|otoya|haruka|ayumi/i.test(n)) sc += 3;
    if (/compact/i.test(n)) sc -= 5;
    if (x.localService === false) sc += 2;
    return sc;
  };
  return ja.sort((a, b) => note(b) - note(a))[0] || null;
}
// Fichiers MP3 (voix ElevenLabs, dossier audio/mots/) : l'index associe une lecture en kana a son fichier.
// S'il n'y a pas de fichier pour le texte (ou pas encore d'index), on retombe sur la voix du navigateur.
let indexAudioMots = null, indexAudioPhrases = null, chargementIndexAudio = null, lecteurAudio = null;
function chargerIndexAudio() {
  if (chargementIndexAudio || typeof fetch === 'undefined') return;
  const lire = url => fetch(url, { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : {}))
    .then(j => (j && typeof j === 'object' ? j : {}))
    .catch(() => ({}));
  chargementIndexAudio = Promise.all([lire('/audio/mots/index.json'), lire('/audio/phrases/index.json')])
    .then(([m, ph]) => { indexAudioMots = m; indexAudioPhrases = ph; });
}
// Un texte est soit un mot (audio/mots/), soit une phrase d'exemple (audio/phrases/), soit rien : voix du navigateur.
function fichierAudioMot(texte) {
  const a = Object.prototype.hasOwnProperty;
  if (indexAudioMots && a.call(indexAudioMots, texte)) return '/audio/mots/' + encodeURIComponent(indexAudioMots[texte]);
  if (indexAudioPhrases && a.call(indexAudioPhrases, texte)) return '/audio/phrases/' + encodeURIComponent(indexAudioPhrases[texte]);
  return null;
}
function lireVoixNavigateur(texte) {
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(texte);
    u.lang = 'ja-JP';
    u.rate = 0.85;
    const voix = meilleureVoixJaponaise(synth.getVoices());
    if (voix) u.voice = voix;
    synth.speak(u);
  } catch (e) { /* pas de voix disponible */ }
}
function lireAudio(texte) {
  chargerIndexAudio();
  const url = fichierAudioMot(texte);
  if (!url) { lireVoixNavigateur(texte); return; }
  try {
    if (lecteurAudio) lecteurAudio.pause();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    lecteurAudio = new Audio(url);
    const secours = () => lireVoixNavigateur(texte);
    lecteurAudio.addEventListener('error', secours, { once: true });
    const p = lecteurAudio.play();
    if (p && p.catch) p.catch(secours);
  } catch (e) { lireVoixNavigateur(texte); }
}
if (typeof window !== 'undefined') setTimeout(chargerIndexAudio, 3000);
if (typeof document !== 'undefined') {
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('[data-audio]');
    if (b) { ev.preventDefault(); ev.stopPropagation(); lireAudio(b.getAttribute('data-audio')); }
  }, true);
}
// Furigana : place la lecture de chaque suite de kanji au-dessus d'elle. Les kana de la phrase servent
// de reperes dans la lecture complete ; l'alignement retenu est celui qui donne des longueurs de lecture
// plausibles (environ deux kana par kanji). Renvoie null si l'alignement echoue (on affiche alors la lecture).
function furiganaPhrase(phrase, lecture, plage) {
  if (!phrase || !lecture) return null;
  const enHira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const RUN = /[一-鿿々〻ヵヶ0-9A-Za-z０-９Ａ-Ｚａ-ｚ]/;
  const FACULT = /[「」『』（）()・＝=、。，…\s]/;
  const morceaux = [];
  for (const ch of phrase) {
    const type = RUN.test(ch) ? 'run' : FACULT.test(ch) ? 'opt' : 'lit';
    const d = morceaux[morceaux.length - 1];
    if (d && d.type === 'run' && type === 'run') d.t += ch;
    else morceaux.push({ type, t: ch });
  }
  if (!morceaux.some(m => m.type === 'run')) return null;
  const lec = [...enHira(lecture).replace(/\s+/g, '')];
  const n = morceaux.length, L = lec.length;
  const INF = 1e9;
  const cout = Array.from({ length: n + 1 }, () => new Array(L + 1).fill(INF));
  const choix = Array.from({ length: n + 1 }, () => new Array(L + 1).fill(null));
  cout[0][0] = 0;
  for (let i = 0; i < n; i++) {
    const m = morceaux[i];
    const cible = [...enHira(m.t)];
    for (let p = 0; p <= L; p++) {
      const c0 = cout[i][p];
      if (c0 >= INF) continue;
      if (m.type === 'run') {
        const nb = [...m.t].length;
        for (let q = p + 1; q <= L && q - p <= nb * 6; q++) {
          const len = q - p;
          const c = c0 + Math.abs(len - 2 * nb) + (len < nb ? 5 : 0);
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
  // Mot etudie mis en evidence (24/11/2026) : les morceaux qui recouvrent la plage [debut, fin[ (en caracteres)
  // sont entoures d'un seul <mark> ; un groupe de kanji n'est jamais coupe (sa lecture en ruby reste entiere).
  let pos = 0;
  const html = morceaux.map((m, i) => {
    const deb = pos; pos += [...m.t].length;
    return { h: m.type === 'run' ? `<ruby>${escapeHtml(m.t)}<rt>${escapeHtml(parts[i])}</rt></ruby>` : escapeHtml(m.t), dans: !!plage && deb < plage[1] && pos > plage[0] };
  });
  return envelopperMotEtudie(html);
}
function envelopperMotEtudie(morceaux) {
  let out = '', ouvert = false;
  morceaux.forEach(({ h, dans }) => {
    if (dans && !ouvert) { out += '<mark class="phrase-exemple__mot">'; ouvert = true; }
    if (!dans && ouvert) { out += '</mark>'; ouvert = false; }
    out += h;
  });
  return out + (ouvert ? '</mark>' : '');
}
// Ou se trouve le mot etudie dans sa phrase d'exemple ? Renvoie [debut, fin[ en caracteres, ou null.
// On cherche le mot tel quel, puis son radical pour un verbe ou un adjectif conjugue (食べる -> 食べました :
// radical 食 + les kana d'okurigana qui suivent a l'identique, soit 食べ), puis sa lecture en kana.
function plageMotDansPhrase(phrase, v) {
  const s = String(phrase || '');
  if (!s || !v) return null;
  const essais = [];
  String(v.mot || '').replace(/[〜～\s]/g, '').split(/[、,\/／]/).filter(Boolean).forEach(m => {
    essais.push({ c: m, oku: '' });
    const radical = m.replace(/[ぁ-ゖ]+$/, '');
    if (radical && radical !== m && /[一-鿿々]/.test(radical)) essais.push({ c: radical, oku: m.slice(radical.length) });
    // verbe ecrit en kana (ころがる -> ころがります) : on retire la derniere syllabe
    if (/^[ぁ-ゖ]{3,}$/.test(m)) essais.push({ c: m.slice(0, -1), oku: '' });
  });
  String(v.lecture || '').split(/\s*\/\s*/).forEach(l => {
    l = l.replace(/[〜～\s]/g, '');
    if ([...l].length >= 2) essais.push({ c: l, oku: '' });
  });
  for (const { c, oku } of essais) {
    const i = s.indexOf(c);
    if (i < 0) continue;
    const debut = [...s.slice(0, i)].length;
    let fin = debut + [...c].length;
    const suite = [...s.slice(i + c.length)], o = [...oku];
    for (let k = 0; k < o.length && suite[k] === o[k]; k++) fin++;
    return [debut, fin];
  }
  return null;
}

// Phrase d'exemple d'un mot (cursus L0), affichee apres la reponse. Donnees
// dans phrases-l0-data.js : id du mot -> [phrase, lecture, traduction].
function htmlPhraseExemple(v) {
  const tous = (typeof window !== 'undefined' && window.KVT_PHRASES) || null;
  const p = tous && v && tous[v.id];
  if (!p) return '';
  const plage = plageMotDansPhrase(p[0], v);
  const furi = furiganaPhrase(p[0], p[1], plage);
  const brut = plage ? envelopperMotEtudie([...p[0]].map((c, k) => ({ h: escapeHtml(c), dans: k >= plage[0] && k < plage[1] }))) : escapeHtml(p[0]);
  return `<div class="phrase-exemple"><div class="phrase-exemple__jp"><span class="phrase-exemple__texte">${furi || brut}</span>${boutonAudio(p[0], 'Écouter la phrase')}</div><div class="phrase-exemple__sous">${furi ? '' : `<span class="phrase-exemple__lecture">${escapeHtml(p[1])}</span>`}<span class="phrase-exemple__tr">${escapeHtml(p[2])}</span></div></div>`;
}

function registreBadge(v) {
  const registre = (!v || !v.registre || !REGISTRE_LABELS[v.registre]) ? ''
    : `<span class="registre-badge registre-${escapeHtml(v.registre)}">${REGISTRE_LABELS[v.registre]}</span>`;
  return registre + indiceBadge(v);
}
// Sous le mot pose en question : sans l'indice, on ne sait pas qu'un compteur
// est attendu.
function indiceQuestionHtml(v) {
  const badge = indiceBadge(v);
  return badge ? `<div class="indice-question">${badge}</div>` : '';
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function persist() {
  await window.api.saveData(DB);
}

// ---------- Proverbe japonais du jour (dashboard) ----------
// Petite touche culturelle, purement décorative — change chaque jour (même
// proverbe pour tout le monde une journée donnée), aucune dépendance aux
// données de l'utilisateur.
const JAPANESE_PROVERBS = [
  { kanji: '猿も木から落ちる', lecture: 'さるもきからおちる', sens: 'Même les singes tombent des arbres — tout le monde peut se tromper.' },
  { kanji: '七転び八起き', lecture: 'ななころびやおき', sens: 'Sept chutes, huit relèvements — ne jamais abandonner.' },
  { kanji: '石の上にも三年', lecture: 'いしのうえにもさんねん', sens: 'Trois ans assis sur une pierre — la patience finit par payer.' },
  { kanji: '一期一会', lecture: 'いちごいちえ', sens: 'Une rencontre, une seule fois — chaque instant est unique.' },
  { kanji: '花より団子', lecture: 'はなよりだんご', sens: 'Les brioches plutôt que les fleurs — préférer le concret à l\'apparence.' },
  { kanji: '継続は力なり', lecture: 'けいぞくはちからなり', sens: 'La continuité fait la force.' },
  { kanji: '千里の道も一歩から', lecture: 'せんりのみちもいっぽから', sens: 'Un chemin de mille lieues commence par un pas.' },
  { kanji: '案ずるより産むが易し', lecture: 'あんずるよりうむがやすし', sens: 'Accoucher est plus facile qu\'on ne le craint — on s\'inquiète souvent pour rien.' },
  { kanji: '出る杭は打たれる', lecture: 'でるくいはうたれる', sens: 'Le clou qui dépasse se fait marteler.' },
  { kanji: '二兎を追う者は一兎をも得ず', lecture: 'にとをおうものはいっとをもえず', sens: 'Qui court deux lièvres n\'en attrape aucun.' },
  { kanji: '塵も積もれば山となる', lecture: 'ちりもつもればやまとなる', sens: 'Même la poussière finit par former une montagne.' },
  { kanji: '猫に小判', lecture: 'ねこにこばん', sens: 'Donner une pièce d\'or à un chat — du gâchis pour qui n\'en a pas l\'usage.' },
  { kanji: '光陰矢の如し', lecture: 'こういんやのごとし', sens: 'Le temps passe comme une flèche.' },
  { kanji: '初心忘るべからず', lecture: 'しょしんわするべからず', sens: 'N\'oublie jamais ton intention première.' },
  { kanji: '雨降って地固まる', lecture: 'あめふってじかたまる', sens: 'Après la pluie, la terre durcit — les épreuves renforcent.' }
];
function getProverbOfDay() {
  const start = new Date(new Date().getFullYear(), 0, 0);
  const diff = new Date() - start;
  const dayOfYear = Math.floor(diff / 86400000);
  return JAPANESE_PROVERBS[dayOfYear % JAPANESE_PROVERBS.length];
}

// ---------- Aides sur les données ----------
function getSemester(id) {
  if (id === ALEATOIRE_ID) return { id: ALEATOIRE_ID, label: 'Révision aléatoire', weeks: 0 };
  return DB.settings.semesters.find(s => s.id === id);
}
function weekKey(semesterId, week) {
  return `${semesterId}-w${week}`;
}
function getKanjiGroup(id) {
  return DB.kanjiGroups.find(k => k.id === id);
}
function getKanjiGroupsForWeek(semesterId, week) {
  return DB.kanjiGroups.filter(g => g.semesterId === semesterId && g.week === week);
}
function getVocabForGroup(groupId) {
  return DB.vocab.filter(v => v.kanjiGroupId === groupId && !estMotMasque(v.id));
}
// ---------- Masquage personnel de mots (17/09/2026) ----------
// Demande de Paul : l'ancien bouton "Suppr." a cote de chaque mot dans
// Vocabulaire supprimait la ligne pour de bon, sans confirmation ni retour
// possible. Remplace par un masquage reversible : le mot disparait de
// Parcourir et des quiz (getVocabForGroup/getVocabForWeek ci-dessous
// filtrent dessus) mais reste dans DB.vocab -- motsMasques n'est qu'une
// liste d'ids en trop par compte, jamais une suppression de donnees.
// Purement personnel : n'affecte que le compte qui masque, ne touche pas
// les autres utilisateurs ni le contenu partage.
function estMotMasque(vocabId) {
  return Array.isArray(DB.motsMasques) && DB.motsMasques.includes(vocabId);
}
async function masquerMot(vocabId) {
  if (!Array.isArray(DB.motsMasques)) DB.motsMasques = [];
  if (!DB.motsMasques.includes(vocabId)) DB.motsMasques.push(vocabId);
  await persist();
}
async function demasquerMot(vocabId) {
  DB.motsMasques = (DB.motsMasques || []).filter(id => id !== vocabId);
  await persist();
}
function motsMasquesDetails() {
  const ids = new Set(DB.motsMasques || []);
  return DB.vocab
    .filter(v => ids.has(v.id))
    .map(v => ({ ...v, kanjiGroup: getKanjiGroup(v.kanjiGroupId) }));
}

function getVocabForWeek(semesterId, week) {
  const groupIds = new Set(getKanjiGroupsForWeek(semesterId, week).map(g => g.id));
  return DB.vocab.filter(v => groupIds.has(v.kanjiGroupId) && !estMotMasque(v.id));
}

// ---------- Revision aleatoire (15/12/2026, demande de Paul) ----------
// Depuis le tableau de bord : on choisit des semaines ou des semestres entiers, puis un mode et un nombre de
// questions (25/50/75/100/tout) tirees au hasard dans ce vocabulaire. La session reutilise les modes existants
// avec un pseudo-semestre 'aleatoire' (semaine 0) et compte comme « non classee » : resultat, historique, XP et
// pieces comme les autres tests, mais ni record de semaine ni classement de classe.
const ALEATOIRE_ID = 'aleatoire';
const ALEATOIRE_NOMBRES = [25, 50, 75, 100];
function poolAleatoire(cles) {
  const vus = new Set(), ids = [];
  (cles || []).forEach(c => {
    const [s, w] = String(c).split('|');
    getVocabForWeek(s, parseInt(w, 10)).forEach(v => { if (!vus.has(v.id)) { vus.add(v.id); ids.push(v.id); } });
  });
  return ids;
}
function semainesAvecMots(semesterId) {
  const sem = DB.settings.semesters.find(s => s.id === semesterId);
  const out = [];
  if (sem) for (let w = 1; w <= sem.weeks; w++) if (getVocabForWeek(sem.id, w).length) out.push(w);
  return out;
}
// « Semestre 1 Débutant + Semestre 2 Débutant S3, S5 » ; resume court si la liste est trop longue.
function libelleSelectionAleatoire(cles) {
  const parSem = new Map();
  (cles || []).forEach(c => { const [s, w] = String(c).split('|'); if (!parSem.has(s)) parSem.set(s, []); parSem.get(s).push(parseInt(w, 10)); });
  const morceaux = [];
  let nbSemaines = 0;
  DB.settings.semesters.forEach(sem => {
    const choisies = (parSem.get(sem.id) || []).filter(w => getVocabForWeek(sem.id, w).length).sort((a, b) => a - b);
    if (!choisies.length) return;
    nbSemaines += choisies.length;
    const prefixe = sem.id.startsWith('jlpt') ? 'C' : 'S';
    const toutes = semainesAvecMots(sem.id);
    morceaux.push(choisies.length === toutes.length ? sem.label : sem.label + ' ' + choisies.map(w => prefixe + w).join(', '));
  });
  const texte = morceaux.join(' + ');
  if (texte.length <= 70) return texte;
  return morceaux.length + ' semestres · ' + nbSemaines + ' semaine' + (nbSemaines > 1 ? 's' : '');
}
function titreSemaineSession(s) {
  if (s && s.aleatoire) return 'Révision aléatoire · ' + s.aleatoire.label;
  const sem = s ? getSemester(s.semesterId) : null;
  return (sem ? sem.label : '') + ' Semaine ' + (s ? s.week : '');
}
// File d'une sauvegarde de revision aleatoire : valable tant que ses mots existent encore.
function repriseAleatoireValide(saved) {
  if (!saved || !Array.isArray(saved.queue) || !saved.queue.length || saved.index >= saved.queue.length) return null;
  const ids = new Set(DB.vocab.map(v => v.id));
  return saved.queue.every(id => ids.has(id)) ? saved : null;
}

// Indice anti-confusion en mode Ecriture (tache #14, demande de Paul) :
// vu une lecture (kana) affichee cote pile, plusieurs mots differents du
// programme peuvent partager EXACTEMENT la meme lecture (homophones,
// ex. きく -> 聞く "ecouter" / 効く "faire effet" / 利く "etre efficace") --
// l'eleve risque d'ecrire le mauvais kanji sans le savoir tant qu'il n'a
// pas vu qu'un piege existe. Cherche dans tout le vocabulaire (pas
// seulement la semaine en cours : le risque de confusion existe meme si
// l'autre mot vient d'un module different) tout autre mot (id different)
// de lecture strictement identique. Plafonne a 3 resultats pour rester
// lisible -- un homophone a 4+ variantes est rarissime dans ce programme.
function motsConfondables(v) {
  if (!v || !v.lecture) return [];
  return DB.vocab
    .filter(autre => autre.id !== v.id && autre.lecture === v.lecture)
    .slice(0, 3);
}

// Trace des traits (tache #13, donnees KanjiVG -- licence CC BY-SA 3.0,
// voir kanjivg-data.js) : certaines fiches kanjiGroup.kanji contiennent
// PLUSIEURS caracteres (ex. "歳/才" ou "在大", deux kanji lies enseignes
// sur la meme fiche) -- on isole chaque caractere kanji reel individuel
// pour afficher son propre trace, dans l'ordre ou il apparait.
function caracteresKanjiDistincts(str) {
  if (!str) return [];
  const trouves = str.match(/[\u4e00-\u9faf\u3400-\u4dbf]/g) || [];
  const vus = new Set();
  const resultat = [];
  for (const c of trouves) {
    if (!vus.has(c)) { vus.add(c); resultat.push(c); }
  }
  return resultat;
}

// KANJIVG_DATA est une variable globale definie par kanjivg-data.js (charge
// avant app.js dans index.html) : { "kanji": ["chemin SVG trait 1", ...] }.
// Absente dans le harnais de tests (fichier non charge) -- renvoie null
// plutot que de planter, comme pour tout caractere hors perimetre KanjiVG.
function tracesDisponibles(kanji) {
  if (typeof KANJIVG_DATA === 'undefined' || !KANJIVG_DATA) return null;
  return KANJIVG_DATA[kanji] || null;
}

// ---------- Filtre "avec/sans verbe de base" (09/09/2026) ----------
// Distingue un verbe de base (kanji + terminaison de conjugaison, ex.
// 泳ぐ/話す/取る, ou un verbe en +する comme 愛する) d'un mot à kanji
// combinés (aucun hiragana, ex. 問題/高校生). Règle validée sur un
// échantillon avec Paul avant généralisation : seuls les vrais verbes sont
// exclus en mode "sans verbe de base" — les mots à un seul kanji, les
// adjectifs en -i et les mots mixtes kanji+hiragana restent dans les deux
// cas (aucune raison de les cacher, ce ne sont pas des verbes).
const VERBE_TERMINAISONS = new Set(['う','く','ぐ','す','つ','ぬ','ぶ','む','ゆ','る']);
function contientKanji(s) {
  return /[\u4e00-\u9fff]/.test(s || '');
}
function contientHiragana(s) {
  return /[\u3041-\u309f]/.test(s || '');
}
function estVerbeDeBase(mot) {
  if (!mot) return false;
  if (mot.endsWith('する') && contientKanji(mot) && mot.length > 2) return true;
  if (!contientKanji(mot) || !contientHiragana(mot)) return false;
  return VERBE_TERMINAISONS.has(mot[mot.length - 1]);
}

// ---------- "Mots à kanji groupés" (09/09/2026) ----------
// Différencie les mots composés de plusieurs kanji SANS hiragana (ex.
// 問題, 先生) des mots "simples" : un seul kanji (半), un verbe (泳ぐ), ou
// un adjectif en -i (高い). Décidé avec Paul en cours de route, deux
// fois : (1) pas de distinction onyomi/kunyomi — les mots kunyomi groupés
// comme 子供/名前 comptent aussi comme "groupés" (une tentative de
// détection automatique du type de lecture, testée sur les ~1900 mots
// réels, s'est avérée peu fiable : le sokuon/rendaku cassent la
// correspondance même sur de vrais onyomi comme 学校 がっこう). (2) les
// mots à kanji groupés qui restent des verbes à l'usage (電話, 旅行,
// 勉強... = +する, même stockés ici sous leur forme nominale seule)
// comptent AUSSI comme "groupés" — pas d'exception : seule la structure
// du mot (plusieurs kanji, zéro hiragana) décide.
function estKanjiGroupe(mot) {
  if (!mot) return false;
  if (mot.length <= 1) return false;
  return contientKanji(mot) && !contientHiragana(mot);
}

function filtrerVocabParVerbe(vocabList, filtre) {
  // 'sans_verbe'/'verbe_seul' : premier filtre livré (tâche 4), plus exposé
  // dans le picker depuis que "Mots à kanji groupés"/"Mots simples" l'a
  // remplacé (09/09/2026), mais gardé fonctionnel ici pour ne pas casser
  // ce qui l'utilisait déjà.
  if (filtre === 'sans_verbe') return vocabList.filter(v => !estVerbeDeBase(v.mot));
  if (filtre === 'verbe_seul') return vocabList.filter(v => estVerbeDeBase(v.mot));
  if (filtre === 'kanji_groupe') return vocabList.filter(v => estKanjiGroupe(v.mot));
  if (filtre === 'simple') return vocabList.filter(v => !estKanjiGroupe(v.mot));
  if (filtre === 'aucun') return [];
  return vocabList;
}

// Libellé court du filtre "Mots", pour l'afficher tel quel sur le Tableau
// de bord (carte de semaine en cours ou déjà terminée) et dans la modale
// de démarrage par semaine (09/09/2026) -- Paul veut voir quel type de
// test a été fait, pas seulement le score/la progression.
function libelleFiltreMots(filtre) {
  if (filtre === 'kanji_groupe') return 'mots à kanji groupés';
  if (filtre === 'simple') return 'mots simples';
  if (filtre === 'aucun') return 'aucun mot';
  return 'tous les mots';
}

// ---------- Mode "Kanji seul" (onyomi/kunyomi) — 09/09/2026 ----------
// Namespace de données totalement séparé de DB.scores/DB.inProgress : un
// nouveau mode de quiz ne doit jamais pouvoir écraser ou se mélanger avec
// les scores du quiz vocabulaire existant (voir la panne de synchronisation
// du 29-30/08/2026 — depuis, toute nouvelle mécanique vit dans son propre
// coin des données, jamais superposée à un namespace existant).
// Rang 2 du chantier de septembre 2026 (fondation demandee par Paul :
// "un temps de 5 min bat un de 10") -- chronometre chaque session de quiz
// depuis son debut (ou sa reprise si une session sauvegardee existait,
// startedAt est alors conserve tel quel) jusqu'a la derniere reponse.
// Sert de base a un futur classement par vitesse (voir la feuille de
// route) ; pour l'instant seulement enregistre et affiche en fin de
// session.
// Duree d'une session mise en pause (29/09/2026) : startedAt est conserve a
// la reprise d'une session sauvegardee, donc "maintenant - startedAt"
// comptait les heures/jours de pause (session reprise le lendemain =
// 24 h de "duree"), faussant l'affichage et le terme vitesse du score
// composite dans les 6 modes chronometres. On cumule plutot le temps entre
// deux reponses, plafonne : au-dela, c'etait une pause, pas de la reflexion.
const DUREE_PLAFOND_ENTRE_REPONSES_MS = 2 * 60 * 1000;
function noterActivite(totals) {
  const maintenant = Date.now();
  const depuis = Number.isFinite(totals.derniereActivite) ? totals.derniereActivite : totals.startedAt;
  if (!Number.isFinite(depuis)) return;
  totals.actifMs = (totals.actifMs || 0) + Math.min(Math.max(0, maintenant - depuis), DUREE_PLAFOND_ENTRE_REPONSES_MS);
  totals.derniereActivite = maintenant;
}
function dureeSessionMs(totals) {
  if (Number.isFinite(totals.actifMs)) return totals.actifMs;
  return Number.isFinite(totals.startedAt) ? Date.now() - totals.startedAt : null;
}

function formatDuree(ms) {
  if (!Number.isFinite(ms) || ms < 0) return null;
  const totalSec = Math.round(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  if (min === 0) return `${sec} s`;
  // Au-dela d'une heure, "312 min 07 s" est illisible d'un coup d'oeil sur
  // le classement -- passe en H:MM:SS (28/09/2026, signale par Paul).
  // Sous une heure, le format "N min SS s" reste plus lisible que "5:07".
  if (min >= 60) {
    const h = Math.floor(min / 60);
    const minRestantes = min % 60;
    return `${h}:${String(minRestantes).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  return `${min} min ${String(sec).padStart(2, '0')} s`;
}

// ---------- Score composite (#5, rang 5) ----------
// Un indice 0-100 qui combine precision, vitesse, assiduite et difficulte
// du contenu, pour comparer des sessions tres differentes (une semaine
// facile bien maitrisee vs. une semaine dure tentee plusieurs fois) sur une
// seule echelle. Utilise a la fois par les stats personnelles ci-dessous et
// par le classement global (leaderboard.js), donc defini ici -- app.js se
// charge avant les deux.
const KVT_DUREE_REF_MS = 10 * 60 * 1000; // 10 min : session de reference pour la vitesse
const KVT_SEMAINES_REF = 10;             // nombre de semaines jouees pour un score composite / classement complet
const KVT_ESSAIS_REF = 5;                // 5 tentatives ou plus = assiduite maximale
// Kanji seul est le plus exigeant (aucun indice de sens ni de lecture pour
// s'aider) ; Double reponse et Traduction demandent plus qu'un simple choix ;
// Vocabulaire (mode de base) sert de reference.
const KVT_MODE_DIFFICULTE = { vocab: 0.4, traduction: 0.6, double: 0.8, kanji: 1.0 };

// Position d'un semestre dans le programme, normalisee entre 0 (premier) et
// 1 (dernier) -- sert de proxy de difficulte. Un semestre inconnu (deck
// partage par exemple) reçoit une difficulte moyenne plutot que d'être
// avantage ou penalise arbitrairement.
function positionSemestre(semesterId) {
  const ordre = (DB.settings.semesters || []).map(s => s.id);
  const i = ordre.indexOf(semesterId);
  if (i === -1 || ordre.length < 2) return 0.5;
  return i / (ordre.length - 1);
}

// ---------- Classement : difficulte, pourcentage, meilleur resultat (29/09/2026) ----------
// Decisions de Paul : au classement, un resultat passe devant un autre par
// son % reussi, puis a % egal par sa difficulte (Difficile > Normal >
// Facile), puis a difficulte egale par le temps le plus court. Seules les
// sessions "tous les mots" comptent pour le classement (les filtres
// reduisent le nombre de points possibles) ; les essais n'y sont plus
// qu'une indication. Les % gardent une decimale quand ils ne sont pas ronds.
const KVT_RANG_DIFFICULTE = { facile: 0, normal: 1, difficile: 2 };

// 100 % reserve au sans-faute (bug #19 du 22/09/2026) : sinon plafonne a
// 99,9 %, arrondi au dixieme.
function calculerPct(points, maxPoints) {
  if (!(maxPoints > 0)) return 0;
  if (points >= maxPoints) return 100;
  return Math.min(99.9, Math.round((points / maxPoints) * 1000) / 10);
}

// "97,5 %" mais "100 %" : une decimale seulement quand le % n'est pas rond.
function formatPct(pct) {
  const n = Number(pct);
  if (!Number.isFinite(n)) return '—';
  const arrondi = Math.round(n * 10) / 10;
  return (Number.isInteger(arrondi) ? String(arrondi) : arrondi.toFixed(1).replace('.', ',')) + ' %';
}

// Palier de couleur d'une carte de semaine d'apres le meilleur %
// (retour Lucien 30/09 : 100 % vert, ~60 % orange, ~30 % rouge).
function classePalierPct(pct) {
  const n = Number(pct);
  if (!Number.isFinite(n)) return '';
  if (n >= 100) return 'palier-parfait';
  if (n >= 80) return 'palier-bon';
  if (n >= 40) return 'palier-moyen';
  return 'palier-faible';
}

function difficulteDeSession(session) {
  if (session && session.hardcore) return 'difficile';
  if (DB && DB.settings && DB.settings.spectralMode) return 'facile';
  return 'normal';
}

// Complete un enregistrement de fin de session avec la difficulte et le
// filtre de mots de la session en cours (lus sur quizSession, pour ne pas
// changer la signature des 6 fonctions record*SessionResult).
function enrichirRecord(record) {
  if (typeof quizSession !== 'undefined' && quizSession) {
    record.difficulte = difficulteDeSession(quizSession);
    if (!record.verbeFilter) record.verbeFilter = quizSession.verbeFilter || 'tous';
  }
  return record;
}

// > 0 si a est meilleur que b selon la regle du classement.
function comparerResultats(a, b) {
  const pa = Number(a && a.pct) || 0, pb = Number(b && b.pct) || 0;
  if (pa !== pb) return pa - pb;
  const da = KVT_RANG_DIFFICULTE[(a && a.difficulte) || 'normal'], db = KVT_RANG_DIFFICULTE[(b && b.difficulte) || 'normal'];
  if (da !== db) return da - db;
  const ta = Number.isFinite(a && a.dureeMs) ? a.dureeMs : Infinity;
  const tb = Number.isFinite(b && b.dureeMs) ? b.dureeMs : Infinity;
  if (ta !== tb) return tb - ta;
  return 0;
}

// Meilleure tentative eligible au classement ("tous les mots" uniquement ;
// une tentative sans filtre enregistre est d'avant le 09/09/2026, donc
// forcement "tous").
function meilleurPourClassement(history) {
  let best = null;
  (history || []).forEach(r => {
    if ((r.verbeFilter || 'tous') !== 'tous') return;
    if (!best || comparerResultats(r, best) > 0) best = r;
  });
  return best;
}

// Recommencer une session en cours compte un essai (29/09/2026) : les
// essais affiches au classement = sessions terminees + sessions recommencees.
function cleRecommencements(mode, semesterId, week) { return `${mode}|${weekKey(semesterId, week)}`; }
function noterRecommencement(mode, semesterId, week) {
  if (!DB.recommencements) DB.recommencements = {};
  const cle = cleRecommencements(mode, semesterId, week);
  DB.recommencements[cle] = (DB.recommencements[cle] || 0) + 1;
}
function nbEssais(entry, mode, semesterId, week) {
  const termines = entry && entry.history ? entry.history.length : 0;
  return termines + ((DB.recommencements && DB.recommencements[cleRecommencements(mode, semesterId, week)]) || 0);
}

// Bouton "Recommencer" pendant une session (29/09/2026, demande de Paul) :
// repart de zero sur le meme contenu, dans le meme mode, avec le meme filtre
// et la meme difficulte courante. Deux clics (le premier arme le bouton
// 4 s) pour ne jamais perdre une session sur un clic malheureux. Compte un
// essai au classement (voir nbEssais).
function recommencerSessionEnCours(sansCompter) {
  const q = quizSession;
  if (!q) return;
  if (q.aleatoire) {
    startAleatoire(q.aleatoire.mode, q.aleatoire.cles, q.aleatoire.nombre); // nouveau tirage, memes reglages
    renderReview();
    if (!sansCompter) showToast('Nouveau tirage aléatoire');
    return;
  }
  const nonClasse = !!q.nonClasse;
  if (nonClasse) sansCompter = true; // un entraînement libre ne compte pas comme essai au classement
  const filtre = q.verbeFilter || 'tous';
  if (q.mode === 'kanji') { if (!sansCompter) noterRecommencement('kanji', q.semesterId, q.week); startKanjiQuiz(q.semesterId, q.week, true); }
  else if (q.mode === 'traduction') { if (!sansCompter) noterRecommencement('traduction', q.semesterId, q.week); startTraductionQuiz(q.semesterId, q.week, true, filtre); }
  else if (q.mode === 'double') { if (!sansCompter) noterRecommencement('double', q.semesterId, q.week); startDoubleQuiz(q.semesterId, q.week, true, filtre); }
  else if (q.mode === 'ecriture') startEcritureQuiz(q.semesterId, q.week, filtre);
  else if (q.mode === 'kana') startKanaQuiz(q.kanaType, q.groupId, true);
  else if (q.mode === 'pratique') startPratiqueQuiz(q.theme, true);
  else if (!q.mode) { if (!sansCompter) noterRecommencement('vocab', q.semesterId, q.week); startQuiz(q.semesterId, q.week, true, filtre); }
  else return;
  if (nonClasse && quizSession) quizSession.nonClasse = true;
  persist();
  renderReview();
  if (!sansCompter) showToast('Session recommencée');
}

function brancherBoutonRecommencer() {
  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('.btn-recommencer-session') : null;
    if (!btn) return;
    if (btn.dataset.arme !== '1') {
      btn.dataset.arme = '1';
      btn.textContent = 'Confirmer : repartir de zéro ?';
      setTimeout(() => { if (btn.isConnected) { btn.dataset.arme = '0'; btn.textContent = 'Recommencer'; } }, 4000);
      return;
    }
    recommencerSessionEnCours();
  });
}

// Meilleur resultat d'une semaine (retour Lucien 05/10/2026 : "pas meme % sur
// TDB et classement"). Le classement ne compte que les sessions "tous les
// mots" ; le Tableau de bord affichait parfois le meilleur % d'une session
// filtree (moins de mots), donc un chiffre different. On affiche maintenant
// le meme resultat que celui du classement, sauf s'il n'existe que des
// sessions filtrees.
function majMeilleurResultat(entry, record) {
  const eligible = meilleurPourClassement(entry.history);
  if (eligible) { entry.best = eligible; return; }
  if (!entry.best || comparerResultats(record, entry.best) > 0) entry.best = record;
}
// Remet d'aplomb les meilleurs resultats deja enregistres (donnees d'avant ce
// correctif) : meme regle, sans toucher a l'historique.
function recalculerMeilleursResultats() {
  ['scores', 'scoresKanji', 'scoresTraduction', 'scoresDouble'].forEach(champ => {
    const ns = DB && DB[champ];
    if (!ns) return;
    Object.keys(ns).forEach(k => {
      const e = ns[k];
      if (!e || !Array.isArray(e.history) || !e.history.length) return;
      const eligible = meilleurPourClassement(e.history);
      if (eligible) e.best = eligible;
    });
  });
}

// Pousse vers le classement le meilleur resultat eligible d'une semaine
// (rien si seules des sessions filtrees existent).
function pousserMeilleurScore(entry, semesterId, week, mode) {
  if (typeof window === 'undefined' || typeof window.kvtPushScore !== 'function' || !entry) return;
  const best = meilleurPourClassement(entry.history);
  if (!best) return;
  window.kvtPushScore(semesterId, week, best.points, best.maxPoints, best.pct, mode, best.dureeMs, nbEssais(entry, mode, semesterId, week), best.difficulte || 'normal', 'tous');
}

// { pct, dureeMs, essais, semesterId, mode } -> score composite entre 0 et 100.
function scoreComposite({ pct, dureeMs, essais, semesterId, mode }) {
  const precision = Math.max(0, Math.min(1, (Number(pct) || 0) / 100));
  const vitesse = Number.isFinite(dureeMs) && dureeMs > 0
    ? Math.max(0, Math.min(1, 1 - dureeMs / KVT_DUREE_REF_MS))
    : 0.5; // pas de duree enregistree (anciennes sessions) : ni avantage ni penalite
  const assiduite = Math.max(0, Math.min(1, (Number(essais) || 0) / KVT_ESSAIS_REF));
  const difficulteMode = KVT_MODE_DIFFICULTE[mode] != null ? KVT_MODE_DIFFICULTE[mode] : 0.5;
  const difficulte = 0.7 * positionSemestre(semesterId) + 0.3 * difficulteMode;
  const score = 0.5 * precision + 0.2 * vitesse + 0.15 * assiduite + 0.15 * difficulte;
  return Math.round(score * 100);
}

// Score composite personnel : moyenne du score composite de chaque meilleur
// resultat, sur les 4 modes synchronises avec le classement (vocab, kanji,
// traduction, double -- voir leaderboard.js pour la meme exclusion de Kana
// et Pratique, qui n'ont pas de couple semestre/semaine). Purement local,
// aucun appel reseau : les donnees existent deja dans DB.
function getScoreCompositePersonnel() {
  const NAMESPACES = [
    { champ: 'scores', mode: 'vocab' },
    { champ: 'scoresKanji', mode: 'kanji' },
    { champ: 'scoresTraduction', mode: 'traduction' },
    { champ: 'scoresDouble', mode: 'double' }
  ];
  let somme = 0, nb = 0;
  NAMESPACES.forEach(({ champ, mode }) => {
    const namespace = DB[champ];
    if (!namespace) return;
    Object.entries(namespace).forEach(([key, entry]) => {
      if (!entry || !entry.best) return;
      const m = key.match(/^(.+)-w(\d+)$/);
      const semesterId = m ? m[1] : null;
      somme += scoreComposite({
        pct: entry.best.pct,
        dureeMs: entry.best.dureeMs,
        essais: entry.history ? entry.history.length : 0,
        semesterId,
        mode
      });
      nb += 1;
    });
  });
  // Couverture (retour Lucien 05/10/2026) : un seul quiz facile a 100 % ne
  // doit pas donner un score maximal. Le score pese par le nombre de
  // semaines reellement jouees (plein effet a partir de KVT_SEMAINES_REF).
  return nb === 0 ? null : Math.round((somme / nb) * Math.min(1, nb / KVT_SEMAINES_REF));
}

// Nombre total de sessions jouees, mode Vocabulaire (comme "Sessions
// jouees" sur la page Statistiques) -- extrait pour etre reutilisable
// depuis le resume compact du Profil (demande de Paul, 23/09/2026 :
// statistiques aussi sur le profil perso, en resume).
// Meilleur temps personnel : la session la plus rapide terminée à 100 %
// (un temps sans score parfait ne dit rien). Parcourt l'historique de chaque
// semaine du mode Vocabulaire. Renvoie { dureeMs, semesterId, week } ou null.
function meilleurTempsParfait(scores) {
  let meilleur = null;
  Object.keys(scores || {}).forEach(cle => {
    const entry = scores[cle];
    ((entry && entry.history) || []).forEach(r => {
      if (!r || Number(r.pct) < 100 || !Number.isFinite(r.dureeMs) || r.dureeMs <= 0) return;
      if (!meilleur || r.dureeMs < meilleur.dureeMs) meilleur = { dureeMs: r.dureeMs, cle };
    });
  });
  return meilleur;
}

function getTotalSessionsJouees() {
  let total = 0;
  DB.settings.semesters.forEach(sem => {
    for (let w = 1; w <= getMaxRelevantWeek(sem); w++) {
      const entry = getScoreEntry(sem.id, w);
      if (entry) total += entry.history.length;
    }
  });
  return total;
}

// ---------- Graphique hexagonal de performance (#4, rang 5) ----------
// 6 axes choisis avec Paul : précision, vitesse, régularité, volume,
// difficulté, progression. Comme le score composite, tout est calculé
// localement à partir de DB -- aucun appel réseau, marche hors ligne.
const KVT_STREAK_REF = 30; // 30 jours d'affilée = régularité maximale sur l'axe

// Rassemble l'historique des 4 modes synchronisés avec le classement, trié
// chronologiquement -- sert à mesurer la tendance récente (axe progression).
function getAllSessionsTousModes() {
  const NAMESPACES = ['scores', 'scoresKanji', 'scoresTraduction', 'scoresDouble'];
  const all = [];
  NAMESPACES.forEach((champ) => {
    const namespace = DB[champ];
    if (!namespace) return;
    Object.values(namespace).forEach((entry) => {
      (entry.history || []).forEach((h) => all.push(h));
    });
  });
  all.sort((a, b) => a.date.localeCompare(b.date));
  return all;
}

// Calcule les 6 axes, chacun normalisé entre 0 et 1 (1 = meilleur).
function getHexagoneStats() {
  const NAMESPACES = ['scores', 'scoresKanji', 'scoresTraduction', 'scoresDouble'];
  let sommePct = 0, nbPct = 0;
  let sommeDuree = 0, nbDuree = 0;
  let sommePosition = 0, nbPosition = 0;

  NAMESPACES.forEach((champ) => {
    const namespace = DB[champ];
    if (!namespace) return;
    Object.entries(namespace).forEach(([key, entry]) => {
      if (!entry || !entry.best) return;
      sommePct += entry.best.pct; nbPct += 1;
      if (Number.isFinite(entry.best.dureeMs) && entry.best.dureeMs > 0) {
        sommeDuree += entry.best.dureeMs; nbDuree += 1;
      }
      const m = key.match(/^(.+)-w(\d+)$/);
      if (m) { sommePosition += positionSemestre(m[1]); nbPosition += 1; }
    });
  });

  const precision = nbPct ? (sommePct / nbPct) / 100 : 0;
  const vitesse = nbDuree ? Math.max(0, Math.min(1, 1 - (sommeDuree / nbDuree) / KVT_DUREE_REF_MS)) : 0;
  const streakCompte = (DB.gamification && DB.gamification.streak && DB.gamification.streak.compte) || 0;
  const regularite = Math.max(0, Math.min(1, streakCompte / KVT_STREAK_REF));
  const motsVus = DB.wordStats ? Object.keys(DB.wordStats).length : 0;
  const volume = (DB.vocab && DB.vocab.length) ? Math.max(0, Math.min(1, motsVus / DB.vocab.length)) : 0;
  const difficulte = nbPosition ? sommePosition / nbPosition : 0;

  const sessions = getAllSessionsTousModes();
  // Tendance récente : moitié la plus ancienne vs. moitié la plus récente de
  // l'historique. Pas assez de sessions pour comparer : valeur neutre au
    // centre du graphique, ni signal positif ni négatif.
  let progression = 0.5;
  if (sessions.length >= 4) {
    const moitie = Math.floor(sessions.length / 2);
    const moyenne = (liste) => liste.reduce((s, h) => s + h.pct, 0) / liste.length;
    const tendance = moyenne(sessions.slice(-moitie)) - moyenne(sessions.slice(0, moitie)); // en points de %
    progression = Math.max(0, Math.min(1, (tendance + 20) / 40)); // -20..+20 pts -> 0..1
  }

  return {
    precision, vitesse, regularite, volume, difficulte, progression,
    aucuneDonnee: nbPct === 0
  };
}

// Rend le graphique en SVG pur, à la main (aucune librairie de graphiques
// dans ce projet -- même choix que pour l'animation des traits KanjiVG).
function renderHexagoneSvg(stats) {
  const AXES = [
    { key: 'precision', label: 'Précision' },
    { key: 'vitesse', label: 'Vitesse' },
    { key: 'regularite', label: 'Régularité' },
    { key: 'volume', label: 'Volume' },
    { key: 'difficulte', label: 'Difficulté' },
    { key: 'progression', label: 'Progression' }
  ];
  const CENTRE = 140, RAYON = 104, N = AXES.length;
  const angle = (i) => -Math.PI / 2 + i * (2 * Math.PI / N);
  const point = (i, v) => ({
    x: CENTRE + Math.cos(angle(i)) * RAYON * v,
    y: CENTRE + Math.sin(angle(i)) * RAYON * v
  });
  const polygone = (v) => AXES.map((_, i) => { const p = point(i, v); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(' ');

  const grilles = [0.25, 0.5, 0.75, 1].map((v) => `<polygon points="${polygone(v)}" class="hexa-grille" />`).join('');
  const axes = AXES.map((_, i) => {
    const p = point(i, 1);
    return `<line x1="${CENTRE}" y1="${CENTRE}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" class="hexa-axe" />`;
  }).join('');
  const donnees = AXES.map((a, i) => {
    const v = Math.max(0, Math.min(1, stats[a.key] || 0));
    const p = point(i, v);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(' ');
  const labels = AXES.map((a, i) => {
    const p = point(i, 1.24);
    const ancrage = Math.abs(p.x - CENTRE) < 4 ? 'middle' : (p.x > CENTRE ? 'start' : 'end');
    return `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}" text-anchor="${ancrage}" class="hexa-label">${escapeHtml(a.label)}</text>`;
  }).join('');

  return `
    <svg viewBox="-50 -15 380 310" class="hexa-svg" role="img" aria-label="Graphique hexagonal de performance">
      ${grilles}
      ${axes}
      <polygon points="${donnees}" class="hexa-donnees" />
      ${labels}
    </svg>`;
}

function getKanjiScoreEntry(semesterId, week) {
  return (DB.scoresKanji && DB.scoresKanji[weekKey(semesterId, week)]) || null;
}
function recordKanjiSessionResult(semesterId, week, points, maxPoints, pct, dureeMs) {
  if (sessionNonClassee()) { enregistrerEntrainementLibre('kanji', semesterId, week, points, maxPoints, pct, dureeMs); return; }
  if (!DB.scoresKanji) DB.scoresKanji = {};
  const key = weekKey(semesterId, week);
  if (!DB.scoresKanji[key]) DB.scoresKanji[key] = { best: null, history: [] };
  const entry = DB.scoresKanji[key];
  const record = enrichirRecord({ date: new Date().toISOString(), points, maxPoints, pct, dureeMs });
  entry.history.push(record);
  majMeilleurResultat(entry, record);
}
// Un item par lecture existante (onyomi et/ou kunyomi) de chaque kanji de la
// semaine — un kanji qui n'a qu'un seul type de lecture ne génère qu'un
// seul item (rien à inventer pour l'autre type, couvre "ou une seule si
// obligatoire" de la demande).
function buildKanjiQueue(semesterId, week) {
  const groups = getKanjiGroupsForWeek(semesterId, week);
  const items = [];
  groups.forEach(g => {
    if (g.onyomi && g.onyomi.trim()) items.push({ groupId: g.id, type: 'onyomi' });
    if (g.kunyomi && g.kunyomi.trim()) items.push({ groupId: g.id, type: 'kunyomi' });
  });
  return items;
}
function getValidKanjiInProgress(semesterId, week) {
  if (!DB.inProgressKanji) return null;
  const saved = DB.inProgressKanji[weekKey(semesterId, week)];
  if (!saved || !Array.isArray(saved.queue) || !Array.isArray(saved.answers)) return null;
  const currentQueue = buildKanjiQueue(semesterId, week);
  const stillValid = saved.queue.length === currentQueue.length &&
    saved.queue.every((item, i) => item.groupId === currentQueue[i].groupId && item.type === currentQueue[i].type);
  if (!stillValid || saved.index >= saved.queue.length) return null;
  return saved;
}
function saveKanjiInProgress() {
  if (!quizSession || quizSession.mode !== 'kanji') return;
  if (!DB.inProgressKanji) DB.inProgressKanji = {};
  DB.inProgressKanji[weekKey(quizSession.semesterId, quizSession.week)] = {
    queue: quizSession.queue,
    index: quizSession.answers.length,
    totals: { ...quizSession.totals },
    hardcore: quizSession.hardcore,
    answers: quizSession.answers.slice(),
    updatedAt: new Date().toISOString()
  };
  persist();
}
function clearKanjiInProgress(semesterId, week) {
  if (DB.inProgressKanji) delete DB.inProgressKanji[weekKey(semesterId, week)];
}
// Les champs onyomi/kunyomi stockent plusieurs lectures concaténées SANS
// séparateur fiable entre elles (ex. 上 -> onyomi "シャンショウジョウ" = 3
// lectures collées ; kunyomi "あ.がるあ.げる" = 2 lectures collées) : un
// découpage automatique en lectures individuelles n'est pas fiable sans
// dictionnaire externe. On note donc par présence plutôt que par
// découpage : si la réponse (une seule lecture) apparaît telle quelle dans
// le bloc nettoyé des marqueurs KANJIDIC (points, tirets), elle est juste
// en entier — une seule lecture suffit, comme demandé. Sinon, crédit
// partiel par similarité avec le bloc entier, pour rester cohérent avec la
// notation du quiz vocabulaire.
function nettoieLectureBrute(s) {
  return (s || '').replace(/[.\-（）\s\u200B]/g, '');
}
function scoreLectureKanji(input, blocLectures) {
  const blocNet = nettoieLectureBrute(blocLectures);
  const inputNet = nettoieLectureBrute(input);
  if (!inputNet) return { pct: 0, points: 0 };
  if (blocNet.includes(inputNet)) {
    return { pct: 1, points: DB.settings.pointsPerWord };
  }
  return scoreAnswer(inputNet, blocNet);
}
function getScoreEntry(semesterId, week) {
  return DB.scores[weekKey(semesterId, week)] || null;
}
// Réduire le nombre de semaines d'un semestre (Réglages) ne doit rendre les
// semaines suivantes "moins visibles" QUE sur le tableau de bord — pas les
// rendre injoignables partout. Sans ça, du vocabulaire déjà importé (ou des
// scores déjà obtenus) au-delà du nouveau réglage disparaissait des menus
// de Vocabulaire / Statistiques, alors qu'il existe toujours.
function getMaxRelevantWeek(sem) {
  let max = sem.weeks;
  DB.kanjiGroups.forEach(g => {
    if (g.semesterId === sem.id && g.week > max) max = g.week;
  });
  Object.keys(DB.scores).forEach(key => {
    const m = key.match(/^(.+)-w(\d+)$/);
    if (m && m[1] === sem.id) {
      const w = parseInt(m[2], 10);
      if (w > max) max = w;
    }
  });
  return max;
}
// ---------- Mode « non classé » (17/10/2026, demande de Paul) ----------
// Une session non classée ne touche ni au classement, ni aux records, ni à
// l'historique officiel d'une semaine : son score est rangé à part dans
// DB.entrainements (stats perso). Les stats de mots et l'historique des
// réponses restent alimentés, ainsi que les XP/pièces gagnés en répondant.
function sessionNonClassee() {
  return typeof quizSession !== 'undefined' && !!quizSession && !!quizSession.nonClasse;
}
function enregistrerEntrainementLibre(mode, semesterId, week, points, maxPoints, pct, dureeMs, verbeFilter) {
  if (!Array.isArray(DB.entrainements)) DB.entrainements = [];
  DB.entrainements.push({
    date: new Date().toISOString(), mode, semesterId, week, points, maxPoints, pct, dureeMs,
    difficulte: difficulteDeSession(typeof quizSession !== 'undefined' ? quizSession : null),
    verbeFilter: verbeFilter || 'tous'
  });
  if (DB.entrainements.length > 300) DB.entrainements = DB.entrainements.slice(-300);
}
// { n, meilleur, dernier } des entraînements libres d'une semaine (tous modes si mode absent).
function statsEntrainements(semesterId, week, mode) {
  const liste = (DB.entrainements || []).filter(e => e.semesterId === semesterId && e.week === week && (!mode || e.mode === mode));
  if (!liste.length) return null;
  return { n: liste.length, meilleur: Math.max(...liste.map(e => Number(e.pct) || 0)), dernier: Number(liste[liste.length - 1].pct) || 0 };
}
function htmlBadgeNonClasse() {
  return `<div class="kvt-result__badge kvt-result__badge--libre">Entraînement non classé — ton classement n'a pas bougé</div>`;
}


// ---------- Statistiques au survol d'une carte de semaine (demande de Paul) ----------
// Un volet glisse par-dessus la carte quand on la survole (souris seulement : sur
// ecran tactile, la carte garde son affichage normal). Il ne capte jamais le clic :
// cliquer reste ouvrir la semaine, et « Recommencer » reste cliquable.

// Place le volet de stats (plus large que sa carte) dans la fenetre : decale
// vers la gauche/droite et vers le haut s'il depasse. Les valeurs vont dans
// des variables CSS lues par .week-stats.
function positionnerVoletStats(carte) {
  const volet = carte && carte.querySelector('.week-stats');
  if (!volet) return;
  const r = carte.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const banniere = document.querySelector('.cookie-banner');
  const vh = banniere ? Math.min(window.innerHeight, banniere.getBoundingClientRect().top) : window.innerHeight;
  const l = Math.min(272, vw - 16);
  let x = (r.width - l) / 2;
  if (r.left + x < 8) x = 8 - r.left;
  else if (r.left + x + l > vw - 8) x = vw - 8 - l - r.left;
  const h = volet.offsetHeight;
  let y = -8;
  if (r.top + y + h > vh - 8) y = vh - 8 - h - r.top;
  if (r.top + y < 8) y = 8 - r.top;
  volet.style.setProperty('--stats-l', l + 'px');
  volet.style.setProperty('--stats-x', Math.round(x) + 'px');
  volet.style.setProperty('--stats-y', Math.round(y) + 'px');
}
if (typeof document !== 'undefined') document.addEventListener('mouseover', e => {
  const carte = e.target && e.target.closest ? e.target.closest('.week-card') : null;
  if (carte) positionnerVoletStats(carte);
});

function htmlStatsSurvol(etiquette, entry, libre, nbKanji, nbMots) {
  const hist = entry && Array.isArray(entry.history)
    ? entry.history.filter(h => h && Number.isFinite(Number(h.pct))) : [];
  const entete = `<div class="week-stats__titre">${escapeHtml(etiquette)} <span>${nbKanji} kanji · ${nbMots} mots</span></div>`;
  if (!hist.length && !libre) {
    return `<div class="week-stats" aria-hidden="true">${entete}<div class="week-stats__vide">Pas encore testé.<br>Clique pour commencer.</div></div>`;
  }
  const pcts = hist.map(h => Number(h.pct));
  const dernier = hist.length ? hist[hist.length - 1] : null;
  const moyenne = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : null;
  const avant = pcts.length > 1 ? pcts[pcts.length - 2] : null;
  const tendance = avant === null ? '' : (pcts[pcts.length - 1] > avant + 0.05 ? '↗' : (pcts[pcts.length - 1] < avant - 0.05 ? '↘' : '→'));
  const temps = hist.map(h => Number(h.dureeMs)).filter(n => Number.isFinite(n) && n > 0);
  const meilleurTemps = temps.length ? formatDuree(Math.min(...temps)) : null;
  let quand = '';
  if (dernier && dernier.date) {
    const d = new Date(dernier.date);
    if (!isNaN(d)) quand = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  }
  const pts = pcts.slice(-8);
  let courbe = '';
  if (pts.length > 1) {
        const coords = pts.map((v, i) => `${(4 + i / (pts.length - 1) * 232).toFixed(1)},${(40 - (Math.max(0, Math.min(100, v)) / 100) * 36).toFixed(1)}`).join(' ');
    courbe = `<svg class="week-stats__courbe" viewBox="0 0 240 44" aria-hidden="true"><polyline pathLength="1" points="${coords}"/></svg>`;
  }
  const ligne = (nom, val) => val === null || val === undefined || val === '' ? '' : `<div class="week-stats__ligne"><span>${nom}</span><b>${val}</b></div>`;
  return `<div class="week-stats" aria-hidden="true">${entete}
    ${courbe}
    ${ligne('Tentatives', hist.length || null)}
    ${ligne('Moyenne', moyenne === null ? null : formatPct(moyenne))}
    ${ligne('Dernier', dernier ? `${formatPct(dernier.pct)} ${tendance}${quand ? ' · ' + escapeHtml(quand) : ''}` : null)}
    ${ligne('Meilleur temps', meilleurTemps)}
    ${libre ? ligne('Entraînements libres', `${libre.n} · max ${formatPct(libre.meilleur)}`) : ''}
  </div>`;
}

function recordSessionResult(semesterId, week, points, maxPoints, pct, verbeFilter, dureeMs) {
  if (sessionNonClassee()) { enregistrerEntrainementLibre('vocab', semesterId, week, points, maxPoints, pct, dureeMs, verbeFilter); return; }
  const key = weekKey(semesterId, week);
  if (!DB.scores[key]) DB.scores[key] = { best: null, history: [] };
  const entry = DB.scores[key];
  // verbeFilter (09/09/2026) : quel filtre "Mots" a servi pour cette
  // tentative (tous / kanji_groupe / simple), pour pouvoir l'afficher sur
  // le Tableau de bord -- Paul veut savoir quel type de test a ete fait,
  // pas seulement le score. Absent sur les tentatives enregistrees avant
  // ce changement (undefined, gere a l'affichage).
  const record = enrichirRecord({ date: new Date().toISOString(), points, maxPoints, pct, dureeMs, verbeFilter: verbeFilter || 'tous' });
  entry.history.push(record);
  majMeilleurResultat(entry, record);
}

// ---------- "Reprendre où on s'est arrêté" ----------
// Parcourt toutes les semaines ayant au moins une session enregistrée et
// renvoie celle dont la dernière tentative est la plus récente (peu
// importe le score obtenu — on suit juste la progression dans le temps).
function getLastStudiedWeek() {
  let latest = null;
  DB.settings.semesters.forEach(sem => {
    for (let w = 1; w <= sem.weeks; w++) {
      const entry = getScoreEntry(sem.id, w);
      if (!entry || entry.history.length === 0) continue;
      const lastDate = entry.history.reduce((max, r) => (r.date > max ? r.date : max), entry.history[0].date);
      if (!latest || lastDate > latest.date) {
        latest = { semesterId: sem.id, week: w, date: lastDate };
      }
    }
  });
  return latest;
}

// ---------- Session interrompue en cours de semaine (reprise possible) ----------
// Sauvegardée dans DB.inProgress (persistée comme le reste des données, donc
// synchronisée entre appareils si un compte est connecté) après chaque mot
// répondu, pour ne rien perdre si l'app est fermée en plein milieu d'une
// semaine. Effacée dès que la semaine est terminée ou explicitement
// recommencée.
function getValidInProgress(semesterId, week) {
  if (!DB.inProgress) return null;
  const saved = DB.inProgress[weekKey(semesterId, week)];
  if (!saved || !Array.isArray(saved.queue) || !Array.isArray(saved.answers)) return null;
  if (semesterId === ALEATOIRE_ID) return repriseAleatoireValide(saved); // file tiree au hasard : pas de semaine a comparer
  // Le filtre "avec/sans verbe de base" (09/09/2026) actif au démarrage de
  // la session est celui qui compte ici, pas le filtre courant du picker —
  // sinon une reprise après avoir changé le filtre serait à tort jugée
  // périmée (nombre de mots différent) alors que la file elle-même reste
  // parfaitement valide.
  const vocabList = filtrerVocabParVerbe(getVocabForWeek(semesterId, week), saved.verbeFilter || 'tous');
  const currentIds = new Set(vocabList.map(v => v.id));
  // Si le vocabulaire de la semaine a changé depuis (mots ajoutés/retirés),
  // la sauvegarde partielle n'est plus fiable — on l'ignore plutôt que de
  // risquer un décalage d'index.
  const stillValid = saved.queue.length === vocabList.length && saved.queue.every(id => currentIds.has(id));
  if (!stillValid || saved.index >= saved.queue.length) return null;
  return saved;
}

function saveInProgress() {
  if (!quizSession) return;
  if (!DB.inProgress) DB.inProgress = {};
  DB.inProgress[weekKey(quizSession.semesterId, quizSession.week)] = {
    queue: quizSession.queue,
    index: quizSession.answers.length,
    totals: { ...quizSession.totals },
    hardcore: quizSession.hardcore,
    verbeFilter: quizSession.verbeFilter || 'tous',
    nonClasse: !!quizSession.nonClasse,
    answers: quizSession.answers.slice(),
    updatedAt: new Date().toISOString()
  };
  persist();
}

function clearInProgress(semesterId, week) {
  if (semesterId === ALEATOIRE_ID) DB.aleatoireEnCours = null;
  if (DB.inProgress) delete DB.inProgress[weekKey(semesterId, week)];
}

// Cherche, parmi toutes les semaines, la session interrompue la plus
// récemment touchée — utilisée pour la bannière "Reprendre" du tableau de
// bord, prioritaire sur la simple suggestion de semaine suivante.
function getMostRecentInProgress() {
  if (!DB.inProgress) return null;
  let best = null;
  DB.settings.semesters.forEach(sem => {
    for (let w = 1; w <= sem.weeks; w++) {
      const saved = getValidInProgress(sem.id, w);
      if (saved && (!best || saved.updatedAt > best.updatedAt)) {
        best = { semesterId: sem.id, week: w, index: saved.index, total: saved.queue.length, updatedAt: saved.updatedAt };
      }
    }
  });
  return best;
}

// ---------- Fin de test : correction complete, gains, progression, recommencer ----------
// Demande de Lucien / Paul (05/10/2026) : historique des reponses comme en
// hardcore, XP et pieces gagnees, progression par rapport a la session
// precedente, barre du meilleur % de la semaine, bouton recommencer.
function htmlRecapReponses(s) {
  const a = (s && s.answers) || [];
  if (!a.length) return '';
  const lignes = a.map(r => {
    const mot = r.mot || r.kanji || r.char || '';
    const attendu = r.lecture ? r.lecture + (r.sens ? ' — ' + r.sens : '') : (r.romaji || r.type || r.sens || '');
    const rep = r.userAnswerLecture !== undefined
      ? [r.userAnswerLecture, r.userAnswerSens].filter(x => x).join(' / ')
      : (r.userAnswer || '');
    const pct = Number(r.pct);
    const classe = Number.isFinite(pct) ? (pct >= 0.99 ? 'recap-ok' : (pct >= 0.6 ? 'recap-mid' : 'recap-bad')) : '';
    const pts = Number.isFinite(pct) ? Math.round(pct * 100) + ' %' : String(r.points);
    return `<tr class="${classe}"><td class="kj">${escapeHtml(mot)}</td><td>${escapeHtml(attendu)}</td><td>${escapeHtml(rep) || '(vide)'}</td><td>${pts}</td></tr>`;
  }).join('');
  return `<div class="card recap-reponses"><h3>Correction complète</h3><table><thead><tr><th>Mot</th><th>Attendu</th><th>Ta réponse</th><th>Score</th></tr></thead><tbody>${lignes}</tbody></table></div>`;
}
function htmlExtrasResultat(s, entry) {
  let h = '';
  const g = s && s.gains;
  if (g && (g.xp || g.pieces)) h += `<div class="kvt-result__gains">+${g.xp || 0} XP · +${g.pieces || 0} pièces</div>`;
  if (s && s.nonClasse) {
    const st = s.semesterId ? statsEntrainements(s.semesterId, s.week, s.mode || 'vocab') : null;
    if (st) h += `<div class="kvt-result__progression">${s && s.aleatoire ? 'Tes révisions aléatoires' : 'Tes entraînements non classés sur cette semaine'} : ${st.n} session${st.n > 1 ? 's' : ''} · meilleur ${formatPct(st.meilleur)} · dernier ${formatPct(st.dernier)}</div>`;
    return h;
  }
  const hist = (entry && entry.history) || [];
  if (hist.length >= 2) {
    const cur = hist[hist.length - 1], prev = hist[hist.length - 2];
    const dp = (Number(cur.pct) || 0) - (Number(prev.pct) || 0);
    const parts = [`${dp >= 0 ? '+' : '−'}${formatPct(Math.abs(dp))}`];
    if (Number.isFinite(cur.dureeMs) && Number.isFinite(prev.dureeMs)) {
      const dt = cur.dureeMs - prev.dureeMs;
      parts.push(dt === 0 ? 'même temps' : `${formatDuree(Math.abs(dt))} ${dt < 0 ? 'plus vite' : 'plus lent'}`);
    }
    h += `<div class="kvt-result__progression">Par rapport à ta session précédente : ${parts.join(' · ')}</div>`;
  }
  if (entry && entry.best && Number.isFinite(Number(entry.best.pct))) {
    h += `<div class="kvt-result__barre"><div class="kvt-result__barre-label">Meilleur score : ${formatPct(entry.best.pct)}</div><div class="progress-bar"><div class="progress-fill" style="width:${Math.min(100, Math.max(0, Number(entry.best.pct)))}%"></div></div></div>`;
  }
  return h;
}
function htmlBoutonRecommencerFin() {
  return '<button class="kvt-result__btn kvt-result__btn--secondaire" type="button" id="btnRecommencerFin">Recommencer ce test</button>';
}
function brancherRecommencerFin() {
  const b = $('#btnRecommencerFin');
  if (!b) return;
  b.addEventListener('click', () => recommencerSessionEnCours(true));
}

// Fin de test : enchaine directement sur la semaine suivante (meme mode),
// demande de Paul (05/10/2026). Rien n'est affiche s'il n'y a pas de semaine
// suivante ou si elle ne contient aucun mot.
function htmlBoutonSemaineSuivante(s) {
  const nx = s && s.semesterId ? getNextWeekAfter(s.semesterId, s.week) : null;
  if (!nx || getVocabForWeek(nx.semesterId, nx.week).length === 0) return '';
  const sem = getSemester(nx.semesterId);
  return `<button class="kvt-result__btn kvt-result__btn--suite" type="button" id="btnSemaineSuivante">Commencer la semaine suivante (${escapeHtml(sem.label)} Semaine ${nx.week})</button>`;
}
function brancherSemaineSuivante(mode, s) {
  const b = $('#btnSemaineSuivante');
  if (!b || !s) return;
  const nx = getNextWeekAfter(s.semesterId, s.week);
  if (!nx) return;
  b.addEventListener('click', () => {
    if (mode === 'ecriture') startEcritureQuiz(nx.semesterId, nx.week, reviewVerbeFilter);
    else if (mode === 'traduction') startTraductionQuiz(nx.semesterId, nx.week, false, reviewVerbeFilter);
    else if (mode === 'double') startDoubleQuiz(nx.semesterId, nx.week, false, reviewVerbeFilter);
    else if (mode === 'kanji') startKanjiQuiz(nx.semesterId, nx.week, false);
    else startQuiz(nx.semesterId, nx.week, false, reviewVerbeFilter);
    switchView('review');
  });
}

// Semaine suivante dans l'ordre canonique des semestres (voir
// DB.settings.semesters, déjà trié par migrate() dans webapi.js). Renvoie
// null si semesterId/week est déjà la toute dernière semaine du programme.
function getNextWeekAfter(semesterId, week) {
  const semesters = DB.settings.semesters;
  const idx = semesters.findIndex(s => s.id === semesterId);
  if (idx === -1) return null;
  const sem = semesters[idx];
  if (week < sem.weeks) return { semesterId: sem.id, week: week + 1 };
  const nextSem = semesters[idx + 1];
  return nextSem ? { semesterId: nextSem.id, week: 1 } : null;
}

// ---------- Recommandation "Recommandé pour toi" (09/09/2026) ----------
// Distincte de la bannière "Reprendre où tu t'es arrêté" ci-dessus (qui
// couvre déjà la progression vers la semaine suivante non commencée) :
// celle-ci repère plutôt une semaine DÉJÀ FAITE mais avec un score faible,
// pour suggérer de la retravailler. Même seuil que MISS_THRESHOLD (60%,
// déjà utilisé ailleurs pour la couleur "mauvais" du feedback de quiz) afin
// de rester cohérent sur ce qui compte comme "faible" dans toute l'app.
// Vocabulaire uniquement pour l'instant (pas kanji seul / kana) : ce sont
// les seuls scores déjà exploités ailleurs sur ce tableau de bord.
const RECO_SEUIL_FAIBLE = 60;
function getWeakestWeek() {
  let pire = null;
  DB.settings.semesters.forEach(sem => {
    for (let w = 1; w <= sem.weeks; w++) {
      const entry = getScoreEntry(sem.id, w);
      if (!entry || entry.best.pct >= RECO_SEUIL_FAIBLE) continue;
      if (!pire || entry.best.pct < pire.pct) {
        pire = { semesterId: sem.id, week: w, pct: entry.best.pct, points: entry.best.points, maxPoints: entry.best.maxPoints };
      }
    }
  });
  return pire;
}

// ---------- Historique des erreurs : suivi par mot ----------
// Un mot est considéré "raté" en dessous de 60% de similarité, seuil déjà
// utilisé ailleurs dans l'app (couleur "bad" du feedback de quiz).
const MISS_THRESHOLD = 0.6;

function recordWordAttempt(vocabId, pct) {
  if (!DB.wordStats) DB.wordStats = {};
  const stat = DB.wordStats[vocabId] || { attempts: 0, sumPct: 0, misses: 0, lastPct: null, lastDate: null };
  stat.attempts += 1;
  stat.sumPct += pct;
  if (pct < MISS_THRESHOLD) stat.misses += 1;
  stat.lastPct = pct;
  stat.lastDate = new Date().toISOString();
  DB.wordStats[vocabId] = stat;
}

// Mots les plus souvent ratés, du pire au meilleur. Ignore les mots
// supprimés depuis (plus de vocab correspondant).
function getWorstWords(limit) {
  if (!DB.wordStats) return [];
  const list = Object.keys(DB.wordStats).map(vocabId => {
    const stat = DB.wordStats[vocabId];
    const v = DB.vocab.find(x => x.id === vocabId);
    if (!v) return null;
    const g = getKanjiGroup(v.kanjiGroupId);
    return {
      vocabId, mot: v.mot, lecture: v.lecture, sens: v.sens,
      kanji: g ? g.kanji : '', semesterId: g ? g.semesterId : '', week: g ? g.week : 0,
      attempts: stat.attempts, misses: stat.misses,
      avgPct: stat.sumPct / stat.attempts
    };
  }).filter(Boolean);
  list.sort((a, b) => a.avgPct - b.avgPct || b.misses - a.misses);
  return list.slice(0, limit || 15);
}

// ---------- Barème : distance de Levenshtein → score proportionnel ----------
// Deux ajustements pour coller à la vraie difficulté du japonais plutôt qu'à
// une comparaison lettre à lettre aveugle :
//  1) certaines confusions de kana sont "presque justes" phonétiquement/visuellement
//     (dakuten か/が, petit っ/やゆよ, voyelle longue ー) : elles coûtent moins
//     cher qu'une lettre totalement différente.
//  2) sur un mot très court, une seule lettre d'écart pèse énormément en
//     proportion (ex: 1 lettre fausse sur 2 = -50%) ; on adoucit un peu ce cas
//     précis (voir similarity()) sans donner de points gratuits aux réponses
//     franchement fausses.
const KANA_CLOSE_PAIRS = (() => {
  const pairs = [
    ['か', 'が'], ['き', 'ぎ'], ['く', 'ぐ'], ['け', 'げ'], ['こ', 'ご'],
    ['さ', 'ざ'], ['し', 'じ'], ['す', 'ず'], ['せ', 'ぜ'], ['そ', 'ぞ'],
    ['た', 'だ'], ['ち', 'ぢ'], ['つ', 'づ'], ['て', 'で'], ['と', 'ど'],
    ['は', 'ば'], ['ば', 'ぱ'], ['は', 'ぱ'],
    ['ひ', 'び'], ['び', 'ぴ'], ['ひ', 'ぴ'],
    ['ふ', 'ぶ'], ['ぶ', 'ぷ'], ['ふ', 'ぷ'],
    ['へ', 'べ'], ['べ', 'ぺ'], ['へ', 'ぺ'],
    ['ほ', 'ぼ'], ['ぼ', 'ぽ'], ['ほ', 'ぽ'],
    ['う', 'ゔ'],
    ['つ', 'っ'], ['や', 'ゃ'], ['ゆ', 'ゅ'], ['よ', 'ょ'],
    ['あ', 'ぁ'], ['い', 'ぃ'], ['う', 'ぅ'], ['え', 'ぇ'], ['お', 'ぉ'],
    // Voyelle longue notée ー au lieu de la voyelle attendue (ex: おねーさん
    // pour おねえさん) : confusion courante, traitée comme "presque juste".
    ['あ', 'ー'], ['い', 'ー'], ['う', 'ー'], ['え', 'ー'], ['お', 'ー']
  ];
  const set = new Set();
  pairs.forEach(([x, y]) => { set.add(x + y); set.add(y + x); });
  return set;
})();

// Coût réduit pour insérer/supprimer une voyelle longue ー (erreur fréquente :
// おねえさん tapé おねーさん, スーパー vs スパー...).
function editWeight(ch) {
  return ch === 'ー' ? 0.4 : 1;
}

function substitutionCost(x, y) {
  if (x === y) return 0;
  if (KANA_CLOSE_PAIRS.has(x + y)) return 0.4;
  return 1;
}

// Mots longs (signale par Lucien le 29/09/2026 : "『白鳥の湖』" se coupait
// en "『白鳥の" / "湖』" a 64px, la 2e ligne decalee). On reduit la taille
// selon le nombre de caracteres pour que le mot tienne sur une ligne, et le
// CSS equilibre les lignes s'il faut quand meme couper.
function classeTailleMot(mot) {
  const n = Array.from(mot || '').length;
  if (n >= 12) return ' front-word--tres-long';
  if (n >= 6) return ' front-word--long';
  return '';
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + editWeight(a[i - 1]),
        dp[i][j - 1] + editWeight(b[j - 1]),
        dp[i - 1][j - 1] + substitutionCost(a[i - 1], b[j - 1])
      );
    }
  }
  return dp[m][n];
}

// Sur Mac, le clavier japonais convertit parfois automatiquement (ou sur une
// pression accidentelle de Espace/Tab) le romaji tapé en kanji au lieu de le
// laisser en hiragana/katakana — la lecture attendue n'étant jamais en kanji,
// on détecte ce cas pour ne pas pénaliser injustement une réponse par ailleurs
// correcte : dès qu'un caractère kanji traîne dans la saisie, on avertit et on
// laisse retaper au lieu de noter.
function containsKanji(str) {
  return /[一-鿿㐀-䶿]/.test(str || '');
}

// Validation d'une saisie japonaise (30/09/2026, liste d'idees de Paul :
// "pas possible de valider sans rien" et "pas possible de soumettre avec des
// lettres normales"). Appelee apres finaliserKana() : les lettres latines qui
// restent sont du romaji que la conversion n'a pas pu lire ("l", "x seul"...).
// Renvoie le message a afficher, ou null si la saisie peut etre notee.
// Lettres latines, y compris pleines chasse (ｋ, ｊ) : le clavier japonais en
// mode romaji laisse une consonne pleine chasse en attente ("じんかｋ"), qui
// passait le controle (retour de Lucien, 30/09/2026). NFKC les ramene en k, j.
function aDesLettresLatines(str) {
  return /[A-Za-z]/.test(String(str || '').normalize('NFKC'));
}

// Reponse vide (04/10/2026, demande de Paul) : on affiche le message habituel
// ET un bouton "Je ne sais pas -- voir la reponse" qui valide sans reponse
// (0 point, la correction s'affiche) dans tous les modes a saisie.
const MSG_REPONSE_VIDE = 'Écris une réponse avant de valider.';
function htmlBoutonPasser() {
  if (!quizSession || quizSession.warning !== MSG_REPONSE_VIDE) return '';
  return '<div class="passer-wrap"><button class="secondary small btn-passer-sans-reponse" type="button">Je ne sais pas — voir la réponse</button></div>';
}
function brancherBoutonPasser(submit) {
  // Touche "question suivante" (v239) : sans reponse, la touche passe la question (comme « Je ne sais pas »).
  if (typeof window !== 'undefined') window.kvtPasserCourant = () => submit(true);
  const b = $('.btn-passer-sans-reponse');
  if (b) b.addEventListener('click', () => submit(true));
}
function verifierSaisieJp(val) {
  const t = (val || '').trim();
  if (!t) return MSG_REPONSE_VIDE;
  if (aDesLettresLatines(t)) return "Ta réponse contient des lettres latines qui n'ont pas pu être converties en kana. Corrige-la (romaji accepté : ka, shi, tsu…).";
  return null;
}

// Le katakana et le hiragana notent les mêmes sons avec des caractères
// Unicode différents : sans conversion, une réponse juste écrite en
// katakana serait comparée lettre à lettre à la bonne réponse en hiragana
// et récolterait ~0% de similarité alors qu'elle est phonétiquement exacte.
// On ramène donc tout au hiragana avant de comparer (カ -> か, etc.), ce qui
// correspond à la consigne d'origine : hiragana OU katakana acceptés.
function toHiragana(str) {
  return (str || '').replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

// Certaines lectures a plusieurs mots stockent des espaces decoratifs pour
// separer visuellement les mots a l'affichage (ex. "ねむり の もり の
// びじょ", "たいおん を はかる" -- voir le rendu de la carte de quiz).
// Personne ne tape ces espaces en repondant (ni la consigne, ni la saisie
// kana sans IME, ne les demandent) : sans cette normalisation, chaque
// espace de la bonne reponse comptait comme un caractere en trop dans la
// distance de Levenshtein, plombant a tort une reponse par ailleurs
// parfaite (signale par Paul le 23/09/2026 : "ねむりのもりのびじょ" note
// seulement 71% au lieu de 100%). On retire les espaces des DEUX cotes,
// jamais un seul, pour rester symetrique.
function sansEspaces(str) {
  // \u200B (VERROU_N, voir romajiVersHiragana) n'est pas un espace au sens
  // de \s en JS -- a retirer explicitement, sinon une reponse par ailleurs
  // parfaite tapee via le systeme "double n" perd des points a tort.
  return (str || '').replace(/[\s\u200B]+/g, '');
}

// Signale par Lucien le 29/09/2026 (boite a problemes) : "危ない！" attendu
// avec sa ponctuation, "あぶない" tape sans -> 80% ; et "東京の２３区"
// (chiffres pleine chasse) attendu, "とうきょうの23く" tape en chiffres
// normaux -> 78%. Personne ne tape le "！" ni les "２３" pleine chasse en
// repondant : on ramene les deux cotes en NFKC (２３ -> 23, ｶ -> カ) et on
// retire ponctuation et symboles (！？。、・「」『』〜...), en gardant ー
// (lettre, pas ponctuation). Symetrique, donc sans effet sur une lecture
// deja identique des deux cotes. Garde-fou : si tout disparait (lecture
// faite uniquement de symboles), on garde la version brute.
function sansPonctuationJp(str) {
  const nfkc = (str || '').normalize('NFKC');
  const nette = nfkc.replace(/[\p{P}\p{S}]+/gu, '');
  return nette.length > 0 ? nette : nfkc;
}

// づ/ぢ se prononcent comme ず/じ, et un clavier japonais ne donne づ/ぢ qu'avec
// "du"/"di" : taper "つずく" pour "つづく" ne doit pas couter de points
// (audit du 15/10/2026, 27 mots concernes). Symetrique, comme le reste.
function uniformiserDzu(str) {
  return str.replace(/づ/g, 'ず').replace(/ぢ/g, 'じ');
}

function similarity(input, correct) {
  const a = uniformiserDzu(toHiragana(sansEspaces(sansPonctuationJp((input || '').trim()))));
  const b = uniformiserDzu(toHiragana(sansEspaces(sansPonctuationJp((correct || '').trim()))));
  if (a.length === 0 && b.length === 0) return 1;
  if (b.length === 0) return a.length === 0 ? 1 : 0;
  const dist = levenshtein(a, b);
  const maxLen = Math.max(a.length, b.length);
  // Sur un mot court, une seule lettre d'écart (dist <= 1) pèse énormément en
  // proportion — on adoucit uniquement ce cas précis (pas les réponses avec
  // plusieurs erreurs, qui restent notées normalement).
  let effectiveDist = dist;
  if (dist > 0 && dist <= 1) {
    if (maxLen <= 3) effectiveDist = dist * 0.5;
    else if (maxLen <= 4) effectiveDist = dist * 0.7;
  }
  return Math.max(0, 1 - effectiveDist / maxLen);
}

function scoreAnswer(input, correct) {
  // Quelques mots ont plusieurs lectures/sens valables, stockes separes par
  // " / " (ex. 門 -> "もん / かど", confirme par Paul le 09/09/2026) ou par
  // une virgule (ex. un sens du genre "matin, aube" -- signale par Paul le
  // 28/09/2026, semaine 8 du semestre 2) : comparer la reponse tapee a la
  // chaine combinee penalisait a tort une des bonnes reponses (jamais 100%,
  // meme en repondant juste). On compare a chaque alternative separement et
  // on garde la meilleure -- sans effet sur les mots a alternative unique
  // (pas de "/" ni de ",", comportement identique a avant).
  const alternatives = (correct || '').split(/[/,]/).map(s => s.trim()).filter(s => s.length > 0);
  const candidats = alternatives.length > 0 ? alternatives : [correct];
  const pct = Math.max(...candidats.map(c => similarity(input, c)));
  const points = Math.round(pct * DB.settings.pointsPerWord);
  return { pct, points };
}

// Champ "sens" (francais) assoupli le 29/09/2026 apres un signalement de la
// boite a problemes : scoreAnswer() compare lettre a lettre, ce qui comptait
// faux une majuscule, un accent oublie, une ponctuation absente, les
// precisions entre parentheses ("Descendre (d'un vehicule, d'un
// escalier)") et les alternatives tapees dans un autre ordre ("droite
// gauche" pour "gauche, droite"). On normalise les deux cotes (minuscules,
// sans accents ni ponctuation), on essaie le sens avec et sans ses
// parentheses, chaque alternative seule, toutes ensemble, et on compare
// aussi les mots tries (l'ordre ne compte plus). La lecture japonaise
// garde scoreAnswer() tel quel.
function normaliserSens(str) {
  return (str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function scoreSens(input, sens) {
  const trier = str => str.split(' ').sort().join(' ');
  const saisie = normaliserSens(input);
  const candidats = [];
  [(sens || '').replace(/\([^)]*\)/g, ' '), (sens || '').replace(/[()]/g, ' ')].forEach(variante => {
    const alternatives = variante.split(/[/,;]/).map(normaliserSens).filter(a => a.length > 0);
    candidats.push(...alternatives, alternatives.join(' '));
  });
  const valides = candidats.filter(c => c.length > 0);
  if (valides.length === 0) return scoreAnswer(input, sens);
  const pct = Math.max(...valides.map(c => Math.max(similarity(saisie, c), similarity(trier(saisie), trier(c)))));
  return { pct, points: Math.round(pct * DB.settings.pointsPerWord) };
}

// Mode "Double reponse" (tache #11, rang 4) : une seule carte affiche le
// mot en kanji, DEUX champs a remplir (lecture + sens), les deux doivent
// etre justes pour marquer des points -- validee par Paul le 22/09/2026
// ("Oui exactement ca"). scoreAnswer() sur la lecture, scoreSens() sur le
// sens (voir juste au-dessus) (tolerance aux fautes de frappe deja geree, alternatives "/"
// deja gerees pour les lectures a choix multiple) et on combine par le
// MINIMUM des deux pourcentages, pas une moyenne : une lecture parfaite
// ne doit pas racheter un sens invente, et inversement. La tolerance
// reste au niveau de CHAQUE champ ; seule la combinaison est stricte.
function scoreDoubleAnswer(inputLecture, inputSens, v) {
  const resLecture = scoreAnswer(inputLecture, v.lecture);
  const resSens = scoreSens(inputSens, v.sens);
  const pct = Math.min(resLecture.pct, resSens.pct);
  const points = Math.round(pct * DB.settings.pointsPerWord);
  return { pct, points, lecture: resLecture, sens: resSens };
}

// ---------- Saisie kana sans IME (romaji -> hiragana, tache #22) ----------
// Jusque-la, repondre en kana dans les champs qui l'exigent (Pratique,
// Vocabulaire de base, Kanji seul) demandait d'activer le clavier japonais
// du systeme (IME) : romaji -> conversion hiragana -> l'IME propose ensuite
// souvent un candidat en KANJI au moment de valider, alors que l'app ne
// veut jamais de kanji dans ces champs precis (containsKanji() plus haut
// existe deja pour avertir dans ce cas). Plutot que de lutter contre l'IME,
// on integre notre propre transcription romaji -> kana en JS (meme principe
// que wanakana.js, utilise par WaniKani) : l'utilisateur tape des lettres
// latines ordinaires, sans jamais activer de clavier japonais, et voit le
// hiragana apparaitre directement. Limite volontairement a un sous-ensemble
// courant (pas de ligne "v", pas de ゐ/ゑ archaiques, pas de raccourcis
// xtsu/ltsu) : le vocabulaire de l'app n'en a pratiquement jamais besoin
// (4 mots sur 4208 seulement ont une lecture 100% katakana/emprunt).
const ROMAJI_VERS_HIRAGANA = {
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  sa: 'さ', shi: 'し', si: 'し', su: 'す', se: 'せ', so: 'そ',
  za: 'ざ', ji: 'じ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  ta: 'た', chi: 'ち', ti: 'ち', tsu: 'つ', tu: 'つ', te: 'て', to: 'と',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wo: 'を',
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
  gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ',
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ',
  // jya/jyu/jyo (28/09/2026, signale par Paul) : orthographe alternative
  // de じゃ/じゅ/じょ, acceptee par tous les autres convertisseurs romaji
  // et par un clavier japonais (J -> じ, puis Y+voyelle -> le petit や/ゆ/よ
  // qui suit) -- notre table ne connaissait que ja/ju/jo. Meme kana que
  // ja/ju/jo, juste une autre facon de les taper.
  jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
  hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
  bya: 'びゃ', byu: 'びゅ', byo: 'びょ',
  pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
  rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  '-': 'ー',
};
const SOKUON_CONSONNES = new Set(['k','g','s','z','t','d','h','b','p','m','y','r','w','f','j','c']);
// Marqueur invisible (espace de largeur nulle) pose juste apres un ん/ン
// confirme par un "nn" (systeme "double n", decision de Paul le
// 25/09/2026) : sert a le "verrouiller" pour que la frappe suivante ne le
// fusionne jamais avec une syllabe (na/ni/nu/ne/no). Sans lui, des que le
// second "n" est tape, le "ん" affiche apres le premier "n" est reconverti
// en "n" latin (regle ci-dessous) et redevient indiscernable d'un "n"
// isole tout juste tape -- ce qui annule le "double n" a la frappe
// suivante (ex. "kanni" tape lettre par lettre redonnait a tort "かに").
// Jamais visible a l'ecran (largeur nulle), et retire avant la notation
// (voir nettoieLectureBrute/sansEspaces plus bas).
const VERROU_N = '\u200B';

function romajiVersHiragana(brut) {
  // Cette fonction retraite l'integralite du champ a chaque frappe (voir
  // activerSaisieKanaDirecte plus bas) : un "n" isole, converti tout de
  // suite en "ん"/"ン" (cf. commentaire ci-dessus), doit pouvoir redevenir
  // un "n" latin en attente si de nouvelles lettres sont tapees juste
  // apres, pour former sa syllabe (na/ni/nu/ne/no, nya/nyu/nyo) au lieu de
  // rester isole devant une syllabe separee. Sans ca, taper "n" puis "a"
  // affichait a tort "んあ" au lieu de "な" (signale par Paul le
  // 23/09/2026, clavier FR) : le "ん"/"ン" deja affiche n'etait pas
  // reconnu comme un "n" latin par la boucle de conversion ci-dessous, qui
  // ne connait que des lettres latines.
  const s = String(brut || '').toLowerCase().replace(/[んン](?=[a-z-])/g, 'n');
  let out = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    // Apostrophe juste apres un ん/ン deja ecrit : force la coupure devant la
    // syllabe suivante, comme sur un clavier japonais standard (ex. "n'i" ->
    // んい). Sans ca, aucune facon de distinguer "んい" de "に" -- signale par
    // Paul le 25/09/2026 (mot "ふんいき" tape "funiki" affichait a tort
    // "ふにき"). Ne produit rien : le ん est deja dans `out`, l'apostrophe est
    // juste avalee, et la voyelle qui suit redemarre sa propre syllabe.
    if (c === "'" && (out.slice(-1) === 'ん' || out.slice(-1) === 'ン')) {
      i += 1;
      continue;
    }
    // Consonne doublee (hors "n") -> petit tsu (ex. "kekkon" -> "けっこん")
    if (c === s[i + 1] && SOKUON_CONSONNES.has(c)) {
      out += 'っ';
      i += 1;
      continue;
    }
    // "n" isole : systeme "double n" (demande explicite de Paul le
    // 25/09/2026, "point final") -- calque le clavier japonais qu'il utilise
    // deja sur Mac : "nn" (deux "n" a la suite) donne TOUJOURS un seul ん,
    // quoi qu'il y ait derriere (voyelle, consonne, encore un "n", ou rien
    // du tout). Contrairement a l'ancien systeme "intelligent", le second
    // "n" n'est plus jamais laisse libre d'absorber la voyelle suivante :
    // "nni" donne desormais んい (pas んに), "nna" donne んあ (pas んな). Les
    // deux "n" sont consommes ensemble, et ce qui suit redemarre sa propre
    // syllabe a zero. Consequence acceptee : les mots qui s'ecrivaient avec
    // 2 "n" pour la syllabe absorbee (ex. "annai" -> あんない, "zannen" ->
    // ざんねん, "konnichiwa" -> こんにちは) demandent maintenant un 3e "n"
    // ("annnai", "zannnen", "konnnichiwa") pour retrouver le meme resultat :
    // les 2 premiers "n" donnent le ん isole, le 3e redemarre la syllabe
    // suivante (na/ni/nu/ne/no) normalement.
    if (c === 'n') {
      const suivant = s[i + 1];
      if (suivant === 'n') {
        out += 'ん' + VERROU_N;
        i += 2;
        continue;
      }
      // "n" isole devant une consonne (pas suivi d'un second "n" ni d'une
      // voyelle/y) : aucune ambiguite possible (n+consonne ne peut jamais
      // former na/ni/nu/ne/no) -> ん tout de suite.
      if (suivant !== undefined && !'aiueoy'.includes(suivant)) {
        out += 'ん';
        i += 1;
        continue;
      }
      // "n" isole en fin de saisie POUR L'INSTANT (suivant === undefined) :
      // PAS de conversion immediate en ん, contrairement a avant. Demande de
      // Paul le 25/09/2026 ("bloque la vue du ん si nn n'est pas fini,
      // sinon on ne sait pas lequel est deja bien ecrit") : ce "n" est
      // encore ambigu, il pourrait devenir na/ni/nu/ne/no (une voyelle
      // arrive juste apres) ou se confirmer en ん (un second "n" arrive) --
      // un ん affiche a l'ecran doit TOUJOURS etre un ん deja confirme,
      // jamais une supposition provisoire. Reste donc affiche "n" latin, un
      // peu comme un romaji incomplet (cf. plus bas), jusqu'a ce que la
      // frappe suivante tranche. Consequence : les mots qui se terminent
      // par un ん isole (ex. "hon") n'affichent plus ce ん final tant que
      // la reponse n'est pas validee -- voir finaliserKana() plus bas, qui
      // s'en charge au moment de la validation (obligatoire : rien d'autre
      // ne va plus jamais confirmer ce "n" si la frappe s'arrete la).
      // (Rien a faire ici : on laisse tomber jusqu'au bloc de recherche
      // ci-dessous, qui ne le reconnaitra pas et le gardera tel quel --
      // meme mecanisme que "k" isole en attente de sa voyelle.)
    }
    // Plus long groupe romaji connu (3, puis 2, puis 1 caractere)
    let trouve = false;
    for (let len = 3; len >= 1; len--) {
      const bloc = s.slice(i, i + len);
      if (Object.prototype.hasOwnProperty.call(ROMAJI_VERS_HIRAGANA, bloc)) {
        out += ROMAJI_VERS_HIRAGANA[bloc];
        i += len;
        trouve = true;
        break;
      }
    }
    if (!trouve) {
      // Romaji incomplet (ex. "k" en attente de sa voyelle) : garde tel quel
      // le temps que la frappe se poursuive.
      out += c;
      i += 1;
    }
  }
  return out;
}

function hiraganaVersKatakana(str) {
  return (str || '').replace(/[ぁ-ゖ]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60));
}

// Branche la transcription en direct sur un <input> de reponse en kana.
// katakana=true pour le champ onyomi (Kanji seul) : la conversion interne
// reste en hiragana (le bareme normalise deja les deux, voir toHiragana()
// ci-dessus), seul l'affichage passe en katakana pour rester coherent avec
// la consigne "onyomi (katakana)".
function activerSaisieKanaDirecte(input, katakana) {
  if (!input) return;
  input.addEventListener('input', (e) => {
    // Si un IME systeme est malgre tout actif (l'utilisateur peut toujours
    // choisir de taper en japonais plutot qu'en romaji latin), ne pas
    // toucher au champ pendant la composition en cours -- memes gardes que
    // pour la validation par Entree ailleurs dans ce fichier (e.isComposing
    // / keyCode 229), pour ne jamais interferer avec l'IME lui-meme.
    if (e.isComposing || e.keyCode === 229) return;
    const brut = input.value;
    const hira = romajiVersHiragana(brut);
    const converti = katakana ? hiraganaVersKatakana(hira) : hira;
    if (converti === brut) return;
    input.value = converti;
    // La frappe se fait quasi toujours en ajoutant a la fin (petit champ
    // d'un seul mot) : replacer le curseur en fin de champ evite qu'il
    // saute ailleurs a cause du changement de longueur texte tapee ->
    // kana (ex. "ka" 2 caracteres -> "か" 1 seul).
    input.setSelectionRange(converti.length, converti.length);
  });
}

// A appeler sur la valeur d'un champ en saisie kana au moment de VALIDER la
// reponse (jamais pendant la frappe elle-meme) : un "n" latin isole encore
// en attente en toute fin de chaine (ex. "hon" affiche "ほn" tant qu'on
// tape encore, voir romajiVersHiragana) n'est plus jamais confirme en ん
// tout seul -- rien ne le declenche si la frappe s'arrete la. Sans cet
// appel, un mot qui se termine par un ん isole (ex. 本 "hon") ne pourrait
// plus jamais etre note juste. katakana=true pour le champ onyomi (meme
// convention que activerSaisieKanaDirecte).
function finaliserKana(val, katakana) {
  const v = val || '';
  if (v.endsWith('n')) return v.slice(0, -1) + (katakana ? 'ン' : 'ん');
  return v;
}

// ---------- Import en masse ----------
function parseImportText(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
  const rows = [];
  const errors = [];
  const semesterIds = DB.settings.semesters.map(s => s.id);

  lines.forEach((line, idx) => {
    if (idx === 0 && /semestre/i.test(line) && /semaine/i.test(line)) return; // ligne d'en-tête
    let fields = line.includes('\t') ? line.split('\t') : line.split(';');
    fields = fields.map(f => f.trim());
    if (fields.length < 6) {
      errors.push(`Ligne ${idx + 1} : ${fields.length} colonne(s) trouvée(s) (6 ou 7 attendues) — ignorée.`);
      return;
    }
    const [semRaw, weekRaw, kanji, titre, mot, lecture, sens] = fields;
    let semesterId = null;
    const s = (semRaw || '').toLowerCase().replace(/\s+/g, '');
    // Reconnaît "S0" à "S9" (ou juste le chiffre) — générique, pas besoin de
    // mettre à jour ce code à chaque nouveau semestre ajouté (S5, S6...).
    const semMatch = s.match(/(\d+)/);
    if (semMatch) semesterId = 's' + semMatch[1];
    if (!semesterId || !semesterIds.includes(semesterId)) {
      errors.push(`Ligne ${idx + 1} : semestre "${semRaw}" non reconnu (utilise S3 ou S4) — ignorée.`);
      return;
    }
    const semDef = getSemester(semesterId);
    const week = parseInt(weekRaw, 10);
    if (!week || week < 1 || week > semDef.weeks) {
      errors.push(`Ligne ${idx + 1} : semaine "${weekRaw}" invalide (1 à ${semDef.weeks}) — ignorée.`);
      return;
    }
    if (!kanji || !mot || !lecture) {
      errors.push(`Ligne ${idx + 1} : kanji, mot ou lecture manquant — ignorée.`);
      return;
    }
    rows.push({ semesterId, week, kanji, titre: titre || '', mot, lecture, sens: sens || '' });
  });

  return { rows, errors };
}

function commitImport(rows) {
  let addedGroups = 0, addedVocab = 0;
  rows.forEach(r => {
    let group = DB.kanjiGroups.find(g => g.semesterId === r.semesterId && g.week === r.week && g.kanji === r.kanji);
    if (!group) {
      group = { id: uid('kg'), semesterId: r.semesterId, week: r.week, kanji: r.kanji, titre: r.titre };
      DB.kanjiGroups.push(group);
      addedGroups++;
    } else if (r.titre && !group.titre) {
      group.titre = r.titre;
    }
    const dup = DB.vocab.find(v => v.kanjiGroupId === group.id && v.mot === r.mot && v.lecture === r.lecture);
    if (!dup) {
      DB.vocab.push({ id: uid('v'), kanjiGroupId: group.id, mot: r.mot, lecture: r.lecture, sens: r.sens });
      addedVocab++;
    }
  });
  return { addedGroups, addedVocab };
}

// ---------- Import en masse : fiches "Apprendre" (annexe, jamais utilisées
// pendant le quiz) ----------
// Une ligne par kanji (pas par mot) : crée le kanjiGroup s'il n'existe pas
// encore (comme l'import Vocabulaire), ou complète ses infos d'étude s'il
// existe déjà. Les deux imports (Vocabulaire et Apprendre) sont donc
// totalement indépendants — plus besoin de faire l'un avant l'autre.
function parseLearnImportText(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
  const rows = [];
  const errors = [];
  const semesterIds = DB.settings.semesters.map(s => s.id);

  lines.forEach((line, idx) => {
    if (idx === 0 && /semestre/i.test(line) && /semaine/i.test(line)) return; // ligne d'en-tête
    let fields = line.includes('\t') ? line.split('\t') : line.split(';');
    fields = fields.map(f => f.trim());
    if (fields.length < 3) {
      errors.push(`Ligne ${idx + 1} : ${fields.length} colonne(s) trouvée(s) (3 à 10 attendues) — ignorée.`);
      return;
    }
    const [semRaw, weekRaw, kanji, onyomi, kunyomi, bushu, phrase, traduction, memo, attention] = fields;
    let semesterId = null;
    const s = (semRaw || '').toLowerCase().replace(/\s+/g, '');
    // Reconnaît "S0" à "S9" (ou juste le chiffre) — générique, pas besoin de
    // mettre à jour ce code à chaque nouveau semestre ajouté (S5, S6...).
    const semMatch = s.match(/(\d+)/);
    if (semMatch) semesterId = 's' + semMatch[1];
    if (!semesterId || !semesterIds.includes(semesterId)) {
      errors.push(`Ligne ${idx + 1} : semestre "${semRaw}" non reconnu — ignorée.`);
      return;
    }
    const semDef = getSemester(semesterId);
    const week = parseInt(weekRaw, 10);
    if (!week || week < 1 || week > semDef.weeks) {
      errors.push(`Ligne ${idx + 1} : semaine "${weekRaw}" invalide (1 à ${semDef.weeks}) — ignorée.`);
      return;
    }
    if (!kanji) {
      errors.push(`Ligne ${idx + 1} : kanji manquant — ignorée.`);
      return;
    }
    rows.push({
      semesterId, week, kanji,
      onyomi: onyomi || '', kunyomi: kunyomi || '', bushu: bushu || '',
      phrase: phrase || '', traduction: traduction || '', memo: memo || '', attention: attention || ''
    });
  });

  return { rows, errors };
}

function commitLearnImport(rows) {
  let updated = 0, created = 0;
  rows.forEach(r => {
    let group = DB.kanjiGroups.find(g => g.semesterId === r.semesterId && g.week === r.week && g.kanji === r.kanji);
    if (!group) {
      group = { id: uid('kg'), semesterId: r.semesterId, week: r.week, kanji: r.kanji, titre: '' };
      DB.kanjiGroups.push(group);
      created++;
    }
    group.onyomi = r.onyomi;
    group.kunyomi = r.kunyomi;
    group.bushu = r.bushu;
    group.phrase = r.phrase;
    group.traduction = r.traduction;
    group.memo = r.memo;
    group.attention = r.attention;
    updated++;
  });
  return { updated, created };
}

function hasLearnInfo(g) {
  return !!(g.onyomi || g.kunyomi || g.bushu || g.phrase || g.memo);
}

// ============================================================
// Navigation
// ============================================================
// Historique du navigateur (retour de Lucien, 05/10/2026) : le bouton retour
// du navigateur ou de la souris ramenait toujours a l'accueil, car aucune
// entree d'historique n'etait creee entre les vues. Chaque changement reel
// de vue pousse maintenant une entree ; popstate rejoue la vue precedente.
let kvtNavSansHistorique = false;
function kvtEnregistrerVueHistorique(view) {
  if (typeof history === 'undefined' || !history.pushState || kvtNavSansHistorique) return;
  try { history.pushState({ kvtVue: view }, ''); } catch (e) { /* facultatif */ }
}
function kvtRetourNavigateur(e) {
  const vue = e && e.state && e.state.kvtVue;
  if (!vue || vue === currentView) return;
  kvtNavSansHistorique = true;
  try { switchView(vue); } finally { kvtNavSansHistorique = false; }
}
function switchView(view) {
  // L'animation d'entrée ne se joue que si on change réellement de vue.
  // renderCurrentView() est aussi appelé lors d'un simple re-rendu (statut Pro
  // résolu, connexion...) : rejouer l'animation à ces moments-là donnerait un
  // clignotement sans raison.
  const changementReel = currentView !== view;
  // Message d'erreur de lien (voir traiterErreurAuthDansUrl() et account.js) :
  // il reste affiché tant qu'on reste sur l'onglet Compte (y compris re-rendus
  // successifs le temps que Supabase verifie la session), mais n'a plus de
  // raison de resurgir si on revient sur Compte plus tard dans la même page.
  if (changementReel && currentView === 'account' && typeof kvtAuthErrorMessage !== 'undefined') {
    kvtAuthErrorMessage = null;
  }
  // Apercu de theme (voir renderBoutique() dans gamification.js) : on ne
  // laisse jamais quelqu'un repartir de la Boutique avec un theme
  // d'emprunt encore applique sur toute la page.
  if (changementReel && currentView === 'boutique' && typeof boutiqueApercuTheme !== 'undefined' && boutiqueApercuTheme) {
    boutiqueApercuTheme = null;
    applyTheme();
  }
  // Salons multijoueur (voir parties.js) : les minuteurs (affichage + arbitrage
  // hote) ne servent a rien hors de cette vue, autant les arreter en partant --
  // l'abonnement temps reel au salon, lui, reste actif (on peut re-ouvrir
  // l'onglet Parties et retrouver la partie en cours sans tout reperdre).
  if (changementReel && currentView === 'parties' && typeof arreterMinuteursPartie === 'function') {
    arreterMinuteursPartie();
  }
  currentView = view;
  if (changementReel) kvtEnregistrerVueHistorique(view);
  $$('.nav-btn[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  $$('.view').forEach(v => { v.classList.remove('active', 'view-enter'); });
  const el = $('#view-' + view);
  el.classList.add('active');
  renderCurrentView();
  if (changementReel) {
    // Forcer un recalcul de style entre le retrait et l'ajout de la classe,
    // sinon le navigateur regroupe les deux et l'animation ne repart pas.
    void el.offsetWidth;
    el.classList.add('view-enter');
    // Bug #1 (22/09/2026) : tant que .view-enter reste posee, .view a une
    // animation CSS qui touche `transform` -- meme terminee, meme revenue a
    // `none` via l'''animation elle-meme, ca suffit pour que les navigateurs
    // traitent .view comme un bloc de reference pour tout descendant en
    // position:fixed. Resultat : le modal de choix de semaine (position:fixed
    // cense se centrer sur l'''ecran) se retrouvait cale sur la boite de .view
    // -- une zone qui peut faire des milliers de pixels de haut sur un
    // Tableau de bord charge -- au lieu de la fenetre. D'''ou le modal qui
    // s'''ouvrait hors ecran, plus bas ou plus haut selon le defilement. On
    // retire la classe des que l'''animation d'''entree est finie (ou tout de
    // suite si prefers-reduced-motion l'''a supprimee, d'''ou le filet via
    // setTimeout) pour que .view redevienne un conteneur normal.
    const finirEntreeVue = () => el.classList.remove('view-enter');
    el.addEventListener('animationend', (e) => { if (e.target === el) finirEntreeVue(); }, { once: true });
    setTimeout(finirEntreeVue, 260);
  }
}

function renderCurrentView() {
  if (currentView === 'dashboard') renderDashboard();
  else if (currentView === 'manage') renderVocab();
  else if (currentView === 'review') renderReview();
  else if (currentView === 'download') renderDownload();
  else if (currentView === 'settings') renderSettings();
  else if (currentView === 'account' && typeof renderAccount === 'function') renderAccount(null);
  else if (currentView === 'leaderboard' && typeof renderLeaderboard === 'function') renderLeaderboard();
  else if (currentView === 'decks' && typeof renderDecks === 'function') renderDecks();
  else if (currentView === 'publier' && typeof renderPublier === 'function') renderPublier();
  else if (currentView === 'deck' && typeof renderDeck === 'function') renderDeck();
  else if (currentView === 'communaute' && typeof renderCommunaute === 'function') renderCommunaute();
  else if (currentView === 'profil' && typeof renderProfilPublic === 'function') renderProfilPublic();
  else if (currentView === 'creation' && typeof renderCreation === 'function') renderCreation();
  else if (currentView === 'admin' && typeof renderAdmin === 'function') renderAdmin();
  else if (currentView === 'boutique' && typeof renderBoutique === 'function') renderBoutique();
  else if (currentView === 'classeur' && typeof renderClasseur === 'function') renderClasseur();
  else if (currentView === 'parties' && typeof renderParties === 'function') renderParties();
  else if (currentView === 'aide' && typeof renderAide === 'function') renderAide();
  else if (currentView === 'historique' && typeof renderHistorique === 'function') renderHistorique(null);
  renderSidebarFooter();
  renderTopbarProfil();
  brancherRechercheGlobale();
}

// Voyant de synchronisation a la place du compteur de mots (30/09/2026).
// Retour de Lucien (30/09/2026) : le voyant changeait a chaque reponse
// ("Envoi…" orange puis "Synchronise"), c'etait agacant. Il reste donc VERT et
// discret ("Sync") tant que tout va bien, y compris pendant un envoi (rapide);
// il ne passe au rouge que si la synchronisation echoue.
function voyantSyncInfos(etat, connecte) {
  if (!connecte) return { classe: 'local', texte: 'Local', titre: 'Non connecté : tes données restent sur cet appareil.' };
  if (etat === 'erreur') return { classe: 'erreur', texte: 'Non synchronisé', titre: 'La dernière synchronisation a échoué (serveur ou connexion). Elle sera retentée à ta prochaine action.' };
  return { classe: 'ok', texte: 'Sync', titre: 'En ligne : ta progression est sauvegardée.' };
}

function renderSidebarFooter() {
  const el = $('#weekBadge');
  if (!el) return;
  const v = voyantSyncInfos(window.kvtEtatSync, !!window.accountUser);
  el.innerHTML = `<span class="voyant-sync voyant-sync--${v.classe}" title="${v.titre}"><span class="voyant-sync__point"></span>${v.texte}</span>`;
}

// Recherche rapide dans la barre du haut : ouvre Vocabulaire avec le terme.
function brancherRechercheGlobale() {
  const champ = document.getElementById('rechercheGlobale');
  if (!champ || champ.dataset.branche) return;
  champ.dataset.branche = '1';
  champ.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const terme = champ.value.trim();
    if (!terme) return;
    rechercheVocabTexte = terme;
    champ.value = '';
    champ.blur();
    if (currentView === 'manage') renderVocab(); else switchView('manage');
  });
}

// Acces rapide a son propre profil depuis n'importe quelle page (23/09/2026,
// demande de Paul : "un acces facile au compte profil utilisateur sur le nom
// ou photo de profil pour voir le profil"). Reutilise auteurHtml(), deja le
// bouton cliquable pose a cote de chaque deck/avis (voir profils.js) : meme
// avatar, meme pseudo, meme clic delegue au document qui ouvre la page de
// profil -- aucun nouveau mecanisme de clic a brancher ici.
// Pastille « demandes d'amis à traiter » à côté du pseudo (retour Lucien
// 30/09 : aucune notification). Clic = onglet Amis de son profil.
function majPastilleAmis() {
  const zone = $('#topbarProfil');
  if (!zone) return;
  const ancienne = zone.querySelector('.notif-pastille');
  if (ancienne) ancienne.remove();
  const n = window.kvtAmis && window.kvtAmis.nbDemandesRecues ? window.kvtAmis.nbDemandesRecues() : 0;
  // Pastille de l'onglet Amis du profil, si elle est affichée.
  document.querySelectorAll('.profil-onglet .notif-pastille').forEach(p => { if (n) p.textContent = String(n); else p.remove(); });
  if (!n || !window.accountUser) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'notif-pastille notif-pastille--topbar';
  b.textContent = n > 9 ? '9+' : String(n);
  b.title = n + ' demande' + (n > 1 ? 's' : '') + " d'ami à traiter";
  b.addEventListener('click', () => { if (window.kvtProfilPublic) window.kvtProfilPublic.ouvrirMonProfil('amis'); });
  zone.appendChild(b);
}
if (typeof window !== "undefined") window.kvtMajPastilleAmis = majPastilleAmis;

// Vérifie de temps en temps s'il y a de nouvelles demandes (toutes les 2 min,
// seulement onglet visible et connecté).
let minuterieAmis = null;
function demarrerVeilleAmis() {
  if (minuterieAmis) return;
  minuterieAmis = setInterval(async () => {
    if (!window.accountUser || !window.kvtAmis || document.hidden) return;
    await window.kvtAmis.rechargerAmities();
    majPastilleAmis();
  }, 120000);
}

async function renderTopbarProfil() {
  const zone = $('#topbarProfil');
  if (!zone || !window.kvtProfils) return;
  if (!window.accountUser) { zone.innerHTML = window.kvtGoogle ? window.kvtGoogle.boutonTopbarHtml() : ''; return; }
  const u = window.accountUser;
  zone.innerHTML = window.kvtProfils.auteurHtml(u.id, u.pseudo, 26);
  // Le cache des profils publics ne contient le sien que si on est deja
  // passe par Compte ou par le profil de quelqu'un d'autre -- sans cet appel,
  // l'avatar resterait bloque sur l'initiale generique tant qu'on n'a pas
  // visite ces pages. chargerProfils() ne refait jamais une requete pour un
  // id deja en cache (voir profils.js), donc cet appel est gratuit apres la
  // toute premiere fois.
  if (!window.kvtProfils.profilDe(u.id)) {
    await window.kvtProfils.chargerProfils([u.id]);
    if (window.accountUser === u) zone.innerHTML = window.kvtProfils.auteurHtml(u.id, u.pseudo, 26);
  }
  majPastilleAmis();
  demarrerVeilleAmis();
  if (window.kvtAmis && !window.kvtAmis.estChargee()) {
    window.kvtAmis.assurerAmitiesChargees().then(() => { if (window.accountUser === u) majPastilleAmis(); });
  }
}

// ---------- Catégories du tableau de bord ----------
// Deux catégories intégrées, déduites de l'identifiant du semestre, et
// autant de catégories libres que l'utilisateur en crée. Un semestre rangé
// dans une catégorie libre quitte sa catégorie intégrée : sinon il
// apparaîtrait à deux endroits et on ne saurait plus où le chercher.

function categoriesLibres() {
  return (DB.settings.categories || []);
}

function categorieDuSemestre(sem) {
  if (sem.categorie && categoriesLibres().some(c => c.id === sem.categorie)) return sem.categorie;
  return sem.id.startsWith('jlpt') ? 'jlpt' : 'cursus';
}

// Les onglets réellement affichés : on ne montre jamais un onglet vide, sauf
// s'il est sélectionné — sinon supprimer le dernier semestre d'une catégorie
// ferait disparaître l'onglet sous le curseur.
function ongletsDashboard() {
  const compte = {};
  DB.settings.semesters.forEach(sem => {
    const c = categorieDuSemestre(sem);
    compte[c] = (compte[c] || 0) + 1;
  });
  const onglets = [
    { id: 'cursus', label: 'Cursus', integre: true },
    { id: 'jlpt', label: 'JLPT', integre: true },
    { id: 'special', label: 'Spécial', integre: true }
  ].concat(categoriesLibres().map(c => ({ id: c.id, label: c.label, integre: false })));
  // 'special' (17/09/2026) : regroupe les 3 nouveaux modes (Écriture,
  // Traduction, Vocabulaire pratique) -- toujours visible comme Cursus,
  // meme si cette categorie ne contient jamais de semestre (ce n'est pas
  // une categorie de semestres, juste 3 points d'entree vers Reviser).
  return onglets.filter(o => compte[o.id] || o.id === dashboardMode || o.id === 'cursus' || o.id === 'special');
}

async function creerCategorie() {
  const nom = (prompt('Nom de la nouvelle catégorie (ex. « Deuxième année », « Decks d\'amis ») :') || '').trim();
  if (!nom) return;
  if (nom.length > 30) { showToast('Nom trop long (30 caractères maximum)'); return; }
  if (categoriesLibres().some(c => c.label.toLowerCase() === nom.toLowerCase())) {
    showToast('Cette catégorie existe déjà'); return;
  }
  const cat = { id: uid('cat'), label: nom };
  DB.settings.categories.push(cat);
  dashboardMode = cat.id;
  await persist();
  renderDashboard();
}

async function renommerCategorie(id) {
  const cat = categoriesLibres().find(c => c.id === id);
  if (!cat) return;
  const nom = (prompt('Nouveau nom :', cat.label) || '').trim();
  if (!nom || nom === cat.label) return;
  cat.label = nom.slice(0, 30);
  await persist();
  renderDashboard();
}

// Supprimer une catégorie ne supprime aucun semestre : ceux qui y étaient
// rangés retournent simplement dans leur catégorie intégrée.
async function supprimerCategorie(id) {
  const cat = categoriesLibres().find(c => c.id === id);
  if (!cat) return;
  const dedans = DB.settings.semesters.filter(s => s.categorie === id).length;
  const message = dedans
    ? `Supprimer la catégorie « ${cat.label} » ?\n\nLes ${dedans} semestre(s) qu'elle contient ne sont pas supprimés : ils retournent dans Cursus ou JLPT.`
    : `Supprimer la catégorie « ${cat.label} » ?`;
  if (!confirm(message)) return;
  DB.settings.categories = categoriesLibres().filter(c => c.id !== id);
  DB.settings.semesters.forEach(s => { if (s.categorie === id) delete s.categorie; });
  dashboardMode = 'cursus';
  await persist();
  renderDashboard();
}

async function rangerSemestre(semesterId, categorieId) {
  const sem = DB.settings.semesters.find(s => s.id === semesterId);
  if (!sem) return;
  if (categorieId === 'cursus' || categorieId === 'jlpt') delete sem.categorie;
  else sem.categorie = categorieId;
  await persist();
  // Signale par Lucien le 30/09/2026 ("cette fleche fait rien") : ce menu
  // RANGE le semestre dans une categorie, il ne change pas l'onglet affiche.
  // Le semestre quittait alors l'ecran sans rien dire, ce qui ressemblait a
  // un bouton mort. On suit le semestre vers son nouvel onglet et on le dit.
  const cible = ongletsDashboard().find(o => o.id === categorieId);
  if (cible) {
    dashboardMode = cible.id;
    if (typeof showToast === 'function') showToast(`« ${sem.label} » rangé dans ${cible.label}`);
  }
  renderDashboard();
}

// ============================================================
// Accueil : grille des semaines par semestre
// ============================================================
// Marque de derniere mise a jour (09/09/2026) : /version.json est genere
// par deploy.sh a chaque publication (voir ce fichier) et n'est jamais mis
// en cache cote navigateur ("cache: no-store" ci-dessous traverse la
// strategie "reseau d'abord" du service worker) - sert a verifier tout de
// suite si un deploiement a bien pris, plutot que de deviner face a un
// cache de navigateur qui n'a pas encore vu la mise a jour. echec silencieux
// (hors-ligne, fichier absent sur un vieux deploiement) : la marque reste
// vide plutot que de planter le tableau de bord pour ca.
function afficherVersionDeploiement() {
  const el = document.getElementById('kvtVersionMarque');
  if (!el) return;
  fetch('/version.json', { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      if (!data || !data.deployedAt) return;
      const d = new Date(data.deployedAt);
      if (isNaN(d.getTime())) return;
      const texte = d.toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      el.textContent = 'Dernière mise à jour du site : ' + texte;
    })
    .catch(() => {});
}

// ---------- Sélection aléatoire du tableau de bord (15/12/2026) ----------
const ICONE_DE_ALEATOIRE = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/></svg>';
function htmlBoutonsAleatoire() {
  if (dashboardMode === 'special') return '';
  const r = selectionAleatoire ? null : repriseAleatoire();
  return `<button type="button" class="btn-aleatoire ${selectionAleatoire ? 'actif' : ''}" id="btnSelectionAleatoire" aria-pressed="${selectionAleatoire ? 'true' : 'false'}">${ICONE_DE_ALEATOIRE}<span>${selectionAleatoire ? 'Annuler la sélection' : 'Sélection aléatoire'}</span></button>`
    + (r ? `<button type="button" class="btn-aleatoire btn-aleatoire--reprise" id="btnRepriseAleatoire" title="${escapeHtml(r.meta.label)}">Reprendre · ${escapeHtml(LIBELLES_MODES_ALEATOIRE[r.meta.mode] || '')} ${r.saved.index}/${r.saved.queue.length}</button>` : '');
}
function htmlSelSemestreAleatoire(sem) {
  const ws = semainesAvecMots(sem.id);
  if (!ws.length) return '';
  const n = ws.filter(w => selectionAleatoire.has(sem.id + '|' + w)).length;
  const etat = n === ws.length ? 'tout' : (n ? 'partiel' : 'aucun');
  return `<button type="button" class="sel-semestre sel-semestre--${etat}" data-sel-semestre="${sem.id}" aria-pressed="${etat === 'tout' ? 'true' : 'false'}"><span class="sel-semestre__case" aria-hidden="true"></span>Tout le semestre${etat === 'partiel' ? ` <span class="sel-semestre__compte">${n}/${ws.length}</span>` : ''}</button>`;
}
function htmlSelectionAleatoireBarre() {
  if (!selectionAleatoire || modalAleatoireOuverte) return '';
  const cles = [...selectionAleatoire];
  const nbMots = poolAleatoire(cles).length;
  const nb = cles.length;
  return `<div class="aleatoire-espace" aria-hidden="true"></div>
    <div class="aleatoire-barre" role="region" aria-label="Sélection aléatoire">
      <div class="aleatoire-barre__info">${nb ? `<strong>${nb} semaine${nb > 1 ? 's' : ''}</strong> · ${nbMots} mots` : 'Touche des semaines, ou « Tout le semestre », pour composer ta révision.'}</div>
      <div class="aleatoire-barre__actions">
        <button type="button" class="secondary" id="btnAleaAnnuler">Annuler</button>
        <button type="button" class="primary" id="btnAleaContinuer" ${nbMots ? '' : 'disabled'}>Continuer</button>
      </div>
    </div>`;
}
function htmlModalAleatoire() {
  if (!modalAleatoireOuverte || !selectionAleatoire || !selectionAleatoire.size) return '';
  const cles = [...selectionAleatoire];
  const nbMots = poolAleatoire(cles).length;
  const r = repriseAleatoire();
  const choix = ALEATOIRE_NOMBRES.filter(n => n < nbMots);
  const defaut = choix.includes(25) ? '25' : 'tout';
  const modeDefaut = dashboardTable === 'trad' ? 'traduction' : 'vocab';
  const diffActuelle = DB.settings.hardcoreMode ? 'difficile' : (DB.settings.spectralMode ? 'facile' : 'normal');
  return `
    <div class="modal-backdrop" id="modalAleatoireBackdrop">
      <div class="modal-box modal-box--semaine modal-box--aleatoire" role="dialog" aria-modal="true" aria-labelledby="titreModalAleatoire">
        <div class="modal-tete modal-tete--semaine">
          <h3 id="titreModalAleatoire"><span class="modal-semestre">${escapeHtml(libelleSelectionAleatoire(cles))}</span><span class="modal-semaine-titre">Révision aléatoire</span></h3>
          <button class="modal-fermer" id="btnFermerModalAleatoire" title="Fermer" aria-label="Fermer">✕</button>
        </div>
        <div class="aleatoire-resume">${cles.length} semaine${cles.length > 1 ? 's' : ''} · ${nbMots} mots, questions tirées au hasard</div>
        ${r ? `
          <div class="modal-reprise">
            <div>Révision aléatoire en cours (${escapeHtml(LIBELLES_MODES_ALEATOIRE[r.meta.mode] || '')}) : ${r.saved.index}/${r.saved.queue.length} questions · ${r.saved.totals.points} pts gagnés</div>
            <div style="font-size:12px; color:var(--muted); margin-top:2px;">${escapeHtml(r.meta.label)}</div>
            <button class="primary" id="btnContinuerAleatoire" style="margin-top:8px;">Continuer cette révision</button>
          </div>
          <div class="modal-separateur">Ou lancer un nouveau tirage :</div>` : ''}
        <div class="filtre-mode filtre-mode--aide">
          ${[
            ['vocab', 'Vocabulaire', "On te montre le mot japonais : tu écris sa lecture en kana."],
            ['ecriture', 'Écriture', "On te montre la lecture : tu écris le kanji sur papier, puis tu te corriges toi-même. Pas de note."],
            ['traduction', 'Traduction', "On te donne le sens en français : tu réponds en kanji ou en kana."],
            ['double', 'Double réponse', "Pour chaque mot, tu donnes à la fois la lecture (kana) et le sens (français)."]
          ].map(([val, lib, aide]) => `
            <label class="mode-choix"><input type="radio" name="aleaMode" value="${val}" ${val === modeDefaut ? 'checked' : ''}>
              <span class="mode-choix__txt"><b>${lib}</b></span><span class="aide-bulle" tabindex="0" role="button" aria-label="Explication : ${escapeHtml(lib)}" data-aide="${escapeHtml(aide)}">i</span>
            </label>`).join('')}
        </div>
        <div class="aleatoire-nombre">
          <div class="difficulte-modal__titre">Nombre de questions</div>
          <div class="aleatoire-nombre__choix" role="radiogroup" aria-label="Nombre de questions">
            ${choix.map(n => `<label class="chip-nombre"><input type="radio" name="aleaNombre" value="${n}" ${String(n) === defaut ? 'checked' : ''}><span>${n}</span></label>`).join('')}
            <label class="chip-nombre"><input type="radio" name="aleaNombre" value="tout" ${defaut === 'tout' ? 'checked' : ''}><span>Tout (${nbMots})</span></label>
          </div>
        </div>
        <div class="difficulte-modal">
          <div class="difficulte-modal__titre">Difficulté</div>
          <div class="difficulte-modal__choix">${[
            ['facile', 'Facile', "Un bouton 👁 montre la réponse ; un mot aidé rapporte 0 point."],
            ['normal', 'Normal', "Correction après chaque mot."],
            ['difficile', 'Difficile', "Hardcore : aucune correction avant la fin de la session."]
          ].map(([val, lib, aide]) => `
            <label class="mode-choix"><input type="radio" name="aleaDifficulte" value="${val}" ${diffActuelle === val ? 'checked' : ''}>
              <span class="mode-choix__txt"><b>${lib}</b></span><span class="aide-bulle" tabindex="0" role="button" aria-label="Explication : ${escapeHtml(lib)}" data-aide="${escapeHtml(aide)}">i</span>
            </label>`).join('')}</div>
        </div>
        <div class="aleatoire-note">Révision non classée : ton résultat, l'historique, l'expérience et les pièces comptent, mais pas le classement de la classe.</div>
        <button class="primary" id="btnDemarrerAleatoire">${r ? 'Lancer un nouveau tirage' : 'Lancer la révision'}</button>
      </div>
    </div>`;
}
function brancherAleatoireDashboard() {
  const b = $('#btnSelectionAleatoire');
  if (b) b.addEventListener('click', () => {
    selectionAleatoire = selectionAleatoire ? null : new Set();
    modalAleatoireOuverte = false;
    modalSemaineOuverte = null;
    renderDashboard();
  });
  const br = $('#btnRepriseAleatoire');
  if (br) br.addEventListener('click', () => { if (reprendreAleatoire()) switchView('review'); });
  $$('[data-sel-semestre]').forEach(bt => bt.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!selectionAleatoire) return;
    const id = bt.dataset.selSemestre;
    const ws = semainesAvecMots(id);
    const tout = ws.every(w => selectionAleatoire.has(id + '|' + w));
    ws.forEach(w => { if (tout) selectionAleatoire.delete(id + '|' + w); else selectionAleatoire.add(id + '|' + w); });
    renderDashboard();
  }));
  const an = $('#btnAleaAnnuler');
  if (an) an.addEventListener('click', () => { selectionAleatoire = null; renderDashboard(); });
  const co = $('#btnAleaContinuer');
  if (co) co.addEventListener('click', () => { modalAleatoireOuverte = true; renderDashboard(); });
  if (!$('#modalAleatoireBackdrop')) return;
  const fermer = () => { modalAleatoireOuverte = false; renderDashboard(); };
  $('#btnFermerModalAleatoire').addEventListener('click', fermer);
  $('#modalAleatoireBackdrop').addEventListener('click', (e) => { if (e.target.id === 'modalAleatoireBackdrop') fermer(); });
  brancherAideBulles();
  const cont = $('#btnContinuerAleatoire');
  if (cont) cont.addEventListener('click', () => {
    if (!reprendreAleatoire()) return;
    selectionAleatoire = null; modalAleatoireOuverte = false;
    switchView('review');
  });
  $('#btnDemarrerAleatoire').addEventListener('click', () => {
    const mode = ($('input[name="aleaMode"]:checked') || {}).value || 'vocab';
    const nb = ($('input[name="aleaNombre"]:checked') || {}).value || 'tout';
    const diff = $('input[name="aleaDifficulte"]:checked');
    if (diff) {
      DB.settings.hardcoreMode = diff.value === 'difficile';
      DB.settings.spectralMode = diff.value === 'facile';
    }
    const cles = [...selectionAleatoire];
    selectionAleatoire = null; modalAleatoireOuverte = false;
    startAleatoire(mode, cles, nb === 'tout' ? 0 : parseInt(nb, 10));
    switchView('review');
  });
}

function renderDashboard() {
  // Bascule Cursus / JLPT : n'affecte que la grille des semestres plus bas,
  // le proverbe et la bannière de reprise restent visibles dans tous les cas.
  const onglets = ongletsDashboard();
  if (!onglets.some(o => o.id === dashboardMode)) dashboardMode = 'cursus';
  const ongletCourant = onglets.find(o => o.id === dashboardMode);

  let html = `
    <div class="dashboard-header">
      <h2>Accueil</h2>
      <div class="mode-toggle">
        ${onglets.map(o => `
          <button class="mode-toggle-btn ${dashboardMode === o.id ? 'active' : ''}" data-onglet="${o.id}">${escapeHtml(o.label)}</button>`).join('')}
        <button class="mode-toggle-btn mode-toggle-plus" id="btnNouvelleCategorie" title="Nouvelle catégorie" aria-label="Nouvelle catégorie">+</button>
      </div>
    </div>
    ${ongletCourant && !ongletCourant.integre ? `
      <div class="categorie-outils">
        <span>Catégorie « ${escapeHtml(ongletCourant.label)} »</span>
        <button class="lien-retour" data-renommer="${ongletCourant.id}">Renommer</button>
        <button class="lien-retour" data-supprimer-cat="${ongletCourant.id}">Supprimer</button>
      </div>` : ''}
    <div id="kvtVersionMarque" style="font-size:11px; color:var(--muted); margin:-4px 0 12px;"></div>`;

  // Cadeau en attente (28/09/2026) : au-dessus du widget de niveau, pour
  // être la toute première chose vue -- voir widgetCadeau() dans
  // gamification.js.
  if (typeof widgetCadeau === 'function') html += widgetCadeau();

  // Gamification (24/08/2026) : niveau/XP/pièces/série, tout en haut du
  // tableau de bord — la première chose vue à l'ouverture de l'app.
  if (typeof widgetGamification === 'function') html += widgetGamification();
  html += `<div class="table-bascule-row"><button type="button" class="table-bascule table-bascule--${dashboardTable}" id="btnBasculeTable" aria-label="Basculer entre le tableau Vocabulaire et le tableau Traduction" title="Changer de tableau">
    <span class="table-bascule__opt ${dashboardTable === 'voc' ? 'actif' : ''}">Voc</span><span class="table-bascule__opt ${dashboardTable === 'trad' ? 'actif' : ''}">Trad</span></button>${htmlBoutonsAleatoire()}</div>`;

  // Nouveautés (#21/#23, rang 5) : aperçu compact avec un lien vers sa page
  // complète. Chargé en asynchrone (données Supabase) ; le contenu
  // synchrone du tableau de bord ci-dessus ne l'attend pas.
  // Le widget Classement qui vivait ici est passé sur la page d'accueil
  // (communaute.js) le 23/09/2026, demande de Paul : "le classement
  // devrait etre sur la page d'accueil pas le tableau de bord".
  // Le bloc « Nouveautés » a été retiré du tableau de bord le 17/10/2026
  // (demande de Paul) : la page Nouveautés reste accessible depuis le menu.

  // Le proverbe du jour vit desormais sur la page d'accueil.

  // La bannière de reprise privilégie une session interrompue en plein
  // milieu d'une semaine (cas le plus courant : "je dois m'arrêter") ; à
  // défaut, elle suggère la semaine suivante après la dernière terminée.
  const inProgress = getMostRecentInProgress();
  const lastStudied = inProgress ? null : getLastStudiedWeek();
  let resumeTarget = null;
  const avantResume = html.length;
  if (inProgress) {
    const sem = getSemester(inProgress.semesterId);
    html += `
      <div class="card resume-card">
        <div>
          <strong>Reprendre ta session en cours</strong>
          <div style="font-size:13px; color:var(--muted); margin-top:4px;">
            ${escapeHtml(sem.label)} — Semaine ${inProgress.week} : ${inProgress.index}/${inProgress.total} mots faits.
          </div>
        </div>
        <button class="primary" id="btnResume">Continuer</button>
      </div>`;
  } else if (lastStudied) {
    const lastSem = getSemester(lastStudied.semesterId);
    resumeTarget = getNextWeekAfter(lastStudied.semesterId, lastStudied.week);
    const lastDateLabel = new Date(lastStudied.date).toLocaleDateString('fr-FR');
    if (resumeTarget) {
      const nextSem = getSemester(resumeTarget.semesterId);
      html += `
        <div class="card resume-card">
          <div>
            <strong>Reprendre où tu t'es arrêté</strong>
            <div style="font-size:13px; color:var(--muted); margin-top:4px;">
              Dernière session : ${escapeHtml(lastSem.label)} — Semaine ${lastStudied.week} (${lastDateLabel}).
              Suite : ${escapeHtml(nextSem.label)} — Semaine ${resumeTarget.week}.
            </div>
          </div>
          <button class="primary" id="btnResume">Continuer</button>
        </div>`;
    } else {
      html += `
        <div class="card resume-card">
          <div><strong>🎉 Tu as terminé tout le programme !</strong></div>
        </div>`;
    }
  }

  // Croix de fermeture de la bannière (17/10/2026) : elle reste masquée tant que
  // la reprise proposée ne change pas (nouvelle session ou nouvelle semaine).
  const signatureResume = inProgress ? `p:${inProgress.semesterId}:${inProgress.week}:${inProgress.index}` : (lastStudied ? `l:${lastStudied.semesterId}:${lastStudied.week}:${lastStudied.date}` : '');
  let resumeMasque = false;
  try { resumeMasque = !!signatureResume && localStorage.getItem('kvt-resume-masque') === signatureResume; } catch (e) { /* stockage indisponible */ }
  if (resumeMasque) {
    html = html.slice(0, avantResume);
    resumeTarget = null;
  } else if (signatureResume) {
    html = html.slice(0, avantResume) + html.slice(avantResume).replace('<div class="card resume-card">', '<div class="card resume-card resume-card--fermable"><button class="resume-fermer" id="btnResumeFermer" aria-label="Fermer ce bandeau" title="Fermer">×</button>');
  }

  // "Recommandé pour toi" (09/09/2026) : ne s'affiche pas par-dessus une
  // session en cours (déjà assez de choix avec la bannière de reprise) ;
  // complète plutôt que duplique la bannière ci-dessus, qui couvre déjà la
  // progression vers la semaine suivante — celle-ci cible le renforcement.
  const weakWeek = inProgress ? null : getWeakestWeek();
  if (weakWeek) {
    const weakSem = getSemester(weakWeek.semesterId);
    html += `
      <div class="card resume-card reco-card">
        <div>
          <strong>Recommandé pour toi</strong>
          <div style="font-size:13px; color:var(--muted); margin-top:4px;">
            ${escapeHtml(weakSem.label)} — Semaine ${weakWeek.week} : ${formatPct(weakWeek.pct)} la dernière fois, ça vaut le coup de la retravailler.
          </div>
        </div>
        <button class="primary" id="btnReco">Réviser</button>
      </div>`;
  }

  if (dashboardMode === 'special') {
    // Onglet "Special" (17/09/2026, complete le 22/09/2026 avec Double
    // reponse, reduit le 28/09/2026 a Vocabulaire pratique puis passe en
    // affichage direct des 3 cartes le meme jour) : Ecriture/Traduction/
    // Double sont accessibles depuis la modale de semaine (voir plus bas
    // dans ce fichier) -- plus besoin d'eux ici. Vocabulaire pratique
    // n'a plus de carte d'entree "Ouvrir" : les 3 themes (compteurs,
    // couleurs, heure) s'affichent directement, demande de Paul -- meme
    // grille/logique (buildPratiqueCardsHtml) que l'ecran Reviser, mais
    // avec des classes marqueur separees (.special-pratique-*) pour que
    // les gestionnaires de clic ci-dessous ne mordent jamais sur les
    // cartes de Reviser si elles trainent encore dans le DOM (meme piege
    // que .week-card vs .review-week-card, deja documente plus haut).
    html += `
      <div class="card">
        <h3>Vocabulaire pratique</h3>
        <p style="font-size:13px; color:var(--muted); margin-top:4px;">Compteurs, couleurs, heure, temps, nombres, formes verbales et grammaire (N5 à N3) -- du vocabulaire utile en dehors du programme.</p>
        <div class="week-grid week-grid--pratique" style="margin-top:12px;">${buildPratiqueCardsHtml('review-week-card special-pratique-card', 'review-week-restart-btn special-pratique-restart-btn')}</div>
      </div>`;
  } else {
  const visibleSemesters = DB.settings.semesters.filter(sem => categorieDuSemestre(sem) === dashboardMode);

  if (!visibleSemesters.length) {
    html += `<div class="card"><p style="color:var(--muted);">Cette catégorie est vide. Range un semestre dedans depuis un autre onglet.</p></div>`;
  }

  visibleSemesters.forEach(sem => {
    const unitPrefix = sem.id.startsWith('jlpt') ? 'C' : 'S';
    const rangeeDans = categorieDuSemestre(sem);
    // Menu "Ranger dans une categorie" retire le 30/09/2026 (demande de Paul,
    // apres le retour de Lucien : bouton juge inutile et deroutant).

    const replie = semestresReplies.has(sem.id);
    html += `<div class="card">
      <div class="semestre-tete">
        <div class="semestre-titre-groupe">
          <button class="semestre-toggle" type="button" data-toggle-semestre="${sem.id}" aria-expanded="${replie ? 'false' : 'true'}" title="${replie ? 'Déplier' : 'Replier'} ce semestre">${replie ? '▸' : '▾'}</button>
          <h3>${escapeHtml(sem.label)}${sem.importe ? ` <span class="semestre-origine">importé de ${escapeHtml(sem.auteur || 'quelqu\'un')}</span>` : ''}</h3>
        </div>
        ${selectionAleatoire ? htmlSelSemestreAleatoire(sem) : ''}
      </div>
      ${replie ? '' : '<div class="week-grid">'}`;
    if (!replie) for (let w = 1; w <= sem.weeks; w++) {
      const vocabList = getVocabForWeek(sem.id, w);
      const groups = getKanjiGroupsForWeek(sem.id, w);
      const entry = dashboardTable === 'trad' ? getTraductionScoreEntry(sem.id, w) : getScoreEntry(sem.id, w);
      const saved = dashboardTable === 'trad' ? null : getValidInProgress(sem.id, w);
      // Type de test fait/en cours (09/09/2026) : Paul veut voir quel filtre
      // "Mots" a servi, pas seulement le score ou la progression brute.
      // entry.best.verbeFilter est absent sur les tentatives enregistrées
      // avant ce changement -- pas de tag dans ce cas plutôt qu'un faux
      // "tous les mots" qui n'a jamais été vérifié.
      const typeTagScore = entry && entry.best.verbeFilter
        ? `<span class="week-type-tag">${escapeHtml(libelleFiltreMots(entry.best.verbeFilter))}</span>` : '';
      const typeTagProgress = saved
        ? `<span class="week-type-tag">${escapeHtml(libelleFiltreMots(saved.verbeFilter))}</span>` : '';
      html += `
        <div class="week-card ${vocabList.length === 0 ? 'empty' : ''} ${entry ? classePalierPct(entry.best.pct) : ''} ${entry && entry.best.difficulte === 'difficile' ? 'week-card--hardcore' : ''}${selectionAleatoire && vocabList.length ? ' week-card--selectionnable' + (selectionAleatoire.has(sem.id + '|' + w) ? ' week-card--selectionnee' : '') : ''}" data-sem="${sem.id}" data-week="${w}"${selectionAleatoire && vocabList.length ? ` role="checkbox" aria-checked="${selectionAleatoire.has(sem.id + '|' + w) ? 'true' : 'false'}" tabindex="0"` : ''}>
          ${selectionAleatoire && vocabList.length ? '<span class="week-sel-coche" aria-hidden="true"></span>' : ''}
          <div class="week-num">${unitPrefix}${w}</div>
          <div class="week-meta">${groups.length} kanji · ${vocabList.length} mots</div>
          ${vocabList.length ? htmlStatsSurvol(unitPrefix + w, entry, dashboardTable === 'trad' ? null : statsEntrainements(sem.id, w), groups.length, vocabList.length) : ''}
          ${entry ? `<div class="week-score">${entry.best.points}/${entry.best.maxPoints} pts <span class="week-score-pct">(${formatPct(entry.best.pct)})</span> ${typeTagScore}</div>` : '<div class="week-score muted">—</div>'}
          ${saved ? `
            <div class="week-progress-bar"><div class="week-progress-fill" style="width:${Math.round((saved.index / saved.queue.length) * 100)}%"></div></div>
            <div class="week-progress-label">
              ${saved.index}/${saved.queue.length} mots · ${saved.totals.points} pts gagnés ${typeTagProgress}
              ${selectionAleatoire ? '' : `<button class="week-restart-btn" data-sem="${sem.id}" data-week="${w}" title="Recommencer cette semaine">↺ Recommencer</button>`}
            </div>
          ` : ''}
        </div>
      `;
    }
    html += `${replie ? '' : '</div>'}</div>`;
  });
  }
  html += kvtAdSlotHtml('dashboard-bottom');

  // Modale de choix par semaine (09/09/2026) : ouverte au clic sur une
  // carte de semaine (voir plus bas, sur .week-card), affichée par-dessus
  // le Tableau de bord ("avec le site en fond" -- demande de Paul), pour
  // voir/choisir le filtre "Mots" avant de démarrer, ET reprendre une
  // session en cours si elle existe, sans jamais la perdre par erreur.
  if (modalSemaineOuverte) {
    const semModal = getSemester(modalSemaineOuverte.semesterId);
    const weekModal = modalSemaineOuverte.week;
    const vocabModalTous = getVocabForWeek(modalSemaineOuverte.semesterId, weekModal);
    const savedModal = getValidInProgress(modalSemaineOuverte.semesterId, weekModal);
    // Reprise aussi pour Traduction et Double reponse (19/11/2026, Paul : « ca supprime le travail deja fait ») :
    // avant, ces deux modes repartaient toujours de zero depuis cette fenetre, ce qui effacait la session en cours.
    const savedTradModal = getValidTraductionInProgress(modalSemaineOuverte.semesterId, weekModal);
    const savedDoubleModal = getValidDoubleInProgress(modalSemaineOuverte.semesterId, weekModal);
    const modeDefautModal = dashboardTable === 'trad' ? 'traduction' : 'vocab';
    const reprisesModal = [['vocab', 'Vocabulaire', savedModal], ['traduction', 'Traduction', savedTradModal], ['double', 'Double réponse', savedDoubleModal]]
      .filter(r => r[2]).sort((a, b) => (b[0] === modeDefautModal) - (a[0] === modeDefautModal));
    const savedParMode = { vocab: savedModal, traduction: savedTradModal, double: savedDoubleModal };
    const entryModal = getScoreEntry(modalSemaineOuverte.semesterId, weekModal);
    const filtreGroupeCocheModal = reviewVerbeFilter === 'tous' || reviewVerbeFilter === 'kanji_groupe';
    const filtreSimpleCocheModal = reviewVerbeFilter === 'tous' || reviewVerbeFilter === 'simple';
    const countModal = filtrerVocabParVerbe(vocabModalTous, reviewVerbeFilter).length;
    html += `
      <div class="modal-backdrop" id="modalSemaineBackdrop">
        <div class="modal-box modal-box--semaine">
          <div class="modal-tete modal-tete--semaine">
            <h3><span class="modal-semestre">${escapeHtml(semModal.label)}</span><span class="modal-semaine-titre">Semaine ${weekModal}</span></h3>
            <button class="modal-fermer" id="btnFermerModalSemaine" title="Fermer" aria-label="Fermer">✕</button>
          </div>
          ${vocabModalTous.length > 0 ? `
            <div class="modal-apercu" aria-label="Aperçu du vocabulaire">
              ${vocabModalTous.slice(0, 8).map(v => `<span class="modal-apercu__mot" title="${escapeHtml(v.lecture || '')}">${escapeHtml(v.mot)}</span>`).join('')}
              ${vocabModalTous.length > 8 ? `<span class="modal-apercu__reste">+${vocabModalTous.length - 8}</span>` : ''}
            </div>
            <button type="button" class="secondary small" id="btnVoirVocabModalSemaine" style="margin-bottom:12px;">Voir tout le vocabulaire de cette semaine</button>
          ` : ''}
          ${reprisesModal.length ? `
            ${reprisesModal.map(([mode, lib, sv]) => `
            <div class="modal-reprise">
              <div>${escapeHtml(lib)} en cours : ${sv.index}/${sv.queue.length} mots · ${sv.totals.points} pts gagnés</div>
              <div style="font-size:12px; color:var(--muted); margin-top:2px;">Type : ${escapeHtml(libelleFiltreMots(sv.verbeFilter))}</div>
              <button class="primary btn-continuer-modal" data-reprise-mode="${mode}" ${mode === 'vocab' ? 'id="btnContinuerModalSemaine"' : ''} style="margin-top:8px;">Continuer ${reprisesModal.length > 1 ? 'en ' + escapeHtml(lib) : 'cette session'}</button>
            </div>`).join('')}
            <div class="modal-separateur">Ou recommencer avec d'autres réglages :</div>
          ` : entryModal ? `
            <div style="font-size:13px; color:var(--muted); margin-bottom:10px;">
              Meilleur score : ${entryModal.best.points}/${entryModal.best.maxPoints} pts (${formatPct(entryModal.best.pct)})${entryModal.best.verbeFilter ? ' · ' + escapeHtml(libelleFiltreMots(entryModal.best.verbeFilter)) : ''}
            </div>
          ` : ''}
          ${(() => {
            const stLibre = statsEntrainements(modalSemaineOuverte.semesterId, weekModal);
            return stLibre ? `<div style="font-size:12.5px; color:var(--muted); margin-bottom:10px;">Entraînements non classés : ${stLibre.n} session${stLibre.n > 1 ? 's' : ''} · meilleur ${formatPct(stLibre.meilleur)}</div>` : '';
          })()}
          <div class="filtre-mode filtre-mode--aide">
            ${[
              ['vocab', 'Vocabulaire', "On te montre le mot japonais : tu écris sa lecture en kana. Noté, avec un temps et un classement."],
              ['ecriture', 'Écriture', "On te montre la lecture : tu écris le kanji sur papier, puis tu révèles la réponse et tu te corriges toi-même. Pas de note."],
              ['traduction', 'Traduction', "On te donne le sens en français : tu réponds en kanji ou en kana. Noté."],
              ['double', 'Double réponse', "Pour chaque mot, tu donnes à la fois la lecture (kana) et le sens (français). Noté."]
            ].map(([val, lib, aide], i) => `
              <label class="mode-choix"><input type="radio" name="modalMode" value="${val}" ${val === (dashboardTable === 'trad' ? 'traduction' : 'vocab') ? 'checked' : ''}>
                <span class="mode-choix__txt"><b>${lib}</b></span><span class="aide-bulle" tabindex="0" role="button" aria-label="Explication : ${escapeHtml(lib)}" data-aide="${escapeHtml(aide)}">i</span>
              </label>`).join('')}
          </div>
          <div class="difficulte-modal">
            <div class="difficulte-modal__titre">Difficulté</div>
            <div class="difficulte-modal__choix">${(() => {
              const diffActuelle = DB.settings.hardcoreMode ? 'difficile' : (DB.settings.spectralMode ? 'facile' : 'normal');
              return [
                ['facile', 'Facile', "Un bouton 👁 montre la réponse ; un mot aidé rapporte 0 point."],
                ['normal', 'Normal', "Correction après chaque mot."],
                ['difficile', 'Difficile', "Hardcore : aucune correction avant la fin de la session."]
              ].map(([val, lib, aide]) => `
              <label class="mode-choix"><input type="radio" name="modalDifficulte" value="${val}" ${diffActuelle === val ? 'checked' : ''}>
                <span class="mode-choix__txt"><b>${lib}</b></span><span class="aide-bulle" tabindex="0" role="button" aria-label="Explication : ${escapeHtml(lib)}" data-aide="${escapeHtml(aide)}">i</span>
              </label>`).join('');
            })()}</div>
          </div>
          <label class="modal-nonclasse mode-choix">
            <input type="checkbox" id="chkModalNonClasse">
            <span class="mode-choix__txt"><b>Non classé</b></span><span class="aide-bulle" tabindex="0" role="button" aria-label="Explication : Non classé" data-aide="Entraînement libre : le classement, tes records et tes résultats officiels ne bougent pas. Le score est gardé à part dans tes stats perso.">i</span>
          </label>
          <div class="filtre-mots">
            <label><input type="checkbox" id="chkModalMotsGroupe" ${filtreGroupeCocheModal ? 'checked' : ''}> Mots à kanji groupés</label>
            <label><input type="checkbox" id="chkModalMotsSimple" ${filtreSimpleCocheModal ? 'checked' : ''}> Mots simples</label>
            <div class="filtre-mots-desc" style="font-size:12px; color:var(--muted);">
              Groupés = plusieurs kanji collés sans hiragana (問題, 子供). Simples = verbe (泳ぐ), kanji seul (半) ou adjectif en -i (高い).
            </div>
          </div>
          <div style="font-size:13px; color:var(--muted); margin:10px 0;">${countModal} mot(s) avec ce choix.</div>
          <button class="primary" id="btnDemarrerModalSemaine" ${countModal === 0 ? 'disabled' : ''}>${savedParMode[modeDefautModal] ? 'Recommencer' : 'Démarrer'}</button>
        </div>
      </div>
    `;
  }

  if (dashboardMode !== 'special') html += htmlSelectionAleatoireBarre() + htmlModalAleatoire();
  $('#view-dashboard').innerHTML = html;
  renderAllAdSlots();
  afficherVersionDeploiement();
  brancherAleatoireDashboard();
  if (typeof chargerNouveautesAccueil === 'function') chargerNouveautesAccueil();
  if (typeof wireWidgetCadeau === 'function') wireWidgetCadeau();

  $$('[data-onglet]').forEach(b => {
    b.addEventListener('click', () => { dashboardMode = b.dataset.onglet; renderDashboard(); });
  });
  $('#btnNouvelleCategorie').addEventListener('click', creerCategorie);
  // Cartes theme de l'onglet "Special" (28/09/2026) : demarrent directement
  // la session (comme une carte de semaine Cursus/JLPT) et basculent sur
  // Reviser pour l'afficher -- plus de detour par un bouton "Ouvrir".
  $$('.special-pratique-restart-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      startPratiqueQuiz(btn.dataset.theme, true);
      reviewPickerMode = 'pratique';
      switchView('review');
    });
  });
  $$('.special-pratique-card').forEach(el => {
    el.addEventListener('click', () => {
      const count = getPratiqueList(el.dataset.theme).length;
      if (count === 0) return;
      startPratiqueQuiz(el.dataset.theme, false);
      reviewPickerMode = 'pratique';
      switchView('review');
    });
  });
  const btnBasculeTable = $('#btnBasculeTable');
  if (btnBasculeTable) btnBasculeTable.addEventListener('click', () => {
    dashboardTable = dashboardTable === 'trad' ? 'voc' : 'trad';
    try { localStorage.setItem('kvtDashboardTable', dashboardTable); } catch (e) {}
    renderDashboard();
  });
  $$('[data-renommer]').forEach(b => b.addEventListener('click', () => renommerCategorie(b.dataset.renommer)));
  $$('[data-supprimer-cat]').forEach(b => b.addEventListener('click', () => supprimerCategorie(b.dataset.supprimerCat)));
  $$('[data-ranger]').forEach(sel => {
    // Le menu est dans l'en-tête d'une carte de semestre : sans cette ligne,
    // ouvrir le menu déclencherait aussi le clic de la carte en dessous.
    sel.addEventListener('click', (e) => e.stopPropagation());
    sel.addEventListener('change', () => rangerSemestre(sel.dataset.ranger, sel.value));
  });
  $$('[data-toggle-semestre]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleSemestre;
      if (semestresReplies.has(id)) semestresReplies.delete(id); else semestresReplies.add(id);
      sauvegarderSemestresReplies();
      renderDashboard();
    });
  });

  $$('.week-card').forEach(el => {
    // Mode « Sélection aléatoire » : la carte se coche / décoche au lieu d'ouvrir la semaine (clavier : Entrée ou Espace).
    if (selectionAleatoire) el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } });
    el.addEventListener('click', () => {
      const sem = el.dataset.sem, w = parseInt(el.dataset.week, 10);
      if (selectionAleatoire) {
        if (!getVocabForWeek(sem, w).length) return;
        const cle = sem + '|' + w;
        if (selectionAleatoire.has(cle)) selectionAleatoire.delete(cle); else selectionAleatoire.add(cle);
        renderDashboard();
        const retour = document.querySelector(`.week-card[data-sem="${sem}"][data-week="${w}"]`);
        if (retour) retour.focus({ preventScroll: true });
        return;
      }
      const vocabList = getVocabForWeek(sem, w);
      if (vocabList.length === 0) {
        browsingWeek = { semesterId: sem, week: w };
        switchView('manage');
        showToast('Importe du vocabulaire pour cette semaine avant de réviser');
      } else {
        // Ouvre la modale de choix (09/09/2026) au lieu de démarrer tout de
        // suite : Paul veut voir/choisir le filtre "Mots" avant de lancer
        // le test, et reprendre une session en cours sans la perdre. Le
        // raccourci "↺ Recommencer" (juste en dessous) reste un démarrage
        // direct pour qui veut aller vite sans repasser par ce choix.
        modalSemaineOuverte = { semesterId: sem, week: w };
        renderDashboard();
      }
    });
  });

  // Boutons "Recommencer" imbriqués dans les cartes de semaine : on arrête
  // la propagation pour ne pas déclencher aussi le clic de la carte (qui
  // aurait repris la session au lieu de la recommencer).
  $$('.week-restart-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const sem = btn.dataset.sem, w = parseInt(btn.dataset.week, 10);
      clearInProgress(sem, w);
      persist();
      startQuiz(sem, w, true);
      switchView('review');
    });
  });

  const btnResumeFermer = $('#btnResumeFermer');
  if (btnResumeFermer) {
    btnResumeFermer.addEventListener('click', () => {
      try { localStorage.setItem('kvt-resume-masque', signatureResume); } catch (e) { /* tant pis : il reapparaitra */ }
      const carte = btnResumeFermer.closest('.resume-card');
      if (carte) carte.remove();
    });
  }
  const btnResume = $('#btnResume');
  if (btnResume) {
    btnResume.addEventListener('click', () => {
      if (inProgress) {
        startQuiz(inProgress.semesterId, inProgress.week);
        switchView('review');
        return;
      }
      if (resumeTarget) {
        const vocabList = getVocabForWeek(resumeTarget.semesterId, resumeTarget.week);
        if (vocabList.length === 0) {
          browsingWeek = { semesterId: resumeTarget.semesterId, week: resumeTarget.week };
          switchView('manage');
          showToast('Importe du vocabulaire pour cette semaine avant de réviser');
        } else {
          startQuiz(resumeTarget.semesterId, resumeTarget.week);
          switchView('review');
        }
      }
    });
  }

  const btnReco = $('#btnReco');
  if (btnReco) {
    // Semaine déjà faite -> on repart d'une session fraîche (forceRestart),
    // même logique que le bouton "↺ Recommencer" des cartes de semaine.
    btnReco.addEventListener('click', () => {
      startQuiz(weakWeek.semesterId, weakWeek.week, true);
      switchView('review');
    });
  }

  // Modale de choix par semaine (09/09/2026) : voir le bloc HTML généré
  // plus haut (modalSemaineOuverte). Fermeture par le bouton ✕ ou un clic
  // sur le fond (jamais sur la boîte elle-même, d'où le test sur e.target).
  if (modalSemaineOuverte) {
    const fermerModal = () => { modalSemaineOuverte = null; renderDashboard(); };
    const savedParMode = {
      vocab: getValidInProgress(modalSemaineOuverte.semesterId, modalSemaineOuverte.week),
      traduction: getValidTraductionInProgress(modalSemaineOuverte.semesterId, modalSemaineOuverte.week),
      double: getValidDoubleInProgress(modalSemaineOuverte.semesterId, modalSemaineOuverte.week)
    };
    $('#btnFermerModalSemaine').addEventListener('click', fermerModal);
    $('#modalSemaineBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modalSemaineBackdrop') fermerModal();
    });
    // Raccourci vers le tableau de traduction de cette semaine (tache #17,
    // "moins de clics pour y arriver") : avant ce bouton, il fallait fermer
    // la modale, aller dans "Vocabulaire" via le menu, puis reselectionner
    // la meme semaine dans le menu deroulant -- 3 etapes pour revoir des
    // mots qu'on a justement la semaine sous les yeux ici. N'apparait que
    // s'il y a du vocabulaire pour cette semaine (voir le rendu plus haut).
    // Le « ? » est dans le label du bouton radio : sans ça, le consulter
    // changerait le mode choisi.
    brancherAideBulles();
    const btnVoirVocabModal = $('#btnVoirVocabModalSemaine');
    if (btnVoirVocabModal) {
      btnVoirVocabModal.addEventListener('click', () => {
        const { semesterId, week } = modalSemaineOuverte;
        modalSemaineOuverte = null;
        browsingWeek = { semesterId, week };
        switchView('manage');
      });
    }
    const recalculerFiltreMotsModal = () => {
      const groupeCoche = $('#chkModalMotsGroupe').checked;
      const simpleCoche = $('#chkModalMotsSimple').checked;
      if (groupeCoche && simpleCoche) reviewVerbeFilter = 'tous';
      else if (groupeCoche) reviewVerbeFilter = 'kanji_groupe';
      else if (simpleCoche) reviewVerbeFilter = 'simple';
      else reviewVerbeFilter = 'aucun';
      renderDashboard();
    };
    $('#chkModalMotsGroupe').addEventListener('change', recalculerFiltreMotsModal);
    $('#chkModalMotsSimple').addEventListener('change', recalculerFiltreMotsModal);
    $$('.btn-continuer-modal').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.repriseMode === 'vocab') return; // gere juste en dessous
      const { semesterId, week } = modalSemaineOuverte;
      modalSemaineOuverte = null;
      // Pas de forceRestart : la session sauvegardee est retrouvee telle quelle (file, filtre, points, reponses).
      if (b.dataset.repriseMode === 'traduction') startTraductionQuiz(semesterId, week, false);
      else startDoubleQuiz(semesterId, week, false);
      switchView('review');
    }));
    const btnContinuerModal = $('#btnContinuerModalSemaine');
    if (btnContinuerModal) {
      btnContinuerModal.addEventListener('click', () => {
        // Pas de forceRestart : startQuiz retrouve tout seul la session
        // sauvegardée (même file de mots, même filtre d'origine, même
        // progression) via getValidInProgress -- voir plus haut dans
        // app.js. On ne passe pas reviewVerbeFilter ici : changer les
        // cases de la modale ne doit pas affecter une reprise en cours.
        const { semesterId, week } = modalSemaineOuverte;
        modalSemaineOuverte = null;
        startQuiz(semesterId, week);
        switchView('review');
      });
    }
    // Le label du bouton ("Recommencer" au lieu de "Demarrer") ne concerne
    // que la reprise d'une session Vocabulaire en cours (savedModal) : si on
    // choisit Ecriture/Traduction a la place, on demarre toujours une
    // session neuve, donc le bouton doit revenir a "Demarrer" (28/09/2026).
    const btnDemarrerModal = $('#btnDemarrerModalSemaine');
    $$('input[name="modalMode"]').forEach(input => {
      input.addEventListener('change', () => {
        btnDemarrerModal.textContent = savedParMode[input.value] ? 'Recommencer' : 'Démarrer';
      });
    });
    btnDemarrerModal.addEventListener('click', () => {
      const { semesterId, week } = modalSemaineOuverte;
      const modeRadioCoche = $('input[name="modalMode"]:checked');
      const modeChoisi = modeRadioCoche ? modeRadioCoche.value : 'vocab';
      // Difficulte choisie dans la fenetre (retour Lucien 05/10/2026 : hardcore
      // et facile accessibles ici, pas seulement dans les reglages).
      const diffRadio = $('input[name="modalDifficulte"]:checked');
      if (diffRadio) {
        DB.settings.hardcoreMode = diffRadio.value === 'difficile';
        DB.settings.spectralMode = diffRadio.value === 'facile';
        persist();
      }
      const nonClasse = !!($('#chkModalNonClasse') && $('#chkModalNonClasse').checked);
      modalSemaineOuverte = null;
      if (modeChoisi === 'ecriture') {
        startEcritureQuiz(semesterId, week, reviewVerbeFilter);
      } else if (modeChoisi === 'traduction') {
        startTraductionQuiz(semesterId, week, true, reviewVerbeFilter);
      } else if (modeChoisi === 'double') {
        startDoubleQuiz(semesterId, week, true, reviewVerbeFilter);
      } else {
        startQuiz(semesterId, week, true, reviewVerbeFilter);
      }
      if (nonClasse && quizSession) quizSession.nonClasse = true;
      switchView('review');
    });
  }
}

// ============================================================
// Vocabulaire : import en masse + parcours
// ============================================================
// Lien externe vers la fiche Jisho du mot (demande de Paul, 28/09/2026,
// point 3 du backlog : "lien jisho auto de redirection pour le voc").
// Jisho accepte directement le mot japonais (kanji ou kana) dans l'URL de
// recherche -- pas besoin de romaji ni d'API, un simple lien suffit.
function jishoLienHtml(mot) {
  return `<a class="lien-jisho" href="https://jisho.org/search/${encodeURIComponent(mot)}" target="_blank" rel="noopener" title="Voir « ${escapeHtml(mot)} » sur Jisho">Jisho ↗</a>`;
}

// Recherche dans tout le cursus (29/09/2026, demande de Paul) : un kanji,
// une lecture (kana, ou romaji converti en hiragana), ou un mot francais
// (sans tenir compte des majuscules ni des accents). Mots masques exclus.
// Pure (hors lecture de DB) : testee dans tests/nouveaux-modes.cases.js.
function rechercherVocab(requete, limite) {
  const brute = (requete || '').trim();
  if (!brute) return [];
  const francais = normaliserSens(brute);
  const kana = toHiragana(sansEspaces(/[a-z]/i.test(brute) ? finaliserKana(romajiVersHiragana(brute.toLowerCase()), false) : brute));
  const groupes = new Map((DB.kanjiGroups || []).map(g => [g.id, g]));
  const resultats = [];
  (DB.vocab || []).forEach(v => {
    if (estMotMasque(v.id)) return;
    const g = groupes.get(v.kanjiGroupId);
    if (!g) return;
    const lecture = toHiragana(sansEspaces(v.lecture));
    let pertinence = 0;
    if (v.mot === brute || lecture === kana || normaliserSens(v.sens) === francais) pertinence = 3;
    else if ((v.mot || '').includes(brute) || g.kanji === brute) pertinence = 2;
    else if ((kana && /[ぁ-ゖ]/.test(kana) && lecture.includes(kana)) || (francais.length >= 2 && normaliserSens(v.sens).includes(francais))) pertinence = 1;
    if (pertinence) resultats.push({ v, g, pertinence });
  });
  resultats.sort((a, b) => b.pertinence - a.pertinence);
  return resultats.slice(0, limite || 50);
}

function resultatsRechercheHtml(requete) {
  const res = rechercherVocab(requete, 50);
  if (!res.length) return '<div class="empty-state">Aucun mot trouvé dans le cursus.</div>';
  return `
    <table>
      <thead><tr><th>Mot</th><th>Lecture</th><th>Sens</th><th>Où</th></tr></thead>
      <tbody>
        ${res.map(({ v, g }) => {
          const sem = getSemester(g.semesterId);
          return `
          <tr>
            <td>${escapeHtml(v.mot)}</td>
            <td>${escapeHtml(v.lecture)}</td>
            <td>${escapeHtml(v.sens)}</td>
            <td><button class="lien-retour btn-aller-semaine" data-aller="${escapeHtml(g.semesterId)}|${g.week}">${escapeHtml(sem ? sem.label : g.semesterId)} — sem. ${g.week}</button></td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>`;
}

function renderVocab() {
  const semesters = DB.settings.semesters;
  if (!browsingWeek) browsingWeek = { semesterId: semesters[0].id, week: 1 };

  const selectHtml = semesters.map(sem => {
    const opts = [];
    for (let w = 1; w <= getMaxRelevantWeek(sem); w++) {
      opts.push(`<option value="${sem.id}|${w}" ${browsingWeek.semesterId === sem.id && browsingWeek.week === w ? 'selected' : ''}>${sem.label} — Semaine ${w}${w > sem.weeks ? ' (hors réglage)' : ''}</option>`);
    }
    return opts.join('');
  }).join('');

  const groups = getKanjiGroupsForWeek(browsingWeek.semesterId, browsingWeek.week);
  const browseHtml = groups.length === 0 ? '<div class="empty-state">Aucun vocabulaire importé pour cette semaine.</div>' :
    groups.map(g => {
      const vocabList = getVocabForGroup(g.id);
      const learnInfo = hasLearnInfo(g) ? `
          <div class="learn-readings">
            ${g.onyomi ? `<div class="learn-pill onyomi"><span>ON</span>${escapeHtml(g.onyomi)}</div>` : ''}
            ${g.kunyomi ? `<div class="learn-pill kunyomi"><span>KUN</span>${escapeHtml(g.kunyomi)}</div>` : ''}
            ${g.bushu ? `<div class="learn-pill bushu"><span>RADICAL</span>${escapeHtml(g.bushu)}</div>` : ''}
          </div>
          ${g.phrase ? `
            <div class="learn-section">
              <h4>Phrase d'exemple</h4>
              <p class="learn-phrase">${escapeHtml(g.phrase)}</p>
              ${g.traduction ? `<p class="learn-traduction">${escapeHtml(g.traduction)}</p>` : ''}
            </div>
          ` : ''}
          ${g.memo ? `
            <div class="learn-section">
              <h4>Mémo</h4>
              <p>${escapeHtml(g.memo)}</p>
            </div>
          ` : ''}
          ${g.attention ? `
            <div class="learn-section learn-attention">
              <h4>Attention</h4>
              <p>${escapeHtml(g.attention)}</p>
            </div>
          ` : ''}
        ` : '';
      return `
        <div class="kanji-block">
          <div class="kanji-block-head">
            <span class="kj">${escapeHtml(g.kanji)}</span>
            <strong>${escapeHtml(g.titre || '')}</strong>
            <button class="secondary small btn-voir-trace-groupe" data-kanji="${escapeHtml(g.kanji)}">Voir le tracé</button>
          </div>
          ${learnInfo}
          <table>
            <thead><tr><th>Mot</th><th>Lecture</th><th>Sens</th><th></th></tr></thead>
            <tbody>
              ${vocabList.map(v => `
                <tr>
                  <td>${escapeHtml(v.mot)}${registreBadge(v)} ${boutonAudio(String(v.lecture || v.mot).split(/\s*[\/,]\s*/)[0], 'Écouter')}</td>
                  <td>${escapeHtml(v.lecture)}</td>
                  <td>${escapeHtml(v.sens)}</td>
                  <td>${jishoLienHtml(v.mot)} <button class="secondary small btn-masquer-vocab" data-vocab="${v.id}" title="Masquer ce mot (reversible, voir Mots masques)">Masquer</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }).join('');

  $('#view-manage').innerHTML = `
    <h2>Vocabulaire</h2>
    <p style="font-size:13px; color:var(--muted); margin-top:-8px;">
      Les mots testés pendant les révisions, avec les fiches d'aide optionnelles (lectures, radical, phrase d'exemple, mémo, attention) pour étudier avant de te tester. Les fiches ne sont jamais utilisées pendant Réviser, qui reste un vrai test à l'aveugle. L'import de nouveaux mots et fiches se fait désormais depuis « Création ».
    </p>
    <div class="card">
      <div class="semestre-tete">
        <h3>Parcourir le vocabulaire et les fiches</h3>
        <button class="lien-retour" id="btnVoirMotsMasques">Mots masqués (${motsMasquesDetails().length})</button>
      </div>
      <input type="search" id="vocabRecherche" class="vocab-recherche" placeholder="Rechercher dans tout le cursus : kanji, lecture (kana ou romaji) ou mot en français" value="${escapeHtml(rechercheVocabTexte)}">
      <div id="vocabRechercheResultats">${rechercheVocabTexte.trim() ? resultatsRechercheHtml(rechercheVocabTexte) : ''}</div>
      <div id="vocabParcours" ${rechercheVocabTexte.trim() ? 'hidden' : ''}>
        <select id="browseWeekPicker" style="margin-bottom:14px;">${selectHtml}</select>
        ${browseHtml}
      </div>
    </div>
    ${modalMotsMasquesOuvert ? `
      <div class="modal-backdrop" id="modalMotsMasquesBackdrop">
        <div class="modal-box">
          <div class="modal-tete">
            <h3>Mots masqués</h3>
            <button class="modal-fermer" id="btnFermerModalMasques" title="Fermer" aria-label="Fermer">✕</button>
          </div>
          ${motsMasquesDetails().length === 0
            ? '<p style="color:var(--muted); font-size:13px;">Aucun mot masqué pour l\'instant.</p>'
            : `<table>
                <thead><tr><th>Mot</th><th>Lecture</th><th>Sens</th><th></th></tr></thead>
                <tbody>
                  ${motsMasquesDetails().map(v => `
                    <tr>
                      <td>${escapeHtml(v.mot)}${registreBadge(v)}</td>
                      <td>${escapeHtml(v.lecture)}</td>
                      <td>${escapeHtml(v.sens)}</td>
                      <td>${jishoLienHtml(v.mot)} <button class="secondary small btn-demasquer-vocab" data-vocab="${v.id}">Restaurer</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>`}
        </div>
      </div>
    ` : ''}
    ${htmlModalTraceKanji()}
  `;

  $('#browseWeekPicker').addEventListener('change', (e) => {
    const [sem, w] = e.target.value.split('|');
    browsingWeek = { semesterId: sem, week: parseInt(w, 10) };
    renderVocab();
  });

  // Recherche : seuls les resultats sont redessines a la frappe (redessiner
  // toute la vue ferait perdre le focus du champ).
  const brancherResultats = () => {
    $$('.btn-aller-semaine').forEach(b => {
      b.addEventListener('click', () => {
        const [sem, w] = b.dataset.aller.split('|');
        browsingWeek = { semesterId: sem, week: parseInt(w, 10) };
        rechercheVocabTexte = '';
        renderVocab();
      });
    });
  };
  const champRecherche = $('#vocabRecherche');
  champRecherche.addEventListener('input', () => {
    rechercheVocabTexte = champRecherche.value;
    const actif = !!rechercheVocabTexte.trim();
    $('#vocabRechercheResultats').innerHTML = actif ? resultatsRechercheHtml(rechercheVocabTexte) : '';
    $('#vocabParcours').hidden = actif;
    brancherResultats();
  });
  brancherResultats();

  $$('.btn-voir-trace-groupe').forEach(btn => {
    btn.addEventListener('click', () => {
      modalTraceKanji = btn.dataset.kanji;
      modalTraceListe = groups.map(g => g.kanji);
      renderVocab();
    });
  });
  wireModalTraceKanji(renderVocab);
  $$('.btn-masquer-vocab').forEach(btn => {
    btn.addEventListener('click', async () => {
      await masquerMot(btn.dataset.vocab);
      showToast('Mot masqué — récupérable depuis « Mots masqués »');
      renderVocab();
    });
  });

  const btnVoirMasques = $('#btnVoirMotsMasques');
  if (btnVoirMasques) btnVoirMasques.addEventListener('click', () => { modalMotsMasquesOuvert = true; renderVocab(); });

  if (modalMotsMasquesOuvert) {
    const fermerModalMasques = () => { modalMotsMasquesOuvert = false; renderVocab(); };
    $('#btnFermerModalMasques').addEventListener('click', fermerModalMasques);
    $('#modalMotsMasquesBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modalMotsMasquesBackdrop') fermerModalMasques();
    });
    $$('.btn-demasquer-vocab').forEach(btn => {
      btn.addEventListener('click', async () => {
        await demasquerMot(btn.dataset.vocab);
        showToast('Mot restauré');
        renderVocab();
      });
    });
  }
}

function renderImportPreview() {
  const box = $('#importPreviewBox');
  const btnCommit = $('#btnCommitImport');
  if (!importPreview) { box.innerHTML = ''; return; }
  const { rows, errors } = importPreview;
  box.innerHTML = `
    <div style="margin-top:12px; font-size:13px;">
      <strong>${rows.length}</strong> mot(s) prêt(s) à importer.
      ${errors.length ? `<span style="color:var(--bad);"> ${errors.length} ligne(s) ignorée(s).</span>` : ''}
    </div>
    ${errors.length ? `<ul style="color:var(--bad); font-size:12px;">${errors.map(e => `<li>${escapeHtml(e)}</li>`).join('')}</ul>` : ''}
    ${rows.length ? `<table style="margin-top:8px;"><thead><tr><th>Sem.</th><th>Sem</th><th>Kanji</th><th>Mot</th><th>Lecture</th><th>Sens</th></tr></thead>
      <tbody>${rows.slice(0, 12).map(r => `<tr><td>${r.semesterId.toUpperCase()}</td><td>${r.week}</td><td>${escapeHtml(r.kanji)}</td><td>${escapeHtml(r.mot)}</td><td>${escapeHtml(r.lecture)}</td><td>${escapeHtml(r.sens)}</td></tr>`).join('')}</tbody></table>
      ${rows.length > 12 ? `<div style="font-size:12px; color:var(--muted);">... et ${rows.length - 12} de plus.</div>` : ''}` : ''}
  `;
  btnCommit.disabled = rows.length === 0;
}

// ============================================================
// Fiches (anciennement onglet "Apprendre") : infos annexes par kanji
// (onyomi/kunyomi, radical, exemple, mémo, attention) — jamais utilisées
// pendant Réviser, affichées dans l'onglet Vocabulaire pour étudier avant
// de se tester.
// ============================================================

function renderLearnImportPreview() {
  const box = $('#learnImportPreviewBox');
  const btnCommit = $('#btnCommitLearnImport');
  if (!learnImportPreview) { box.innerHTML = ''; return; }
  const { rows, errors } = learnImportPreview;
  box.innerHTML = `
    <div style="margin-top:12px; font-size:13px;">
      <strong>${rows.length}</strong> fiche(s) prête(s) à importer.
      ${errors.length ? `<span style="color:var(--bad);"> ${errors.length} ligne(s) ignorée(s).</span>` : ''}
    </div>
    ${errors.length ? `<ul style="color:var(--bad); font-size:12px;">${errors.map(e => `<li>${escapeHtml(e)}</li>`).join('')}</ul>` : ''}
    ${rows.length ? `<table style="margin-top:8px;"><thead><tr><th>Sem.</th><th>Sem</th><th>Kanji</th><th>Onyomi</th><th>Kunyomi</th></tr></thead>
      <tbody>${rows.slice(0, 12).map(r => `<tr><td>${r.semesterId.toUpperCase()}</td><td>${r.week}</td><td>${escapeHtml(r.kanji)}</td><td>${escapeHtml(r.onyomi)}</td><td>${escapeHtml(r.kunyomi)}</td></tr>`).join('')}</tbody></table>
      ${rows.length > 12 ? `<div style="font-size:12px; color:var(--muted);">... et ${rows.length - 12} de plus.</div>` : ''}` : ''}
  `;
  btnCommit.disabled = rows.length === 0;
}

// ============================================================
// Révision : quiz à saisie libre
// ============================================================
function startQuiz(semesterId, week, forceRestart, verbeFilter) {
  const filtre = verbeFilter || 'tous';
  const vocabList = filtrerVocabParVerbe(getVocabForWeek(semesterId, week), filtre);
  const saved = forceRestart ? null : getValidInProgress(semesterId, week);
  if (saved) {
    // Reprend exactement là où la session s'était arrêtée (même ordre de
    // mots, mêmes points déjà acquis).
    quizSession = {
      semesterId, week,
      queue: saved.queue,
      index: saved.index,
      submitted: false,
      lastAnswer: '',
      lastResult: null,
      warning: null,
      hardcore: saved.hardcore,
      verbeFilter: saved.verbeFilter || 'tous',
      nonClasse: !!saved.nonClasse,
      usedSpectral: false, // reprise = nouveau mot en cours, pas encore de calque fantôme utilisé
      answers: saved.answers.slice(),
      totals: { ...saved.totals }
    };
    return;
  }
  clearInProgress(semesterId, week);
  quizSession = {
    semesterId, week,
    queue: shuffle(vocabList.map(v => v.id)),
    index: 0,
    submitted: false,
    lastAnswer: '',
    lastResult: null,
    warning: null, // message affiché si la saisie contient du kanji au lieu de la lecture (voir containsKanji)
    hardcore: !!DB.settings.hardcoreMode, // figé au démarrage : changer le réglage en cours de session ne la perturbe pas
    verbeFilter: filtre, // filtre "avec/sans verbe de base" actif au démarrage (09/09/2026) — figé pour la reprise
    usedSpectral: false, // vrai si le calque fantôme (mode spectral) a été utilisé sur le mot en cours -> annule ses points
    answers: [], // récap complet, rempli au fil de la session, affiché à la fin en mode hardcore
    totals: { points: 0, maxPoints: vocabList.length * DB.settings.pointsPerWord, startedAt: Date.now() }
  };
}

// ---------- Revision aleatoire : demarrage et reprise ----------
// mode : 'vocab' | 'traduction' | 'double' | 'ecriture' ; cles : ['semestre|semaine', ...] ; nombre : questions voulues.
function startAleatoire(mode, cles, nombre) {
  const pool = poolAleatoire(cles);
  const n = Math.max(1, Math.min(Number(nombre) || pool.length, pool.length));
  const queue = shuffle(pool).slice(0, n);
  // Une seule revision aleatoire en cours a la fois, tous modes confondus.
  clearInProgress(ALEATOIRE_ID, 0); clearTraductionInProgress(ALEATOIRE_ID, 0); clearDoubleInProgress(ALEATOIRE_ID, 0);
  if (mode === 'traduction') startTraductionQuiz(ALEATOIRE_ID, 0, true, 'tous');
  else if (mode === 'double') startDoubleQuiz(ALEATOIRE_ID, 0, true, 'tous');
  else if (mode === 'ecriture') startEcritureQuiz(ALEATOIRE_ID, 0, 'tous');
  else startQuiz(ALEATOIRE_ID, 0, true, 'tous');
  quizSession.queue = queue;
  if (quizSession.totals) quizSession.totals.maxPoints = queue.length * DB.settings.pointsPerWord;
  quizSession.nonClasse = true;
  quizSession.aleatoire = { mode: mode || 'vocab', cles: (cles || []).slice(), nombre: Number(nombre) || n, label: libelleSelectionAleatoire(cles) };
  DB.aleatoireEnCours = mode === 'ecriture' ? null : quizSession.aleatoire;
  persist();
}
function repriseAleatoire() {
  const m = DB.aleatoireEnCours;
  if (!m) return null;
  const saved = m.mode === 'traduction' ? getValidTraductionInProgress(ALEATOIRE_ID, 0)
    : m.mode === 'double' ? getValidDoubleInProgress(ALEATOIRE_ID, 0) : getValidInProgress(ALEATOIRE_ID, 0);
  return saved ? { meta: m, saved } : null;
}
function reprendreAleatoire() {
  const r = repriseAleatoire();
  if (!r) return false;
  if (r.meta.mode === 'traduction') startTraductionQuiz(ALEATOIRE_ID, 0, false);
  else if (r.meta.mode === 'double') startDoubleQuiz(ALEATOIRE_ID, 0, false);
  else startQuiz(ALEATOIRE_ID, 0, false);
  quizSession.nonClasse = true;
  quizSession.aleatoire = r.meta;
  return true;
}
const LIBELLES_MODES_ALEATOIRE = { vocab: 'Vocabulaire', traduction: 'Traduction', double: 'Double réponse', ecriture: 'Écriture' };

// ---------- Modale de trace des traits (tache #13, rang 4) ----------
// Ouvrable depuis "Kanji seul" (revele) et depuis Vocabulaire (fiche kanji).
// Un seul jeu de fonctions partage par les deux vues : modalTraceKanji
// (variable globale, voir haut de fichier) contient soit null (fermee)
// soit la chaine kanjiGroup.kanji d'origine (peut contenir plusieurs
// caracteres, voir caracteresKanjiDistincts ci-dessus).

function construireSvgTraceKanji(paths, idSvg) {
  // viewBox 0 0 109 109 : convention fixe de KanjiVG, reprise telle quelle.
  // Calque "squelette" (tous les traits, tres pale) en dessous : garde le
  // caractere entier visible pendant que les traits s'animent un par un
  // par dessus, plutot que de partir d'un cadre vide.
  const squelette = paths.map(d => `<path d="${d}" class="trait-squelette"/>`).join('');
  const traits = paths.map((d, i) => `<path d="${d}" class="trait-kanji" data-ordre="${i + 1}"/>`).join('');
  // Numero au point de depart de chaque trait (premiere paire de
  // coordonnees du "d", juste apres le M) : aide a suivre l'ordre sans
  // devoir deviner quel trait vient de s'animer.
  const numeros = paths.map((d, i) => {
    const m = /^M\s*(-?[\d.]+)[,\s]+(-?[\d.]+)/.exec(d);
    if (!m) return '';
    return `<text x="${parseFloat(m[1]) - 3}" y="${parseFloat(m[2]) - 3}" class="numero-trait">${i + 1}</text>`;
  }).join('');
  return `<svg id="${idSvg}" viewBox="0 0 109 109" class="svg-trace-kanji">${squelette}${traits}${numeros}</svg>`;
}

function animerTraceKanji(svgEl) {
  const traits = $$('.trait-kanji', svgEl);
  const DUREE_PAR_TRAIT_MS = 380;
  // Laisse le kanji complet visible un instant avant de relancer la boucle
  // (demande de Paul, 28/09/2026 : "les animations de tracé doivent être
  // répétées à l'infini") -- sans cette pause, l'oeil n'a pas le temps de
  // voir le caractere entier avant que tout reparte de zero.
  const PAUSE_AVANT_REPRISE_MS = 900;
  // Un appel repart toujours de zero (ex. bouton "Rejouer") : on annule
  // d'abord toute boucle deja programmee pour ce SVG, sinon deux boucles
  // tourneraient en parallele sur les memes traits.
  if (svgEl._kvtBoucleTraceId) {
    clearTimeout(svgEl._kvtBoucleTraceId);
    svgEl._kvtBoucleTraceId = null;
  }
  // Respecte la preference systeme reduced-motion (meme principe que les
  // autres @media (prefers-reduced-motion: reduce) du CSS) : le kanji
  // s'affiche direct, trait complet, sans animation ni boucle.
  const reduitMouvement = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduitMouvement) {
    traits.forEach(path => {
      path.style.transition = 'none';
      path.style.strokeDasharray = '';
      path.style.strokeDashoffset = '0';
    });
    return;
  }
  traits.forEach((path, i) => {
    const longueur = path.getTotalLength();
    path.style.transition = 'none';
    path.style.strokeDasharray = String(longueur);
    path.style.strokeDashoffset = String(longueur);
    // Force le reflow pour que le navigateur applique bien l'etat "cache"
    // AVANT qu'on programme la transition -- sinon les traits ulterieurs
    // (delai > 0) sautent directement a l'etat final sans s'animer.
    void path.getBoundingClientRect();
    path.style.transition = `stroke-dashoffset ${DUREE_PAR_TRAIT_MS}ms ease-in-out ${i * DUREE_PAR_TRAIT_MS}ms`;
    path.style.strokeDashoffset = '0';
  });
  // Boucle infinie tant que le SVG reste dans la page : isConnected coupe
  // proprement la boucle des que la modale se ferme ou que la vue change
  // (innerHTML remplace), sans avoir a intercepter chaque endroit qui
  // pourrait faire disparaitre cet element.
  const dureeTotale = traits.length * DUREE_PAR_TRAIT_MS + PAUSE_AVANT_REPRISE_MS;
  svgEl._kvtBoucleTraceId = setTimeout(() => {
    if (svgEl.isConnected) animerTraceKanji(svgEl);
  }, dureeTotale);
}

// Fleches precedent/suivant dans la modale de trace (demande de Paul,
// 03/10/2026) : on trace les kanji d'une semaine un par un, dans l'ordre,
// donc on passe au kanji suivant sans fermer la modale. Seulement quand la
// modale vient de la page Vocabulaire (modalTraceListe renseignee).
function htmlNavTraceKanji() {
  if (!modalTraceListe || modalTraceListe.length < 2) return '';
  const i = modalTraceListe.indexOf(modalTraceKanji);
  if (i < 0) return '';
  const avant = i > 0, apres = i < modalTraceListe.length - 1;
  return `
    <div class="trace-nav">
      <button class="secondary trace-nav-btn" id="btnTracePrec" aria-label="Kanji precedent" title="Kanji precedent (fleche gauche)" ${avant ? '' : 'disabled'}>←</button>
      <span class="trace-nav-pos">${i + 1} / ${modalTraceListe.length}</span>
      <button class="secondary trace-nav-btn" id="btnTraceSuiv" aria-label="Kanji suivant" title="Kanji suivant (fleche droite)" ${apres ? '' : 'disabled'}>→</button>
    </div>
  `;
}

// Passe au kanji voisin de la semaine (delta = -1 ou +1) ; sans effet aux extremites.
function traceKanjiVoisin(delta) {
  if (!modalTraceKanji || !modalTraceListe) return false;
  const i = modalTraceListe.indexOf(modalTraceKanji);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= modalTraceListe.length) return false;
  modalTraceKanji = modalTraceListe[j];
  return true;
}

function htmlModalTraceKanji() {
  if (!modalTraceKanji) return '';
  const caracteres = caracteresKanjiDistincts(modalTraceKanji);
  const blocs = caracteres.map((kanji, i) => {
    const paths = tracesDisponibles(kanji);
    if (!paths) {
      return `
        <div class="trace-bloc">
          <div class="trace-bloc-titre">${escapeHtml(kanji)}</div>
          <p style="color:var(--muted); font-size:13px;">Trace indisponible pour ce caractere.</p>
        </div>
      `;
    }
    return `
      <div class="trace-bloc">
        <div class="trace-bloc-titre">${escapeHtml(kanji)}</div>
        <div class="trace-svg-wrap">${construireSvgTraceKanji(paths, `svgTraceKanji-${i}`)}</div>
        <button class="secondary small btn-rejouer-trace" data-svg="svgTraceKanji-${i}">Rejouer le trace</button>
      </div>
    `;
  }).join('');
  return `
    <div class="modal-backdrop" id="modalTraceKanjiBackdrop">
      <div class="modal-box modal-box--trace">
        <div class="modal-tete">
          <h3>Trace des traits</h3>
          <button class="modal-fermer" id="btnFermerModalTrace" title="Fermer" aria-label="Fermer">✕</button>
        </div>
        <div class="trace-blocs">${blocs}</div>
        ${htmlNavTraceKanji()}
        <p class="trace-attribution">Traces : projet <a href="https://kanjivg.tagaini.net" target="_blank" rel="noopener">KanjiVG</a> (CC BY-SA 3.0).</p>
      </div>
    </div>
  `;
}

// Version incrustee du trace anime (sans modale, sans bouton) : pensee
// pour un affichage direct des que la reponse est revelee (demande de
// Paul, 28/09/2026 : "les kanji affiches a la reponse doivent etre
// affiches directement en trace"). Meme rendu que htmlModalTraceKanji()
// (construireSvgTraceKanji + caracteresKanjiDistincts), mais sans le cadre
// modal -- et silencieuse (chaine vide) si aucun trace n'est disponible
// pour aucun caractere du mot, plutot que d'afficher un cadre vide.
function htmlTraceInline(mot, prefixeId) {
  const caracteres = caracteresKanjiDistincts(mot);
  const blocs = caracteres.map((kanji, i) => {
    const paths = tracesDisponibles(kanji);
    if (!paths) return '';
    return `<div class="trace-svg-wrap">${construireSvgTraceKanji(paths, `${prefixeId}-${i}`)}</div>`;
  }).filter(Boolean).join('');
  if (!blocs) return '';
  return `<div class="trace-blocs trace-blocs--inline">${blocs}</div>`;
}

// A appeler juste apres avoir pose le HTML de htmlTraceInline() dans le
// DOM : demarre (ou relance) la boucle d'animation de chaque SVG incruste
// portant ce prefixe d'id.
function animerTracesInline(prefixeId) {
  $$(`svg[id^="${prefixeId}-"]`).forEach(svg => animerTraceKanji(svg));
}

// rerender : fonction de la vue APPELANTE a relancer apres fermeture --
// ce modal s'ouvre depuis plusieurs vues (Kanji seul, Vocabulaire), donc
// pas de vue "propriétaire" fixe a rappeler en dur (contrairement aux
// autres modales du fichier qui n'ont qu'un seul point d'ouverture).
let _kvtTraceToucheHandler = null;
function wireModalTraceKanji(rerender) {
  if (_kvtTraceToucheHandler) {
    document.removeEventListener('keydown', _kvtTraceToucheHandler);
    _kvtTraceToucheHandler = null;
  }
  if (!modalTraceKanji) return;
  const fermer = () => { modalTraceKanji = null; modalTraceListe = null; rerender(); };
  const voisin = (delta) => { if (traceKanjiVoisin(delta)) rerender(); };
  const btnPrec = $('#btnTracePrec'), btnSuiv = $('#btnTraceSuiv');
  if (btnPrec) btnPrec.addEventListener('click', () => voisin(-1));
  if (btnSuiv) btnSuiv.addEventListener('click', () => voisin(1));
  if (modalTraceListe) {
    _kvtTraceToucheHandler = (e) => {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); voisin(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); voisin(1); }
      else if (e.key === 'Escape') { fermer(); }
    };
    document.addEventListener('keydown', _kvtTraceToucheHandler);
  }
  const backdrop = $('#modalTraceKanjiBackdrop');
  if (backdrop) {
    $('#btnFermerModalTrace').addEventListener('click', fermer);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) fermer(); });
  }
  $$('.svg-trace-kanji').forEach(svg => animerTraceKanji(svg));
  $$('.btn-rejouer-trace').forEach(btn => {
    btn.addEventListener('click', () => {
      const svg = document.getElementById(btn.dataset.svg);
      if (svg) animerTraceKanji(svg);
    });
  });
}

// Case de dessin du mode Ecriture (debut du point 2 du backlog envoye par
// Paul le 28/09/2026 : "possibilite d'ecrire le kanji dans une case...  a
// la souris, au doigt sur telephone, au stylet sur iPad"). Pointer Events
// couvre les trois entrees avec une seule API, pas besoin de brancher
// mouse/touch separement.
function activerDessinCanvas(canvas, session) {
  const ctx = canvas.getContext('2d');
  ctx.lineWidth = Math.max(4, canvas.width / 50);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#1a1a1a';
  let enTrain = false;
  let dernierX = 0;
  let dernierY = 0;

  function position(e) {
    const rect = canvas.getBoundingClientRect();
    const echelleX = canvas.width / rect.width;
    const echelleY = canvas.height / rect.height;
    return { x: (e.clientX - rect.left) * echelleX, y: (e.clientY - rect.top) * echelleY };
  }
  let milieuX = 0;
  let milieuY = 0;
  function debuter(e) {
    e.preventDefault();
    // Rejet de la paume : des qu'un stylet a ete vu, les contacts au doigt
    // sont ignores (le poignet qui touche l'ecran ne trace plus rien).
    if (e.pointerType === 'pen') session.stylet = true;
    if (session.stylet && e.pointerType === 'touch') return;
    // setPointerCapture : le pointerup arrive sur CE canvas meme si le
    // geste se termine hors de ses limites (facile en tracant vite pres du
    // bord) -- sinon le trait resterait "colle" en mode dessin.
    canvas.setPointerCapture(e.pointerId);
    enTrain = true;
    const p = position(e);
    dernierX = p.x; dernierY = p.y;
    milieuX = p.x; milieuY = p.y;
    // Point simple des le contact (avant tout glisse) : sinon un tap sans
    // glisser ne laisserait aucune trace, contrairement a un vrai crayon.
    ctx.beginPath();
    ctx.arc(p.x, p.y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fill();
  }
  function tracer(e) {
    if (!enTrain) return;
    e.preventDefault();
    const p = position(e);
    ctx.beginPath();
    if (session.lissage) {
      // Lissage : courbe passant par les milieux des segments successifs.
      const mx = (dernierX + p.x) / 2, my = (dernierY + p.y) / 2;
      ctx.moveTo(milieuX, milieuY);
      ctx.quadraticCurveTo(dernierX, dernierY, mx, my);
      milieuX = mx; milieuY = my;
    } else {
      ctx.moveTo(dernierX, dernierY);
      ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    dernierX = p.x; dernierY = p.y;
  }
  function terminer() {
    if (!enTrain) return;
    enTrain = false;
    if (session.lissage) { ctx.beginPath(); ctx.moveTo(milieuX, milieuY); ctx.lineTo(dernierX, dernierY); ctx.stroke(); }
    // Sauvegarde a la fin de chaque trait plutot qu'une seule fois a la
    // fin : reveler/mot suivant peuvent arriver a tout moment, on ne veut
    // jamais perdre un trait deja fini.
    session.dessinDataUrl = canvas.toDataURL();
  }

  canvas.addEventListener('pointerdown', debuter);
  canvas.addEventListener('pointermove', tracer);
  canvas.addEventListener('pointerup', terminer);
  canvas.addEventListener('pointercancel', terminer);
}

// Vue "Kanji seul" : séparée de renderReview() par choix (aucune branche
// supplémentaire ajoutée au quiz vocabulaire déjà testé), même esprit
// (saisie libre, correction par similarité, historique séparé).
function renderKanjiQuizView(container) {
  // Session terminée
  if (quizSession.index >= quizSession.queue.length) {
    const { points, maxPoints } = quizSession.totals;
    const dureeMs = dureeSessionMs(quizSession.totals);
    const pct = maxPoints > 0
      // Bug #19 (22/09/2026) : un score presque parfait (ex. 569/570)
      // arrondissait a 100%, ce qui donnait un faux sentiment de sans-faute.
      // 100% est reserve au score reellement parfait ; sinon on plafonne a 99%
      // meme si l'''arrondi mathematique donnerait 100.
      ? calculerPct(points, maxPoints)
      : 0;
    const prevEntry = getKanjiScoreEntry(quizSession.semesterId, quizSession.week);
    const prevBest = prevEntry ? prevEntry.best.pct : null;
    const improved = prevBest === null || pct > prevBest;
    if (typeof celebrerProgressionSiBesoin === 'function') setTimeout(celebrerProgressionSiBesoin, 300);
    recordKanjiSessionResult(quizSession.semesterId, quizSession.week, points, maxPoints, pct, dureeMs);
    if (window.kvtHistorique && !quizSession.historiqueNote) { quizSession.historiqueNote = true; window.kvtHistorique.enregistrerHistoriqueSession(DB, quizSession, 'kanji', { pct, points, maxPoints, dureeMs, difficulte: difficulteDeSession(quizSession) }); }
    clearKanjiInProgress(quizSession.semesterId, quizSession.week);
    persist();
    // Classement de classe, mode 'kanji' (rang 5, #16) : meme principe que
    // le mode Vocabulaire de base -- toujours le record, jamais chaque
    // tentative.
    if (typeof window.kvtPushScore === 'function') {
      pousserMeilleurScore(getKanjiScoreEntry(quizSession.semesterId, quizSession.week), quizSession.semesterId, quizSession.week, 'kanji');
    }    // Synchronise aussi l'instantane du graphique hexagonal (deplace vers
    // le Profil public, demande de Paul le 23/09/2026) : ce mode vient de
    // faire bouger au moins un des 6 axes, autant le repousser tout de
    // suite plutot que d'attendre une visite sur son propre profil.
    if (typeof window.kvtPushHexagoneStats === 'function' && typeof getHexagoneStats === 'function') {
      window.kvtPushHexagoneStats(getHexagoneStats());
    }
    if (typeof kvtSnapshotHistorique === 'function') kvtSnapshotHistorique();
    const semLabel = getSemester(quizSession.semesterId).label;
    const etat = pct >= 100 ? 'perfect' : (pct >= 70 ? 'good' : 'low');
    const badge = sessionNonClassee() ? htmlBadgeNonClasse() : improved
      ? `<div class="kvt-result__badge">Record — nouveau meilleur score</div>`
      : (prevBest !== null ? `<div class="kvt-result__badge">Meilleur score : ${formatPct(prevBest)}</div>` : '');
    container.innerHTML = `
      <h2>Kanji seul — ${escapeHtml(titreSemaineSession(quizSession))}</h2>
      <div class="kvt-result kvt-result--${etat}">
        ${badge}
        <div class="kvt-result__pct">${formatPct(pct)}</div>
        <div class="kvt-result__points">${points} / ${maxPoints} points</div>
        ${htmlExtrasResultat(quizSession, getKanjiScoreEntry(quizSession.semesterId, quizSession.week))}
        ${dureeMs !== null ? `<div class="kvt-result__duree">Termine en ${formatDuree(dureeMs)}</div>` : ''}
        ${htmlBoutonSemaineSuivante(quizSession)}
        ${htmlBoutonRecommencerFin()}
        <button class="kvt-result__btn" type="button" id="btnBackKanjiReview">Retour au tableau de bord</button>
      </div>
      ${htmlRecapReponses(quizSession)}
    `;
    if (typeof ajouterClassementResultat === 'function') ajouterClassementResultat(container, 'kanji', quizSession.semesterId, quizSession.week);
    $('#btnBackKanjiReview').addEventListener('click', () => {
      quizSession = null;
      switchView('dashboard');
    });
    brancherRecommencerFin();
    brancherSemaineSuivante('kanji', quizSession);
    return;
  }

  const item = quizSession.queue[quizSession.index];
  const g = getKanjiGroup(item.groupId);
  const blocLectures = item.type === 'onyomi' ? g.onyomi : g.kunyomi;
  const progressPct = Math.round((quizSession.index / quizSession.queue.length) * 100);
  const labelType = item.type === 'onyomi' ? 'Onyomi (lecture chinoise, katakana)' : 'Kunyomi (lecture japonaise, hiragana)';

  container.innerHTML = `
    <h2>Kanji seul — ${escapeHtml(titreSemaineSession(quizSession))}</h2>
    <div class="flashcard-wrap">
      <div class="session-progress">
        <div style="font-size:12px; color:var(--muted);">${quizSession.index + 1} / ${quizSession.queue.length}</div>
        <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
      </div>
      <div class="flashcard">
        <div class="front-word">${escapeHtml(g.kanji)}</div>
        <div class="hint">${labelType}${g.titre ? ' · ' + escapeHtml(g.titre) : ''}</div>
        ${!quizSession.submitted ? `
          ${quizSession.warning ? `<div class="quiz-feedback bad" style="margin-top:12px;">${escapeHtml(quizSession.warning)}${htmlBoutonPasser()}</div>` : ''}
          <div class="answer-input-wrap">
            <input id="answerInputKanji" type="text" placeholder="${item.type === 'onyomi' ? 'Écris une lecture onyomi (katakana)' : 'Écris une lecture kunyomi (hiragana)'}" style="margin-top:16px; width:280px; text-align:center; font-size:18px;"/>
          </div>
        ` : `
          <div class="back-reading">${escapeHtml(blocLectures)}</div>
          <div class="quiz-feedback ${quizSession.lastResult.pct >= 0.99 ? 'good' : (quizSession.lastResult.pct >= 0.6 ? 'mid' : 'bad')}">
            Ta réponse : "${escapeHtml(quizSession.lastAnswer) || '(vide)'}" — ${quizSession.lastResult.points}/${DB.settings.pointsPerWord} points
          </div>
          <button class="secondary small" id="btnVoirTraceKanji" style="margin-top:10px;">Voir le tracé des traits</button>
        `}
      </div>
      ${!quizSession.submitted ? `
        <button class="primary" id="btnSubmitKanji" style="margin-top:18px;">Valider</button>
      ` : `
        <button class="primary" id="btnNextKanji" style="margin-top:18px;">Suivant</button>
      `}
      <div class="quiz-actions-bas"><button class="secondary btn-recommencer-session" type="button">Recommencer</button><button class="secondary" id="btnQuitKanjiQuiz">Quitter la session</button></div>
    </div>
    ${htmlModalTraceKanji()}
  `;

  if (!quizSession.submitted) {
    const input = $('#answerInputKanji');
    input.focus();
    activerSaisieKanaDirecte(input, item.type === 'onyomi');
    const submit = (passer) => {
      const val = finaliserKana(input.value, item.type === 'onyomi');
      if (passer !== true) { const refus = verifierSaisieJp(val);
        if (refus) { quizSession.warning = refus; renderReview(); return; } }
      quizSession.warning = null;
      const result = scoreLectureKanji(val, blocLectures);
      quizSession.submitted = true;
      quizSession.lastAnswer = val;
      quizSession.lastResult = result;
      quizSession.totals.points += result.points;
      noterActivite(quizSession.totals);
      quizSession.answers.push({ kanji: g.kanji, type: item.type, userAnswer: val, points: result.points, pct: result.pct });
      saveKanjiInProgress();
      renderReview();
    };
    $('#btnSubmitKanji').addEventListener('click', () => submit());
    brancherBoutonPasser(submit);
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.isComposing || e.keyCode === 229) return;
      submit();
    });
  } else {
    const nextBtn = $('#btnNextKanji');
    // Le focus est différé d'un tick (09/09/2026) : sans ça, le relâchement
    // (keyup) du même Entrée qui vient de valider la réponse arrivait sur
    // ce bouton fraîchement focus et le cliquait aussitôt -- la réponse
    // n'était jamais vue, on sautait direct au mot suivant. Il faut un
    // DEUXIÈME appui, séparé, pour avancer.
    setTimeout(() => nextBtn.focus(), 0);
    nextBtn.addEventListener('click', () => {
      quizSession.index++;
      quizSession.submitted = false;
      quizSession.warning = null;
      renderReview();
    });
  }

  $('#btnQuitKanjiQuiz').addEventListener('click', () => {
    quizSession = null;
    switchView('dashboard'); // retour au tableau (demande de Paul 17/10/2026)
  });

  const btnVoirTrace = $('#btnVoirTraceKanji');
  if (btnVoirTrace) {
    btnVoirTrace.addEventListener('click', () => {
      modalTraceKanji = g.kanji;
      modalTraceListe = null;
      renderReview();
    });
  }
  wireModalTraceKanji(renderReview);
}

// ---------- Mode "Kana" (hiragana/katakana -> romaji, 09/09/2026) ----------
// Table de référence standard (gojūon + dakuten/handakuten + yōon), à part
// des semestres JLPT/cursus comme demandé — contenu fixe, jamais édité par
// l'utilisateur. La katakana est dérivée de la hiragana par décalage de
// codepoint Unicode (+0x60, constant sur tout ce bloc), vérifié en tests.
const KANA_GROUPS = [{id:'g1',label:'Voyelles, KA, SA'},{id:'g2',label:'TA, NA, HA'},{id:'g3',label:'MA, YA, RA, WA + N'},{id:'g4',label:'Sons voisés (GA/ZA/DA/BA/PA)'},{id:'g5',label:'Sons combinés (KYA, SHA, CHA...)'}];
const KANA_HIRAGANA = [{char:'あ',romaji:'a',groupId:'g1'},{char:'い',romaji:'i',groupId:'g1'},{char:'う',romaji:'u',groupId:'g1'},{char:'え',romaji:'e',groupId:'g1'},{char:'お',romaji:'o',groupId:'g1'},{char:'か',romaji:'ka',groupId:'g1'},{char:'き',romaji:'ki',groupId:'g1'},{char:'く',romaji:'ku',groupId:'g1'},{char:'け',romaji:'ke',groupId:'g1'},{char:'こ',romaji:'ko',groupId:'g1'},{char:'さ',romaji:'sa',groupId:'g1'},{char:'し',romaji:'shi',groupId:'g1'},{char:'す',romaji:'su',groupId:'g1'},{char:'せ',romaji:'se',groupId:'g1'},{char:'そ',romaji:'so',groupId:'g1'},{char:'た',romaji:'ta',groupId:'g2'},{char:'ち',romaji:'chi',groupId:'g2'},{char:'つ',romaji:'tsu',groupId:'g2'},{char:'て',romaji:'te',groupId:'g2'},{char:'と',romaji:'to',groupId:'g2'},{char:'な',romaji:'na',groupId:'g2'},{char:'に',romaji:'ni',groupId:'g2'},{char:'ぬ',romaji:'nu',groupId:'g2'},{char:'ね',romaji:'ne',groupId:'g2'},{char:'の',romaji:'no',groupId:'g2'},{char:'は',romaji:'ha',groupId:'g2'},{char:'ひ',romaji:'hi',groupId:'g2'},{char:'ふ',romaji:'fu',groupId:'g2'},{char:'へ',romaji:'he',groupId:'g2'},{char:'ほ',romaji:'ho',groupId:'g2'},{char:'ま',romaji:'ma',groupId:'g3'},{char:'み',romaji:'mi',groupId:'g3'},{char:'む',romaji:'mu',groupId:'g3'},{char:'め',romaji:'me',groupId:'g3'},{char:'も',romaji:'mo',groupId:'g3'},{char:'や',romaji:'ya',groupId:'g3'},{char:'ゆ',romaji:'yu',groupId:'g3'},{char:'よ',romaji:'yo',groupId:'g3'},{char:'ら',romaji:'ra',groupId:'g3'},{char:'り',romaji:'ri',groupId:'g3'},{char:'る',romaji:'ru',groupId:'g3'},{char:'れ',romaji:'re',groupId:'g3'},{char:'ろ',romaji:'ro',groupId:'g3'},{char:'わ',romaji:'wa',groupId:'g3'},{char:'を',romaji:'wo',groupId:'g3'},{char:'ん',romaji:'n',groupId:'g3'},{char:'が',romaji:'ga',groupId:'g4'},{char:'ぎ',romaji:'gi',groupId:'g4'},{char:'ぐ',romaji:'gu',groupId:'g4'},{char:'げ',romaji:'ge',groupId:'g4'},{char:'ご',romaji:'go',groupId:'g4'},{char:'ざ',romaji:'za',groupId:'g4'},{char:'じ',romaji:'ji',groupId:'g4'},{char:'ず',romaji:'zu',groupId:'g4'},{char:'ぜ',romaji:'ze',groupId:'g4'},{char:'ぞ',romaji:'zo',groupId:'g4'},{char:'だ',romaji:'da',groupId:'g4'},{char:'ぢ',romaji:'ji',groupId:'g4'},{char:'づ',romaji:'zu',groupId:'g4'},{char:'で',romaji:'de',groupId:'g4'},{char:'ど',romaji:'do',groupId:'g4'},{char:'ば',romaji:'ba',groupId:'g4'},{char:'び',romaji:'bi',groupId:'g4'},{char:'ぶ',romaji:'bu',groupId:'g4'},{char:'べ',romaji:'be',groupId:'g4'},{char:'ぼ',romaji:'bo',groupId:'g4'},{char:'ぱ',romaji:'pa',groupId:'g4'},{char:'ぴ',romaji:'pi',groupId:'g4'},{char:'ぷ',romaji:'pu',groupId:'g4'},{char:'ぺ',romaji:'pe',groupId:'g4'},{char:'ぽ',romaji:'po',groupId:'g4'},{char:'きゃ',romaji:'kya',groupId:'g5'},{char:'きゅ',romaji:'kyu',groupId:'g5'},{char:'きょ',romaji:'kyo',groupId:'g5'},{char:'しゃ',romaji:'sha',groupId:'g5'},{char:'しゅ',romaji:'shu',groupId:'g5'},{char:'しょ',romaji:'sho',groupId:'g5'},{char:'ちゃ',romaji:'cha',groupId:'g5'},{char:'ちゅ',romaji:'chu',groupId:'g5'},{char:'ちょ',romaji:'cho',groupId:'g5'},{char:'にゃ',romaji:'nya',groupId:'g5'},{char:'にゅ',romaji:'nyu',groupId:'g5'},{char:'にょ',romaji:'nyo',groupId:'g5'},{char:'ひゃ',romaji:'hya',groupId:'g5'},{char:'ひゅ',romaji:'hyu',groupId:'g5'},{char:'ひょ',romaji:'hyo',groupId:'g5'},{char:'みゃ',romaji:'mya',groupId:'g5'},{char:'みゅ',romaji:'myu',groupId:'g5'},{char:'みょ',romaji:'myo',groupId:'g5'},{char:'りゃ',romaji:'rya',groupId:'g5'},{char:'りゅ',romaji:'ryu',groupId:'g5'},{char:'りょ',romaji:'ryo',groupId:'g5'},{char:'ぎゃ',romaji:'gya',groupId:'g5'},{char:'ぎゅ',romaji:'gyu',groupId:'g5'},{char:'ぎょ',romaji:'gyo',groupId:'g5'},{char:'じゃ',romaji:'ja',groupId:'g5'},{char:'じゅ',romaji:'ju',groupId:'g5'},{char:'じょ',romaji:'jo',groupId:'g5'},{char:'びゃ',romaji:'bya',groupId:'g5'},{char:'びゅ',romaji:'byu',groupId:'g5'},{char:'びょ',romaji:'byo',groupId:'g5'},{char:'ぴゃ',romaji:'pya',groupId:'g5'},{char:'ぴゅ',romaji:'pyu',groupId:'g5'},{char:'ぴょ',romaji:'pyo',groupId:'g5'}];
const KANA_KATAKANA = [{char:'ア',romaji:'a',groupId:'g1'},{char:'イ',romaji:'i',groupId:'g1'},{char:'ウ',romaji:'u',groupId:'g1'},{char:'エ',romaji:'e',groupId:'g1'},{char:'オ',romaji:'o',groupId:'g1'},{char:'カ',romaji:'ka',groupId:'g1'},{char:'キ',romaji:'ki',groupId:'g1'},{char:'ク',romaji:'ku',groupId:'g1'},{char:'ケ',romaji:'ke',groupId:'g1'},{char:'コ',romaji:'ko',groupId:'g1'},{char:'サ',romaji:'sa',groupId:'g1'},{char:'シ',romaji:'shi',groupId:'g1'},{char:'ス',romaji:'su',groupId:'g1'},{char:'セ',romaji:'se',groupId:'g1'},{char:'ソ',romaji:'so',groupId:'g1'},{char:'タ',romaji:'ta',groupId:'g2'},{char:'チ',romaji:'chi',groupId:'g2'},{char:'ツ',romaji:'tsu',groupId:'g2'},{char:'テ',romaji:'te',groupId:'g2'},{char:'ト',romaji:'to',groupId:'g2'},{char:'ナ',romaji:'na',groupId:'g2'},{char:'ニ',romaji:'ni',groupId:'g2'},{char:'ヌ',romaji:'nu',groupId:'g2'},{char:'ネ',romaji:'ne',groupId:'g2'},{char:'ノ',romaji:'no',groupId:'g2'},{char:'ハ',romaji:'ha',groupId:'g2'},{char:'ヒ',romaji:'hi',groupId:'g2'},{char:'フ',romaji:'fu',groupId:'g2'},{char:'ヘ',romaji:'he',groupId:'g2'},{char:'ホ',romaji:'ho',groupId:'g2'},{char:'マ',romaji:'ma',groupId:'g3'},{char:'ミ',romaji:'mi',groupId:'g3'},{char:'ム',romaji:'mu',groupId:'g3'},{char:'メ',romaji:'me',groupId:'g3'},{char:'モ',romaji:'mo',groupId:'g3'},{char:'ヤ',romaji:'ya',groupId:'g3'},{char:'ユ',romaji:'yu',groupId:'g3'},{char:'ヨ',romaji:'yo',groupId:'g3'},{char:'ラ',romaji:'ra',groupId:'g3'},{char:'リ',romaji:'ri',groupId:'g3'},{char:'ル',romaji:'ru',groupId:'g3'},{char:'レ',romaji:'re',groupId:'g3'},{char:'ロ',romaji:'ro',groupId:'g3'},{char:'ワ',romaji:'wa',groupId:'g3'},{char:'ヲ',romaji:'wo',groupId:'g3'},{char:'ン',romaji:'n',groupId:'g3'},{char:'ガ',romaji:'ga',groupId:'g4'},{char:'ギ',romaji:'gi',groupId:'g4'},{char:'グ',romaji:'gu',groupId:'g4'},{char:'ゲ',romaji:'ge',groupId:'g4'},{char:'ゴ',romaji:'go',groupId:'g4'},{char:'ザ',romaji:'za',groupId:'g4'},{char:'ジ',romaji:'ji',groupId:'g4'},{char:'ズ',romaji:'zu',groupId:'g4'},{char:'ゼ',romaji:'ze',groupId:'g4'},{char:'ゾ',romaji:'zo',groupId:'g4'},{char:'ダ',romaji:'da',groupId:'g4'},{char:'ヂ',romaji:'ji',groupId:'g4'},{char:'ヅ',romaji:'zu',groupId:'g4'},{char:'デ',romaji:'de',groupId:'g4'},{char:'ド',romaji:'do',groupId:'g4'},{char:'バ',romaji:'ba',groupId:'g4'},{char:'ビ',romaji:'bi',groupId:'g4'},{char:'ブ',romaji:'bu',groupId:'g4'},{char:'ベ',romaji:'be',groupId:'g4'},{char:'ボ',romaji:'bo',groupId:'g4'},{char:'パ',romaji:'pa',groupId:'g4'},{char:'ピ',romaji:'pi',groupId:'g4'},{char:'プ',romaji:'pu',groupId:'g4'},{char:'ペ',romaji:'pe',groupId:'g4'},{char:'ポ',romaji:'po',groupId:'g4'},{char:'キャ',romaji:'kya',groupId:'g5'},{char:'キュ',romaji:'kyu',groupId:'g5'},{char:'キョ',romaji:'kyo',groupId:'g5'},{char:'シャ',romaji:'sha',groupId:'g5'},{char:'シュ',romaji:'shu',groupId:'g5'},{char:'ショ',romaji:'sho',groupId:'g5'},{char:'チャ',romaji:'cha',groupId:'g5'},{char:'チュ',romaji:'chu',groupId:'g5'},{char:'チョ',romaji:'cho',groupId:'g5'},{char:'ニャ',romaji:'nya',groupId:'g5'},{char:'ニュ',romaji:'nyu',groupId:'g5'},{char:'ニョ',romaji:'nyo',groupId:'g5'},{char:'ヒャ',romaji:'hya',groupId:'g5'},{char:'ヒュ',romaji:'hyu',groupId:'g5'},{char:'ヒョ',romaji:'hyo',groupId:'g5'},{char:'ミャ',romaji:'mya',groupId:'g5'},{char:'ミュ',romaji:'myu',groupId:'g5'},{char:'ミョ',romaji:'myo',groupId:'g5'},{char:'リャ',romaji:'rya',groupId:'g5'},{char:'リュ',romaji:'ryu',groupId:'g5'},{char:'リョ',romaji:'ryo',groupId:'g5'},{char:'ギャ',romaji:'gya',groupId:'g5'},{char:'ギュ',romaji:'gyu',groupId:'g5'},{char:'ギョ',romaji:'gyo',groupId:'g5'},{char:'ジャ',romaji:'ja',groupId:'g5'},{char:'ジュ',romaji:'ju',groupId:'g5'},{char:'ジョ',romaji:'jo',groupId:'g5'},{char:'ビャ',romaji:'bya',groupId:'g5'},{char:'ビュ',romaji:'byu',groupId:'g5'},{char:'ビョ',romaji:'byo',groupId:'g5'},{char:'ピャ',romaji:'pya',groupId:'g5'},{char:'ピュ',romaji:'pyu',groupId:'g5'},{char:'ピョ',romaji:'pyo',groupId:'g5'}];

// Namespace de données à part (DB.scoresKana, DB.inProgressKana), jamais
// mélangé avec DB.scores/DB.scoresKanji — même discipline que le mode
// Kanji seul.
function getKanaList(kanaType) {
  return kanaType === 'katakana' ? KANA_KATAKANA : KANA_HIRAGANA;
}
function kanaScoreKey(kanaType, groupId) {
  return `${kanaType}-${groupId}`;
}
function buildKanaQueue(kanaType, groupId) {
  return getKanaList(kanaType).filter(k => k.groupId === groupId);
}
function getKanaScoreEntry(kanaType, groupId) {
  return (DB.scoresKana && DB.scoresKana[kanaScoreKey(kanaType, groupId)]) || null;
}
function recordKanaSessionResult(kanaType, groupId, points, maxPoints, pct, dureeMs) {
  if (!DB.scoresKana) DB.scoresKana = {};
  const key = kanaScoreKey(kanaType, groupId);
  if (!DB.scoresKana[key]) DB.scoresKana[key] = { best: null, history: [] };
  const entry = DB.scoresKana[key];
  const record = enrichirRecord({ date: new Date().toISOString(), points, maxPoints, pct, dureeMs });
  entry.history.push(record);
  majMeilleurResultat(entry, record);
}
function getValidKanaInProgress(kanaType, groupId) {
  if (!DB.inProgressKana) return null;
  const saved = DB.inProgressKana[kanaScoreKey(kanaType, groupId)];
  if (!saved || !Array.isArray(saved.queue) || !Array.isArray(saved.answers)) return null;
  const currentQueue = buildKanaQueue(kanaType, groupId);
  const stillValid = saved.queue.length === currentQueue.length &&
    saved.queue.every((item, i) => item.char === currentQueue[i].char);
  if (!stillValid || saved.index >= saved.queue.length) return null;
  return saved;
}
function saveKanaInProgress() {
  if (!quizSession || quizSession.mode !== 'kana') return;
  if (!DB.inProgressKana) DB.inProgressKana = {};
  DB.inProgressKana[kanaScoreKey(quizSession.kanaType, quizSession.groupId)] = {
    queue: quizSession.queue,
    index: quizSession.answers.length,
    totals: { ...quizSession.totals },
    hardcore: quizSession.hardcore,
    answers: quizSession.answers.slice(),
    updatedAt: new Date().toISOString()
  };
  persist();
}
function clearKanaInProgress(kanaType, groupId) {
  if (DB.inProgressKana) delete DB.inProgressKana[kanaScoreKey(kanaType, groupId)];
}

// Vue "Kana" (hiragana/katakana -> romaji) : séparée elle aussi, même
// esprit que renderKanjiQuizView (aucune branche ajoutée aux modes déjà
// testés). La notation réutilise scoreAnswer telle quelle : chaque kana a
// exactement UNE réponse canonique (contrairement à onyomi/kunyomi), donc
// pas besoin d'une logique de correspondance dédiée.
function renderKanaQuizView(container) {
  if (quizSession.index >= quizSession.queue.length) {
    const { points, maxPoints } = quizSession.totals;
    const dureeMs = dureeSessionMs(quizSession.totals);
    const pct = maxPoints > 0
      // Bug #19 (22/09/2026) : un score presque parfait (ex. 569/570)
      // arrondissait a 100%, ce qui donnait un faux sentiment de sans-faute.
      // 100% est reserve au score reellement parfait ; sinon on plafonne a 99%
      // meme si l'''arrondi mathematique donnerait 100.
      ? calculerPct(points, maxPoints)
      : 0;
    const prevEntry = getKanaScoreEntry(quizSession.kanaType, quizSession.groupId);
    const prevBest = prevEntry ? prevEntry.best.pct : null;
    const improved = prevBest === null || pct > prevBest;
    if (typeof celebrerProgressionSiBesoin === 'function') setTimeout(celebrerProgressionSiBesoin, 300);
    recordKanaSessionResult(quizSession.kanaType, quizSession.groupId, points, maxPoints, pct, dureeMs);
    clearKanaInProgress(quizSession.kanaType, quizSession.groupId);
    persist();
    if (typeof kvtSnapshotHistorique === 'function') kvtSnapshotHistorique();
    const groupLabel = (KANA_GROUPS.find(g => g.id === quizSession.groupId) || {}).label || '';
    const typeLabel = quizSession.kanaType === 'katakana' ? 'Katakana' : 'Hiragana';
    const etat = pct >= 100 ? 'perfect' : (pct >= 70 ? 'good' : 'low');
    const badge = sessionNonClassee() ? htmlBadgeNonClasse() : improved
      ? `<div class="kvt-result__badge">Record — nouveau meilleur score</div>`
      : (prevBest !== null ? `<div class="kvt-result__badge">Meilleur score : ${formatPct(prevBest)}</div>` : '');
    container.innerHTML = `
      <h2>${typeLabel} — ${escapeHtml(groupLabel)}</h2>
      <div class="kvt-result kvt-result--${etat}">
        ${badge}
        <div class="kvt-result__pct">${formatPct(pct)}</div>
        <div class="kvt-result__points">${points} / ${maxPoints} points</div>
        ${htmlExtrasResultat(quizSession, getKanaScoreEntry(quizSession.kanaType, quizSession.groupId))}
        ${dureeMs !== null ? `<div class="kvt-result__duree">Termine en ${formatDuree(dureeMs)}</div>` : ''}
        ${htmlBoutonRecommencerFin()}
        <button class="kvt-result__btn" type="button" id="btnBackKanaReview">Retour au tableau de bord</button>
      </div>
      ${htmlRecapReponses(quizSession)}
    `;
    $('#btnBackKanaReview').addEventListener('click', () => {
      quizSession = null;
      switchView('dashboard');
    });
    brancherRecommencerFin();
    return;
  }

  const item = quizSession.queue[quizSession.index];
  const progressPct = Math.round((quizSession.index / quizSession.queue.length) * 100);
  const typeLabel = quizSession.kanaType === 'katakana' ? 'Katakana' : 'Hiragana';

  container.innerHTML = `
    <h2>${typeLabel} — romaji</h2>
    <div class="flashcard-wrap">
      <div class="session-progress">
        <div style="font-size:12px; color:var(--muted);">${quizSession.index + 1} / ${quizSession.queue.length}</div>
        <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
      </div>
      <div class="flashcard">
        <div class="front-word">${escapeHtml(item.char)}</div>
        ${!quizSession.submitted ? `
          ${quizSession.warning ? `<div class="quiz-feedback bad" style="margin-top:12px;">${escapeHtml(quizSession.warning)}${htmlBoutonPasser()}</div>` : ''}
          <div class="answer-input-wrap">
            <input id="answerInputKana" type="text" placeholder="Écris en romaji (ex : ka, shi, tsu...)" style="margin-top:16px; width:280px; text-align:center; font-size:18px;"/>
          </div>
        ` : quizSession.hardcore ? `
          <div class="quiz-feedback mid" style="margin-top:16px;">
            Réponse enregistrée. Correction disponible à la fin de la session.
          </div>
        ` : `
          <div class="back-reading">${escapeHtml(item.romaji)}</div>
          <div class="quiz-feedback ${quizSession.lastResult.pct >= 0.99 ? 'good' : (quizSession.lastResult.pct >= 0.6 ? 'mid' : 'bad')}">
            Ta réponse : "${escapeHtml(quizSession.lastAnswer) || '(vide)'}" — ${quizSession.lastResult.points}/${DB.settings.pointsPerWord} points
          </div>
        `}
      </div>
      ${!quizSession.submitted ? `
        <button class="primary" id="btnSubmitKana" style="margin-top:18px;">Valider</button>
      ` : `
        <button class="primary" id="btnNextKana" style="margin-top:18px;">Suivant</button>
      `}
      <div class="quiz-actions-bas"><button class="secondary btn-recommencer-session" type="button">Recommencer</button><button class="secondary" id="btnQuitKanaQuiz">Quitter la session</button></div>
    </div>
  `;

  if (!quizSession.submitted) {
    const input = $('#answerInputKana');
    input.focus();
    const submit = () => {
      const val = input.value;
      quizSession.warning = null;
      const result = scoreAnswer(val.trim().toLowerCase(), item.romaji);
      quizSession.submitted = true;
      quizSession.lastAnswer = val;
      quizSession.lastResult = result;
      quizSession.totals.points += result.points;
      noterActivite(quizSession.totals);
      quizSession.answers.push({ char: item.char, romaji: item.romaji, userAnswer: val, points: result.points, pct: result.pct });
      saveKanaInProgress();
      renderReview();
    };
    $('#btnSubmitKana').addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.isComposing || e.keyCode === 229) return;
      submit();
    });
  } else {
    const nextBtn = $('#btnNextKana');
    // Le focus est différé d'un tick (09/09/2026) : sans ça, le relâchement
    // (keyup) du même Entrée qui vient de valider la réponse arrivait sur
    // ce bouton fraîchement focus et le cliquait aussitôt -- la réponse
    // n'était jamais vue, on sautait direct au mot suivant. Il faut un
    // DEUXIÈME appui, séparé, pour avancer.
    setTimeout(() => nextBtn.focus(), 0);
    nextBtn.addEventListener('click', () => {
      quizSession.index++;
      quizSession.submitted = false;
      quizSession.warning = null;
      renderReview();
    });
  }

  $('#btnQuitKanaQuiz').addEventListener('click', () => {
    quizSession = null;
    switchView('dashboard'); // retour au tableau (demande de Paul 17/10/2026)
  });
}

// Démarre une session sur un groupe de kana (hiragana ou katakana), avec la
// même logique de reprise que les autres modes.
function startKanaQuiz(kanaType, groupId, forceRestart) {
  const saved = forceRestart ? null : getValidKanaInProgress(kanaType, groupId);
  if (saved) {
    quizSession = {
      mode: 'kana', kanaType, groupId,
      queue: saved.queue,
      index: saved.index,
      submitted: false,
      lastAnswer: '',
      lastResult: null,
      warning: null,
      hardcore: saved.hardcore,
      answers: saved.answers.slice(),
      totals: { ...saved.totals }
    };
    return;
  }
  clearKanaInProgress(kanaType, groupId);
  const queue = shuffle(buildKanaQueue(kanaType, groupId));
  quizSession = {
    mode: 'kana', kanaType, groupId,
    queue,
    index: 0,
    submitted: false,
    lastAnswer: '',
    lastResult: null,
    warning: null,
    hardcore: !!DB.settings.hardcoreMode, // figé au démarrage, comme les autres modes
    answers: [],
    totals: { points: 0, maxPoints: queue.length * DB.settings.pointsPerWord, startedAt: Date.now() }
  };
}

// Symétrique de startQuiz() pour le mode "Kanji seul" — file de lecture
// séparée (buildKanjiQueue), progression et scores séparés (DB.inProgressKanji
// / DB.scoresKanji), aucun partage d'état avec le quiz vocabulaire.
function startKanjiQuiz(semesterId, week, forceRestart) {
  const saved = forceRestart ? null : getValidKanjiInProgress(semesterId, week);
  if (saved) {
    quizSession = {
      mode: 'kanji',
      semesterId, week,
      queue: saved.queue,
      index: saved.index,
      submitted: false,
      lastAnswer: '',
      lastResult: null,
      warning: null,
      hardcore: saved.hardcore,
      answers: saved.answers.slice(),
      totals: { ...saved.totals }
    };
    return;
  }
  clearKanjiInProgress(semesterId, week);
  const queue = shuffle(buildKanjiQueue(semesterId, week));
  quizSession = {
    mode: 'kanji',
    semesterId, week,
    queue,
    index: 0,
    submitted: false,
    lastAnswer: '',
    lastResult: null,
    warning: null,
    hardcore: !!DB.settings.hardcoreMode,
    answers: [],
    totals: { points: 0, maxPoints: queue.length * DB.settings.pointsPerWord, startedAt: Date.now() }
  };
}

// ---------- Mode "Ecriture" (kana affiche -> kanji ecrit sur papier) ----------
// Demande explicite de Paul (17/09/2026) : PAS de notation automatique --
// l'utilisateur ecrit le kanji lui-meme sur papier, puis revele la reponse
// pour s'auto-corriger. Volontairement stateless (pas de score, pas de
// reprise de session sauvegardee) : il n'y a rien a noter, donc rien a
// persister -- une carte "termine" en fin de file suffit a boucler.
function startEcritureQuiz(semesterId, week, verbeFilter) {
  const filtre = verbeFilter || 'tous';
  const vocabList = filtrerVocabParVerbe(getVocabForWeek(semesterId, week), filtre);
  quizSession = {
    mode: 'ecriture', semesterId, week, verbeFilter: filtre,
    queue: shuffle(vocabList.map(v => v.id)),
    index: 0,
    revealed: false,
    // Auto-evaluation perso (05/10/2026) : une note 10/5/0 par mot, sans
    // classement, sans experience ni pieces -- jamais enregistree.
    notes: [],
    lissage: lireLissageEcriture(),
    dessinEtendu: false,
    // PNG (toDataURL) de la case de dessin (voir activerDessinCanvas) --
    // necessaire car chaque reveler/mot suivant reconstruit tout le HTML
    // (innerHTML), ce qui recree un <canvas> vierge : on restaure ce PNG
    // dedans juste apres pour que le dessin survive au clic "Reveler".
    dessinDataUrl: null
  };
}

function lireLissageEcriture() {
  try { return localStorage.getItem('kvt_ecriture_lissage') === '1'; } catch (e) { return false; }
}
// Resultat perso du mode Ecriture : somme des notes 10/5/0 donnees par
// l'eleve. Pur (testable), jamais enregistre : pas de classement, d'XP ni de
// pieces.
function calculerResultatEcriture(notes) {
  const liste = notes || [];
  const total = liste.reduce((t, n) => t + n.note, 0);
  const max = liste.length * 10;
  return { total, max, pct: max > 0 ? Math.round((total / max) * 100) : 0 };
}
function htmlResultatEcriture(sess) {
  const r = calculerResultatEcriture(sess.notes);
  const aRevoir = (sess.notes || []).filter(n => n.note < 10).map(n => DB.vocab.find(v => v.id === n.id)).filter(Boolean);
  const liste = aRevoir.length ? `<div class="auto-eval-revoir"><strong>À revoir</strong> ${aRevoir.map(v => escapeHtml(v.mot) + ' (' + escapeHtml(v.lecture) + ')').join(', ')}</div>` : '';
  return `<div class="kvt-result__title">Termine.</div>
        <div class="kvt-result__pct">${r.pct}%</div>
        <div class="kvt-result__points">${r.total} / ${r.max} points d'auto-évaluation</div>
        <div class="kvt-result__sub">Résultat personnel : aucun point de classement, ni expérience, ni pièce.</div>
        ${liste}`;
}

function renderEcritureQuizView(container) {
  if (quizSession.index >= quizSession.queue.length) {
    container.innerHTML = `
      <h2>Ecriture -- ${escapeHtml(titreSemaineSession(quizSession))}</h2>
      <div class="kvt-result kvt-result--good">
        ${htmlResultatEcriture(quizSession)}
        ${htmlBoutonSemaineSuivante(quizSession)}
        ${htmlBoutonRecommencerFin()}
        <button class="kvt-result__btn" type="button" id="btnBackEcritureReview">Retour au tableau de bord</button>
      </div>
      ${htmlRecapReponses(quizSession)}
    `;
    $('#btnBackEcritureReview').addEventListener('click', () => {
      quizSession = null;
      switchView('dashboard');
    });
    brancherRecommencerFin();
    brancherSemaineSuivante('ecriture', quizSession);
    return;
  }

  const vocabId = quizSession.queue[quizSession.index];
  const v = DB.vocab.find(x => x.id === vocabId);
  const progressPct = Math.round((quizSession.index / quizSession.queue.length) * 100);

  container.innerHTML = `
    <h2>Ecriture -- ${escapeHtml(titreSemaineSession(quizSession))}</h2>
    <div class="flashcard-wrap">
      <div class="session-progress">
        <div style="font-size:12px; color:var(--muted);">${quizSession.index + 1} / ${quizSession.queue.length}</div>
        <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
      </div>
      <div class="ecriture-zone">
        <div class="flashcard">
          <div class="front-word${quizSession.revealed ? ' front-word--ecriture-revele' : ''}">${escapeHtml(v.lecture)}</div>
          <div class="hint" style="margin-top:8px;">Ecris le kanji dans la case a droite (ou sur papier), puis revele pour verifier.</div>
          ${quizSession.revealed ? `
            ${(() => {
              // Indice anti-confusion (tache #14) : n'apparait que s'il existe
              // reellement un piege pour CE mot -- silencieux sinon, pas de
              // bruit visuel pour les mots sans homophone dans le programme.
              // Place AVANT la reponse (demande de Paul, 23/09/2026) : l'idee
              // est de repondre a la question avant de decouvrir le kanji
              // juste en dessous, pas de le lire une fois la reponse deja vue.
              const confondables = motsConfondables(v);
              if (confondables.length === 0) return '';
              const liste = confondables.map(c => `${escapeHtml(c.mot)}${c.sens ? ' (' + escapeHtml(c.sens) + ')' : ''}`).join(', ');
              return `<div class="anti-confusion">⚠ Ne pas confondre avec : ${liste} — meme lecture, kanji different.</div>`;
            })()}
            <div class="back-reading back-reading--grand">${escapeHtml(v.mot)}${registreBadge(v)} ${boutonAudioMot(v)}</div>
            ${htmlTraceInline(v.mot, 'svgTraceEcritureInline')}
            ${v.sens ? `<div class="back-meaning">${escapeHtml(v.sens)}</div>` : ''}
            ${htmlPhraseExemple(v)}
          ` : ''}
        </div>
        <div class="ecriture-dessin${quizSession.dessinEtendu ? ' ecriture-dessin--etendu' : ''}" id="zoneDessinEcriture">
          <div class="ecriture-dessin-titre">Ton tracé</div>
          <canvas id="canvasEcriture" class="canvas-ecriture" width="400" height="400"></canvas>
          <div class="ecriture-dessin-actions">
            <button class="secondary small" type="button" id="btnEffacerDessin">Effacer</button>
            <button class="secondary small" type="button" id="btnEtendreDessin">${quizSession.dessinEtendu ? 'Réduire' : 'Affichage étendu'}</button>
            <label class="ecriture-lissage"><input type="checkbox" id="chkLissageDessin" ${quizSession.lissage ? 'checked' : ''}/> Lissage des traits</label>
          </div>
        </div>
      </div>
      ${!quizSession.revealed ? `
        <button class="primary" id="btnRevealEcriture" style="margin-top:18px;">Reveler la reponse</button>
      ` : `
        <div class="auto-eval">
          <div class="auto-eval__titre">Comment tu t'évalues ? (résultat perso, sans points ni classement)</div>
          <div class="auto-eval__boutons">
            <button class="auto-eval__btn auto-eval__btn--10" type="button" data-note="10">10/10<span>Réussi</span></button>
            <button class="auto-eval__btn auto-eval__btn--5" type="button" data-note="5">5/10<span>En partie</span></button>
            <button class="auto-eval__btn auto-eval__btn--0" type="button" data-note="0">0/10<span>Raté</span></button>
          </div>
        </div>
      `}
      <button class="secondary" id="btnQuitEcritureQuiz" style="margin-top:12px;">Quitter la session</button>
    </div>
  `;

  // Case de dessin : toujours active (avant ET apres reveler, comme le
  // papier qu'elle remplace). Le PNG sauvegarde est restaure dedans a
  // chaque reconstruction du DOM -- voir le commentaire sur dessinDataUrl
  // dans startEcritureQuiz().
  const canvasDessin = $('#canvasEcriture');
  if (canvasDessin) {
    activerDessinCanvas(canvasDessin, quizSession);
    if (quizSession.dessinDataUrl) {
      const img = new Image();
      img.onload = () => canvasDessin.getContext('2d').drawImage(img, 0, 0, canvasDessin.width, canvasDessin.height);
      img.src = quizSession.dessinDataUrl;
    }
    $('#btnEffacerDessin').addEventListener('click', () => {
      canvasDessin.getContext('2d').clearRect(0, 0, canvasDessin.width, canvasDessin.height);
      quizSession.dessinDataUrl = null;
    });
    // Affichage etendu : la meme case passe en plein ecran (pas de
    // reconstruction, le dessin en cours reste intact).
    $('#btnEtendreDessin').addEventListener('click', () => {
      quizSession.dessinEtendu = !quizSession.dessinEtendu;
      $('#zoneDessinEcriture').classList.toggle('ecriture-dessin--etendu', quizSession.dessinEtendu);
      document.body.classList.toggle('ecriture-etendu-actif', quizSession.dessinEtendu);
      $('#btnEtendreDessin').textContent = quizSession.dessinEtendu ? 'Réduire' : 'Affichage étendu';
    });
    $('#chkLissageDessin').addEventListener('change', (e) => {
      quizSession.lissage = e.target.checked;
      try { localStorage.setItem('kvt_ecriture_lissage', e.target.checked ? '1' : '0'); } catch (err) { /* facultatif */ }
    });
    document.body.classList.toggle('ecriture-etendu-actif', !!quizSession.dessinEtendu);
  }

  if (!quizSession.revealed) {
    $('#btnRevealEcriture').addEventListener('click', () => {
      quizSession.revealed = true;
      renderReview();
    });
  } else {
    $$('.auto-eval__btn').forEach(btn => {
      btn.addEventListener('click', () => {
        quizSession.notes.push({ id: vocabId, note: parseInt(btn.dataset.note, 10) });
        quizSession.index++;
        quizSession.revealed = false;
        quizSession.dessinDataUrl = null;
        quizSession.dessinEtendu = false;
        document.body.classList.remove('ecriture-etendu-actif');
        renderReview();
      });
    });
    // Trace incruste (htmlTraceInline ci-dessus) : demarre la boucle
    // d'animation des que le DOM de la reponse revelee existe. Plus besoin
    // du bouton "Voir le trace" ni de la modale -- affichage direct demande
    // par Paul le 28/09/2026.
    animerTracesInline('svgTraceEcritureInline');
  }

  $('#btnQuitEcritureQuiz').addEventListener('click', () => {
    document.body.classList.remove('ecriture-etendu-actif');
    quizSession = null;
    switchView('dashboard'); // retour au tableau (demande de Paul 17/10/2026)
  });
}

// ---------- Mode "Traduction" (francais -> japonais) ----------
// Le sens en francais s'affiche, la reponse est attendue en kanji OU en
// kana -- on reutilise scoreAnswer() en lui passant mot+lecture comme
// alternatives valables (meme mecanisme que les mots a lectures multiples
// separees par "/", voir plus haut) : pas besoin d'une logique de
// correspondance dediee. Namespace a part (DB.scoresTraduction /
// DB.inProgressTraduction), jamais melange avec DB.scores (mode
// Vocabulaire) -- meme discipline que Kanji seul/Kana.
function scoreTraductionAnswer(input, v) {
  return scoreAnswer(input, `${v.mot}/${v.lecture}`);
}
function getTraductionScoreEntry(semesterId, week) {
  return (DB.scoresTraduction && DB.scoresTraduction[weekKey(semesterId, week)]) || null;
}
function recordTraductionSessionResult(semesterId, week, points, maxPoints, pct, dureeMs) {
  if (sessionNonClassee()) { enregistrerEntrainementLibre('traduction', semesterId, week, points, maxPoints, pct, dureeMs); return; }
  if (!DB.scoresTraduction) DB.scoresTraduction = {};
  const key = weekKey(semesterId, week);
  if (!DB.scoresTraduction[key]) DB.scoresTraduction[key] = { best: null, history: [] };
  const entry = DB.scoresTraduction[key];
  const record = enrichirRecord({ date: new Date().toISOString(), points, maxPoints, pct, dureeMs });
  entry.history.push(record);
  majMeilleurResultat(entry, record);
}
function getValidTraductionInProgress(semesterId, week) {
  if (!DB.inProgressTraduction) return null;
  const saved = DB.inProgressTraduction[weekKey(semesterId, week)];
  if (!saved || !Array.isArray(saved.queue) || !Array.isArray(saved.answers)) return null;
  if (semesterId === ALEATOIRE_ID) return repriseAleatoireValide(saved); // file tiree au hasard : pas de semaine a comparer
  const vocabList = filtrerVocabParVerbe(getVocabForWeek(semesterId, week), saved.verbeFilter || 'tous');
  const currentIds = new Set(vocabList.map(v => v.id));
  const stillValid = saved.queue.length === vocabList.length && saved.queue.every(id => currentIds.has(id));
  if (!stillValid || saved.index >= saved.queue.length) return null;
  return saved;
}
function saveTraductionInProgress() {
  if (!quizSession || quizSession.mode !== 'traduction') return;
  if (!DB.inProgressTraduction) DB.inProgressTraduction = {};
  DB.inProgressTraduction[weekKey(quizSession.semesterId, quizSession.week)] = {
    queue: quizSession.queue,
    index: quizSession.answers.length,
    totals: { ...quizSession.totals },
    hardcore: quizSession.hardcore,
    verbeFilter: quizSession.verbeFilter || 'tous',
    answers: quizSession.answers.slice(),
    updatedAt: new Date().toISOString()
  };
  persist();
}
function clearTraductionInProgress(semesterId, week) {
  if (semesterId === ALEATOIRE_ID) DB.aleatoireEnCours = null;
  if (DB.inProgressTraduction) delete DB.inProgressTraduction[weekKey(semesterId, week)];
}

// Affichage du sens (francais) a traduire (04/10/2026, demande de Paul) :
// avant, "cohue, encombrement" etait rendu en 64px comme un kanji et les
// mots etaient coupes au milieu ("encombrem/ent"). Le sens est decoupe sur
// les virgules/points-virgules HORS parentheses, chaque definition prend sa
// ligne, et la taille de police suit la plus longue definition.
function decouperSens(sens) {
  const t = String(sens || '').trim();
  if (!t) return [];
  const parts = [];
  let prof = 0, cur = '';
  for (const c of t) {
    if (c === '(' || c === '\uff08') prof++;
    else if (c === ')' || c === '\uff09') prof = Math.max(0, prof - 1);
    if ((c === ',' || c === ';') && prof === 0) { parts.push(cur); cur = ''; }
    else cur += c;
  }
  parts.push(cur);
  return parts.map(p => p.trim()).filter(Boolean);
}
function classeTailleSens(parts) {
  const max = parts.reduce((m, p) => Math.max(m, Array.from(p).length), 0);
  if (max > 40) return 'sens-trad--tres-long';
  if (max > 22) return 'sens-trad--long';
  return '';
}
// Precision finale entre parentheses (nuance ajoutee le 15/11/2026 pour distinguer les mots proches) :
// elle vaut pour tout le sens, on l'affiche donc sur sa propre ligne, plus discrete, sous les traductions.
function separerPrecisionSens(sens) {
  const m = /^(.*\S)\s*[(\uff08]([^()\uff08\uff09]*)[)\uff09]\s*$/.exec(String(sens || '').trim());
  return m ? { base: m[1], precision: m[2].trim() } : { base: String(sens || '').trim(), precision: '' };
}
function htmlSensTraduction(sens) {
  const { base, precision } = separerPrecisionSens(sens);
  const parts = decouperSens(base);
  if (!parts.length) return '<div class="sens-trad"><div class="sens-trad-ligne">(sens manquant)</div></div>';
  return `<div class="sens-trad ${classeTailleSens(parts)}" lang="fr">${parts.map(p => `<div class="sens-trad-ligne">${escapeHtml(p)}</div>`).join('')}${precision ? `<div class="sens-trad-precision">(${escapeHtml(precision)})</div>` : ''}</div>`;
}

function renderTraductionQuizView(container) {
  if (window.kvtVoix) window.kvtVoix.arreter();
  if (quizSession.index >= quizSession.queue.length) {
    const { points, maxPoints } = quizSession.totals;
    const dureeMs = dureeSessionMs(quizSession.totals);
    const pct = maxPoints > 0
      // Bug #19 (22/09/2026) : un score presque parfait (ex. 569/570)
      // arrondissait a 100%, ce qui donnait un faux sentiment de sans-faute.
      // 100% est reserve au score reellement parfait ; sinon on plafonne a 99%
      // meme si l'''arrondi mathematique donnerait 100.
      ? calculerPct(points, maxPoints)
      : 0;
    const prevEntry = getTraductionScoreEntry(quizSession.semesterId, quizSession.week);
    const prevBest = prevEntry ? prevEntry.best.pct : null;
    const improved = prevBest === null || pct > prevBest;
    if (typeof celebrerProgressionSiBesoin === 'function') setTimeout(celebrerProgressionSiBesoin, 300);
    recordTraductionSessionResult(quizSession.semesterId, quizSession.week, points, maxPoints, pct, dureeMs);
    if (window.kvtHistorique && !quizSession.historiqueNote) { quizSession.historiqueNote = true; window.kvtHistorique.enregistrerHistoriqueSession(DB, quizSession, 'traduction', { pct, points, maxPoints, dureeMs, difficulte: difficulteDeSession(quizSession) }); }
    clearTraductionInProgress(quizSession.semesterId, quizSession.week);
    persist();
    // Classement de classe, mode 'traduction' (rang 5, #16).
    if (typeof window.kvtPushScore === 'function') {
      pousserMeilleurScore(getTraductionScoreEntry(quizSession.semesterId, quizSession.week), quizSession.semesterId, quizSession.week, 'traduction');
    }    // Synchronise aussi l'instantane du graphique hexagonal (deplace vers
    // le Profil public, demande de Paul le 23/09/2026) : ce mode vient de
    // faire bouger au moins un des 6 axes, autant le repousser tout de
    // suite plutot que d'attendre une visite sur son propre profil.
    if (typeof window.kvtPushHexagoneStats === 'function' && typeof getHexagoneStats === 'function') {
      window.kvtPushHexagoneStats(getHexagoneStats());
    }
    if (typeof kvtSnapshotHistorique === 'function') kvtSnapshotHistorique();
    const semLabel = getSemester(quizSession.semesterId).label;
    const etat = pct >= 100 ? 'perfect' : (pct >= 70 ? 'good' : 'low');
    const badge = sessionNonClassee() ? htmlBadgeNonClasse() : improved
      ? `<div class="kvt-result__badge">Record -- nouveau meilleur score</div>`
      : (prevBest !== null ? `<div class="kvt-result__badge">Meilleur score : ${formatPct(prevBest)}</div>` : '');
    container.innerHTML = `
      <h2>Traduction -- ${escapeHtml(titreSemaineSession(quizSession))}</h2>
      <div class="kvt-result kvt-result--${etat}">
        ${badge}
        <div class="kvt-result__pct">${formatPct(pct)}</div>
        <div class="kvt-result__points">${points} / ${maxPoints} points</div>
        ${htmlExtrasResultat(quizSession, getTraductionScoreEntry(quizSession.semesterId, quizSession.week))}
        ${dureeMs !== null ? `<div class="kvt-result__duree">Termine en ${formatDuree(dureeMs)}</div>` : ''}
        ${htmlBoutonSemaineSuivante(quizSession)}
        ${htmlBoutonRecommencerFin()}
        <button class="kvt-result__btn" type="button" id="btnBackTraductionReview">Retour au tableau de bord</button>
      </div>
      ${htmlRecapReponses(quizSession)}
    `;
    if (typeof ajouterClassementResultat === 'function') ajouterClassementResultat(container, 'traduction', quizSession.semesterId, quizSession.week);
    $('#btnBackTraductionReview').addEventListener('click', () => {
      quizSession = null;
      switchView('dashboard');
    });
    brancherRecommencerFin();
    brancherSemaineSuivante('traduction', quizSession);
    return;
  }

  const vocabId = quizSession.queue[quizSession.index];
  const v = DB.vocab.find(x => x.id === vocabId);
  const progressPct = Math.round((quizSession.index / quizSession.queue.length) * 100);

  container.innerHTML = `
    <h2>Traduction -- ${escapeHtml(titreSemaineSession(quizSession))}</h2>
    <div class="flashcard-wrap">
      <div class="session-progress">
        <div style="font-size:12px; color:var(--muted);">${quizSession.index + 1} / ${quizSession.queue.length}</div>
        <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
      </div>
      <div class="flashcard">
        ${htmlSensTraduction(v.sens)}${indiceQuestionHtml(v)}
        ${!quizSession.submitted ? `
          ${quizSession.warning ? `<div class="quiz-feedback bad" style="margin-top:12px;">${escapeHtml(quizSession.warning)}${htmlBoutonPasser()}</div>` : ''}
          <div class="answer-input-wrap">
            <input id="answerInputTraduction" type="text" placeholder="Reponds en kanji ou en kana" style="margin-top:16px; width:280px; text-align:center; font-size:18px;"/>
          </div>
          ${htmlVoixTraduction()}
        ` : quizSession.hardcore ? `
          <div class="quiz-feedback mid" style="margin-top:16px;">
            Reponse enregistree. Correction disponible a la fin de la session.
          </div>
        ` : `
          <div class="back-reading">${escapeHtml(v.mot)} (${escapeHtml(v.lecture)})${registreBadge(v)} ${boutonAudioMot(v)}</div>
          ${htmlPhraseExemple(v)}
          <div class="quiz-feedback ${quizSession.lastResult.pct >= 0.99 ? 'good' : (quizSession.lastResult.pct >= 0.6 ? 'mid' : 'bad')}">
            ${quizSession.lastVoix
              ? (quizSession.lastVoix.passe
                ? `Mot passe -- 0/${DB.settings.pointsPerWord} points`
                : quizSession.lastVoix.tentative <= window.kvtVoix.MAX_TENTATIVES
                ? `Reconnu : "${escapeHtml(quizSession.lastAnswer)}" a la tentative ${quizSession.lastVoix.tentative} -- ${quizSession.lastResult.points}/${DB.settings.pointsPerWord} points`
                : `Non reconnu apres ${window.kvtVoix.MAX_TENTATIVES} tentatives -- 0/${DB.settings.pointsPerWord} points`)
              : `Ta reponse : "${escapeHtml(quizSession.lastAnswer) || '(vide)'}" -- ${quizSession.lastResult.points}/${DB.settings.pointsPerWord} points (${Math.round(quizSession.lastResult.pct * 100)}% de similarite)`}
          </div>
          ${quizSession.lastVoix && window.kvtVoix.auto() ? '<div class="voix-etat">Mot suivant automatiquement…</div>' : ''}
        `}
      </div>
      ${!quizSession.submitted ? `
        <button class="primary" id="btnSubmitTraduction" style="margin-top:18px;">Valider</button>
      ` : `
        <button class="primary" id="btnNextTraduction" style="margin-top:18px;">Mot suivant</button>
      `}
      <div class="quiz-actions-bas"><button class="secondary btn-recommencer-session" type="button">Recommencer</button><button class="secondary" id="btnQuitTraductionQuiz">Quitter la session</button></div>
    </div>
  `;

  if (!quizSession.submitted) {
    const input = $('#answerInputTraduction');
    input.focus();
    // Saisie romaji -> hiragana comme dans les autres modes (oubli signale
    // le 28/09/2026). Les kanji restent acceptes : un IME systeme actif
    // n'est pas touche pendant la composition (voir activerSaisieKanaDirecte).
    activerSaisieKanaDirecte(input, false);
    const submit = (passer, forced) => {
      if (window.kvtVoix) window.kvtVoix.arreter();
      const val = forced ? forced.val : finaliserKana(input.value, false);
      if (!forced && passer !== true) { const refus = verifierSaisieJp(val);
        if (refus) { quizSession.warning = refus; renderReview(); return; } }
      quizSession.warning = null;
      const result = forced ? forced.result : scoreTraductionAnswer(val, v);
      quizSession.lastVoix = forced ? forced.voix : null;
      quizSession.submitted = true;
      quizSession.lastAnswer = val;
      quizSession.lastResult = result;
      quizSession.totals.points += result.points;
      noterActivite(quizSession.totals);
      quizSession.answers.push({ mot: v.mot, lecture: v.lecture, sens: v.sens, userAnswer: val, points: result.points, pct: result.pct });
      recordWordAttempt(v.id, result.pct);
      if (typeof gagnerXp === 'function') gagnerXp(result.points, quizSession.semesterId);
      if (typeof gagnerPieces === 'function') gagnerPieces(result.points, quizSession.semesterId);
      if (typeof mettreAJourStreak === 'function') mettreAJourStreak();
      saveTraductionInProgress();
      renderReview();
    };
    $('#btnSubmitTraduction').addEventListener('click', () => submit());
    brancherBoutonPasser(submit);
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.isComposing || e.keyCode === 229) return;
      submit();
    });
    if (voixTraductionActive()) brancherVoixTraduction(v, (val, result, voix) => submit(false, { val, result, voix }));
  } else {
    const nextBtn = $('#btnNextTraduction');
    setTimeout(() => nextBtn.focus(), 0);
    if (quizSession.lastVoix && window.kvtVoix && window.kvtVoix.auto()) {
      const idx = quizSession.index;
      const reussi = quizSession.lastResult.points > 0 && !quizSession.lastVoix.passe;
      setTimeout(() => {
        if (quizSession && quizSession.mode === 'traduction' && quizSession.index === idx && quizSession.submitted && document.body.contains(nextBtn)) nextBtn.click();
      }, reussi ? 2200 : 3800);
    }
    nextBtn.addEventListener('click', () => {
      quizSession.index++;
      quizSession.submitted = false;
      quizSession.warning = null;
      quizSession.voixTentative = 1;
      quizSession.lastVoix = null;
      renderReview();
    });
  }

  $('#btnQuitTraductionQuiz').addEventListener('click', () => {
    quizSession = null;
    switchView('dashboard'); // retour au tableau (demande de Paul 17/10/2026)
  });
}

function startTraductionQuiz(semesterId, week, forceRestart, verbeFilter) {
  const filtre = verbeFilter || 'tous';
  const vocabList = filtrerVocabParVerbe(getVocabForWeek(semesterId, week), filtre);
  const saved = forceRestart ? null : getValidTraductionInProgress(semesterId, week);
  if (saved) {
    quizSession = {
      mode: 'traduction', semesterId, week,
      queue: saved.queue,
      index: saved.index,
      submitted: false,
      lastAnswer: '',
      lastResult: null,
      warning: null,
      hardcore: saved.hardcore,
      verbeFilter: saved.verbeFilter || 'tous',
      answers: saved.answers.slice(),
      totals: { ...saved.totals }
    };
    return;
  }
  clearTraductionInProgress(semesterId, week);
  const queue = shuffle(vocabList.map(v => v.id));
  quizSession = {
    mode: 'traduction', semesterId, week,
    queue,
    index: 0,
    submitted: false,
    lastAnswer: '',
    lastResult: null,
    warning: null,
    hardcore: !!DB.settings.hardcoreMode,
    verbeFilter: filtre,
    answers: [],
    totals: { points: 0, maxPoints: queue.length * DB.settings.pointsPerWord, startedAt: Date.now() }
  };
}

// ---------- Mode "Double reponse" (lecture + sens simultanes, tache #11) ----------
// Le mot s'affiche en kanji (comme en Ecriture), mais ICI on demande de
// taper la lecture ET le sens sur le meme ecran, plutot que de les revoir
// separement dans deux modes distincts (Vocabulaire = lecture seule,
// Traduction = sens -> mot) -- plus proche d'un vrai controle de
// connaissance complete du mot. Scoring : voir scoreDoubleAnswer() plus
// haut (minimum des deux pourcentages, pas une moyenne). Namespace a
// part (DB.scoresDouble / DB.inProgressDouble), meme discipline que les
// autres modes dedies (Kanji seul, Kana, Traduction...).
function getDoubleScoreEntry(semesterId, week) {
  return (DB.scoresDouble && DB.scoresDouble[weekKey(semesterId, week)]) || null;
}
function recordDoubleSessionResult(semesterId, week, points, maxPoints, pct, dureeMs) {
  if (sessionNonClassee()) { enregistrerEntrainementLibre('double', semesterId, week, points, maxPoints, pct, dureeMs); return; }
  if (!DB.scoresDouble) DB.scoresDouble = {};
  const key = weekKey(semesterId, week);
  if (!DB.scoresDouble[key]) DB.scoresDouble[key] = { best: null, history: [] };
  const entry = DB.scoresDouble[key];
  const record = enrichirRecord({ date: new Date().toISOString(), points, maxPoints, pct, dureeMs });
  entry.history.push(record);
  majMeilleurResultat(entry, record);
}
function getValidDoubleInProgress(semesterId, week) {
  if (!DB.inProgressDouble) return null;
  const saved = DB.inProgressDouble[weekKey(semesterId, week)];
  if (!saved || !Array.isArray(saved.queue) || !Array.isArray(saved.answers)) return null;
  if (semesterId === ALEATOIRE_ID) return repriseAleatoireValide(saved); // file tiree au hasard : pas de semaine a comparer
  const vocabList = filtrerVocabParVerbe(getVocabForWeek(semesterId, week), saved.verbeFilter || 'tous');
  const currentIds = new Set(vocabList.map(v => v.id));
  const stillValid = saved.queue.length === vocabList.length && saved.queue.every(id => currentIds.has(id));
  if (!stillValid || saved.index >= saved.queue.length) return null;
  return saved;
}
function saveDoubleInProgress() {
  if (!quizSession || quizSession.mode !== 'double') return;
  if (!DB.inProgressDouble) DB.inProgressDouble = {};
  DB.inProgressDouble[weekKey(quizSession.semesterId, quizSession.week)] = {
    queue: quizSession.queue,
    index: quizSession.answers.length,
    totals: { ...quizSession.totals },
    hardcore: quizSession.hardcore,
    verbeFilter: quizSession.verbeFilter || 'tous',
    answers: quizSession.answers.slice(),
    updatedAt: new Date().toISOString()
  };
  persist();
}
function clearDoubleInProgress(semesterId, week) {
  if (semesterId === ALEATOIRE_ID) DB.aleatoireEnCours = null;
  if (DB.inProgressDouble) delete DB.inProgressDouble[weekKey(semesterId, week)];
}

function renderDoubleQuizView(container) {
  if (quizSession.index >= quizSession.queue.length) {
    const { points, maxPoints } = quizSession.totals;
    const dureeMs = dureeSessionMs(quizSession.totals);
    const pct = maxPoints > 0
      ? calculerPct(points, maxPoints)
      : 0;
    const prevEntry = getDoubleScoreEntry(quizSession.semesterId, quizSession.week);
    const prevBest = prevEntry ? prevEntry.best.pct : null;
    const improved = prevBest === null || pct > prevBest;
    if (typeof celebrerProgressionSiBesoin === 'function') setTimeout(celebrerProgressionSiBesoin, 300);
    recordDoubleSessionResult(quizSession.semesterId, quizSession.week, points, maxPoints, pct, dureeMs);
    if (window.kvtHistorique && !quizSession.historiqueNote) { quizSession.historiqueNote = true; window.kvtHistorique.enregistrerHistoriqueSession(DB, quizSession, 'double', { pct, points, maxPoints, dureeMs, difficulte: difficulteDeSession(quizSession) }); }
    clearDoubleInProgress(quizSession.semesterId, quizSession.week);
    persist();
    // Classement de classe, mode 'double' (rang 5, #16).
    if (typeof window.kvtPushScore === 'function') {
      pousserMeilleurScore(getDoubleScoreEntry(quizSession.semesterId, quizSession.week), quizSession.semesterId, quizSession.week, 'double');
    }    // Synchronise aussi l'instantane du graphique hexagonal (deplace vers
    // le Profil public, demande de Paul le 23/09/2026) : ce mode vient de
    // faire bouger au moins un des 6 axes, autant le repousser tout de
    // suite plutot que d'attendre une visite sur son propre profil.
    if (typeof window.kvtPushHexagoneStats === 'function' && typeof getHexagoneStats === 'function') {
      window.kvtPushHexagoneStats(getHexagoneStats());
    }
    if (typeof kvtSnapshotHistorique === 'function') kvtSnapshotHistorique();
    const semLabel = getSemester(quizSession.semesterId).label;
    const etat = pct >= 100 ? 'perfect' : (pct >= 70 ? 'good' : 'low');
    const badge = sessionNonClassee() ? htmlBadgeNonClasse() : improved
      ? `<div class="kvt-result__badge">Record -- nouveau meilleur score</div>`
      : (prevBest !== null ? `<div class="kvt-result__badge">Meilleur score : ${formatPct(prevBest)}</div>` : '');
    container.innerHTML = `
      <h2>Double réponse -- ${escapeHtml(titreSemaineSession(quizSession))}</h2>
      <div class="kvt-result kvt-result--${etat}">
        ${badge}
        <div class="kvt-result__pct">${formatPct(pct)}</div>
        <div class="kvt-result__points">${points} / ${maxPoints} points</div>
        ${htmlExtrasResultat(quizSession, getDoubleScoreEntry(quizSession.semesterId, quizSession.week))}
        ${dureeMs !== null ? `<div class="kvt-result__duree">Termine en ${formatDuree(dureeMs)}</div>` : ''}
        ${htmlBoutonSemaineSuivante(quizSession)}
        ${htmlBoutonRecommencerFin()}
        <button class="kvt-result__btn" type="button" id="btnBackDoubleReview">Retour au tableau de bord</button>
      </div>
      ${htmlRecapReponses(quizSession)}
    `;
    if (typeof ajouterClassementResultat === 'function') ajouterClassementResultat(container, 'double', quizSession.semesterId, quizSession.week);
    $('#btnBackDoubleReview').addEventListener('click', () => {
      quizSession = null;
      switchView('dashboard');
    });
    brancherRecommencerFin();
    brancherSemaineSuivante('double', quizSession);
    return;
  }

  const vocabId = quizSession.queue[quizSession.index];
  const v = DB.vocab.find(x => x.id === vocabId);
  const progressPct = Math.round((quizSession.index / quizSession.queue.length) * 100);

  container.innerHTML = `
    <h2>Double réponse -- ${escapeHtml(titreSemaineSession(quizSession))}</h2>
    <div class="flashcard-wrap">
      <div class="session-progress">
        <div style="font-size:12px; color:var(--muted);">${quizSession.index + 1} / ${quizSession.queue.length}</div>
        <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
      </div>
      <div class="flashcard">
        <div class="front-word${classeTailleMot(v.mot)}">${escapeHtml(v.mot)}</div>${indiceQuestionHtml(v)}
        <div class="hint">Lecture ET sens attendus -- les deux doivent etre justes pour marquer des points.</div>
        ${!quizSession.submitted ? `
          ${quizSession.warning ? `<div class="quiz-feedback bad" style="margin-top:12px;">${escapeHtml(quizSession.warning)}${htmlBoutonPasser()}</div>` : ''}
          <div class="answer-input-wrap double-answer-wrap">
            <input id="answerInputDoubleLecture" type="text" placeholder="Lecture (hiragana/katakana)" style="margin-top:16px; width:280px; text-align:center; font-size:18px;"/>
            <input id="answerInputDoubleSens" type="text" placeholder="Sens (en français)" style="margin-top:10px; width:280px; text-align:center; font-size:18px;"/>
          </div>
        ` : quizSession.hardcore ? `
          <div class="quiz-feedback mid" style="margin-top:16px;">
            Reponses enregistrees. Correction disponible a la fin de la session.
          </div>
        ` : `
          <div class="back-reading">${escapeHtml(v.lecture)}${registreBadge(v)} ${boutonAudioMot(v)}</div>
          <div class="back-meaning">${escapeHtml(v.sens)}</div>
          ${htmlPhraseExemple(v)}
          <div class="quiz-feedback ${quizSession.lastResult.pct >= 0.99 ? 'good' : (quizSession.lastResult.pct >= 0.6 ? 'mid' : 'bad')}">
            Lecture : "${escapeHtml(quizSession.lastAnswer.lecture) || '(vide)'}" (${Math.round(quizSession.lastResult.lecture.pct * 100)}%) ·
            Sens : "${escapeHtml(quizSession.lastAnswer.sens) || '(vide)'}" (${Math.round(quizSession.lastResult.sens.pct * 100)}%)
            -- ${quizSession.lastResult.points}/${DB.settings.pointsPerWord} points
          </div>
        `}
      </div>
      ${!quizSession.submitted ? `
        <button class="primary" id="btnSubmitDouble" style="margin-top:18px;">Valider</button>
      ` : `
        <button class="primary" id="btnNextDouble" style="margin-top:18px;">Mot suivant</button>
      `}
      <div class="quiz-actions-bas"><button class="secondary btn-recommencer-session" type="button">Recommencer</button><button class="secondary" id="btnQuitDoubleQuiz">Quitter la session</button></div>
    </div>
  `;

  if (!quizSession.submitted) {
    const inputLecture = $('#answerInputDoubleLecture');
    const inputSens = $('#answerInputDoubleSens');
    inputLecture.focus();
    activerSaisieKanaDirecte(inputLecture, false);
    const submit = (passer) => {
      const valLecture = finaliserKana(inputLecture.value, false);
      const valSens = inputSens.value;
      if (passer !== true && !valLecture.trim() && !valSens.trim()) { quizSession.warning = MSG_REPONSE_VIDE; renderReview(); return; }
      if (aDesLettresLatines(valLecture)) { quizSession.warning = "Ta lecture contient des lettres latines qui n'ont pas pu être converties en kana. Corrige-la."; renderReview(); return; }
      quizSession.warning = null;
      const result = scoreDoubleAnswer(valLecture, valSens, v);
      quizSession.submitted = true;
      quizSession.lastAnswer = { lecture: valLecture, sens: valSens };
      quizSession.lastResult = result;
      quizSession.totals.points += result.points;
      noterActivite(quizSession.totals);
      quizSession.answers.push({ mot: v.mot, lecture: v.lecture, sens: v.sens, userAnswerLecture: valLecture, userAnswerSens: valSens, points: result.points, pct: result.pct });
      recordWordAttempt(v.id, result.pct);
      if (typeof gagnerXp === 'function') gagnerXp(result.points, quizSession.semesterId);
      if (typeof gagnerPieces === 'function') gagnerPieces(result.points, quizSession.semesterId);
      if (typeof mettreAJourStreak === 'function') mettreAJourStreak();
      saveDoubleInProgress();
      renderReview();
    };
    // Entree dans le champ Lecture -> passe au champ Sens (encore un champ a
    // remplir, pas de validation) ; Entree dans le champ Sens -> valide les
    // deux d'un coup. Meme garde IME (isComposing/229) que partout ailleurs.
    inputLecture.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      inputSens.focus();
    });
    inputSens.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.isComposing || e.keyCode === 229) return;
      submit();
    });
    $('#btnSubmitDouble').addEventListener('click', () => submit());
    brancherBoutonPasser(submit);
  } else {
    const nextBtn = $('#btnNextDouble');
    setTimeout(() => nextBtn.focus(), 0);
    nextBtn.addEventListener('click', () => {
      quizSession.index++;
      quizSession.submitted = false;
      quizSession.warning = null;
      renderReview();
    });
  }

  $('#btnQuitDoubleQuiz').addEventListener('click', () => {
    quizSession = null;
    switchView('dashboard'); // retour au tableau (demande de Paul 17/10/2026)
  });
}

function startDoubleQuiz(semesterId, week, forceRestart, verbeFilter) {
  const filtre = verbeFilter || 'tous';
  const vocabList = filtrerVocabParVerbe(getVocabForWeek(semesterId, week), filtre);
  const saved = forceRestart ? null : getValidDoubleInProgress(semesterId, week);
  if (saved) {
    quizSession = {
      mode: 'double', semesterId, week,
      queue: saved.queue,
      index: saved.index,
      submitted: false,
      lastAnswer: { lecture: '', sens: '' },
      lastResult: null,
      warning: null,
      hardcore: saved.hardcore,
      verbeFilter: saved.verbeFilter || 'tous',
      answers: saved.answers.slice(),
      totals: { ...saved.totals }
    };
    return;
  }
  clearDoubleInProgress(semesterId, week);
  const queue = shuffle(vocabList.map(v => v.id));
  quizSession = {
    mode: 'double', semesterId, week,
    queue,
    index: 0,
    submitted: false,
    lastAnswer: { lecture: '', sens: '' },
    lastResult: null,
    warning: null,
    hardcore: !!DB.settings.hardcoreMode,
    verbeFilter: filtre,
    answers: [],
    totals: { points: 0, maxPoints: queue.length * DB.settings.pointsPerWord, startedAt: Date.now() }
  };
}

// ---------- Mode "Vocabulaire pratique" (compteurs, couleurs, heure) ----------
// Contenu thematique nouveau (17/09/2026, demande de Paul), hors programme
// JLPT/Cursus -- pas de semestre/semaine, juste un theme. Meme direction
// que le mode Vocabulaire de base (mot affiche -> lecture attendue),
// notation via scoreAnswer(). Namespace a part (DB.scoresPratique /
// DB.inProgressPratique), jamais melange avec DB.scores. Pas d'appel a
// recordWordAttempt() ici : ce vocabulaire ne vit pas dans DB.vocab, le
// melanger aux stats par mot du programme creerait des entrees orphelines.
const PRATIQUE_THEMES = [
  { id: 'compteurs', label: 'Compteurs 1' },
  { id: 'compteurs2', label: 'Compteurs 2' },
  { id: 'couleurs', label: 'Couleurs' },
  { id: 'heure', label: 'Heure' },
  { id: 'temps', label: 'Temps 1 (jours)' },
  { id: 'temps2', label: 'Temps 2 (mois, années)' },
  { id: 'nombres', label: 'Nombres' },
  { id: 'verbes1', label: 'Verbes 1 (て, ない, た, たい)' },
  { id: 'verbes2', label: 'Verbes 2 (potentiel, impératif…)' },
  { id: 'verbes3', label: 'Verbes 3 (たら, と, style neutre)' },
  { id: 'verbes4', label: 'Verbes 4 (auxiliaires en て)' },
  { id: 'grammaire', label: 'Grammaire (つもり, かもしれない…)' },
  { id: 'conjugaison', label: 'Conjugaison (toutes les formes)' },
  { id: 'expressions-te', label: 'Expressions en て (traduction)' },
  { id: 'gram1', label: 'Grammaire A (comparaison, phrases, propositions)' },
  { id: 'gram2', label: 'Grammaire B (formes, perception, conditions)' },
  { id: 'gram3', label: 'Grammaire C (つもり, はず, そうだ, らしい…)' }
];
const PRATIQUE_VOCAB = [{"id":"pr-compteurs-01","theme":"compteurs","mot":"一つ","lecture":"ひとつ","sens":"un (objet, générique)","note":"Série « objets en général » : ひとつ, ふたつ, みっつ… (lectures japonaises). Elle sert quand on ne connaît pas le bon compteur, mais seulement de 1 à 10.","sujet":"Compteur générique つ (objets)","rappel":"Série japonaise : ひとつ, ふたつ, みっつ… jusqu'à 9 (ここのつ). 10 = とお, sans つ."},{"id":"pr-compteurs-02","theme":"compteurs","mot":"二つ","lecture":"ふたつ","sens":"deux (objets, générique)","sujet":"Compteur générique つ (objets)","rappel":"Série japonaise : ひとつ, ふたつ, みっつ… jusqu'à 9 (ここのつ). 10 = とお, sans つ."},{"id":"pr-compteurs-03","theme":"compteurs","mot":"三つ","lecture":"みっつ","sens":"trois (objets, générique)","sujet":"Compteur générique つ (objets)","rappel":"Série japonaise : ひとつ, ふたつ, みっつ… jusqu'à 9 (ここのつ). 10 = とお, sans つ."},{"id":"pr-compteurs-04","theme":"compteurs","mot":"四つ","lecture":"よっつ","sens":"quatre (objets, générique)","sujet":"Compteur générique つ (objets)","rappel":"Série japonaise : ひとつ, ふたつ, みっつ… jusqu'à 9 (ここのつ). 10 = とお, sans つ."},{"id":"pr-compteurs-05","theme":"compteurs","mot":"五つ","lecture":"いつつ","sens":"cinq (objets, générique)","sujet":"Compteur générique つ (objets)","rappel":"Série japonaise : ひとつ, ふたつ, みっつ… jusqu'à 9 (ここのつ). 10 = とお, sans つ."},{"id":"pr-compteurs-06","theme":"compteurs","mot":"六つ","lecture":"むっつ","sens":"six (objets, générique)","sujet":"Compteur générique つ (objets)","rappel":"Série japonaise : ひとつ, ふたつ, みっつ… jusqu'à 9 (ここのつ). 10 = とお, sans つ."},{"id":"pr-compteurs-07","theme":"compteurs","mot":"七つ","lecture":"ななつ","sens":"sept (objets, générique)","sujet":"Compteur générique つ (objets)","rappel":"Série japonaise : ひとつ, ふたつ, みっつ… jusqu'à 9 (ここのつ). 10 = とお, sans つ."},{"id":"pr-compteurs-08","theme":"compteurs","mot":"八つ","lecture":"やっつ","sens":"huit (objets, générique)","sujet":"Compteur générique つ (objets)","rappel":"Série japonaise : ひとつ, ふたつ, みっつ… jusqu'à 9 (ここのつ). 10 = とお, sans つ."},{"id":"pr-compteurs-09","theme":"compteurs","mot":"九つ","lecture":"ここのつ","sens":"neuf (objets, générique)","note":"9 se lit ここの (pas きゅう) devant つ : ここのつ.","sujet":"Compteur générique つ (objets)","rappel":"Série japonaise : ひとつ, ふたつ, みっつ… jusqu'à 9 (ここのつ). 10 = とお, sans つ."},{"id":"pr-compteurs-10","theme":"compteurs","mot":"十","lecture":"とお","sens":"dix (objets, générique)","note":"Exception : 10 se lit とお tout seul (pas とおつ). À partir de 11, on passe aux compteurs avec les nombres chinois (十一個…).","sujet":"Compteur générique つ (objets)","rappel":"Série japonaise : ひとつ, ふたつ, みっつ… jusqu'à 9 (ここのつ). 10 = とお, sans つ."},{"id":"pr-compteurs-11","theme":"compteurs","mot":"一人","lecture":"ひとり","sens":"une personne","note":"人 : exceptions pour 1 et 2 personnes → ひとり, ふたり. À partir de 3 : 〜にん (さんにん, よにん, ごにん…).","sujet":"Compteur 人 (personnes)","rappel":"1 = ひとり, 2 = ふたり ; dès 3 : nombre + にん (4 = よにん)."},{"id":"pr-compteurs-12","theme":"compteurs","mot":"二人","lecture":"ふたり","sens":"deux personnes","note":"Exception : ふたり (pas ににん). Avec 一人 (ひとり), ce sont les deux seuls cas irréguliers.","sujet":"Compteur 人 (personnes)","rappel":"1 = ひとり, 2 = ふたり ; dès 3 : nombre + にん (4 = よにん)."},{"id":"pr-compteurs-13","theme":"compteurs","mot":"三人","lecture":"さんにん","sens":"trois personnes","note":"À partir de 3, on revient au régulier : さんにん.","sujet":"Compteur 人 (personnes)","rappel":"1 = ひとり, 2 = ふたり ; dès 3 : nombre + にん (4 = よにん)."},{"id":"pr-compteurs-14","theme":"compteurs","mot":"四人","lecture":"よにん","sens":"quatre personnes","note":"4 se lit よ (pas し ni よん) devant にん : よにん.","sujet":"Compteur 人 (personnes)","rappel":"1 = ひとり, 2 = ふたり ; dès 3 : nombre + にん (4 = よにん)."},{"id":"pr-compteurs-15","theme":"compteurs","mot":"五人","lecture":"ごにん","sens":"cinq personnes","note":"Cas régulier : ごにん, sans changement de son.","sujet":"Compteur 人 (personnes)","rappel":"1 = ひとり, 2 = ふたり ; dès 3 : nombre + にん (4 = よにん)."},{"id":"pr-compteurs-16","theme":"compteurs","mot":"何人","lecture":"なんにん","sens":"combien de personnes","note":"何 se lit なん devant にん : なんにん.","sujet":"Compteur 人 (personnes)","rappel":"1 = ひとり, 2 = ふたり ; dès 3 : nombre + にん (4 = よにん)."},{"id":"pr-compteurs-17","theme":"compteurs","mot":"一本","lecture":"いっぽん","sens":"un (objet long/cylindrique)","note":"本 : objets longs et fins (stylo, bouteille, arbre, parapluie). 1 → いっぽん, 6 → ろっぽん, 8 → はっぽん, 10 → じゅっぽん ; 3 et 何 → ぼん (さんぼん, なんぼん) ; 2, 4, 5, 7, 9 → ほん.","sujet":"Compteur 本 (objets longs et fins)","rappel":"1, 6, 8, 10 → ぽん (いっぽん, ろっぽん…) ; 3 et 何 → ぼん ; les autres → ほん."},{"id":"pr-compteurs-18","theme":"compteurs","mot":"二本","lecture":"にほん","sens":"deux (objets longs)","note":"2 : régulier, ほん (にほん).","sujet":"Compteur 本 (objets longs et fins)","rappel":"1, 6, 8, 10 → ぽん (いっぽん, ろっぽん…) ; 3 et 何 → ぼん ; les autres → ほん."},{"id":"pr-compteurs-19","theme":"compteurs","mot":"三本","lecture":"さんぼん","sens":"trois (objets longs)","note":"Après さん, ほん devient ぼん : さんぼん (comme なんぼん).","sujet":"Compteur 本 (objets longs et fins)","rappel":"1, 6, 8, 10 → ぽん (いっぽん, ろっぽん…) ; 3 et 何 → ぼん ; les autres → ほん."},{"id":"pr-compteurs-20","theme":"compteurs","mot":"一枚","lecture":"いちまい","sens":"un (objet plat/feuille)","note":"枚 : objets plats et fins (feuille, billet, chemise, assiette, ticket). Toujours まい, aucune irrégularité.","sujet":"Compteur 枚 (objets plats)","rappel":"Régulier : nombre + まい (いちまい, にまい, さんまい…)."},{"id":"pr-compteurs-21","theme":"compteurs","mot":"二枚","lecture":"にまい","sens":"deux (objets plats)","sujet":"Compteur 枚 (objets plats)","rappel":"Régulier : nombre + まい (いちまい, にまい, さんまい…)."},{"id":"pr-compteurs-22","theme":"compteurs","mot":"三枚","lecture":"さんまい","sens":"trois (objets plats)","sujet":"Compteur 枚 (objets plats)","rappel":"Régulier : nombre + まい (いちまい, にまい, さんまい…)."},{"id":"pr-compteurs-23","theme":"compteurs","mot":"一匹","lecture":"いっぴき","sens":"un (petit animal)","note":"匹 : petits animaux (chat, chien, poisson, insecte). 1 → いっぴき, 6 → ろっぴき, 8 → はっぴき, 10 → じゅっぴき ; 3 et 何 → びき ; autres → ひき.","sujet":"Compteur 匹 (petits animaux)","rappel":"1, 6, 8, 10 → ぴき ; 3 et 何 → びき ; les autres → ひき."},{"id":"pr-compteurs-24","theme":"compteurs","mot":"二匹","lecture":"にひき","sens":"deux (petits animaux)","note":"2 : régulier, ひき (にひき).","sujet":"Compteur 匹 (petits animaux)","rappel":"1, 6, 8, 10 → ぴき ; 3 et 何 → びき ; les autres → ひき."},{"id":"pr-compteurs-25","theme":"compteurs","mot":"三匹","lecture":"さんびき","sens":"trois (petits animaux)","note":"Après さん, ひき devient びき : さんびき (comme なんびき).","sujet":"Compteur 匹 (petits animaux)","rappel":"1, 6, 8, 10 → ぴき ; 3 et 何 → びき ; les autres → ひき."},{"id":"pr-compteurs-26","theme":"compteurs","mot":"一冊","lecture":"いっさつ","sens":"un (livre/cahier)","note":"冊 : livres, cahiers, magazines. 1 → いっさつ, 8 → はっさつ, 10 → じゅっさつ ; les autres sont réguliers (にさつ, さんさつ…).","sujet":"Compteur 冊 (livres, cahiers)","rappel":"1, 8, 10 → いっさつ, はっさつ, じゅっさつ ; les autres → さつ."},{"id":"pr-compteurs-27","theme":"compteurs","mot":"二冊","lecture":"にさつ","sens":"deux (livres/cahiers)","note":"2 : régulier, さつ (にさつ).","sujet":"Compteur 冊 (livres, cahiers)","rappel":"1, 8, 10 → いっさつ, はっさつ, じゅっさつ ; les autres → さつ."},{"id":"pr-compteurs-28","theme":"compteurs","mot":"一台","lecture":"いちだい","sens":"un (véhicule/machine)","note":"台 : machines et véhicules (voiture, ordinateur, vélo, télé). Régulier : いちだい, にだい, さんだい…","sujet":"Compteur 台 (machines, véhicules)","rappel":"Régulier : nombre + だい (いちだい, にだい…)."},{"id":"pr-compteurs-29","theme":"compteurs","mot":"二台","lecture":"にだい","sens":"deux (véhicules/machines)","sujet":"Compteur 台 (machines, véhicules)","rappel":"Régulier : nombre + だい (いちだい, にだい…)."},{"id":"pr-compteurs-30","theme":"compteurs","mot":"一階","lecture":"いっかい","sens":"rez-de-chaussée (1er niveau)","note":"階 : étages. 1 → いっかい, 6 → ろっかい, 8 → はっかい, 10 → じゅっかい ; 3 et 何 → がい (さんがい, なんがい). À l'oral, 一階 sonne comme 一回 (une fois).","sujet":"Compteur 階 (étages)","rappel":"1, 6, 8, 10 → っかい ; 3 et 何 → がい (さんがい) ; les autres → かい. 一階 = rez-de-chaussée."},{"id":"pr-compteurs-31","theme":"compteurs","mot":"二階","lecture":"にかい","sens":"1er étage (2e niveau)","note":"2 : régulier, かい (にかい).","sujet":"Compteur 階 (étages)","rappel":"1, 6, 8, 10 → っかい ; 3 et 何 → がい (さんがい) ; les autres → かい. 一階 = rez-de-chaussée."},{"id":"pr-compteurs-32","theme":"compteurs","mot":"三階","lecture":"さんがい","sens":"2e étage (3e niveau)","note":"Après さん, かい devient がい : さんがい (comme なんがい).","sujet":"Compteur 階 (étages)","rappel":"1, 6, 8, 10 → っかい ; 3 et 何 → がい (さんがい) ; les autres → かい. 一階 = rez-de-chaussée."},{"id":"pr-compteurs-33","theme":"compteurs","mot":"何階","lecture":"なんがい","sens":"quel étage","note":"何階 se lit なんがい (voisé), alors que 何回 (combien de fois) se lit なんかい.","sujet":"Compteur 階 (étages)","rappel":"1, 6, 8, 10 → っかい ; 3 et 何 → がい (さんがい) ; les autres → かい. 一階 = rez-de-chaussée."},{"id":"pr-compteurs-34","theme":"compteurs","mot":"一回","lecture":"いっかい","sens":"une fois","note":"回 : nombre de fois. 1 → いっかい, 6 → ろっかい, 8 → はっかい, 10 → じゅっかい. Contrairement à 階, pas de voisement : さんかい, なんかい.","sujet":"Compteur 回 (nombre de fois)","rappel":"1, 6, 8, 10 → っかい (いっかい…) ; les autres → かい. Pas de voisement (さんかい, なんかい)."},{"id":"pr-compteurs-35","theme":"compteurs","mot":"二回","lecture":"にかい","sens":"deux fois","note":"2 : régulier, かい (にかい).","sujet":"Compteur 回 (nombre de fois)","rappel":"1, 6, 8, 10 → っかい (いっかい…) ; les autres → かい. Pas de voisement (さんかい, なんかい)."},{"id":"pr-compteurs-36","theme":"compteurs","mot":"何回","lecture":"なんかい","sens":"combien de fois","note":"Pas de voisement ici : なんかい (≠ なんがい pour les étages).","sujet":"Compteur 回 (nombre de fois)","rappel":"1, 6, 8, 10 → っかい (いっかい…) ; les autres → かい. Pas de voisement (さんかい, なんかい)."},{"id":"pr-compteurs-37","theme":"compteurs","mot":"一歳","lecture":"いっさい","sens":"un an (âge)","note":"歳 : âge. 1 → いっさい, 8 → はっさい, 10 → じゅっさい ; les autres sont réguliers (にさい, さんさい…). Exception : 20 ans = はたち.","sujet":"Compteur 歳 (âge)","rappel":"1, 8, 10 → いっさい, はっさい, じゅっさい ; 20 ans = はたち ; les autres → さい."},{"id":"pr-compteurs-38","theme":"compteurs","mot":"二十歳","lecture":"はたち","sens":"vingt ans","note":"Exception : 20 ans se dit はたち (pas にじゅっさい). À retenir par cœur : c'est aussi l'âge de la majorité.","sujet":"Compteur 歳 (âge)","rappel":"1, 8, 10 → いっさい, はっさい, じゅっさい ; 20 ans = はたち ; les autres → さい."},{"id":"pr-compteurs-39","theme":"compteurs","mot":"何歳","lecture":"なんさい","sens":"quel âge","note":"何 + さい : なんさい (« quel âge ? »). Plus poli : おいくつ.","sujet":"Compteur 歳 (âge)","rappel":"1, 8, 10 → いっさい, はっさい, じゅっさい ; 20 ans = はたち ; les autres → さい."},{"id":"pr-compteurs-40","theme":"compteurs","mot":"一個","lecture":"いっこ","sens":"un (objet rond/compact)","note":"個 : objets ronds ou compacts (œuf, orange, pomme, gomme). 1 → いっこ, 6 → ろっこ, 8 → はっこ, 10 → じゅっこ (ou じっこ) ; les autres sont réguliers (にこ, さんこ…).","sujet":"Compteur 個 (objets ronds, compacts)","rappel":"1, 6, 8, 10 → いっこ, ろっこ, はっこ, じゅっこ ; les autres → こ."},{"id":"pr-compteurs-41","theme":"compteurs","mot":"二個","lecture":"にこ","sens":"deux (objets ronds/compacts)","note":"2 : régulier, こ (にこ).","sujet":"Compteur 個 (objets ronds, compacts)","rappel":"1, 6, 8, 10 → いっこ, ろっこ, はっこ, じゅっこ ; les autres → こ."},{"id":"pr-compteurs-42","theme":"compteurs","mot":"三個","lecture":"さんこ","sens":"trois (objets ronds/compacts)","note":"3 : régulier, pas de changement de son (さんこ).","sujet":"Compteur 個 (objets ronds, compacts)","rappel":"1, 6, 8, 10 → いっこ, ろっこ, はっこ, じゅっこ ; les autres → こ."},{"id":"pr-compteurs-43","theme":"compteurs","mot":"六個","lecture":"ろっこ","sens":"six (objets ronds/compacts)","note":"6 → ろっこ : le く de ろく tombe et le こ est précédé d'un petit っ.","sujet":"Compteur 個 (objets ronds, compacts)","rappel":"1, 6, 8, 10 → いっこ, ろっこ, はっこ, じゅっこ ; les autres → こ."},{"id":"pr-compteurs-44","theme":"compteurs","mot":"八個","lecture":"はっこ","sens":"huit (objets ronds/compacts)","note":"8 → はっこ : はち devient はっ devant こ.","sujet":"Compteur 個 (objets ronds, compacts)","rappel":"1, 6, 8, 10 → いっこ, ろっこ, はっこ, じゅっこ ; les autres → こ."},{"id":"pr-compteurs-45","theme":"compteurs","mot":"十個","lecture":"じゅっこ","sens":"dix (objets ronds/compacts)","note":"10 → じゅっこ (じっこ est aussi accepté à l'oral). Même mécanisme que pour 本, 冊, 回…","sujet":"Compteur 個 (objets ronds, compacts)","rappel":"1, 6, 8, 10 → いっこ, ろっこ, はっこ, じゅっこ ; les autres → こ."},{"id":"pr-compteurs-46","theme":"compteurs","mot":"何個","lecture":"なんこ","sens":"combien (objets ronds/compacts)","note":"何 + こ : なんこ, pas de voisement.","sujet":"Compteur 個 (objets ronds, compacts)","rappel":"1, 6, 8, 10 → いっこ, ろっこ, はっこ, じゅっこ ; les autres → こ."},{"id":"pr-compteurs-52","theme":"compteurs","mot":"一羽","lecture":"いちわ","sens":"un (oiseau / lapin)","note":"羽 : oiseaux (et, par tradition, lapins). Il se lit わ, ば ou ぱ selon le chiffre. 1 → いちわ, 2 → にわ, 3 → さんば, 6 → ろっぱ, 10 → じゅっぱ.","sujet":"Compteur 羽 (oiseaux)","rappel":"Se lit わ, ば ou ぱ : 3 et 何 → ば ; 6, 8, 10 → ぱ ; les autres → わ."},{"id":"pr-compteurs-53","theme":"compteurs","mot":"三羽","lecture":"さんば","sens":"trois (oiseaux)","note":"Après さん, わ devient ば : さんば (comme なんば).","sujet":"Compteur 羽 (oiseaux)","rappel":"Se lit わ, ば ou ぱ : 3 et 何 → ば ; 6, 8, 10 → ぱ ; les autres → わ."},{"id":"pr-compteurs-54","theme":"compteurs","mot":"六羽","lecture":"ろっぱ","sens":"six (oiseaux)","note":"6 → ろっぱ : le わ devient ぱ après le petit っ.","sujet":"Compteur 羽 (oiseaux)","rappel":"Se lit わ, ば ou ぱ : 3 et 何 → ば ; 6, 8, 10 → ぱ ; les autres → わ."},{"id":"pr-compteurs-55","theme":"compteurs","mot":"十羽","lecture":"じゅっぱ","sens":"dix (oiseaux)","note":"10 → じゅっぱ (じっぱ aussi). Même schéma que 六羽.","sujet":"Compteur 羽 (oiseaux)","rappel":"Se lit わ, ば ou ぱ : 3 et 何 → ば ; 6, 8, 10 → ぱ ; les autres → わ."},{"id":"pr-compteurs-56","theme":"compteurs","mot":"何羽","lecture":"なんば","sens":"combien (oiseaux)","note":"何 + 羽 : なんば (ば, comme pour 3).","sujet":"Compteur 羽 (oiseaux)","rappel":"Se lit わ, ば ou ぱ : 3 et 何 → ば ; 6, 8, 10 → ぱ ; les autres → わ."},{"id":"pr-compteurs-58","theme":"compteurs","mot":"一頭","lecture":"いっとう","sens":"un (grand animal)","note":"頭 : grands animaux (cheval, vache, éléphant). 1 → いっとう, 8 → はっとう, 10 → じゅっとう ; les autres sont réguliers (にとう, さんとう…).","sujet":"Compteur 頭 (grands animaux)","rappel":"Nombre + とう ; 1, 8, 10 → いっとう, はっとう, じゅっとう."},{"id":"pr-compteurs-59","theme":"compteurs","mot":"三頭","lecture":"さんとう","sens":"trois (grands animaux)","note":"3 : régulier, pas de voisement (さんとう).","sujet":"Compteur 頭 (grands animaux)","rappel":"Nombre + とう ; 1, 8, 10 → いっとう, はっとう, じゅっとう."},{"id":"pr-compteurs-60","theme":"compteurs","mot":"十頭","lecture":"じゅっとう","sens":"dix (grands animaux)","note":"10 → じゅっとう (じっとう aussi).","sujet":"Compteur 頭 (grands animaux)","rappel":"Nombre + とう ; 1, 8, 10 → いっとう, はっとう, じゅっとう."},{"id":"pr-compteurs-61","theme":"compteurs","mot":"何頭","lecture":"なんとう","sens":"combien (grands animaux)","note":"何 + 頭 : なんとう. Attention : 頭 tout seul = あたま (tête), mais comme compteur on lit トウ.","sujet":"Compteur 頭 (grands animaux)","rappel":"Nombre + とう ; 1, 8, 10 → いっとう, はっとう, じゅっとう."},{"id":"pr-compteurs-62","theme":"compteurs","mot":"一名","lecture":"いちめい","sens":"une personne (formel)","note":"名 : compter les personnes de façon formelle (réservations, annonces, rapports). Totalement régulier : いちめい, にめい, さんめい… Pas d'exception comme ひとり/ふたり avec 人.","sujet":"Compteur 名 (personnes, formel)","rappel":"Régulier : nombre + めい (いちめい, にめい…). Plus formel que 人."},{"id":"pr-compteurs-63","theme":"compteurs","mot":"二名","lecture":"にめい","sens":"deux personnes (formel)","note":"Régulier : にめい (≠ ふたり).","sujet":"Compteur 名 (personnes, formel)","rappel":"Régulier : nombre + めい (いちめい, にめい…). Plus formel que 人."},{"id":"pr-compteurs-64","theme":"compteurs","mot":"十名","lecture":"じゅうめい","sens":"dix personnes (formel)","note":"10 : じゅうめい, pas de petit っ devant め.","sujet":"Compteur 名 (personnes, formel)","rappel":"Régulier : nombre + めい (いちめい, にめい…). Plus formel que 人."},{"id":"pr-compteurs-65","theme":"compteurs","mot":"何名","lecture":"なんめい","sens":"combien de personnes (formel)","note":"Au restaurant : 何名様ですか ? = « Vous êtes combien ? ».","sujet":"Compteur 名 (personnes, formel)","rappel":"Régulier : nombre + めい (いちめい, にめい…). Plus formel que 人."},{"id":"pr-compteurs-66","theme":"compteurs","mot":"数名","lecture":"すうめい","sens":"quelques personnes (formel)","note":"数 (すう) = quelques, plusieurs.","sujet":"Compteur 名 (personnes, formel)","rappel":"Régulier : nombre + めい (いちめい, にめい…). Plus formel que 人."},{"id":"pr-compteurs-67","theme":"compteurs2","mot":"一度","lecture":"いちど","sens":"une fois / un degré","note":"度 : fois (plus soutenu que 回) et degrés (température, angle). Régulier : いちど, にど, さんど…","sujet":"Compteur 度 (fois, degrés)","rappel":"Régulier : nombre + ど. Sert pour les fois (plus soutenu que 回) et les degrés (température, angle)."},{"id":"pr-compteurs-68","theme":"compteurs2","mot":"二度","lecture":"にど","sens":"deux fois / deux degrés","note":"Cas régulier : にど, sans changement de son.","sujet":"Compteur 度 (fois, degrés)","rappel":"Régulier : nombre + ど. Sert pour les fois (plus soutenu que 回) et les degrés (température, angle)."},{"id":"pr-compteurs-69","theme":"compteurs2","mot":"何度","lecture":"なんど","sens":"combien de fois / combien de degrés","note":"何度ですか ? peut demander une température ou un nombre de fois selon le contexte.","sujet":"Compteur 度 (fois, degrés)","rappel":"Régulier : nombre + ど. Sert pour les fois (plus soutenu que 回) et les degrés (température, angle)."},{"id":"pr-compteurs-70","theme":"compteurs2","mot":"三十度","lecture":"さんじゅうど","sens":"trente degrés","note":"Pour une température ou un angle, 度 se place juste après le nombre : 三十度.","sujet":"Compteur 度 (fois, degrés)","rappel":"Régulier : nombre + ど. Sert pour les fois (plus soutenu que 回) et les degrés (température, angle)."},{"id":"pr-compteurs-71","theme":"compteurs2","mot":"三十八度","lecture":"さんじゅうはちど","sens":"trente-huit degrés","note":"38 : さんじゅうはち, puis ど sans changement (38 °C = fièvre).","sujet":"Compteur 度 (fois, degrés)","rappel":"Régulier : nombre + ど. Sert pour les fois (plus soutenu que 回) et les degrés (température, angle)."},{"id":"pr-compteurs-72","theme":"compteurs2","mot":"一番","lecture":"いちばん","sens":"numéro un / le plus","note":"番 : ordre, numéro. Se lit toujours ばん (jamais はん). 一番 = n°1, mais aussi « le plus » : 一番好き = « j'aime le plus ».","sujet":"Compteur 番 (numéro, rang)","rappel":"Se lit toujours ばん : いちばん, にばん, よんばん (4 = よん)."},{"id":"pr-compteurs-73","theme":"compteurs2","mot":"二番","lecture":"にばん","sens":"numéro deux","note":"Cas régulier : にばん, sans changement de son.","sujet":"Compteur 番 (numéro, rang)","rappel":"Se lit toujours ばん : いちばん, にばん, よんばん (4 = よん)."},{"id":"pr-compteurs-74","theme":"compteurs2","mot":"三番","lecture":"さんばん","sens":"numéro trois","note":"Cas régulier : さんばん, sans changement de son.","sujet":"Compteur 番 (numéro, rang)","rappel":"Se lit toujours ばん : いちばん, にばん, よんばん (4 = よん)."},{"id":"pr-compteurs-75","theme":"compteurs2","mot":"四番","lecture":"よんばん","sens":"numéro quatre","note":"Ici 4 se lit よん (pas し) : よんばん.","sujet":"Compteur 番 (numéro, rang)","rappel":"Se lit toujours ばん : いちばん, にばん, よんばん (4 = よん)."},{"id":"pr-compteurs-76","theme":"compteurs2","mot":"何番","lecture":"なんばん","sens":"quel numéro","note":"何番ですか ? = « C'est quel numéro ? ».","sujet":"Compteur 番 (numéro, rang)","rappel":"Se lit toujours ばん : いちばん, にばん, よんばん (4 = よん)."},{"id":"pr-compteurs-77","theme":"compteurs2","mot":"一番線","lecture":"いちばんせん","sens":"voie / quai n°1","note":"線 (セン) : ligne, voie ferrée. 〜番線 = numéro de voie ou de quai dans une gare : 1 + 番 = いちばん, puis せん.","sujet":"Compteur 番線 (voies, quais)","rappel":"Nombre + ばんせん : numéro de voie ou de quai (いちばんせん, さんばんせん)."},{"id":"pr-compteurs-78","theme":"compteurs2","mot":"三番線","lecture":"さんばんせん","sens":"voie / quai n°3","note":"Cas régulier : さんばんせん, sans changement de son.","sujet":"Compteur 番線 (voies, quais)","rappel":"Nombre + ばんせん : numéro de voie ou de quai (いちばんせん, さんばんせん)."},{"id":"pr-compteurs-79","theme":"compteurs2","mot":"何番線","lecture":"なんばんせん","sens":"quelle voie / quel quai","note":"何番線ですか ? = « C'est quel quai ? ».","sujet":"Compteur 番線 (voies, quais)","rappel":"Nombre + ばんせん : numéro de voie ou de quai (いちばんせん, さんばんせん)."},{"id":"pr-compteurs-82","theme":"compteurs2","mot":"一期","lecture":"いっき","sens":"première période / 1er terme","note":"期 : période, terme, semestre. 1 → いっき, 6 → ろっき, 8 → はっき, 10 → じゅっき ; les autres sont réguliers (にき, さんき…).","sujet":"Compteur 期 (période, terme)","rappel":"1, 6, 8, 10 → いっき, ろっき, はっき, じゅっき ; les autres → き."},{"id":"pr-compteurs-83","theme":"compteurs2","mot":"二期","lecture":"にき","sens":"deuxième période / 2e terme","note":"Cas régulier : にき, sans changement de son.","sujet":"Compteur 期 (période, terme)","rappel":"1, 6, 8, 10 → いっき, ろっき, はっき, じゅっき ; les autres → き."},{"id":"pr-compteurs-87","theme":"compteurs2","mot":"一代","lecture":"いちだい","sens":"une génération","note":"代 : génération, époque, et aussi « frais/coût ». Régulier : いちだい, にだい, さんだい… (一代 = « de son vivant »).","sujet":"Compteur 代 (génération, âge)","rappel":"Régulier : nombre + だい (さんだい). 二十代 = la vingtaine."},{"id":"pr-compteurs-88","theme":"compteurs2","mot":"三代","lecture":"さんだい","sens":"trois générations","note":"Régulier : さんだい (3 générations de la même famille).","sujet":"Compteur 代 (génération, âge)","rappel":"Régulier : nombre + だい (さんだい). 二十代 = la vingtaine."},{"id":"pr-compteurs-89","theme":"compteurs2","mot":"二十代","lecture":"にじゅうだい","sens":"la vingtaine (20-29 ans)","note":"二十代 = les 20-29 ans (aussi : la 20e génération). Remarque : 二十 = にじゅう (pas はたち ici). 十代 = les adolescents.","sujet":"Compteur 代 (génération, âge)","rappel":"Régulier : nombre + だい (さんだい). 二十代 = la vingtaine."},{"id":"pr-compteurs-93","theme":"compteurs2","mot":"一町","lecture":"いっちょう","sens":"un chō (≈ 109 m)","note":"町 : ancienne unité de distance japonaise (1 町 ≈ 109 m). Lecture ちょう ; 1 → いっちょう (petit っ). Elle ne s'utilise plus guère qu'en lecture historique.","sujet":"Unité 町 (≈ 109 m)","rappel":"Ancienne unité de longueur : nombre + ちょう (にちょう, さんちょう)."},{"id":"pr-compteurs-94","theme":"compteurs2","mot":"二町","lecture":"にちょう","sens":"deux chō (≈ 218 m)","note":"Cas régulier : にちょう, sans changement de son.","sujet":"Unité 町 (≈ 109 m)","rappel":"Ancienne unité de longueur : nombre + ちょう (にちょう, さんちょう)."},{"id":"pr-compteurs-95","theme":"compteurs2","mot":"三町","lecture":"さんちょう","sens":"trois chō (≈ 327 m)","note":"Cas régulier : さんちょう, sans changement de son.","sujet":"Unité 町 (≈ 109 m)","rappel":"Ancienne unité de longueur : nombre + ちょう (にちょう, さんちょう)."},{"id":"pr-compteurs-96","theme":"compteurs2","mot":"一杯","lecture":"いっぱい","sens":"un verre / une tasse (ou « plein »)","note":"杯 : contenants (verre, tasse, bol, cuillerée). 1 → いっぱい, 6 → ろっぱい, 8 → はっぱい, 10 → じゅっぱい ; 3 et 何 → ばい ; autres → はい. 一杯 veut aussi dire « plein » (お腹が一杯 = j'ai le ventre plein).","sujet":"Compteur 杯 (verres, tasses)","rappel":"1, 6, 8, 10 → ぱい ; 3 et 何 → ばい ; les autres → はい."},{"id":"pr-compteurs-97","theme":"compteurs2","mot":"二杯","lecture":"にはい","sens":"deux verres / tasses","note":"2 : régulier, はい (にはい).","sujet":"Compteur 杯 (verres, tasses)","rappel":"1, 6, 8, 10 → ぱい ; 3 et 何 → ばい ; les autres → はい."},{"id":"pr-compteurs-98","theme":"compteurs2","mot":"三杯","lecture":"さんばい","sens":"trois verres / tasses","note":"Après さん, はい devient ばい : さんばい (comme なんばい).","sujet":"Compteur 杯 (verres, tasses)","rappel":"1, 6, 8, 10 → ぱい ; 3 et 何 → ばい ; les autres → はい."},{"id":"pr-compteurs-99","theme":"compteurs2","mot":"六杯","lecture":"ろっぱい","sens":"six verres / tasses","note":"6 → ろっぱい : petit っ et はい devient ぱい.","sujet":"Compteur 杯 (verres, tasses)","rappel":"1, 6, 8, 10 → ぱい ; 3 et 何 → ばい ; les autres → はい."},{"id":"pr-compteurs-100","theme":"compteurs2","mot":"十杯","lecture":"じゅっぱい","sens":"dix verres / tasses","note":"10 → じゅっぱい (じっぱい aussi).","sujet":"Compteur 杯 (verres, tasses)","rappel":"1, 6, 8, 10 → ぱい ; 3 et 何 → ばい ; les autres → はい."},{"id":"pr-compteurs-101","theme":"compteurs2","mot":"何杯","lecture":"なんばい","sens":"combien de verres / tasses","note":"何 + 杯 : なんばい (ば, comme pour 3).","sujet":"Compteur 杯 (verres, tasses)","rappel":"1, 6, 8, 10 → ぱい ; 3 et 何 → ばい ; les autres → はい."},{"id":"pr-compteurs-103","theme":"compteurs2","mot":"一点","lecture":"いってん","sens":"un point","note":"点 : points et notes (sport, examens). 1 → いってん, 8 → はってん, 10 → じゅってん ; les autres sont réguliers (にてん, さんてん…).","sujet":"Compteur 点 (points, notes)","rappel":"1, 8, 10 → いってん, はってん, じゅってん ; les autres → てん."},{"id":"pr-compteurs-104","theme":"compteurs2","mot":"三点","lecture":"さんてん","sens":"trois points","note":"Régulier : さんてん (pas de voisement avec てん).","sujet":"Compteur 点 (points, notes)","rappel":"1, 8, 10 → いってん, はってん, じゅってん ; les autres → てん."},{"id":"pr-compteurs-105","theme":"compteurs2","mot":"十点","lecture":"じゅってん","sens":"dix points","note":"10 → じゅってん (じってん aussi).","sujet":"Compteur 点 (points, notes)","rappel":"1, 8, 10 → いってん, はってん, じゅってん ; les autres → てん."},{"id":"pr-compteurs-106","theme":"compteurs2","mot":"何点","lecture":"なんてん","sens":"combien de points / quelle note","note":"何点でしたか ? = « Tu as eu combien ? ».","sujet":"Compteur 点 (points, notes)","rappel":"1, 8, 10 → いってん, はってん, じゅってん ; les autres → てん."},{"id":"pr-compteurs-108","theme":"compteurs2","mot":"百点","lecture":"ひゃくてん","sens":"cent points / 100 sur 100","note":"100 点 est la note maximale classique d'un examen au Japon : ひゃくてん (pas de changement avec てん).","sujet":"Compteur 点 (points, notes)","rappel":"1, 8, 10 → いってん, はってん, じゅってん ; les autres → てん."},{"id":"pr-compteurs-109","theme":"compteurs2","mot":"一号","lecture":"いちごう","sens":"n°1","note":"号 : numéro (chambre, numéro d'un magazine, typhon n°…). Régulier : いちごう, にごう, さんごう…","sujet":"Compteur 号 (numéro)","rappel":"Régulier : nombre + ごう (いちごう, さんごう). 号室 = numéro de chambre."},{"id":"pr-compteurs-110","theme":"compteurs2","mot":"三号","lecture":"さんごう","sens":"n°3","note":"Cas régulier : さんごう, sans changement de son.","sujet":"Compteur 号 (numéro)","rappel":"Régulier : nombre + ごう (いちごう, さんごう). 号室 = numéro de chambre."},{"id":"pr-compteurs-111","theme":"compteurs2","mot":"何号","lecture":"なんごう","sens":"quel numéro","note":"何号室 = « Quelle chambre ? ».","sujet":"Compteur 号 (numéro)","rappel":"Régulier : nombre + ごう (いちごう, さんごう). 号室 = numéro de chambre."},{"id":"pr-compteurs-112","theme":"compteurs2","mot":"二百一号室","lecture":"にひゃくいちごうしつ","sens":"chambre 201","note":"号室 : numéro de chambre (室 = pièce, しつ). 201 = 二百一. Attention aux centaines : 300 = さんびゃく, 600 = ろっぴゃく, 800 = はっぴゃく.","sujet":"Compteur 号 (numéro)","rappel":"Régulier : nombre + ごう (いちごう, さんごう). 号室 = numéro de chambre."},{"id":"pr-compteurs-113","theme":"compteurs2","mot":"三期","lecture":"さんき","sens":"troisième période / 3e terme","note":"Régulier : さんき (pas de changement de son).","sujet":"Compteur 期 (période, terme)","rappel":"1, 6, 8, 10 → いっき, ろっき, はっき, じゅっき ; les autres → き."},{"id":"pr-compteurs-114","theme":"compteurs2","mot":"六期","lecture":"ろっき","sens":"sixième période / 6e terme","note":"6 → ろっき : le く de ろく tombe et on double le き.","sujet":"Compteur 期 (période, terme)","rappel":"1, 6, 8, 10 → いっき, ろっき, はっき, じゅっき ; les autres → き."},{"id":"pr-compteurs-115","theme":"compteurs2","mot":"十代","lecture":"じゅうだい","sens":"les 10-19 ans / dixième génération","note":"十代 = les adolescents (10-19 ans) ; aussi la 10e génération. Même schéma que 二十代 (la vingtaine).","sujet":"Compteur 代 (génération, âge)","rappel":"Régulier : nombre + だい (さんだい). 二十代 = la vingtaine."},{"id":"pr-compteurs-116","theme":"compteurs2","mot":"何代","lecture":"なんだい","sens":"quelle génération / combien de générations","note":"何 + 代 : なんだい, pas de changement de son.","sujet":"Compteur 代 (génération, âge)","rappel":"Régulier : nombre + だい (さんだい). 二十代 = la vingtaine."},{"id":"pr-couleurs-01","theme":"couleurs","mot":"赤","lecture":"あか","sens":"rouge","sujet":"Couleurs (nom)","rappel":"Une couleur est d'abord un nom (赤). Certaines ont un adjectif en い (赤い) ; les autres passent par の (緑の木).","note":"Nom. Adjectif correspondant : 赤い."},{"id":"pr-couleurs-02","theme":"couleurs","mot":"青","lecture":"あお","sens":"bleu","sujet":"Couleurs (nom)","rappel":"Une couleur est d'abord un nom (赤). Certaines ont un adjectif en い (赤い) ; les autres passent par の (緑の木).","note":"Nom. Adjectif correspondant : 青い."},{"id":"pr-couleurs-03","theme":"couleurs","mot":"黄色","lecture":"きいろ","sens":"jaune","sujet":"Couleurs (nom)","rappel":"Une couleur est d'abord un nom (赤). Certaines ont un adjectif en い (赤い) ; les autres passent par の (緑の木).","note":"Nom. Adjectif correspondant : 黄色い."},{"id":"pr-couleurs-04","theme":"couleurs","mot":"白","lecture":"しろ","sens":"blanc","sujet":"Couleurs (nom)","rappel":"Une couleur est d'abord un nom (赤). Certaines ont un adjectif en い (赤い) ; les autres passent par の (緑の木).","note":"Nom. Adjectif correspondant : 白い."},{"id":"pr-couleurs-05","theme":"couleurs","mot":"黒","lecture":"くろ","sens":"noir","sujet":"Couleurs (nom)","rappel":"Une couleur est d'abord un nom (赤). Certaines ont un adjectif en い (赤い) ; les autres passent par の (緑の木).","note":"Nom. Adjectif correspondant : 黒い."},{"id":"pr-couleurs-06","theme":"couleurs","mot":"緑","lecture":"みどり","sens":"vert","sujet":"Couleurs (nom)","rappel":"Une couleur est d'abord un nom (赤). Certaines ont un adjectif en い (赤い) ; les autres passent par の (緑の木).","note":"Nom seulement : devant un nom, on dit 緑の木."},{"id":"pr-couleurs-07","theme":"couleurs","mot":"茶色","lecture":"ちゃいろ","sens":"marron","sujet":"Couleurs (nom)","rappel":"Une couleur est d'abord un nom (赤). Certaines ont un adjectif en い (赤い) ; les autres passent par の (緑の木).","note":"Nom. Adjectif correspondant : 茶色い."},{"id":"pr-couleurs-08","theme":"couleurs","mot":"紫","lecture":"むらさき","sens":"violet","sujet":"Couleurs (nom)","rappel":"Une couleur est d'abord un nom (赤). Certaines ont un adjectif en い (赤い) ; les autres passent par の (緑の木).","note":"Nom seulement : devant un nom, on dit 紫の花."},{"id":"pr-couleurs-09","theme":"couleurs","mot":"灰色","lecture":"はいいろ","sens":"gris","sujet":"Couleurs (nom)","rappel":"Une couleur est d'abord un nom (赤). Certaines ont un adjectif en い (赤い) ; les autres passent par の (緑の木).","note":"Nom seulement : devant un nom, on dit 灰色の空."},{"id":"pr-couleurs-10","theme":"couleurs","mot":"オレンジ","lecture":"おれんじ","sens":"orange","sujet":"Couleurs (nom)","rappel":"Une couleur est d'abord un nom (赤). Certaines ont un adjectif en い (赤い) ; les autres passent par の (緑の木).","note":"Mot emprunté : invariable, devant un nom on dit オレンジの."},{"id":"pr-couleurs-11","theme":"couleurs","mot":"ピンク","lecture":"ぴんく","sens":"rose","sujet":"Couleurs (nom)","rappel":"Une couleur est d'abord un nom (赤). Certaines ont un adjectif en い (赤い) ; les autres passent par の (緑の木).","note":"Mot emprunté : invariable, devant un nom on dit ピンクの."},{"id":"pr-couleurs-12","theme":"couleurs","mot":"金色","lecture":"きんいろ","sens":"doré","sujet":"Couleurs (nom)","rappel":"Une couleur est d'abord un nom (赤). Certaines ont un adjectif en い (赤い) ; les autres passent par の (緑の木).","note":"Nom seulement : 金色の髪."},{"id":"pr-couleurs-13","theme":"couleurs","mot":"銀色","lecture":"ぎんいろ","sens":"argenté","sujet":"Couleurs (nom)","rappel":"Une couleur est d'abord un nom (赤). Certaines ont un adjectif en い (赤い) ; les autres passent par の (緑の木).","note":"Nom seulement : 銀色の車."},{"id":"pr-couleurs-14","theme":"couleurs","mot":"赤い","lecture":"あかい","sens":"rouge (adjectif)","sujet":"Couleurs (adjectif en い)","rappel":"Adjectif en い : 赤い花, négatif 赤くない, passé 赤かった."},{"id":"pr-couleurs-15","theme":"couleurs","mot":"青い","lecture":"あおい","sens":"bleu (adjectif)","sujet":"Couleurs (adjectif en い)","rappel":"Adjectif en い : 赤い花, négatif 赤くない, passé 赤かった."},{"id":"pr-couleurs-16","theme":"couleurs","mot":"黄色い","lecture":"きいろい","sens":"jaune (adjectif)","sujet":"Couleurs (adjectif en い)","rappel":"Adjectif en い : 赤い花, négatif 赤くない, passé 赤かった."},{"id":"pr-couleurs-17","theme":"couleurs","mot":"白い","lecture":"しろい","sens":"blanc (adjectif)","sujet":"Couleurs (adjectif en い)","rappel":"Adjectif en い : 赤い花, négatif 赤くない, passé 赤かった."},{"id":"pr-couleurs-18","theme":"couleurs","mot":"黒い","lecture":"くろい","sens":"noir (adjectif)","sujet":"Couleurs (adjectif en い)","rappel":"Adjectif en い : 赤い花, négatif 赤くない, passé 赤かった."},{"id":"pr-couleurs-19","theme":"couleurs","mot":"茶色い","lecture":"ちゃいろい","sens":"marron (adjectif)","sujet":"Couleurs (adjectif en い)","rappel":"Adjectif en い : 赤い花, négatif 赤くない, passé 赤かった."},{"id":"pr-couleurs-20","theme":"couleurs","mot":"何色","lecture":"なにいろ","sens":"quelle couleur","sujet":"Question sur la couleur","rappel":"何色 se lit なにいろ : 何 se lit なに ici, pas なん.","note":"なにいろ : 何 se lit なに ici (pas なん)."},{"id":"pr-heure-01","theme":"heure","mot":"時","lecture":"じ","sens":"heure (compteur)","sujet":"Heures","rappel":"Nombre + 時 (じ). Exceptions : 4h = よじ, 7h = しちじ, 9h = くじ. Question : なんじ."},{"id":"pr-heure-02","theme":"heure","mot":"1時","lecture":"いちじ","sens":"1 heure","sujet":"Heures","rappel":"Nombre + 時 (じ). Exceptions : 4h = よじ, 7h = しちじ, 9h = くじ. Question : なんじ."},{"id":"pr-heure-03","theme":"heure","mot":"2時","lecture":"にじ","sens":"2 heures","sujet":"Heures","rappel":"Nombre + 時 (じ). Exceptions : 4h = よじ, 7h = しちじ, 9h = くじ. Question : なんじ."},{"id":"pr-heure-04","theme":"heure","mot":"3時","lecture":"さんじ","sens":"3 heures","sujet":"Heures","rappel":"Nombre + 時 (じ). Exceptions : 4h = よじ, 7h = しちじ, 9h = くじ. Question : なんじ."},{"id":"pr-heure-05","theme":"heure","mot":"4時","lecture":"よじ","sens":"4 heures","sujet":"Heures","rappel":"Nombre + 時 (じ). Exceptions : 4h = よじ, 7h = しちじ, 9h = くじ. Question : なんじ.","note":"Exception : 4 se lit よ → よじ (jamais よんじ ni しじ)."},{"id":"pr-heure-06","theme":"heure","mot":"5時","lecture":"ごじ","sens":"5 heures","sujet":"Heures","rappel":"Nombre + 時 (じ). Exceptions : 4h = よじ, 7h = しちじ, 9h = くじ. Question : なんじ."},{"id":"pr-heure-07","theme":"heure","mot":"6時","lecture":"ろくじ","sens":"6 heures","sujet":"Heures","rappel":"Nombre + 時 (じ). Exceptions : 4h = よじ, 7h = しちじ, 9h = くじ. Question : なんじ."},{"id":"pr-heure-08","theme":"heure","mot":"7時","lecture":"しちじ","sens":"7 heures","sujet":"Heures","rappel":"Nombre + 時 (じ). Exceptions : 4h = よじ, 7h = しちじ, 9h = くじ. Question : なんじ.","note":"Exception : 7 se lit しち → しちじ."},{"id":"pr-heure-09","theme":"heure","mot":"8時","lecture":"はちじ","sens":"8 heures","sujet":"Heures","rappel":"Nombre + 時 (じ). Exceptions : 4h = よじ, 7h = しちじ, 9h = くじ. Question : なんじ."},{"id":"pr-heure-10","theme":"heure","mot":"9時","lecture":"くじ","sens":"9 heures","sujet":"Heures","rappel":"Nombre + 時 (じ). Exceptions : 4h = よじ, 7h = しちじ, 9h = くじ. Question : なんじ.","note":"Exception : 9 se lit く → くじ (pas きゅうじ)."},{"id":"pr-heure-11","theme":"heure","mot":"10時","lecture":"じゅうじ","sens":"10 heures","sujet":"Heures","rappel":"Nombre + 時 (じ). Exceptions : 4h = よじ, 7h = しちじ, 9h = くじ. Question : なんじ."},{"id":"pr-heure-12","theme":"heure","mot":"11時","lecture":"じゅういちじ","sens":"11 heures","sujet":"Heures","rappel":"Nombre + 時 (じ). Exceptions : 4h = よじ, 7h = しちじ, 9h = くじ. Question : なんじ."},{"id":"pr-heure-13","theme":"heure","mot":"12時","lecture":"じゅうにじ","sens":"12 heures","sujet":"Heures","rappel":"Nombre + 時 (じ). Exceptions : 4h = よじ, 7h = しちじ, 9h = くじ. Question : なんじ."},{"id":"pr-heure-14","theme":"heure","mot":"何時","lecture":"なんじ","sens":"quelle heure","sujet":"Heures","rappel":"Nombre + 時 (じ). Exceptions : 4h = よじ, 7h = しちじ, 9h = くじ. Question : なんじ.","note":"何 se lit なん devant じ : なんじ."},{"id":"pr-heure-15","theme":"heure","mot":"分","lecture":"ふん","sens":"minute (compteur)","sujet":"Minutes","rappel":"Nombre + 分 : 2, 5, 7, 9 → ふん ; 1, 3, 4, 6, 8, 10 → ぷん (1, 6, 8, 10 avec petit っ)."},{"id":"pr-heure-16","theme":"heure","mot":"1分","lecture":"いっぷん","sens":"1 minute","sujet":"Minutes","rappel":"Nombre + 分 : 2, 5, 7, 9 → ふん ; 1, 3, 4, 6, 8, 10 → ぷん (1, 6, 8, 10 avec petit っ).","note":"1 → いっ, et ふん devient ぷん : いっぷん."},{"id":"pr-heure-17","theme":"heure","mot":"2分","lecture":"にふん","sens":"2 minutes","sujet":"Minutes","rappel":"Nombre + 分 : 2, 5, 7, 9 → ふん ; 1, 3, 4, 6, 8, 10 → ぷん (1, 6, 8, 10 avec petit っ).","note":"Cas régulier : にふん."},{"id":"pr-heure-18","theme":"heure","mot":"3分","lecture":"さんぷん","sens":"3 minutes","sujet":"Minutes","rappel":"Nombre + 分 : 2, 5, 7, 9 → ふん ; 1, 3, 4, 6, 8, 10 → ぷん (1, 6, 8, 10 avec petit っ).","note":"Après さん, ふん devient ぷん : さんぷん."},{"id":"pr-heure-19","theme":"heure","mot":"5分","lecture":"ごふん","sens":"5 minutes","sujet":"Minutes","rappel":"Nombre + 分 : 2, 5, 7, 9 → ふん ; 1, 3, 4, 6, 8, 10 → ぷん (1, 6, 8, 10 avec petit っ).","note":"Cas régulier : ごふん."},{"id":"pr-heure-20","theme":"heure","mot":"10分","lecture":"じゅっぷん","sens":"10 minutes","sujet":"Minutes","rappel":"Nombre + 分 : 2, 5, 7, 9 → ふん ; 1, 3, 4, 6, 8, 10 → ぷん (1, 6, 8, 10 avec petit っ).","note":"Avec les chiffres, 10分 se lit じゅっぷん (じっぷん aussi). Attention : écrit en kanji, 十分 se lit じゅうぶん et veut dire « suffisant »."},{"id":"pr-heure-21","theme":"heure","mot":"半","lecture":"はん","sens":"et demie","sujet":"Demi-heure","rappel":"半 (はん) se place après l'heure : 三時半 = 3 h 30.","note":"Se place après l'heure : 三時半 = 3 h 30."},{"id":"pr-heure-22","theme":"heure","mot":"午前","lecture":"ごぜん","sens":"matin (avant midi, AM)","sujet":"Moments de la journée","rappel":"午前 (ごぜん) avant midi, 午後 (ごご) après midi ; 朝, 昼, 夜 et 今 sont des mots de base.","note":"ごぜん : avant midi (AM)."},{"id":"pr-heure-23","theme":"heure","mot":"午後","lecture":"ごご","sens":"après-midi (après midi, PM)","sujet":"Moments de la journée","rappel":"午前 (ごぜん) avant midi, 午後 (ごご) après midi ; 朝, 昼, 夜 et 今 sont des mots de base.","note":"ごご : après midi (PM)."},{"id":"pr-heure-24","theme":"heure","mot":"朝","lecture":"あさ","sens":"matin","sujet":"Moments de la journée","rappel":"午前 (ごぜん) avant midi, 午後 (ごご) après midi ; 朝, 昼, 夜 et 今 sont des mots de base."},{"id":"pr-heure-25","theme":"heure","mot":"昼","lecture":"ひる","sens":"midi / journee","sujet":"Moments de la journée","rappel":"午前 (ごぜん) avant midi, 午後 (ごご) après midi ; 朝, 昼, 夜 et 今 sont des mots de base."},{"id":"pr-heure-26","theme":"heure","mot":"夜","lecture":"よる","sens":"soir / nuit","sujet":"Moments de la journée","rappel":"午前 (ごぜん) avant midi, 午後 (ごご) après midi ; 朝, 昼, 夜 et 今 sont des mots de base."},{"id":"pr-heure-27","theme":"heure","mot":"今","lecture":"いま","sens":"maintenant","sujet":"Moments de la journée","rappel":"午前 (ごぜん) avant midi, 午後 (ごご) après midi ; 朝, 昼, 夜 et 今 sont des mots de base."},{"id":"pr-temps-01","theme":"temps","mot":"一日","lecture":"ついたち","sens":"le 1er du mois","note":"Lecture spéciale : le premier jour du mois se dit ついたち. Attention, 一日 se lit aussi いちにち quand il veut dire « une journée ».","sujet":"Jours du mois 1 à 10","rappel":"Du 1 au 10, plus 14, 20 et 24, les jours se lisent à part (ついたち, ふつか… はつか). Ailleurs : nombre + にち."},{"id":"pr-temps-02","theme":"temps","mot":"二日","lecture":"ふつか","sens":"le 2 du mois / deux jours","note":"Lecture spéciale : ふつか. Les jours du mois 1 à 10, plus 14, 20 et 24, ont une lecture à part (en -か). Les autres jours se lisent avec -にち.","sujet":"Jours du mois 1 à 10","rappel":"Du 1 au 10, plus 14, 20 et 24, les jours se lisent à part (ついたち, ふつか… はつか). Ailleurs : nombre + にち."},{"id":"pr-temps-03","theme":"temps","mot":"三日","lecture":"みっか","sens":"le 3 du mois / trois jours","note":"Lecture spéciale : みっか (petit っ). Les jours du mois 1 à 10, plus 14, 20 et 24, ont une lecture à part (en -か). Les autres jours se lisent avec -にち.","sujet":"Jours du mois 1 à 10","rappel":"Du 1 au 10, plus 14, 20 et 24, les jours se lisent à part (ついたち, ふつか… はつか). Ailleurs : nombre + にち."},{"id":"pr-temps-04","theme":"temps","mot":"四日","lecture":"よっか","sens":"le 4 du mois / quatre jours","note":"Lecture spéciale : よっか. Le 4 se lit よ, pas し ni よん.","sujet":"Jours du mois 1 à 10","rappel":"Du 1 au 10, plus 14, 20 et 24, les jours se lisent à part (ついたち, ふつか… はつか). Ailleurs : nombre + にち."},{"id":"pr-temps-05","theme":"temps","mot":"五日","lecture":"いつか","sens":"le 5 du mois / cinq jours","note":"Lecture spéciale : いつか. À ne pas confondre avec いつ (quand ?).","sujet":"Jours du mois 1 à 10","rappel":"Du 1 au 10, plus 14, 20 et 24, les jours se lisent à part (ついたち, ふつか… はつか). Ailleurs : nombre + にち."},{"id":"pr-temps-06","theme":"temps","mot":"六日","lecture":"むいか","sens":"le 6 du mois / six jours","note":"Lecture spéciale : むいか. Le 6 se lit む.","sujet":"Jours du mois 1 à 10","rappel":"Du 1 au 10, plus 14, 20 et 24, les jours se lisent à part (ついたち, ふつか… はつか). Ailleurs : nombre + にち."},{"id":"pr-temps-07","theme":"temps","mot":"七日","lecture":"なのか","sens":"le 7 du mois / sept jours","note":"Lecture spéciale : なのか. Le 7 se lit なの.","sujet":"Jours du mois 1 à 10","rappel":"Du 1 au 10, plus 14, 20 et 24, les jours se lisent à part (ついたち, ふつか… はつか). Ailleurs : nombre + にち."},{"id":"pr-temps-08","theme":"temps","mot":"八日","lecture":"ようか","sens":"le 8 du mois / huit jours","note":"Lecture spéciale : ようか. Le 8 se lit よう.","sujet":"Jours du mois 1 à 10","rappel":"Du 1 au 10, plus 14, 20 et 24, les jours se lisent à part (ついたち, ふつか… はつか). Ailleurs : nombre + にち."},{"id":"pr-temps-09","theme":"temps","mot":"九日","lecture":"ここのか","sens":"le 9 du mois / neuf jours","note":"Lecture spéciale : ここのか. Le 9 se lit ここの.","sujet":"Jours du mois 1 à 10","rappel":"Du 1 au 10, plus 14, 20 et 24, les jours se lisent à part (ついたち, ふつか… はつか). Ailleurs : nombre + にち."},{"id":"pr-temps-10","theme":"temps","mot":"十日","lecture":"とおか","sens":"le 10 du mois / dix jours","note":"Lecture spéciale : とおか. Le 10 se lit とお, comme dans la série 一つ, 二つ… 十 (とお).","sujet":"Jours du mois 1 à 10","rappel":"Du 1 au 10, plus 14, 20 et 24, les jours se lisent à part (ついたち, ふつか… はつか). Ailleurs : nombre + にち."},{"id":"pr-temps-11","theme":"temps","mot":"十一日","lecture":"じゅういちにち","sens":"le 11 du mois","note":"À partir du 11, on revient à la règle : nombre + にち (じゅういちにち).","sujet":"Jours du mois (après le 10)","rappel":"Au-delà de 10 : nombre + にち, sauf le 14 (じゅうよっか), le 20 (はつか) et le 24 (にじゅうよっか)."},{"id":"pr-temps-12","theme":"temps","mot":"十四日","lecture":"じゅうよっか","sens":"le 14 du mois","note":"Exception : le 14 garde よっか comme le 4 : じゅうよっか (pas じゅうよんにち).","sujet":"Jours du mois (après le 10)","rappel":"Au-delà de 10 : nombre + にち, sauf le 14 (じゅうよっか), le 20 (はつか) et le 24 (にじゅうよっか)."},{"id":"pr-temps-13","theme":"temps","mot":"十五日","lecture":"じゅうごにち","sens":"le 15 du mois","note":"Cas régulier : じゅうごにち, sans changement de son.","sujet":"Jours du mois (après le 10)","rappel":"Au-delà de 10 : nombre + にち, sauf le 14 (じゅうよっか), le 20 (はつか) et le 24 (にじゅうよっか)."},{"id":"pr-temps-14","theme":"temps","mot":"二十日","lecture":"はつか","sens":"le 20 du mois / vingt jours","note":"Exception à connaître : le 20 se dit はつか (pas にじゅうにち). Comme pour 20 ans (二十歳 = はたち), le nombre 20 a une lecture à part.","sujet":"Jours du mois (après le 10)","rappel":"Au-delà de 10 : nombre + にち, sauf le 14 (じゅうよっか), le 20 (はつか) et le 24 (にじゅうよっか)."},{"id":"pr-temps-15","theme":"temps","mot":"二十四日","lecture":"にじゅうよっか","sens":"le 24 du mois","note":"Exception : le 24 garde よっか : にじゅうよっか.","sujet":"Jours du mois (après le 10)","rappel":"Au-delà de 10 : nombre + にち, sauf le 14 (じゅうよっか), le 20 (はつか) et le 24 (にじゅうよっか)."},{"id":"pr-temps-16","theme":"temps","mot":"三十日","lecture":"さんじゅうにち","sens":"le 30 du mois","note":"Régulier : さんじゅうにち (ici 日 se lit にち, pas か).","sujet":"Jours du mois (après le 10)","rappel":"Au-delà de 10 : nombre + にち, sauf le 14 (じゅうよっか), le 20 (はつか) et le 24 (にじゅうよっか)."},{"id":"pr-temps-17","theme":"temps","mot":"三十一日","lecture":"さんじゅういちにち","sens":"le 31 du mois","note":"Cas régulier : さんじゅういちにち, sans changement de son.","sujet":"Jours du mois (après le 10)","rappel":"Au-delà de 10 : nombre + にち, sauf le 14 (じゅうよっか), le 20 (はつか) et le 24 (にじゅうよっか)."},{"id":"pr-temps-18","theme":"temps","mot":"一日","lecture":"いちにち","sens":"une journée / toute la journée","note":"Même graphie que le 1er du mois (ついたち), mais ici 一日 = une journée entière : いちにち.","sujet":"Durée : une journée","rappel":"一日 se lit ついたち pour le 1er du mois, mais いちにち pour « une journée entière »."},{"id":"pr-temps-19","theme":"temps","mot":"何日","lecture":"なんにち","sens":"quel jour (du mois) / combien de jours","note":"何 se lit なん devant にち : なんにち. Sert pour la date (le combien ?) et pour la durée.","sujet":"Jours : question et répétition","rappel":"何日 (なんにち) et 毎日 (まいにち) : 日 se lit にち."},{"id":"pr-temps-20","theme":"temps","mot":"毎日","lecture":"まいにち","sens":"tous les jours","note":"毎 (まい) = chaque. 日 se lit にち ici : まいにち.","sujet":"Jours : question et répétition","rappel":"何日 (なんにち) et 毎日 (まいにち) : 日 se lit にち."},{"id":"pr-temps-21","theme":"temps","mot":"日曜日","lecture":"にちようび","sens":"dimanche","note":"日 (soleil) → にち. 曜日 = jour de la semaine : ようび.","sujet":"Jours de la semaine","rappel":"Sept astres + 曜日 (ようび) : 日 soleil, 月 lune, 火 feu, 水 eau, 木 arbre, 金 or, 土 terre."},{"id":"pr-temps-22","theme":"temps","mot":"月曜日","lecture":"げつようび","sens":"lundi","note":"月 (lune) → げつ.","sujet":"Jours de la semaine","rappel":"Sept astres + 曜日 (ようび) : 日 soleil, 月 lune, 火 feu, 水 eau, 木 arbre, 金 or, 土 terre."},{"id":"pr-temps-23","theme":"temps","mot":"火曜日","lecture":"かようび","sens":"mardi","note":"火 (feu) → か.","sujet":"Jours de la semaine","rappel":"Sept astres + 曜日 (ようび) : 日 soleil, 月 lune, 火 feu, 水 eau, 木 arbre, 金 or, 土 terre."},{"id":"pr-temps-24","theme":"temps","mot":"水曜日","lecture":"すいようび","sens":"mercredi","note":"水 (eau) → すい.","sujet":"Jours de la semaine","rappel":"Sept astres + 曜日 (ようび) : 日 soleil, 月 lune, 火 feu, 水 eau, 木 arbre, 金 or, 土 terre."},{"id":"pr-temps-25","theme":"temps","mot":"木曜日","lecture":"もくようび","sens":"jeudi","note":"木 (arbre) → もく.","sujet":"Jours de la semaine","rappel":"Sept astres + 曜日 (ようび) : 日 soleil, 月 lune, 火 feu, 水 eau, 木 arbre, 金 or, 土 terre."},{"id":"pr-temps-26","theme":"temps","mot":"金曜日","lecture":"きんようび","sens":"vendredi","note":"金 (or, métal) → きん.","sujet":"Jours de la semaine","rappel":"Sept astres + 曜日 (ようび) : 日 soleil, 月 lune, 火 feu, 水 eau, 木 arbre, 金 or, 土 terre."},{"id":"pr-temps-27","theme":"temps","mot":"土曜日","lecture":"どようび","sens":"samedi","note":"土 (terre) → ど.","sujet":"Jours de la semaine","rappel":"Sept astres + 曜日 (ようび) : 日 soleil, 月 lune, 火 feu, 水 eau, 木 arbre, 金 or, 土 terre."},{"id":"pr-temps-28","theme":"temps","mot":"曜日","lecture":"ようび","sens":"jour de la semaine","note":"Les jours de la semaine portent les 7 astres : soleil, lune, feu, eau, bois, métal, terre.","sujet":"Jours de la semaine","rappel":"Sept astres + 曜日 (ようび) : 日 soleil, 月 lune, 火 feu, 水 eau, 木 arbre, 金 or, 土 terre."},{"id":"pr-temps-29","theme":"temps","mot":"何曜日","lecture":"なんようび","sens":"quel jour de la semaine","note":"何曜日ですか ? = « On est quel jour ? » (jour de la semaine, pas la date).","sujet":"Jours de la semaine","rappel":"Sept astres + 曜日 (ようび) : 日 soleil, 月 lune, 火 feu, 水 eau, 木 arbre, 金 or, 土 terre."},{"id":"pr-temps-30","theme":"temps","mot":"今日","lecture":"きょう","sens":"aujourd'hui","note":"Lecture spéciale : 今日 ne se lit pas こんにち (sauf dans こんにちは).","sujet":"Jours : lectures spéciales","rappel":"Mots de temps irréguliers à apprendre tels quels : きょう, きのう, あした, おととい, あさって, けさ."},{"id":"pr-temps-31","theme":"temps","mot":"昨日","lecture":"きのう","sens":"hier","note":"Lecture spéciale : きのう. Variante plus soutenue : さくじつ.","sujet":"Jours : lectures spéciales","rappel":"Mots de temps irréguliers à apprendre tels quels : きょう, きのう, あした, おととい, あさって, けさ."},{"id":"pr-temps-32","theme":"temps","mot":"明日","lecture":"あした","sens":"demain","note":"Lecture spéciale : あした (aussi あす, plus soutenu, ou みょうにち).","sujet":"Jours : lectures spéciales","rappel":"Mots de temps irréguliers à apprendre tels quels : きょう, きのう, あした, おととい, あさって, けさ."},{"id":"pr-temps-33","theme":"temps","mot":"一昨日","lecture":"おととい","sens":"avant-hier","note":"Lecture spéciale : おととい (écrit aussi いっさくじつ à l'écrit formel).","sujet":"Jours : lectures spéciales","rappel":"Mots de temps irréguliers à apprendre tels quels : きょう, きのう, あした, おととい, あさって, けさ."},{"id":"pr-temps-34","theme":"temps","mot":"明後日","lecture":"あさって","sens":"après-demain","note":"Lecture spéciale : あさって.","sujet":"Jours : lectures spéciales","rappel":"Mots de temps irréguliers à apprendre tels quels : きょう, きのう, あした, おととい, あさって, けさ."},{"id":"pr-temps-35","theme":"temps","mot":"今朝","lecture":"けさ","sens":"ce matin","note":"Lecture spéciale : けさ (pas こんちょう).","sujet":"Jours : lectures spéciales","rappel":"Mots de temps irréguliers à apprendre tels quels : きょう, きのう, あした, おととい, あさって, けさ."},{"id":"pr-temps-36","theme":"temps","mot":"今晩","lecture":"こんばん","sens":"ce soir","note":"Régulier : 今 (こん) + 晩 (ばん). Comme こんばんは (bonsoir).","sujet":"Moments et types de jours","rappel":"今 se lit こん et 昨 se lit さく dans ces mots ; 日 se lit じつ dans 平日 et 休日."},{"id":"pr-temps-37","theme":"temps","mot":"今夜","lecture":"こんや","sens":"cette nuit / ce soir","note":"今 (こん) + 夜 (や) : こんや. Proche de 今晩 (ce soir), un peu plus littéraire.","sujet":"Moments et types de jours","rappel":"今 se lit こん et 昨 se lit さく dans ces mots ; 日 se lit じつ dans 平日 et 休日."},{"id":"pr-temps-38","theme":"temps","mot":"昨晩","lecture":"さくばん","sens":"hier soir","note":"昨 (さく) + 晩 (ばん) : さくばん. Aussi ゆうべ à l'oral.","sujet":"Moments et types de jours","rappel":"今 se lit こん et 昨 se lit さく dans ces mots ; 日 se lit じつ dans 平日 et 休日."},{"id":"pr-temps-39","theme":"temps","mot":"平日","lecture":"へいじつ","sens":"jour de semaine (hors week-end)","note":"平 (plat, ordinaire) + 日 (じつ) : へいじつ. Ici 日 se lit じつ.","sujet":"Moments et types de jours","rappel":"今 se lit こん et 昨 se lit さく dans ces mots ; 日 se lit じつ dans 平日 et 休日."},{"id":"pr-temps-40","theme":"temps","mot":"休日","lecture":"きゅうじつ","sens":"jour de repos / férié","note":"休 (repos) + 日 (じつ) : きゅうじつ.","sujet":"Moments et types de jours","rappel":"今 se lit こん et 昨 se lit さく dans ces mots ; 日 se lit じつ dans 平日 et 休日."},{"id":"pr-temps2-01","theme":"temps2","mot":"週","lecture":"しゅう","sens":"semaine","note":"週 (しゅう) = semaine. Il sert de base à 今週, 来週, 毎週, 一週間…","sujet":"Semaines (durée)","rappel":"Nombre + 週間 (しゅうかん) ; 1, 8, 10 → いっ, はっ, じゅっ + しゅうかん."},{"id":"pr-temps2-02","theme":"temps2","mot":"一週間","lecture":"いっしゅうかん","sens":"une semaine","note":"1 → いっ + しゅうかん. 間 (かん) marque la durée. Même schéma : 八週間 はっしゅうかん, 十週間 じゅっしゅうかん.","sujet":"Semaines (durée)","rappel":"Nombre + 週間 (しゅうかん) ; 1, 8, 10 → いっ, はっ, じゅっ + しゅうかん."},{"id":"pr-temps2-03","theme":"temps2","mot":"二週間","lecture":"にしゅうかん","sens":"deux semaines","note":"Régulier : にしゅうかん (aussi « quinzaine »).","sujet":"Semaines (durée)","rappel":"Nombre + 週間 (しゅうかん) ; 1, 8, 10 → いっ, はっ, じゅっ + しゅうかん."},{"id":"pr-temps2-04","theme":"temps2","mot":"三週間","lecture":"さんしゅうかん","sens":"trois semaines","note":"Cas régulier : さんしゅうかん, sans changement de son.","sujet":"Semaines (durée)","rappel":"Nombre + 週間 (しゅうかん) ; 1, 8, 10 → いっ, はっ, じゅっ + しゅうかん."},{"id":"pr-temps2-05","theme":"temps2","mot":"八週間","lecture":"はっしゅうかん","sens":"huit semaines","note":"8 → はっ devant しゅ : はっしゅうかん.","sujet":"Semaines (durée)","rappel":"Nombre + 週間 (しゅうかん) ; 1, 8, 10 → いっ, はっ, じゅっ + しゅうかん."},{"id":"pr-temps2-06","theme":"temps2","mot":"十週間","lecture":"じゅっしゅうかん","sens":"dix semaines","note":"10 → じゅっ devant しゅ : じゅっしゅうかん (じっしゅうかん aussi).","sujet":"Semaines (durée)","rappel":"Nombre + 週間 (しゅうかん) ; 1, 8, 10 → いっ, はっ, じゅっ + しゅうかん."},{"id":"pr-temps2-07","theme":"temps2","mot":"何週間","lecture":"なんしゅうかん","sens":"combien de semaines","note":"何 + しゅうかん : なんしゅうかん.","sujet":"Semaines (durée)","rappel":"Nombre + 週間 (しゅうかん) ; 1, 8, 10 → いっ, はっ, じゅっ + しゅうかん."},{"id":"pr-temps2-08","theme":"temps2","mot":"先々週","lecture":"せんせんしゅう","sens":"il y a deux semaines","note":"先 = précédent ; 先々 = encore avant : la semaine d'avant la semaine dernière.","sujet":"Semaines : passé, présent, futur","rappel":"先 (せん) précédent, 今 (こん) présent, 来 (らい) prochain, 毎 (まい) chaque, 再来 (さらい) après le prochain."},{"id":"pr-temps2-09","theme":"temps2","mot":"先週","lecture":"せんしゅう","sens":"la semaine dernière","note":"先 (せん) = précédent.","sujet":"Semaines : passé, présent, futur","rappel":"先 (せん) précédent, 今 (こん) présent, 来 (らい) prochain, 毎 (まい) chaque, 再来 (さらい) après le prochain."},{"id":"pr-temps2-10","theme":"temps2","mot":"今週","lecture":"こんしゅう","sens":"cette semaine","note":"今 (こん) = présent.","sujet":"Semaines : passé, présent, futur","rappel":"先 (せん) précédent, 今 (こん) présent, 来 (らい) prochain, 毎 (まい) chaque, 再来 (さらい) après le prochain."},{"id":"pr-temps2-11","theme":"temps2","mot":"来週","lecture":"らいしゅう","sens":"la semaine prochaine","note":"来 (らい) = prochain.","sujet":"Semaines : passé, présent, futur","rappel":"先 (せん) précédent, 今 (こん) présent, 来 (らい) prochain, 毎 (まい) chaque, 再来 (さらい) après le prochain."},{"id":"pr-temps2-12","theme":"temps2","mot":"再来週","lecture":"さらいしゅう","sens":"dans deux semaines","note":"再来 (さらい) = après le prochain. Lecture spéciale : 再 se lit さ ici.","sujet":"Semaines : passé, présent, futur","rappel":"先 (せん) précédent, 今 (こん) présent, 来 (らい) prochain, 毎 (まい) chaque, 再来 (さらい) après le prochain."},{"id":"pr-temps2-13","theme":"temps2","mot":"毎週","lecture":"まいしゅう","sens":"chaque semaine","note":"毎 (まい) = chaque.","sujet":"Semaines : passé, présent, futur","rappel":"先 (せん) précédent, 今 (こん) présent, 来 (らい) prochain, 毎 (まい) chaque, 再来 (さらい) après le prochain."},{"id":"pr-temps2-14","theme":"temps2","mot":"週末","lecture":"しゅうまつ","sens":"week-end","note":"週 (semaine) + 末 (fin) : la fin de la semaine.","sujet":"Fin de semaine","rappel":"週末 (しゅうまつ) : 週 (semaine) + 末 (fin)."},{"id":"pr-temps2-15","theme":"temps2","mot":"一月","lecture":"いちがつ","sens":"janvier","note":"Les mois = nombre + 月 (がつ). Janvier : いちがつ.","sujet":"Mois de l'année","rappel":"Nombre + 月 (がつ). Exceptions : 4月 = しがつ, 7月 = しちがつ, 9月 = くがつ."},{"id":"pr-temps2-16","theme":"temps2","mot":"二月","lecture":"にがつ","sens":"février","note":"Cas régulier : にがつ, sans changement de son.","sujet":"Mois de l'année","rappel":"Nombre + 月 (がつ). Exceptions : 4月 = しがつ, 7月 = しちがつ, 9月 = くがつ."},{"id":"pr-temps2-17","theme":"temps2","mot":"三月","lecture":"さんがつ","sens":"mars","note":"Cas régulier : さんがつ, sans changement de son.","sujet":"Mois de l'année","rappel":"Nombre + 月 (がつ). Exceptions : 4月 = しがつ, 7月 = しちがつ, 9月 = くがつ."},{"id":"pr-temps2-18","theme":"temps2","mot":"四月","lecture":"しがつ","sens":"avril","note":"Exception : le 4 se lit し ici → しがつ (jamais よんがつ).","sujet":"Mois de l'année","rappel":"Nombre + 月 (がつ). Exceptions : 4月 = しがつ, 7月 = しちがつ, 9月 = くがつ."},{"id":"pr-temps2-19","theme":"temps2","mot":"五月","lecture":"ごがつ","sens":"mai","note":"Cas régulier : ごがつ, sans changement de son.","sujet":"Mois de l'année","rappel":"Nombre + 月 (がつ). Exceptions : 4月 = しがつ, 7月 = しちがつ, 9月 = くがつ."},{"id":"pr-temps2-20","theme":"temps2","mot":"六月","lecture":"ろくがつ","sens":"juin","note":"Régulier : ろくがつ (pas de petit っ).","sujet":"Mois de l'année","rappel":"Nombre + 月 (がつ). Exceptions : 4月 = しがつ, 7月 = しちがつ, 9月 = くがつ."},{"id":"pr-temps2-21","theme":"temps2","mot":"七月","lecture":"しちがつ","sens":"juillet","note":"Exception : pour le mois, 7 se lit しち (しちがつ), pas なな.","sujet":"Mois de l'année","rappel":"Nombre + 月 (がつ). Exceptions : 4月 = しがつ, 7月 = しちがつ, 9月 = くがつ."},{"id":"pr-temps2-22","theme":"temps2","mot":"八月","lecture":"はちがつ","sens":"août","note":"Cas régulier : はちがつ, sans changement de son.","sujet":"Mois de l'année","rappel":"Nombre + 月 (がつ). Exceptions : 4月 = しがつ, 7月 = しちがつ, 9月 = くがつ."},{"id":"pr-temps2-23","theme":"temps2","mot":"九月","lecture":"くがつ","sens":"septembre","note":"Exception : le 9 se lit く ici → くがつ (pas きゅうがつ).","sujet":"Mois de l'année","rappel":"Nombre + 月 (がつ). Exceptions : 4月 = しがつ, 7月 = しちがつ, 9月 = くがつ."},{"id":"pr-temps2-24","theme":"temps2","mot":"十月","lecture":"じゅうがつ","sens":"octobre","note":"Cas régulier : じゅうがつ, sans changement de son.","sujet":"Mois de l'année","rappel":"Nombre + 月 (がつ). Exceptions : 4月 = しがつ, 7月 = しちがつ, 9月 = くがつ."},{"id":"pr-temps2-25","theme":"temps2","mot":"十一月","lecture":"じゅういちがつ","sens":"novembre","note":"Cas régulier : じゅういちがつ, sans changement de son.","sujet":"Mois de l'année","rappel":"Nombre + 月 (がつ). Exceptions : 4月 = しがつ, 7月 = しちがつ, 9月 = くがつ."},{"id":"pr-temps2-26","theme":"temps2","mot":"十二月","lecture":"じゅうにがつ","sens":"décembre","note":"Cas régulier : じゅうにがつ, sans changement de son.","sujet":"Mois de l'année","rappel":"Nombre + 月 (がつ). Exceptions : 4月 = しがつ, 7月 = しちがつ, 9月 = くがつ."},{"id":"pr-temps2-27","theme":"temps2","mot":"何月","lecture":"なんがつ","sens":"quel mois","note":"何月ですか ? = « On est en quel mois ? ».","sujet":"Mois de l'année","rappel":"Nombre + 月 (がつ). Exceptions : 4月 = しがつ, 7月 = しちがつ, 9月 = くがつ."},{"id":"pr-temps2-28","theme":"temps2","mot":"一か月","lecture":"いっかげつ","sens":"un mois (durée)","note":"Durée en mois : nombre + か月 (かげつ). 1 → いっかげつ, 6 → ろっかげつ, 10 → じゅっかげつ. Écrit aussi 一ヶ月 ou 一カ月.","sujet":"Mois (durée)","rappel":"Nombre + か月 (かげつ) ; 1, 6, 10 → いっ, ろっ, じゅっ + かげつ ; 4 = よん."},{"id":"pr-temps2-29","theme":"temps2","mot":"二か月","lecture":"にかげつ","sens":"deux mois","note":"Cas régulier : にかげつ, sans changement de son.","sujet":"Mois (durée)","rappel":"Nombre + か月 (かげつ) ; 1, 6, 10 → いっ, ろっ, じゅっ + かげつ ; 4 = よん."},{"id":"pr-temps2-30","theme":"temps2","mot":"三か月","lecture":"さんかげつ","sens":"trois mois","note":"Cas régulier : さんかげつ, sans changement de son.","sujet":"Mois (durée)","rappel":"Nombre + か月 (かげつ) ; 1, 6, 10 → いっ, ろっ, じゅっ + かげつ ; 4 = よん."},{"id":"pr-temps2-31","theme":"temps2","mot":"四か月","lecture":"よんかげつ","sens":"quatre mois","note":"Pour une durée, 4 se lit よん : よんかげつ (≠ しがつ pour avril).","sujet":"Mois (durée)","rappel":"Nombre + か月 (かげつ) ; 1, 6, 10 → いっ, ろっ, じゅっ + かげつ ; 4 = よん."},{"id":"pr-temps2-32","theme":"temps2","mot":"六か月","lecture":"ろっかげつ","sens":"six mois","note":"6 → ろっ devant か : ろっかげつ.","sujet":"Mois (durée)","rappel":"Nombre + か月 (かげつ) ; 1, 6, 10 → いっ, ろっ, じゅっ + かげつ ; 4 = よん."},{"id":"pr-temps2-33","theme":"temps2","mot":"何か月","lecture":"なんかげつ","sens":"combien de mois","note":"何 + かげつ : なんかげつ.","sujet":"Mois (durée)","rappel":"Nombre + か月 (かげつ) ; 1, 6, 10 → いっ, ろっ, じゅっ + かげつ ; 4 = よん."},{"id":"pr-temps2-34","theme":"temps2","mot":"先月","lecture":"せんげつ","sens":"le mois dernier","note":"先 (せん) + 月 (げつ) : せんげつ.","sujet":"Mois : passé, présent, futur","rappel":"先月 せんげつ, 今月 こんげつ, 来月 らいげつ, 再来月 さらいげつ ; 毎月 se lit まいつき."},{"id":"pr-temps2-35","theme":"temps2","mot":"今月","lecture":"こんげつ","sens":"ce mois-ci","note":"今 (こん) + 月 (げつ) : こんげつ.","sujet":"Mois : passé, présent, futur","rappel":"先月 せんげつ, 今月 こんげつ, 来月 らいげつ, 再来月 さらいげつ ; 毎月 se lit まいつき."},{"id":"pr-temps2-36","theme":"temps2","mot":"来月","lecture":"らいげつ","sens":"le mois prochain","note":"来 (らい) + 月 (げつ) : らいげつ.","sujet":"Mois : passé, présent, futur","rappel":"先月 せんげつ, 今月 こんげつ, 来月 らいげつ, 再来月 さらいげつ ; 毎月 se lit まいつき."},{"id":"pr-temps2-37","theme":"temps2","mot":"再来月","lecture":"さらいげつ","sens":"dans deux mois","note":"再来 (さらい) : après le prochain. Lecture spéciale de 再 : さ.","sujet":"Mois : passé, présent, futur","rappel":"先月 せんげつ, 今月 こんげつ, 来月 らいげつ, 再来月 さらいげつ ; 毎月 se lit まいつき."},{"id":"pr-temps2-38","theme":"temps2","mot":"毎月","lecture":"まいつき","sens":"chaque mois","note":"Lecture à retenir : まいつき (aussi まいげつ).","sujet":"Mois : passé, présent, futur","rappel":"先月 せんげつ, 今月 こんげつ, 来月 らいげつ, 再来月 さらいげつ ; 毎月 se lit まいつき."},{"id":"pr-temps2-39","theme":"temps2","mot":"年","lecture":"ねん","sens":"année","note":"年 (ねん) = année. Seul, 年 se lit aussi とし.","sujet":"Années (durée)","rappel":"Nombre + 年 (ねん). 4 ans = よねん ; 7 ans = しちねん (ななねん possible)."},{"id":"pr-temps2-40","theme":"temps2","mot":"一年","lecture":"いちねん","sens":"un an / première année","note":"Cas régulier : いちねん, sans changement de son.","sujet":"Années (durée)","rappel":"Nombre + 年 (ねん). 4 ans = よねん ; 7 ans = しちねん (ななねん possible)."},{"id":"pr-temps2-41","theme":"temps2","mot":"二年","lecture":"にねん","sens":"deux ans","note":"Cas régulier : にねん, sans changement de son.","sujet":"Années (durée)","rappel":"Nombre + 年 (ねん). 4 ans = よねん ; 7 ans = しちねん (ななねん possible)."},{"id":"pr-temps2-42","theme":"temps2","mot":"四年","lecture":"よねん","sens":"quatre ans","note":"Exception : le 4 se lit よ devant ねん → よねん (pas よんねん ni しねん).","sujet":"Années (durée)","rappel":"Nombre + 年 (ねん). 4 ans = よねん ; 7 ans = しちねん (ななねん possible)."},{"id":"pr-temps2-43","theme":"temps2","mot":"七年","lecture":"しちねん","sens":"sept ans","note":"Lecture usuelle : しちねん (ななねん existe aussi).","sujet":"Années (durée)","rappel":"Nombre + 年 (ねん). 4 ans = よねん ; 7 ans = しちねん (ななねん possible)."},{"id":"pr-temps2-44","theme":"temps2","mot":"何年","lecture":"なんねん","sens":"quelle année / combien d'années","note":"何 + ねん : なんねん.","sujet":"Années (durée)","rappel":"Nombre + 年 (ねん). 4 ans = よねん ; 7 ans = しちねん (ななねん possible)."},{"id":"pr-temps2-45","theme":"temps2","mot":"今年","lecture":"ことし","sens":"cette année","note":"Lecture spéciale : ことし (pas こんねん).","sujet":"Années : passé, présent, futur","rappel":"今年 ことし, 去年 きょねん (soutenu : 昨年), 来年 らいねん, 再来年 さらいねん, 毎年 まいとし."},{"id":"pr-temps2-46","theme":"temps2","mot":"去年","lecture":"きょねん","sens":"l'année dernière","note":"去 (きょ) + 年 (ねん) : きょねん. Plus soutenu : 昨年 (さくねん).","sujet":"Années : passé, présent, futur","rappel":"今年 ことし, 去年 きょねん (soutenu : 昨年), 来年 らいねん, 再来年 さらいねん, 毎年 まいとし."},{"id":"pr-temps2-47","theme":"temps2","mot":"昨年","lecture":"さくねん","sens":"l'an dernier (soutenu)","note":"Registre soutenu pour 去年. 昨 (さく) + 年 (ねん).","sujet":"Années : passé, présent, futur","rappel":"今年 ことし, 去年 きょねん (soutenu : 昨年), 来年 らいねん, 再来年 さらいねん, 毎年 まいとし."},{"id":"pr-temps2-48","theme":"temps2","mot":"来年","lecture":"らいねん","sens":"l'année prochaine","note":"来 (らい) + 年 (ねん) : らいねん.","sujet":"Années : passé, présent, futur","rappel":"今年 ことし, 去年 きょねん (soutenu : 昨年), 来年 らいねん, 再来年 さらいねん, 毎年 まいとし."},{"id":"pr-temps2-49","theme":"temps2","mot":"再来年","lecture":"さらいねん","sens":"dans deux ans","note":"再来 (さらい) + 年 : l'année d'après la prochaine.","sujet":"Années : passé, présent, futur","rappel":"今年 ことし, 去年 きょねん (soutenu : 昨年), 来年 らいねん, 再来年 さらいねん, 毎年 まいとし."},{"id":"pr-temps2-50","theme":"temps2","mot":"毎年","lecture":"まいとし","sens":"chaque année","note":"Lecture à retenir : まいとし (aussi まいねん).","sujet":"Années : passé, présent, futur","rappel":"今年 ことし, 去年 きょねん (soutenu : 昨年), 来年 らいねん, 再来年 さらいねん, 毎年 まいとし."},{"id":"pr-temps2-51","theme":"temps2","mot":"春","lecture":"はる","sens":"printemps","note":"Les 4 saisons : 春 (はる), 夏 (なつ), 秋 (あき), 冬 (ふゆ).","sujet":"Saisons","rappel":"Lectures japonaises : 春 はる, 夏 なつ, 秋 あき, 冬 ふゆ."},{"id":"pr-temps2-52","theme":"temps2","mot":"夏","lecture":"なつ","sens":"été","note":"Saison chaude : なつ.","sujet":"Saisons","rappel":"Lectures japonaises : 春 はる, 夏 なつ, 秋 あき, 冬 ふゆ."},{"id":"pr-temps2-53","theme":"temps2","mot":"秋","lecture":"あき","sens":"automne","note":"Saison : あき.","sujet":"Saisons","rappel":"Lectures japonaises : 春 はる, 夏 なつ, 秋 あき, 冬 ふゆ."},{"id":"pr-temps2-54","theme":"temps2","mot":"冬","lecture":"ふゆ","sens":"hiver","note":"Saison froide : ふゆ.","sujet":"Saisons","rappel":"Lectures japonaises : 春 はる, 夏 なつ, 秋 あき, 冬 ふゆ."},{"id":"pr-nombres-01","theme":"nombres","mot":"零","lecture":"れい","sens":"zéro","note":"零 = れい (aussi ゼロ, ou まる à l'oral pour les numéros de téléphone). 〇 est la même chose écrite en rond.","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-02","theme":"nombres","mot":"一","lecture":"いち","sens":"un","note":"1 = いち. Aussi ひとつ pour compter des objets.","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-03","theme":"nombres","mot":"二","lecture":"に","sens":"deux","note":"2 = に. Pour compter des objets, on dit ふたつ.","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-04","theme":"nombres","mot":"三","lecture":"さん","sens":"trois","note":"3 = さん. Il change le son qui suit dans 三百 (さんびゃく) et 三千 (さんぜん).","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-05","theme":"nombres","mot":"四","lecture":"よん","sens":"quatre","note":"4 se lit よん (ou し). Retenir よん pour compter seul ; し apparaît dans しがつ (avril), よ dans よにん, よじ…","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-06","theme":"nombres","mot":"五","lecture":"ご","sens":"cinq","note":"5 = ご. Régulier dans tous les nombres.","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-07","theme":"nombres","mot":"六","lecture":"ろく","sens":"six","note":"6 = ろく. Devant certains sons il devient ろっ (六百 = ろっぴゃく).","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-08","theme":"nombres","mot":"七","lecture":"なな","sens":"sept","note":"7 se lit なな (ou しち). しち est utilisé dans しちがつ (juillet), しちじ (7 h).","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-09","theme":"nombres","mot":"八","lecture":"はち","sens":"huit","note":"8 = はち. Devant certains sons il devient はっ (八百 = はっぴゃく, 八千 = はっせん).","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-10","theme":"nombres","mot":"九","lecture":"きゅう","sens":"neuf","note":"9 se lit きゅう (ou く). く est utilisé dans くがつ (septembre), くじ (9 h).","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-11","theme":"nombres","mot":"十","lecture":"じゅう","sens":"dix","note":"10 = じゅう. Dans la série d'objets, 10 se dit とお ; pour les jours, 十日 = とおか.","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-12","theme":"nombres","mot":"十一","lecture":"じゅういち","sens":"onze","note":"11 = 10 + 1 : じゅう + いち.","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-13","theme":"nombres","mot":"十二","lecture":"じゅうに","sens":"douze","note":"12 = じゅう + に.","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-14","theme":"nombres","mot":"十四","lecture":"じゅうよん","sens":"quatorze","note":"14 : じゅうよん (ou じゅうし). Pour les jours, le 14 se lit じゅうよっか.","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-15","theme":"nombres","mot":"十七","lecture":"じゅうなな","sens":"dix-sept","note":"17 : じゅうなな (ou じゅうしち).","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-16","theme":"nombres","mot":"二十","lecture":"にじゅう","sens":"vingt","note":"20 = に + じゅう (2 × 10). Pour l'âge ou le jour du mois : はたち, はつか.","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-17","theme":"nombres","mot":"三十","lecture":"さんじゅう","sens":"trente","note":"30 = さんじゅう.","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-18","theme":"nombres","mot":"四十","lecture":"よんじゅう","sens":"quarante","note":"40 = よんじゅう (4 se lit よん, pas し).","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-19","theme":"nombres","mot":"五十","lecture":"ごじゅう","sens":"cinquante","note":"50 = ごじゅう.","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-20","theme":"nombres","mot":"六十","lecture":"ろくじゅう","sens":"soixante","note":"60 = ろくじゅう.","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-21","theme":"nombres","mot":"七十","lecture":"ななじゅう","sens":"soixante-dix","note":"70 = ななじゅう (aussi しちじゅう).","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-22","theme":"nombres","mot":"八十","lecture":"はちじゅう","sens":"quatre-vingts","note":"80 = はちじゅう (8 × 10). Les nombres japonais sont réguliers : pas d'équivalent de « quatre-vingts ».","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-23","theme":"nombres","mot":"九十","lecture":"きゅうじゅう","sens":"quatre-vingt-dix","note":"90 = きゅうじゅう.","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-24","theme":"nombres","mot":"九十九","lecture":"きゅうじゅうきゅう","sens":"quatre-vingt-dix-neuf","note":"99 = 90 + 9 : きゅうじゅう + きゅう.","sujet":"Nombres de base (0 à 99)","rappel":"4 = よん, 7 = なな, 9 = きゅう (し, しち, く seulement dans certains mots). 20 = にじゅう, 30 = さんじゅう…"},{"id":"pr-nombres-25","theme":"nombres","mot":"百","lecture":"ひゃく","sens":"cent","note":"100 = ひゃく. On ne dit pas いちひゃく : 百 seul suffit.","sujet":"Centaines","rappel":"百 = ひゃく, sans いち. Exceptions : 300 = さんびゃく, 600 = ろっぴゃく, 800 = はっぴゃく."},{"id":"pr-nombres-26","theme":"nombres","mot":"二百","lecture":"にひゃく","sens":"deux cents","note":"200 = にひゃく (régulier).","sujet":"Centaines","rappel":"百 = ひゃく, sans いち. Exceptions : 300 = さんびゃく, 600 = ろっぴゃく, 800 = はっぴゃく."},{"id":"pr-nombres-27","theme":"nombres","mot":"三百","lecture":"さんびゃく","sens":"trois cents","note":"Irrégulier : 300 = さんびゃく (ひゃく devient びゃく après さん).","sujet":"Centaines","rappel":"百 = ひゃく, sans いち. Exceptions : 300 = さんびゃく, 600 = ろっぴゃく, 800 = はっぴゃく."},{"id":"pr-nombres-28","theme":"nombres","mot":"四百","lecture":"よんひゃく","sens":"quatre cents","note":"400 = よんひゃく (régulier).","sujet":"Centaines","rappel":"百 = ひゃく, sans いち. Exceptions : 300 = さんびゃく, 600 = ろっぴゃく, 800 = はっぴゃく."},{"id":"pr-nombres-29","theme":"nombres","mot":"五百","lecture":"ごひゃく","sens":"cinq cents","note":"500 = ごひゃく (régulier).","sujet":"Centaines","rappel":"百 = ひゃく, sans いち. Exceptions : 300 = さんびゃく, 600 = ろっぴゃく, 800 = はっぴゃく."},{"id":"pr-nombres-30","theme":"nombres","mot":"六百","lecture":"ろっぴゃく","sens":"six cents","note":"Irrégulier : 600 = ろっぴゃく (petit っ et ぴゃく).","sujet":"Centaines","rappel":"百 = ひゃく, sans いち. Exceptions : 300 = さんびゃく, 600 = ろっぴゃく, 800 = はっぴゃく."},{"id":"pr-nombres-31","theme":"nombres","mot":"七百","lecture":"ななひゃく","sens":"sept cents","note":"700 = ななひゃく (régulier).","sujet":"Centaines","rappel":"百 = ひゃく, sans いち. Exceptions : 300 = さんびゃく, 600 = ろっぴゃく, 800 = はっぴゃく."},{"id":"pr-nombres-32","theme":"nombres","mot":"八百","lecture":"はっぴゃく","sens":"huit cents","note":"Irrégulier : 800 = はっぴゃく (petit っ et ぴゃく).","sujet":"Centaines","rappel":"百 = ひゃく, sans いち. Exceptions : 300 = さんびゃく, 600 = ろっぴゃく, 800 = はっぴゃく."},{"id":"pr-nombres-33","theme":"nombres","mot":"九百","lecture":"きゅうひゃく","sens":"neuf cents","note":"900 = きゅうひゃく (régulier).","sujet":"Centaines","rappel":"百 = ひゃく, sans いち. Exceptions : 300 = さんびゃく, 600 = ろっぴゃく, 800 = はっぴゃく."},{"id":"pr-nombres-34","theme":"nombres","mot":"千","lecture":"せん","sens":"mille","note":"1000 = せん. Seul, 千 suffit (一千 est possible mais rare). Pour 1 000 yens : 千円.","sujet":"Milliers","rappel":"千 = せん, sans いち. Exceptions : 3000 = さんぜん, 8000 = はっせん."},{"id":"pr-nombres-35","theme":"nombres","mot":"二千","lecture":"にせん","sens":"deux mille","note":"2000 = にせん (régulier).","sujet":"Milliers","rappel":"千 = せん, sans いち. Exceptions : 3000 = さんぜん, 8000 = はっせん."},{"id":"pr-nombres-36","theme":"nombres","mot":"三千","lecture":"さんぜん","sens":"trois mille","note":"Irrégulier : 3000 = さんぜん (せん devient ぜん après さん).","sujet":"Milliers","rappel":"千 = せん, sans いち. Exceptions : 3000 = さんぜん, 8000 = はっせん."},{"id":"pr-nombres-37","theme":"nombres","mot":"四千","lecture":"よんせん","sens":"quatre mille","note":"4000 = よんせん (régulier).","sujet":"Milliers","rappel":"千 = せん, sans いち. Exceptions : 3000 = さんぜん, 8000 = はっせん."},{"id":"pr-nombres-38","theme":"nombres","mot":"五千","lecture":"ごせん","sens":"cinq mille","note":"5000 = ごせん (régulier).","sujet":"Milliers","rappel":"千 = せん, sans いち. Exceptions : 3000 = さんぜん, 8000 = はっせん."},{"id":"pr-nombres-39","theme":"nombres","mot":"六千","lecture":"ろくせん","sens":"six mille","note":"6000 = ろくせん (régulier, pas de petit っ).","sujet":"Milliers","rappel":"千 = せん, sans いち. Exceptions : 3000 = さんぜん, 8000 = はっせん."},{"id":"pr-nombres-40","theme":"nombres","mot":"七千","lecture":"ななせん","sens":"sept mille","note":"7000 = ななせん (régulier).","sujet":"Milliers","rappel":"千 = せん, sans いち. Exceptions : 3000 = さんぜん, 8000 = はっせん."},{"id":"pr-nombres-41","theme":"nombres","mot":"八千","lecture":"はっせん","sens":"huit mille","note":"Irrégulier : 8000 = はっせん (はち devient はっ).","sujet":"Milliers","rappel":"千 = せん, sans いち. Exceptions : 3000 = さんぜん, 8000 = はっせん."},{"id":"pr-nombres-42","theme":"nombres","mot":"九千","lecture":"きゅうせん","sens":"neuf mille","note":"9000 = きゅうせん (régulier).","sujet":"Milliers","rappel":"千 = せん, sans いち. Exceptions : 3000 = さんぜん, 8000 = はっせん."},{"id":"pr-nombres-43","theme":"nombres","mot":"一万","lecture":"いちまん","sens":"dix mille","note":"万 = 10 000. Contrairement à 百 et 千, on doit dire いちまん (一 obligatoire).","sujet":"Dizaines de milliers et plus","rappel":"万 = 10 000, 億 = 100 000 000. いち est obligatoire devant 万 et 億 ; on compte par 万 (20 000 = 2万)."},{"id":"pr-nombres-44","theme":"nombres","mot":"二万","lecture":"にまん","sens":"vingt mille","note":"20 000 = にまん. Le japonais compte par 万 (10 000) : 20 000 = « 2 万 ».","sujet":"Dizaines de milliers et plus","rappel":"万 = 10 000, 億 = 100 000 000. いち est obligatoire devant 万 et 億 ; on compte par 万 (20 000 = 2万)."},{"id":"pr-nombres-45","theme":"nombres","mot":"十万","lecture":"じゅうまん","sens":"cent mille","note":"100 000 = 10 万 : じゅうまん.","sujet":"Dizaines de milliers et plus","rappel":"万 = 10 000, 億 = 100 000 000. いち est obligatoire devant 万 et 億 ; on compte par 万 (20 000 = 2万)."},{"id":"pr-nombres-46","theme":"nombres","mot":"百万","lecture":"ひゃくまん","sens":"un million","note":"1 000 000 = 100 万 : ひゃくまん.","sujet":"Dizaines de milliers et plus","rappel":"万 = 10 000, 億 = 100 000 000. いち est obligatoire devant 万 et 億 ; on compte par 万 (20 000 = 2万)."},{"id":"pr-nombres-47","theme":"nombres","mot":"千万","lecture":"せんまん","sens":"dix millions","note":"10 000 000 = 1000 万 : せんまん.","sujet":"Dizaines de milliers et plus","rappel":"万 = 10 000, 億 = 100 000 000. いち est obligatoire devant 万 et 億 ; on compte par 万 (20 000 = 2万)."},{"id":"pr-nombres-48","theme":"nombres","mot":"一億","lecture":"いちおく","sens":"cent millions","note":"億 = 100 000 000 (10 000 × 10 000). Comme 万, on dit いちおく (一 obligatoire).","sujet":"Dizaines de milliers et plus","rappel":"万 = 10 000, 億 = 100 000 000. いち est obligatoire devant 万 et 億 ; on compte par 万 (20 000 = 2万)."},{"id":"pr-nombres-49","theme":"nombres","mot":"十億","lecture":"じゅうおく","sens":"un milliard","note":"1 000 000 000 = 10 億 : じゅうおく.","sujet":"Dizaines de milliers et plus","rappel":"万 = 10 000, 億 = 100 000 000. いち est obligatoire devant 万 et 億 ; on compte par 万 (20 000 = 2万)."},{"id":"pr-nombres-50","theme":"nombres","mot":"三百五十","lecture":"さんびゃくごじゅう","sens":"trois cent cinquante","note":"350 = 300 + 50 : さんびゃく + ごじゅう.","sujet":"Grands nombres composés","rappel":"On lit de gauche à droite, tranche par tranche : 万, 千, 百, 十 puis unités (三百五十 = さんびゃくごじゅう)."},{"id":"pr-nombres-51","theme":"nombres","mot":"千五百","lecture":"せんごひゃく","sens":"mille cinq cents","note":"1500 = 千 + 五百 : せん + ごひゃく.","sujet":"Grands nombres composés","rappel":"On lit de gauche à droite, tranche par tranche : 万, 千, 百, 十 puis unités (三百五十 = さんびゃくごじゅう)."},{"id":"pr-nombres-52","theme":"nombres","mot":"二千五百","lecture":"にせんごひゃく","sens":"deux mille cinq cents","note":"2500 : にせん + ごひゃく.","sujet":"Grands nombres composés","rappel":"On lit de gauche à droite, tranche par tranche : 万, 千, 百, 十 puis unités (三百五十 = さんびゃくごじゅう)."},{"id":"pr-nombres-53","theme":"nombres","mot":"一万二千","lecture":"いちまんにせん","sens":"douze mille","note":"12 000 = 1 万 + 2 千 : いちまん + にせん.","sujet":"Grands nombres composés","rappel":"On lit de gauche à droite, tranche par tranche : 万, 千, 百, 十 puis unités (三百五十 = さんびゃくごじゅう)."},{"id":"pr-nombres-54","theme":"nombres","mot":"二万五千","lecture":"にまんごせん","sens":"vingt-cinq mille","note":"25 000 = 2 万 + 5 千 : にまん + ごせん.","sujet":"Grands nombres composés","rappel":"On lit de gauche à droite, tranche par tranche : 万, 千, 百, 十 puis unités (三百五十 = さんびゃくごじゅう)."},{"id":"pr-nombres-55","theme":"nombres","mot":"百円","lecture":"ひゃくえん","sens":"cent yens","note":"円 (えん) = yen. 100 yens : ひゃくえん.","sujet":"Prix en yens","rappel":"Nombre + 円 (えん). Pas de いち devant 百 ou 千, mais いちまんえん pour 10 000."},{"id":"pr-nombres-56","theme":"nombres","mot":"三百円","lecture":"さんびゃくえん","sens":"trois cents yens","note":"300 : さんびゃく + えん.","sujet":"Prix en yens","rappel":"Nombre + 円 (えん). Pas de いち devant 百 ou 千, mais いちまんえん pour 10 000."},{"id":"pr-nombres-57","theme":"nombres","mot":"六百円","lecture":"ろっぴゃくえん","sens":"six cents yens","note":"600 : ろっぴゃく + えん.","sujet":"Prix en yens","rappel":"Nombre + 円 (えん). Pas de いち devant 百 ou 千, mais いちまんえん pour 10 000."},{"id":"pr-nombres-58","theme":"nombres","mot":"八百円","lecture":"はっぴゃくえん","sens":"huit cents yens","note":"800 : はっぴゃく + えん.","sujet":"Prix en yens","rappel":"Nombre + 円 (えん). Pas de いち devant 百 ou 千, mais いちまんえん pour 10 000."},{"id":"pr-nombres-59","theme":"nombres","mot":"千円","lecture":"せんえん","sens":"mille yens","note":"1000 yens : せんえん (pas いっせんえん).","sujet":"Prix en yens","rappel":"Nombre + 円 (えん). Pas de いち devant 百 ou 千, mais いちまんえん pour 10 000."},{"id":"pr-nombres-60","theme":"nombres","mot":"三千円","lecture":"さんぜんえん","sens":"trois mille yens","note":"3000 yens : さんぜん + えん.","sujet":"Prix en yens","rappel":"Nombre + 円 (えん). Pas de いち devant 百 ou 千, mais いちまんえん pour 10 000."},{"id":"pr-nombres-61","theme":"nombres","mot":"八千円","lecture":"はっせんえん","sens":"huit mille yens","note":"8000 yens : はっせん + えん.","sujet":"Prix en yens","rappel":"Nombre + 円 (えん). Pas de いち devant 百 ou 千, mais いちまんえん pour 10 000."},{"id":"pr-nombres-62","theme":"nombres","mot":"一万円","lecture":"いちまんえん","sens":"dix mille yens","note":"10 000 yens (un billet) : いちまんえん. Ici いち est obligatoire.","sujet":"Prix en yens","rappel":"Nombre + 円 (えん). Pas de いち devant 百 ou 千, mais いちまんえん pour 10 000."},{"id":"pr-nombres-63","theme":"nombres","mot":"半分","lecture":"はんぶん","sens":"moitié","note":"半 (はん) = demi + 分 (ぶん) = part : はんぶん. Ici 分 se lit ぶん, pas ふん (minute).","sujet":"Moitié et multiples","rappel":"半分 はんぶん = moitié ; nombre + 倍 (ばい) = « fois » (二倍 = double)."},{"id":"pr-nombres-64","theme":"nombres","mot":"二倍","lecture":"にばい","sens":"deux fois plus / double","note":"倍 (ばい) = fois (multiplication). 2 倍 = にばい.","sujet":"Moitié et multiples","rappel":"半分 はんぶん = moitié ; nombre + 倍 (ばい) = « fois » (二倍 = double)."},{"id":"pr-nombres-65","theme":"nombres","mot":"三倍","lecture":"さんばい","sens":"trois fois plus / triple","note":"3 倍 = さんばい. 倍 se lit ばい partout (にばい, さんばい).","sujet":"Moitié et multiples","rappel":"半分 はんぶん = moitié ; nombre + 倍 (ばい) = « fois » (二倍 = double)."},{"id":"pr-nombres-66","theme":"nombres","mot":"第一","lecture":"だいいち","sens":"premier (ordinal)","note":"第 (だい) + nombre = ordinal. 第一 = « le premier ».","sujet":"Nombres ordinaux","rappel":"第 (だい) + nombre, ou nombre + 番目 (ばんめ), forme l'ordinal."},{"id":"pr-nombres-67","theme":"nombres","mot":"第二","lecture":"だいに","sens":"deuxième (ordinal)","note":"第二 = « le deuxième ».","sujet":"Nombres ordinaux","rappel":"第 (だい) + nombre, ou nombre + 番目 (ばんめ), forme l'ordinal."},{"id":"pr-nombres-68","theme":"nombres","mot":"一番目","lecture":"いちばんめ","sens":"le premier / en première position","note":"番目 (ばんめ) = ordre. 一番目 = « en première position ».","sujet":"Nombres ordinaux","rappel":"第 (だい) + nombre, ou nombre + 番目 (ばんめ), forme l'ordinal."},{"id":"pr-nombres-69","theme":"nombres","mot":"二番目","lecture":"にばんめ","sens":"le deuxième","note":"二番目 = « le deuxième ».","sujet":"Nombres ordinaux","rappel":"第 (だい) + nombre, ou nombre + 番目 (ばんめ), forme l'ordinal."},{"id":"pr-nombres-70","theme":"nombres","mot":"何番目","lecture":"なんばんめ","sens":"le combientième","note":"何 + 番目 : なんばんめ.","sujet":"Nombres ordinaux","rappel":"第 (だい) + nombre, ou nombre + 番目 (ばんめ), forme l'ordinal."},{"id":"pr-verbes1-01","theme":"verbes1","mot":"書いて","lecture":"かいて","sens":"forme en て de 書く (écrire)","note":"書く est du groupe 1 (finale く) : く → いて. Résultat : 書いて.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て.","base":"書く","baseLecture":"かく"},{"id":"pr-verbes1-02","theme":"verbes1","mot":"行って","lecture":"いって","sens":"forme en て de 行く (aller)","note":"行く est du groupe 1 (finale く) : く → って. Résultat : 行って. Exception : 行く fait 行って / 行った (pas 行いて).","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て.","base":"行く","baseLecture":"いく"},{"id":"pr-verbes1-03","theme":"verbes1","mot":"泳いで","lecture":"およいで","sens":"forme en て de 泳ぐ (nager)","note":"泳ぐ est du groupe 1 (finale ぐ) : ぐ → いで. Résultat : 泳いで.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て.","base":"泳ぐ","baseLecture":"およぐ"},{"id":"pr-verbes1-04","theme":"verbes1","mot":"話して","lecture":"はなして","sens":"forme en て de 話す (parler)","note":"話す est du groupe 1 (finale す) : す → して. Résultat : 話して.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て.","base":"話す","baseLecture":"はなす"},{"id":"pr-verbes1-05","theme":"verbes1","mot":"待って","lecture":"まって","sens":"forme en て de 待つ (attendre)","note":"待つ est du groupe 1 (finale つ) : つ → って. Résultat : 待って.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て.","base":"待つ","baseLecture":"まつ"},{"id":"pr-verbes1-06","theme":"verbes1","mot":"死んで","lecture":"しんで","sens":"forme en て de 死ぬ (mourir)","note":"死ぬ est du groupe 1 (finale ぬ) : ぬ → んで. Résultat : 死んで.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て.","base":"死ぬ","baseLecture":"しぬ"},{"id":"pr-verbes1-07","theme":"verbes1","mot":"遊んで","lecture":"あそんで","sens":"forme en て de 遊ぶ (s'amuser)","note":"遊ぶ est du groupe 1 (finale ぶ) : ぶ → んで. Résultat : 遊んで.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て.","base":"遊ぶ","baseLecture":"あそぶ"},{"id":"pr-verbes1-08","theme":"verbes1","mot":"読んで","lecture":"よんで","sens":"forme en て de 読む (lire)","note":"読む est du groupe 1 (finale む) : む → んで. Résultat : 読んで.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て.","base":"読む","baseLecture":"よむ"},{"id":"pr-verbes1-09","theme":"verbes1","mot":"帰って","lecture":"かえって","sens":"forme en て de 帰る (rentrer)","note":"帰る est du groupe 1 (finale る) : る → って. Résultat : 帰って.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て.","base":"帰る","baseLecture":"かえる"},{"id":"pr-verbes1-10","theme":"verbes1","mot":"買って","lecture":"かって","sens":"forme en て de 買う (acheter)","note":"買う est du groupe 1 (finale う) : う → って. Résultat : 買って.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て.","base":"買う","baseLecture":"かう"},{"id":"pr-verbes1-11","theme":"verbes1","mot":"食べて","lecture":"たべて","sens":"forme en て de 食べる (manger)","note":"食べる est du groupe 2 : on enlève る, puis on ajoute て. Résultat : 食べて.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て.","base":"食べる","baseLecture":"たべる"},{"id":"pr-verbes1-12","theme":"verbes1","mot":"見て","lecture":"みて","sens":"forme en て de 見る (voir / regarder)","note":"見る est du groupe 2 : on enlève る, puis on ajoute て. Résultat : 見て.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て.","base":"見る","baseLecture":"みる"},{"id":"pr-verbes1-13","theme":"verbes1","mot":"勉強して","lecture":"べんきょうして","sens":"forme en て de 勉強する (étudier)","note":"勉強する est un verbe en する : seul する change (する → して). Résultat : 勉強して.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て.","base":"勉強する","baseLecture":"べんきょうする"},{"id":"pr-verbes1-14","theme":"verbes1","mot":"来て","lecture":"きて","sens":"forme en て de 来る (venir)","note":"来る est irrégulier, et sa lecture change selon la forme. Ici : 来て. Lecture : きて.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て.","base":"来る","baseLecture":"くる"},{"id":"pr-verbes1-15","theme":"verbes1","mot":"書かない","lecture":"かかない","sens":"ne pas écrire — forme négative de 書く","note":"書く est du groupe 1 (finale く) : く passe à か (ligne あ), puis on ajoute ない. Résultat : 書かない.","sujet":"Forme négative (ない)","rappel":"Groupe 1 : la finale passe à la ligne あ (う → わ) + ない. Groupe 2 : る → ない.","base":"書く","baseLecture":"かく"},{"id":"pr-verbes1-16","theme":"verbes1","mot":"買わない","lecture":"かわない","sens":"ne pas acheter — forme négative de 買う","note":"買う est du groupe 1 (finale う) : う passe à わ (ligne あ), puis on ajoute ない. Résultat : 買わない. Cas particulier : う devient わ (pas あ).","sujet":"Forme négative (ない)","rappel":"Groupe 1 : la finale passe à la ligne あ (う → わ) + ない. Groupe 2 : る → ない.","base":"買う","baseLecture":"かう"},{"id":"pr-verbes1-17","theme":"verbes1","mot":"会わない","lecture":"あわない","sens":"ne pas rencontrer — forme négative de 会う","note":"会う est du groupe 1 (finale う) : う passe à わ (ligne あ), puis on ajoute ない. Résultat : 会わない. Cas particulier : う devient わ (pas あ).","sujet":"Forme négative (ない)","rappel":"Groupe 1 : la finale passe à la ligne あ (う → わ) + ない. Groupe 2 : る → ない.","base":"会う","baseLecture":"あう"},{"id":"pr-verbes1-18","theme":"verbes1","mot":"待たない","lecture":"またない","sens":"ne pas attendre — forme négative de 待つ","note":"待つ est du groupe 1 (finale つ) : つ passe à た (ligne あ), puis on ajoute ない. Résultat : 待たない.","sujet":"Forme négative (ない)","rappel":"Groupe 1 : la finale passe à la ligne あ (う → わ) + ない. Groupe 2 : る → ない.","base":"待つ","baseLecture":"まつ"},{"id":"pr-verbes1-19","theme":"verbes1","mot":"話さない","lecture":"はなさない","sens":"ne pas parler — forme négative de 話す","note":"話す est du groupe 1 (finale す) : す passe à さ (ligne あ), puis on ajoute ない. Résultat : 話さない.","sujet":"Forme négative (ない)","rappel":"Groupe 1 : la finale passe à la ligne あ (う → わ) + ない. Groupe 2 : る → ない.","base":"話す","baseLecture":"はなす"},{"id":"pr-verbes1-20","theme":"verbes1","mot":"読まない","lecture":"よまない","sens":"ne pas lire — forme négative de 読む","note":"読む est du groupe 1 (finale む) : む passe à ま (ligne あ), puis on ajoute ない. Résultat : 読まない.","sujet":"Forme négative (ない)","rappel":"Groupe 1 : la finale passe à la ligne あ (う → わ) + ない. Groupe 2 : る → ない.","base":"読む","baseLecture":"よむ"},{"id":"pr-verbes1-21","theme":"verbes1","mot":"食べない","lecture":"たべない","sens":"ne pas manger — forme négative de 食べる","note":"食べる est du groupe 2 : on enlève る, puis on ajoute ない. Résultat : 食べない.","sujet":"Forme négative (ない)","rappel":"Groupe 1 : la finale passe à la ligne あ (う → わ) + ない. Groupe 2 : る → ない.","base":"食べる","baseLecture":"たべる"},{"id":"pr-verbes1-22","theme":"verbes1","mot":"見ない","lecture":"みない","sens":"ne pas voir — forme négative de 見る","note":"見る est du groupe 2 : on enlève る, puis on ajoute ない. Résultat : 見ない.","sujet":"Forme négative (ない)","rappel":"Groupe 1 : la finale passe à la ligne あ (う → わ) + ない. Groupe 2 : る → ない.","base":"見る","baseLecture":"みる"},{"id":"pr-verbes1-23","theme":"verbes1","mot":"勉強しない","lecture":"べんきょうしない","sens":"ne pas étudier — forme négative de 勉強する","note":"勉強する est un verbe en する : seul する change (する → しない). Résultat : 勉強しない.","sujet":"Forme négative (ない)","rappel":"Groupe 1 : la finale passe à la ligne あ (う → わ) + ない. Groupe 2 : る → ない.","base":"勉強する","baseLecture":"べんきょうする"},{"id":"pr-verbes1-24","theme":"verbes1","mot":"来ない","lecture":"こない","sens":"ne pas venir — forme négative de 来る","note":"来る est irrégulier, et sa lecture change selon la forme. Ici : 来ない. Lecture : こない.","sujet":"Forme négative (ない)","rappel":"Groupe 1 : la finale passe à la ligne あ (う → わ) + ない. Groupe 2 : る → ない.","base":"来る","baseLecture":"くる"},{"id":"pr-verbes1-25","theme":"verbes1","mot":"行った","lecture":"いった","sens":"forme passée (た) de 行く (aller)","note":"行く est du groupe 1 (finale く) : く → った. Résultat : 行った. Exception : 行く fait 行って / 行った (pas 行いて).","sujet":"Forme passée (た)","rappel":"Comme la forme en て, avec た / だ à la place de て / で.","base":"行く","baseLecture":"いく"},{"id":"pr-verbes1-26","theme":"verbes1","mot":"飲んだ","lecture":"のんだ","sens":"forme passée (た) de 飲む (boire)","note":"飲む est du groupe 1 (finale む) : む → んだ. Résultat : 飲んだ.","sujet":"Forme passée (た)","rappel":"Comme la forme en て, avec た / だ à la place de て / で.","base":"飲む","baseLecture":"のむ"},{"id":"pr-verbes1-27","theme":"verbes1","mot":"泳いだ","lecture":"およいだ","sens":"forme passée (た) de 泳ぐ (nager)","note":"泳ぐ est du groupe 1 (finale ぐ) : ぐ → いだ. Résultat : 泳いだ.","sujet":"Forme passée (た)","rappel":"Comme la forme en て, avec た / だ à la place de て / で.","base":"泳ぐ","baseLecture":"およぐ"},{"id":"pr-verbes1-28","theme":"verbes1","mot":"使った","lecture":"つかった","sens":"forme passée (た) de 使う (utiliser)","note":"使う est du groupe 1 (finale う) : う → った. Résultat : 使った.","sujet":"Forme passée (た)","rappel":"Comme la forme en て, avec た / だ à la place de て / で.","base":"使う","baseLecture":"つかう"},{"id":"pr-verbes1-29","theme":"verbes1","mot":"食べた","lecture":"たべた","sens":"forme passée (た) de 食べる (manger)","note":"食べる est du groupe 2 : on enlève る, puis on ajoute た. Résultat : 食べた.","sujet":"Forme passée (た)","rappel":"Comme la forme en て, avec た / だ à la place de て / で.","base":"食べる","baseLecture":"たべる"},{"id":"pr-verbes1-30","theme":"verbes1","mot":"勉強した","lecture":"べんきょうした","sens":"forme passée (た) de 勉強する (étudier)","note":"勉強する est un verbe en する : seul する change (する → した). Résultat : 勉強した.","sujet":"Forme passée (た)","rappel":"Comme la forme en て, avec た / だ à la place de て / で.","base":"勉強する","baseLecture":"べんきょうする"},{"id":"pr-verbes1-31","theme":"verbes1","mot":"来た","lecture":"きた","sens":"forme passée (た) de 来る (venir)","note":"来る est irrégulier, et sa lecture change selon la forme. Ici : 来た. Lecture : きた.","sujet":"Forme passée (た)","rappel":"Comme la forme en て, avec た / だ à la place de て / で.","base":"来る","baseLecture":"くる"},{"id":"pr-verbes1-32","theme":"verbes1","mot":"書きたい","lecture":"かきたい","sens":"vouloir écrire — forme en たい de 書く","note":"書く est du groupe 1 (finale く) : く passe à き (ligne い), puis on ajoute たい. Résultat : 書きたい.","sujet":"Forme en たい (vouloir)","rappel":"Groupe 1 : la finale passe à la ligne い + たい. Groupe 2 : る → たい.","base":"書く","baseLecture":"かく"},{"id":"pr-verbes1-33","theme":"verbes1","mot":"行きたい","lecture":"いきたい","sens":"vouloir aller — forme en たい de 行く","note":"行く est du groupe 1 (finale く) : く passe à き (ligne い), puis on ajoute たい. Résultat : 行きたい.","sujet":"Forme en たい (vouloir)","rappel":"Groupe 1 : la finale passe à la ligne い + たい. Groupe 2 : る → たい.","base":"行く","baseLecture":"いく"},{"id":"pr-verbes1-34","theme":"verbes1","mot":"飲みたい","lecture":"のみたい","sens":"vouloir boire — forme en たい de 飲む","note":"飲む est du groupe 1 (finale む) : む passe à み (ligne い), puis on ajoute たい. Résultat : 飲みたい.","sujet":"Forme en たい (vouloir)","rappel":"Groupe 1 : la finale passe à la ligne い + たい. Groupe 2 : る → たい.","base":"飲む","baseLecture":"のむ"},{"id":"pr-verbes1-35","theme":"verbes1","mot":"会いたい","lecture":"あいたい","sens":"vouloir rencontrer — forme en たい de 会う","note":"会う est du groupe 1 (finale う) : う passe à い (ligne い), puis on ajoute たい. Résultat : 会いたい.","sujet":"Forme en たい (vouloir)","rappel":"Groupe 1 : la finale passe à la ligne い + たい. Groupe 2 : る → たい.","base":"会う","baseLecture":"あう"},{"id":"pr-verbes1-36","theme":"verbes1","mot":"食べたい","lecture":"たべたい","sens":"vouloir manger — forme en たい de 食べる","note":"食べる est du groupe 2 : on enlève る, puis on ajoute たい. Résultat : 食べたい.","sujet":"Forme en たい (vouloir)","rappel":"Groupe 1 : la finale passe à la ligne い + たい. Groupe 2 : る → たい.","base":"食べる","baseLecture":"たべる"},{"id":"pr-verbes1-37","theme":"verbes1","mot":"見たい","lecture":"みたい","sens":"vouloir voir — forme en たい de 見る","note":"見る est du groupe 2 : on enlève る, puis on ajoute たい. Résultat : 見たい.","sujet":"Forme en たい (vouloir)","rappel":"Groupe 1 : la finale passe à la ligne い + たい. Groupe 2 : る → たい.","base":"見る","baseLecture":"みる"},{"id":"pr-verbes2-01","theme":"verbes2","mot":"書ける","lecture":"かける","sens":"pouvoir écrire — forme potentielle de 書く","note":"書く est du groupe 1 (finale く) : く passe à け (ligne え), puis on ajoute る. Résultat : 書ける.","sujet":"Forme potentielle (pouvoir)","rappel":"Groupe 1 : la finale passe à la ligne え + る. Groupe 2 : る → られる. する → できる.","base":"書く","baseLecture":"かく"},{"id":"pr-verbes2-02","theme":"verbes2","mot":"読める","lecture":"よめる","sens":"pouvoir lire — forme potentielle de 読む","note":"読む est du groupe 1 (finale む) : む passe à め (ligne え), puis on ajoute る. Résultat : 読める.","sujet":"Forme potentielle (pouvoir)","rappel":"Groupe 1 : la finale passe à la ligne え + る. Groupe 2 : る → られる. する → できる.","base":"読む","baseLecture":"よむ"},{"id":"pr-verbes2-03","theme":"verbes2","mot":"話せる","lecture":"はなせる","sens":"pouvoir parler — forme potentielle de 話す","note":"話す est du groupe 1 (finale す) : す passe à せ (ligne え), puis on ajoute る. Résultat : 話せる.","sujet":"Forme potentielle (pouvoir)","rappel":"Groupe 1 : la finale passe à la ligne え + る. Groupe 2 : る → られる. する → できる.","base":"話す","baseLecture":"はなす"},{"id":"pr-verbes2-04","theme":"verbes2","mot":"買える","lecture":"かえる","sens":"pouvoir acheter — forme potentielle de 買う","note":"買う est du groupe 1 (finale う) : う passe à え (ligne え), puis on ajoute る. Résultat : 買える.","sujet":"Forme potentielle (pouvoir)","rappel":"Groupe 1 : la finale passe à la ligne え + る. Groupe 2 : る → られる. する → できる.","base":"買う","baseLecture":"かう"},{"id":"pr-verbes2-05","theme":"verbes2","mot":"行ける","lecture":"いける","sens":"pouvoir aller — forme potentielle de 行く","note":"行く est du groupe 1 (finale く) : く passe à け (ligne え), puis on ajoute る. Résultat : 行ける.","sujet":"Forme potentielle (pouvoir)","rappel":"Groupe 1 : la finale passe à la ligne え + る. Groupe 2 : る → られる. する → できる.","base":"行く","baseLecture":"いく"},{"id":"pr-verbes2-06","theme":"verbes2","mot":"泳げる","lecture":"およげる","sens":"pouvoir nager — forme potentielle de 泳ぐ","note":"泳ぐ est du groupe 1 (finale ぐ) : ぐ passe à げ (ligne え), puis on ajoute る. Résultat : 泳げる.","sujet":"Forme potentielle (pouvoir)","rappel":"Groupe 1 : la finale passe à la ligne え + る. Groupe 2 : る → られる. する → できる.","base":"泳ぐ","baseLecture":"およぐ"},{"id":"pr-verbes2-07","theme":"verbes2","mot":"食べられる","lecture":"たべられる","sens":"pouvoir manger — forme potentielle de 食べる","note":"食べる est du groupe 2 : on enlève る, puis on ajoute られる. Résultat : 食べられる. Même forme pour le potentiel et le passif : le contexte décide.","sujet":"Forme potentielle (pouvoir)","rappel":"Groupe 1 : la finale passe à la ligne え + る. Groupe 2 : る → られる. する → できる.","base":"食べる","baseLecture":"たべる"},{"id":"pr-verbes2-08","theme":"verbes2","mot":"見られる","lecture":"みられる","sens":"pouvoir voir — forme potentielle de 見る","note":"見る est du groupe 2 : on enlève る, puis on ajoute られる. Résultat : 見られる. Même forme pour le potentiel et le passif : le contexte décide.","sujet":"Forme potentielle (pouvoir)","rappel":"Groupe 1 : la finale passe à la ligne え + る. Groupe 2 : る → られる. する → できる.","base":"見る","baseLecture":"みる"},{"id":"pr-verbes2-09","theme":"verbes2","mot":"勉強できる","lecture":"べんきょうできる","sens":"pouvoir étudier — forme potentielle de 勉強する","note":"勉強する est un verbe en する : seul する change (する → できる). Résultat : 勉強できる.","sujet":"Forme potentielle (pouvoir)","rappel":"Groupe 1 : la finale passe à la ligne え + る. Groupe 2 : る → られる. する → できる.","base":"勉強する","baseLecture":"べんきょうする"},{"id":"pr-verbes2-10","theme":"verbes2","mot":"来られる","lecture":"こられる","sens":"pouvoir venir — forme potentielle de 来る","note":"来る est irrégulier, et sa lecture change selon la forme. Ici : 来られる. Lecture : こられる.","sujet":"Forme potentielle (pouvoir)","rappel":"Groupe 1 : la finale passe à la ligne え + る. Groupe 2 : る → られる. する → できる.","base":"来る","baseLecture":"くる"},{"id":"pr-verbes2-11","theme":"verbes2","mot":"書け","lecture":"かけ","sens":"ordre : « écrire ! » — impératif de 書く","note":"書く est du groupe 1 (finale く) : く passe à け (ligne え). Résultat : 書け.","sujet":"Impératif (ordre brusque)","rappel":"Groupe 1 : la finale passe à la ligne え. Groupe 2 : る → ろ. する → しろ, 来る → 来い.","base":"書く","baseLecture":"かく"},{"id":"pr-verbes2-12","theme":"verbes2","mot":"読め","lecture":"よめ","sens":"ordre : « lire ! » — impératif de 読む","note":"読む est du groupe 1 (finale む) : む passe à め (ligne え). Résultat : 読め.","sujet":"Impératif (ordre brusque)","rappel":"Groupe 1 : la finale passe à la ligne え. Groupe 2 : る → ろ. する → しろ, 来る → 来い.","base":"読む","baseLecture":"よむ"},{"id":"pr-verbes2-13","theme":"verbes2","mot":"待て","lecture":"まて","sens":"ordre : « attendre ! » — impératif de 待つ","note":"待つ est du groupe 1 (finale つ) : つ passe à て (ligne え). Résultat : 待て.","sujet":"Impératif (ordre brusque)","rappel":"Groupe 1 : la finale passe à la ligne え. Groupe 2 : る → ろ. する → しろ, 来る → 来い.","base":"待つ","baseLecture":"まつ"},{"id":"pr-verbes2-14","theme":"verbes2","mot":"帰れ","lecture":"かえれ","sens":"ordre : « rentrer ! » — impératif de 帰る","note":"帰る est du groupe 1 (finale る) : る passe à れ (ligne え). Résultat : 帰れ.","sujet":"Impératif (ordre brusque)","rappel":"Groupe 1 : la finale passe à la ligne え. Groupe 2 : る → ろ. する → しろ, 来る → 来い.","base":"帰る","baseLecture":"かえる"},{"id":"pr-verbes2-15","theme":"verbes2","mot":"買え","lecture":"かえ","sens":"ordre : « acheter ! » — impératif de 買う","note":"買う est du groupe 1 (finale う) : う passe à え (ligne え). Résultat : 買え.","sujet":"Impératif (ordre brusque)","rappel":"Groupe 1 : la finale passe à la ligne え. Groupe 2 : る → ろ. する → しろ, 来る → 来い.","base":"買う","baseLecture":"かう"},{"id":"pr-verbes2-16","theme":"verbes2","mot":"行け","lecture":"いけ","sens":"ordre : « aller ! » — impératif de 行く","note":"行く est du groupe 1 (finale く) : く passe à け (ligne え). Résultat : 行け.","sujet":"Impératif (ordre brusque)","rappel":"Groupe 1 : la finale passe à la ligne え. Groupe 2 : る → ろ. する → しろ, 来る → 来い.","base":"行く","baseLecture":"いく"},{"id":"pr-verbes2-17","theme":"verbes2","mot":"食べろ","lecture":"たべろ","sens":"ordre : « manger ! » — impératif de 食べる","note":"食べる est du groupe 2 : on enlève る, puis on ajoute ろ. Résultat : 食べろ.","sujet":"Impératif (ordre brusque)","rappel":"Groupe 1 : la finale passe à la ligne え. Groupe 2 : る → ろ. する → しろ, 来る → 来い.","base":"食べる","baseLecture":"たべる"},{"id":"pr-verbes2-18","theme":"verbes2","mot":"見ろ","lecture":"みろ","sens":"ordre : « voir ! » — impératif de 見る","note":"見る est du groupe 2 : on enlève る, puis on ajoute ろ. Résultat : 見ろ.","sujet":"Impératif (ordre brusque)","rappel":"Groupe 1 : la finale passe à la ligne え. Groupe 2 : る → ろ. する → しろ, 来る → 来い.","base":"見る","baseLecture":"みる"},{"id":"pr-verbes2-19","theme":"verbes2","mot":"勉強しろ","lecture":"べんきょうしろ","sens":"ordre : « étudier ! » — impératif de 勉強する","note":"勉強する est un verbe en する : seul する change (する → しろ). Résultat : 勉強しろ.","sujet":"Impératif (ordre brusque)","rappel":"Groupe 1 : la finale passe à la ligne え. Groupe 2 : る → ろ. する → しろ, 来る → 来い.","base":"勉強する","baseLecture":"べんきょうする"},{"id":"pr-verbes2-20","theme":"verbes2","mot":"来い","lecture":"こい","sens":"ordre : « venir ! » — impératif de 来る","note":"来る est irrégulier, et sa lecture change selon la forme. Ici : 来い. Lecture : こい.","sujet":"Impératif (ordre brusque)","rappel":"Groupe 1 : la finale passe à la ligne え. Groupe 2 : る → ろ. する → しろ, 来る → 来い.","base":"来る","baseLecture":"くる"},{"id":"pr-verbes2-21","theme":"verbes2","mot":"書こう","lecture":"かこう","sens":"forme volitive de 書く (écrire) : « allons… / je vais… »","note":"書く est du groupe 1 (finale く) : く passe à こ (ligne お), puis on ajoute う. Résultat : 書こう.","sujet":"Forme volitive (« allons… »)","rappel":"Groupe 1 : la finale passe à la ligne お + う. Groupe 2 : る → よう.","base":"書く","baseLecture":"かく"},{"id":"pr-verbes2-22","theme":"verbes2","mot":"読もう","lecture":"よもう","sens":"forme volitive de 読む (lire) : « allons… / je vais… »","note":"読む est du groupe 1 (finale む) : む passe à も (ligne お), puis on ajoute う. Résultat : 読もう.","sujet":"Forme volitive (« allons… »)","rappel":"Groupe 1 : la finale passe à la ligne お + う. Groupe 2 : る → よう.","base":"読む","baseLecture":"よむ"},{"id":"pr-verbes2-23","theme":"verbes2","mot":"帰ろう","lecture":"かえろう","sens":"forme volitive de 帰る (rentrer) : « allons… / je vais… »","note":"帰る est du groupe 1 (finale る) : る passe à ろ (ligne お), puis on ajoute う. Résultat : 帰ろう.","sujet":"Forme volitive (« allons… »)","rappel":"Groupe 1 : la finale passe à la ligne お + う. Groupe 2 : る → よう.","base":"帰る","baseLecture":"かえる"},{"id":"pr-verbes2-24","theme":"verbes2","mot":"話そう","lecture":"はなそう","sens":"forme volitive de 話す (parler) : « allons… / je vais… »","note":"話す est du groupe 1 (finale す) : す passe à そ (ligne お), puis on ajoute う. Résultat : 話そう.","sujet":"Forme volitive (« allons… »)","rappel":"Groupe 1 : la finale passe à la ligne お + う. Groupe 2 : る → よう.","base":"話す","baseLecture":"はなす"},{"id":"pr-verbes2-25","theme":"verbes2","mot":"食べよう","lecture":"たべよう","sens":"forme volitive de 食べる (manger) : « allons… / je vais… »","note":"食べる est du groupe 2 : on enlève る, puis on ajoute よう. Résultat : 食べよう.","sujet":"Forme volitive (« allons… »)","rappel":"Groupe 1 : la finale passe à la ligne お + う. Groupe 2 : る → よう.","base":"食べる","baseLecture":"たべる"},{"id":"pr-verbes2-26","theme":"verbes2","mot":"見よう","lecture":"みよう","sens":"forme volitive de 見る (voir / regarder) : « allons… / je vais… »","note":"見る est du groupe 2 : on enlève る, puis on ajoute よう. Résultat : 見よう.","sujet":"Forme volitive (« allons… »)","rappel":"Groupe 1 : la finale passe à la ligne お + う. Groupe 2 : る → よう.","base":"見る","baseLecture":"みる"},{"id":"pr-verbes2-27","theme":"verbes2","mot":"勉強しよう","lecture":"べんきょうしよう","sens":"forme volitive de 勉強する (étudier) : « allons… / je vais… »","note":"勉強する est un verbe en する : seul する change (する → しよう). Résultat : 勉強しよう.","sujet":"Forme volitive (« allons… »)","rappel":"Groupe 1 : la finale passe à la ligne お + う. Groupe 2 : る → よう.","base":"勉強する","baseLecture":"べんきょうする"},{"id":"pr-verbes2-28","theme":"verbes2","mot":"来よう","lecture":"こよう","sens":"forme volitive de 来る (venir) : « allons… / je vais… »","note":"来る est irrégulier, et sa lecture change selon la forme. Ici : 来よう. Lecture : こよう.","sujet":"Forme volitive (« allons… »)","rappel":"Groupe 1 : la finale passe à la ligne お + う. Groupe 2 : る → よう.","base":"来る","baseLecture":"くる"},{"id":"pr-verbes2-29","theme":"verbes2","mot":"書けば","lecture":"かけば","sens":"conditionnel en ば de 書く (écrire) : « si on… »","note":"書く est du groupe 1 (finale く) : く passe à け (ligne え), puis on ajoute ば. Résultat : 書けば.","sujet":"Conditionnel en ば","rappel":"Groupe 1 : la finale passe à la ligne え + ば. Groupe 2 : る → れば.","base":"書く","baseLecture":"かく"},{"id":"pr-verbes2-30","theme":"verbes2","mot":"読めば","lecture":"よめば","sens":"conditionnel en ば de 読む (lire) : « si on… »","note":"読む est du groupe 1 (finale む) : む passe à め (ligne え), puis on ajoute ば. Résultat : 読めば.","sujet":"Conditionnel en ば","rappel":"Groupe 1 : la finale passe à la ligne え + ば. Groupe 2 : る → れば.","base":"読む","baseLecture":"よむ"},{"id":"pr-verbes2-31","theme":"verbes2","mot":"行けば","lecture":"いけば","sens":"conditionnel en ば de 行く (aller) : « si on… »","note":"行く est du groupe 1 (finale く) : く passe à け (ligne え), puis on ajoute ば. Résultat : 行けば.","sujet":"Conditionnel en ば","rappel":"Groupe 1 : la finale passe à la ligne え + ば. Groupe 2 : る → れば.","base":"行く","baseLecture":"いく"},{"id":"pr-verbes2-32","theme":"verbes2","mot":"食べれば","lecture":"たべれば","sens":"conditionnel en ば de 食べる (manger) : « si on… »","note":"食べる est du groupe 2 : on enlève る, puis on ajoute れば. Résultat : 食べれば.","sujet":"Conditionnel en ば","rappel":"Groupe 1 : la finale passe à la ligne え + ば. Groupe 2 : る → れば.","base":"食べる","baseLecture":"たべる"},{"id":"pr-verbes2-33","theme":"verbes2","mot":"見れば","lecture":"みれば","sens":"conditionnel en ば de 見る (voir / regarder) : « si on… »","note":"見る est du groupe 2 : on enlève る, puis on ajoute れば. Résultat : 見れば.","sujet":"Conditionnel en ば","rappel":"Groupe 1 : la finale passe à la ligne え + ば. Groupe 2 : る → れば.","base":"見る","baseLecture":"みる"},{"id":"pr-verbes2-34","theme":"verbes2","mot":"勉強すれば","lecture":"べんきょうすれば","sens":"conditionnel en ば de 勉強する (étudier) : « si on… »","note":"勉強する est un verbe en する : seul する change (する → すれば). Résultat : 勉強すれば.","sujet":"Conditionnel en ば","rappel":"Groupe 1 : la finale passe à la ligne え + ば. Groupe 2 : る → れば.","base":"勉強する","baseLecture":"べんきょうする"},{"id":"pr-verbes2-35","theme":"verbes2","mot":"来れば","lecture":"くれば","sens":"conditionnel en ば de 来る (venir) : « si on… »","note":"来る est irrégulier, et sa lecture change selon la forme. Ici : 来れば. Lecture : くれば.","sujet":"Conditionnel en ば","rappel":"Groupe 1 : la finale passe à la ligne え + ば. Groupe 2 : る → れば.","base":"来る","baseLecture":"くる"},{"id":"pr-verbes2-36","theme":"verbes2","mot":"書かれる","lecture":"かかれる","sens":"forme passive de 書く (écrire)","note":"書く est du groupe 1 (finale く) : く passe à か (ligne あ), puis on ajoute れる. Résultat : 書かれる.","sujet":"Forme passive","rappel":"Groupe 1 : la finale passe à la ligne あ + れる. Groupe 2 : る → られる.","base":"書く","baseLecture":"かく"},{"id":"pr-verbes2-37","theme":"verbes2","mot":"読まれる","lecture":"よまれる","sens":"forme passive de 読む (lire)","note":"読む est du groupe 1 (finale む) : む passe à ま (ligne あ), puis on ajoute れる. Résultat : 読まれる.","sujet":"Forme passive","rappel":"Groupe 1 : la finale passe à la ligne あ + れる. Groupe 2 : る → られる.","base":"読む","baseLecture":"よむ"},{"id":"pr-verbes2-38","theme":"verbes2","mot":"話される","lecture":"はなされる","sens":"forme passive de 話す (parler)","note":"話す est du groupe 1 (finale す) : す passe à さ (ligne あ), puis on ajoute れる. Résultat : 話される.","sujet":"Forme passive","rappel":"Groupe 1 : la finale passe à la ligne あ + れる. Groupe 2 : る → られる.","base":"話す","baseLecture":"はなす"},{"id":"pr-verbes2-39","theme":"verbes2","mot":"買われる","lecture":"かわれる","sens":"forme passive de 買う (acheter)","note":"買う est du groupe 1 (finale う) : う passe à わ (ligne あ), puis on ajoute れる. Résultat : 買われる. Cas particulier : う devient わ (pas あ).","sujet":"Forme passive","rappel":"Groupe 1 : la finale passe à la ligne あ + れる. Groupe 2 : る → られる.","base":"買う","baseLecture":"かう"},{"id":"pr-verbes2-40","theme":"verbes2","mot":"勉強される","lecture":"べんきょうされる","sens":"forme passive de 勉強する (étudier)","note":"勉強する est un verbe en する : seul する change (する → される). Résultat : 勉強される.","sujet":"Forme passive","rappel":"Groupe 1 : la finale passe à la ligne あ + れる. Groupe 2 : る → られる.","base":"勉強する","baseLecture":"べんきょうする"},{"id":"pr-verbes2-41","theme":"verbes2","mot":"書かせる","lecture":"かかせる","sens":"faire écrire — forme causative de 書く","note":"書く est du groupe 1 (finale く) : く passe à か (ligne あ), puis on ajoute せる. Résultat : 書かせる.","sujet":"Forme causative (faire faire)","rappel":"Groupe 1 : la finale passe à la ligne あ + せる. Groupe 2 : る → させる.","base":"書く","baseLecture":"かく"},{"id":"pr-verbes2-42","theme":"verbes2","mot":"読ませる","lecture":"よませる","sens":"faire lire — forme causative de 読む","note":"読む est du groupe 1 (finale む) : む passe à ま (ligne あ), puis on ajoute せる. Résultat : 読ませる.","sujet":"Forme causative (faire faire)","rappel":"Groupe 1 : la finale passe à la ligne あ + せる. Groupe 2 : る → させる.","base":"読む","baseLecture":"よむ"},{"id":"pr-verbes2-43","theme":"verbes2","mot":"食べさせる","lecture":"たべさせる","sens":"faire manger — forme causative de 食べる","note":"食べる est du groupe 2 : on enlève る, puis on ajoute させる. Résultat : 食べさせる.","sujet":"Forme causative (faire faire)","rappel":"Groupe 1 : la finale passe à la ligne あ + せる. Groupe 2 : る → させる.","base":"食べる","baseLecture":"たべる"},{"id":"pr-verbes2-44","theme":"verbes2","mot":"見させる","lecture":"みさせる","sens":"faire voir — forme causative de 見る","note":"見る est du groupe 2 : on enlève る, puis on ajoute させる. Résultat : 見させる.","sujet":"Forme causative (faire faire)","rappel":"Groupe 1 : la finale passe à la ligne あ + せる. Groupe 2 : る → させる.","base":"見る","baseLecture":"みる"},{"id":"pr-verbes2-45","theme":"verbes2","mot":"勉強させる","lecture":"べんきょうさせる","sens":"faire étudier — forme causative de 勉強する","note":"勉強する est un verbe en する : seul する change (する → させる). Résultat : 勉強させる.","sujet":"Forme causative (faire faire)","rappel":"Groupe 1 : la finale passe à la ligne あ + せる. Groupe 2 : る → させる.","base":"勉強する","baseLecture":"べんきょうする"},{"id":"pr-verbes2-46","theme":"verbes2","mot":"来させる","lecture":"こさせる","sens":"faire venir — forme causative de 来る","note":"来る est irrégulier, et sa lecture change selon la forme. Ici : 来させる. Lecture : こさせる.","sujet":"Forme causative (faire faire)","rappel":"Groupe 1 : la finale passe à la ligne あ + せる. Groupe 2 : る → させる.","base":"来る","baseLecture":"くる"},{"id":"pr-verbes2-47","theme":"verbes2","mot":"書くな","lecture":"かくな","sens":"ne pas écrire ! — interdiction de 書く","note":"書く + な = 書くな. On part de la forme du dictionnaire, sans rien changer.","sujet":"Interdiction (～な)","rappel":"Forme du dictionnaire + な : « ne … pas ! » (ordre négatif très brusque).","base":"書く","baseLecture":"かく"},{"id":"pr-verbes2-48","theme":"verbes2","mot":"行くな","lecture":"いくな","sens":"ne pas aller ! — interdiction de 行く","note":"行く + な = 行くな. On part de la forme du dictionnaire, sans rien changer.","sujet":"Interdiction (～な)","rappel":"Forme du dictionnaire + な : « ne … pas ! » (ordre négatif très brusque).","base":"行く","baseLecture":"いく"},{"id":"pr-verbes2-49","theme":"verbes2","mot":"食べるな","lecture":"たべるな","sens":"ne pas manger ! — interdiction de 食べる","note":"食べる + な = 食べるな. On part de la forme du dictionnaire, sans rien changer.","sujet":"Interdiction (～な)","rappel":"Forme du dictionnaire + な : « ne … pas ! » (ordre négatif très brusque).","base":"食べる","baseLecture":"たべる"},{"id":"pr-verbes2-50","theme":"verbes2","mot":"見るな","lecture":"みるな","sens":"ne pas voir ! — interdiction de 見る","note":"見る + な = 見るな. On part de la forme du dictionnaire, sans rien changer.","sujet":"Interdiction (～な)","rappel":"Forme du dictionnaire + な : « ne … pas ! » (ordre négatif très brusque).","base":"見る","baseLecture":"みる"},{"id":"pr-verbes2-51","theme":"verbes2","mot":"勉強するな","lecture":"べんきょうするな","sens":"ne pas étudier ! — interdiction de 勉強する","note":"勉強する + な = 勉強するな. On part de la forme du dictionnaire, sans rien changer.","sujet":"Interdiction (～な)","rappel":"Forme du dictionnaire + な : « ne … pas ! » (ordre négatif très brusque).","base":"勉強する","baseLecture":"べんきょうする"},{"id":"pr-verbes2-52","theme":"verbes2","mot":"書かされる","lecture":"かかされる","sens":"être forcé de écrire — causatif-passif de 書く","note":"書く est du groupe 1 (finale く) : く passe à か (ligne あ), puis on ajoute される. Résultat : 書かされる.","sujet":"Causatif-passif (être forcé de)","rappel":"Groupe 1 : ligne あ + される. Groupe 2 : る → させられる.","base":"書く","baseLecture":"かく"},{"id":"pr-verbes2-53","theme":"verbes2","mot":"読まされる","lecture":"よまされる","sens":"être forcé de lire — causatif-passif de 読む","note":"読む est du groupe 1 (finale む) : む passe à ま (ligne あ), puis on ajoute される. Résultat : 読まされる.","sujet":"Causatif-passif (être forcé de)","rappel":"Groupe 1 : ligne あ + される. Groupe 2 : る → させられる.","base":"読む","baseLecture":"よむ"},{"id":"pr-verbes2-54","theme":"verbes2","mot":"食べさせられる","lecture":"たべさせられる","sens":"être forcé de manger — causatif-passif de 食べる","note":"食べる est du groupe 2 : on enlève る, puis on ajoute させられる. Résultat : 食べさせられる.","sujet":"Causatif-passif (être forcé de)","rappel":"Groupe 1 : ligne あ + される. Groupe 2 : る → させられる.","base":"食べる","baseLecture":"たべる"},{"id":"pr-verbes2-55","theme":"verbes2","mot":"勉強させられる","lecture":"べんきょうさせられる","sens":"être forcé de étudier — causatif-passif de 勉強する","note":"勉強する est un verbe en する : seul する change (する → させられる). Résultat : 勉強させられる.","sujet":"Causatif-passif (être forcé de)","rappel":"Groupe 1 : ligne あ + される. Groupe 2 : る → させられる.","base":"勉強する","baseLecture":"べんきょうする"},{"id":"pr-verbes2-56","theme":"verbes2","mot":"買わせる","lecture":"かわせる","sens":"faire acheter — forme causative de 買う","note":"買う est du groupe 1 (finale う) : う passe à わ (ligne あ), puis on ajoute せる. Résultat : 買わせる. Cas particulier : う devient わ (pas あ).","sujet":"Forme causative (faire faire)","rappel":"Groupe 1 : la finale passe à la ligne あ + せる. Groupe 2 : る → させる.","base":"買う","baseLecture":"かう"},{"id":"pr-verbes2-57","theme":"verbes2","mot":"行かせる","lecture":"いかせる","sens":"faire aller — forme causative de 行く","note":"行く est du groupe 1 (finale く) : く passe à か (ligne あ), puis on ajoute せる. Résultat : 行かせる.","sujet":"Forme causative (faire faire)","rappel":"Groupe 1 : la finale passe à la ligne あ + せる. Groupe 2 : る → させる.","base":"行く","baseLecture":"いく"},{"id":"pr-verbes2-58","theme":"verbes2","mot":"帰らせる","lecture":"かえらせる","sens":"faire rentrer — forme causative de 帰る","note":"帰る est du groupe 1 (finale る) : る passe à ら (ligne あ), puis on ajoute せる. Résultat : 帰らせる.","sujet":"Forme causative (faire faire)","rappel":"Groupe 1 : la finale passe à la ligne あ + せる. Groupe 2 : る → させる.","base":"帰る","baseLecture":"かえる"},{"id":"pr-verbes2-59","theme":"verbes2","mot":"話させる","lecture":"はなさせる","sens":"faire parler — forme causative de 話す","note":"話す est du groupe 1 (finale す) : す passe à さ (ligne あ), puis on ajoute せる. Résultat : 話させる.","sujet":"Forme causative (faire faire)","rappel":"Groupe 1 : la finale passe à la ligne あ + せる. Groupe 2 : る → させる.","base":"話す","baseLecture":"はなす"},{"id":"pr-verbes2-60","theme":"verbes2","mot":"待たせる","lecture":"またせる","sens":"faire attendre — forme causative de 待つ","note":"待つ est du groupe 1 (finale つ) : つ passe à た (ligne あ), puis on ajoute せる. Résultat : 待たせる.","sujet":"Forme causative (faire faire)","rappel":"Groupe 1 : la finale passe à la ligne あ + せる. Groupe 2 : る → させる.","base":"待つ","baseLecture":"まつ"},{"id":"pr-verbes2-61","theme":"verbes2","mot":"行かされる","lecture":"いかされる","sens":"être forcé de aller — causatif-passif de 行く","note":"行く est du groupe 1 (finale く) : く passe à か (ligne あ), puis on ajoute される. Résultat : 行かされる.","sujet":"Causatif-passif (être forcé de)","rappel":"Groupe 1 : ligne あ + される. Groupe 2 : る → させられる.","base":"行く","baseLecture":"いく"},{"id":"pr-verbes2-62","theme":"verbes2","mot":"待たされる","lecture":"またされる","sens":"être forcé de attendre — causatif-passif de 待つ","note":"待つ est du groupe 1 (finale つ) : つ passe à た (ligne あ), puis on ajoute される. Résultat : 待たされる.","sujet":"Causatif-passif (être forcé de)","rappel":"Groupe 1 : ligne あ + される. Groupe 2 : る → させられる.","base":"待つ","baseLecture":"まつ"},{"id":"pr-verbes2-63","theme":"verbes2","mot":"買わされる","lecture":"かわされる","sens":"être forcé de acheter — causatif-passif de 買う","note":"買う est du groupe 1 (finale う) : う passe à わ (ligne あ), puis on ajoute される. Résultat : 買わされる. Cas particulier : う devient わ (pas あ).","sujet":"Causatif-passif (être forcé de)","rappel":"Groupe 1 : ligne あ + される. Groupe 2 : る → させられる.","base":"買う","baseLecture":"かう"},{"id":"pr-verbes2-64","theme":"verbes2","mot":"呼ばれる","lecture":"よばれる","sens":"forme passive de 呼ぶ (appeler)","note":"呼ぶ est du groupe 1 (finale ぶ) : ぶ passe à ば (ligne あ), puis on ajoute れる. Résultat : 呼ばれる.","sujet":"Forme passive","rappel":"Groupe 1 : la finale passe à la ligne あ + れる. Groupe 2 : る → られる.","base":"呼ぶ","baseLecture":"よぶ"},{"id":"pr-verbes2-65","theme":"verbes2","mot":"読むな","lecture":"よむな","sens":"ne pas lire ! — interdiction de 読む","note":"読む + な = 読むな. On part de la forme du dictionnaire, sans rien changer.","sujet":"Interdiction (～な)","rappel":"Forme du dictionnaire + な : « ne … pas ! » (ordre négatif très brusque).","base":"読む","baseLecture":"よむ"},{"id":"pr-verbes2-66","theme":"verbes2","mot":"買うな","lecture":"かうな","sens":"ne pas acheter ! — interdiction de 買う","note":"買う + な = 買うな. On part de la forme du dictionnaire, sans rien changer.","sujet":"Interdiction (～な)","rappel":"Forme du dictionnaire + な : « ne … pas ! » (ordre négatif très brusque).","base":"買う","baseLecture":"かう"},{"id":"pr-verbes2-67","theme":"verbes2","mot":"待つな","lecture":"まつな","sens":"ne pas attendre ! — interdiction de 待つ","note":"待つ + な = 待つな. On part de la forme du dictionnaire, sans rien changer.","sujet":"Interdiction (～な)","rappel":"Forme du dictionnaire + な : « ne … pas ! » (ordre négatif très brusque).","base":"待つ","baseLecture":"まつ"},{"id":"pr-verbes2-68","theme":"verbes2","mot":"買えば","lecture":"かえば","sens":"conditionnel en ば de 買う (acheter) : « si on… »","note":"買う est du groupe 1 (finale う) : う passe à え (ligne え), puis on ajoute ば. Résultat : 買えば.","sujet":"Conditionnel en ば","rappel":"Groupe 1 : la finale passe à la ligne え + ば. Groupe 2 : る → れば.","base":"買う","baseLecture":"かう"},{"id":"pr-verbes2-69","theme":"verbes2","mot":"話せば","lecture":"はなせば","sens":"conditionnel en ば de 話す (parler) : « si on… »","note":"話す est du groupe 1 (finale す) : す passe à せ (ligne え), puis on ajoute ば. Résultat : 話せば.","sujet":"Conditionnel en ば","rappel":"Groupe 1 : la finale passe à la ligne え + ば. Groupe 2 : る → れば.","base":"話す","baseLecture":"はなす"},{"id":"pr-verbes2-70","theme":"verbes2","mot":"帰れば","lecture":"かえれば","sens":"conditionnel en ば de 帰る (rentrer) : « si on… »","note":"帰る est du groupe 1 (finale る) : る passe à れ (ligne え), puis on ajoute ば. Résultat : 帰れば.","sujet":"Conditionnel en ば","rappel":"Groupe 1 : la finale passe à la ligne え + ば. Groupe 2 : る → れば.","base":"帰る","baseLecture":"かえる"},{"id":"pr-verbes2-71","theme":"verbes2","mot":"待てば","lecture":"まてば","sens":"conditionnel en ば de 待つ (attendre) : « si on… »","note":"待つ est du groupe 1 (finale つ) : つ passe à て (ligne え), puis on ajoute ば. Résultat : 待てば.","sujet":"Conditionnel en ば","rappel":"Groupe 1 : la finale passe à la ligne え + ば. Groupe 2 : る → れば.","base":"待つ","baseLecture":"まつ"},{"id":"pr-verbes3-01","theme":"verbes3","mot":"書いたら","lecture":"かいたら","sens":"si j'écris / une fois que j'aurai écrit (書く)","sujet":"Condition en たら","rappel":"Forme en た + ら : « si / quand (une fois que) ». Plus libre que ば et と. Le résultat peut être une demande ou une proposition.","note":"書いたら : base 書いた + ら.","base":"書く","baseLecture":"かく","montrerSens":true},{"id":"pr-verbes3-02","theme":"verbes3","mot":"行ったら","lecture":"いったら","sens":"si j'y vais / quand je serai allé (行く)","sujet":"Condition en たら","rappel":"Forme en た + ら : « si / quand (une fois que) ». Plus libre que ば et と. Le résultat peut être une demande ou une proposition.","note":"Attention : 行く fait 行った (いった), donc 行ったら.","base":"行く","baseLecture":"いく","montrerSens":true},{"id":"pr-verbes3-03","theme":"verbes3","mot":"読んだら","lecture":"よんだら","sens":"si je lis / quand j'aurai lu (読む)","sujet":"Condition en たら","rappel":"Forme en た + ら : « si / quand (une fois que) ». Plus libre que ば et と. Le résultat peut être une demande ou une proposition.","base":"読む","baseLecture":"よむ","montrerSens":true},{"id":"pr-verbes3-04","theme":"verbes3","mot":"買ったら","lecture":"かったら","sens":"si j'achète / quand j'aurai acheté (買う)","sujet":"Condition en たら","rappel":"Forme en た + ら : « si / quand (une fois que) ». Plus libre que ば et と. Le résultat peut être une demande ou une proposition.","base":"買う","baseLecture":"かう","montrerSens":true},{"id":"pr-verbes3-05","theme":"verbes3","mot":"食べたら","lecture":"たべたら","sens":"si je mange / quand j'aurai mangé (食べる)","sujet":"Condition en たら","rappel":"Forme en た + ら : « si / quand (une fois que) ». Plus libre que ば et と. Le résultat peut être une demande ou une proposition.","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-verbes3-06","theme":"verbes3","mot":"見たら","lecture":"みたら","sens":"si je vois / quand j'aurai vu (見る)","sujet":"Condition en たら","rappel":"Forme en た + ら : « si / quand (une fois que) ». Plus libre que ば et と. Le résultat peut être une demande ou une proposition.","base":"見る","baseLecture":"みる","montrerSens":true},{"id":"pr-verbes3-07","theme":"verbes3","mot":"勉強したら","lecture":"べんきょうしたら","sens":"si j'étudie / quand j'aurai étudié (勉強する)","sujet":"Condition en たら","rappel":"Forme en た + ら : « si / quand (une fois que) ». Plus libre que ば et と. Le résultat peut être une demande ou une proposition.","base":"勉強する","baseLecture":"べんきょうする","montrerSens":true},{"id":"pr-verbes3-08","theme":"verbes3","mot":"来たら","lecture":"きたら","sens":"si je viens / quand je serai venu (来る)","sujet":"Condition en たら","rappel":"Forme en た + ら : « si / quand (une fois que) ». Plus libre que ば et と. Le résultat peut être une demande ou une proposition.","note":"来る : 来た (きた) + ら.","base":"来る","baseLecture":"くる","montrerSens":true},{"id":"pr-verbes3-09","theme":"verbes3","mot":"食べなかったら","lecture":"たべなかったら","sens":"si je ne mange pas (食べる)","sujet":"Négatif de たら","rappel":"Forme en ない, puis い → かったら (食べない → 食べなかったら).","note":"Sens : « si je ne mange pas / si on ne mange pas ».","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-verbes3-10","theme":"verbes3","mot":"行かなかったら","lecture":"いかなかったら","sens":"si je n'y vais pas (行く)","sujet":"Négatif de たら","rappel":"Forme en ない, puis い → かったら (食べない → 食べなかったら).","base":"行く","baseLecture":"いく","montrerSens":true},{"id":"pr-verbes3-11","theme":"verbes3","mot":"勉強しなかったら","lecture":"べんきょうしなかったら","sens":"si je n'étudie pas (勉強する)","sujet":"Négatif de たら","rappel":"Forme en ない, puis い → かったら (食べない → 食べなかったら).","base":"勉強する","baseLecture":"べんきょうする","montrerSens":true},{"id":"pr-verbes3-12","theme":"verbes3","mot":"来なかったら","lecture":"こなかったら","sens":"si je ne viens pas (来る)","sujet":"Négatif de たら","rappel":"Forme en ない, puis い → かったら (食べない → 食べなかったら).","base":"来る","baseLecture":"くる","montrerSens":true},{"id":"pr-verbes3-13","theme":"verbes3","mot":"書くと","lecture":"かくと","sens":"quand j'écris / dès qu'on écrit (書く)","sujet":"Condition en と","rappel":"Forme du dictionnaire + と : conséquence automatique ou habitude (« quand / dès que »). Le résultat est un fait naturel ou une découverte, jamais un ordre.","base":"書く","baseLecture":"かく","montrerSens":true},{"id":"pr-verbes3-14","theme":"verbes3","mot":"食べると","lecture":"たべると","sens":"quand je mange (食べる)","sujet":"Condition en と","rappel":"Forme du dictionnaire + と : conséquence automatique ou habitude (« quand / dès que »). Le résultat est un fait naturel ou une découverte, jamais un ordre.","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-verbes3-15","theme":"verbes3","mot":"見ると","lecture":"みると","sens":"quand je regarde / dès que je vois (見る)","sujet":"Condition en と","rappel":"Forme du dictionnaire + と : conséquence automatique ou habitude (« quand / dès que »). Le résultat est un fait naturel ou une découverte, jamais un ordre.","base":"見る","baseLecture":"みる","montrerSens":true},{"id":"pr-verbes3-16","theme":"verbes3","mot":"行くと","lecture":"いくと","sens":"quand je vais (行く)","sujet":"Condition en と","rappel":"Forme du dictionnaire + と : conséquence automatique ou habitude (« quand / dès que »). Le résultat est un fait naturel ou une découverte, jamais un ordre.","base":"行く","baseLecture":"いく","montrerSens":true},{"id":"pr-verbes3-17","theme":"verbes3","mot":"来ると","lecture":"くると","sens":"quand je viens (来る)","sujet":"Condition en と","rappel":"Forme du dictionnaire + と : conséquence automatique ou habitude (« quand / dès que »). Le résultat est un fait naturel ou une découverte, jamais un ordre.","note":"来る reste 来ると (くると).","base":"来る","baseLecture":"くる","montrerSens":true},{"id":"pr-verbes3-18","theme":"verbes3","mot":"勉強すると","lecture":"べんきょうすると","sens":"quand j'étudie (勉強する)","sujet":"Condition en と","rappel":"Forme du dictionnaire + と : conséquence automatique ou habitude (« quand / dès que »). Le résultat est un fait naturel ou une découverte, jamais un ordre.","base":"勉強する","baseLecture":"べんきょうする","montrerSens":true},{"id":"pr-verbes3-19","theme":"verbes3","mot":"書かなかった","lecture":"かかなかった","sens":"n'a pas écrit (書く)","sujet":"Passé négatif, style neutre","rappel":"Forme en ない, puis い → かった. Poli : ～ませんでした.","note":"書かない → 書かなかった.","base":"書く","baseLecture":"かく","montrerSens":true},{"id":"pr-verbes3-20","theme":"verbes3","mot":"食べなかった","lecture":"たべなかった","sens":"n'a pas mangé (食べる)","sujet":"Passé négatif, style neutre","rappel":"Forme en ない, puis い → かった. Poli : ～ませんでした.","note":"食べない → 食べなかった.","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-verbes3-21","theme":"verbes3","mot":"行かなかった","lecture":"いかなかった","sens":"n'est pas allé (行く)","sujet":"Passé négatif, style neutre","rappel":"Forme en ない, puis い → かった. Poli : ～ませんでした.","note":"行かない → 行かなかった.","base":"行く","baseLecture":"いく","montrerSens":true},{"id":"pr-verbes3-22","theme":"verbes3","mot":"買わなかった","lecture":"かわなかった","sens":"n'a pas acheté (買う)","sujet":"Passé négatif, style neutre","rappel":"Forme en ない, puis い → かった. Poli : ～ませんでした.","note":"買わない → 買わなかった (う devient わ).","base":"買う","baseLecture":"かう","montrerSens":true},{"id":"pr-verbes3-23","theme":"verbes3","mot":"勉強しなかった","lecture":"べんきょうしなかった","sens":"n'a pas étudié (勉強する)","sujet":"Passé négatif, style neutre","rappel":"Forme en ない, puis い → かった. Poli : ～ませんでした.","note":"勉強しない → 勉強しなかった.","base":"勉強する","baseLecture":"べんきょうする","montrerSens":true},{"id":"pr-verbes3-24","theme":"verbes3","mot":"来なかった","lecture":"こなかった","sens":"n'est pas venu (来る)","sujet":"Passé négatif, style neutre","rappel":"Forme en ない, puis い → かった. Poli : ～ませんでした.","note":"来ない (こない) → 来なかった (こなかった).","base":"来る","baseLecture":"くる","montrerSens":true},{"id":"pr-verbes3-25","theme":"verbes3","mot":"高い","lecture":"たかい","sens":"cher / haut","sujet":"Adjectif en い, style neutre","rappel":"い → くない (négatif), い → かった (passé), い → くなかった (passé négatif). いい devient よ-."},{"id":"pr-verbes3-26","theme":"verbes3","mot":"高くない","lecture":"たかくない","sens":"pas cher / pas haut","sujet":"Adjectif en い, style neutre","rappel":"い → くない (négatif), い → かった (passé), い → くなかった (passé négatif). いい devient よ-.","base":"高い","baseLecture":"たかい","montrerSens":true,"variante":"négatif"},{"id":"pr-verbes3-27","theme":"verbes3","mot":"高かった","lecture":"たかかった","sens":"était cher / haut","sujet":"Adjectif en い, style neutre","rappel":"い → くない (négatif), い → かった (passé), い → くなかった (passé négatif). いい devient よ-.","base":"高い","baseLecture":"たかい","montrerSens":true,"variante":"passé"},{"id":"pr-verbes3-28","theme":"verbes3","mot":"高くなかった","lecture":"たかくなかった","sens":"n'était pas cher / pas haut","sujet":"Adjectif en い, style neutre","rappel":"い → くない (négatif), い → かった (passé), い → くなかった (passé négatif). いい devient よ-.","base":"高い","baseLecture":"たかい","montrerSens":true,"variante":"passé négatif"},{"id":"pr-verbes3-29","theme":"verbes3","mot":"良くない","lecture":"よくない","sens":"pas bien / pas bon","sujet":"Adjectif en い, style neutre","rappel":"い → くない (négatif), い → かった (passé), い → くなかった (passé négatif). いい devient よ-.","note":"On ne dit jamais いくない.","base":"良い","baseLecture":"いい","montrerSens":true,"variante":"négatif"},{"id":"pr-verbes3-30","theme":"verbes3","mot":"良かった","lecture":"よかった","sens":"c'était bien / tant mieux","sujet":"Adjectif en い, style neutre","rappel":"い → くない (négatif), い → かった (passé), い → くなかった (passé négatif). いい devient よ-.","note":"Aussi utilisé pour dire « tant mieux ! ».","base":"良い","baseLecture":"いい","montrerSens":true,"variante":"passé"},{"id":"pr-verbes3-31","theme":"verbes3","mot":"静かだ","lecture":"しずかだ","sens":"est calme","sujet":"Adjectif en な, style neutre","rappel":"だ (présent), じゃない (négatif), だった (passé), じゃなかった (passé négatif). Poli : です.","base":"静か","baseLecture":"しずか","montrerSens":true,"variante":"présent"},{"id":"pr-verbes3-32","theme":"verbes3","mot":"静かじゃない","lecture":"しずかじゃない","sens":"n'est pas calme","sujet":"Adjectif en な, style neutre","rappel":"だ (présent), じゃない (négatif), だった (passé), じゃなかった (passé négatif). Poli : です.","base":"静か","baseLecture":"しずか","montrerSens":true,"variante":"négatif"},{"id":"pr-verbes3-33","theme":"verbes3","mot":"静かだった","lecture":"しずかだった","sens":"était calme","sujet":"Adjectif en な, style neutre","rappel":"だ (présent), じゃない (négatif), だった (passé), じゃなかった (passé négatif). Poli : です.","base":"静か","baseLecture":"しずか","montrerSens":true,"variante":"passé"},{"id":"pr-verbes3-34","theme":"verbes3","mot":"静かじゃなかった","lecture":"しずかじゃなかった","sens":"n'était pas calme","sujet":"Adjectif en な, style neutre","rappel":"だ (présent), じゃない (négatif), だった (passé), じゃなかった (passé négatif). Poli : です.","base":"静か","baseLecture":"しずか","montrerSens":true,"variante":"passé négatif"},{"id":"pr-verbes3-35","theme":"verbes3","mot":"学生だ","lecture":"がくせいだ","sens":"est étudiant","sujet":"Nom + だ, style neutre","rappel":"だ (présent), じゃない (négatif), だった (passé), じゃなかった (passé négatif). Poli : です.","note":"Négatif 学生じゃない, passé 学生だった, passé négatif 学生じゃなかった.","base":"学生","baseLecture":"がくせい","montrerSens":true,"variante":"présent"},{"id":"pr-verbes3-36","theme":"verbes3","mot":"学生じゃない","lecture":"がくせいじゃない","sens":"n'est pas étudiant","sujet":"Nom + だ, style neutre","rappel":"だ (présent), じゃない (négatif), だった (passé), じゃなかった (passé négatif). Poli : です.","note":"Poli : 学生じゃありません.","base":"学生","baseLecture":"がくせい","montrerSens":true,"variante":"négatif"},{"id":"pr-verbes3-37","theme":"verbes3","mot":"学生だった","lecture":"がくせいだった","sens":"était étudiant","sujet":"Nom + だ, style neutre","rappel":"だ (présent), じゃない (négatif), だった (passé), じゃなかった (passé négatif). Poli : です.","note":"Poli : 学生でした.","base":"学生","baseLecture":"がくせい","montrerSens":true,"variante":"passé"},{"id":"pr-verbes3-38","theme":"verbes3","mot":"学生じゃなかった","lecture":"がくせいじゃなかった","sens":"n'était pas étudiant","sujet":"Nom + だ, style neutre","rappel":"だ (présent), じゃない (négatif), だった (passé), じゃなかった (passé négatif). Poli : です.","note":"Poli : 学生じゃありませんでした.","base":"学生","baseLecture":"がくせい","montrerSens":true,"variante":"passé négatif"},{"id":"pr-verbes4-01","theme":"verbes4","mot":"書いている","lecture":"かいている","sens":"être en train d'écrire","sujet":"～ている (en cours, état)","rappel":"て + いる : action en cours (« en train de ») ou état résultant (住んでいる = habiter).","note":"書い + ている.","base":"書く","baseLecture":"かく","montrerSens":true},{"id":"pr-verbes4-02","theme":"verbes4","mot":"食べている","lecture":"たべている","sens":"être en train de manger","sujet":"～ている (en cours, état)","rappel":"て + いる : action en cours (« en train de ») ou état résultant (住んでいる = habiter).","note":"食べ + ている.","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-verbes4-03","theme":"verbes4","mot":"見ている","lecture":"みている","sens":"être en train de regarder","sujet":"～ている (en cours, état)","rappel":"て + いる : action en cours (« en train de ») ou état résultant (住んでいる = habiter).","note":"見 + ている.","base":"見る","baseLecture":"みる","montrerSens":true},{"id":"pr-verbes4-04","theme":"verbes4","mot":"来ている","lecture":"きている","sens":"être venu (et être là)","sujet":"～ている (en cours, état)","rappel":"て + いる : action en cours (« en train de ») ou état résultant (住んでいる = habiter).","note":"来ている = « il est venu, il est là » (état résultant).","base":"来る","baseLecture":"くる","montrerSens":true},{"id":"pr-verbes4-05","theme":"verbes4","mot":"勉強している","lecture":"べんきょうしている","sens":"être en train d'étudier","sujet":"～ている (en cours, état)","rappel":"て + いる : action en cours (« en train de ») ou état résultant (住んでいる = habiter).","note":"勉強し + ている.","base":"勉強する","baseLecture":"べんきょうする","montrerSens":true},{"id":"pr-verbes4-06","theme":"verbes4","mot":"住んでいる","lecture":"すんでいる","sens":"habiter (état)","sujet":"～ている (en cours, état)","rappel":"て + いる : action en cours (« en train de ») ou état résultant (住んでいる = habiter).","note":"住んでいる = « j'habite » : état, on ne dit pas 住む pour « j'habite ».","base":"住む","baseLecture":"すむ","montrerSens":true},{"id":"pr-verbes4-07","theme":"verbes4","mot":"知っている","lecture":"しっている","sens":"savoir / connaître (état)","sujet":"～ている (en cours, état)","rappel":"て + いる : action en cours (« en train de ») ou état résultant (住んでいる = habiter).","note":"知っている = « je sais ». Négatif : 知らない (pas 知っていない). Poli : 知っています / 知りません.","base":"知る","baseLecture":"しる","montrerSens":true},{"id":"pr-verbes4-08","theme":"verbes4","mot":"書いてある","lecture":"かいてある","sens":"c'est écrit (par quelqu'un)","sujet":"～てある (état voulu)","rappel":"て + ある : état résultant d'une action volontaire, verbe transitif (« c'est déjà écrit »).","note":"L'objet prend が. 書いてある : est écrit.","base":"書く","baseLecture":"かく","montrerSens":true},{"id":"pr-verbes4-09","theme":"verbes4","mot":"開けてある","lecture":"あけてある","sens":"c'est ouvert (volontairement)","sujet":"～てある (état voulu)","rappel":"て + ある : état résultant d'une action volontaire, verbe transitif (« c'est déjà écrit »).","note":"L'objet prend が. 窓が開けてある : la fenêtre a été ouverte (exprès).","base":"開ける","baseLecture":"あける","montrerSens":true},{"id":"pr-verbes4-10","theme":"verbes4","mot":"書いておく","lecture":"かいておく","sens":"écrire à l'avance / noter d'avance","sujet":"～ておく (à l'avance)","rappel":"て + おく : faire par avance, par préparation. Oral : とく (書いとく).","note":"書い + ておく.","base":"書く","baseLecture":"かく","montrerSens":true},{"id":"pr-verbes4-11","theme":"verbes4","mot":"買っておく","lecture":"かっておく","sens":"acheter à l'avance","sujet":"～ておく (à l'avance)","rappel":"て + おく : faire par avance, par préparation. Oral : とく (書いとく).","note":"買って (かって) + おく.","base":"買う","baseLecture":"かう","montrerSens":true},{"id":"pr-verbes4-12","theme":"verbes4","mot":"見ておく","lecture":"みておく","sens":"regarder d'avance","sujet":"～ておく (à l'avance)","rappel":"て + おく : faire par avance, par préparation. Oral : とく (書いとく).","note":"見 + ておく.","base":"見る","baseLecture":"みる","montrerSens":true},{"id":"pr-verbes4-13","theme":"verbes4","mot":"忘れてしまう","lecture":"わすれてしまう","sens":"oublier complètement (regret)","sujet":"～てしまう (jusqu'au bout, regret)","rappel":"て + しまう : faire jusqu'au bout, ou regret (« sans le vouloir »). Oral : ちゃう / じゃう.","note":"忘れてしまった : j'ai oublié (zut !).","base":"忘れる","baseLecture":"わすれる","montrerSens":true},{"id":"pr-verbes4-14","theme":"verbes4","mot":"食べてしまう","lecture":"たべてしまう","sens":"manger complètement / tout manger","sujet":"～てしまう (jusqu'au bout, regret)","rappel":"て + しまう : faire jusqu'au bout, ou regret (« sans le vouloir »). Oral : ちゃう / じゃう.","note":"食べ + てしまう.","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-verbes4-15","theme":"verbes4","mot":"読んでしまう","lecture":"よんでしまう","sens":"lire jusqu'au bout","sujet":"～てしまう (jusqu'au bout, regret)","rappel":"て + しまう : faire jusqu'au bout, ou regret (« sans le vouloir »). Oral : ちゃう / じゃう.","note":"読んで (よんで) + しまう.","base":"読む","baseLecture":"よむ","montrerSens":true},{"id":"pr-verbes4-16","theme":"verbes4","mot":"買ってしまう","lecture":"かってしまう","sens":"acheter (et regretter)","sujet":"～てしまう (jusqu'au bout, regret)","rappel":"て + しまう : faire jusqu'au bout, ou regret (« sans le vouloir »). Oral : ちゃう / じゃう.","note":"買っ + てしまう.","base":"買う","baseLecture":"かう","montrerSens":true},{"id":"pr-verbes4-17","theme":"verbes4","mot":"食べてみる","lecture":"たべてみる","sens":"essayer de manger / goûter","sujet":"～てみる (essayer)","rappel":"て + みる : essayer de faire, pour voir.","note":"食べ + てみる.","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-verbes4-18","theme":"verbes4","mot":"見てみる","lecture":"みてみる","sens":"essayer de regarder","sujet":"～てみる (essayer)","rappel":"て + みる : essayer de faire, pour voir.","note":"見 + てみる.","base":"見る","baseLecture":"みる","montrerSens":true},{"id":"pr-verbes4-19","theme":"verbes4","mot":"行ってみる","lecture":"いってみる","sens":"essayer d'aller / aller voir","sujet":"～てみる (essayer)","rappel":"て + みる : essayer de faire, pour voir.","note":"行く fait 行って (いって) : 行ってみる.","base":"行く","baseLecture":"いく","montrerSens":true},{"id":"pr-verbes4-20","theme":"verbes4","mot":"書いてみる","lecture":"かいてみる","sens":"essayer d'écrire","sujet":"～てみる (essayer)","rappel":"て + みる : essayer de faire, pour voir.","note":"書い + てみる.","base":"書く","baseLecture":"かく","montrerSens":true},{"id":"pr-verbes4-21","theme":"verbes4","mot":"持っていく","lecture":"もっていく","sens":"emporter / partir avec","sujet":"～ていく (s'éloigner)","rappel":"て + いく : partir en faisant, ou évolution vers l'avenir. Contraire : ～てくる.","note":"持っていく : emporter (avec soi, en s'éloignant).","base":"持つ","baseLecture":"もつ","montrerSens":true},{"id":"pr-verbes4-22","theme":"verbes4","mot":"歩いていく","lecture":"あるいていく","sens":"y aller à pied","sujet":"～ていく (s'éloigner)","rappel":"て + いく : partir en faisant, ou évolution vers l'avenir. Contraire : ～てくる.","note":"歩い + ていく.","base":"歩く","baseLecture":"あるく","montrerSens":true},{"id":"pr-verbes4-23","theme":"verbes4","mot":"帰っていく","lecture":"かえっていく","sens":"rentrer (en partant)","sujet":"～ていく (s'éloigner)","rappel":"て + いく : partir en faisant, ou évolution vers l'avenir. Contraire : ～てくる.","note":"帰っていく : repartir chez soi.","base":"帰る","baseLecture":"かえる","montrerSens":true},{"id":"pr-verbes4-24","theme":"verbes4","mot":"持ってくる","lecture":"もってくる","sens":"apporter / venir avec","sujet":"～てくる (venir en faisant)","rappel":"て + くる : venir en faisant (apporter), ou évolution du passé jusqu'à maintenant.","note":"持ってくる : apporter (vers le locuteur).","base":"持つ","baseLecture":"もつ","montrerSens":true},{"id":"pr-verbes4-25","theme":"verbes4","mot":"帰ってくる","lecture":"かえってくる","sens":"rentrer (et revenir ici)","sujet":"～てくる (venir en faisant)","rappel":"て + くる : venir en faisant (apporter), ou évolution du passé jusqu'à maintenant.","note":"帰っ + てくる.","base":"帰る","baseLecture":"かえる","montrerSens":true},{"id":"pr-verbes4-26","theme":"verbes4","mot":"食べてくる","lecture":"たべてくる","sens":"manger et revenir","sujet":"～てくる (venir en faisant)","rappel":"て + くる : venir en faisant (apporter), ou évolution du passé jusqu'à maintenant.","note":"食べてくる : « je mange (avant de venir) ».","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-verbes4-27","theme":"verbes4","mot":"見てもいい","lecture":"みてもいい","sens":"on peut regarder","sujet":"～てもいい (permission)","rappel":"て + もいい : permission (« on peut… »). Question : ～てもいいですか ?","note":"見 + てもいい.","base":"見る","baseLecture":"みる","montrerSens":true},{"id":"pr-verbes4-28","theme":"verbes4","mot":"食べてもいい","lecture":"たべてもいい","sens":"on peut manger","sujet":"～てもいい (permission)","rappel":"て + もいい : permission (« on peut… »). Question : ～てもいいですか ?","note":"食べ + てもいい.","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-verbes4-29","theme":"verbes4","mot":"行ってもいい","lecture":"いってもいい","sens":"on peut y aller","sujet":"～てもいい (permission)","rappel":"て + もいい : permission (« on peut… »). Question : ～てもいいですか ?","note":"Question : ～てもいいですか ? 行って (いって) + もいい.","base":"行く","baseLecture":"いく","montrerSens":true},{"id":"pr-verbes4-30","theme":"verbes4","mot":"書いてもいい","lecture":"かいてもいい","sens":"on peut écrire","sujet":"～てもいい (permission)","rappel":"て + もいい : permission (« on peut… »). Question : ～てもいいですか ?","note":"書い + てもいい.","base":"書く","baseLecture":"かく","montrerSens":true},{"id":"pr-verbes4-31","theme":"verbes4","mot":"帰ってもいい","lecture":"かえってもいい","sens":"on peut rentrer","sujet":"～てもいい (permission)","rappel":"て + もいい : permission (« on peut… »). Question : ～てもいいですか ?","note":"Question : ～てもいいですか ? 帰って (かえって) + もいい.","base":"帰る","baseLecture":"かえる","montrerSens":true},{"id":"pr-verbes4-32","theme":"verbes4","mot":"見てはいけない","lecture":"みてはいけない","sens":"il ne faut pas regarder","sujet":"～てはいけない (interdiction)","rappel":"て + はいけない : « il ne faut pas… ». は s'écrit は mais se prononce わ.","note":"見 + てはいけない.","base":"見る","baseLecture":"みる","montrerSens":true},{"id":"pr-verbes4-33","theme":"verbes4","mot":"食べてはいけない","lecture":"たべてはいけない","sens":"il ne faut pas manger","sujet":"～てはいけない (interdiction)","rappel":"て + はいけない : « il ne faut pas… ». は s'écrit は mais se prononce わ.","note":"食べ + てはいけない.","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-verbes4-34","theme":"verbes4","mot":"行ってはいけない","lecture":"いってはいけない","sens":"il ne faut pas y aller","sujet":"～てはいけない (interdiction)","rappel":"て + はいけない : « il ne faut pas… ». は s'écrit は mais se prononce わ.","note":"行って (いって) + はいけない.","base":"行く","baseLecture":"いく","montrerSens":true},{"id":"pr-verbes4-35","theme":"verbes4","mot":"書いてはいけない","lecture":"かいてはいけない","sens":"il ne faut pas écrire","sujet":"～てはいけない (interdiction)","rappel":"て + はいけない : « il ne faut pas… ». は s'écrit は mais se prononce わ.","note":"書い + てはいけない.","base":"書く","baseLecture":"かく","montrerSens":true},{"id":"pr-verbes4-36","theme":"verbes4","mot":"来てほしい","lecture":"きてほしい","sens":"je voudrais que tu viennes","sujet":"～てほしい (vouloir que)","rappel":"て + ほしい : vouloir que quelqu'un fasse (« je voudrais que tu… »).","note":"来て (きて) + ほしい.","base":"来る","baseLecture":"くる","montrerSens":true},{"id":"pr-verbes4-37","theme":"verbes4","mot":"書いてほしい","lecture":"かいてほしい","sens":"je voudrais que tu écrives","sujet":"～てほしい (vouloir que)","rappel":"て + ほしい : vouloir que quelqu'un fasse (« je voudrais que tu… »).","note":"書い + てほしい.","base":"書く","baseLecture":"かく","montrerSens":true},{"id":"pr-verbes4-38","theme":"verbes4","mot":"待ってほしい","lecture":"まってほしい","sens":"je voudrais que tu attendes","sujet":"～てほしい (vouloir que)","rappel":"て + ほしい : vouloir que quelqu'un fasse (« je voudrais que tu… »).","note":"待って (まって) + ほしい.","base":"待つ","baseLecture":"まつ","montrerSens":true},{"id":"pr-verbes4-39","theme":"verbes4","mot":"書いてあげる","lecture":"かいてあげる","sens":"écrire pour quelqu'un (je fais pour toi)","sujet":"～てあげる (faire pour autrui)","rappel":"て + あげる : faire quelque chose pour quelqu'un d'autre.","note":"Peut sembler condescendant envers un supérieur. Pendants : ～てくれる (on le fait pour moi), ～てもらう.","base":"書く","baseLecture":"かく","montrerSens":true},{"id":"pr-verbes4-40","theme":"verbes4","mot":"教えてあげる","lecture":"おしえてあげる","sens":"enseigner pour quelqu'un","sujet":"～てあげる (faire pour autrui)","rappel":"て + あげる : faire quelque chose pour quelqu'un d'autre.","note":"教えて (おしえて) + あげる.","base":"教える","baseLecture":"おしえる","montrerSens":true},{"id":"pr-verbes4-41","theme":"verbes4","mot":"書いてくれる","lecture":"かいてくれる","sens":"quelqu'un m'écrit (pour moi)","sujet":"～てくれる (on fait pour moi)","rappel":"て + くれる : quelqu'un fait quelque chose pour moi (reconnaissance).","note":"Marque la reconnaissance. Pendants : ～てあげる, ～てもらう.","base":"書く","baseLecture":"かく","montrerSens":true},{"id":"pr-verbes4-42","theme":"verbes4","mot":"教えてくれる","lecture":"おしえてくれる","sens":"quelqu'un m'enseigne","sujet":"～てくれる (on fait pour moi)","rappel":"て + くれる : quelqu'un fait quelque chose pour moi (reconnaissance).","note":"教えて (おしえて) + くれる.","base":"教える","baseLecture":"おしえる","montrerSens":true},{"id":"pr-verbes4-43","theme":"verbes4","mot":"書いてもらう","lecture":"かいてもらう","sens":"se faire écrire (par quelqu'un)","sujet":"～てもらう (recevoir un service)","rappel":"て + もらう : recevoir le service de quelqu'un (« je me fais… »).","note":"Le sujet est celui qui reçoit. Pendants : ～てあげる, ～てくれる.","base":"書く","baseLecture":"かく","montrerSens":true},{"id":"pr-verbes4-44","theme":"verbes4","mot":"教えてもらう","lecture":"おしえてもらう","sens":"se faire enseigner","sujet":"～てもらう (recevoir un service)","rappel":"て + もらう : recevoir le service de quelqu'un (« je me fais… »).","note":"教えて (おしえて) + もらう.","base":"教える","baseLecture":"おしえる","montrerSens":true},{"id":"pr-verbes4-45","theme":"verbes4","mot":"書いてください","lecture":"かいてください","sens":"veuillez écrire","sujet":"～てください (demande polie)","rappel":"て + ください : « veuillez… ». Négatif : ～ないでください.","note":"書い + てください.","base":"書く","baseLecture":"かく","montrerSens":true},{"id":"pr-verbes4-46","theme":"verbes4","mot":"見てください","lecture":"みてください","sens":"veuillez regarder","sujet":"～てください (demande polie)","rappel":"て + ください : « veuillez… ». Négatif : ～ないでください.","note":"見 + てください.","base":"見る","baseLecture":"みる","montrerSens":true},{"id":"pr-verbes4-47","theme":"verbes4","mot":"食べてください","lecture":"たべてください","sens":"veuillez manger","sujet":"～てください (demande polie)","rappel":"て + ください : « veuillez… ». Négatif : ～ないでください.","note":"食べ + てください.","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-verbes4-48","theme":"verbes4","mot":"待ってください","lecture":"まってください","sens":"veuillez attendre","sujet":"～てください (demande polie)","rappel":"て + ください : « veuillez… ». Négatif : ～ないでください.","note":"待って (まって) + ください.","base":"待つ","baseLecture":"まつ","montrerSens":true},{"id":"pr-verbes4-49","theme":"verbes4","mot":"来てください","lecture":"きてください","sens":"veuillez venir","sujet":"～てください (demande polie)","rappel":"て + ください : « veuillez… ». Négatif : ～ないでください.","note":"来て (きて) + ください.","base":"来る","baseLecture":"くる","montrerSens":true},{"id":"pr-grammaire-01","theme":"grammaire","mot":"行くつもりだ","lecture":"いくつもりだ","sens":"avoir l'intention d'aller","sujet":"～つもり (intention)","rappel":"Forme du dictionnaire ou en ない + つもりだ : avoir l'intention de (ne pas).","note":"行く + つもり.","base":"行く","baseLecture":"いく","montrerSens":true},{"id":"pr-grammaire-02","theme":"grammaire","mot":"買うつもりだ","lecture":"かうつもりだ","sens":"avoir l'intention d'acheter","sujet":"～つもり (intention)","rappel":"Forme du dictionnaire ou en ない + つもりだ : avoir l'intention de (ne pas).","note":"買う + つもり.","base":"買う","baseLecture":"かう","montrerSens":true},{"id":"pr-grammaire-03","theme":"grammaire","mot":"食べるつもりだ","lecture":"たべるつもりだ","sens":"avoir l'intention de manger","sujet":"～つもり (intention)","rappel":"Forme du dictionnaire ou en ない + つもりだ : avoir l'intention de (ne pas).","note":"食べる + つもり.","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-grammaire-04","theme":"grammaire","mot":"勉強するつもりだ","lecture":"べんきょうするつもりだ","sens":"avoir l'intention d'étudier","sujet":"～つもり (intention)","rappel":"Forme du dictionnaire ou en ない + つもりだ : avoir l'intention de (ne pas).","note":"勉強する + つもり.","base":"勉強する","baseLecture":"べんきょうする","montrerSens":true},{"id":"pr-grammaire-05","theme":"grammaire","mot":"来るつもりだ","lecture":"くるつもりだ","sens":"avoir l'intention de venir","sujet":"～つもり (intention)","rappel":"Forme du dictionnaire ou en ない + つもりだ : avoir l'intention de (ne pas).","note":"来る se lit くる ici.","base":"来る","baseLecture":"くる","montrerSens":true},{"id":"pr-grammaire-06","theme":"grammaire","mot":"行かないつもりだ","lecture":"いかないつもりだ","sens":"avoir l'intention de ne pas aller","sujet":"～つもり (intention)","rappel":"Forme du dictionnaire ou en ない + つもりだ : avoir l'intention de (ne pas).","note":"行かない + つもりだ.","base":"行く","baseLecture":"いく","montrerSens":true,"variante":"négatif"},{"id":"pr-grammaire-07","theme":"grammaire","mot":"食べないつもりだ","lecture":"たべないつもりだ","sens":"avoir l'intention de ne pas manger","sujet":"～つもり (intention)","rappel":"Forme du dictionnaire ou en ない + つもりだ : avoir l'intention de (ne pas).","note":"食べない + つもりだ.","base":"食べる","baseLecture":"たべる","montrerSens":true,"variante":"négatif"},{"id":"pr-grammaire-08","theme":"grammaire","mot":"勉強しないつもりだ","lecture":"べんきょうしないつもりだ","sens":"avoir l'intention de ne pas étudier","sujet":"～つもり (intention)","rappel":"Forme du dictionnaire ou en ない + つもりだ : avoir l'intention de (ne pas).","note":"勉強しない + つもりだ.","base":"勉強する","baseLecture":"べんきょうする","montrerSens":true,"variante":"négatif"},{"id":"pr-grammaire-09","theme":"grammaire","mot":"行くかもしれない","lecture":"いくかもしれない","sens":"peut-être qu'il y va","sujet":"～かもしれない (peut-être)","rappel":"Forme neutre + かもしれない : « peut-être que ». Nom et adjectif en な : sans だ (雨かもしれない).","note":"行く + かもしれない.","base":"行く","baseLecture":"いく","montrerSens":true},{"id":"pr-grammaire-10","theme":"grammaire","mot":"来るかもしれない","lecture":"くるかもしれない","sens":"peut-être qu'il vient","sujet":"～かもしれない (peut-être)","rappel":"Forme neutre + かもしれない : « peut-être que ». Nom et adjectif en な : sans だ (雨かもしれない).","note":"来る + かもしれない.","base":"来る","baseLecture":"くる","montrerSens":true},{"id":"pr-grammaire-11","theme":"grammaire","mot":"行かないかもしれない","lecture":"いかないかもしれない","sens":"peut-être qu'il n'y va pas","sujet":"～かもしれない (peut-être)","rappel":"Forme neutre + かもしれない : « peut-être que ». Nom et adjectif en な : sans だ (雨かもしれない).","note":"行かない + かもしれない.","base":"行く","baseLecture":"いく","montrerSens":true,"variante":"négatif"},{"id":"pr-grammaire-12","theme":"grammaire","mot":"食べないかもしれない","lecture":"たべないかもしれない","sens":"peut-être qu'il ne mange pas","sujet":"～かもしれない (peut-être)","rappel":"Forme neutre + かもしれない : « peut-être que ». Nom et adjectif en な : sans だ (雨かもしれない).","note":"食べない + かもしれない.","base":"食べる","baseLecture":"たべる","montrerSens":true,"variante":"négatif"},{"id":"pr-grammaire-13","theme":"grammaire","mot":"来たかもしれない","lecture":"きたかもしれない","sens":"peut-être qu'il est venu","sujet":"～かもしれない (peut-être)","rappel":"Forme neutre + かもしれない : « peut-être que ». Nom et adjectif en な : sans だ (雨かもしれない).","note":"Passé : 来た (きた) + かもしれない.","base":"来る","baseLecture":"くる","montrerSens":true,"variante":"passé"},{"id":"pr-grammaire-14","theme":"grammaire","mot":"勉強したかもしれない","lecture":"べんきょうしたかもしれない","sens":"peut-être qu'il a étudié","sujet":"～かもしれない (peut-être)","rappel":"Forme neutre + かもしれない : « peut-être que ». Nom et adjectif en な : sans だ (雨かもしれない).","note":"勉強した + かもしれない.","base":"勉強する","baseLecture":"べんきょうする","montrerSens":true,"variante":"passé"},{"id":"pr-grammaire-15","theme":"grammaire","mot":"高いかもしれない","lecture":"たかいかもしれない","sens":"peut-être que c'est cher","sujet":"～かもしれない (peut-être)","rappel":"Forme neutre + かもしれない : « peut-être que ». Nom et adjectif en な : sans だ (雨かもしれない).","note":"高い + かもしれない.","base":"高い","baseLecture":"たかい","montrerSens":true},{"id":"pr-grammaire-16","theme":"grammaire","mot":"雨かもしれない","lecture":"あめかもしれない","sens":"peut-être qu'il va pleuvoir","sujet":"～かもしれない (peut-être)","rappel":"Forme neutre + かもしれない : « peut-être que ». Nom et adjectif en な : sans だ (雨かもしれない).","note":"Nom : pas de だ devant かもしれない.","base":"雨","baseLecture":"あめ","montrerSens":true},{"id":"pr-grammaire-17","theme":"grammaire","mot":"暇かもしれない","lecture":"ひまかもしれない","sens":"peut-être qu'il est libre","sujet":"～かもしれない (peut-être)","rappel":"Forme neutre + かもしれない : « peut-être que ». Nom et adjectif en な : sans だ (雨かもしれない).","note":"Adjectif en な : pas de な devant かもしれない.","base":"暇","baseLecture":"ひま","montrerSens":true},{"id":"pr-grammaire-18","theme":"grammaire","mot":"行くはずだ","lecture":"いくはずだ","sens":"il doit y aller / il devrait y aller","sujet":"～はずだ (attente logique)","rappel":"Forme neutre + はずだ : « ça doit être », avec une raison. Adjectif en な + な, nom + の.","note":"行く + はずだ.","base":"行く","baseLecture":"いく","montrerSens":true},{"id":"pr-grammaire-19","theme":"grammaire","mot":"来るはずだ","lecture":"くるはずだ","sens":"il doit venir","sujet":"～はずだ (attente logique)","rappel":"Forme neutre + はずだ : « ça doit être », avec une raison. Adjectif en な + な, nom + の.","note":"来る + はずだ.","base":"来る","baseLecture":"くる","montrerSens":true},{"id":"pr-grammaire-20","theme":"grammaire","mot":"食べるはずだ","lecture":"たべるはずだ","sens":"il doit manger","sujet":"～はずだ (attente logique)","rappel":"Forme neutre + はずだ : « ça doit être », avec une raison. Adjectif en な + な, nom + の.","note":"食べる + はずだ.","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-grammaire-21","theme":"grammaire","mot":"行かないはずだ","lecture":"いかないはずだ","sens":"il ne devrait pas y aller","sujet":"～はずだ (attente logique)","rappel":"Forme neutre + はずだ : « ça doit être », avec une raison. Adjectif en な + な, nom + の.","note":"行かない + はずだ.","base":"行く","baseLecture":"いく","montrerSens":true,"variante":"négatif"},{"id":"pr-grammaire-22","theme":"grammaire","mot":"来たはずだ","lecture":"きたはずだ","sens":"il doit être venu","sujet":"～はずだ (attente logique)","rappel":"Forme neutre + はずだ : « ça doit être », avec une raison. Adjectif en な + な, nom + の.","note":"来た + はずだ.","base":"来る","baseLecture":"くる","montrerSens":true,"variante":"passé"},{"id":"pr-grammaire-23","theme":"grammaire","mot":"来るはずがない","lecture":"くるはずがない","sens":"il est impossible qu'il vienne","sujet":"～はずがない (impossible)","rappel":"Forme neutre + はずがない : « il est impossible que ».","note":"Forme neutre + はずがない.","base":"来る","baseLecture":"くる","montrerSens":true},{"id":"pr-grammaire-24","theme":"grammaire","mot":"行くはずがない","lecture":"いくはずがない","sens":"il est impossible qu'il y aille","sujet":"～はずがない (impossible)","rappel":"Forme neutre + はずがない : « il est impossible que ».","note":"行く + はずがない.","base":"行く","baseLecture":"いく","montrerSens":true},{"id":"pr-grammaire-25","theme":"grammaire","mot":"高いはずだ","lecture":"たかいはずだ","sens":"ça doit être cher","sujet":"～はずだ (attente logique)","rappel":"Forme neutre + はずだ : « ça doit être », avec une raison. Adjectif en な + な, nom + の.","note":"Adjectif en い : sans changement.","base":"高い","baseLecture":"たかい","montrerSens":true},{"id":"pr-grammaire-26","theme":"grammaire","mot":"静かなはずだ","lecture":"しずかなはずだ","sens":"ça doit être calme","sujet":"～はずだ (attente logique)","rappel":"Forme neutre + はずだ : « ça doit être », avec une raison. Adjectif en な + な, nom + の.","note":"Adjectif en な : な + はずだ.","base":"静か","baseLecture":"しずか","montrerSens":true},{"id":"pr-grammaire-27","theme":"grammaire","mot":"学生のはずだ","lecture":"がくせいのはずだ","sens":"il doit être étudiant","sujet":"～はずだ (attente logique)","rappel":"Forme neutre + はずだ : « ça doit être », avec une raison. Adjectif en な + な, nom + の.","note":"Nom : の + はずだ.","base":"学生","baseLecture":"がくせい","montrerSens":true},{"id":"pr-grammaire-28","theme":"grammaire","mot":"行くでしょう","lecture":"いくでしょう","sens":"il va probablement y aller","sujet":"～でしょう (probablement)","rappel":"Forme neutre + でしょう : probablement / n'est-ce pas ? (neutre : だろう). Nom et adjectif en な : sans だ.","note":"行く + でしょう.","base":"行く","baseLecture":"いく","montrerSens":true},{"id":"pr-grammaire-29","theme":"grammaire","mot":"来るでしょう","lecture":"くるでしょう","sens":"il viendra probablement","sujet":"～でしょう (probablement)","rappel":"Forme neutre + でしょう : probablement / n'est-ce pas ? (neutre : だろう). Nom et adjectif en な : sans だ.","note":"来る + でしょう.","base":"来る","baseLecture":"くる","montrerSens":true},{"id":"pr-grammaire-30","theme":"grammaire","mot":"食べたでしょう","lecture":"たべたでしょう","sens":"il a probablement mangé","sujet":"～でしょう (probablement)","rappel":"Forme neutre + でしょう : probablement / n'est-ce pas ? (neutre : だろう). Nom et adjectif en な : sans だ.","note":"食べた + でしょう.","base":"食べる","baseLecture":"たべる","montrerSens":true,"variante":"passé"},{"id":"pr-grammaire-31","theme":"grammaire","mot":"雨でしょう","lecture":"あめでしょう","sens":"il va probablement pleuvoir","sujet":"～でしょう (probablement)","rappel":"Forme neutre + でしょう : probablement / n'est-ce pas ? (neutre : だろう). Nom et adjectif en な : sans だ.","note":"Nom : pas de だ.","base":"雨","baseLecture":"あめ","montrerSens":true},{"id":"pr-grammaire-32","theme":"grammaire","mot":"高いでしょう","lecture":"たかいでしょう","sens":"c'est probablement cher","sujet":"～でしょう (probablement)","rappel":"Forme neutre + でしょう : probablement / n'est-ce pas ? (neutre : だろう). Nom et adjectif en な : sans だ.","note":"高い + でしょう.","base":"高い","baseLecture":"たかい","montrerSens":true},{"id":"pr-grammaire-33","theme":"grammaire","mot":"静かでしょう","lecture":"しずかでしょう","sens":"c'est probablement calme","sujet":"～でしょう (probablement)","rappel":"Forme neutre + でしょう : probablement / n'est-ce pas ? (neutre : だろう). Nom et adjectif en な : sans だ.","note":"Adjectif en な : sans な.","base":"静か","baseLecture":"しずか","montrerSens":true},{"id":"pr-grammaire-34","theme":"grammaire","mot":"行くところだ","lecture":"いくところだ","sens":"être sur le point d'y aller","sujet":"～ところ (moment de l'action)","rappel":"V-dict + ところ : sur le point de ; V-ている + ところ : en train de ; V-た + ところ : venir de.","note":"行く + ところ.","base":"行く","baseLecture":"いく","montrerSens":true},{"id":"pr-grammaire-35","theme":"grammaire","mot":"帰るところだ","lecture":"かえるところだ","sens":"être sur le point de rentrer","sujet":"～ところ (moment de l'action)","rappel":"V-dict + ところ : sur le point de ; V-ている + ところ : en train de ; V-た + ところ : venir de.","note":"帰る + ところ.","base":"帰る","baseLecture":"かえる","montrerSens":true},{"id":"pr-grammaire-36","theme":"grammaire","mot":"食べているところだ","lecture":"たべているところだ","sens":"être en train de manger","sujet":"～ところ (moment de l'action)","rappel":"V-dict + ところ : sur le point de ; V-ている + ところ : en train de ; V-た + ところ : venir de.","note":"食べて + いる + ところだ.","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-grammaire-37","theme":"grammaire","mot":"勉強しているところだ","lecture":"べんきょうしているところだ","sens":"être en train d'étudier","sujet":"～ところ (moment de l'action)","rappel":"V-dict + ところ : sur le point de ; V-ている + ところ : en train de ; V-た + ところ : venir de.","note":"勉強している + ところ.","base":"勉強する","baseLecture":"べんきょうする","montrerSens":true},{"id":"pr-grammaire-38","theme":"grammaire","mot":"見ているところだ","lecture":"みているところだ","sens":"être en train de regarder","sujet":"～ところ (moment de l'action)","rappel":"V-dict + ところ : sur le point de ; V-ている + ところ : en train de ; V-た + ところ : venir de.","note":"見ている + ところ.","base":"見る","baseLecture":"みる","montrerSens":true},{"id":"pr-grammaire-39","theme":"grammaire","mot":"来たところだ","lecture":"きたところだ","sens":"venir juste d'arriver","sujet":"～ところ (moment de l'action)","rappel":"V-dict + ところ : sur le point de ; V-ている + ところ : en train de ; V-た + ところ : venir de.","note":"来た (きた) + ところだ.","base":"来る","baseLecture":"くる","montrerSens":true,"variante":"passé"},{"id":"pr-grammaire-40","theme":"grammaire","mot":"食べたところだ","lecture":"たべたところだ","sens":"venir juste de manger","sujet":"～ところ (moment de l'action)","rappel":"V-dict + ところ : sur le point de ; V-ている + ところ : en train de ; V-た + ところ : venir de.","note":"食べた + ところ.","base":"食べる","baseLecture":"たべる","montrerSens":true,"variante":"passé"},{"id":"pr-grammaire-41","theme":"grammaire","mot":"帰ったところだ","lecture":"かえったところだ","sens":"venir juste de rentrer","sujet":"～ところ (moment de l'action)","rappel":"V-dict + ところ : sur le point de ; V-ている + ところ : en train de ; V-た + ところ : venir de.","note":"帰った (かえった) + ところだ.","base":"帰る","baseLecture":"かえる","montrerSens":true,"variante":"passé"},{"id":"pr-grammaire-42","theme":"grammaire","mot":"食べたばかりだ","lecture":"たべたばかりだ","sens":"venir de manger","sujet":"～たばかり (venir de)","rappel":"V-た + ばかりだ : venir juste de (action très récente).","note":"Écart avec ところ : ばかり parle d'un passé récent (même de plusieurs heures), ところ du moment exact.","base":"食べる","baseLecture":"たべる","montrerSens":true,"variante":"passé"},{"id":"pr-grammaire-43","theme":"grammaire","mot":"来たばかりだ","lecture":"きたばかりだ","sens":"venir d'arriver","sujet":"～たばかり (venir de)","rappel":"V-た + ばかりだ : venir juste de (action très récente).","note":"来 + たばかり.","base":"来る","baseLecture":"くる","montrerSens":true,"variante":"passé"},{"id":"pr-grammaire-44","theme":"grammaire","mot":"買ったばかりだ","lecture":"かったばかりだ","sens":"venir d'acheter","sujet":"～たばかり (venir de)","rappel":"V-た + ばかりだ : venir juste de (action très récente).","note":"買った (かった) + ばかりだ.","base":"買う","baseLecture":"かう","montrerSens":true,"variante":"passé"},{"id":"pr-grammaire-45","theme":"grammaire","mot":"帰ったばかりだ","lecture":"かえったばかりだ","sens":"venir de rentrer","sujet":"～たばかり (venir de)","rappel":"V-た + ばかりだ : venir juste de (action très récente).","note":"帰っ + たばかり.","base":"帰る","baseLecture":"かえる","montrerSens":true,"variante":"passé"},{"id":"pr-grammaire-46","theme":"grammaire","mot":"勉強したばかりだ","lecture":"べんきょうしたばかりだ","sens":"venir d'étudier","sujet":"～たばかり (venir de)","rappel":"V-た + ばかりだ : venir juste de (action très récente).","note":"勉強し + たばかり.","base":"勉強する","baseLecture":"べんきょうする","montrerSens":true,"variante":"passé"},{"id":"pr-grammaire-47","theme":"grammaire","mot":"寝てばかりいる","lecture":"ねてばかりいる","sens":"ne faire que dormir","sujet":"～てばかりいる (ne faire que)","rappel":"V-て + ばかりいる : ne faire que (reproche léger).","note":"寝て + ばかり + いる.","base":"寝る","baseLecture":"ねる","montrerSens":true},{"id":"pr-grammaire-48","theme":"grammaire","mot":"食べてばかりいる","lecture":"たべてばかりいる","sens":"ne faire que manger","sujet":"～てばかりいる (ne faire que)","rappel":"V-て + ばかりいる : ne faire que (reproche léger).","note":"食べ + てばかりいる.","base":"食べる","baseLecture":"たべる","montrerSens":true},{"id":"pr-grammaire-49","theme":"grammaire","mot":"遊んでばかりいる","lecture":"あそんでばかりいる","sens":"ne faire que s'amuser","sujet":"～てばかりいる (ne faire que)","rappel":"V-て + ばかりいる : ne faire que (reproche léger).","note":"遊んで (あそんで) + ばかりいる.","base":"遊ぶ","baseLecture":"あそぶ","montrerSens":true},{"id":"pr-grammaire-50","theme":"grammaire","mot":"学生ばかり","lecture":"がくせいばかり","sens":"rien que des étudiants","sujet":"Nom + ばかり (rien que)","rappel":"Nom + ばかり : rien que, uniquement.","note":"Nom + ばかり.","base":"学生","baseLecture":"がくせい","montrerSens":true},{"id":"pr-grammaire-51","theme":"grammaire","mot":"肉ばかり","lecture":"にくばかり","sens":"rien que de la viande","sujet":"Nom + ばかり (rien que)","rappel":"Nom + ばかり : rien que, uniquement.","note":"Nom + ばかり.","base":"肉","baseLecture":"にく","montrerSens":true},{"id":"pr-conjugaison-01","theme":"conjugaison","mot":"書きます","lecture":"かきます","sens":"forme polie (ます) de 書く (écrire)","note":"書く est du groupe 1 (finale く) : く passe à き (ligne い), puis on ajoute ます. Résultat : 書きます.","sujet":"Poli (ます)","rappel":"Groupe 1 : dernière syllabe en ligne い + ます. Groupe 2 : る → ます. する → します, 来る → きます.","base":"書く","baseLecture":"かく"},{"id":"pr-conjugaison-02","theme":"conjugaison","mot":"食べます","lecture":"たべます","sens":"forme polie (ます) de 食べる (manger)","note":"食べる est du groupe 2 : on enlève る, puis on ajoute ます. Résultat : 食べます.","sujet":"Poli (ます)","rappel":"Groupe 1 : dernière syllabe en ligne い + ます. Groupe 2 : る → ます. する → します, 来る → きます.","base":"食べる","baseLecture":"たべる"},{"id":"pr-conjugaison-03","theme":"conjugaison","mot":"します","lecture":"します","sens":"forme polie (ます) de する (faire)","note":"する est un verbe irrégulier : する → し + ます. Résultat : します.","sujet":"Poli (ます)","rappel":"Groupe 1 : dernière syllabe en ligne い + ます. Groupe 2 : る → ます. する → します, 来る → きます.","base":"する","baseLecture":"する"},{"id":"pr-conjugaison-04","theme":"conjugaison","mot":"来ます","lecture":"きます","sens":"forme polie (ます) de 来る (venir)","note":"来る est un verbe irrégulier : 来る se lit きます. Résultat : 来ます.","sujet":"Poli (ます)","rappel":"Groupe 1 : dernière syllabe en ligne い + ます. Groupe 2 : る → ます. する → します, 来る → きます.","base":"来る","baseLecture":"くる"},{"id":"pr-conjugaison-05","theme":"conjugaison","mot":"書かない","lecture":"かかない","sens":"forme négative (ない) de 書く (écrire)","note":"書く est du groupe 1 (finale く) : く passe à か (ligne あ), puis on ajoute ない. Résultat : 書かない.","sujet":"Négatif (ない)","rappel":"Groupe 1 : dernière syllabe en ligne あ + ない (う → わ). Groupe 2 : る → ない. する → しない, 来る → こない.","base":"書く","baseLecture":"かく"},{"id":"pr-conjugaison-06","theme":"conjugaison","mot":"食べない","lecture":"たべない","sens":"forme négative (ない) de 食べる (manger)","note":"食べる est du groupe 2 : on enlève る, puis on ajoute ない. Résultat : 食べない.","sujet":"Négatif (ない)","rappel":"Groupe 1 : dernière syllabe en ligne あ + ない (う → わ). Groupe 2 : る → ない. する → しない, 来る → こない.","base":"食べる","baseLecture":"たべる"},{"id":"pr-conjugaison-07","theme":"conjugaison","mot":"しない","lecture":"しない","sens":"forme négative (ない) de する (faire)","note":"する est un verbe irrégulier : する → し + ない. Résultat : しない.","sujet":"Négatif (ない)","rappel":"Groupe 1 : dernière syllabe en ligne あ + ない (う → わ). Groupe 2 : る → ない. する → しない, 来る → こない.","base":"する","baseLecture":"する"},{"id":"pr-conjugaison-08","theme":"conjugaison","mot":"来ない","lecture":"こない","sens":"forme négative (ない) de 来る (venir)","note":"来る est un verbe irrégulier : 来る se lit こない. Résultat : 来ない.","sujet":"Négatif (ない)","rappel":"Groupe 1 : dernière syllabe en ligne あ + ない (う → わ). Groupe 2 : る → ない. する → しない, 来る → こない.","base":"来る","baseLecture":"くる"},{"id":"pr-conjugaison-09","theme":"conjugaison","mot":"書いた","lecture":"かいた","sens":"forme passée (た) de 書く (écrire)","note":"書く est du groupe 1 (finale く) : く → いた. Résultat : 書いた.","sujet":"Passé (た)","rappel":"Groupe 1 : く → いた, ぐ → いだ, す → した, う・つ・る → った, ぬ・ぶ・む → んだ. Groupe 2 : る → た. する → した, 来る → きた.","base":"書く","baseLecture":"かく"},{"id":"pr-conjugaison-10","theme":"conjugaison","mot":"食べた","lecture":"たべた","sens":"forme passée (た) de 食べる (manger)","note":"食べる est du groupe 2 : on enlève る, puis on ajoute た. Résultat : 食べた.","sujet":"Passé (た)","rappel":"Groupe 1 : く → いた, ぐ → いだ, す → した, う・つ・る → った, ぬ・ぶ・む → んだ. Groupe 2 : る → た. する → した, 来る → きた.","base":"食べる","baseLecture":"たべる"},{"id":"pr-conjugaison-11","theme":"conjugaison","mot":"した","lecture":"した","sens":"forme passée (た) de する (faire)","note":"する est un verbe irrégulier : する → した. Résultat : した.","sujet":"Passé (た)","rappel":"Groupe 1 : く → いた, ぐ → いだ, す → した, う・つ・る → った, ぬ・ぶ・む → んだ. Groupe 2 : る → た. する → した, 来る → きた.","base":"する","baseLecture":"する"},{"id":"pr-conjugaison-12","theme":"conjugaison","mot":"来た","lecture":"きた","sens":"forme passée (た) de 来る (venir)","note":"来る est un verbe irrégulier : 来る se lit きた. Résultat : 来た.","sujet":"Passé (た)","rappel":"Groupe 1 : く → いた, ぐ → いだ, す → した, う・つ・る → った, ぬ・ぶ・む → んだ. Groupe 2 : る → た. する → した, 来る → きた.","base":"来る","baseLecture":"くる"},{"id":"pr-conjugaison-13","theme":"conjugaison","mot":"書いて","lecture":"かいて","sens":"forme en て de 書く (écrire)","note":"書く est du groupe 1 (finale く) : く → いて. Résultat : 書いて.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て. する → して, 来る → きて.","base":"書く","baseLecture":"かく"},{"id":"pr-conjugaison-14","theme":"conjugaison","mot":"食べて","lecture":"たべて","sens":"forme en て de 食べる (manger)","note":"食べる est du groupe 2 : on enlève る, puis on ajoute て. Résultat : 食べて.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て. する → して, 来る → きて.","base":"食べる","baseLecture":"たべる"},{"id":"pr-conjugaison-15","theme":"conjugaison","mot":"して","lecture":"して","sens":"forme en て de する (faire)","note":"する est un verbe irrégulier : する → して. Résultat : して.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て. する → して, 来る → きて.","base":"する","baseLecture":"する"},{"id":"pr-conjugaison-16","theme":"conjugaison","mot":"来て","lecture":"きて","sens":"forme en て de 来る (venir)","note":"来る est un verbe irrégulier : 来る se lit きて. Résultat : 来て.","sujet":"Forme en て","rappel":"Groupe 1 : く → いて, ぐ → いで, す → して, う・つ・る → って, ぬ・ぶ・む → んで. Groupe 2 : る → て. する → して, 来る → きて.","base":"来る","baseLecture":"くる"},{"id":"pr-conjugaison-17","theme":"conjugaison","mot":"書けば","lecture":"かけば","sens":"conditionnel en ば de 書く (écrire)","note":"書く est du groupe 1 (finale く) : く passe à け (ligne え), puis on ajoute ば. Résultat : 書けば.","sujet":"Condition en ば","rappel":"Groupe 1 : dernière syllabe en ligne え + ば. Groupe 2 : る → れば. する → すれば, 来る → くれば.","base":"書く","baseLecture":"かく"},{"id":"pr-conjugaison-18","theme":"conjugaison","mot":"食べれば","lecture":"たべれば","sens":"conditionnel en ば de 食べる (manger)","note":"食べる est du groupe 2 : on enlève る, puis on ajoute れば. Résultat : 食べれば.","sujet":"Condition en ば","rappel":"Groupe 1 : dernière syllabe en ligne え + ば. Groupe 2 : る → れば. する → すれば, 来る → くれば.","base":"食べる","baseLecture":"たべる"},{"id":"pr-conjugaison-19","theme":"conjugaison","mot":"すれば","lecture":"すれば","sens":"conditionnel en ば de する (faire)","note":"する est un verbe irrégulier : する → すれば. Résultat : すれば.","sujet":"Condition en ば","rappel":"Groupe 1 : dernière syllabe en ligne え + ば. Groupe 2 : る → れば. する → すれば, 来る → くれば.","base":"する","baseLecture":"する"},{"id":"pr-conjugaison-20","theme":"conjugaison","mot":"来れば","lecture":"くれば","sens":"conditionnel en ば de 来る (venir)","note":"来る est un verbe irrégulier : 来る se lit くれば. Résultat : 来れば.","sujet":"Condition en ば","rappel":"Groupe 1 : dernière syllabe en ligne え + ば. Groupe 2 : る → れば. する → すれば, 来る → くれば.","base":"来る","baseLecture":"くる"},{"id":"pr-conjugaison-21","theme":"conjugaison","mot":"書いたら","lecture":"かいたら","sens":"conditionnel en たら de 書く (écrire)","note":"書く est du groupe 1 (finale く) : on prend la forme passée 書いた et on ajoute ら. Résultat : 書いたら.","sujet":"Condition en たら","rappel":"Forme passée (た) + ら : 書いた → 書いたら.","base":"書く","baseLecture":"かく"},{"id":"pr-conjugaison-22","theme":"conjugaison","mot":"食べたら","lecture":"たべたら","sens":"conditionnel en たら de 食べる (manger)","note":"食べる est du groupe 2 : on prend la forme passée 食べた et on ajoute ら. Résultat : 食べたら.","sujet":"Condition en たら","rappel":"Forme passée (た) + ら : 書いた → 書いたら.","base":"食べる","baseLecture":"たべる"},{"id":"pr-conjugaison-23","theme":"conjugaison","mot":"したら","lecture":"したら","sens":"conditionnel en たら de する (faire)","note":"する est un verbe irrégulier : した + ら. Résultat : したら.","sujet":"Condition en たら","rappel":"Forme passée (た) + ら : 書いた → 書いたら.","base":"する","baseLecture":"する"},{"id":"pr-conjugaison-24","theme":"conjugaison","mot":"来たら","lecture":"きたら","sens":"conditionnel en たら de 来る (venir)","note":"来る est un verbe irrégulier : 来る se lit きたら. Résultat : 来たら.","sujet":"Condition en たら","rappel":"Forme passée (た) + ら : 書いた → 書いたら.","base":"来る","baseLecture":"くる"},{"id":"pr-conjugaison-25","theme":"conjugaison","mot":"書こう","lecture":"かこう","sens":"forme volitive (allons… / je vais…) de 書く (écrire)","note":"書く est du groupe 1 (finale く) : く passe à こ (ligne お), puis on ajoute う. Résultat : 書こう.","sujet":"Volitif (よう)","rappel":"Groupe 1 : dernière syllabe en ligne お + う. Groupe 2 : る → よう. する → しよう, 来る → こよう.","base":"書く","baseLecture":"かく"},{"id":"pr-conjugaison-26","theme":"conjugaison","mot":"食べよう","lecture":"たべよう","sens":"forme volitive (allons… / je vais…) de 食べる (manger)","note":"食べる est du groupe 2 : on enlève る, puis on ajoute よう. Résultat : 食べよう.","sujet":"Volitif (よう)","rappel":"Groupe 1 : dernière syllabe en ligne お + う. Groupe 2 : る → よう. する → しよう, 来る → こよう.","base":"食べる","baseLecture":"たべる"},{"id":"pr-conjugaison-27","theme":"conjugaison","mot":"しよう","lecture":"しよう","sens":"forme volitive (allons… / je vais…) de する (faire)","note":"する est un verbe irrégulier : する → しよう. Résultat : しよう.","sujet":"Volitif (よう)","rappel":"Groupe 1 : dernière syllabe en ligne お + う. Groupe 2 : る → よう. する → しよう, 来る → こよう.","base":"する","baseLecture":"する"},{"id":"pr-conjugaison-28","theme":"conjugaison","mot":"来よう","lecture":"こよう","sens":"forme volitive (allons… / je vais…) de 来る (venir)","note":"来る est un verbe irrégulier : 来る se lit こよう. Résultat : 来よう.","sujet":"Volitif (よう)","rappel":"Groupe 1 : dernière syllabe en ligne お + う. Groupe 2 : る → よう. する → しよう, 来る → こよう.","base":"来る","baseLecture":"くる"},{"id":"pr-conjugaison-29","theme":"conjugaison","mot":"書け","lecture":"かけ","sens":"impératif (ordre) de 書く (écrire)","note":"書く est du groupe 1 (finale く) : く passe à け (ligne え). Résultat : 書け.","sujet":"Impératif","rappel":"Groupe 1 : dernière syllabe en ligne え. Groupe 2 : る → ろ. する → しろ, 来る → こい.","base":"書く","baseLecture":"かく"},{"id":"pr-conjugaison-30","theme":"conjugaison","mot":"食べろ","lecture":"たべろ","sens":"impératif (ordre) de 食べる (manger)","note":"食べる est du groupe 2 : on enlève る, puis on ajoute ろ. Résultat : 食べろ.","sujet":"Impératif","rappel":"Groupe 1 : dernière syllabe en ligne え. Groupe 2 : る → ろ. する → しろ, 来る → こい.","base":"食べる","baseLecture":"たべる"},{"id":"pr-conjugaison-31","theme":"conjugaison","mot":"しろ","lecture":"しろ","sens":"impératif (ordre) de する (faire)","note":"する est un verbe irrégulier : する → しろ. Résultat : しろ.","sujet":"Impératif","rappel":"Groupe 1 : dernière syllabe en ligne え. Groupe 2 : る → ろ. する → しろ, 来る → こい.","base":"する","baseLecture":"する"},{"id":"pr-conjugaison-32","theme":"conjugaison","mot":"来い","lecture":"こい","sens":"impératif (ordre) de 来る (venir)","note":"来る est un verbe irrégulier : 来る se lit こい. Résultat : 来い.","sujet":"Impératif","rappel":"Groupe 1 : dernière syllabe en ligne え. Groupe 2 : る → ろ. する → しろ, 来る → こい.","base":"来る","baseLecture":"くる"},{"id":"pr-conjugaison-33","theme":"conjugaison","mot":"書くな","lecture":"かくな","sens":"prohibitif (interdiction) de 書く (écrire)","note":"書く est du groupe 1 (finale く) : on garde la forme du dictionnaire et on ajoute な. Résultat : 書くな.","sujet":"Prohibitif (な)","rappel":"Forme du dictionnaire + な : 書くな. Aucun autre changement.","base":"書く","baseLecture":"かく"},{"id":"pr-conjugaison-34","theme":"conjugaison","mot":"食べるな","lecture":"たべるな","sens":"prohibitif (interdiction) de 食べる (manger)","note":"食べる est du groupe 2 : on garde la forme du dictionnaire et on ajoute な. Résultat : 食べるな.","sujet":"Prohibitif (な)","rappel":"Forme du dictionnaire + な : 書くな. Aucun autre changement.","base":"食べる","baseLecture":"たべる"},{"id":"pr-conjugaison-35","theme":"conjugaison","mot":"するな","lecture":"するな","sens":"prohibitif (interdiction) de する (faire)","note":"する est un verbe irrégulier : する + な. Résultat : するな.","sujet":"Prohibitif (な)","rappel":"Forme du dictionnaire + な : 書くな. Aucun autre changement.","base":"する","baseLecture":"する"},{"id":"pr-conjugaison-36","theme":"conjugaison","mot":"来るな","lecture":"くるな","sens":"prohibitif (interdiction) de 来る (venir)","note":"来る est un verbe irrégulier : 来る + な : くるな (lecture inchangée). Résultat : 来るな.","sujet":"Prohibitif (な)","rappel":"Forme du dictionnaire + な : 書くな. Aucun autre changement.","base":"来る","baseLecture":"くる"},{"id":"pr-conjugaison-37","theme":"conjugaison","mot":"書ける","lecture":"かける","sens":"forme potentielle (pouvoir) de 書く (écrire)","note":"書く est du groupe 1 (finale く) : く passe à け (ligne え), puis on ajoute る. Résultat : 書ける.","sujet":"Potentiel","rappel":"Groupe 1 : dernière syllabe en ligne え + る. Groupe 2 : る → られる. する → できる, 来る → こられる.","base":"書く","baseLecture":"かく"},{"id":"pr-conjugaison-38","theme":"conjugaison","mot":"食べられる","lecture":"たべられる","sens":"forme potentielle (pouvoir) de 食べる (manger)","note":"食べる est du groupe 2 : on enlève る, puis on ajoute られる (même forme que le passif). Résultat : 食べられる.","sujet":"Potentiel","rappel":"Groupe 1 : dernière syllabe en ligne え + る. Groupe 2 : る → られる. する → できる, 来る → こられる.","base":"食べる","baseLecture":"たべる"},{"id":"pr-conjugaison-39","theme":"conjugaison","mot":"できる","lecture":"できる","sens":"forme potentielle (pouvoir) de する (faire)","note":"する est un verbe irrégulier : する devient できる (verbe différent). Résultat : できる.","sujet":"Potentiel","rappel":"Groupe 1 : dernière syllabe en ligne え + る. Groupe 2 : る → られる. する → できる, 来る → こられる.","base":"する","baseLecture":"する"},{"id":"pr-conjugaison-40","theme":"conjugaison","mot":"来られる","lecture":"こられる","sens":"forme potentielle (pouvoir) de 来る (venir)","note":"来る est un verbe irrégulier : 来る se lit こられる (même forme que le passif). Résultat : 来られる.","sujet":"Potentiel","rappel":"Groupe 1 : dernière syllabe en ligne え + る. Groupe 2 : る → られる. する → できる, 来る → こられる.","base":"来る","baseLecture":"くる"},{"id":"pr-conjugaison-41","theme":"conjugaison","mot":"書かれる","lecture":"かかれる","sens":"forme passive de 書く (écrire)","note":"書く est du groupe 1 (finale く) : く passe à か (ligne あ), puis on ajoute れる. Résultat : 書かれる.","sujet":"Passif","rappel":"Groupe 1 : ligne あ + れる. Groupe 2 : る → られる. する → される, 来る → こられる.","base":"書く","baseLecture":"かく"},{"id":"pr-conjugaison-42","theme":"conjugaison","mot":"食べられる","lecture":"たべられる","sens":"forme passive de 食べる (manger)","note":"食べる est du groupe 2 : on enlève る, puis on ajoute られる (même forme que le potentiel). Résultat : 食べられる.","sujet":"Passif","rappel":"Groupe 1 : ligne あ + れる. Groupe 2 : る → られる. する → される, 来る → こられる.","base":"食べる","baseLecture":"たべる"},{"id":"pr-conjugaison-43","theme":"conjugaison","mot":"される","lecture":"される","sens":"forme passive de する (faire)","note":"する est un verbe irrégulier : する → される. Résultat : される.","sujet":"Passif","rappel":"Groupe 1 : ligne あ + れる. Groupe 2 : る → られる. する → される, 来る → こられる.","base":"する","baseLecture":"する"},{"id":"pr-conjugaison-44","theme":"conjugaison","mot":"来られる","lecture":"こられる","sens":"forme passive de 来る (venir)","note":"来る est un verbe irrégulier : 来る se lit こられる (même forme que le potentiel). Résultat : 来られる.","sujet":"Passif","rappel":"Groupe 1 : ligne あ + れる. Groupe 2 : る → られる. する → される, 来る → こられる.","base":"来る","baseLecture":"くる"},{"id":"pr-conjugaison-45","theme":"conjugaison","mot":"書かせる","lecture":"かかせる","sens":"forme factitive (faire faire) de 書く (écrire)","note":"書く est du groupe 1 (finale く) : く passe à か (ligne あ), puis on ajoute せる. Résultat : 書かせる.","sujet":"Factitif (faire faire)","rappel":"Groupe 1 : ligne あ + せる. Groupe 2 : る → させる. する → させる, 来る → こさせる.","base":"書く","baseLecture":"かく"},{"id":"pr-conjugaison-46","theme":"conjugaison","mot":"食べさせる","lecture":"たべさせる","sens":"forme factitive (faire faire) de 食べる (manger)","note":"食べる est du groupe 2 : on enlève る, puis on ajoute させる. Résultat : 食べさせる.","sujet":"Factitif (faire faire)","rappel":"Groupe 1 : ligne あ + せる. Groupe 2 : る → させる. する → させる, 来る → こさせる.","base":"食べる","baseLecture":"たべる"},{"id":"pr-conjugaison-47","theme":"conjugaison","mot":"させる","lecture":"させる","sens":"forme factitive (faire faire) de する (faire)","note":"する est un verbe irrégulier : する → させる. Résultat : させる.","sujet":"Factitif (faire faire)","rappel":"Groupe 1 : ligne あ + せる. Groupe 2 : る → させる. する → させる, 来る → こさせる.","base":"する","baseLecture":"する"},{"id":"pr-conjugaison-48","theme":"conjugaison","mot":"来させる","lecture":"こさせる","sens":"forme factitive (faire faire) de 来る (venir)","note":"来る est un verbe irrégulier : 来る se lit こさせる. Résultat : 来させる.","sujet":"Factitif (faire faire)","rappel":"Groupe 1 : ligne あ + せる. Groupe 2 : る → させる. する → させる, 来る → こさせる.","base":"来る","baseLecture":"くる"},{"id":"pr-conjugaison-49","theme":"conjugaison","mot":"書かされる","lecture":"かかされる","sens":"factitif passif (être forcé de) de 書く (écrire)","note":"書く est du groupe 1 (finale く) : く passe à か (ligne あ), puis on ajoute される. Résultat : 書かされる.","sujet":"Factitif passif (être forcé de)","rappel":"Groupe 1 : ligne あ + される. Groupe 2 : る → させられる. する → させられる, 来る → こさせられる.","base":"書く","baseLecture":"かく"},{"id":"pr-conjugaison-50","theme":"conjugaison","mot":"食べさせられる","lecture":"たべさせられる","sens":"factitif passif (être forcé de) de 食べる (manger)","note":"食べる est du groupe 2 : on enlève る, puis on ajoute させられる. Résultat : 食べさせられる.","sujet":"Factitif passif (être forcé de)","rappel":"Groupe 1 : ligne あ + される. Groupe 2 : る → させられる. する → させられる, 来る → こさせられる.","base":"食べる","baseLecture":"たべる"},{"id":"pr-conjugaison-51","theme":"conjugaison","mot":"させられる","lecture":"させられる","sens":"factitif passif (être forcé de) de する (faire)","note":"する est un verbe irrégulier : する → させられる. Résultat : させられる.","sujet":"Factitif passif (être forcé de)","rappel":"Groupe 1 : ligne あ + される. Groupe 2 : る → させられる. する → させられる, 来る → こさせられる.","base":"する","baseLecture":"する"},{"id":"pr-conjugaison-52","theme":"conjugaison","mot":"来させられる","lecture":"こさせられる","sens":"factitif passif (être forcé de) de 来る (venir)","note":"来る est un verbe irrégulier : 来る se lit こさせられる. Résultat : 来させられる.","sujet":"Factitif passif (être forcé de)","rappel":"Groupe 1 : ligne あ + される. Groupe 2 : る → させられる. する → させられる, 来る → こさせられる.","base":"来る","baseLecture":"くる"},{"id":"pr-conjugaison-53","theme":"conjugaison","mot":"書きたい","lecture":"かきたい","sens":"forme du désir (たい) de 書く (écrire)","note":"書く est du groupe 1 (finale く) : く passe à き (ligne い), puis on ajoute たい. Résultat : 書きたい.","sujet":"Désir (たい)","rappel":"Groupe 1 : dernière syllabe en ligne い + たい. Groupe 2 : る → たい. する → したい, 来る → きたい.","base":"書く","baseLecture":"かく"},{"id":"pr-conjugaison-54","theme":"conjugaison","mot":"食べたい","lecture":"たべたい","sens":"forme du désir (たい) de 食べる (manger)","note":"食べる est du groupe 2 : on enlève る, puis on ajoute たい. Résultat : 食べたい.","sujet":"Désir (たい)","rappel":"Groupe 1 : dernière syllabe en ligne い + たい. Groupe 2 : る → たい. する → したい, 来る → きたい.","base":"食べる","baseLecture":"たべる"},{"id":"pr-conjugaison-55","theme":"conjugaison","mot":"したい","lecture":"したい","sens":"forme du désir (たい) de する (faire)","note":"する est un verbe irrégulier : する → し + たい. Résultat : したい.","sujet":"Désir (たい)","rappel":"Groupe 1 : dernière syllabe en ligne い + たい. Groupe 2 : る → たい. する → したい, 来る → きたい.","base":"する","baseLecture":"する"},{"id":"pr-conjugaison-56","theme":"conjugaison","mot":"来たい","lecture":"きたい","sens":"forme du désir (たい) de 来る (venir)","note":"来る est un verbe irrégulier : 来る se lit きたい. Résultat : 来たい.","sujet":"Désir (たい)","rappel":"Groupe 1 : dernière syllabe en ligne い + たい. Groupe 2 : る → たい. する → したい, 来る → きたい.","base":"来る","baseLecture":"くる"},{"id":"pr-expressions-te-01","theme":"expressions-te","mot":"〜てください","lecture":"〜てください","sens":"s'il vous plaît faites","sujet":"Demander, permettre, interdire","reponse":"sens","rappel":"Exemple : 窓を開けてください。(まどをあけてください) = Ouvrez la fenêtre, s'il vous plaît."},{"id":"pr-expressions-te-02","theme":"expressions-te","mot":"〜てもいい","lecture":"〜てもいい","sens":"on peut; vous pouvez (permission)","sujet":"Demander, permettre, interdire","reponse":"sens","rappel":"Exemple : ここで写真を撮ってもいいですか。(ここでしゃしんをとってもいいですか) = Puis-je prendre des photos ici ?"},{"id":"pr-expressions-te-03","theme":"expressions-te","mot":"〜てはいけない","lecture":"〜てはいけない","sens":"il ne faut pas (interdiction)","sujet":"Demander, permettre, interdire","reponse":"sens","rappel":"Exemple : ここで走ってはいけません。(ここではしってはいけません) = Il ne faut pas courir ici."},{"id":"pr-expressions-te-04","theme":"expressions-te","mot":"〜なくてもいい","lecture":"〜なくてもいい","sens":"il n'est pas nécessaire de","sujet":"Demander, permettre, interdire","reponse":"sens","rappel":"Exemple : 明日は来なくてもいいです。(あしたはこなくてもいいです) = Vous n'avez pas besoin de venir demain."},{"id":"pr-expressions-te-05","theme":"expressions-te","mot":"〜なくてはいけない","lecture":"〜なくてはいけない","sens":"il faut (obligation)","sujet":"Demander, permettre, interdire","reponse":"sens","rappel":"Exemple : 宿題をしなくてはいけません。(しゅくだいをしなくてはいけません) = Il faut faire ses devoirs."},{"id":"pr-expressions-te-06","theme":"expressions-te","mot":"〜てあげる","lecture":"〜てあげる","sens":"je fais quelque chose pour quelqu'un","sujet":"Donner, recevoir","reponse":"sens","rappel":"Exemple : 友達に本を貸してあげました。(ともだちにほんをかしてあげました) = J'ai prêté un livre à un ami."},{"id":"pr-expressions-te-07","theme":"expressions-te","mot":"〜てくれる","lecture":"〜てくれる","sens":"quelqu'un fait quelque chose pour moi","sujet":"Donner, recevoir","reponse":"sens","rappel":"Exemple : 友達が手伝ってくれました。(ともだちがてつだってくれました) = Un ami m'a aidé."},{"id":"pr-expressions-te-08","theme":"expressions-te","mot":"〜てもらう","lecture":"〜てもらう","sens":"je reçois une faveur; je me fais faire","sujet":"Donner, recevoir","reponse":"sens","rappel":"Exemple : 先生に教えてもらいました。(せんせいにおしえてもらいました) = Je me suis fait expliquer par le professeur."},{"id":"pr-expressions-te-09","theme":"expressions-te","mot":"〜てさしあげる","lecture":"〜てさしあげる","sens":"je fais quelque chose pour un supérieur (modeste)","sujet":"Donner, recevoir","reponse":"sens","rappel":"Exemple : 先生にかばんを持ってさしあげました。(せんせいにかばんをもってさしあげました) = J'ai porté le sac du professeur (humble)."},{"id":"pr-expressions-te-10","theme":"expressions-te","mot":"〜てくださる","lecture":"〜てくださる","sens":"un supérieur fait quelque chose pour moi","sujet":"Donner, recevoir","reponse":"sens","rappel":"Exemple : 先生が教えてくださいました。(せんせいがおしえてくださいました) = Le professeur m'a enseigné (poli)."},{"id":"pr-expressions-te-11","theme":"expressions-te","mot":"〜ていただく","lecture":"〜ていただく","sens":"je reçois une faveur d'un supérieur","sujet":"Donner, recevoir","reponse":"sens","rappel":"Exemple : 先生に教えていただきました。(せんせいにおしえていただきました) = Le professeur a eu la bonté de m'enseigner."},{"id":"pr-expressions-te-12","theme":"expressions-te","mot":"〜ている","lecture":"〜ている","sens":"en cours; état; habitude; résultat; expérience","sujet":"Aspect et modalité","reponse":"sens","rappel":"Exemple : 今、本を読んでいます。(いま、ほんをよんでいます) = Je suis en train de lire un livre."},{"id":"pr-expressions-te-13","theme":"expressions-te","mot":"〜てある","lecture":"〜てある","sens":"résultat d'une action faite exprès par quelqu'un","sujet":"Aspect et modalité","reponse":"sens","rappel":"Exemple : 窓が開けてあります。(まどがあけてあります) = La fenêtre est ouverte (quelqu'un l'a ouverte exprès)."},{"id":"pr-expressions-te-14","theme":"expressions-te","mot":"〜ておく","lecture":"〜ておく","sens":"faire à l'avance; en préparation","sujet":"Aspect et modalité","reponse":"sens","rappel":"Exemple : 旅行の前に切符を買っておきます。(りょこうのまえにきっぷをかっておきます) = J'achète les billets à l'avance."},{"id":"pr-expressions-te-15","theme":"expressions-te","mot":"〜てしまう","lecture":"〜てしまう","sens":"accomplissement complet; regret","sujet":"Aspect et modalité","reponse":"sens","rappel":"Exemple : 宿題を全部やってしまいました。(しゅくだいをぜんぶやってしまいました) = J'ai tout fini (ou : zut, c'est fait)."},{"id":"pr-expressions-te-16","theme":"expressions-te","mot":"〜てみる","lecture":"〜てみる","sens":"essayer","sujet":"Aspect et modalité","reponse":"sens","rappel":"Exemple : このラーメンを食べてみます。(このラーメンをたべてみます) = Je vais goûter ces ramen."},{"id":"pr-expressions-te-17","theme":"expressions-te","mot":"〜ていく","lecture":"〜ていく","sens":"s'éloigner de moi; continuer vers le futur","sujet":"Aspect et modalité","reponse":"sens","rappel":"Exemple : 学校まで歩いていきます。(がっこうまであるいていきます) = Je vais à l'école à pied."},{"id":"pr-expressions-te-18","theme":"expressions-te","mot":"〜てくる","lecture":"〜てくる","sens":"venir vers moi; commencer à se produire","sujet":"Aspect et modalité","reponse":"sens","rappel":"Exemple : 雨が降ってきました。(あめがふってきました) = Il s'est mis à pleuvoir."},{"id":"pr-expressions-te-19","theme":"expressions-te","mot":"〜ても","lecture":"〜ても","sens":"même si","sujet":"Concession, enchaînement","reponse":"sens","rappel":"Exemple : 雨が降っても行きます。(あめがふってもいきます) = J'irai même s'il pleut."},{"id":"pr-expressions-te-20","theme":"expressions-te","mot":"〜ては","lecture":"〜ては","sens":"si on fait alors; condition; répétition","sujet":"Concession, enchaînement","reponse":"sens","rappel":"Exemple : そんなに食べては体に悪いよ。(そんなにたべてはからだにわるいよ) = Si tu manges autant, c'est mauvais pour la santé."},{"id":"pr-expressions-te-21","theme":"expressions-te","mot":"〜て","lecture":"〜て","sens":"enchaîner des actions; donner une cause","sujet":"Concession, enchaînement","reponse":"sens","rappel":"Exemple : 朝起きて、顔を洗います。(あさおきて、かおをあらいます) = Je me lève, puis je me lave le visage."},{"id":"pr-expressions-te-22","theme":"expressions-te","mot":"〜ないで／〜なくて","lecture":"〜ないで／〜なくて","sens":"ne pas faire; cause négative","sujet":"Concession, enchaînement","reponse":"sens","rappel":"Exemple : 朝ごはんを食べないで行きました = je suis parti sans petit-déjeuner (ないで = manière) ; 宿題がわからなくて困りました = embêté de ne pas comprendre (なくて = cause)."},{"id":"pr-expressions-te-23","theme":"expressions-te","mot":"〜てから","lecture":"〜てから","sens":"après avoir fait","sujet":"Autres expressions","reponse":"sens","rappel":"Exemple : ご飯を食べてから勉強します。(ごはんをたべてからべんきょうします) = J'étudie après avoir mangé."},{"id":"pr-expressions-te-24","theme":"expressions-te","mot":"〜てほしい","lecture":"〜てほしい","sens":"je voudrais que quelqu'un fasse","sujet":"Autres expressions","reponse":"sens","rappel":"Exemple : 君に来てほしい。(きみにきてほしい) = Je voudrais que tu viennes."},{"id":"pr-gram1-01","theme":"gram1","mot":"東京は大阪___大きいです。","lecture":"より","sens":"Tokyo est plus grand qu'Osaka.","note":"Phrase complète : 東京は大阪より大きいです。","sujet":"Comparaison : より, のほうが, ほど","rappel":"A は B より adj : A est plus adj que B. B より A のほうが adj : idem, A mis en avant. A は B ほど adj ない : A n'est pas aussi adj que B.","cloze":true},{"id":"pr-gram1-02","theme":"gram1","mot":"電車より バス___安いです。","lecture":"のほうが","sens":"Le bus est moins cher que le train.","note":"Phrase complète : 電車より バスのほうが安いです。","sujet":"Comparaison : より, のほうが, ほど","rappel":"A は B より adj : A est plus adj que B. B より A のほうが adj : idem, A mis en avant. A は B ほど adj ない : A n'est pas aussi adj que B.","cloze":true},{"id":"pr-gram1-03","theme":"gram1","mot":"今日は昨日___寒くないです。","lecture":"ほど/より","sens":"Aujourd'hui, il ne fait pas aussi froid qu'hier.","note":"Phrase complète : 今日は昨日ほど寒くないです。","sujet":"Comparaison : より, のほうが, ほど","rappel":"A は B より adj : A est plus adj que B. B より A のほうが adj : idem, A mis en avant. A は B ほど adj ない : A n'est pas aussi adj que B.","cloze":true},{"id":"pr-gram1-04","theme":"gram1","mot":"サッカー___野球のほうが好きです。","lecture":"より","sens":"J'aime plus le baseball que le football.","note":"Phrase complète : サッカーより野球のほうが好きです。","sujet":"Comparaison : より, のほうが, ほど","rappel":"A は B より adj : A est plus adj que B. B より A のほうが adj : idem, A mis en avant. A は B ほど adj ない : A n'est pas aussi adj que B.","cloze":true},{"id":"pr-gram1-05","theme":"gram1","mot":"私は妹___上手に泳げません。","lecture":"ほど","sens":"Je ne nage pas aussi bien que ma petite sœur.","note":"Phrase complète : 私は妹ほど上手に泳げません。","sujet":"Comparaison : より, のほうが, ほど","rappel":"A は B より adj : A est plus adj que B. B より A のほうが adj : idem, A mis en avant. A は B ほど adj ない : A n'est pas aussi adj que B.","cloze":true},{"id":"pr-gram1-06","theme":"gram1","mot":"象___鼻が長いです。","lecture":"は","sens":"L'éléphant a un long nez.","note":"Phrase complète : 象は鼻が長いです。","sujet":"N1 は N2 が + adjectif","rappel":"N1 は N2 が adj : N1 est le thème, N2 la partie décrite. 象は鼻が長い : l'éléphant a un long nez (litt. : l'éléphant, le nez est long).","cloze":true},{"id":"pr-gram1-07","theme":"gram1","mot":"彼女は目___きれいです。","lecture":"が","sens":"Elle a de beaux yeux.","note":"Phrase complète : 彼女は目がきれいです。","sujet":"N1 は N2 が + adjectif","rappel":"N1 は N2 が adj : N1 est le thème, N2 la partie décrite. 象は鼻が長い : l'éléphant a un long nez (litt. : l'éléphant, le nez est long).","cloze":true},{"id":"pr-gram1-08","theme":"gram1","mot":"私は頭___痛いです。","lecture":"が","sens":"J'ai mal à la tête.","note":"Phrase complète : 私は頭が痛いです。","sujet":"N1 は N2 が + adjectif","rappel":"N1 は N2 が adj : N1 est le thème, N2 la partie décrite. 象は鼻が長い : l'éléphant a un long nez (litt. : l'éléphant, le nez est long).","cloze":true},{"id":"pr-gram1-09","theme":"gram1","mot":"日本は夏___暑いです。","lecture":"が","sens":"Au Japon, l'été est chaud.","note":"Phrase complète : 日本は夏が暑いです。","sujet":"N1 は N2 が + adjectif","rappel":"N1 は N2 が adj : N1 est le thème, N2 la partie décrite. 象は鼻が長い : l'éléphant a un long nez (litt. : l'éléphant, le nez est long).","cloze":true},{"id":"pr-gram1-10","theme":"gram1","mot":"田中さんは髪___長いです。","lecture":"が","sens":"M. Tanaka a les cheveux longs.","note":"Phrase complète : 田中さんは髪が長いです。","sujet":"N1 は N2 が + adjectif","rappel":"N1 は N2 が adj : N1 est le thème, N2 la partie décrite. 象は鼻が長い : l'éléphant a un long nez (litt. : l'éléphant, le nez est long).","cloze":true},{"id":"pr-gram1-11","theme":"gram1","mot":"この部屋は___広くありません。","lecture":"あまり/あんまり","sens":"Cette pièce n'est pas très grande.","note":"Phrase complète : この部屋はあまり広くありません。","sujet":"Adjectifs en い et な, adverbes de degré","rappel":"い-adj : い → く (くない, くなる). な-adj : な → に (になる). Adverbes : とても (très), あまり + négation (pas très), ゆっくり (lentement), たくさん (beaucoup).","cloze":true},{"id":"pr-gram1-12","theme":"gram1","mot":"町が静か___なりました。","lecture":"に","sens":"La ville est devenue calme.","note":"Phrase complète : 町が静かになりました。","sujet":"Adjectifs en い et な, adverbes de degré","rappel":"い-adj : い → く (くない, くなる). な-adj : な → に (になる). Adverbes : とても (très), あまり + négation (pas très), ゆっくり (lentement), たくさん (beaucoup).","cloze":true},{"id":"pr-gram1-13","theme":"gram1","mot":"空が___なりました。","lecture":"くらく","sens":"Le ciel est devenu sombre (暗い).","note":"Phrase complète : 空がくらくなりました。","sujet":"Adjectifs en い et な, adverbes de degré","rappel":"い-adj : い → く (くない, くなる). な-adj : な → に (になる). Adverbes : とても (très), あまり + négation (pas très), ゆっくり (lentement), たくさん (beaucoup).","cloze":true},{"id":"pr-gram1-14","theme":"gram1","mot":"先生は___話します。","lecture":"ゆっくり","sens":"Le professeur parle lentement.","note":"Phrase complète : 先生はゆっくり話します。","sujet":"Adjectifs en い et な, adverbes de degré","rappel":"い-adj : い → く (くない, くなる). な-adj : な → に (になる). Adverbes : とても (très), あまり + négation (pas très), ゆっくり (lentement), たくさん (beaucoup).","cloze":true},{"id":"pr-gram1-15","theme":"gram1","mot":"このラーメンは___ありません。","lecture":"おいしく","sens":"Ces ramen ne sont pas bons (おいしい).","note":"Phrase complète : このラーメンはおいしくありません。","sujet":"Adjectifs en い et な, adverbes de degré","rappel":"い-adj : い → く (くない, くなる). な-adj : な → に (になる). Adverbes : とても (très), あまり + négation (pas très), ゆっくり (lentement), たくさん (beaucoup).","cloze":true},{"id":"pr-gram1-16","theme":"gram1","mot":"これは私___買った本です。","lecture":"が/の","sens":"C'est le livre que j'ai acheté.","note":"Phrase complète : これは私が買った本です。","sujet":"Proposition déterminante (relative)","rappel":"Dans une proposition qui qualifie un nom, le verbe est en forme neutre et le sujet prend が (ou の) : 私が買った本. な-adj + な : 好きな料理.","cloze":true},{"id":"pr-gram1-17","theme":"gram1","mot":"友達___住んでいる町は静かです。","lecture":"が/の","sens":"La ville où habite mon ami est calme.","note":"Phrase complète : 友達が住んでいる町は静かです。","sujet":"Proposition déterminante (relative)","rappel":"Dans une proposition qui qualifie un nom, le verbe est en forme neutre et le sujet prend が (ou の) : 私が買った本. な-adj + な : 好きな料理.","cloze":true},{"id":"pr-gram1-18","theme":"gram1","mot":"昨日会った人___先生です。","lecture":"は/が","sens":"La personne que j'ai rencontrée hier est professeur(e).","note":"Phrase complète : 昨日会った人は先生です。","sujet":"Proposition déterminante (relative)","rappel":"Dans une proposition qui qualifie un nom, le verbe est en forme neutre et le sujet prend が (ou の) : 私が買った本. な-adj + な : 好きな料理.","cloze":true},{"id":"pr-gram1-19","theme":"gram1","mot":"私が好き___料理はカレーです。","lecture":"な","sens":"Le plat que j'aime est le curry.","note":"Phrase complète : 私が好きな料理はカレーです。","sujet":"Proposition déterminante (relative)","rappel":"Dans une proposition qui qualifie un nom, le verbe est en forme neutre et le sujet prend が (ou の) : 私が買った本. な-adj + な : 好きな料理.","cloze":true},{"id":"pr-gram1-20","theme":"gram1","mot":"母が作っ___ケーキはおいしいです。","lecture":"た","sens":"Le gâteau que ma mère a fait est bon.","note":"Phrase complète : 母が作ったケーキはおいしいです。","sujet":"Proposition déterminante (relative)","rappel":"Dans une proposition qui qualifie un nom, le verbe est en forme neutre et le sujet prend が (ou の) : 私が買った本. な-adj + な : 好きな料理.","cloze":true},{"id":"pr-gram1-21","theme":"gram1","mot":"日本に行く___、パスポートが要ります。","lecture":"とき","sens":"Quand on va au Japon, il faut un passeport.","note":"Phrase complète : 日本に行くとき、パスポートが要ります。","sujet":"Noms formels : とき, 場合","rappel":"とき : moment (quand). 場合 : cas, éventualité (dans le cas où). Devant : verbe ou い-adj en forme neutre, な-adj + な, nom + の.","cloze":true},{"id":"pr-gram1-22","theme":"gram1","mot":"子どもの___、よく川で遊びました。","lecture":"とき","sens":"Quand j'étais enfant, je jouais souvent à la rivière.","note":"Phrase complète : 子どものとき、よく川で遊びました。","sujet":"Noms formels : とき, 場合","rappel":"とき : moment (quand). 場合 : cas, éventualité (dans le cas où). Devant : verbe ou い-adj en forme neutre, な-adj + な, nom + の.","cloze":true},{"id":"pr-gram1-23","theme":"gram1","mot":"雨の___は、行きません。","lecture":"ばあい/とき","sens":"S'il pleut, je n'y vais pas.","note":"Phrase complète : 雨のばあいは、行きません。","sujet":"Noms formels : とき, 場合","rappel":"とき : moment (quand). 場合 : cas, éventualité (dans le cas où). Devant : verbe ou い-adj en forme neutre, な-adj + な, nom + の.","cloze":true},{"id":"pr-gram1-24","theme":"gram1","mot":"疲れた___、早く寝ます。","lecture":"とき","sens":"Quand je suis fatigué(e), je me couche tôt.","note":"Phrase complète : 疲れたとき、早く寝ます。","sujet":"Noms formels : とき, 場合","rappel":"とき : moment (quand). 場合 : cas, éventualité (dans le cas où). Devant : verbe ou い-adj en forme neutre, な-adj + な, nom + の.","cloze":true},{"id":"pr-gram1-25","theme":"gram1","mot":"遅れる___は、連絡してください。","lecture":"ばあい/とき","sens":"Si vous êtes en retard, prévenez-moi.","note":"Phrase complète : 遅れるばあいは、連絡してください。","sujet":"Noms formels : とき, 場合","rappel":"とき : moment (quand). 場合 : cas, éventualité (dans le cas où). Devant : verbe ou い-adj en forme neutre, な-adj + な, nom + の.","cloze":true},{"id":"pr-gram1-26","theme":"gram1","mot":"寝る___に、歯をみがきます。","lecture":"まえ","sens":"Je me brosse les dents avant de dormir.","note":"Phrase complète : 寝るまえに、歯をみがきます。","sujet":"まえ et あと","rappel":"まえ(に) : avant. Verbe dictionnaire + 前に ; durée + 前に = il y a. あと(で) : après. Verbe forme た + あとで ; nom + の後で.","cloze":true},{"id":"pr-gram1-27","theme":"gram1","mot":"ご飯を食べた___で、散歩します。","lecture":"あと","sens":"Je me promène après avoir mangé.","note":"Phrase complète : ご飯を食べたあとで、散歩します。","sujet":"まえ et あと","rappel":"まえ(に) : avant. Verbe dictionnaire + 前に ; durée + 前に = il y a. あと(で) : après. Verbe forme た + あとで ; nom + の後で.","cloze":true},{"id":"pr-gram1-28","theme":"gram1","mot":"三年___に、日本へ来ました。","lecture":"まえ","sens":"Je suis venu au Japon il y a trois ans.","note":"Phrase complète : 三年まえに、日本へ来ました。","sujet":"まえ et あと","rappel":"まえ(に) : avant. Verbe dictionnaire + 前に ; durée + 前に = il y a. あと(で) : après. Verbe forme た + あとで ; nom + の後で.","cloze":true},{"id":"pr-gram1-29","theme":"gram1","mot":"授業の___、図書館に行きます。","lecture":"あとで/あと","sens":"Après le cours, je vais à la bibliothèque.","note":"Phrase complète : 授業のあとで、図書館に行きます。","sujet":"まえ et あと","rappel":"まえ(に) : avant. Verbe dictionnaire + 前に ; durée + 前に = il y a. あと(で) : après. Verbe forme た + あとで ; nom + の後で.","cloze":true},{"id":"pr-gram1-30","theme":"gram1","mot":"出かける___に、窓を閉めました。","lecture":"まえ","sens":"J'ai fermé la fenêtre avant de sortir.","note":"Phrase complète : 出かけるまえに、窓を閉めました。","sujet":"まえ et あと","rappel":"まえ(に) : avant. Verbe dictionnaire + 前に ; durée + 前に = il y a. あと(で) : après. Verbe forme た + あとで ; nom + の後で.","cloze":true},{"id":"pr-gram1-31","theme":"gram1","mot":"彼が来る___わかりません。","lecture":"かどうか","sens":"Je ne sais pas s'il viendra.","note":"Phrase complète : 彼が来るかどうかわかりません。","sujet":"かどうか, mot interrogatif + か","rappel":"かどうか : si… ou non (question oui/non intégrée). Mot interrogatif + か : question intégrée (何を食べたいか). Verbe en forme neutre devant.","cloze":true},{"id":"pr-gram1-32","theme":"gram1","mot":"明日は雨が降る___知っていますか。","lecture":"かどうか","sens":"Savez-vous s'il pleuvra demain ?","note":"Phrase complète : 明日は雨が降るかどうか知っていますか。","sujet":"かどうか, mot interrogatif + か","rappel":"かどうか : si… ou non (question oui/non intégrée). Mot interrogatif + か : question intégrée (何を食べたいか). Verbe en forme neutre devant.","cloze":true},{"id":"pr-gram1-33","theme":"gram1","mot":"彼が何を食べたい___聞きました。","lecture":"か","sens":"J'ai demandé ce qu'il voulait manger.","note":"Phrase complète : 彼が何を食べたいか聞きました。","sujet":"かどうか, mot interrogatif + か","rappel":"かどうか : si… ou non (question oui/non intégrée). Mot interrogatif + か : question intégrée (何を食べたいか). Verbe en forme neutre devant.","cloze":true},{"id":"pr-gram1-34","theme":"gram1","mot":"駅がどこにある___教えてください。","lecture":"か","sens":"Dites-moi où se trouve la gare.","note":"Phrase complète : 駅がどこにあるか教えてください。","sujet":"かどうか, mot interrogatif + か","rappel":"かどうか : si… ou non (question oui/non intégrée). Mot interrogatif + か : question intégrée (何を食べたいか). Verbe en forme neutre devant.","cloze":true},{"id":"pr-gram1-35","theme":"gram1","mot":"このカレーが辛い___、食べてみます。","lecture":"かどうか","sens":"Je vais goûter pour voir si ce curry est épicé.","note":"Phrase complète : このカレーが辛いかどうか、食べてみます。","sujet":"かどうか, mot interrogatif + か","rappel":"かどうか : si… ou non (question oui/non intégrée). Mot interrogatif + か : question intégrée (何を食べたいか). Verbe en forme neutre devant.","cloze":true},{"id":"pr-gram1-36","theme":"gram1","mot":"私が買った___このかばんです。","lecture":"のは","sens":"Ce que j'ai acheté, c'est ce sac.","note":"Phrase complète : 私が買ったのはこのかばんです。","sujet":"Mise en relief : のは…です / からです","rappel":"のは X です : mise en relief de X. のは ～からです : c'est parce que… Forme neutre + のは ; な-adj et nom + だから.","cloze":true},{"id":"pr-gram1-37","theme":"gram1","mot":"遅れた___、電車が止まったからです。","lecture":"のは","sens":"Si je suis en retard, c'est parce que le train s'est arrêté.","note":"Phrase complète : 遅れたのは、電車が止まったからです。","sujet":"Mise en relief : のは…です / からです","rappel":"のは X です : mise en relief de X. のは ～からです : c'est parce que… Forme neutre + のは ; な-adj et nom + だから.","cloze":true},{"id":"pr-gram1-38","theme":"gram1","mot":"彼が好きな___スポーツです。","lecture":"のは","sens":"Ce qu'il aime, c'est le sport.","note":"Phrase complète : 彼が好きなのはスポーツです。","sujet":"Mise en relief : のは…です / からです","rappel":"のは X です : mise en relief de X. のは ～からです : c'est parce que… Forme neutre + のは ; な-adj et nom + だから.","cloze":true},{"id":"pr-gram1-39","theme":"gram1","mot":"学校を休んだのは、熱が___です。","lecture":"あったから","sens":"J'ai été absent de l'école parce que j'avais de la fièvre.","note":"Phrase complète : 学校を休んだのは、熱があったからです。","sujet":"Mise en relief : のは…です / からです","rappel":"のは X です : mise en relief de X. のは ～からです : c'est parce que… Forme neutre + のは ; な-adj et nom + だから.","cloze":true},{"id":"pr-gram1-40","theme":"gram1","mot":"この町に引っ越したのは、静か___です。","lecture":"だから","sens":"J'ai emménagé dans cette ville parce qu'elle est calme.","note":"Phrase complète : この町に引っ越したのは、静かだからです。","sujet":"Mise en relief : のは…です / からです","rappel":"のは X です : mise en relief de X. のは ～からです : c'est parce que… Forme neutre + のは ; な-adj et nom + だから.","cloze":true},{"id":"pr-gram1-41","theme":"gram1","mot":"泳ぐ___が好きです。","lecture":"の/こと","sens":"J'aime nager.","note":"Phrase complète : 泳ぐのが好きです。","sujet":"Nominalisation : の ou こと","rappel":"Forme neutre + の ou こと transforme un verbe en nom. の : perception, goûts (泳ぐのが好き). こと : définitions (趣味は…ことです), ことができる, ことがある.","cloze":true},{"id":"pr-gram1-42","theme":"gram1","mot":"趣味は写真を撮る___です。","lecture":"こと","sens":"Mon passe-temps est de prendre des photos.","note":"Phrase complète : 趣味は写真を撮ることです。","sujet":"Nominalisation : の ou こと","rappel":"Forme neutre + の ou こと transforme un verbe en nom. の : perception, goûts (泳ぐのが好き). こと : définitions (趣味は…ことです), ことができる, ことがある.","cloze":true},{"id":"pr-gram1-43","theme":"gram1","mot":"私は歌う___が下手です。","lecture":"の/こと","sens":"Je ne suis pas doué(e) pour chanter.","note":"Phrase complète : 私は歌うのが下手です。","sujet":"Nominalisation : の ou こと","rappel":"Forme neutre + の ou こと transforme un verbe en nom. の : perception, goûts (泳ぐのが好き). こと : définitions (趣味は…ことです), ことができる, ことがある.","cloze":true},{"id":"pr-gram1-44","theme":"gram1","mot":"毎日運動する___が大切です。","lecture":"こと/の","sens":"Faire du sport tous les jours est important.","note":"Phrase complète : 毎日運動することが大切です。","sujet":"Nominalisation : の ou こと","rappel":"Forme neutre + の ou こと transforme un verbe en nom. の : perception, goûts (泳ぐのが好き). こと : définitions (趣味は…ことです), ことができる, ことがある.","cloze":true},{"id":"pr-gram1-45","theme":"gram1","mot":"彼が来た___に気がつきませんでした。","lecture":"の","sens":"Je n'ai pas remarqué qu'il était venu.","note":"Phrase complète : 彼が来たのに気がつきませんでした。","sujet":"Nominalisation : の ou こと","rappel":"Forme neutre + の ou こと transforme un verbe en nom. の : perception, goûts (泳ぐのが好き). こと : définitions (趣味は…ことです), ことができる, ことがある.","cloze":true},{"id":"pr-gram2-01","theme":"gram2","mot":"雨___ので、行きません。","lecture":"な","sens":"Comme il pleut, je n'y vais pas.","note":"Phrase complète : 雨なので、行きません。","sujet":"Style neutre : だ／な／の devant chaque élément","rappel":"Devant ので : verbe ou い-adj neutre ; な-adj et nom + な. Devant と言う / と思う : forme neutre (だ avec nom et な-adj). Nom の nom : の relie deux noms.","cloze":true},{"id":"pr-gram2-02","theme":"gram2","mot":"静か___ので、よく眠れます。","lecture":"な","sens":"Comme c'est calme, je dors bien.","note":"Phrase complète : 静かなので、よく眠れます。","sujet":"Style neutre : だ／な／の devant chaque élément","rappel":"Devant ので : verbe ou い-adj neutre ; な-adj et nom + な. Devant と言う / と思う : forme neutre (だ avec nom et な-adj). Nom の nom : の relie deux noms.","cloze":true},{"id":"pr-gram2-03","theme":"gram2","mot":"学生___ので、お金がありません。","lecture":"な","sens":"Comme je suis étudiant(e), je n'ai pas d'argent.","note":"Phrase complète : 学生なので、お金がありません。","sujet":"Style neutre : だ／な／の devant chaque élément","rappel":"Devant ので : verbe ou い-adj neutre ; な-adj et nom + な. Devant と言う / と思う : forme neutre (だ avec nom et な-adj). Nom の nom : の relie deux noms.","cloze":true},{"id":"pr-gram2-04","theme":"gram2","mot":"彼は元気___と言いました。","lecture":"だ","sens":"Il a dit qu'il allait bien.","note":"Phrase complète : 彼は元気だと言いました。","sujet":"Style neutre : だ／な／の devant chaque élément","rappel":"Devant ので : verbe ou い-adj neutre ; な-adj et nom + な. Devant と言う / と思う : forme neutre (だ avec nom et な-adj). Nom の nom : の relie deux noms.","cloze":true},{"id":"pr-gram2-05","theme":"gram2","mot":"休み___日は、家にいます。","lecture":"の","sens":"Les jours de congé, je reste à la maison.","note":"Phrase complète : 休みの日は、家にいます。","sujet":"Style neutre : だ／な／の devant chaque élément","rappel":"Devant ので : verbe ou い-adj neutre ; な-adj et nom + な. Devant と言う / と思う : forme neutre (だ avec nom et な-adj). Nom の nom : の relie deux noms.","cloze":true},{"id":"pr-gram2-06","theme":"gram2","mot":"先生は「明日テストがあります」___言いました。","lecture":"と","sens":"Le professeur a dit : « Il y a un test demain ».","note":"Phrase complète : 先生は「明日テストがあります」と言いました。","sujet":"Citer avec と, でしょう, のです","rappel":"と cite une phrase (と言う, と思う). でしょう : probablement. のです / んです : explication ou demande d'explication ; forme neutre + んです (nom et な-adj : なんです).","cloze":true},{"id":"pr-gram2-07","theme":"gram2","mot":"彼は来ない___思います。","lecture":"と","sens":"Je pense qu'il ne viendra pas.","note":"Phrase complète : 彼は来ないと思います。","sujet":"Citer avec と, でしょう, のです","rappel":"と cite une phrase (と言う, と思う). でしょう : probablement. のです / んです : explication ou demande d'explication ; forme neutre + んです (nom et な-adj : なんです).","cloze":true},{"id":"pr-gram2-08","theme":"gram2","mot":"明日は雨が降る___。","lecture":"でしょう/だろう","sens":"Il va probablement pleuvoir demain.","note":"Phrase complète : 明日は雨が降るでしょう。","sujet":"Citer avec と, でしょう, のです","rappel":"と cite une phrase (と言う, と思う). でしょう : probablement. のです / んです : explication ou demande d'explication ; forme neutre + んです (nom et な-adj : なんです).","cloze":true},{"id":"pr-gram2-09","theme":"gram2","mot":"どうして遅れた___ですか。","lecture":"ん/の","sens":"Pourquoi êtes-vous en retard ?","note":"Phrase complète : どうして遅れたんですか。","sujet":"Citer avec と, でしょう, のです","rappel":"と cite une phrase (と言う, と思う). でしょう : probablement. のです / んです : explication ou demande d'explication ; forme neutre + んです (nom et な-adj : なんです).","cloze":true},{"id":"pr-gram2-10","theme":"gram2","mot":"頭が痛い___です。","lecture":"ん/の","sens":"C'est que j'ai mal à la tête.","note":"Phrase complète : 頭が痛いんです。","sujet":"Citer avec と, でしょう, のです","rappel":"と cite une phrase (と言う, と思う). でしょう : probablement. のです / んです : explication ou demande d'explication ; forme neutre + んです (nom et な-adj : なんです).","cloze":true},{"id":"pr-gram2-11","theme":"gram2","mot":"窓から海___見えます。","lecture":"が","sens":"On voit la mer depuis la fenêtre.","note":"Phrase complète : 窓から海が見えます。","sujet":"Perception : 見える, 聞こえる, しか, がする","rappel":"見える / 聞こえる : on voit / on entend (sans effort), le sujet prend が. しか + négation : seulement, rien que. N が する : odeur, goût, bruit, sensation.","cloze":true},{"id":"pr-gram2-12","theme":"gram2","mot":"隣の部屋から音楽___聞こえます。","lecture":"が","sens":"On entend de la musique depuis la pièce d'à côté.","note":"Phrase complète : 隣の部屋から音楽が聞こえます。","sujet":"Perception : 見える, 聞こえる, しか, がする","rappel":"見える / 聞こえる : on voit / on entend (sans effort), le sujet prend が. しか + négation : seulement, rien que. N が する : odeur, goût, bruit, sensation.","cloze":true},{"id":"pr-gram2-13","theme":"gram2","mot":"冷蔵庫に牛乳___ありません。","lecture":"しか","sens":"Il n'y a que du lait dans le réfrigérateur.","note":"Phrase complète : 冷蔵庫に牛乳しかありません。","sujet":"Perception : 見える, 聞こえる, しか, がする","rappel":"見える / 聞こえる : on voit / on entend (sans effort), le sujet prend が. しか + négation : seulement, rien que. N が する : odeur, goût, bruit, sensation.","cloze":true},{"id":"pr-gram2-14","theme":"gram2","mot":"何かいいにおい___します。","lecture":"が","sens":"Ça sent bon.","note":"Phrase complète : 何かいいにおいがします。","sujet":"Perception : 見える, 聞こえる, しか, がする","rappel":"見える / 聞こえる : on voit / on entend (sans effort), le sujet prend が. しか + négation : seulement, rien que. N が する : odeur, goût, bruit, sensation.","cloze":true},{"id":"pr-gram2-15","theme":"gram2","mot":"今日は五百円___持っていません。","lecture":"しか","sens":"Aujourd'hui, je n'ai que 500 yens sur moi.","note":"Phrase complète : 今日は五百円しか持っていません。","sujet":"Perception : 見える, 聞こえる, しか, がする","rappel":"見える / 聞こえる : on voit / on entend (sans effort), le sujet prend が. しか + négation : seulement, rien que. N が する : odeur, goût, bruit, sensation.","cloze":true},{"id":"pr-gram2-16","theme":"gram2","mot":"ドア___開けました。","lecture":"を","sens":"J'ai ouvert la porte.","note":"Phrase complète : ドアを開けました。","sujet":"Transitif / intransitif (を ou が)","rappel":"Transitif : を (j'ouvre la porte, ドアを開ける). Intransitif : が (la porte s'ouvre, ドアが開く). État résultant : intransitif + ている (閉まっている).","cloze":true},{"id":"pr-gram2-17","theme":"gram2","mot":"ドア___開きました。","lecture":"が","sens":"La porte s'est ouverte.","note":"Phrase complète : ドアが開きました。","sujet":"Transitif / intransitif (を ou が)","rappel":"Transitif : を (j'ouvre la porte, ドアを開ける). Intransitif : が (la porte s'ouvre, ドアが開く). État résultant : intransitif + ている (閉まっている).","cloze":true},{"id":"pr-gram2-18","theme":"gram2","mot":"電気___ついています。","lecture":"が","sens":"La lumière est allumée.","note":"Phrase complète : 電気がついています。","sujet":"Transitif / intransitif (を ou が)","rappel":"Transitif : を (j'ouvre la porte, ドアを開ける). Intransitif : が (la porte s'ouvre, ドアが開く). État résultant : intransitif + ている (閉まっている).","cloze":true},{"id":"pr-gram2-19","theme":"gram2","mot":"電気___つけます。","lecture":"を","sens":"J'allume la lumière.","note":"Phrase complète : 電気をつけます。","sujet":"Transitif / intransitif (を ou が)","rappel":"Transitif : を (j'ouvre la porte, ドアを開ける). Intransitif : が (la porte s'ouvre, ドアが開く). État résultant : intransitif + ている (閉まっている).","cloze":true},{"id":"pr-gram2-20","theme":"gram2","mot":"窓が___います。","lecture":"しまって","sens":"La fenêtre est fermée (閉まる).","note":"Phrase complète : 窓がしまっています。","sujet":"Transitif / intransitif (を ou が)","rappel":"Transitif : を (j'ouvre la porte, ドアを開ける). Intransitif : が (la porte s'ouvre, ドアが開く). État résultant : intransitif + ている (閉まっている).","cloze":true},{"id":"pr-gram2-21","theme":"gram2","mot":"私は友達に本を___。","lecture":"あげました/あげた/あげます","sens":"J'ai donné un livre à un ami.","note":"Phrase complète : 私は友達に本をあげました。","sujet":"Donner et recevoir, niveaux de politesse","rappel":"あげる : je donne ; くれる : on me donne ; もらう : je reçois. Politesse : くださる (un supérieur me donne), いただく (je reçois d'un supérieur), さしあげる (je donne à un supérieur).","cloze":true},{"id":"pr-gram2-22","theme":"gram2","mot":"友達が私に本を___。","lecture":"くれました/くれた/くれます","sens":"Un ami m'a donné un livre.","note":"Phrase complète : 友達が私に本をくれました。","sujet":"Donner et recevoir, niveaux de politesse","rappel":"あげる : je donne ; くれる : on me donne ; もらう : je reçois. Politesse : くださる (un supérieur me donne), いただく (je reçois d'un supérieur), さしあげる (je donne à un supérieur).","cloze":true},{"id":"pr-gram2-23","theme":"gram2","mot":"私は友達に本を___。","lecture":"もらいました/もらった/もらいます","sens":"J'ai reçu un livre d'un ami.","note":"Phrase complète : 私は友達に本をもらいました。","sujet":"Donner et recevoir, niveaux de politesse","rappel":"あげる : je donne ; くれる : on me donne ; もらう : je reçois. Politesse : くださる (un supérieur me donne), いただく (je reçois d'un supérieur), さしあげる (je donne à un supérieur).","cloze":true},{"id":"pr-gram2-24","theme":"gram2","mot":"先生が私にペンを___。","lecture":"くださいました/くださった/くださる","sens":"Le professeur m'a donné un stylo (poli).","note":"Phrase complète : 先生が私にペンをくださいました。","sujet":"Donner et recevoir, niveaux de politesse","rappel":"あげる : je donne ; くれる : on me donne ; もらう : je reçois. Politesse : くださる (un supérieur me donne), いただく (je reçois d'un supérieur), さしあげる (je donne à un supérieur).","cloze":true},{"id":"pr-gram2-25","theme":"gram2","mot":"私は先生に本を___。","lecture":"いただきました/いただいた/いただく","sens":"J'ai reçu un livre du professeur (poli).","note":"Phrase complète : 私は先生に本をいただきました。","sujet":"Donner et recevoir, niveaux de politesse","rappel":"あげる : je donne ; くれる : on me donne ; もらう : je reçois. Politesse : くださる (un supérieur me donne), いただく (je reçois d'un supérieur), さしあげる (je donne à un supérieur).","cloze":true},{"id":"pr-gram2-26","theme":"gram2","mot":"母は妹にお菓子を___。","lecture":"あげました/あげた/あげます","sens":"Ma mère a donné des gâteaux à ma petite sœur.","note":"Phrase complète : 母は妹にお菓子をあげました。","sujet":"Donner et recevoir, niveaux de politesse","rappel":"あげる : je donne ; くれる : on me donne ; もらう : je reçois. Politesse : くださる (un supérieur me donne), いただく (je reçois d'un supérieur), さしあげる (je donne à un supérieur).","cloze":true},{"id":"pr-gram2-27","theme":"gram2","mot":"安けれ___、買います。","lecture":"ば","sens":"Si c'est bon marché, je l'achèterai.","note":"Phrase complète : 安ければ、買います。","sujet":"Conditions : たら, ば, と, なら","rappel":"たら : si / une fois que (forme た + ら). ば : condition (→ えば). と : conséquence automatique. なら : si c'est le cas (sujet déjà évoqué).","cloze":true},{"id":"pr-gram2-28","theme":"gram2","mot":"ボタンを押す___、ドアが開きます。","lecture":"と/なら","sens":"Si on appuie sur le bouton, la porte s'ouvre.","note":"Phrase complète : ボタンを押すと、ドアが開きます。","sujet":"Conditions : たら, ば, と, なら","rappel":"たら : si / une fois que (forme た + ら). ば : condition (→ えば). と : conséquence automatique. なら : si c'est le cas (sujet déjà évoqué).","cloze":true},{"id":"pr-gram2-29","theme":"gram2","mot":"京都に行く___、金閣寺がおすすめです。","lecture":"なら","sens":"Si tu vas à Kyoto, je te recommande le Kinkaku-ji.","note":"Phrase complète : 京都に行くなら、金閣寺がおすすめです。","sujet":"Conditions : たら, ば, と, なら","rappel":"たら : si / une fois que (forme た + ら). ば : condition (→ えば). と : conséquence automatique. なら : si c'est le cas (sujet déjà évoqué).","cloze":true},{"id":"pr-gram2-30","theme":"gram2","mot":"宿題が終わっ___、遊びに行きます。","lecture":"たら","sens":"Quand j'aurai fini mes devoirs, j'irai jouer.","note":"Phrase complète : 宿題が終わったら、遊びに行きます。","sujet":"Conditions : たら, ば, と, なら","rappel":"たら : si / une fois que (forme た + ら). ば : condition (→ えば). と : conséquence automatique. なら : si c'est le cas (sujet déjà évoqué).","cloze":true},{"id":"pr-gram2-31","theme":"gram2","mot":"お金が___ば、旅行に行きたいです。","lecture":"あれ","sens":"Si j'avais de l'argent, je voudrais partir en voyage.","note":"Phrase complète : お金があれば、旅行に行きたいです。","sujet":"Conditions : たら, ば, と, なら","rappel":"たら : si / une fois que (forme た + ら). ば : condition (→ えば). と : conséquence automatique. なら : si c'est le cas (sujet déjà évoqué).","cloze":true},{"id":"pr-gram2-32","theme":"gram2","mot":"雨が降っ___、行きます。","lecture":"ても","sens":"Même s'il pleut, j'y vais.","note":"Phrase complète : 雨が降っても、行きます。","sujet":"Concession et argument : ても, のに, し","rappel":"ても : même si. のに : bien que / pourtant (regret, surprise). し : énumère des raisons (… et en plus …).","cloze":true},{"id":"pr-gram2-33","theme":"gram2","mot":"薬を飲んだ___、まだ熱があります。","lecture":"のに","sens":"Bien que j'aie pris des médicaments, j'ai encore de la fièvre.","note":"Phrase complète : 薬を飲んだのに、まだ熱があります。","sujet":"Concession et argument : ても, のに, し","rappel":"ても : même si. のに : bien que / pourtant (regret, surprise). し : énumère des raisons (… et en plus …).","cloze":true},{"id":"pr-gram2-34","theme":"gram2","mot":"安い___、おいしいし、この店が好きです。","lecture":"し","sens":"C'est bon marché, et en plus c'est bon : j'aime ce restaurant.","note":"Phrase complète : 安いし、おいしいし、この店が好きです。","sujet":"Concession et argument : ても, のに, し","rappel":"ても : même si. のに : bien que / pourtant (regret, surprise). し : énumère des raisons (… et en plus …).","cloze":true},{"id":"pr-gram2-35","theme":"gram2","mot":"高く___、買います。","lecture":"ても","sens":"Même si c'est cher, je l'achèterai.","note":"Phrase complète : 高くても、買います。","sujet":"Concession et argument : ても, のに, し","rappel":"ても : même si. のに : bien que / pourtant (regret, surprise). し : énumère des raisons (… et en plus …).","cloze":true},{"id":"pr-gram2-36","theme":"gram2","mot":"勉強した___、テストに落ちました。","lecture":"のに","sens":"J'ai pourtant étudié, mais j'ai échoué au test.","note":"Phrase complète : 勉強したのに、テストに落ちました。","sujet":"Concession et argument : ても, のに, し","rappel":"ても : même si. のに : bien que / pourtant (regret, surprise). し : énumère des raisons (… et en plus …).","cloze":true},{"id":"pr-gram3-01","theme":"gram3","mot":"来年、日本へ行く___です。","lecture":"つもり","sens":"L'année prochaine, j'ai l'intention d'aller au Japon.","note":"Phrase complète : 来年、日本へ行くつもりです。","sujet":"Intention : つもり","rappel":"つもり : avoir l'intention. Verbe dictionnaire ou ない + つもり ; つもりはない : pas l'intention. Verbe en た + つもり : croire avoir fait.","cloze":true},{"id":"pr-gram3-02","theme":"gram3","mot":"今日は何も食べ___つもりです。","lecture":"ない","sens":"Aujourd'hui, je n'ai l'intention de rien manger.","note":"Phrase complète : 今日は何も食べないつもりです。","sujet":"Intention : つもり","rappel":"つもり : avoir l'intention. Verbe dictionnaire ou ない + つもり ; つもりはない : pas l'intention. Verbe en た + つもり : croire avoir fait.","cloze":true},{"id":"pr-gram3-03","theme":"gram3","mot":"結婚するつもり___ありません。","lecture":"は","sens":"Je n'ai pas l'intention de me marier.","note":"Phrase complète : 結婚するつもりはありません。","sujet":"Intention : つもり","rappel":"つもり : avoir l'intention. Verbe dictionnaire ou ない + つもり ; つもりはない : pas l'intention. Verbe en た + つもり : croire avoir fait.","cloze":true},{"id":"pr-gram3-04","theme":"gram3","mot":"去年買った本は読ん___つもりですが、覚えていません。","lecture":"だ","sens":"Je crois avoir lu le livre acheté l'an dernier, mais je ne m'en souviens pas.","note":"Phrase complète : 去年買った本は読んだつもりですが、覚えていません。","sujet":"Intention : つもり","rappel":"つもり : avoir l'intention. Verbe dictionnaire ou ない + つもり ; つもりはない : pas l'intention. Verbe en た + つもり : croire avoir fait.","cloze":true},{"id":"pr-gram3-05","theme":"gram3","mot":"夏休みに何をする___ですか。","lecture":"つもり","sens":"Qu'avez-vous l'intention de faire pendant les vacances d'été ?","note":"Phrase complète : 夏休みに何をするつもりですか。","sujet":"Intention : つもり","rappel":"つもり : avoir l'intention. Verbe dictionnaire ou ない + つもり ; つもりはない : pas l'intention. Verbe en た + つもり : croire avoir fait.","cloze":true},{"id":"pr-gram3-06","theme":"gram3","mot":"明日は雨が降る___。","lecture":"だろう/でしょう","sens":"Il va probablement pleuvoir demain.","note":"Phrase complète : 明日は雨が降るだろう。","sujet":"Supposition : だろう","rappel":"だろう (poli : でしょう) : probablement, supposition du locuteur. Forme neutre + だろう ; nom et な-adj : sans だ avant だろう.","cloze":true},{"id":"pr-gram3-07","theme":"gram3","mot":"彼はもう家に着いた___。","lecture":"だろう/でしょう","sens":"Il est probablement déjà arrivé chez lui.","note":"Phrase complète : 彼はもう家に着いただろう。","sujet":"Supposition : だろう","rappel":"だろう (poli : でしょう) : probablement, supposition du locuteur. Forme neutre + だろう ; nom et な-adj : sans だ avant だろう.","cloze":true},{"id":"pr-gram3-08","theme":"gram3","mot":"たぶん田中さんは来ない___と思います。","lecture":"だろう/でしょう","sens":"Je pense que Tanaka ne viendra probablement pas.","note":"Phrase complète : たぶん田中さんは来ないだろうと思います。","sujet":"Supposition : だろう","rappel":"だろう (poli : でしょう) : probablement, supposition du locuteur. Forme neutre + だろう ; nom et な-adj : sans だ avant だろう.","cloze":true},{"id":"pr-gram3-09","theme":"gram3","mot":"この問題は難しい___。","lecture":"だろう/でしょう","sens":"Ce problème est probablement difficile.","note":"Phrase complète : この問題は難しいだろう。","sujet":"Supposition : だろう","rappel":"だろう (poli : でしょう) : probablement, supposition du locuteur. Forme neutre + だろう ; nom et な-adj : sans だ avant だろう.","cloze":true},{"id":"pr-gram3-10","theme":"gram3","mot":"今ごろ、彼は寝ている___。","lecture":"だろう/でしょう","sens":"À cette heure-ci, il dort probablement.","note":"Phrase complète : 今ごろ、彼は寝ているだろう。","sujet":"Supposition : だろう","rappel":"だろう (poli : でしょう) : probablement, supposition du locuteur. Forme neutre + だろう ; nom et な-adj : sans だ avant だろう.","cloze":true},{"id":"pr-gram3-11","theme":"gram3","mot":"明日は雪が降る___。","lecture":"かもしれない/かもしれません/かも","sens":"Il neigera peut-être demain.","note":"Phrase complète : 明日は雪が降るかもしれない。","sujet":"Possibilité : かもしれない","rappel":"かもしれない : peut-être, possibilité. Forme neutre + かもしれない ; nom et な-adj sans だ. Poli : かもしれません ; courant : かも.","cloze":true},{"id":"pr-gram3-12","theme":"gram3","mot":"彼は病気___しれません。","lecture":"かも","sens":"Il est peut-être malade.","note":"Phrase complète : 彼は病気かもしれません。","sujet":"Possibilité : かもしれない","rappel":"かもしれない : peut-être, possibilité. Forme neutre + かもしれない ; nom et な-adj sans だ. Poli : かもしれません ; courant : かも.","cloze":true},{"id":"pr-gram3-13","theme":"gram3","mot":"道が混んでいる___もしれません。","lecture":"か","sens":"La route est peut-être embouteillée.","note":"Phrase complète : 道が混んでいるかもしれません。","sujet":"Possibilité : かもしれない","rappel":"かもしれない : peut-être, possibilité. Forme neutre + かもしれない ; nom et な-adj sans だ. Poli : かもしれません ; courant : かも.","cloze":true},{"id":"pr-gram3-14","theme":"gram3","mot":"今日は来られないかも___。","lecture":"しれない/しれません","sens":"Je ne pourrai peut-être pas venir aujourd'hui.","note":"Phrase complète : 今日は来られないかもしれない。","sujet":"Possibilité : かもしれない","rappel":"かもしれない : peut-être, possibilité. Forme neutre + かもしれない ; nom et な-adj sans だ. Poli : かもしれません ; courant : かも.","cloze":true},{"id":"pr-gram3-15","theme":"gram3","mot":"彼は行かない___しれません。","lecture":"かも","sens":"Il n'ira peut-être pas.","note":"Phrase complète : 彼は行かないかもしれません。","sujet":"Possibilité : かもしれない","rappel":"かもしれない : peut-être, possibilité. Forme neutre + かもしれない ; nom et な-adj sans だ. Poli : かもしれません ; courant : かも.","cloze":true},{"id":"pr-gram3-16","theme":"gram3","mot":"彼は今日来る___です。","lecture":"はず","sens":"Il doit venir aujourd'hui.","note":"Phrase complète : 彼は今日来るはずです。","sujet":"Attente logique : はずだ","rappel":"はずだ : il doit / il devrait (forte attente logique). はずがない : impossible que. Forme neutre + はず ; nom + の + はず ; な-adj + な + はず.","cloze":true},{"id":"pr-gram3-17","theme":"gram3","mot":"鍵はここにある___だ。","lecture":"はず","sens":"La clé doit être ici.","note":"Phrase complète : 鍵はここにあるはずだ。","sujet":"Attente logique : はずだ","rappel":"はずだ : il doit / il devrait (forte attente logique). はずがない : impossible que. Forme neutre + はず ; nom + の + はず ; な-adj + な + はず.","cloze":true},{"id":"pr-gram3-18","theme":"gram3","mot":"彼が知らない___がありません。","lecture":"はず","sens":"Il est impossible qu'il ne le sache pas.","note":"Phrase complète : 彼が知らないはずがありません。","sujet":"Attente logique : はずだ","rappel":"はずだ : il doit / il devrait (forte attente logique). はずがない : impossible que. Forme neutre + はず ; nom + の + はず ; な-adj + な + はず.","cloze":true},{"id":"pr-gram3-19","theme":"gram3","mot":"約束したから、来る___ですが。","lecture":"はず","sens":"Il a promis, donc il devrait venir.","note":"Phrase complète : 約束したから、来るはずですが。","sujet":"Attente logique : はずだ","rappel":"はずだ : il doit / il devrait (forte attente logique). はずがない : impossible que. Forme neutre + はず ; nom + の + はず ; な-adj + な + はず.","cloze":true},{"id":"pr-gram3-20","theme":"gram3","mot":"彼は学生の___です。","lecture":"はず","sens":"Il doit être étudiant.","note":"Phrase complète : 彼は学生のはずです。","sujet":"Attente logique : はずだ","rappel":"はずだ : il doit / il devrait (forte attente logique). はずがない : impossible que. Forme neutre + はず ; nom + の + はず ; な-adj + な + はず.","cloze":true},{"id":"pr-gram3-21","theme":"gram3","mot":"今、ご飯を食べている___です。","lecture":"ところ","sens":"Je suis en train de manger.","note":"Phrase complète : 今、ご飯を食べているところです。","sujet":"ところだ, ばかり","rappel":"ところだ : moment exact (する = sur le point de, している = en train de, した = vient de). ばかり : た + ばかり = vient de (récent) ; て + ばかりいる = ne fait que.","cloze":true},{"id":"pr-gram3-22","theme":"gram3","mot":"これから出かける___です。","lecture":"ところ","sens":"Je suis sur le point de sortir.","note":"Phrase complète : これから出かけるところです。","sujet":"ところだ, ばかり","rappel":"ところだ : moment exact (する = sur le point de, している = en train de, した = vient de). ばかり : た + ばかり = vient de (récent) ; て + ばかりいる = ne fait que.","cloze":true},{"id":"pr-gram3-23","theme":"gram3","mot":"今、帰ってきた___です。","lecture":"ところ/ばかり","sens":"Je viens de rentrer.","note":"Phrase complète : 今、帰ってきたところです。","sujet":"ところだ, ばかり","rappel":"ところだ : moment exact (する = sur le point de, している = en train de, した = vient de). ばかり : た + ばかり = vient de (récent) ; て + ばかりいる = ne fait que.","cloze":true},{"id":"pr-gram3-24","theme":"gram3","mot":"日本に来た___です。","lecture":"ばかり/ところ","sens":"Je viens d'arriver au Japon.","note":"Phrase complète : 日本に来たばかりです。","sujet":"ところだ, ばかり","rappel":"ところだ : moment exact (する = sur le point de, している = en train de, した = vient de). ばかり : た + ばかり = vient de (récent) ; て + ばかりいる = ne fait que.","cloze":true},{"id":"pr-gram3-25","theme":"gram3","mot":"彼は遊んで___いる。","lecture":"ばかり","sens":"Il ne fait que jouer.","note":"Phrase complète : 彼は遊んでばかりいる。","sujet":"ところだ, ばかり","rappel":"ところだ : moment exact (する = sur le point de, している = en train de, した = vient de). ばかり : た + ばかり = vient de (récent) ; て + ばかりいる = ne fait que.","cloze":true},{"id":"pr-gram3-26","theme":"gram3","mot":"先生が言った___にしました。","lecture":"とおり","sens":"J'ai fait comme le professeur l'a dit.","note":"Phrase complète : 先生が言ったとおりにしました。","sujet":"とおり / どおり","rappel":"とおり : exactement comme (verbe + とおり : 言ったとおり). どおり : nom + どおり (予定どおり, 思いどおり). Souvent suivi de に.","cloze":true},{"id":"pr-gram3-27","theme":"gram3","mot":"予定___、三時に着きました。","lecture":"どおり","sens":"Comme prévu, je suis arrivé à trois heures.","note":"Phrase complète : 予定どおり、三時に着きました。","sujet":"とおり / どおり","rappel":"とおり : exactement comme (verbe + とおり : 言ったとおり). どおり : nom + どおり (予定どおり, 思いどおり). Souvent suivi de に.","cloze":true},{"id":"pr-gram3-28","theme":"gram3","mot":"思った___、難しかったです。","lecture":"とおり","sens":"Comme je le pensais, c'était difficile.","note":"Phrase complète : 思ったとおり、難しかったです。","sujet":"とおり / どおり","rappel":"とおり : exactement comme (verbe + とおり : 言ったとおり). どおり : nom + どおり (予定どおり, 思いどおり). Souvent suivi de に.","cloze":true},{"id":"pr-gram3-29","theme":"gram3","mot":"説明書___に作ってください。","lecture":"どおり","sens":"Faites-le selon le mode d'emploi.","note":"Phrase complète : 説明書どおりに作ってください。","sujet":"とおり / どおり","rappel":"とおり : exactement comme (verbe + とおり : 言ったとおり). どおり : nom + どおり (予定どおり, 思いどおり). Souvent suivi de に.","cloze":true},{"id":"pr-gram3-30","theme":"gram3","mot":"見た___に話してください。","lecture":"とおり","sens":"Racontez ce que vous avez vu, tel quel.","note":"Phrase complète : 見たとおりに話してください。","sujet":"とおり / どおり","rappel":"とおり : exactement comme (verbe + とおり : 言ったとおり). どおり : nom + どおり (予定どおり, 思いどおり). Souvent suivi de に.","cloze":true},{"id":"pr-gram3-31","theme":"gram3","mot":"日本語が話せる___、毎日練習しています。","lecture":"ように","sens":"Je m'entraîne chaque jour pour pouvoir parler japonais.","note":"Phrase complète : 日本語が話せるように、毎日練習しています。","sujet":"But et comparaison : ように","rappel":"ように : but (pour que, verbe potentiel ou ない + ように), consigne indirecte (ように言う), ressemblance (comme : N のように).","cloze":true},{"id":"pr-gram3-32","theme":"gram3","mot":"忘れない___、メモします。","lecture":"ように","sens":"Je prends des notes pour ne pas oublier.","note":"Phrase complète : 忘れないように、メモします。","sujet":"But et comparaison : ように","rappel":"ように : but (pour que, verbe potentiel ou ない + ように), consigne indirecte (ように言う), ressemblance (comme : N のように).","cloze":true},{"id":"pr-gram3-33","theme":"gram3","mot":"先生は、静かにする___言いました。","lecture":"ように","sens":"Le professeur a dit de se tenir tranquille.","note":"Phrase complète : 先生は、静かにするように言いました。","sujet":"But et comparaison : ように","rappel":"ように : but (pour que, verbe potentiel ou ない + ように), consigne indirecte (ように言う), ressemblance (comme : N のように).","cloze":true},{"id":"pr-gram3-34","theme":"gram3","mot":"私の___やってください。","lecture":"ように","sens":"Faites comme moi.","note":"Phrase complète : 私のようにやってください。","sujet":"But et comparaison : ように","rappel":"ように : but (pour que, verbe potentiel ou ない + ように), consigne indirecte (ように言う), ressemblance (comme : N のように).","cloze":true},{"id":"pr-gram3-35","theme":"gram3","mot":"彼は鳥の___歌います。","lecture":"ように","sens":"Il chante comme un oiseau.","note":"Phrase complète : 彼は鳥のように歌います。","sujet":"But et comparaison : ように","rappel":"ように : but (pour que, verbe potentiel ou ない + ように), consigne indirecte (ように言う), ressemblance (comme : N のように).","cloze":true},{"id":"pr-gram3-36","theme":"gram3","mot":"あの人は外国人の___です。","lecture":"よう","sens":"On dirait que cette personne est étrangère.","note":"Phrase complète : あの人は外国人のようです。","sujet":"ようだ / みたいだ","rappel":"ようだ / みたいだ : on dirait que, ressembler à. ようだ : verbe neutre, nom + の, な-adj + な. みたいだ : plus oral, nom et な-adj directement + みたいだ.","cloze":true},{"id":"pr-gram3-37","theme":"gram3","mot":"彼は病気み___だ。","lecture":"たい","sens":"Il a l'air malade.","note":"Phrase complète : 彼は病気みたいだ。","sujet":"ようだ / みたいだ","rappel":"ようだ / みたいだ : on dirait que, ressembler à. ようだ : verbe neutre, nom + の, な-adj + な. みたいだ : plus oral, nom et な-adj directement + みたいだ.","cloze":true},{"id":"pr-gram3-38","theme":"gram3","mot":"雨が降った___です。","lecture":"よう","sens":"On dirait qu'il a plu.","note":"Phrase complète : 雨が降ったようです。","sujet":"ようだ / みたいだ","rappel":"ようだ / みたいだ : on dirait que, ressembler à. ようだ : verbe neutre, nom + の, な-adj + な. みたいだ : plus oral, nom et な-adj directement + みたいだ.","cloze":true},{"id":"pr-gram3-39","theme":"gram3","mot":"夢の___な話です。","lecture":"よう","sens":"C'est une histoire de rêve.","note":"Phrase complète : 夢のような話です。","sujet":"ようだ / みたいだ","rappel":"ようだ / みたいだ : on dirait que, ressembler à. ようだ : verbe neutre, nom + の, な-adj + な. みたいだ : plus oral, nom et な-adj directement + みたいだ.","cloze":true},{"id":"pr-gram3-40","theme":"gram3","mot":"この猫は人間___たいに話します。","lecture":"み","sens":"Ce chat parle comme un humain.","note":"Phrase complète : この猫は人間みたいに話します。","sujet":"ようだ / みたいだ","rappel":"ようだ / みたいだ : on dirait que, ressembler à. ようだ : verbe neutre, nom + の, な-adj + な. みたいだ : plus oral, nom et な-adj directement + みたいだ.","cloze":true},{"id":"pr-gram3-41","theme":"gram3","mot":"このケーキはおいし___です。","lecture":"そう","sens":"Ce gâteau a l'air délicieux.","note":"Phrase complète : このケーキはおいしそうです。","sujet":"そうだ (apparence et ouï-dire)","rappel":"Apparence : radical + そうだ (おいしそう, 降りそう ; い-adj sans い ; な-adj sans だ). Ouï-dire : forme neutre + そうだ (il paraît que).","cloze":true},{"id":"pr-gram3-42","theme":"gram3","mot":"雨が降り___です。","lecture":"そう","sens":"On dirait qu'il va pleuvoir.","note":"Phrase complète : 雨が降りそうです。","sujet":"そうだ (apparence et ouï-dire)","rappel":"Apparence : radical + そうだ (おいしそう, 降りそう ; い-adj sans い ; な-adj sans だ). Ouï-dire : forme neutre + そうだ (il paraît que).","cloze":true},{"id":"pr-gram3-43","theme":"gram3","mot":"天気予報によると、明日は雨が降る___です。","lecture":"そう","sens":"Selon la météo, il paraît qu'il pleuvra demain.","note":"Phrase complète : 天気予報によると、明日は雨が降るそうです。","sujet":"そうだ (apparence et ouï-dire)","rappel":"Apparence : radical + そうだ (おいしそう, 降りそう ; い-adj sans い ; な-adj sans だ). Ouï-dire : forme neutre + そうだ (il paraît que).","cloze":true},{"id":"pr-gram3-44","theme":"gram3","mot":"この問題は簡単___です。","lecture":"そう","sens":"Ce problème a l'air facile.","note":"Phrase complète : この問題は簡単そうです。","sujet":"そうだ (apparence et ouï-dire)","rappel":"Apparence : radical + そうだ (おいしそう, 降りそう ; い-adj sans い ; な-adj sans だ). Ouï-dire : forme neutre + そうだ (il paraît que).","cloze":true},{"id":"pr-gram3-45","theme":"gram3","mot":"彼は結婚した___です。","lecture":"そう","sens":"Il paraît qu'il s'est marié.","note":"Phrase complète : 彼は結婚したそうです。","sujet":"そうだ (apparence et ouï-dire)","rappel":"Apparence : radical + そうだ (おいしそう, 降りそう ; い-adj sans い ; な-adj sans だ). Ouï-dire : forme neutre + そうだ (il paraît que).","cloze":true},{"id":"pr-gram3-46","theme":"gram3","mot":"彼は来月結婚する___です。","lecture":"らしい","sens":"Il paraît qu'il se marie le mois prochain.","note":"Phrase complète : 彼は来月結婚するらしいです。","sujet":"Ouï-dire et typique : らしい","rappel":"らしい : il paraît, il semble (information indirecte), ou typique de (春らしい天気). Forme neutre + らしい ; nom + らしい (typique de).","cloze":true},{"id":"pr-gram3-47","theme":"gram3","mot":"彼はとても男___人です。","lecture":"らしい","sens":"C'est un homme très viril.","note":"Phrase complète : 彼はとても男らしい人です。","sujet":"Ouï-dire et typique : らしい","rappel":"らしい : il paraît, il semble (information indirecte), ou typique de (春らしい天気). Forme neutre + らしい ; nom + らしい (typique de).","cloze":true},{"id":"pr-gram3-48","theme":"gram3","mot":"田中さんは風邪をひいた___です。","lecture":"らしい","sens":"Il paraît que Tanaka a attrapé un rhume.","note":"Phrase complète : 田中さんは風邪をひいたらしいです。","sujet":"Ouï-dire et typique : らしい","rappel":"らしい : il paraît, il semble (information indirecte), ou typique de (春らしい天気). Forme neutre + らしい ; nom + らしい (typique de).","cloze":true},{"id":"pr-gram3-49","theme":"gram3","mot":"あの店は人気がある___です。","lecture":"らしい","sens":"Il paraît que ce restaurant est populaire.","note":"Phrase complète : あの店は人気があるらしいです。","sujet":"Ouï-dire et typique : らしい","rappel":"らしい : il paraît, il semble (information indirecte), ou typique de (春らしい天気). Forme neutre + らしい ; nom + らしい (typique de).","cloze":true},{"id":"pr-gram3-50","theme":"gram3","mot":"春___天気ですね。","lecture":"らしい","sens":"Quel temps printanier !","note":"Phrase complète : 春らしい天気ですね。","sujet":"Ouï-dire et typique : らしい","rappel":"らしい : il paraît, il semble (information indirecte), ou typique de (春らしい天気). Forme neutre + らしい ; nom + らしい (typique de).","cloze":true}];

function getPratiqueList(theme) {
  return PRATIQUE_VOCAB.filter(v => v.theme === theme);
}
function buildPratiqueQueue(theme) {
  return getPratiqueList(theme).map(v => v.id);
}
function getPratiqueScoreEntry(theme) {
  return (DB.scoresPratique && DB.scoresPratique[theme]) || null;
}
function recordPratiqueSessionResult(theme, points, maxPoints, pct, dureeMs) {
  if (!DB.scoresPratique) DB.scoresPratique = {};
  if (!DB.scoresPratique[theme]) DB.scoresPratique[theme] = { best: null, history: [] };
  const entry = DB.scoresPratique[theme];
  const record = enrichirRecord({ date: new Date().toISOString(), points, maxPoints, pct, dureeMs });
  entry.history.push(record);
  majMeilleurResultat(entry, record);
}
function getValidPratiqueInProgress(theme) {
  if (!DB.inProgressPratique) return null;
  const saved = DB.inProgressPratique[theme];
  if (!saved || !Array.isArray(saved.queue) || !Array.isArray(saved.answers)) return null;
  const currentIds = new Set(getPratiqueList(theme).map(v => v.id));
  const stillValid = saved.queue.length === currentIds.size && saved.queue.every(id => currentIds.has(id));
  if (!stillValid || saved.index >= saved.queue.length) return null;
  return saved;
}
function savePratiqueInProgress() {
  if (!quizSession || quizSession.mode !== 'pratique') return;
  if (!DB.inProgressPratique) DB.inProgressPratique = {};
  DB.inProgressPratique[quizSession.theme] = {
    queue: quizSession.queue,
    index: quizSession.answers.length,
    totals: { ...quizSession.totals },
    hardcore: quizSession.hardcore,
    answers: quizSession.answers.slice(),
    updatedAt: new Date().toISOString()
  };
  persist();
}
function clearPratiqueInProgress(theme) {
  if (DB.inProgressPratique) delete DB.inProgressPratique[theme];
}

function buildPratiqueCardsHtml(cardClass, restartClass) {
  let html = '';
  PRATIQUE_THEMES.forEach(t => {
    const count = getPratiqueList(t.id).length;
    const entry = getPratiqueScoreEntry(t.id);
    const saved = getValidPratiqueInProgress(t.id);
    html += `
      <div class="${cardClass}${count === 0 ? ' empty' : ''}${entry ? ' ' + classePalierPct(entry.best.pct) : ''}${entry && entry.best.difficulte === 'difficile' ? ' week-card--hardcore' : ''}" data-theme="${t.id}">
        <div class="week-num">${escapeHtml(t.label)}</div>
        <div class="week-meta">${count} mots</div>
        ${entry ? `<div class="week-score">${entry.best.points}/${entry.best.maxPoints} pts <span class="week-score-pct">(${formatPct(entry.best.pct)})</span></div>` : '<div class="week-score muted">—</div>'}
        ${saved ? `
          <div class="week-progress-bar"><div class="week-progress-fill" style="width:${Math.round((saved.index / saved.queue.length) * 100)}%"></div></div>
          <div class="week-progress-label">
            ${saved.index}/${saved.queue.length} · ${saved.totals.points} pts gagnés
            <button class="${restartClass}" data-theme="${t.id}" title="Recommencer ce thème">↺ Recommencer</button>
          </div>
        ` : ''}
      </div>
    `;
  });
  return html;
}

function htmlIndiceCours(v, avecRappel) {
  if (!v || !v.sujet) return '';
  return `<div class="indice-cours"><div class="indice-cours__sujet">${escapeHtml(v.sujet)}${v.variante ? ' · ' + escapeHtml(v.variante) : ''}</div>${avecRappel && v.rappel ? `<div class="indice-cours__rappel">${escapeHtml(v.rappel)}</div>` : ''}</div>`;
}

// ---------- Touche "question suivante" configurable (08/11/2026) ----------
// Un seul reglage (DB.settings.toucheSuivant = KeyboardEvent.code, '' = desactivee). La touche ne
// sert qu'APRES avoir repondu (la reponse est affichee, il ne reste que le bouton "Mot suivant") :
// aucun risque de la taper par erreur dans un champ.
const TOUCHE_SUIVANT_DEFAUT = 'ArrowRight';
// 08/11/2026 (v238) : toutes les touches sont permises, y compris Maj / Ctrl / Alt / Cmd SEULES
// (gauche ou droite, memorisees sans le cote), Echap et Tab. Seules les combinaisons (Ctrl+N...) sont refusees.
function normaliserToucheSuivant(code) {
  return /^(Shift|Control|Alt|Meta)(Left|Right)$/.test(code || '') ? code.replace(/(Left|Right)$/, '') : code;
}
function toucheSuivantValide(code) {
  return typeof code === 'string' && code.length > 0 && code !== 'Unidentified' && !/^Dead/.test(code);
}
function libelleToucheSuivant(code) {
  if (!code) return 'aucune (désactivée)';
  const noms = { Shift: 'Maj (Shift)', Control: 'Ctrl', Alt: 'Alt / Option', Meta: 'Cmd / Windows', Escape: 'Échap', Tab: 'Tab', CapsLock: 'Verr. Maj', ArrowRight: '→ (flèche droite)', ArrowLeft: '← (flèche gauche)', ArrowUp: '↑ (flèche haut)', ArrowDown: '↓ (flèche bas)', Space: 'Espace', Enter: 'Entrée', NumpadEnter: 'Entrée (pavé numérique)', Backspace: 'Retour arrière', Delete: 'Suppr', Insert: 'Inser', Home: 'Début', End: 'Fin', PageUp: 'Page précédente', PageDown: 'Page suivante', NumpadAdd: '+ (pavé numérique)', NumpadSubtract: '- (pavé numérique)', NumpadMultiply: '* (pavé numérique)', NumpadDivide: '/ (pavé numérique)', NumpadDecimal: '. (pavé numérique)' };
  if (noms[code]) return noms[code];
  let m;
  if ((m = /^Key([A-Z])$/.exec(code))) return m[1];
  if ((m = /^Digit(\d)$/.exec(code))) return m[1];
  if ((m = /^Numpad(\d)$/.exec(code))) return m[1] + ' (pavé numérique)';
  return code;
}

// ---------- Reponse a voix haute (tests de traduction du cursus, 05/11/2026) ----------
// On voit le mot en francais, on DIT le mot en japonais (reconnaissance ja-JP) ; ce qui est
// compris (kanji ou kana) est compare comme une reponse tapee (scoreTraductionAnswer).
const ICONE_MICRO = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';

// Uniquement les tests de traduction du cursus. Essai commence par L0 semaine 1 (05/11/2026), puis etendu
// a tout L0, L1 et L2 (a la demande de Paul). Pour ajouter L3 : ajouter ses semestres a la liste.
const VOIX_TRADUCTION_SEMESTRES = ['l0-s1', 'l0-s2', 's1', 's2', 's3', 's4']; // L0 (debutant), L1 (S1-S2), L2 (S3-S4), toutes les semaines
function voixTraductionActive() {
  return !!(window.kvtVoix && window.kvtVoix.disponible() && quizSession && quizSession.mode === 'traduction'
    && VOIX_TRADUCTION_SEMESTRES.includes(quizSession.semesterId));
}

// Correspondance voix -> mot attendu (05/11/2026). Le moteur rend du texte "libre" : katakana au lieu de
// hiragana, chiffres arabes ("3日"), ponctuation, "です" colle, ou un homophone en kanji (火 pour ひ).
// On normalise, on accepte kanji ou kana, on compare les lectures connues du vocabulaire (un homophone
// compte) et on tolere une petite faute sur les mots d'au moins 3 signes.
function normaliserVoix(t) {
  return String(t || '').normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s。、，．,.!?！？「」『』"'’~〜…・]/g, '');
}
function chiffresEnKanji(t) {
  const K = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  return String(t || '').normalize('NFKC').replace(/\d{1,2}/g, m => {
    const n = parseInt(m, 10);
    if (n < 10) return K[n];
    return (n < 20 ? '' : K[Math.floor(n / 10)]) + '十' + (n % 10 ? K[n % 10] : '');
  });
}
let voixIndexLectures = null, voixIndexTaille = -1;
function lecturesConnuesVoix(motNorm) {
  if (!voixIndexLectures || voixIndexTaille !== DB.vocab.length) {
    voixIndexLectures = new Map(); voixIndexTaille = DB.vocab.length;
    DB.vocab.forEach(x => {
      const m = normaliserVoix(x.mot);
      if (!m) return;
      if (!voixIndexLectures.has(m)) voixIndexLectures.set(m, new Set());
      String(x.lecture || '').split(/[\/,;]/).map(normaliserVoix).filter(Boolean).forEach(l => voixIndexLectures.get(m).add(l));
    });
  }
  return voixIndexLectures.get(motNorm) || new Set();
}
// Toutes les lectures du vocabulaire : si ce qu'on a entendu est LUI-MEME un autre mot connu
// (反対に, 文化, 当然...), on ne le « corrige » pas vers le mot attendu.
function estAutreMotConnuVoix(a, lectures) {
  lecturesConnuesVoix('');
  if (lectures.has(a)) return false;
  for (const set of voixIndexLectures.values()) if (set.has(a)) return true;
  return voixIndexLectures.has(a);
}
// Lectures possibles d'un texte entendu : mots du vocabulaire + lectures d'un kanji seul (日 -> ひ, か, にち...).
function lecturesPossiblesVoix(x) {
  const out = new Set(lecturesConnuesVoix(x));
  const kl = typeof window !== 'undefined' && window.KVT_KANJI_LECTURES;
  if (kl && [...x].length === 1 && kl[x]) kl[x].split('/').map(normaliserVoix).filter(Boolean).forEach(l => out.add(l));
  return out;
}
function voixCorrespond(alternatives, v) {
  const decoupe = str => String(str || '').split(/[\/,;]/).map(normaliserVoix).filter(Boolean);
  const lectures = new Set(decoupe(v.lecture));
  const cibles = [...new Set([...decoupe(chiffresEnKanji(v.mot)), ...lectures])];
  for (let i = 0; i < alternatives.length; i++) {
    const a = normaliserVoix(chiffresEnKanji(alternatives[i]));
    if (!a) continue;
    const autreMot = estAutreMotConnuVoix(a, lectures);
    const sansFin = autreMot ? a : a.replace(/(ですね|でした|です|だよ|ね|よ)$/, '');
    if (cibles.includes(a) || cibles.includes(sansFin)) return i;
    if ([a, sansFin].some(x => lectures.has(x) || [...lecturesPossiblesVoix(x)].some(l => lectures.has(l)))) return i;
    // Mots tres courts (ひ, まえ...) : le moteur colle souvent une particule ou un son long ("まえに", "ひー", "日は").
    const colle = autreMot ? a : a.replace(/(です|ね|よ|か|は|が|を|に|の|も|と|ー|っ|え|あ)$/, '');
    if (colle !== a && colle && (cibles.includes(colle) || lectures.has(colle) || [...lecturesPossiblesVoix(colle)].some(l => lectures.has(l)))) return i;
    if (!autreMot && a.length >= 3 && cibles.some(c => c.length >= 3 && similarity(a, c) >= 0.85)) return i;
  }
  return -1;
}
// "passe" dit a voix haute (le moteur japonais l'entend comme パス / パッセ) ou "suivant" : on passe le mot.
function voixEstPasse(alternatives) {
  // Le moteur japonais transcrit "passe" de facons variables (パス, パッセ, バス, パース...) et
  // "suivant" aussi (スイバン, スワン...) : on accepte toute la famille, et les mots japonais
  // fiables "つぎ" (suivant) et "スキップ".
  return alternatives.some(t => {
    const a = normaliserVoix(t).replace(/[ーっ]/g, '');
    if (/^(pass?e?|pace|pas|suivant|next|skip)$/.test(a)) return true;
    if (/^[ぱばぺぴ][あ]?[すせしずさ]$/.test(a)) return true;       // ぱす ぱせ ばす ぱさ ...
    if (/^[すず][いうえわ]?[ばはぶぼわあ]ん$/.test(a)) return true;  // すいばん すわん ...
    return /^(すきぷ|つぎ|次|つぎへ|ぱすする)$/.test(a);
  });
}

function htmlVoixTraduction() {
  if (!voixTraductionActive()) return '';
  const max = window.kvtVoix.MAX_TENTATIVES;
  if (window.kvtVoix.estIOSEcranAccueil()) {
    return '<div class="voix-bloc"><div class="voix-etat mauvais">Sur iPhone, la voix ne fonctionne en général pas quand KVT est ouvert depuis l\u2019icône de l\u2019écran d\u2019accueil. Ouvre kvtkanji.app dans Safari pour répondre à voix haute, ou tape ta réponse.</div></div>';
  }
  const ios = window.kvtVoix.estIOS();
  return `<div class="voix-bloc">
    <button type="button" id="btnMicTraduction" class="voix-micro" aria-pressed="false">${ICONE_MICRO}<span>Répondre à voix haute</span></button>
    <div id="voixEtat" class="voix-etat" role="status" aria-live="polite">Dis le mot en japonais (dis « passe » pour passer) : les 3 premières tentatives valent le maximum de points (${max} au total).</div>
    <label class="voix-auto"><input type="checkbox" id="voixAuto"${window.kvtVoix.auto() ? ' checked' : ''}> ${ios ? 'Passer au mot suivant automatiquement (sur iPhone, touche le micro à chaque mot)' : 'Mains libres : micro et mot suivant automatiques'}</label>
  </div>`;
}

function brancherVoixTraduction(v, soumettreVoix) {
  const V = window.kvtVoix;
  const ios = V.estIOS();
  const btn = $('#btnMicTraduction');
  const etat = $('#voixEtat');
  if (!V || !btn || !etat) return;
  const chk = $('#voixAuto');
  const ppw = DB.settings.pointsPerWord;
  let enCours = false, silences = 0;
  if (!quizSession.voixTentative) quizSession.voixTentative = 1;
  const maj = (msg, cls) => { etat.textContent = msg; etat.className = 'voix-etat' + (cls ? ' ' + cls : ''); };
  const stop = () => { enCours = false; btn.classList.remove('ecoute'); btn.setAttribute('aria-pressed', 'false'); };
  const textePoints = (t) => { const c = V.coefTentative(t); return c >= 1 ? 'maximum de points' : Math.round(c * 100) + ' % des points'; };
  const lancer = () => {
    if (quizSession.submitted) return;
    const t = quizSession.voixTentative;
    enCours = true; btn.classList.add('ecoute'); btn.setAttribute('aria-pressed', 'true');
    maj('Je t’écoute… tentative ' + t + '/' + V.MAX_TENTATIVES + ' (' + textePoints(t) + ')', 'ecoute');
    V.ecouter({
      lang: 'ja-JP',
      onResultat: (liste) => {
        silences = 0;
        const t0 = quizSession.voixTentative;
        const trouve = voixCorrespond(liste, v);
        if (trouve >= 0) {
          stop();
          const coef = V.coefTentative(t0);
          soumettreVoix(liste[trouve], { pct: coef, points: Math.round(coef * ppw) }, { tentative: t0 });
          return;
        }
        if (voixEstPasse(liste)) {
          stop();
          soumettreVoix('', { pct: 0, points: 0 }, { tentative: t0, passe: true });
          return;
        }
        quizSession.voixTentative = t0 + 1;
        if (quizSession.voixTentative > V.MAX_TENTATIVES) {
          stop();
          soumettreVoix(liste[0], { pct: 0, points: 0 }, { tentative: quizSession.voixTentative });
          return;
        }
        maj('J’ai entendu « ' + liste[0] + ' » : ce n’est pas ça. Réessaie (tentative ' + quizSession.voixTentative + '/' + V.MAX_TENTATIVES + ', ' + textePoints(quizSession.voixTentative) + ').', 'mauvais');
        if (ios) { stop(); maj('J\u2019ai entendu « ' + liste[0] + ' » : ce n\u2019est pas ça. Touche le micro pour réessayer (tentative ' + quizSession.voixTentative + '/' + V.MAX_TENTATIVES + ').', 'mauvais'); return; }
        setTimeout(() => { if (enCours && !quizSession.submitted) lancer(); }, 900);
      },
      onErreur: (code) => {
        if (code === 'no-speech') {
          silences++;
          if (silences < 4 && !ios) { setTimeout(() => { if (enCours && !quizSession.submitted) lancer(); }, 300); return; }
          stop(); maj('Je n’entends rien. Touche le micro pour réessayer, ou tape ta réponse.', 'mauvais');
          return;
        }
        stop();
        if (code === 'service-not-allowed') maj('La dictée vocale n\u2019est pas disponible' + (ios ? ' : active Siri et la dictée dans Réglages, et ouvre KVT dans Safari (pas depuis l\u2019écran d\u2019accueil)' : ' (service du navigateur refusé)') + '. Tu peux taper ta réponse.', 'mauvais');
        else if (code === 'not-allowed') maj('Le micro est bloqué pour ce site. Autorise-le dans ton navigateur' + (ios ? ' (Réglages > Safari > Micro, ou le « aA » de la barre d\u2019adresse)' : '') + ', ou tape ta réponse.', 'mauvais');
        else if (code === 'language-not-supported') maj('Le japonais n\u2019est pas disponible pour la dictée sur cet appareil. Tape ta réponse.', 'mauvais');
        else if (code === 'audio-capture') maj('Aucun micro détecté. Tape ta réponse.', 'mauvais');
        else if (code === 'network') maj('Le service vocal du navigateur est injoignable (connexion ?). Tape ta réponse.', 'mauvais');
        else maj('La reconnaissance vocale a échoué (code : ' + code + '). Touche le micro pour réessayer, ou tape ta réponse.', 'mauvais');
      }
    });
  };
  btn.addEventListener('click', () => {
    if (enCours) { V.arreter(); stop(); maj('Micro coupé. Touche-le pour reprendre, ou tape ta réponse.'); return; }
    silences = 0;
    if (!V.dejaChoisi()) { V.definirAuto(true); if (chk) chk.checked = true; } // 1er usage : on enchaine ensuite tout seul
    lancer();
  });
  if (chk) chk.addEventListener('change', () => V.definirAuto(chk.checked));
  if (V.auto() && !ios && quizSession.index >= 0) setTimeout(() => { if (!enCours && !quizSession.submitted && document.body.contains(btn)) lancer(); }, 400);
}

function renderPratiqueQuizView(container) {
  if (quizSession.index >= quizSession.queue.length) {
    const { points, maxPoints } = quizSession.totals;
    const dureeMs = dureeSessionMs(quizSession.totals);
    const pct = maxPoints > 0
      // Bug #19 (22/09/2026) : un score presque parfait (ex. 569/570)
      // arrondissait a 100%, ce qui donnait un faux sentiment de sans-faute.
      // 100% est reserve au score reellement parfait ; sinon on plafonne a 99%
      // meme si l'''arrondi mathematique donnerait 100.
      ? calculerPct(points, maxPoints)
      : 0;
    const prevEntry = getPratiqueScoreEntry(quizSession.theme);
    const prevBest = prevEntry ? prevEntry.best.pct : null;
    const improved = prevBest === null || pct > prevBest;
    if (typeof celebrerProgressionSiBesoin === 'function') setTimeout(celebrerProgressionSiBesoin, 300);
    recordPratiqueSessionResult(quizSession.theme, points, maxPoints, pct, dureeMs);
    clearPratiqueInProgress(quizSession.theme);
    persist();
    if (typeof kvtSnapshotHistorique === 'function') kvtSnapshotHistorique();
    const themeLabel = (PRATIQUE_THEMES.find(t => t.id === quizSession.theme) || {}).label || '';
    const etat = pct >= 100 ? 'perfect' : (pct >= 70 ? 'good' : 'low');
    const badge = sessionNonClassee() ? htmlBadgeNonClasse() : improved
      ? `<div class="kvt-result__badge">Record -- nouveau meilleur score</div>`
      : (prevBest !== null ? `<div class="kvt-result__badge">Meilleur score : ${formatPct(prevBest)}</div>` : '');
    container.innerHTML = `
      <h2>Vocabulaire pratique -- ${escapeHtml(themeLabel)}</h2>
      <div class="kvt-result kvt-result--${etat}">
        ${badge}
        <div class="kvt-result__pct">${formatPct(pct)}</div>
        <div class="kvt-result__points">${points} / ${maxPoints} points</div>
        ${htmlExtrasResultat(quizSession, getPratiqueScoreEntry(quizSession.theme))}
        ${dureeMs !== null ? `<div class="kvt-result__duree">Termine en ${formatDuree(dureeMs)}</div>` : ''}
        ${htmlBoutonRecommencerFin()}
        <button class="kvt-result__btn" type="button" id="btnBackPratiqueReview">Retour au tableau de bord</button>
      </div>
      ${htmlRecapReponses(quizSession)}
    `;
    $('#btnBackPratiqueReview').addEventListener('click', () => {
      quizSession = null;
      switchView('dashboard');
    });
    brancherRecommencerFin();
    return;
  }

  const v = PRATIQUE_VOCAB.find(x => x.id === quizSession.queue[quizSession.index]);
  // Entrees de traduction (Expressions en て, 24/10/2026) : on repond en francais, pas en kana.
  const sensMode = v.reponse === 'sens';
  const progressPct = Math.round((quizSession.index / quizSession.queue.length) * 100);
  const themeLabel = (PRATIQUE_THEMES.find(t => t.id === quizSession.theme) || {}).label || '';

  container.innerHTML = `
    <h2>Vocabulaire pratique -- ${escapeHtml(themeLabel)}</h2>
    <div class="flashcard-wrap">
      <div class="session-progress">
        <div style="font-size:12px; color:var(--muted);">${quizSession.index + 1} / ${quizSession.queue.length}</div>
        <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
      </div>
      <div class="flashcard">
        ${v.base ? `<div class="front-word${classeTailleMot(v.base)}">${escapeHtml(v.base)}</div><div class="verbe-base-lecture">${escapeHtml(v.baseLecture)}</div>` : `<div class="front-word${classeTailleMot(v.mot)}">${escapeHtml(v.mot)}</div>`}${indiceQuestionHtml(v)}${(v.base || v.cloze) && !quizSession.submitted ? htmlIndiceCours(v, false) : ''}${v.cloze && !quizSession.submitted ? `<div class="verbe-base-sens">${escapeHtml(v.sens)}</div>` : ''}${v.base && v.montrerSens && !quizSession.submitted ? `<div class="verbe-base-sens">${escapeHtml(v.sens)}</div>` : ''}
        ${!quizSession.submitted ? `
          ${quizSession.warning ? `<div class="quiz-feedback bad" style="margin-top:12px;">${escapeHtml(quizSession.warning)}${htmlBoutonPasser()}</div>` : ''}
          <div class="answer-input-wrap">
            <input id="answerInputPratique" type="text" placeholder="${sensMode ? 'Traduis en français' : (v.cloze ? 'Ecris le mot manquant en hiragana' : v.base ? 'Ecris la forme demandee en hiragana' : 'Ecris la lecture en hiragana/katakana')}" style="margin-top:16px; width:280px; text-align:center; font-size:18px;"/>
          </div>
        ` : quizSession.hardcore ? `
          <div class="quiz-feedback mid" style="margin-top:16px;">
            Reponse enregistree. Correction disponible a la fin de la session.
          </div>
        ` : `
          ${v.base ? `<div class="front-word${classeTailleMot(v.mot)}">${escapeHtml(v.mot)}</div>` : ''}${sensMode ? '' : `<div class="back-reading">${escapeHtml(v.lecture)}${registreBadge(v)}</div>`}
          ${v.sens ? `<div class="back-meaning">${escapeHtml(v.sens)}</div>` : ''}
          ${v.rappel ? `<div class="back-note"><strong>Cours</strong> ${escapeHtml(v.sujet)} : ${escapeHtml(v.rappel)}</div>` : ''}
          ${v.note ? `<div class="back-note"><strong>À retenir</strong> ${escapeHtml(v.note)}</div>` : ''}
          <div class="quiz-feedback ${quizSession.lastResult.pct >= 0.99 ? 'good' : (quizSession.lastResult.pct >= 0.6 ? 'mid' : 'bad')}">
            Ta reponse : "${escapeHtml(quizSession.lastAnswer) || '(vide)'}" -- ${quizSession.lastResult.points}/${DB.settings.pointsPerWord} points (${Math.round(quizSession.lastResult.pct * 100)}% de similarite)
          </div>
        `}
      </div>
      ${!quizSession.submitted ? `
        <button class="primary" id="btnSubmitPratique" style="margin-top:18px;">Valider</button>
      ` : `
        <button class="primary" id="btnNextPratique" style="margin-top:18px;">Mot suivant</button>
      `}
      <div class="quiz-actions-bas"><button class="secondary btn-recommencer-session" type="button">Recommencer</button><button class="secondary" id="btnQuitPratiqueQuiz">Quitter la session</button></div>
    </div>
  `;

  if (!quizSession.submitted) {
    const input = $('#answerInputPratique');
    input.focus();
    if (!sensMode) activerSaisieKanaDirecte(input, false);
    const submit = (passer) => {
      const val = sensMode ? input.value.trim() : finaliserKana(input.value, false);
      if (passer !== true && !sensMode) { const refus = verifierSaisieJp(val);
        if (refus) { quizSession.warning = refus; renderReview(); return; } }
      if (!sensMode && containsKanji(val)) {
        quizSession.warning = 'Ta reponse contient du kanji -- la lecture doit etre en hiragana/katakana uniquement. Retape-la.';
        renderReview();
        return;
      }
      quizSession.warning = null;
      const result = sensMode ? scoreSens(val, v.sens) : scoreAnswer(val, v.lecture);
      quizSession.submitted = true;
      quizSession.lastAnswer = val;
      quizSession.lastResult = result;
      quizSession.totals.points += result.points;
      noterActivite(quizSession.totals);
      quizSession.answers.push({ mot: v.mot, lecture: v.lecture, sens: v.sens, userAnswer: val, points: result.points, pct: result.pct });
      if (typeof gagnerXp === 'function') gagnerXp(result.points, null);
      if (typeof gagnerPieces === 'function') gagnerPieces(result.points, null);
      if (typeof mettreAJourStreak === 'function') mettreAJourStreak();
      savePratiqueInProgress();
      renderReview();
    };
    $('#btnSubmitPratique').addEventListener('click', () => submit());
    brancherBoutonPasser(submit);
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.isComposing || e.keyCode === 229) return;
      submit();
    });
  } else {
    const nextBtn = $('#btnNextPratique');
    setTimeout(() => nextBtn.focus(), 0);
    nextBtn.addEventListener('click', () => {
      quizSession.index++;
      quizSession.submitted = false;
      quizSession.warning = null;
      renderReview();
    });
  }

  $('#btnQuitPratiqueQuiz').addEventListener('click', () => {
    quizSession = null;
    switchView('dashboard'); // retour au tableau (demande de Paul 17/10/2026)
  });
}

function startPratiqueQuiz(theme, forceRestart) {
  const saved = forceRestart ? null : getValidPratiqueInProgress(theme);
  if (saved) {
    quizSession = {
      mode: 'pratique', theme,
      queue: saved.queue,
      index: saved.index,
      submitted: false,
      lastAnswer: '',
      lastResult: null,
      warning: null,
      hardcore: saved.hardcore,
      answers: saved.answers.slice(),
      totals: { ...saved.totals }
    };
    return;
  }
  clearPratiqueInProgress(theme);
  const queue = shuffle(buildPratiqueQueue(theme));
  quizSession = {
    mode: 'pratique', theme,
    queue,
    index: 0,
    submitted: false,
    lastAnswer: '',
    lastResult: null,
    warning: null,
    hardcore: !!DB.settings.hardcoreMode,
    answers: [],
    totals: { points: 0, maxPoints: queue.length * DB.settings.pointsPerWord, startedAt: Date.now() }
  };
}

function renderReview() {
  if (typeof window !== 'undefined') window.kvtPasserCourant = null;
  const container = $('#view-review');
  // Mode "Kanji seul" : vue entièrement séparée (renderKanjiQuizView), pour
  // ne jamais toucher aux branches existantes du quiz vocabulaire ci-dessous.
  if (quizSession && quizSession.mode === 'kanji') {
    renderKanjiQuizView(container);
    return;
  }
  if (quizSession && quizSession.mode === 'kana') {
    renderKanaQuizView(container);
    return;
  }
  // Les 3 nouveaux modes (17/09/2026) suivent le meme principe : vue
  // dediee, jamais melangee aux branches vocab/kanji/kana ci-dessus.
  if (quizSession && quizSession.mode === 'ecriture') {
    renderEcritureQuizView(container);
    return;
  }
  if (quizSession && quizSession.mode === 'traduction') {
    renderTraductionQuizView(container);
    return;
  }
  if (quizSession && quizSession.mode === 'double') {
    renderDoubleQuizView(container);
    return;
  }
  if (quizSession && quizSession.mode === 'pratique') {
    renderPratiqueQuizView(container);
    return;
  }
  // Plus de menu « Réviser » (retiré le 17/10/2026) : sans session en cours,
  // on revient au tableau de bord (quitter, retour du navigateur, rechargement).
  if (!quizSession && currentView === 'review') { switchView('dashboard'); return; }

  if (!quizSession) {
    const modeSelectHtml = `
      <select id="quizModePicker">
        <option value="vocab" ${reviewPickerMode === 'vocab' ? 'selected' : ''}>Vocabulaire</option>
        <option value="kanji" ${reviewPickerMode === 'kanji' ? 'selected' : ''}>Kanji seul (onyomi/kunyomi)</option>
        <option value="kana" ${reviewPickerMode === 'kana' ? 'selected' : ''}>Hiragana / Katakana (romaji)</option>
        <option value="ecriture" ${reviewPickerMode === 'ecriture' ? 'selected' : ''}>Ecriture (kana -> kanji sur papier)</option>
        <option value="traduction" ${reviewPickerMode === 'traduction' ? 'selected' : ''}>Traduction (francais -> japonais)</option>
        <option value="double" ${reviewPickerMode === 'double' ? 'selected' : ''}>Double reponse (lecture + sens ensemble)</option>
        <option value="pratique" ${reviewPickerMode === 'pratique' ? 'selected' : ''}>Vocabulaire pratique (compteurs, couleurs, heure, temps, nombres, verbes, grammaire)</option>
      </select>
    `;
    // Menu de choix des exercices (09/09/2026) : la difficulté vit dans les
    // mêmes réglages globaux que la carte "Mode de révision" de Réglages
    // (hardcoreMode/spectralMode) — un seul état, juste choisi à deux
    // endroits pour plus de commodité. Facile = mode spectral (indice
    // possible), Difficile = mode hardcore (correction en fin de session
    // seulement), Normal = aucun des deux.
    const difficulteActuelle = DB.settings.hardcoreMode ? 'difficile' : (DB.settings.spectralMode ? 'facile' : 'normal');
    const difficulteSelectHtml = `
      <select id="difficultePicker">
        <option value="facile" ${difficulteActuelle === 'facile' ? 'selected' : ''}>Facile (indice possible)</option>
        <option value="normal" ${difficulteActuelle === 'normal' ? 'selected' : ''}>Normal</option>
        <option value="difficile" ${difficulteActuelle === 'difficile' ? 'selected' : ''}>Difficile (correction en fin de session)</option>
      </select>
    `;
    const brancherDifficultePicker = () => {
      $('#difficultePicker').addEventListener('change', (e) => {
        const val = e.target.value;
        DB.settings.hardcoreMode = val === 'difficile';
        DB.settings.spectralMode = val === 'facile';
        persist();
        showToast('Difficulté : ' + (val === 'facile' ? 'Facile' : val === 'difficile' ? 'Difficile' : 'Normal'));
        renderReview();
      });
    };

    // Mode "Kana" : pas de semestre/semaine (à part des JLPT/cursus comme
    // demandé), juste un type (hiragana/katakana) et un groupe de lecture.
    // Grille de cartes cliquables (28/09/2026, demande de Paul) : meme
    // principe visuel/interactif que Cursus/JLPT/Ecriture/Traduction/Double
    // (score + reprise directement sur la carte), a la place du double
    // menu deroulant type+groupe utilise jusque-la. Hiragana et Katakana
    // s'affichent tous les deux en meme temps (comme 2 "semestres"), plus
    // besoin de choisir un type avant de voir les groupes.
    if (reviewPickerMode === 'kana') {
      let semainesHtmlKana = '';
      [{ id: 'hiragana', label: 'Hiragana' }, { id: 'katakana', label: 'Katakana' }].forEach(type => {
        let cartesHtml = '';
        KANA_GROUPS.forEach(g => {
          const count = buildKanaQueue(type.id, g.id).length;
          const entry = getKanaScoreEntry(type.id, g.id);
          const saved = getValidKanaInProgress(type.id, g.id);
          cartesHtml += `
            <div class="review-week-card ${count === 0 ? 'empty' : ''}" data-kana-type="${type.id}" data-group="${g.id}">
              <div class="week-num">${escapeHtml(g.label)}</div>
              <div class="week-meta">${count} kana</div>
              ${entry ? `<div class="week-score">${entry.best.points}/${entry.best.maxPoints} pts <span class="week-score-pct">(${formatPct(entry.best.pct)})</span></div>` : '<div class="week-score muted">—</div>'}
              ${saved ? `
                <div class="week-progress-bar"><div class="week-progress-fill" style="width:${Math.round((saved.index / saved.queue.length) * 100)}%"></div></div>
                <div class="week-progress-label">
                  ${saved.index}/${saved.queue.length} · ${saved.totals.points} pts gagnés
                  <button class="review-week-restart-btn" data-kana-type="${type.id}" data-group="${g.id}" title="Recommencer ce groupe">↺ Recommencer</button>
                </div>
              ` : ''}
            </div>
          `;
        });
        semainesHtmlKana += `<div class="card"><h3>${type.label}</h3><div class="week-grid week-grid--kana">${cartesHtml}</div></div>`;
      });
      container.innerHTML = `
        <h2>Réviser</h2>
        <div class="card">
          <div class="form-row">${modeSelectHtml}${difficulteSelectHtml}</div>
        </div>
        ${semainesHtmlKana}
      `;
      $('#quizModePicker').addEventListener('change', (e) => {
        reviewPickerMode = e.target.value;
        renderReview();
      });
      brancherDifficultePicker();
      $$('.review-week-restart-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          startKanaQuiz(btn.dataset.kanaType, btn.dataset.group, true);
          renderReview();
        });
      });
      $$('.review-week-card').forEach(el => {
        el.addEventListener('click', () => {
          const count = buildKanaQueue(el.dataset.kanaType, el.dataset.group).length;
          if (count === 0) return;
          startKanaQuiz(el.dataset.kanaType, el.dataset.group, false);
          renderReview();
        });
      });
      return;
    }

    // Mode "Vocabulaire pratique" (17/09/2026) : pas de semestre/semaine,
    // juste un theme (compteurs/couleurs/heure). Grille de cartes
    // cliquables (28/09/2026, demande de Paul) : meme principe que Kana
    // ci-dessus, a la place du menu deroulant de themes utilise jusque-la.
    if (reviewPickerMode === 'pratique') {
      const cartesHtmlPratique = buildPratiqueCardsHtml('review-week-card', 'review-week-restart-btn');
      container.innerHTML = `
        <h2>Réviser</h2>
        <div class="card">
          <div class="form-row">${modeSelectHtml}${difficulteSelectHtml}</div>
        </div>
        <div class="card"><h3>Vocabulaire pratique</h3><div class="week-grid week-grid--pratique">${cartesHtmlPratique}</div></div>
      `;
      $('#quizModePicker').addEventListener('change', (e) => {
        reviewPickerMode = e.target.value;
        renderReview();
      });
      brancherDifficultePicker();
      $$('.review-week-restart-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          startPratiqueQuiz(btn.dataset.theme, true);
          renderReview();
        });
      });
      $$('.review-week-card').forEach(el => {
        el.addEventListener('click', () => {
          const count = getPratiqueList(el.dataset.theme).length;
          if (count === 0) return;
          startPratiqueQuiz(el.dataset.theme, false);
          renderReview();
        });
      });
      return;
    }

    // Filtre "Mots" (09/09/2026, remplacé par 2 cases à cocher suite au
    // retour de Paul) : uniquement pertinent pour les modes basés sur le
    // vocabulaire du programme (vocab/écriture/traduction) -- le mode
    // kanji seul travaille sur des lectures, pas des mots ; le mode kana
    // n'a pas de notion de kanji groupés ; le mode pratique a sa propre
    // branche ci-dessus. Les deux cases sont cochées par défaut (= tous
    // les mots) ; décocher l'une exclut sa catégorie.
    const filtreGroupeCoche = reviewVerbeFilter === 'tous' || reviewVerbeFilter === 'kanji_groupe';
    const filtreSimpleCoche = reviewVerbeFilter === 'tous' || reviewVerbeFilter === 'simple';
    const motsSelectHtml = ['vocab', 'ecriture', 'traduction', 'double'].includes(reviewPickerMode) ? `
      <div class="filtre-mots">
        <label><input type="checkbox" id="chkMotsGroupe" ${filtreGroupeCoche ? 'checked' : ''}> Mots à kanji groupés</label>
        <label><input type="checkbox" id="chkMotsSimple" ${filtreSimpleCoche ? 'checked' : ''}> Mots simples</label>
        <div class="filtre-mots-desc" style="font-size:12px; color:var(--muted);">
          Groupés = plusieurs kanji collés sans hiragana (問題, 子供). Simples = verbe (泳ぐ), kanji seul (半) ou adjectif en -i (高い).
        </div>
      </div>
    ` : '';

    // Grille de semaines (22/09/2026) pour Ecriture/Traduction : demande de
    // Paul, memes cartes cliquables que Cursus/JLPT (score visible dessus)
    // plutot que le menu deroulant "semestre - semaine (n mots)" + bouton
    // Demarrer, garde tel quel pour Vocabulaire/Kanji seul. Classes CSS
    // dediees .review-week-card / .review-week-restart-btn (voir style.css) :
    // jamais .week-card / .week-restart-btn ici, ces classes-la sont
    // reliees par document.querySelectorAll(...) a la fin de
    // renderDashboard(), qui tourne sur TOUT le document -- les reutiliser
    // accrocherait la logique de la modale du Tableau de bord sur ces
    // cartes des qu'on rouvre ensuite le Tableau de bord.
    const grilleSemaines = ['ecriture', 'traduction', 'double'].includes(reviewPickerMode);

    let semainesHtml;
    if (!grilleSemaines) {
      const opts = [];
      DB.settings.semesters.forEach(sem => {
        for (let w = 1; w <= sem.weeks; w++) {
          const count = reviewPickerMode === 'kanji'
            ? buildKanjiQueue(sem.id, w).length
            : filtrerVocabParVerbe(getVocabForWeek(sem.id, w), reviewVerbeFilter).length;
          const label = reviewPickerMode === 'kanji' ? `${count} lecture(s)` : `${count} mots`;
          opts.push(`<option value="${sem.id}|${w}" ${count === 0 ? 'disabled' : ''}>${sem.label} — Semaine ${w} (${label})</option>`);
        }
      });
      semainesHtml = `
        <div class="form-row">
          <select id="quizWeekPicker">${opts.join('')}</select>
          <button class="primary" id="btnStartQuiz">Démarrer</button>
        </div>
      `;
    } else {
      semainesHtml = '';
      DB.settings.semesters.forEach(sem => {
        const unitPrefix = sem.id.startsWith('jlpt') ? 'C' : 'S';
        let cartesHtml = '';
        for (let w = 1; w <= sem.weeks; w++) {
          const count = filtrerVocabParVerbe(getVocabForWeek(sem.id, w), reviewVerbeFilter).length;
          if (reviewPickerMode === 'traduction' || reviewPickerMode === 'double') {
            const entry = reviewPickerMode === 'double' ? getDoubleScoreEntry(sem.id, w) : getTraductionScoreEntry(sem.id, w);
            const saved = reviewPickerMode === 'double' ? getValidDoubleInProgress(sem.id, w) : getValidTraductionInProgress(sem.id, w);
            const typeTagScore = entry && entry.best.verbeFilter
              ? `<span class="week-type-tag">${escapeHtml(libelleFiltreMots(entry.best.verbeFilter))}</span>` : '';
            const typeTagProgress = saved
              ? `<span class="week-type-tag">${escapeHtml(libelleFiltreMots(saved.verbeFilter))}</span>` : '';
            cartesHtml += `
              <div class="review-week-card ${count === 0 ? 'empty' : ''}${entry ? ' ' + classePalierPct(entry.best.pct) : ''}${entry && entry.best.difficulte === 'difficile' ? ' week-card--hardcore' : ''}" data-sem="${sem.id}" data-week="${w}">
                <div class="week-num">${unitPrefix}${w}</div>
                <div class="week-meta">${count} mots</div>
                ${entry ? `<div class="week-score">${entry.best.points}/${entry.best.maxPoints} pts <span class="week-score-pct">(${formatPct(entry.best.pct)})</span> ${typeTagScore}</div>` : '<div class="week-score muted">—</div>'}
                ${saved ? `
                  <div class="week-progress-bar"><div class="week-progress-fill" style="width:${Math.round((saved.index / saved.queue.length) * 100)}%"></div></div>
                  <div class="week-progress-label">
                    ${saved.index}/${saved.queue.length} mots · ${saved.totals.points} pts gagnés ${typeTagProgress}
                    <button class="review-week-restart-btn" data-sem="${sem.id}" data-week="${w}" title="Recommencer cette semaine">↺ Recommencer</button>
                  </div>
                ` : ''}
              </div>
            `;
          } else {
            // Ecriture : stateless par choix explicite de Paul (pas de
            // notation automatique) -- jamais de score/progression a
            // afficher, pour ne pas laisser croire qu'un suivi existe alors
            // qu'aucune tentative n'est jamais enregistree.
            cartesHtml += `
              <div class="review-week-card ${count === 0 ? 'empty' : ''}" data-sem="${sem.id}" data-week="${w}">
                <div class="week-num">${unitPrefix}${w}</div>
                <div class="week-meta">${count} mots</div>
                <div class="week-score muted">Auto-évaluation, sans classement</div>
              </div>
            `;
          }
        }
        semainesHtml += `<div class="card"><h3>${escapeHtml(sem.label)}</h3><div class="week-grid">${cartesHtml}</div></div>`;
      });
    }

    container.innerHTML = `
      <h2>Réviser</h2>
      <div class="card">
        <div class="form-row">${modeSelectHtml}${difficulteSelectHtml}</div>
        ${motsSelectHtml ? `<div class="form-row">${motsSelectHtml}</div>` : ''}
        ${!grilleSemaines ? semainesHtml : ''}
      </div>
      ${grilleSemaines ? semainesHtml : ''}
    `;
    $('#quizModePicker').addEventListener('change', (e) => {
      reviewPickerMode = e.target.value;
      renderReview();
    });
    brancherDifficultePicker();
    if (['vocab', 'ecriture', 'traduction', 'double'].includes(reviewPickerMode)) {
      const recalculerFiltreMots = () => {
        const groupeCoche = $('#chkMotsGroupe').checked;
        const simpleCoche = $('#chkMotsSimple').checked;
        if (groupeCoche && simpleCoche) reviewVerbeFilter = 'tous';
        else if (groupeCoche) reviewVerbeFilter = 'kanji_groupe';
        else if (simpleCoche) reviewVerbeFilter = 'simple';
        else reviewVerbeFilter = 'aucun';
        renderReview();
      };
      $('#chkMotsGroupe').addEventListener('change', recalculerFiltreMots);
      $('#chkMotsSimple').addEventListener('change', recalculerFiltreMots);
    }
    if (!grilleSemaines) {
      $('#btnStartQuiz').addEventListener('click', () => {
        const val = $('#quizWeekPicker').value;
        if (!val) return;
        const [sem, w] = val.split('|');
        if (reviewPickerMode === 'kanji') startKanjiQuiz(sem, parseInt(w, 10));
        else startQuiz(sem, parseInt(w, 10), false, reviewVerbeFilter);
        renderReview();
      });
    } else {
      $$('.review-week-restart-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const sem = btn.dataset.sem, w = parseInt(btn.dataset.week, 10);
          if (reviewPickerMode === 'double') startDoubleQuiz(sem, w, true, reviewVerbeFilter);
          else startTraductionQuiz(sem, w, true, reviewVerbeFilter);
          renderReview();
        });
      });
      $$('.review-week-card').forEach(el => {
        el.addEventListener('click', () => {
          const sem = el.dataset.sem, w = parseInt(el.dataset.week, 10);
          const count = filtrerVocabParVerbe(getVocabForWeek(sem, w), reviewVerbeFilter).length;
          if (count === 0) { showToast('Aucun mot pour cette semaine avec ce filtre.'); return; }
          if (reviewPickerMode === 'ecriture') startEcritureQuiz(sem, w, reviewVerbeFilter);
          else if (reviewPickerMode === 'double') startDoubleQuiz(sem, w, false, reviewVerbeFilter);
          else startTraductionQuiz(sem, w, false, reviewVerbeFilter);
          renderReview();
        });
      });
    }
    return;
  }

  // Session terminée
  if (quizSession.index >= quizSession.queue.length) {
    const { points, maxPoints } = quizSession.totals;
    const dureeMs = dureeSessionMs(quizSession.totals);
    const pct = maxPoints > 0
      // Bug #19 (22/09/2026) : un score presque parfait (ex. 569/570)
      // arrondissait a 100%, ce qui donnait un faux sentiment de sans-faute.
      // 100% est reserve au score reellement parfait ; sinon on plafonne a 99%
      // meme si l'''arrondi mathematique donnerait 100.
      ? calculerPct(points, maxPoints)
      : 0;
    const key = weekKey(quizSession.semesterId, quizSession.week);
    const prevBest = DB.scores[key] ? DB.scores[key].best.pct : null;
    const improved = prevBest === null || pct > prevBest;
    if (typeof celebrerProgressionSiBesoin === 'function') setTimeout(celebrerProgressionSiBesoin, 300);
    recordSessionResult(quizSession.semesterId, quizSession.week, points, maxPoints, pct, quizSession.verbeFilter, dureeMs);
    if (window.kvtHistorique && !quizSession.historiqueNote) { quizSession.historiqueNote = true; window.kvtHistorique.enregistrerHistoriqueSession(DB, quizSession, 'vocab', { pct, points, maxPoints, dureeMs, difficulte: difficulteDeSession(quizSession) }); }
    // Gamification : bonus de pièces si la session est réussie (>= 80%).
    if (typeof bonusFinSession === 'function') bonusFinSession(pct, quizSession.semesterId);
    // Le palier qui compte vraiment : quelqu'un a fait un quiz en entier.
    // Une visite qui va jusque-la n'est plus un passage, c'est un essai.
    if (window.kvtMesure) window.kvtMesure.noter('quiz_fini');
    clearInProgress(quizSession.semesterId, quizSession.week);
    persist();
    // Pousse le meilleur score de cette semaine vers le classement de classe
    // (si un compte est connecté) — le leaderboard reflète toujours le
    // record personnel, pas chaque tentative individuelle. mode 'vocab' +
    // duree/essais (rang 5, #16) : voir account.js kvtPushScore().
    if (typeof window.kvtPushScore === 'function') {
      pousserMeilleurScore(DB.scores[key], quizSession.semesterId, quizSession.week, 'vocab');
    }    // Synchronise aussi l'instantane du graphique hexagonal (deplace vers
    // le Profil public, demande de Paul le 23/09/2026) : ce mode vient de
    // faire bouger au moins un des 6 axes, autant le repousser tout de
    // suite plutot que d'attendre une visite sur son propre profil.
    if (typeof window.kvtPushHexagoneStats === 'function' && typeof getHexagoneStats === 'function') {
      window.kvtPushHexagoneStats(getHexagoneStats());
    }
    // Sauvegarde automatique horodatée (30/08/2026, voir account.js) : une
    // fin de session est un bon moment naturel pour ça (résultat qui compte
    // vraiment), l'appel lui-même est throttlé en interne (~1x/jour) donc
    // pas de souci à l'appeler ici à chaque session terminée.
    if (typeof kvtSnapshotHistorique === 'function') kvtSnapshotHistorique();
    const semLabel = getSemester(quizSession.semesterId).label;
    // Correction complete : affichee pour tous les modes (htmlRecapReponses).
    // Trois intensités d'écran de résultat. Le seuil est ici, et pas dans le
    // CSS, pour rester ajustable sans toucher au style : le barème est sévère
    // (distance de Levenshtein — une erreur de kana coûte cher), donc le
    // niveau "encouragement" doit se déclencher assez bas pour ne pas
    // sanctionner une session honnête.
    const SEUIL_BON_SCORE = 70;
    const etat = pct >= 100 ? 'perfect' : (pct >= SEUIL_BON_SCORE ? 'good' : 'low');
    const textes = {
      perfect: { titre: 'Parfait.', sub: 'Chaque lecture, juste. Une révision impeccable.' },
      good:    { titre: 'Bon travail.', sub: 'La plupart des lectures maîtrisées. Encore quelques-unes à consolider.' },
      low:     { titre: "Continue à t'entraîner.", sub: "C'est en révisant régulièrement qu'on progresse. Reviens quand tu veux." }
    }[etat];

    // L'éclat n'apparaît qu'au score parfait : c'est ce qui en fait un moment
    // rare. L'afficher plus souvent le banaliserait.
    const burst = etat === 'perfect' ? `
      <div class="kvt-result__burst" aria-hidden="true">
        ${'<div class="kvt-ring"></div>'.repeat(3)}
        ${'<div class="kvt-ray"><div class="kvt-ray__bar"></div></div>'.repeat(10)}
      </div>` : '';

    const badge = sessionNonClassee() ? htmlBadgeNonClasse() : improved
      ? `<div class="kvt-result__badge">Record — nouveau meilleur score</div>`
      : (prevBest !== null ? `<div class="kvt-result__badge">Meilleur score : ${formatPct(prevBest)}</div>` : '');

    container.innerHTML = `
      <h2>Session terminée — ${escapeHtml(titreSemaineSession(quizSession))}</h2>
      <div class="kvt-result kvt-result--${etat}">
        ${burst}
        ${badge}
        <div class="kvt-result__pct">${formatPct(pct)}</div>
        <div class="kvt-result__points">${points} / ${maxPoints} points</div>
        ${htmlExtrasResultat(quizSession, getScoreEntry(quizSession.semesterId, quizSession.week))}
        ${dureeMs !== null ? `<div class="kvt-result__duree">Termine en ${formatDuree(dureeMs)}</div>` : ''}
        <div class="kvt-result__title">${textes.titre}</div>
        <div class="kvt-result__sub">${textes.sub}</div>
        ${htmlBoutonSemaineSuivante(quizSession)}
        ${htmlBoutonRecommencerFin()}
        <button class="kvt-result__btn" type="button" id="btnBackReview">Retour au tableau de bord</button>
      </div>
      ${htmlRecapReponses(quizSession)}
    `;
    if (typeof ajouterClassementResultat === 'function') ajouterClassementResultat(container, 'vocab', quizSession.semesterId, quizSession.week);
    $('#btnBackReview').addEventListener('click', () => {
      quizSession = null;
      switchView('dashboard');
    });
    brancherRecommencerFin();
    brancherSemaineSuivante('vocab', quizSession);
    return;
  }

  const vocabId = quizSession.queue[quizSession.index];
  const v = DB.vocab.find(x => x.id === vocabId);
  const g = getKanjiGroup(v.kanjiGroupId);
  const progressPct = Math.round((quizSession.index / quizSession.queue.length) * 100);

  container.innerHTML = `
    <h2>Réviser — ${escapeHtml(titreSemaineSession(quizSession))}</h2>
    ${typeof collationHtml === 'function' ? collationHtml() : ''}
    <div class="flashcard-wrap">
      <div class="session-progress">
        <div style="font-size:12px; color:var(--muted);">${quizSession.index + 1} / ${quizSession.queue.length}</div>
        <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
      </div>
      <div class="flashcard">
        <div class="front-word${classeTailleMot(v.mot)}">${escapeHtml(v.mot)}</div>${indiceQuestionHtml(v)}
        ${/* Indice (kanji du groupe + titre) : reserve au mode Facile
           (tache #7, demande de Paul le 14/09/2026 -- "RETIRER les
           indices en mode normal"). Avant ce correctif il s'affichait
           des que hardcore etait desactive, donc aussi en mode Normal ;
           ne dependait pas de DB.settings.spectralMode. Le mode Hardcore
           reste sans indice comme avant (!quizSession.hardcore). */ ''}
        ${!quizSession.hardcore && DB.settings.spectralMode ? `<div class="hint">${g ? escapeHtml(g.kanji) + (g.titre ? ' · ' + escapeHtml(g.titre) : '') : ''}</div>` : ''}
        ${!quizSession.submitted ? `
          ${quizSession.warning ? `<div class="quiz-feedback bad" style="margin-top:12px;">${escapeHtml(quizSession.warning)}${htmlBoutonPasser()}</div>` : ''}
          <div class="answer-input-wrap">
            <input id="answerInput" type="text" placeholder="Écris la lecture en hiragana/katakana" style="margin-top:16px; width:280px; text-align:center; font-size:18px;"/>
            ${!quizSession.hardcore && DB.settings.spectralMode ? `
              <div id="spectralOverlay" class="spectral-overlay">${escapeHtml(v.lecture)}</div>
              <button type="button" id="btnSpectralEye" class="spectral-eye" title="Maintenir pour voir la réponse — ce mot ne rapportera aucun point" aria-label="Maintenir pour voir la réponse — ce mot ne rapportera aucun point">👁</button>
            ` : ''}
          </div>
        ` : quizSession.hardcore ? `
          <div class="quiz-feedback mid" style="margin-top:16px;">
            Réponse enregistrée. Correction disponible à la fin de la session.
          </div>
        ` : quizSession.usedSpectral ? `
          <div class="back-reading">${escapeHtml(v.lecture)}${registreBadge(v)}</div>
          ${v.sens ? `<div class="back-meaning">${escapeHtml(v.sens)}</div>` : ''}
          <div class="quiz-feedback bad">
            Mode facile utilisé — 0/${DB.settings.pointsPerWord} points, cette réponse ne compte pas.
          </div>
        ` : `
          <div class="back-reading">${escapeHtml(v.lecture)}${registreBadge(v)} ${boutonAudioMot(v)}</div>
          ${v.sens ? `<div class="back-meaning">${escapeHtml(v.sens)}</div>` : ''}
          ${htmlPhraseExemple(v)}
          <div class="quiz-feedback ${quizSession.lastResult.pct >= 0.99 ? 'good' : (quizSession.lastResult.pct >= 0.6 ? 'mid' : 'bad')}">
            Ta réponse : "${escapeHtml(quizSession.lastAnswer) || '(vide)'}" — ${quizSession.lastResult.points}/${DB.settings.pointsPerWord} points (${Math.round(quizSession.lastResult.pct * 100)}% de similarité)
          </div>
        `}
      </div>
      ${!quizSession.submitted ? `
        <button class="primary" id="btnSubmitAnswer" style="margin-top:18px;">Valider</button>
      ` : `
        <button class="primary" id="btnNextWord" style="margin-top:18px;">Mot suivant</button>
      `}
      <div class="quiz-actions-bas"><button class="secondary btn-recommencer-session" type="button">Recommencer</button><button class="secondary" id="btnQuitQuiz">Quitter la session</button></div>
    </div>
  `;

  if (!quizSession.submitted) {
    const input = $('#answerInput');
    input.focus();
    activerSaisieKanaDirecte(input, false);
    const eyeBtn = $('#btnSpectralEye');
    if (eyeBtn) {
      const overlay = $('#spectralOverlay');
      const showGhost = () => {
        quizSession.usedSpectral = true; // se souvient qu'on a triché sur ce mot -> 0 point à la validation
        if (overlay) overlay.style.opacity = '1';
      };
      const hideGhost = () => { if (overlay) overlay.style.opacity = '0'; };
      eyeBtn.addEventListener('mousedown', showGhost);
      eyeBtn.addEventListener('touchstart', (e) => { e.preventDefault(); showGhost(); });
      eyeBtn.addEventListener('mouseup', hideGhost);
      eyeBtn.addEventListener('mouseleave', hideGhost);
      eyeBtn.addEventListener('touchend', hideGhost);
    }
    const submit = async (passer) => {
      const val = finaliserKana(input.value, false);
      if (passer !== true) { const refus = verifierSaisieJp(val);
        if (refus) { quizSession.warning = refus; renderReview(); return; } }
      if (containsKanji(val)) {
        // Le clavier japonais a converti la saisie en kanji au lieu de la
        // laisser en kana (touche Espace/Tab pressée par réflexe, ou
        // conversion prédictive) : on ne score pas, on laisse retaper.
        quizSession.warning = 'Ta réponse contient du kanji — la lecture doit être en hiragana/katakana uniquement (le clavier a dû convertir tout seul). Retape-la.';
        renderReview();
        return;
      }
      quizSession.warning = null;
      const result = scoreAnswer(val, v.lecture);
      if (quizSession.usedSpectral) {
        // Le calque fantôme (mode spectral) a été utilisé sur ce mot : on
        // garde le % de similarité pour info mais on annule les points.
        result.points = 0;
      }
      quizSession.submitted = true;
      quizSession.lastAnswer = val;
      quizSession.lastResult = result;
      quizSession.totals.points += result.points;
      noterActivite(quizSession.totals);
      quizSession.answers.push({
        mot: v.mot, lecture: v.lecture, sens: v.sens,
        userAnswer: val, points: result.points, pct: result.pct, spectral: quizSession.usedSpectral
      });
      recordWordAttempt(v.id, result.pct);
      // Gamification (24/08/2026) : XP/pièces à chaque mot, série quotidienne
      // au premier mot de la journée. N'a aucun effet sur le score du quiz
      // lui-même (result.points), qui reste la seule chose comparée dans le
      // classement.
      if (typeof gagnerXp === 'function') gagnerXp(result.points, quizSession.semesterId);
      if (typeof gagnerPieces === 'function') gagnerPieces(result.points, quizSession.semesterId);
      if (typeof mettreAJourStreak === 'function') mettreAJourStreak();
      saveInProgress();
      renderReview();
    };
    $('#btnSubmitAnswer').addEventListener('click', () => submit());
    brancherBoutonPasser(submit);
    // Sur Mac, taper en clavier japonais (romaji -> hiragana/katakana) passe par
    // un IME : la touche Entrée sert d'abord à valider la conversion en cours,
    // pas à valider la réponse. e.isComposing/keyCode 229 suffisent à détecter
    // ce premier Entrée (même garde que Kanji seul/Kana ci-dessous). Un flag
    // "composing" maison basé sur compositionstart/compositionend a été retiré
    // le 09/09/2026 : compositionend ne se déclenche pas de façon fiable avec
    // certains IME (bug connu de certains navigateurs), ce qui bloquait Entrée
    // en permanence après une composition ratée -- la réponse ne s'affichait
    // plus jamais tant qu'on ne cliquait pas "Valider" à la souris.
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.isComposing || e.keyCode === 229) return;
      submit();
    });
  } else {
    // 09/09/2026 : focus natif sur "Mot suivant" -> Entrée l'active direct
    // (comportement standard d'un <button> focus), pour enchaîner les mots
    // au clavier sans repasser par la souris entre chaque mot. Le focus est
    // différé d'un tick : sans ça, le relâchement (keyup) du même Entrée
    // qui vient de valider la réponse arrivait sur ce bouton fraîchement
    // focus et le cliquait aussitôt -- la réponse n'était jamais vue, on
    // sautait direct au mot suivant. Il faut un DEUXIÈME appui, séparé.
    const nextBtn = $('#btnNextWord');
    setTimeout(() => nextBtn.focus(), 0);
    nextBtn.addEventListener('click', () => {
      quizSession.index++;
      quizSession.submitted = false;
      quizSession.warning = null;
      quizSession.usedSpectral = false;
      renderReview();
    });
  }

  $('#btnQuitQuiz').addEventListener('click', () => {
    quizSession = null;
    switchView('dashboard'); // retour au tableau (demande de Paul 17/10/2026)
  });
}

// (28/09/2026, demande de Paul) La page Statistiques a ete supprimee : le
// tableau de bord permet desormais de lancer Ecriture/Traduction/Vocabulaire
// directement depuis la modale de semaine. getWorstWords() (plus haut dans
// ce fichier) est conservee : c'est une fonction utilitaire generale, pas
// liee a la page en elle-meme, gardee au cas ou ces donnees (mots les plus
// rates) soient un jour resurfacees ailleurs (ex. dans le tableau de bord).

// ============================================================
// Applications (téléchargement des versions Mac/Windows)
// ============================================================
function detectPlatform() {
  const ua = navigator.userAgent || '';
  const plat = navigator.platform || '';
  if (/Mac|iPhone|iPad|iPod/.test(plat) || /Macintosh/.test(ua)) return 'mac';
  if (/Win/.test(plat) || /Windows/.test(ua)) return 'win';
  return 'other';
}

function renderDownload() {
  const detected = detectPlatform();
  const APP_VERSION = '1.2.0';
  // Les installeurs sont heberges sur les Releases GitHub et non sur Netlify :
  // ils pesaient 166 Mo sur 168, soit 98,7 % de chaque deploiement, et ils
  // repartaient en entier a chaque changement d'une ligne de CSS.
  const RELEASES = 'https://github.com/KVTADM/kanji-vocab-trainer-web/releases/download/v' + APP_VERSION;
  const RELEASE_DATE = '22 septembre 2026';
  $('#view-download').innerHTML = `
    <h2>Applications</h2>
    <div class="card">
      <p style="font-size:13.5px; color:var(--ink); line-height:1.6;">
        En plus de cette version web, KVT existe en version bureau — 100% locale,
        gratuite, sans compte requis. Choisis ton système :
      </p>
      <p style="font-size:12.5px; color:var(--accent-bright); font-weight:700; margin:10px 0 2px;">
        Dernière version : ${APP_VERSION} · ${RELEASE_DATE}
      </p>
      <p style="font-size:12px; color:var(--muted); margin:0; line-height:1.6;">
        Nouveau dans la 1.1 : module JLPT N3 (367 kanji, 683 mots). Après installation,
        la version s'affiche aussi dans l'app (Réglages) pour confirmer que tu as bien la 1.1.
      </p>
    </div>
    <div class="download-grid">
      <div class="download-card ${detected === 'mac' ? 'recommended' : ''}" id="downloadCardMac">
        <div class="download-icon">🍎</div>
        <h3>macOS</h3>
        <p>Apple Silicon (M1/M2/M3/M4). Fichier .dmg.</p>
        <p class="download-version">Version ${APP_VERSION}</p>
        <a class="primary download-btn" id="btnDownloadMac" href="${RELEASES}/KVT-Mac.dmg">Télécharger pour Mac · v${APP_VERSION}</a>
        ${detected === 'mac' ? '<div class="download-tag">Recommandé pour ton appareil</div>' : ''}
      </div>
      <div class="download-card ${detected === 'win' ? 'recommended' : ''}" id="downloadCardWin">
        <div class="download-icon">🪟</div>
        <h3>Windows</h3>
        <p>Windows 10/11 (64 bits). Fichier .exe.</p>
        <p class="download-version">Version ${APP_VERSION}</p>
        <a class="primary download-btn" id="btnDownloadWin" href="${RELEASES}/KVT-Windows.exe">Télécharger pour Windows · v${APP_VERSION}</a>
        ${detected === 'win' ? '<div class="download-tag">Recommandé pour ton appareil</div>' : ''}
      </div>
    </div>
    <div class="card">
      <h3>À savoir avant d'installer</h3>
      <p style="font-size:12px; color:var(--muted); line-height:1.6;">
        L'app n'étant pas signée par un compte développeur payant (Apple/Microsoft),
        ton système affichera un avertissement de sécurité au premier lancement —
        c'est normal, pas un virus. Sur Mac : clic droit sur l'app → Ouvrir → Ouvrir
        (une seule fois). Sur Windows : "Informations complémentaires" → "Exécuter
        quand même" dans la fenêtre SmartScreen.
      </p>
      <p style="font-size:12px; color:var(--muted); line-height:1.6; margin-top:8px;">
        Sur Mac (puces M1/M2/M3/M4), il arrive que le clic droit → Ouvrir ne suffise
        pas et que macOS affiche à la place "l'app est endommagée et ne peut pas être
        ouverte" — ce n'est pas un fichier corrompu, juste Gatekeeper qui bloque une
        app non signée. Solution : ouvre Terminal (Applications → Utilitaires), tape
        <code>xattr -cr </code> (avec l'espace après), glisse l'app "Kanji Vocab
        Trainer" dans la fenêtre du Terminal pour compléter le chemin, puis appuie
        sur Entrée. Relance ensuite l'app normalement.
      </p>
      <p style="font-size:12px; color:var(--muted); line-height:1.6; margin-top:8px;">
        Ces versions bureau sont indépendantes de ton compte web : tes données
        (vocabulaire, scores) restent stockées localement sur chaque appareil, pas
        liées à ce compte en ligne.
      </p>
    </div>
  `;

  // L'ancien test d'existence par requête HEAD a disparu avec le passage aux
  // Releases GitHub : la requête part vers un autre domaine et se fait bloquer
  // par la politique d'origine, donc elle échouait toujours et désactivait le
  // bouton même quand le fichier existait. Les deux binaires sont publiés
  // ensemble, à la même version : si l'un est là, l'autre aussi.
}

// ============================================================
// Réglages
// ============================================================
function renderSettings() {
  const s = DB.settings;
  const isPro = !!(window.accountUser && window.accountUser.isPro);
  $('#view-settings').innerHTML = `
    <h2>Réglages</h2>
    <div class="card">
      <h3>Présence en ligne</h3>
      <label style="display:flex; gap:8px; align-items:flex-start; font-size:13px; line-height:1.5;">
        <input type="checkbox" id="chkApparaitreEnLigne" ${window.kvtPresence && window.kvtPresence.estMasque() ? '' : 'checked'}>
        <span>Apparaître en ligne pour mes amis. Rien n'est enregistré : la présence disparaît dès que tu fermes ou masques l'onglet. Décoché, tu es compté dans le total sans qu'on puisse te reconnaître.</span>
      </label>
    </div>
    <div class="card">
      <h3>Barème</h3>
      <p style="font-size:12px; color:var(--muted); line-height:1.6;">
        Chaque mot vaut jusqu'à <strong style="color:var(--ink);">${s.pointsPerWord} points</strong> —
        un barème fixe, identique pour tout le monde (app Mac, version amis,
        web), pour que le classement de la classe reste comparable entre
        tous. Le score d'un mot est proportionnel à la ressemblance entre ta
        réponse et la bonne réponse (distance de Levenshtein : nombre de
        lettres à ajouter/retirer/changer pour passer de l'une à l'autre).
        Réponse exacte = tous les points ; plus il y a de différences, moins
        tu en gagnes.
      </p>
    </div>
    <div class="card">
      <h3>Mode de révision</h3>
      <div class="form-row">
        <label style="flex-direction:row; align-items:center; gap:8px; text-transform:none; font-size:14px; color:var(--ink);">
          <input type="checkbox" id="setHardcoreMode" ${s.hardcoreMode ? 'checked' : ''}/>
          Mode hardcore
        </label>
      </div>
      <p style="font-size:12px; color:var(--muted); line-height:1.6;">
        Pendant une session : aucun indice sur le kanji avant de répondre, et aucune lecture/correction
        affichée mot par mot. Toute la correction (lectures, sens, points) n'apparaît qu'à la toute fin
        de la session, une fois tous les mots passés.
      </p>
      <div class="form-row" style="margin-top:14px;">
        <label style="flex-direction:row; align-items:center; gap:8px; text-transform:none; font-size:14px; color:var(--ink);">
          <input type="checkbox" id="setSpectralMode" ${s.spectralMode ? 'checked' : ''}/>
          Mode facile (spectral)
        </label>
      </div>
      <p style="font-size:12px; color:var(--muted); line-height:1.6;">
        Fait apparaître un bouton 👁 à côté du champ de saisie pendant une session : en le maintenant
        appuyé, la bonne réponse s'affiche en transparence par-dessus le champ, pour t'aider à t'en
        souvenir. Si tu l'utilises sur un mot, ce mot rapporte 0 point (comme une mauvaise réponse).
        Indisponible en mode hardcore (qui masque toute correction avant la fin de la session).
      </p>
    </div>
    <div class="card">
      <h3>Raccourci clavier</h3>
      <p style="font-size:12px; color:var(--muted); line-height:1.6;">
        Touche pour passer à la question suivante <strong>une fois que tu as répondu</strong>, dans tous les tests
        (elle ne fait rien pendant que tu tapes ta réponse). Entrée fonctionne toujours en plus.
      </p>
      <div class="form-row" style="align-items:center; gap:10px; flex-wrap:wrap;">
        <span id="toucheSuivantEtat">Touche actuelle : <strong>${escapeHtml(libelleToucheSuivant(s.toucheSuivant))}</strong></span>
        <button class="secondary" id="btnToucheSuivant" type="button">Changer la touche</button>
        <button class="secondary" id="btnToucheSuivantDefaut" type="button">Par défaut (→)</button>
        <button class="secondary" id="btnToucheSuivantAucune" type="button">Désactiver</button>
      </div>
    </div>
    <div class="card">
      <h3>Thème</h3>
      <div class="form-row">
        <label>Palette de couleurs
          <select id="setTheme">
            <option value="dark" ${(!s.theme || s.theme === 'dark') ? 'selected' : ''}>Sombre (par défaut)</option>
            <option value="light" ${s.theme === 'light' ? 'selected' : ''}>Clair</option>
            ${[
              ['sakura', 'Sakura — cerisiers'],
              ['sumi', 'Sumi — encre et washi'],
              ['ai', 'Ai — mer et indigo'],
              ['momiji', 'Momiji — érables d\'automne'],
              ['take', 'Take — bambou']
            ].map(([id, nom]) => {
              // Le raccourci Pro (debloque = isPro || ...) a ete retire le
              // 23/09/2026 (demande de Paul : "pas a les avoir par defaut") --
              // les 5 palettes decoratives ne s'obtiennent plus qu'en pieces
              // dans la Boutique, abonnement Pro ou non. Sombre et Clair
              // restent gratuits pour tout le monde, inchange.
              const debloque = typeof themeDebloqueParPieces === 'function' && themeDebloqueParPieces(id);
              return `
              <option value="${id}" ${s.theme === id ? 'selected' : ''} ${debloque ? '' : 'disabled'}>${nom}${debloque ? '' : ' 🔒'}</option>
            `;
            }).join('')}
          </select>
        </label>
      </div>
      <p style="font-size:13px; color:var(--muted); line-height:1.6;">
        Sombre et Clair sont gratuits — le mode clair est une question de
        confort visuel, pas un supplément. Les cinq palettes décoratives se
        débloquent une à une dans la Boutique avec des pièces d'or gagnées
        en révisant, Pro ou pas : l'abonnement ne les inclut pas.
      </p>
    </div>
    <div class="card">
      <h3>Export pour Anki</h3>
      ${`
        <p style="font-size:13px; color:var(--muted); line-height:1.6;">
          Génère un fichier avec tout ton vocabulaire, à importer dans
          l'app Anki (gratuite, sur ordinateur ou mobile).
        </p>
        <ol style="font-size:13px; color:var(--muted); line-height:1.8; padding-left:18px; margin:8px 0;">
          <li>Clique sur le bouton ci-dessous : un fichier <code>.txt</code> est téléchargé.</li>
          <li>Ouvre l'app Anki (pas installée ? <a href="https://apps.ankiweb.net/" target="_blank" rel="noopener" style="color:var(--accent);">télécharge-la ici</a>, c'est gratuit).</li>
          <li>Dans Anki : menu <strong>Fichier → Importer</strong>, puis choisis le fichier téléchargé.</li>
          <li>Anki propose automatiquement les bonnes colonnes (mot / lecture+sens / tags) et un type de note "Basique" — tu n'as rien à changer, clique juste sur <strong>Importer</strong>.</li>
        </ol>
        <p style="font-size:12px; color:var(--muted-dim); line-height:1.6;">
          Dans le fichier : le mot japonais devient le recto de la carte, la
          lecture et le sens le verso, et le semestre/semaine un tag
          (pratique pour filtrer dans Anki).
        </p>
        <button class="secondary" id="btnExportAnki">Exporter pour Anki (.txt)</button>
      `}
    </div>
    <div class="card">
      <h3>Sauvegarde des données</h3>
      <p style="font-size:13px; color:var(--muted);">Sauvegarde automatique locale à chaque action. Pense à exporter une copie de temps en temps.</p>
      <div class="form-row">
        <button class="secondary" id="btnExport">Exporter une sauvegarde</button>
        <button class="secondary" id="btnImport">Importer une sauvegarde</button>
        <button class="danger" id="btnReset">Réinitialiser toutes les données</button>
      </div>
    </div>
  `;

  $('#setHardcoreMode').addEventListener('change', async (e) => {
    s.hardcoreMode = e.target.checked;
    await persist();
    showToast(s.hardcoreMode ? 'Mode hardcore activé' : 'Mode hardcore désactivé');
  });

  const majToucheSuivant = () => { $('#toucheSuivantEtat').innerHTML = 'Touche actuelle : <strong>' + escapeHtml(libelleToucheSuivant(s.toucheSuivant)) + '</strong>'; };
  const fixerToucheSuivant = async (code) => { s.toucheSuivant = code; await persist(); majToucheSuivant(); showToast(code ? 'Touche enregistrée : ' + libelleToucheSuivant(code) : 'Raccourci désactivé'); };
  $('#btnToucheSuivantDefaut').addEventListener('click', () => fixerToucheSuivant(TOUCHE_SUIVANT_DEFAUT));
  $('#btnToucheSuivantAucune').addEventListener('click', () => fixerToucheSuivant(''));
  $('#btnToucheSuivant').addEventListener('click', () => {
    $('#toucheSuivantEtat').innerHTML = 'Appuie sur la touche voulue (une seule touche) <button class="secondary" id="btnToucheAnnuler" type="button">Annuler</button>';
    let modSeule = null;
    const fin = () => { document.removeEventListener('keydown', kd, true); document.removeEventListener('keyup', ku, true); };
    // Maj / Ctrl / Alt / Cmd seuls : on les valide au RELACHEMENT, sans autre touche entre-temps.
    const kd = (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      if (ev.repeat) return;
      if (/^(Shift|Control|Alt|Meta)/.test(ev.code)) { modSeule = ev.code; return; }
      if (ev.ctrlKey || ev.metaKey || ev.altKey) { modSeule = null; showToast('Une seule touche à la fois (sans Ctrl / Alt / Cmd)'); return; }
      modSeule = null;
      if (!toucheSuivantValide(ev.code)) { showToast('Cette touche n\u2019est pas reconnue par le navigateur, essaie-en une autre'); return; }
      fin(); fixerToucheSuivant(ev.code);
    };
    const ku = (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      if (modSeule && ev.code === modSeule) { const c = normaliserToucheSuivant(modSeule); fin(); fixerToucheSuivant(c); }
    };
    document.addEventListener('keydown', kd, true);
    document.addEventListener('keyup', ku, true);
    $('#btnToucheAnnuler').addEventListener('click', () => { fin(); majToucheSuivant(); });
  });

  $('#setSpectralMode').addEventListener('change', async (e) => {
    s.spectralMode = e.target.checked;
    await persist();
    showToast(s.spectralMode ? 'Mode facile activé' : 'Mode facile désactivé');
  });

  // Thème et export Anki sont désormais rendus pour tout le monde : leurs
  // gestionnaires doivent donc l'être aussi, sinon les contrôles s'affichent
  // sans rien faire. Le seul verrou Pro restant est l'option Sakura, marquée
  // `disabled` dans le sélecteur — un utilisateur gratuit ne peut pas la
  // choisir, et la sécurité réelle du Pro reste côté serveur (RLS).
  $('#setTheme').addEventListener('change', async (e) => {
    s.theme = e.target.value;
    applyTheme();
    await persist();
    showToast('Thème changé');
  });
  $('#btnExportAnki').addEventListener('click', () => {
    exportAnkiTsv();
    showToast('Export Anki généré');
  });

  $('#btnExport').addEventListener('click', async () => {
    const res = await window.api.exportBackup(DB);
    if (res.ok) showToast('Sauvegarde exportée');
  });

  $('#btnImport').addEventListener('click', async () => {
    const res = await window.api.importBackup();
    if (res.ok) {
      DB = res.data;
      applyTheme();
      showToast('Sauvegarde importée');
      renderCurrentView();
    }
  });

  $('#btnReset').addEventListener('click', async () => {
    if (!confirm('Réinitialiser toutes les données ? Cette action est irréversible (fais un export avant si besoin).')) return;
    DB = await window.api.resetToDefault();
    browsingWeek = null;
    applyTheme();
    showToast('Données réinitialisées');
    renderCurrentView();
  });
}

// ---------- Export Anki (Pro) ----------
// Fichier texte tabulé (pas un vrai .apkg) : plus simple et 100% fiable —
// Anki (Fichier > Importer) détecte lui-même les colonnes grâce aux
// directives #separator/#html/#columns en tête de fichier.
function escapeTsvField(str) {
  // Une tabulation ou un retour à la ligne dans un champ casserait
  // l'alignement des colonnes — on les neutralise plutôt que de risquer un
  // import Anki mal découpé.
  return String(str || '').replace(/\t/g, ' ').replace(/\r?\n/g, ' ');
}

function exportAnkiTsv() {
  const lines = ['#separator:tab', '#html:true', '#columns:Front,Back,Tags'];
  DB.vocab.forEach(v => {
    const g = getKanjiGroup(v.kanjiGroupId);
    const front = escapeTsvField(v.mot);
    const back = escapeTsvField(`<b>${v.lecture}</b>${v.sens ? `<br><i>${escapeHtml(v.sens)}</i>` : ''}`);
    const tag = g ? `${g.semesterId}_S${g.week}` : 'sans_semaine';
    lines.push(`${front}\t${back}\t${tag}`);
  });
  const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `kvt-export-anki-${today}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ---------- Thèmes (Pro) ----------
// Appliqué systématiquement (même sans compte Pro actif) pour que le choix
// déjà fait ne "saute" pas au chargement — seul le CHANGEMENT de thème est
// verrouillé derrière isPro, dans Réglages.
function applyTheme() {
  document.documentElement.dataset.theme = (DB.settings && DB.settings.theme) || 'dark';
}

// ============================================================
// Démarrage
// ============================================================
// Un lien reçu par mail (réinitialisation de mot de passe, confirmation
// d'inscription...) déjà utilisé, expiré, ou invalide ne déclenche PAS
// PASSWORD_RECOVERY : Supabase redirige quand même vers l'app (redirectTo),
// mais avec "#error=...&error_code=...&error_description=..." dans l'URL au
// lieu d'ouvrir une session. Sans traitement, ça n'affichait RIEN :
// l'utilisateur atterrissait sur l'app sans le moindre indice que son lien
// avait un problème (signalé par un cas réel le 25/09/2026 : lien fonctionnel
// au 1er clic mais "invalid or expired" en cas de reclic, ex. lien ouvert
// deux fois ou pré-visité par un scanner de sécurité de la messagerie).
// Cette fonction détecte ce cas, prépare le message pour l'onglet Compte
// (voir kvtAuthErrorMessage dans account.js) et nettoie l'URL pour qu'un
// simple rechargement de page ne le réaffiche pas indéfiniment.
function traiterErreurAuthDansUrl() {
  const brut = location.hash.replace(/^#/, '');
  if (!/(^|&)error=/.test(brut)) return false;
  const params = new URLSearchParams(brut);
  const code = params.get('error_code') || '';
  const description = params.get('error_description') || '';
  if (code === 'otp_expired') {
    kvtAuthErrorMessage = "Ce lien a expiré ou a déjà été utilisé. Redemande un nouveau lien depuis « Mot de passe oublié ? ».";
  } else {
    kvtAuthErrorMessage = description || "Ce lien n'est plus valide. Redemande un nouveau lien depuis « Mot de passe oublié ? ».";
  }
  // Efface le hash pour qu'un rechargement de page (ou un retour arrière du
  // navigateur) ne retombe pas sur cette même erreur en boucle.
  history.replaceState(null, '', location.pathname + location.search);
  return true;
}

async function init() {
  DB = await window.api.loadData();
  recalculerMeilleursResultats();
  applyTheme();
  brancherBoutonRecommencer();
  // [data-view] uniquement : la barre latérale contient aussi un vrai lien
  // (« L'idée du projet ») qui n'est pas une vue de l'app. Sans ce filtre, il
  // recevrait ce gestionnaire et appellerait switchView(undefined).
  $$('.nav-btn[data-view]').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  // La page d'accueil est le premier ecran : c'est elle qui dit ce qui a
  // bouge depuis la derniere session. Une ancre connue (/app/#decks) permet
  // d'arriver directement sur une categorie — c'est ce qui rend cliquable le
  // bouton "Parcourir les decks" de la page d'accueil publique. Une ancre
  // inconnue est ignoree plutot que de vider l'ecran.
  // « communaute » n'a plus de bouton depuis que le logo la remplace : elle
  // est ajoutee a la main, sinon `/app/#communaute` serait rejete comme une
  // ancre inconnue.
  const vuesConnues = new Set($$('.nav-btn[data-view]').map(b => b.dataset.view));
  vuesConnues.add('communaute');
  // Un lien de mail invalide/expiré prend le pas sur le routage normal par
  // ancre : "#error=..." ne correspond a aucune vue connue de toute facon,
  // mais autant etre explicite plutot que de compter sur ce hasard.
  const erreurAuth = traiterErreurAuthDansUrl();
  const ancre = decodeURIComponent(location.hash.replace(/^#/, ''));
  // Lien de salon (/app/?salon=CODE) : on ouvre l'onglet Parties, code déjà saisi.
  const veutSalon = /[?&]salon=/.test(location.search);
  kvtNavSansHistorique = true;
  switchView(erreurAuth ? 'account' : (veutSalon ? 'parties' : (vuesConnues.has(ancre) ? ancre : 'communaute')));
  kvtNavSansHistorique = false;
  if (typeof history !== 'undefined' && history.replaceState) {
    try { history.replaceState({ kvtVue: currentView }, ''); } catch (e) { /* facultatif */ }
  }
  window.addEventListener('popstate', kvtRetourNavigateur);

  // Signal de mesure : quelqu'un a ouvert l'application, pas seulement
  // affiche une page. C'est le premier palier qui distingue un visiteur
  // curieux d'un simple clic paye.
  if (window.kvtMesure) window.kvtMesure.noter('app_ouverte');
}

document.addEventListener('DOMContentLoaded', init);

// Touche "question suivante" (reglage Reglages > Raccourci clavier).
//  - reponse deja donnee : passe au mot suivant ;
//  - pas encore de reponse : passe la question (0 point, correction affichee), meme si le curseur est dans le champ
//    (pour les touches qui ne servent pas a taper : Maj, Ctrl, Alt, Cmd, Echap, Tab, F1-F12, Verr. Maj) ;
//    une touche de saisie (lettre, Espace, Entree, fleches...) n'agit pas dans un champ, pour ne pas gener la frappe.
// Maj / Ctrl / Alt / Cmd seuls agissent au RELACHEMENT, sans autre touche entre-temps (Ctrl+C, Maj+lettre ne declenchent rien).
let kvtModifArme = false;
function actionToucheSuivante(e) {
  if (typeof quizSession === 'undefined' || !quizSession || currentView !== 'review') return false;
  const cible = e.target;
  if (quizSession.submitted) {
    if (cible && /^(INPUT|TEXTAREA|SELECT)$/.test(cible.tagName)) return false;
    const bouton = document.querySelector('#view-review [id^="btnNext"]');
    if (!bouton) return false;
    bouton.click();
    return true;
  }
  if (typeof window.kvtPasserCourant !== 'function') return false;
  const dansChamp = cible && /^(INPUT|TEXTAREA|SELECT)$/.test(cible.tagName);
  const code = DB.settings.toucheSuivant;
  const nePermetPasDeTaper = /^(Shift|Control|Alt|Meta|Escape|Tab|CapsLock|F\d{1,2})$/.test(code);
  if (dansChamp && !nePermetPasDeTaper) return false;
  window.kvtPasserCourant();
  return true;
}
document.addEventListener('keydown', (e) => {
  const code = typeof DB !== 'undefined' && DB && DB.settings ? DB.settings.toucheSuivant : '';
  if (!code) return;
  const touche = normaliserToucheSuivant(e.code);
  const modifSeule = /^(Shift|Control|Alt|Meta)$/.test(code);
  if (modifSeule) { kvtModifArme = !e.repeat && touche === code ? true : (touche === code ? kvtModifArme : false); return; }
  if (e.defaultPrevented || e.repeat || touche !== code) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return; // ne detourne pas les raccourcis du navigateur
  if (typeof quizSession !== 'undefined' && quizSession && quizSession.submitted && e.target && e.target.tagName === 'BUTTON' && /^(Enter|NumpadEnter|Space)$/.test(code)) return; // le navigateur declenche deja le bouton
  if (actionToucheSuivante(e)) e.preventDefault();
});
document.addEventListener('keyup', (e) => {
  const code = typeof DB !== 'undefined' && DB && DB.settings ? DB.settings.toucheSuivant : '';
  if (!code || !/^(Shift|Control|Alt|Meta)$/.test(code) || normaliserToucheSuivant(e.code) !== code) return;
  if (!kvtModifArme) return;
  kvtModifArme = false;
  actionToucheSuivante(e);
});


// Bulles « i » : l'infobulle est un élément flottant (position: fixed) ajouté
// au <body>, donc jamais coupé par le défilement/overflow de la modale.
function brancherAideBulles() {
  const masquer = () => { const p = document.getElementById('aideFlottante'); if (p) p.remove(); };
  const montrer = (b) => {
    masquer();
    const p = document.createElement('div');
    p.id = 'aideFlottante'; p.className = 'aide-flottante'; p.setAttribute('role', 'tooltip');
    p.textContent = b.dataset.aide || '';
    document.body.appendChild(p);
    const r = b.getBoundingClientRect();
    const w = p.offsetWidth, h = p.offsetHeight, m = 8;
    let left = Math.min(Math.max(m, r.left + r.width / 2 - w / 2), window.innerWidth - w - m);
    let top = r.top - h - 8;
    if (top < m) top = r.bottom + 8;
    p.style.left = left + 'px'; p.style.top = top + 'px';
  };
  $$('.aide-bulle').forEach(b => {
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); document.getElementById('aideFlottante') ? masquer() : montrer(b); });
    b.addEventListener('mouseenter', () => montrer(b));
    b.addEventListener('mouseleave', masquer);
    b.addEventListener('focus', () => montrer(b));
    b.addEventListener('blur', masquer);
  });
}
