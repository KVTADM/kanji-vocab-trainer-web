// ---------- Leçons de grammaire (19/12/2026, demande de Paul) ----------
// Une leçon par test du tableau Grammaire (données : lecons-data.js, générées par
// generateurs/grammaire/build.py). On l'ouvre depuis la page « Leçons », depuis la carte du test
// (bouton « Leçon ») ou après une réponse (« Revoir la leçon »), dans une fenêtre qui n'interrompt
// pas le test. Les tests qui n'ont pas encore de leçon complète affichent une fiche courte tirée
// des rappels de cours.

let leconOuverte = null;       // page Leçons : id du thème affiché, ou null pour la liste
let leconsOnglet = 'cursus';

function leconDe(themeId) {
  const L = typeof window !== 'undefined' && window.KVT_LECONS;
  return (L && L[themeId]) || null;
}
function leconTheme(themeId) { return PRATIQUE_THEMES.find(t => t.id === themeId) || null; }
function leconSection(themeId) {
  const t = leconTheme(themeId);
  return t ? GRAMMAIRE_SECTIONS.find(s => s.id === t.section) : null;
}
// Fiche courte : les points (sujet + rappel) distincts des questions du test.
function leconFicheCourte(themeId) {
  const vus = new Set(), points = [];
  PRATIQUE_VOCAB.filter(v => v.theme === themeId).forEach(v => {
    const k = v.sujet + '|' + v.rappel;
    if (vus.has(k)) return;
    vus.add(k);
    points.push({ titre: v.sujet, texte: v.rappel });
  });
  return points;
}
function leconExempleHtml(e) {
  const furi = e[2] ? furiganaPhrase(e[0], e[2], null) : null;
  return `<li class="lecon-ex"><div class="lecon-ex__jp" lang="ja"><span class="lecon-ex__texte">${furi || escapeHtml(e[0])}</span>${typeof boutonAudio === 'function' ? boutonAudio(e[0], 'Écouter') : ''}</div><div class="lecon-ex__fr">${escapeHtml(e[1])}</div></li>`;
}
function leconTableauHtml(t) {
  return `<div class="lecon-tableau"><table><thead><tr>${t.tete.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
    <tbody>${t.lignes.map(l => `<tr>${l.map(c => `<td lang="ja">${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function htmlLecon(themeId, opts) {
  const o = opts || {};
  const t = leconTheme(themeId), sec = leconSection(themeId), L = leconDe(themeId);
  const n = PRATIQUE_VOCAB.filter(v => v.theme === themeId).length;
  let h = `<div class="lecon">
    <div class="lecon__surtitre">${escapeHtml(sec ? sec.label : '')}</div>
    <h2 class="lecon__titre">${escapeHtml(t ? t.label : themeId)}</h2>`;
  if (L) {
    h += `<div class="lecon__idee"><span class="lecon__etiquette">L'idée</span><p>${escapeHtml(L.idee)}</p></div>`;
    L.points.forEach((p, i) => {
      h += `<section class="lecon__point"><h3><span class="lecon__num">${i + 1}</span>${escapeHtml(p.titre)}</h3>
        <p>${escapeHtml(p.texte)}</p>
        ${p.tableau ? leconTableauHtml(p.tableau) : ''}
        ${p.exemples && p.exemples.length ? `<div class="lecon__sous">Exemples</div><ul class="lecon-exemples">${p.exemples.map(leconExempleHtml).join('')}</ul>` : ''}
        ${p.pieges && p.pieges.length ? `<div class="lecon__pieges"><div class="lecon__sous">Attention</div><ul>${p.pieges.map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul></div>` : ''}
      </section>`;
    });
    h += `<div class="lecon__resume"><span class="lecon__etiquette">À retenir</span><ul>${L.resume.map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul></div>`;
  } else {
    h += `<div class="lecon__idee lecon__idee--fiche"><span class="lecon__etiquette">Fiche courte</span><p>La leçon complète de ce test arrive bientôt. En attendant, voici les points travaillés.</p></div>`;
    leconFicheCourte(themeId).forEach((p, i) => {
      h += `<section class="lecon__point"><h3><span class="lecon__num">${i + 1}</span>${escapeHtml(p.titre)}</h3><p>${escapeHtml(p.texte)}</p></section>`;
    });
  }
  h += `<div class="lecon__actions">
    ${o.sansTest ? '' : `<button type="button" class="primary" data-lecon-test="${escapeHtml(themeId)}">Faire le test (${n} questions)</button>`}
    ${o.retour ? `<button type="button" class="secondary" id="btnLeconsRetour">Toutes les leçons</button>` : ''}
    ${o.fermer ? `<button type="button" class="secondary" data-lecon-fermer>Fermer</button>` : ''}
  </div></div>`;
  return h;
}
function leconLancerTest(themeId) {
  fermerLeconModal();
  startPratiqueQuiz(themeId, false);
  reviewPickerMode = 'pratique';
  switchView('review');
  window.scrollTo({ top: 0 });
}

// ----- Fenêtre (depuis une carte ou pendant un test) -----
function ouvrirLeconModal(themeId) {
  fermerLeconModal();
  const enTest = typeof quizSession !== 'undefined' && quizSession && quizSession.mode === 'pratique' && currentView === 'review';
  const fond = document.createElement('div');
  fond.className = 'lecon-modal';
  fond.id = 'leconModal';
  fond.setAttribute('role', 'dialog');
  fond.setAttribute('aria-modal', 'true');
  fond.innerHTML = `<div class="lecon-modal__boite"><button type="button" class="lecon-modal__x" data-lecon-fermer aria-label="Fermer">×</button>${htmlLecon(themeId, { fermer: true, sansTest: enTest })}</div>`;
  document.body.appendChild(fond);
  document.body.classList.add('lecon-modal-ouverte');
  fond.addEventListener('click', e => { if (e.target === fond) fermerLeconModal(); });
  const x = fond.querySelector('.lecon-modal__x');
  if (x) x.focus();
}
function fermerLeconModal() {
  const m = document.getElementById('leconModal');
  if (m) m.remove();
  document.body.classList.remove('lecon-modal-ouverte');
}
// Délégation (phase de capture) : un bouton « Leçon » posé sur une carte de test ne lance pas le test.
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('[data-lecon], [data-lecon-test], [data-lecon-fermer]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  if (b.hasAttribute('data-lecon-fermer')) return fermerLeconModal();
  if (b.hasAttribute('data-lecon-test')) return leconLancerTest(b.getAttribute('data-lecon-test'));
  ouvrirLeconModal(b.getAttribute('data-lecon'));
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.getElementById('leconModal')) { e.stopPropagation(); fermerLeconModal(); } }, true);

// Bouton à poser à côté d'une correction ou sur une carte.
function boutonLecon(themeId, texte) {
  if (!themeId || !leconTheme(themeId)) return '';
  return `<button type="button" class="btn-lecon" data-lecon="${escapeHtml(themeId)}">${texte || (leconDe(themeId) ? 'Revoir la leçon' : 'Voir la fiche')}</button>`;
}

// ----- Page « Leçons » -----
function renderLecons() {
  const el = $('#view-lecons');
  if (!el) return;
  if (leconOuverte && leconTheme(leconOuverte)) {
    el.innerHTML = `<div class="lecon-page">${htmlLecon(leconOuverte, { retour: true })}</div>`;
    const r = $('#btnLeconsRetour');
    if (r) r.addEventListener('click', () => { leconOuverte = null; renderLecons(); window.scrollTo({ top: 0 }); });
    return;
  }
  const sections = GRAMMAIRE_SECTIONS.filter(s => s.onglet === leconsOnglet);
  const nbLecons = Object.keys(window.KVT_LECONS || {}).length;
  el.innerHTML = `<h2>Leçons</h2>
    <p class="lecons-intro">Une leçon par test de grammaire : l'idée, comment ça se forme, des exemples traduits et les pièges. ${nbLecons} leçons complètes pour l'instant ; les autres tests ont une fiche courte.</p>
    <div class="mode-toggle lecons-onglets"><button type="button" class="mode-toggle-btn ${leconsOnglet === 'cursus' ? 'active' : ''}" data-lecons-onglet="cursus">Semestres</button><button type="button" class="mode-toggle-btn ${leconsOnglet === 'jlpt' ? 'active' : ''}" data-lecons-onglet="jlpt">JLPT</button></div>
    ${sections.map(sec => `<div class="card lecons-section"><h3>${escapeHtml(sec.label)}</h3><div class="lecons-grille">${sec.themes.map(id => {
      const t = leconTheme(id), complete = !!leconDe(id);
      const score = typeof getPratiqueScoreEntry === 'function' ? getPratiqueScoreEntry(id) : null;
      return `<button type="button" class="lecons-carte ${complete ? '' : 'lecons-carte--fiche'}" data-ouvrir-lecon="${escapeHtml(id)}">
        <span class="lecons-carte__titre">${escapeHtml(t ? t.label : id)}</span>
        <span class="lecons-carte__bas"><span class="lecons-badge ${complete ? 'complete' : ''}">${complete ? 'Leçon' : 'Fiche'}</span>${score && score.best ? `<span class="lecons-score ${classePalierPct(score.best.pct)}">Test : ${formatPct(score.best.pct)}</span>` : ''}</span>
      </button>`;
    }).join('')}</div></div>`).join('')}`;
  $$('#view-lecons [data-lecons-onglet]').forEach(b => b.addEventListener('click', () => { leconsOnglet = b.dataset.leconsOnglet; renderLecons(); }));
  $$('#view-lecons [data-ouvrir-lecon]').forEach(b => b.addEventListener('click', () => { leconOuverte = b.dataset.ouvrirLecon; renderLecons(); window.scrollTo({ top: 0 }); }));
}
