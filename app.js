// ============================================================
// APP.JS — Affichage, navigation, modals, graphiques
// ============================================================

// --- ÉTAT DE L'INTERFACE ---

let editId = null;
let tCnt = 0;
let tabSt = { encours: 'all', anteriorite: 'all', annules: 'all' };

const _cm = new Date().getMonth();
let dashMoisSel = Array.from({ length: _cm + 1 }, (_, i) => i);

let chartBarInst = null;
let chartLineInst = null;

// --- NAVIGATION ---

function showPage(n, el) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + n).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
  if (el) {
    el.classList.add('active');
  } else {
    document.querySelectorAll('.nav-item').forEach(i => {
      if (i.getAttribute('onclick') && i.getAttribute('onclick').includes("'" + n + "'"))
        i.classList.add('active');
    });
  }
  renderAll();
}

// --- RENDU GLOBAL ---

function renderAll() {
  populateDistributeurFilters();
  renderAccueil();
  renderDashboard();
  ['encours', 'anteriorite', 'annules'].forEach(p => renderTable(p));
  const el = document.getElementById('dash-date');
  if (el) el.textContent = new Date().toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const yr = document.getElementById('current-year');
  if (yr) yr.textContent = new Date().getFullYear();
}

// --- FILTRES DISTRIBUTEURS ---

function populateDistributeurFilters() {
  const distrs = [...new Set(deals.map(d => d.distributeur).filter(d => d && d.trim()))].sort();
  ['f-enc-dist', 'f-ant-dist'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const cur = el.value;
    el.innerHTML = '<option value="">Tous les distributeurs</option>' +
      distrs.map(d => `<option ${d === cur ? 'selected' : ''}>${d}</option>`).join('');
  });
}


// --- AUTOCOMPLETION DISTRIBUTEUR ---

/**
 * Initialise l'autocomplétion sur le champ distributeur du formulaire.
 * Propose les distributeurs déjà saisis dans les deals existants.
 */
function initAutocompleteDistributeur() {
  const input = document.getElementById('f-distributeur');
  if (!input) return;

  // Entoure le champ dans un wrapper relatif
  if (!input.parentElement.classList.contains('autocomplete-wrap')) {
    const wrap = document.createElement('div');
    wrap.className = 'autocomplete-wrap';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
  }

  // Crée la liste si elle n'existe pas encore
  let list = document.getElementById('autocomplete-dist-list');
  if (!list) {
    list = document.createElement('div');
    list.id = 'autocomplete-dist-list';
    list.className = 'autocomplete-list';
    list.style.display = 'none';
    input.parentElement.appendChild(list);
  }

  let activeIdx = -1;

  input.addEventListener('input', () => {
    const val = input.value.trim().toLowerCase();
    activeIdx = -1;
    if (!val) { list.style.display = 'none'; return; }

    // Récupère tous les distributeurs uniques déjà saisis
    const suggestions = [...new Set(
      deals.map(d => d.distributeur).filter(d => d && d.trim() && d.toLowerCase().includes(val))
    )].sort().slice(0, 8);

    if (!suggestions.length) { list.style.display = 'none'; return; }

    list.innerHTML = suggestions.map((s, i) =>
      `<div class="autocomplete-item" data-val="${s}" onmousedown="pickDist('${s.replace(/'/g,"\'")}')">
        ${s.replace(new RegExp(val, 'gi'), m => '<strong>' + m + '</strong>')}
      </div>`
    ).join('');
    list.style.display = 'block';
  });

  // Navigation clavier dans la liste
  input.addEventListener('keydown', e => {
    const items = list.querySelectorAll('.autocomplete-item');
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIdx = Math.min(activeIdx + 1, items.length - 1);
      items.forEach((it, i) => it.classList.toggle('active', i === activeIdx));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIdx = Math.max(activeIdx - 1, -1);
      items.forEach((it, i) => it.classList.toggle('active', i === activeIdx));
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      pickDist(items[activeIdx].dataset.val);
    } else if (e.key === 'Escape') {
      list.style.display = 'none';
    }
  });

  // Ferme la liste si on clique ailleurs
  document.addEventListener('click', e => {
    if (!input.parentElement.contains(e.target)) list.style.display = 'none';
  });
}

function pickDist(val) {
  const input = document.getElementById('f-distributeur');
  if (input) input.value = val;
  const list = document.getElementById('autocomplete-dist-list');
  if (list) list.style.display = 'none';
}

// --- PAGE ACCUEIL (KPIs signés + tableau états) ---

function renderAccueil() {
  const yr = new Date().getFullYear();
  const signed = deals.filter(d => getStatus(d) === 'anteriorite' && d.datesigdm && new Date(d.datesigdm).getFullYear() === yr);

  ['chaines', 'preachats', 'td'].forEach(type => {
    const td = signed.filter(d => d.typeachat === type);
    let tot = 0;
    td.forEach(d => { tot += parseAmount(d.montanttotaldeal); });
    const cEl = document.getElementById(`b1-${type}-count`);
    const aEl = document.getElementById(`b1-${type}-amount`);
    if (cEl) cEl.textContent = td.length;
    if (aEl) aEl.textContent = tot > 0 ? tot.toLocaleString('fr-FR', { maximumFractionDigits: 0 }) + ' €' : '0 €';
  });

  const enc = deals.filter(d => getStatus(d) === 'encours');
  const tb = document.getElementById('tb-b2');
  if (!tb) return;

  let html = '';
  ETATS.forEach(etat => {
    const ch = enc.filter(d => d.etat === etat && d.typeachat === 'chaines').length;
    const pr = enc.filter(d => d.etat === etat && d.typeachat === 'preachats').length;
    const td = enc.filter(d => d.etat === etat && d.typeachat === 'td').length;
    const tot = ch + pr + td;
    if (tot === 0) return;
    html += `<tr class="data-row" onclick="openRecap('${etat}')" title="Voir le détail">
      <td>${etatBadge(etat)}</td>
      <td>${ch ? `<span class="badge b-ch">${ch}</span>` : '-'}</td>
      <td>${pr ? `<span class="badge b-pr">${pr}</span>` : '-'}</td>
      <td>${td ? `<span class="badge b-td">${td}</span>` : '-'}</td>
      <td><strong>${tot}</strong></td>
    </tr>`;
  });

  const tCh = enc.filter(d => d.typeachat === 'chaines').length;
  const tPr = enc.filter(d => d.typeachat === 'preachats').length;
  const tTd = enc.filter(d => d.typeachat === 'td').length;
  html += `<tr class="b2-total">
    <td><strong>TOTAL</strong></td>
    <td><span class="badge b-ch">${tCh}</span></td>
    <td><span class="badge b-pr">${tPr}</span></td>
    <td><span class="badge b-td">${tTd}</span></td>
    <td><strong>${tCh + tPr + tTd}</strong></td>
  </tr>`;

  tb.innerHTML = html || '<tr><td colspan="5" class="no-data">Aucun deal en cours</td></tr>';
}

// --- BADGES ---

function typeBadge(t) {
  const m = {
    chaines: '<span class="badge b-ch">CHAÎNES</span>',
    preachats: '<span class="badge b-pr">PRÉACHATS</span>',
    td: '<span class="badge b-td">TD</span>'
  };
  return m[t] || '';
}

function etatBadge(e) {
  const m = {
    'OFFRE A FAIRE': 'b-offre',
    'NEGOCIATION EN COURS': 'b-nego',
    'NEGOCIATION AVANCEE': 'b-negoav',
    'DM ENVOYE SIGNE': 'b-dm',
    'DEAL TERMINE ATTENTE SIGNATURE': 'b-att',
    'DEAL ANNULE': 'b-ann',
    'A VALIDER': 'b-val'
  };
  return `<span class="badge ${m[e] || 'b-val'}">${e || '-'}</span>`;
}

function boolBadge(v) {
  return v === 'OUI'
    ? '<span class="badge" style="background:#e8f5e9;color:#1b5e20">✓ OUI</span>'
    : '<span class="badge" style="background:#fafafa;color:#888;border:1px solid #ddd">✗ NON</span>';
}

// --- TABLEAUX (En cours / Antériorité / Annulés) ---

function renderTable(page) {
  const cfg = {
    encours:    { tb: 'tb-enc', srch: 'srch-enc', ach: 'f-enc-ach', et: 'f-enc-et', dist: 'f-enc-dist', genre: null,         st: 'encours',    pfx: 'enc', cols: 11 },
    anteriorite:{ tb: 'tb-ant', srch: 'srch-ant', ach: 'f-ant-ach', et: null,        dist: 'f-ant-dist', genre: 'f-ant-genre', st: 'anteriorite', pfx: 'ant', cols: 11 },
    annules:    { tb: 'tb-ann', srch: 'srch-ann', ach: null,         et: null,        dist: null,          genre: null,         st: 'annule',      pfx: 'ann', cols: 7  }
  }[page];
  if (!cfg) return;

  let list = deals.filter(d => getStatus(d) === cfg.st);
  const type = tabSt[page] || 'all';
  if (type !== 'all') list = list.filter(d => d.typeachat === type);

  const ach  = cfg.ach   ? document.getElementById(cfg.ach)?.value   : '';  if (ach)   list = list.filter(d => d.acheteur     === ach);
  const et   = cfg.et    ? document.getElementById(cfg.et)?.value    : '';  if (et)    list = list.filter(d => d.etat         === et);
  const dist = cfg.dist  ? document.getElementById(cfg.dist)?.value  : '';  if (dist)  list = list.filter(d => d.distributeur === dist);
  const genre= cfg.genre ? document.getElementById(cfg.genre)?.value : '';  if (genre) list = list.filter(d => (d.titres || []).some(t => t.genre === genre));

  const srch = (document.getElementById(cfg.srch)?.value || '').toLowerCase();
  if (srch) list = list.filter(d =>
    [d.distributeur, d.cessionnaire, d.acheteur, ...(d.titres || []).map(t => (t.titrevf || '') + (t.titreoriginal || ''))]
      .join(' ').toLowerCase().includes(srch)
  );

  // Compteurs des onglets
  const all = deals.filter(d => getStatus(d) === cfg.st);
  const p = cfg.pfx;
  const setC = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setC(`tc-${p}-all`, all.length);
  setC(`tc-${p}-ch`,  all.filter(d => d.typeachat === 'chaines').length);
  setC(`tc-${p}-pr`,  all.filter(d => d.typeachat === 'preachats').length);
  setC(`tc-${p}-td`,  all.filter(d => d.typeachat === 'td').length);

  const tb = document.getElementById(cfg.tb);
  list.sort((a, b) => new Date(b.datesaisie) - new Date(a.datesaisie));

  if (!list.length) {
    tb.innerHTML = `<tr><td colspan="${cfg.cols}" class="no-data">Aucun deal trouvé</td></tr>`;
    return;
  }

  const acts = d => `
    <button class="btn-action btn-view me-1" onclick="event.stopPropagation();viewDeal('${d.id}')"><i class="bi bi-eye"></i></button>
    <button class="btn-action btn-edit me-1" onclick="event.stopPropagation();openModal('${d.id}')"><i class="bi bi-pencil"></i></button>
    ${currentUser?.isAdmin ? `<button class="btn-action" style="color:#dc3545;border-color:#dc3545" onclick="event.stopPropagation();deleteDeal('${d.id}')" title="Supprimer"><i class="bi bi-trash3"></i></button>` : ''}`;
  const tC    = d => `<span class="badge" style="background:#eee;color:#333">${(d.titres || []).length}</span>`;
  const mtot  = d => d.montanttotaldeal ? `<span style="color:#1b5e20;font-weight:600">${d.montanttotaldeal}</span>` : '-';

  // Genres CSA uniques du deal, séparés par virgule
  const genres = d => {
    const gs = [...new Set((d.titres || []).map(t => t.genre).filter(g => g))];
    return gs.length ? `<span style="font-size:.7rem;color:#555">${gs.join(', ')}</span>` : '-';
  };

  tb.innerHTML = list.map(d => {
    if (page === 'encours') return `
      <tr class="data-row" onclick="viewDeal('${d.id}')">
        <td>${fmtDate(d.datesaisie)}</td><td>${typeBadge(d.typeachat)}</td>
        <td>${d.acheteur||'-'}</td><td>${d.distributeur||'-'}</td><td>${d.cessionnaire||'-'}</td>
        <td>${etatBadge(d.etat)}</td><td>${genres(d)}</td>
        <td>${mtot(d)}</td><td>${tC(d)}</td><td>${acts(d)}</td>
      </tr>`;
    if (page === 'anteriorite') return `
      <tr class="data-row" onclick="viewDeal('${d.id}')">
        <td>${fmtDate(d.datesaisie)}</td><td>${typeBadge(d.typeachat)}</td>
        <td>${d.acheteur||'-'}</td><td>${d.distributeur||'-'}</td><td>${d.cessionnaire||'-'}</td>
        <td>${fmtDate(d.datesigdm)}</td><td>${genres(d)}</td>
        <td>${mtot(d)}</td><td>${tC(d)}</td><td>${acts(d)}</td>
      </tr>`;
    return `
      <tr class="data-row" onclick="viewDeal('${d.id}')">
        <td>${fmtDate(d.datesaisie)}</td><td>${typeBadge(d.typeachat)}</td>
        <td>${d.acheteur||'-'}</td><td>${d.distributeur||'-'}</td><td>${d.cessionnaire||'-'}</td>
        <td>${tC(d)}</td><td>${acts(d)}</td>
      </tr>`;
  }).join('');
}

function setTab(page, type, el) {
  tabSt[page] = type;
  el.closest('.tabs').querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  renderTable(page);
}

// --- MODAL DEAL (Nouveau / Modifier) ---

function openModal(id) {
  editId = id || null;
  tCnt = 0;
  resetForm();
  if (id) {
    const d = deals.find(x => x.id === id);
    if (!d) return;
    document.getElementById('modal-title').innerHTML = '<i class="bi bi-pencil me-2"></i>Modifier le Deal';
    fillForm(d);
  } else {
    document.getElementById('modal-title').innerHTML = '<i class="bi bi-plus-circle me-2"></i>Nouveau Deal';
    document.getElementById('f-datesaisie').value = new Date().toISOString().split('T')[0];
    document.getElementById('f-numfa').value = new Date().getFullYear() + '-';
    // Pré-remplit l'acheteur avec l'utilisateur connecté
    if (currentUser) {
      const sel = document.getElementById('f-acheteur');
      // Cherche l'option correspondant au prénom
      const opt = [...sel.options].find(o => o.value === currentUser.nom);
      if (opt) {
        sel.value = currentUser.nom;
        sel.disabled = !currentUser.isAdmin; // Seul l'admin peut changer l'acheteur
      }
    }
  }
  const modalInst = new bootstrap.Modal(document.getElementById('dealModal'));
  modalInst.show();
  // Active l'autocomplétion après l'ouverture du modal
  document.getElementById('dealModal').addEventListener('shown.bs.modal', () => {
    initAutocompleteDistributeur();
  }, { once: true });
}

function resetForm() {
  ['f-datesaisie','f-acheteur','f-typeachat','f-cessionnaire','f-etat','f-distributeur','f-datesigdm','f-numfa','f-nummf'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.tagName === 'SELECT' ? el.value = '' : el.value = ''; }
  });
  document.getElementById('f-anneodm').value = '';
  document.getElementById('f-moisdm').value = '';
  document.getElementById('f-devise').value = 'EUR €';
  document.getElementById('f-validba').checked = false;
  document.getElementById('f-validba').disabled = true;
  document.getElementById('f-datesigdm').disabled = true;
  document.getElementById('f-montanttotaldeal').value = '';
  const c = document.getElementById('titres-container');
  c.innerHTML = '<div class="text-muted text-center py-3" id="tc-placeholder" style="font-size:.8rem"><i class="bi bi-info-circle me-1"></i>Sélectionnez d\'abord un type d\'achat</div>';
  document.getElementById('btn-add-titre').disabled = true;
  const btnMulti = document.getElementById('btn-multi-titre');
  if (btnMulti) btnMulti.disabled = true;
  document.getElementById('arch-alert').style.display = 'none';
  const wrap = document.getElementById('valider-deal-wrap');
  if (wrap) wrap.style.display = 'none';
  tCnt = 0;
}

function fillForm(d) {
  const sv = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
  sv('f-datesaisie', d.datesaisie); sv('f-acheteur', d.acheteur);
  sv('f-typeachat', d.typeachat);   sv('f-cessionnaire', d.cessionnaire);
  sv('f-etat', d.etat);             sv('f-distributeur', d.distributeur);
  sv('f-datesigdm', d.datesigdm);   sv('f-anneodm', d.anneodm || '');
  sv('f-moisdm', d.moisdm || '');   sv('f-numfa', d.numfa);
  sv('f-nummf', d.nummf);           sv('f-devise', d.devise || 'EUR €');
  sv('f-montanttotaldeal', d.montanttotaldeal || '');
  document.getElementById('f-validba').checked = (d.validba === 'OUI');
  document.getElementById('btn-add-titre').disabled = !d.typeachat;
  updateEtatDeps();
  const c = document.getElementById('titres-container');
  c.innerHTML = '';
  tCnt = 0;
  if (d.titres && d.titres.length) { d.titres.forEach(t => addTitre(t)); }
  else if (d.typeachat) { addTitre(); }
  checkArchiving();
  setTimeout(() => {
    document.getElementById('titres-container').querySelectorAll('.tc').forEach(card => {
      const n = card.id.replace('tc-', '');
      calcDDD(n); calcDateFin(n); calcMontant(n); updateSummary(n);
    });
    calcTotalDeal();
  }, 50);
}

function updateFormType() {
  const type = document.getElementById('f-typeachat').value;
  document.getElementById('btn-add-titre').disabled = !type;
  const btnMulti = document.getElementById('btn-multi-titre');
  if (btnMulti) btnMulti.disabled = !type || type !== 'chaines'; // uniquement pour les chaînes
  if (!type) return;
  const c = document.getElementById('titres-container');
  if (!c.querySelector('.tc')) { c.innerHTML = ''; addTitre(); }
}

function updateEtatDeps() {
  const etat  = document.getElementById('f-etat').value;
  const allow = ETAT_DM.includes(etat);
  document.getElementById('f-datesigdm').disabled = !allow;
  document.getElementById('f-validba').disabled   = !allow;

  // Bouton Valider — visible uniquement si état = DM ENVOYE SIGNE
  const wrap = document.getElementById('valider-deal-wrap');
  const btn  = document.getElementById('btn-valider-deal');
  const hint = document.getElementById('valider-deal-hint');
  if (wrap) {
    const isDM = etat === 'DM ENVOYE SIGNE';
    wrap.style.display = isDM ? 'block' : 'none';
    if (isDM) updateValiderBtnState();
  }

  updateTauxBanner();
  checkArchiving();
}

/**
 * Active ou grise le bouton Valider selon les champs requis
 */
function updateValiderBtnState() {
  const btn  = document.getElementById('btn-valider-deal');
  const hint = document.getElementById('valider-deal-hint');
  if (!btn) return;
  const hasDM  = !!document.getElementById('f-datesigdm').value;
  const hasMF  = !!document.getElementById('f-nummf').value;
  const ok     = hasDM && hasMF;
  btn.disabled = !ok;
  if (hint) {
    if (!hasDM && !hasMF) hint.textContent = '— Date signature DM et N° MF requis';
    else if (!hasDM)      hint.textContent = '— Date signature DM requise';
    else if (!hasMF)      hint.textContent = '— N° MF requis';
    else                  hint.textContent  = '';
  }
}

/**
 * Valide le deal depuis le formulaire d'édition
 * Sauvegarde + bascule en Antériorité en une seule action
 */
function validateDealFromForm() {
  const btn = document.getElementById('btn-valider-deal');
  if (btn?.disabled) return;
  if (!confirm('Valider ce deal ?\n\nIl sera sauvegardé et basculé en Antériorité.')) return;

  // Force validba à OUI avant la sauvegarde
  document.getElementById('f-validba').checked = true;
  saveDeal();
  showToast('Deal validé et archivé en Antériorité ✅', 'success');
}

function checkArchiving() {
  const ok = document.getElementById('f-datesigdm').value && document.getElementById('f-nummf').value;
  document.getElementById('arch-alert').style.display = ok ? 'block' : 'none';
}

// --- GESTION DES TITRES ---

function addTitre(data) {
  const type = document.getElementById('f-typeachat').value;
  if (!type) return;
  tCnt++;
  const n = tCnt;
  const d = data || {};
  const c = document.getElementById('titres-container');
  const ph = document.getElementById('tc-placeholder');
  if (ph) ph.remove();

  const rowFlags = `<div class="row g-2 mb-2">
    <div class="col-md-2 chk-col"><div class="chk-wrap"><input class="form-check-input" type="checkbox" id="t${n}-europeen" ${d.europeen==='OUI'?'checked':''}><label for="t${n}-europeen">Européen</label></div></div>
    <div class="col-md-2 chk-col"><div class="chk-wrap"><input class="form-check-input" type="checkbox" id="t${n}-eof" ${d.eof==='OUI'?'checked':''}><label for="t${n}-eof">EOF</label></div></div>
    <div class="col-md-2 chk-col"><div class="chk-wrap"><input class="form-check-input" type="checkbox" id="t${n}-vfex" ${d.vfex==='OUI'?'checked':''}><label for="t${n}-vfex">VF existante</label></div></div>
  </div>`;

  const rowDroits = `<div class="row g-2 mb-2">
    <div class="col-md-3"><label class="form-label">Date début droits</label><input type="date" class="form-control" id="t${n}-dateddd" value="${d.dateddd||''}" oninput="calcDDD(${n});calcDateFin(${n})"></div>
    <div class="col-md-2"><label class="form-label">Durée droits (mois)</label><input type="number" class="form-control" id="t${n}-dureedroits" value="${d.dureedroits||''}" oninput="calcDateFin(${n})"></div>
    <div class="col-md-3"><label class="form-label">Date fin droits</label><input type="date" class="form-control f-calc" id="t${n}-datefin" readonly value="${d.datefin||''}"></div>
    <input type="hidden" id="t${n}-anneeddd" value="${d.anneeddd||''}">
    <input type="hidden" id="t${n}-moisddd" value="${d.moisddd||''}">
  </div>`;

  const rowMontants = `<div class="row g-2 mb-2">
    <div class="col-md-3"><label class="form-label">Prix unitaire</label><input type="number" class="form-control" id="t${n}-prixunit" value="${d.prixunit||''}" oninput="calcMontant(${n})"></div>
    <div class="col-md-3"><label class="form-label">Montant total</label><input type="text" class="form-control f-calc" id="t${n}-montanttot" readonly value="${d.montanttot||''}"></div>
    <div class="col-md-3"><label class="form-label">Montant total €</label><input type="text" class="form-control f-calc" id="t${n}-montanteur" readonly value="${d.montanteur||''}"></div>
  </div>`;

  const rowChaineSvod = `<div class="row g-2 mb-2">
    <div class="col-md-3"><label class="form-label">Chaîne</label>
      <select class="form-select" id="t${n}-chaine" onchange="updGrp(${n})"><option value="">--</option>${chOpts(d.chaine)}</select>
      <input type="hidden" id="t${n}-grpchaine" value="${d.grpchaine||GROUPES[d.chaine]||''}"></div>
    <div class="col-md-2 chk-col"><div class="chk-wrap"><input class="form-check-input" type="checkbox" id="t${n}-nbremdillimite" ${d.nbremdillimite==='OUI'?'checked':''} onchange="toggleNbreMD(${n})"><label for="t${n}-nbremdillimite">Nbre MD Illimité</label></div></div>
    <div class="col-md-2"><label class="form-label">Nbre MD</label><input type="number" class="form-control" id="t${n}-nbremd" value="${d.nbremdillimite==='OUI'?'999':d.nbremd||''}" ${d.nbremdillimite==='OUI'?'disabled':''}></div>
    <div class="col-md-2 chk-col"><div class="chk-wrap"><input class="form-check-input" type="checkbox" id="t${n}-svod" ${d.svod==='OUI'?'checked':''} onchange="toggleSvod(${n})"><label for="t${n}-svod">SVOD</label></div></div>
    <div class="col-md-2"><label class="form-label">Part SVOD</label><input type="number" class="form-control" id="t${n}-partsvod" value="${d.partsvod||''}" ${d.svod!=='OUI'?'disabled':''}></div>
  </div>`;

  const rowArcom = `<div class="row g-2 mb-2">
    <div class="col-md-3 chk-col"><div class="chk-wrap"><input class="form-check-input" type="checkbox" id="t${n}-prodinde" ${d.prodinde==='OUI'?'checked':''} onchange="toggleArcom(${n})"><label for="t${n}-prodinde">PRODUCTION indé ?</label></div></div>
    <div class="col-md-3"><label class="form-label">Année ARCOM</label><input type="number" class="form-control" id="t${n}-arcom" value="${d.arcom||''}" ${d.prodinde!=='OUI'?'disabled':''}></div>
  </div>`;

  const rowRemarques = `<div class="row g-2">
    <div class="col-12"><label class="form-label">Remarques</label><textarea class="form-control" id="t${n}-remarques" rows="2">${d.remarques||''}</textarea></div>
  </div>`;

  let contentHtml = '';

  if (type === 'chaines') {
    contentHtml = `
    <div class="row g-2 mb-2">
      <div class="col-md-4"><label class="form-label">Type d'achat titre</label>
        <select class="form-select" id="t${n}-typeacht"><option value="">--</option>${TYPES_CH.map(x=>`<option ${d.typeacht===x?'selected':''}>${x}</option>`).join('')}</select></div>
    </div>
    <div class="row g-2 mb-2">
      <div class="col-md-3"><label class="form-label">Titre VF *</label><input type="text" class="form-control" id="t${n}-titrevf" value="${d.titrevf||''}" oninput="updateSummary(${n})"></div>
      <div class="col-md-2 chk-col"><div class="chk-wrap"><input class="form-check-input" type="checkbox" id="t${n}-vof" ${d.vof==='OUI'?'checked':''}><label for="t${n}-vof">Version originale française</label></div></div>
      <div class="col-md-2"><label class="form-label">Genre CSA</label><select class="form-select" id="t${n}-genre" onchange="updateSummary(${n})"><option value="">--</option>${genOpts(d.genre)}</select></div>
      <div class="col-md-1"><label class="form-label">Format (')</label><input type="number" class="form-control" id="t${n}-format" value="${d.format||''}" oninput="calcDuree(${n})"></div>
      <div class="col-md-1"><label class="form-label">Nbre éps</label><input type="number" class="form-control" id="t${n}-nbreeps" value="${d.nbreeps||''}" oninput="calcDuree(${n});calcMontant(${n})"></div>
      <div class="col-md-2"><label class="form-label">Durée (H)</label><input type="text" class="form-control f-calc" id="t${n}-dureetot" readonly value="${d.dureetot||''}"></div>
    </div>
    ${rowFlags}${rowDroits}${rowMontants}${rowChaineSvod}${rowArcom}${rowRemarques}`;

  } else if (type === 'preachats') {
    const ap = !!(d.apportinde === 'OUI' || d.apportind || d.apportnum);
    contentHtml = `
    <div class="row g-2 mb-2">
      <div class="col-md-3"><label class="form-label">Titre VF *</label><input type="text" class="form-control" id="t${n}-titrevf" value="${d.titrevf||''}" oninput="updateSummary(${n})"></div>
      <div class="col-md-2"><label class="form-label">Genre CSA</label><select class="form-select" id="t${n}-genre" onchange="updateSummary(${n})"><option value="">--</option>${genOpts(d.genre)}</select></div>
      <div class="col-md-1"><label class="form-label">Format (')</label><input type="number" class="form-control" id="t${n}-format" value="${d.format||''}" oninput="calcDuree(${n})"></div>
      <div class="col-md-1"><label class="form-label">Nbre éps</label><input type="number" class="form-control" id="t${n}-nbreeps" value="${d.nbreeps||''}" oninput="calcDuree(${n});calcMontant(${n})"></div>
      <div class="col-md-2"><label class="form-label">Durée (H)</label><input type="text" class="form-control f-calc" id="t${n}-dureetot" readonly value="${d.dureetot||''}"></div>
    </div>
    ${rowFlags}${rowDroits}${rowMontants}
    <div class="row g-2 mb-2">
      <div class="col-md-3 chk-col"><div class="chk-wrap"><input class="form-check-input" type="checkbox" id="t${n}-apportinde" ${ap?'checked':''} onchange="toggleApport(${n})"><label for="t${n}-apportinde">Apport en industrie</label></div></div>
      <div class="col-md-3"><label class="form-label">Apport industrie € / titre</label><input type="number" class="form-control" id="t${n}-apportind" value="${d.apportind||''}" ${!ap?'disabled':''}></div>
      <div class="col-md-3"><label class="form-label">Apport numéraire € / titre</label><input type="number" class="form-control" id="t${n}-apportnum" value="${d.apportnum||''}" ${!ap?'disabled':''}></div>
    </div>
    ${rowChaineSvod}
    <div class="row g-2 mb-2">
      <div class="col-md-3 chk-col"><div class="chk-wrap"><input class="form-check-input" type="checkbox" id="t${n}-couloirs" ${d.couloirs==='OUI'?'checked':''} onchange="togPart(${n})"><label for="t${n}-couloirs">Suivi des couloirs</label></div></div>
      <div class="col-md-3"><label class="form-label">Chaîne de partage</label><input type="text" class="form-control" id="t${n}-chainespart" value="${d.chainespart||''}" ${d.couloirs!=='OUI'?'disabled':''}></div>
      <div class="col-md-3"><label class="form-label">Date d'alerte</label><input type="date" class="form-control" id="t${n}-datealerte" value="${d.datealerte||''}" ${d.couloirs!=='OUI'?'disabled':''}></div>
    </div>
    ${rowArcom}${rowRemarques}`;

  } else if (type === 'td') {
    contentHtml = `
    <div class="row g-2 mb-2">
      <div class="col-md-3"><label class="form-label">Titre original *</label><input type="text" class="form-control" id="t${n}-titreoriginal" value="${d.titreoriginal||''}" oninput="updateSummary(${n})"></div>
      <div class="col-md-2"><label class="form-label">Genre CSA</label><select class="form-select" id="t${n}-genre" onchange="updateSummary(${n})"><option value="">--</option>${genOpts(d.genre)}</select></div>
      <div class="col-md-1"><label class="form-label">Format (')</label><input type="number" class="form-control" id="t${n}-format" value="${d.format||''}" oninput="calcDuree(${n})"></div>
      <div class="col-md-1"><label class="form-label">Nbre éps</label><input type="number" class="form-control" id="t${n}-nbreeps" value="${d.nbreeps||''}" oninput="calcDuree(${n});calcMontant(${n})"></div>
      <div class="col-md-2"><label class="form-label">Durée (H)</label><input type="text" class="form-control f-calc" id="t${n}-dureetot" readonly value="${d.dureetot||''}"></div>
    </div>
    ${rowFlags}
    <div class="row g-2 mb-2">
      <div class="col-md-3"><label class="form-label">Début des droits</label>
        <select class="form-select" id="t${n}-debutdroits"><option value="">--</option>
          <option ${d.debutdroits==='DATE FIXE'?'selected':''}>DATE FIXE</option>
          <option ${d.debutdroits==="A L'ACCEPTATION DU MATERIEL"?'selected':''}>A L'ACCEPTATION DU MATERIEL</option>
        </select></div>
      <div class="col-md-3"><label class="form-label">Date début droits</label><input type="date" class="form-control" id="t${n}-dateddd" value="${d.dateddd||''}" oninput="calcDDD(${n});calcDateFin(${n})"></div>
      <div class="col-md-2"><label class="form-label">Durée droits (mois)</label><input type="number" class="form-control" id="t${n}-dureedroits" value="${d.dureedroits||''}" oninput="calcDateFin(${n})"></div>
      <div class="col-md-3"><label class="form-label">Date fin droits</label><input type="date" class="form-control f-calc" id="t${n}-datefin" readonly value="${d.datefin||''}"></div>
      <input type="hidden" id="t${n}-anneeddd" value="${d.anneeddd||''}">
      <input type="hidden" id="t${n}-moisddd" value="${d.moisddd||''}">
    </div>
    ${rowMontants}
    <div class="row g-2 mb-2">
      <div class="col-md-4"><label class="form-label">Territoires</label><input type="text" class="form-control" id="t${n}-territoires" value="${d.territoires||''}"></div>
      <div class="col-md-4"><label class="form-label">Droits acquis</label><input type="text" class="form-control" id="t${n}-droitsacquis" value="${d.droitsacquis||''}"></div>
    </div>
    ${rowRemarques}`;
  }

  const sumTitre = type === 'td' ? (d.titreoriginal || 'Nouveau titre') : (d.titrevf || 'Nouveau titre');
  const div = document.createElement('div');
  div.className = 'tc';
  div.id = 'tc-' + n;
  div.innerHTML = `
    <div class="tnum">${n}</div>
    <button type="button" class="btn-collapse-t" title="Réduire/Agrandir" onclick="toggleCollapse(${n})"><i class="bi bi-chevron-up"></i></button>
    <button type="button" class="btn-dup-t" title="Dupliquer" onclick="duplicateTitre(${n})"><i class="bi bi-copy"></i></button>
    <button type="button" class="btn-del-t" title="Supprimer" onclick="delTitre(${n})"><i class="bi bi-trash3"></i></button>
    <div class="tc-summary">
      <span class="tc-sum-titre" id="sum-titre-${n}">${sumTitre}</span>
      <span class="badge b-val ms-1" id="sum-genre-${n}">${d.genre||''}</span>
      <span style="font-size:.75rem;color:#666;margin-left:.5rem" id="sum-eps-${n}">${d.nbreeps ? d.nbreeps+' ép.' : ''}</span>
      <span class="tc-sum-montant" id="sum-montant-${n}">${d.montanteur||'-'}</span>
    </div>
    <div class="tc-content">${contentHtml}</div>`;
  c.appendChild(div);
  if (data) {
    setTimeout(() => { calcMontant(n); calcDDD(n); calcDateFin(n); updateSummary(n); calcTotalDeal(); }, 20);
  }
}

function toggleCollapse(n) {
  const card = document.getElementById('tc-' + n);
  if (!card) return;
  card.classList.toggle('collapsed');
  const btn = card.querySelector('.btn-collapse-t');
  if (btn) btn.innerHTML = card.classList.contains('collapsed')
    ? '<i class="bi bi-chevron-down"></i>'
    : '<i class="bi bi-chevron-up"></i>';
}

function updateSummary(n) {
  const type = document.getElementById('f-typeachat')?.value;
  const titre = type === 'td'
    ? document.getElementById(`t${n}-titreoriginal`)?.value || '(sans titre)'
    : document.getElementById(`t${n}-titrevf`)?.value || '(sans titre)';
  const genre   = document.getElementById(`t${n}-genre`)?.value || '';
  const eps     = document.getElementById(`t${n}-nbreeps`)?.value || '';
  const montant = document.getElementById(`t${n}-montanteur`)?.value || '-';
  const s = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  s(`sum-titre-${n}`, titre);
  s(`sum-genre-${n}`, genre);
  s(`sum-eps-${n}`, eps ? eps + ' ép.' : '');
  s(`sum-montant-${n}`, montant);
}

function delTitre(n) {
  const el = document.getElementById('tc-' + n);
  if (el) el.remove();
  document.getElementById('titres-container').querySelectorAll('.tc').forEach((c, i) => {
    const nb = c.querySelector('.tnum');
    if (nb) nb.textContent = i + 1;
  });
  calcTotalDeal();
}

function duplicateTitre(n) {
  const type = document.getElementById('f-typeachat').value;
  if (!type) return;
  const base = {
    genre: getT(n,'genre'), format: getT(n,'format'), nbreeps: getT(n,'nbreeps'),
    dateddd: getT(n,'dateddd'), dureedroits: getT(n,'dureedroits'), datefin: getT(n,'datefin'),
    prixunit: getT(n,'prixunit'), europeen: getT(n,'europeen'), eof: getT(n,'eof'),
    vfex: getT(n,'vfex'), remarques: getT(n,'remarques')
  };
  if (type === 'chaines')   Object.assign(base, { typeacht: getT(n,'typeacht'), vof: getT(n,'vof'), chaine: getT(n,'chaine'), grpchaine: getT(n,'grpchaine'), nbremdillimite: getT(n,'nbremdillimite'), nbremd: getT(n,'nbremd'), svod: getT(n,'svod'), partsvod: getT(n,'partsvod'), prodinde: getT(n,'prodinde'), arcom: getT(n,'arcom') });
  if (type === 'preachats') Object.assign(base, { chaine: getT(n,'chaine'), grpchaine: getT(n,'grpchaine'), nbremdillimite: getT(n,'nbremdillimite'), nbremd: getT(n,'nbremd'), svod: getT(n,'svod'), partsvod: getT(n,'partsvod'), couloirs: getT(n,'couloirs'), chainespart: getT(n,'chainespart'), datealerte: getT(n,'datealerte'), apportinde: getT(n,'apportinde'), apportind: getT(n,'apportind'), apportnum: getT(n,'apportnum'), prodinde: getT(n,'prodinde'), arcom: getT(n,'arcom') });
  if (type === 'td')        Object.assign(base, { debutdroits: getT(n,'debutdroits'), territoires: getT(n,'territoires'), droitsacquis: getT(n,'droitsacquis') });
  addTitre(base);
  showToast('Titre dupliqué — remplissez le titre !', 'success');
  document.getElementById('titres-container').lastElementChild?.scrollIntoView({ behavior: 'smooth' });
}

// --- TOGGLES CHAMPS CONDITIONNELS ---

function toggleNbreMD(n)  { const chk = document.getElementById('t'+n+'-nbremdillimite'); const el = document.getElementById('t'+n+'-nbremd'); if (el) { el.disabled = chk.checked; el.value = chk.checked ? '999' : ''; } }
function toggleSvod(n)    { const chk = document.getElementById(`t${n}-svod`);       const ps = document.getElementById(`t${n}-partsvod`);   if (ps) { ps.disabled = !chk.checked; if (!chk.checked) ps.value = ''; } }
function toggleArcom(n)   { const chk = document.getElementById(`t${n}-prodinde`);   const ar = document.getElementById(`t${n}-arcom`);       if (ar) { ar.disabled = !chk.checked; if (!chk.checked) ar.value = ''; } }
function toggleApport(n)  { const chk = document.getElementById(`t${n}-apportinde`); ['apportind','apportnum'].forEach(f => { const el = document.getElementById(`t${n}-${f}`); if (el) { el.disabled = !chk.checked; if (!chk.checked) el.value = ''; } }); }
function togPart(n)       { const chk = document.getElementById(`t${n}-couloirs`);   ['chainespart','datealerte'].forEach(f => { const el = document.getElementById(`t${n}-${f}`); if (el) { el.disabled = !chk.checked; if (!chk.checked) el.value = ''; } }); }
function updGrp(n)        { const ch = document.getElementById(`t${n}-chaine`)?.value; const gr = document.getElementById(`t${n}-grpchaine`); if (gr) gr.value = GROUPES[ch] || ''; }

// --- MODAL DÉTAIL (Lecture seule) ---

function viewDeal(id) {
  const d = deals.find(x => x.id === id);
  if (!d) return;
  const row    = (lbl, val) => `<div class="col-md-2"><div class="ilbl">${lbl}</div><div class="ival">${val||'-'}</div></div>`;
  const chkRow = (lbl, val) => `<div class="col-md-2"><div class="ilbl">${lbl}</div><div class="ival">${boolBadge(val)}</div></div>`;
  const isChaines = d.typeachat === 'chaines';
  const isPre     = d.typeachat === 'preachats';
  const isTd      = d.typeachat === 'td';

  let html = `<div class="fsec deal-s mb-2"><div class="sec-title">Informations du Deal</div><div class="row g-2">
    ${row('Date saisie', fmtDate(d.datesaisie))}${row('Acheteur', d.acheteur)}
    <div class="col-md-2"><div class="ilbl">Type</div><div class="ival">${typeBadge(d.typeachat)}</div></div>
    ${row('Cessionnaire', d.cessionnaire)}
    <div class="col-md-3"><div class="ilbl">État</div><div class="ival">${etatBadge(d.etat)}</div></div>
    ${row('Distributeur', d.distributeur)}${row('Signature DM', fmtDate(d.datesigdm))}
    ${row('N° FA', d.numfa)}${row('N° MF', d.nummf)}
    ${chkRow('Validation BA', d.validba)}${row('Devise', d.devise)}
    <div class="col-md-3"><div class="ilbl">💶 Montant Total Deal</div><div class="ival" style="color:#1b5e20;font-weight:700">${d.montanttotaldeal||'-'}</div></div>
  </div></div>
  <strong style="color:var(--primary);font-size:.85rem"><i class="bi bi-film me-1"></i>Titres (${(d.titres||[]).length})</strong>`;

  (d.titres || []).forEach((t, i) => {
    html += `<div class="tc mt-2"><div class="tnum">${i+1}</div><div class="row g-2 mt-1">
      ${row(isTd ? 'Titre original' : 'Titre VF', isTd ? t.titreoriginal : t.titrevf)}
      ${isChaines ? row('Type achat', t.typeacht) : ''}${isChaines ? chkRow('VO Française', t.vof) : ''}
      ${row('Genre', t.genre)}${row('Format', t.format ? "'"+t.format+"'" : '−')}${row('Épisodes', t.nbreeps)}${row('Durée', t.dureetot)}
      ${chkRow('Européen', t.europeen)}${chkRow('EOF', t.eof)}${chkRow('VF existante', t.vfex)}
      ${isTd ? row('Début des droits', t.debutdroits) : ''}
      ${row('Début droits', fmtDate(t.dateddd))}${row('Durée droits', t.dureedroits ? t.dureedroits+' mois' : '-')}${row('Fin droits', fmtDate(t.datefin))}
      ${row('Prix unitaire', t.prixunit)}${row('Montant total', t.montanttot)}${row('Montant €', t.montanteur)}
      ${(isChaines||isPre) && t.chaine ? row('Chaîne', t.chaine) : ''}
      ${(isChaines||isPre) ? chkRow('Nbre MD Illimité', t.nbremdillimite) : ''}
      ${(isChaines||isPre) && t.nbremd ? row('Nbre MD', t.nbremd) : ''}
      ${isChaines||isPre ? chkRow('SVOD', t.svod) : ''}
      ${(isChaines||isPre) && t.svod === 'OUI' ? row('Part SVOD', t.partsvod) : ''}
      ${isChaines||isPre ? chkRow('PROD indé', t.prodinde) : ''}
      ${(isChaines||isPre) && t.arcom ? row('Année ARCOM', t.arcom) : ''}
      ${isPre ? chkRow('Apport industrie', t.apportinde) : ''}
      ${isPre && t.apportind ? row('Apport ind. €', t.apportind) : ''}
      ${isPre && t.apportnum ? row('Apport num. €', t.apportnum) : ''}
      ${isPre ? chkRow('Suivi couloirs', t.couloirs) : ''}
      ${isPre && t.couloirs === 'OUI' && t.chainespart ? row('Chaîne partage', t.chainespart) : ''}
      ${isPre && t.couloirs === 'OUI' && t.datealerte ? row('Date alerte', fmtDate(t.datealerte)) : ''}
      ${isTd && t.territoires ? row('Territoires', t.territoires) : ''}
      ${isTd && t.droitsacquis ? row('Droits acquis', t.droitsacquis) : ''}
      ${t.remarques ? `<div class="col-12"><div class="ilbl">Remarques</div><div class="ival">${t.remarques}</div></div>` : ''}
    </div></div>`;
  });

  document.getElementById('view-title').innerHTML = `<i class="bi bi-eye me-2"></i>${d.distributeur||'Deal'} – ${(d.titres||[]).length} titre(s)`;
  document.getElementById('view-body').innerHTML = html;
  document.getElementById('btn-edit-view').onclick = () => {
    bootstrap.Modal.getInstance(document.getElementById('viewModal')).hide();
    setTimeout(() => openModal(id), 300);
  };
  new bootstrap.Modal(document.getElementById('viewModal')).show();
}

// --- TOAST ---

function showToast(msg, type) {
  const id = 't' + Date.now();
  const d = document.createElement('div');
  d.id = id;
  d.className = `toast align-items-center text-bg-${type} border-0 show mb-1`;
  d.innerHTML = `<div class="d-flex"><div class="toast-body">${msg}</div><button class="btn-close btn-close-white me-2 m-auto" onclick="document.getElementById('${id}').remove()"></button></div>`;
  document.getElementById('toasts').appendChild(d);
  setTimeout(() => { const el = document.getElementById(id); if (el) el.remove(); }, 4000);
}

// --- DASHBOARD ---

function renderDashboard() {
  const yr = new Date().getFullYear();
  const yrl = document.getElementById('dash-yr-lbl'); if (yrl) yrl.textContent = yr;
  const tdl = document.getElementById('dash-today-lbl'); if (tdl) tdl.textContent = new Date().toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const syr = document.getElementById('set-yr'); if (syr) syr.textContent = yr;

  ['chaines','preachats','td'].forEach(k => { const el = document.getElementById('bkpi-'+k); if (el) el.textContent = fmtBig(budgets[k]); });

  const bar = document.getElementById('dash-mois-bar');
  if (bar) bar.innerHTML = MOIS_FR.map((m, i) =>
    `<button class="dash-mois-btn${dashMoisSel.includes(i) ? ' active' : ''}" onclick="setDashMois(${i})">${m}</button>`
  ).join('');

  const active = deals.filter(d => d.datesaisie && new Date(d.datesaisie + 'T00:00:00').getFullYear() === yr && getStatus(d) !== 'annule');
  const activeFiltered = dashMoisSel.length > 0
    ? active.filter(d => dashMoisSel.includes(new Date(d.datesaisie + 'T00:00:00').getMonth()))
    : active;

  renderVarNature(activeFiltered);
  renderVarCess(activeFiltered);
  renderMonthlyTable(yr);
  renderBudgetByType(activeFiltered);
  updateFiltrePeriodeLabel();
  setTimeout(() => renderCharts(activeFiltered), 50);
}

function renderMonthlyTable(yr) {
  const tb = document.getElementById('tb-monthly');
  const th = document.getElementById('thead-monthly');
  if (!tb || !th) return;
  th.innerHTML = '<tr><th>Nature</th>' + MOIS_FR.map(m => `<th style="text-align:right">${m}</th>`).join('') + '<th style="text-align:right;border-left:2px solid #dee2e6">Total</th></tr>';
  const types = [{ k: 'chaines', l: 'Achats chaînes' }, { k: 'preachats', l: 'Préachats' }, { k: 'td', l: 'TD' }];
  const totByMois = Array(12).fill(0);
  let html = types.map(r => {
    let rowTotal = 0;
    const cells = Array.from({ length: 12 }, (_, m) => {
      const amt = deals.filter(d => d.typeachat === r.k && d.datesaisie && new Date(d.datesaisie + 'T00:00:00').getFullYear() === yr && new Date(d.datesaisie + 'T00:00:00').getMonth() === m && getStatus(d) !== 'annule').reduce((s, d) => s + parseAmount(d.montanttotaldeal), 0);
      rowTotal += amt; totByMois[m] += amt;
      return `<td style="text-align:right">${amt ? amt.toLocaleString('fr-FR') : '-'}</td>`;
    }).join('');
    return `<tr><td>${r.l}</td>${cells}<td style="text-align:right;font-weight:600;border-left:2px solid #dee2e6">${rowTotal ? rowTotal.toLocaleString('fr-FR') : '-'}</td></tr>`;
  }).join('');
  const grandTotal = totByMois.reduce((s, v) => s + v, 0);
  html += `<tr class="b2-total"><td><strong>Total</strong></td>${totByMois.map(v => `<td style="text-align:right"><strong>${v ? v.toLocaleString('fr-FR') : '-'}</strong></td>`).join('')}<td style="text-align:right;border-left:2px solid #dee2e6"><strong>${grandTotal.toLocaleString('fr-FR')}</strong></td></tr>`;
  tb.innerHTML = html;
}

function renderBudgetByType(filtered) {
  const statusConf = [
    { id: 'ant', l: '✅ Signés' },
    { id: 'e', e: 'DEAL TERMINE ATTENTE SIGNATURE', l: 'Deal term. att. signature' },
    { id: 'e', e: 'NEGOCIATION AVANCEE', l: 'Nég. avancée' },
    { id: 'e', e: 'NEGOCIATION EN COURS', l: 'Nég. en cours' },
    { id: 'e', e: 'OFFRE A FAIRE', l: 'Offre à faire' },
    { id: 'e', e: 'A VALIDER', l: 'À valider' }
  ];
  ['chaines', 'preachats', 'td'].forEach(typeKey => {
    const gEl = document.getElementById('gauge-' + typeKey);
    if (gEl) gEl.innerHTML = makeGaugeSegmented(typeKey, filtered, budgets[typeKey] || 0);
    const tbb = document.getElementById('tb-budget-' + typeKey);
    if (!tbb) return;
    let tAmt = 0;
    let html = statusConf.map(r => {
      const fD = r.id === 'ant'
        ? filtered.filter(d => d.typeachat === typeKey && getStatus(d) === 'anteriorite')
        : filtered.filter(d => d.typeachat === typeKey && d.etat === r.e);
      const amt = fD.reduce((s, d) => s + parseAmount(d.montanttotaldeal), 0);
      tAmt += amt;
      const recapEtat = r.id === 'ant' ? 'SIGNES' : r.e;
      return amt > 0
        ? `<tr class="data-row" onclick="openRecap('${recapEtat}','${typeKey}')" title="Voir le détail" style="${r.id==='ant'?'background:#f1f8f1':''}">
            <td style="${r.id==='ant'?'font-weight:700':''}">${r.l}</td>
            <td style="text-align:right">${amt.toLocaleString('fr-FR')}</td>
           </tr>`
        : '';
    }).join('');
    html += `<tr class="b2-total"><td><strong>Total</strong></td><td style="text-align:right"><strong>${tAmt.toLocaleString('fr-FR')}</strong></td></tr>`;
    tbb.innerHTML = html;
  });
}

/**
 * Calcule le budget proratisé selon les mois sélectionnés dans le filtre dashboard.
 * Ex : si Jan-Avr sélectionnés → 4/12 du budget annuel
 */
function getBudgetProratise(budgetAnnuel) {
  const nbMois = dashMoisSel.length || 1;
  return Math.round(budgetAnnuel * nbMois / 12);
}

function getMoisLabel() {
  if (dashMoisSel.length === 12) return 'Année complète';
  if (dashMoisSel.length === 0) return 'Aucun mois';
  if (dashMoisSel.length === 1) return MOIS_FR[dashMoisSel[0]];
  const sorted = [...dashMoisSel].sort((a, b) => a - b);
  return `${MOIS_FR[sorted[0]]} → ${MOIS_FR[sorted[sorted.length - 1]]} (${dashMoisSel.length} mois sur 12)`;
}

function updateFiltrePeriodeLabel() {
  const el = document.getElementById('filtre-periode-label');
  if (!el) return;
  const nb = dashMoisSel.length;
  if (nb === 12) {
    el.textContent = '→ Budget proratisé = Budget annuel complet';
  } else {
    el.textContent = `→ Budget proratisé = ${nb}/12 du budget annuel`;
  }
}

function renderVarNature(active) {
  const el = document.getElementById('tb-var-nature'); if (!el) return;

  // Uniquement les deals signés (antériorité) filtrés sur les mois sélectionnés
  const signes = active.filter(d => getStatus(d) === 'anteriorite');

  // Met à jour le header
  const thead = el.closest('table')?.querySelector('thead tr');
  if (thead) {
    const moisLbl = getMoisLabel();
    thead.innerHTML = `<th>Nature</th><th style="text-align:right">Réalisé (signés)</th><th style="text-align:right">Budget proratisé<br><small style="font-weight:400;color:#888">${moisLbl}</small></th><th style="text-align:right">Var. vs proratisé</th><th style="text-align:right">Budget annuel</th>`;
  }

  const rows = [
    { k: 'chaines',   l: 'Achats chaînes', b: budgets.chaines||0 },
    { k: 'preachats', l: 'Préachats',       b: budgets.preachats||0 },
    { k: 'td',        l: 'TD',              b: budgets.td||0 }
  ];
  let tA = 0, tBpro = 0;
  let tBann = (budgets.chaines||0) + (budgets.preachats||0) + (budgets.td||0);

  let html = rows.map(r => {
    const a    = signes.filter(d => d.typeachat === r.k).reduce((s, d) => s + parseAmount(d.montanttotaldeal), 0);
    const bpro = getBudgetProratise(r.b);
    tA += a; tBpro += bpro;
    const va = a - bpro, vp = bpro ? Math.round(va / bpro * 100) : 0, cls = va >= 0 ? 'var-pos' : 'var-neg';
    return `<tr>
      <td>${r.l}</td>
      <td style="text-align:right">${a.toLocaleString('fr-FR')}</td>
      <td style="text-align:right">${bpro.toLocaleString('fr-FR')}</td>
      <td style="text-align:right" class="${cls}">${va>=0?'+':''}${va.toLocaleString('fr-FR')}<br><small>${vp>=0?'+':''}${vp} %</small></td>
      <td style="text-align:right;color:#888">${r.b.toLocaleString('fr-FR')}</td>
    </tr>`;
  }).join('');

  const tva = tA - tBpro, tvp = tBpro ? Math.round(tva / tBpro * 100) : 0, tcls = tva >= 0 ? 'var-pos' : 'var-neg';
  html += `<tr class="b2-total">
    <td><strong>Total</strong></td>
    <td style="text-align:right"><strong>${tA.toLocaleString('fr-FR')}</strong></td>
    <td style="text-align:right"><strong>${tBpro.toLocaleString('fr-FR')}</strong></td>
    <td style="text-align:right" class="${tcls}"><strong>${tva>=0?'+':''}${tva.toLocaleString('fr-FR')}</strong><br><small>${tvp>=0?'+':''}${tvp} %</small></td>
    <td style="text-align:right;color:#888"><strong>${tBann.toLocaleString('fr-FR')}</strong></td>
  </tr>`;
  el.innerHTML = html;
}

function renderVarCess(active) {
  const el = document.getElementById('tb-var-cess'); if (!el) return;

  // Uniquement les deals chaînes signés
  const signes = active.filter(d => getStatus(d) === 'anteriorite' && d.typeachat === 'chaines');

  // Met à jour le header
  const thead = el.closest('table')?.querySelector('thead tr');
  if (thead) {
    const moisLbl = getMoisLabel();
    thead.innerHTML = `<th>Société</th><th style="text-align:right">Réalisé (signés)</th><th style="text-align:right">Budget proratisé<br><small style="font-weight:400;color:#888">${moisLbl}</small></th><th style="text-align:right">Var. vs proratisé</th><th style="text-align:right">Budget annuel</th>`;
  }

  const cessList = ['MDW THEMA','MDW RIGHTS','THEMATICS PROD','MEDIAWAN LUX','MEDIAWAN LP'];
  const budCess  = budgets.cess || {};
  let tA = 0, tBpro = 0, tBann = 0;

  let html = cessList.map(c => {
    const a    = signes.filter(d => d.cessionnaire === c).reduce((s, d) => s + parseAmount(d.montanttotaldeal), 0);
    const bann = budCess[c] || 0;
    const bpro = getBudgetProratise(bann);
    tA += a; tBpro += bpro; tBann += bann;
    const va = a - bpro, vp = bpro ? Math.round(va / bpro * 100) : null, cls = va >= 0 ? 'var-pos' : 'var-neg';
    return `<tr>
      <td>${c}</td>
      <td style="text-align:right">${a.toLocaleString('fr-FR')}</td>
      <td style="text-align:right">${bpro ? bpro.toLocaleString('fr-FR') : '-'}</td>
      <td style="text-align:right" class="${bpro?cls:''}">${bpro ? (va>=0?'+':'')+va.toLocaleString('fr-FR') : '-'}${bpro&&vp!==null?`<br><small>${vp>=0?'+':''}${vp} %</small>`:''}</td>
      <td style="text-align:right;color:#888">${bann ? bann.toLocaleString('fr-FR') : '-'}</td>
    </tr>`;
  }).join('');

  const tva = tA - tBpro, tvp = tBpro ? Math.round(tva / tBpro * 100) : null, tcls = tva >= 0 ? 'var-pos' : 'var-neg';
  html += `<tr class="b2-total">
    <td><strong>Total</strong></td>
    <td style="text-align:right"><strong>${tA.toLocaleString('fr-FR')}</strong></td>
    <td style="text-align:right"><strong>${tBpro ? tBpro.toLocaleString('fr-FR') : '-'}</strong></td>
    <td style="text-align:right" class="${tBpro?tcls:''}"><strong>${tBpro ? (tva>=0?'+':'')+tva.toLocaleString('fr-FR') : '-'}</strong>${tBpro&&tvp!==null?`<br><small>${tvp>=0?'+':''}${tvp} %</small>`:''}</td>
    <td style="text-align:right;color:#888"><strong>${tBann ? tBann.toLocaleString('fr-FR') : '-'}</strong></td>
  </tr>`;
  el.innerHTML = html;
}

// --- GRAPHIQUES ---

function renderCharts(active) {
  if (typeof Chart === 'undefined') return;
  const yr      = new Date().getFullYear();
  const moisEnCours = new Date().getMonth(); // 0-11

  // --- HISTOGRAMME ---
  const bc = document.getElementById('chart-bar');
  if (bc) {
    if (chartBarInst) chartBarInst.destroy();
    const types  = ['chaines', 'preachats', 'td'];
    const labels = ['Achats chaînes', 'Préachats', 'TD'];

    // Réalisé = uniquement les deals signés dans la sélection
    const realise = types.map(t =>
      active.filter(d => d.typeachat === t && getStatus(d) === 'anteriorite')
            .reduce((s, d) => s + parseAmount(d.montanttotaldeal), 0)
    );

    // Budget proratisé selon les mois sélectionnés
    const budPro = types.map(t => getBudgetProratise(budgets[t] || 0));

    // Budget annuel
    const budAnn = types.map(t => budgets[t] || 0);

    chartBarInst = new Chart(bc, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'Réalisé signé',      data: realise, backgroundColor: '#2e7d32', borderRadius: 4 },
          { label: 'Budget proratisé',   data: budPro,  backgroundColor: '#f0a500', borderRadius: 4 },
          { label: 'Budget annuel',      data: budAnn,  backgroundColor: '#c0c0c0', borderRadius: 4 }
        ]
      },
      options: {
        responsive: true,
        plugins: { legend: { labels: { font: { size: 9 } } } },
        scales: {
          y: { ticks: { callback: v => v >= 1000000 ? (v/1000000).toFixed(1)+'M' : v >= 1000 ? Math.round(v/1000)+'K' : v, font: { size: 8 } }, grid: { color: '#f5f5f5' } },
          x: { ticks: { font: { size: 8 } } }
        }
      }
    });
  }

  // --- COURBES ---
  const lc = document.getElementById('chart-line');
  if (lc) {
    if (chartLineInst) chartLineInst.destroy();

    // Données mensuelles — null au-delà du mois en cours
    const monthly = t => Array.from({ length: 12 }, (_, m) => {
      if (m > moisEnCours) return null; // Arrêt au mois en cours
      return deals
        .filter(d => d.typeachat === t && d.datesaisie
          && new Date(d.datesaisie + 'T00:00:00').getFullYear() === yr
          && new Date(d.datesaisie + 'T00:00:00').getMonth() === m)
        .reduce((s, d) => s + parseAmount(d.montanttotaldeal), 0);
    });

    // Labels uniquement jusqu'au mois en cours
    const labelsLimites = MOIS_FR.slice(0, moisEnCours + 1);

    const trim = data => data.slice(0, moisEnCours + 1);

    chartLineInst = new Chart(lc, {
      type: 'line',
      data: {
        labels: labelsLimites,
        datasets: [
          { label: 'Achats chaînes', data: trim(monthly('chaines')),   borderColor: '#2e7d32', backgroundColor: 'rgba(46,125,50,.08)',   fill: true, tension: .4, pointRadius: 3 },
          { label: 'Préachats',      data: trim(monthly('preachats')), borderColor: '#1565c0', backgroundColor: 'rgba(21,101,192,.08)', fill: true, tension: .4, pointRadius: 3 },
          { label: 'TD',             data: trim(monthly('td')),        borderColor: '#c17000', backgroundColor: 'rgba(193,112,0,.08)',   fill: true, tension: .4, pointRadius: 3 }
        ]
      },
      options: {
        responsive: true,
        plugins: { legend: { labels: { font: { size: 9 } } } },
        scales: {
          y: { ticks: { callback: v => v >= 1000000 ? (v/1000000).toFixed(1)+'M' : v >= 1000 ? Math.round(v/1000)+'K' : v, font: { size: 8 } }, grid: { color: '#f5f5f5' } },
          x: { ticks: { font: { size: 8 } } }
        }
      }
    });
  }
}

// --- JAUGES ---

function makeGaugeSegmented(typeKey, filtered, max) {
  if (!max) return '<div style="text-align:center;color:#999;font-size:.75rem;padding:.5rem">Budget non défini</div>';
  const statusConf = [
    { id: 'ant', color: '#1b5e20' },
    { id: 'e', e: 'DEAL TERMINE ATTENTE SIGNATURE', color: '#2e7d32' },
    { id: 'e', e: 'NEGOCIATION AVANCEE',            color: '#43a047' },
    { id: 'e', e: 'NEGOCIATION EN COURS',            color: '#66bb6a' },
    { id: 'e', e: 'OFFRE A FAIRE',                   color: '#a5d6a7' },
    { id: 'e', e: 'A VALIDER',                       color: '#c8e6c9' }
  ];

  const r = 52, cx = 80, cy = 62;

  // pct=0 → gauche (cx-r,cy), pct=1 → droite (cx+r,cy), sens horaire
  const getP = pct => {
    const angle = pct * Math.PI;
    return {
      x: (cx - r * Math.cos(angle)).toFixed(1),
      y: (cy - r * Math.sin(angle)).toFixed(1)
    };
  };

  const segs = statusConf.map(s => {
    const dd = s.id === 'ant'
      ? filtered.filter(d => d.typeachat === typeKey && getStatus(d) === 'anteriorite')
      : filtered.filter(d => d.typeachat === typeKey && d.etat === s.e);
    return { ...s, amt: dd.reduce((sum, d) => sum + parseAmount(d.montanttotaldeal), 0) };
  });

  const signedAmt = segs[0].amt;
  let arcs = '', cum = 0;

  segs.forEach(seg => {
    if (seg.amt <= 0) return;
    const sp = Math.min(seg.amt / max, 1 - cum);
    if (sp <= 0) return;
    const s0 = getP(cum);
    cum = Math.min(cum + sp, 1);
    const s1 = getP(cum);
    const largeArc = sp > 0.5 ? 1 : 0;
    arcs += `<path d="M ${s0.x} ${s0.y} A ${r} ${r} 0 0 1 ${s1.x} ${s1.y}" fill="none" stroke="${seg.color}" stroke-width="10" stroke-linecap="butt"/>`;
  });

  const fv  = signedAmt >= 1000000 ? (signedAmt/1000000).toFixed(2)+'M' : signedAmt.toLocaleString('fr-FR');
  const fm  = max >= 1000000 ? (max/1000000).toFixed(0)+'M' : max.toLocaleString('fr-FR');
  const pct = Math.round(signedAmt / max * 100) + '%';

  return `<svg width="160" height="90" viewBox="0 0 160 90">
    <path d="M ${cx-r} ${cy} A ${r} ${r} 0 0 1 ${cx+r} ${cy}" fill="none" stroke="#e9ecef" stroke-width="10" stroke-linecap="round"/>
    ${arcs}
    <text x="${cx}" y="${cy-2}"  text-anchor="middle" font-size="12" font-weight="700" fill="#1b5e20">${fv}</text>
    <text x="${cx}" y="${cy+14}" text-anchor="middle" font-size="10" fill="#555">${pct} signé</text>
    <text x="${cx-r+4}" y="${cy+18}" text-anchor="start" font-size="8" fill="#999">0</text>
    <text x="${cx+r-4}" y="${cy+18}" text-anchor="end"   font-size="8" fill="#999">${fm}</text>
  </svg>`;
}

// --- FILTRE MOIS DASHBOARD ---

function setDashMois(m) {
  const i = dashMoisSel.indexOf(m);
  if (i >= 0) dashMoisSel.splice(i, 1); else dashMoisSel.push(m);
  renderDashboard();
}

function selectAllMois() {
  dashMoisSel = Array.from({ length: 12 }, (_, i) => i);
  renderDashboard();
}

// --- SUPPRESSION DEAL (admin uniquement) ---

function deleteDeal(id) {
  if (!currentUser?.isAdmin) return;
  const d = deals.find(x => x.id === id);
  if (!d) return;
  const titre = d.titres?.[0]?.titrevf || d.titres?.[0]?.titreoriginal || 'ce deal';
  if (!confirm(`Supprimer définitivement "${titre}" ?\nCette action est irréversible.`)) return;
  deals = deals.filter(x => x.id !== id);
  localStorage.setItem('mediawan_deals', JSON.stringify(deals));
  renderAll();
  showToast('Deal supprimé.', 'success');
}

// --- CRÉATION MULTIPLE DE TITRES ---

/**
 * Ouvre la modale de création multiple
 */
function openMultiCreate() {
  const type = document.getElementById('f-typeachat').value;
  if (!type) return;

  // Peuple la liste des chaînes
  const sel = document.getElementById('multi-chaine');
  if (sel) {
    sel.innerHTML = '<option value="">-- Variable --</option>' + CHAINES.map(c => `<option>${c}</option>`).join('');
  }

  // Reset
  document.getElementById('multi-step1').style.display = 'block';
  document.getElementById('multi-step2').style.display = 'none';
  document.getElementById('multi-nb').value = '';

  new bootstrap.Modal(document.getElementById('multiModal')).show();
}

/**
 * Définit les colonnes variables selon les valeurs communes saisies
 */
function getMultiColumns() {
  const commons = {
    genre:       document.getElementById('multi-genre').value,
    typeacht:    document.getElementById('multi-typeacht').value,
    chaine:      document.getElementById('multi-chaine').value,
    format:      document.getElementById('multi-format').value,
    nbreeps:     document.getElementById('multi-nbreeps').value,
    prixunit:    document.getElementById('multi-prixunit').value,
    nbremd:      document.getElementById('multi-nbremd').value,
    dateddd:     document.getElementById('multi-dateddd').value,
    dureedroits: document.getElementById('multi-dureedroits').value,
  };

  // Titre VF toujours variable
  const cols = [{ key: 'titrevf', label: 'Titre VF *', variable: true }];

  // Colonnes variables = celles sans valeur commune
  if (!commons.genre)       cols.push({ key: 'genre',       label: 'Genre CSA',         variable: true });
  if (!commons.typeacht)    cols.push({ key: 'typeacht',     label: "Type d'achat",       variable: true });
  if (!commons.chaine)      cols.push({ key: 'chaine',       label: 'Chaîne',             variable: true });
  if (!commons.format)      cols.push({ key: 'format',       label: "Format (')",         variable: true });
  if (!commons.nbreeps)     cols.push({ key: 'nbreeps',      label: 'Nbre éps.',          variable: true });
  if (!commons.prixunit)    cols.push({ key: 'prixunit',     label: 'Prix unitaire',      variable: true });
  if (!commons.nbremd)      cols.push({ key: 'nbremd',       label: 'Nbre MD',            variable: true });
  if (!commons.dateddd)     cols.push({ key: 'dateddd',      label: 'Date début droits',  variable: true });
  if (!commons.dureedroits) cols.push({ key: 'dureedroits',  label: 'Durée droits (mois)',variable: true });

  return { cols, commons };
}

/**
 * Construit le tableau de saisie à l'étape 2
 */
function buildMultiTable() {
  const nb = parseInt(document.getElementById('multi-nb').value);
  if (!nb || nb < 1 || nb > 200) {
    showToast('Indiquez un nombre de titres entre 1 et 200', 'danger');
    return;
  }

  const { cols, commons } = getMultiColumns();

  // Header
  const thead = document.getElementById('multi-thead');
  thead.innerHTML = '<tr style="background:#1a1a1a">'
    + '<th style="padding:.4rem .6rem;color:rgba(255,255,255,.7);font-size:.65rem;text-transform:uppercase;letter-spacing:.06em;width:40px;text-align:center">#</th>'
    + cols.map(c => `<th style="padding:.4rem .6rem;color:white;font-size:.65rem;text-transform:uppercase;letter-spacing:.06em;white-space:nowrap">${c.label}</th>`).join('')
    + '</tr>';

  // Lignes
  const tbody = document.getElementById('multi-tbody');
  let rows = '';
  for (let i = 0; i < nb; i++) {
    rows += `<tr id="multi-row-${i}" style="border-bottom:1px solid #f1f3f5">
      <td style="padding:.25rem .5rem;text-align:center;color:#888;font-size:.7rem;background:#faf8f4">${i + 1}</td>`;
    cols.forEach(c => {
      rows += `<td style="padding:.2rem .3rem">
        <input type="${c.key === 'dateddd' ? 'date' : 'text'}"
          id="multi-${i}-${c.key}"
          data-row="${i}" data-col="${c.key}"
          style="width:100%;border:1px solid #e0dbd0;border-radius:2px;padding:.22rem .4rem;font-size:.75rem;font-family:Jost,sans-serif;outline:none"
          onkeydown="multiKeyNav(event,${i},'${c.key}')"
          onpaste="multiPaste(event,${i},'${c.key}')">
      </td>`;
    });
    rows += '</tr>';
  }
  tbody.innerHTML = rows;

  // Label
  document.getElementById('multi-count-label').textContent = `${nb} titres · ${cols.length} colonnes variables`;

  // Passe à l'étape 2
  document.getElementById('multi-step1').style.display = 'none';
  document.getElementById('multi-step2').style.display = 'block';

  // Focus sur le premier champ
  setTimeout(() => document.getElementById('multi-0-titrevf')?.focus(), 100);
}

function backToStep1() {
  document.getElementById('multi-step1').style.display = 'block';
  document.getElementById('multi-step2').style.display = 'none';
}

/**
 * Navigation clavier dans le tableau (Tab / Entrée = cellule suivante)
 */
function multiKeyNav(e, row, col) {
  if (e.key !== 'Tab' && e.key !== 'Enter') return;
  e.preventDefault();
  const { cols } = getMultiColumns();
  const colIdx = cols.findIndex(c => c.key === col);
  let nextRow = row, nextCol = colIdx + 1;
  if (nextCol >= cols.length) { nextCol = 0; nextRow = row + 1; }
  const next = document.getElementById(`multi-${nextRow}-${cols[nextCol]?.key}`);
  if (next) next.focus();
}

/**
 * Coller depuis Excel — remplit les cellules de la colonne vers le bas
 */
function multiPaste(e, startRow, col) {
  e.preventDefault();
  const text = (e.clipboardData || window.clipboardData).getData('text');
  // Gère les collages multi-colonnes (séparés par tab) et multi-lignes
  const lines = text.split('\n').map(l => l.trimEnd());
  const { cols } = getMultiColumns();
  const colIdx = cols.findIndex(c => c.key === col);

  lines.forEach((line, li) => {
    const cells = line.split('\t');
    cells.forEach((val, ci) => {
      const targetCol = cols[colIdx + ci];
      if (!targetCol) return;
      const input = document.getElementById(`multi-${startRow + li}-${targetCol.key}`);
      if (input) input.value = val.trim();
    });
  });
}

/**
 * Importe tous les titres créés dans le formulaire du deal
 */
function importMultiTitres() {
  const nb = parseInt(document.getElementById('multi-nb').value);
  const { cols, commons } = getMultiColumns();

  // Vérifie qu'il y a au moins un titre avec un nom
  let count = 0;
  for (let i = 0; i < nb; i++) {
    const titre = document.getElementById(`multi-${i}-titrevf`)?.value?.trim();
    if (titre) count++;
  }
  if (count === 0) {
    showToast('Saisissez au moins un titre VF', 'danger');
    return;
  }

  // Ferme la modale multi
  bootstrap.Modal.getInstance(document.getElementById('multiModal')).hide();

  // Crée les titres dans le deal
  let created = 0;
  for (let i = 0; i < nb; i++) {
    const titrevf = document.getElementById(`multi-${i}-titrevf`)?.value?.trim();
    if (!titrevf) continue; // ignore les lignes vides

    const data = {
      titrevf,
      genre:       document.getElementById(`multi-${i}-genre`)?.value || commons.genre,
      typeacht:    document.getElementById(`multi-${i}-typeacht`)?.value || commons.typeacht || 'ACQUISITION SIMPLE',
      chaine:      document.getElementById(`multi-${i}-chaine`)?.value || commons.chaine,
      format:      document.getElementById(`multi-${i}-format`)?.value || commons.format,
      nbreeps:     document.getElementById(`multi-${i}-nbreeps`)?.value || commons.nbreeps,
      prixunit:    document.getElementById(`multi-${i}-prixunit`)?.value || commons.prixunit,
      nbremd:      document.getElementById(`multi-${i}-nbremd`)?.value || commons.nbremd,
      dateddd:     document.getElementById(`multi-${i}-dateddd`)?.value || commons.dateddd,
      dureedroits: document.getElementById(`multi-${i}-dureedroits`)?.value || commons.dureedroits,
    };

    addTitre(data);
    created++;
  }

  showToast(`${created} titre(s) créé(s) !`, 'success');
}

// --- AUTOCOMPLÉTION DISTRIBUTEUR ---

/**
 * Initialise l'autocomplétion sur le champ Distributeur du modal.
 * Suggestions construites à partir des distributeurs déjà saisis dans les deals existants.
 */
function initAutocompleteDistributeur() {
  const input = document.getElementById('f-distributeur');
  if (!input) return;

  // Entoure le champ dans un wrapper relatif pour positionner la liste
  if (!input.parentElement.classList.contains('autocomplete-wrap')) {
    const wrap = document.createElement('div');
    wrap.className = 'autocomplete-wrap';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
  }

  // Supprime une liste existante
  const old = input.parentElement.querySelector('.autocomplete-list');
  if (old) old.remove();

  // Construit la liste de suggestions depuis les deals existants
  const suggestions = [...new Set(
    deals.map(d => d.distributeur).filter(d => d && d.trim())
  )].sort();

  // Crée le conteneur de suggestions (caché par défaut)
  const list = document.createElement('div');
  list.className = 'autocomplete-list';
  list.style.display = 'none';
  input.parentElement.appendChild(list);

  function showSuggestions(val) {
    const q = val.toLowerCase().trim();
    const matches = q
      ? suggestions.filter(s => s.toLowerCase().includes(q) && s.toLowerCase() !== q)
      : [];
    if (!matches.length) { list.style.display = 'none'; return; }
    list.innerHTML = matches.map(s =>
      `<div onclick="pickDistributeur('${s.replace(/'/g, "\\'")}')">${s}</div>`
    ).join('');
    list.style.display = 'block';
  }

  input.addEventListener('input', () => showSuggestions(input.value));
  input.addEventListener('focus', () => showSuggestions(input.value));

  // Ferme la liste si on clique ailleurs
  document.addEventListener('click', e => {
    if (!input.parentElement.contains(e.target)) list.style.display = 'none';
  }, { capture: true });
}

/**
 * Remplit le champ Distributeur avec la valeur choisie et ferme la liste
 */
function pickDistributeur(val) {
  const input = document.getElementById('f-distributeur');
  if (input) {
    input.value = val;
    const list = input.parentElement.querySelector('.autocomplete-list');
    if (list) list.style.display = 'none';
    input.classList.remove('field-error');
  }
}

// --- INIT ---

document.addEventListener('DOMContentLoaded', () => {

  // --- Branchement écran de connexion ---
  const loginUser = document.getElementById('login-user');
  const loginBtn  = document.getElementById('login-btn');
  const loginPwd  = document.getElementById('login-pwd');

  if (loginUser) loginUser.addEventListener('change', togglePwd);
  if (loginBtn)  loginBtn.addEventListener('click', doLogin);
  if (loginPwd)  loginPwd.addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });

  // Pré-sélectionne le dernier utilisateur connecté
  const lastUser = localStorage.getItem('mediawan_last_user');
  if (lastUser && loginUser) loginUser.value = lastUser;

  // --- Autocomplétion distributeur ---
  document.getElementById('dealModal').addEventListener('shown.bs.modal', () => {
    initAutocompleteDistributeur();
  });

});
