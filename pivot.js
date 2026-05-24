// ============================================================
// PIVOT.JS — Tableau croisé dynamique avec onglets
// ============================================================

const MOIS_ORDER = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];

const PIVOT_FIELDS = [
  { key: 'acheteur',     label: 'Acheteur',            level: 'deal'  },
  { key: 'typeachat',    label: "Type d'achat",         level: 'deal'  },
  { key: 'cessionnaire', label: 'Cessionnaire',         level: 'deal'  },
  { key: 'etat',         label: "État d'avancement",    level: 'deal'  },
  { key: 'statut',       label: 'Statut',               level: 'deal'  },
  { key: 'distributeur', label: 'Distributeur',         level: 'deal'  },
  { key: 'anneodm',      label: 'Année signature DM',   level: 'deal'  },
  { key: 'moisdm',       label: 'Mois signature DM',    level: 'deal',  isMois: true },
  { key: 'devise',       label: 'Devise',               level: 'deal'  },
  { key: 'creePar',      label: 'Créé par',             level: 'deal'  },
  { key: 'modifiePar',   label: 'Modifié par',          level: 'deal'  },
  { key: 'titrevf',      label: 'Titre VF / Original',  level: 'titre' },
  { key: 'genre',        label: 'Genre CSA',            level: 'titre' },
  { key: 'typeacht',     label: "Type d'achat titre",   level: 'titre' },
  { key: 'chaine',       label: 'Chaîne',               level: 'titre' },
  { key: 'grpchaine',    label: 'Groupe chaîne',        level: 'titre' },
  { key: 'format',       label: 'Format (min)',         level: 'titre' },
  { key: 'anneeddd',     label: 'Année début droits',   level: 'titre' },
  { key: 'moisddd',      label: 'Mois début droits',    level: 'titre', isMois: true },
  { key: 'dureedroits',  label: 'Durée droits (mois)',  level: 'titre' },
  { key: 'nbremd',       label: 'Nbre MD',              level: 'titre' },
  { key: 'svod',         label: 'SVOD',                 level: 'titre' },
  { key: 'europeen',     label: 'Européen',             level: 'titre' },
  { key: 'eof',          label: 'EOF',                  level: 'titre' },
  { key: 'vfex',         label: 'VF existante',         level: 'titre' },
  { key: 'prodinde',     label: 'Production indé',      level: 'titre' },
  { key: 'arcom',        label: 'Année ARCOM',          level: 'titre' },
];

const PIVOT_VALUES = [
  { key: 'montant',   label: 'Montant €',        fn: rows => rows.reduce((s,r)=>s+parseAmount(r._montanteur),0), fmt: v => v>0?v.toLocaleString('fr-FR')+' €':'—' },
  { key: 'nb_titres', label: 'Nb titres',         fn: rows => rows.length, fmt: v => v||'—' },
  { key: 'nb_eps',    label: 'Nb épisodes',       fn: rows => rows.reduce((s,r)=>s+parseInt(r.nbreeps||0),0), fmt: v => v||'—' },
  { key: 'nb_md',     label: 'Total MD',          fn: rows => rows.reduce((s,r)=>{ if(r.nbremd==='Illimité') return s; return s+parseInt(r.nbremd||0); },0), fmt: v => v||'—' },
  { key: 'duree',     label: 'Durée (H)',         fn: rows => rows.reduce((s,r)=>s+(parseFloat(r.format||0)*parseInt(r.nbreeps||0)/60),0), fmt: v => v>0?v.toFixed(1)+' h':'—' },
  { key: 'prix_unit', label: 'Prix unit. moy.',   fn: rows => { const v=rows.filter(r=>parseFloat(r.prixunit||0)>0); return v.length?v.reduce((s,r)=>s+parseFloat(r.prixunit||0),0)/v.length:0; }, fmt: v => v>0?Math.round(v).toLocaleString('fr-FR')+' €':'—' },
  { key: 'prix_ep',   label: 'Prix moy./ép.',     fn: rows => { const e=rows.reduce((s,r)=>s+parseInt(r.nbreeps||0),0); const a=rows.reduce((s,r)=>s+parseAmount(r._montanteur),0); return e>0?a/e:0; }, fmt: v => v>0?Math.round(v).toLocaleString('fr-FR')+' €':'—' },
  { key: 'prix_h',    label: 'Prix moy./h',       fn: rows => { const h=rows.reduce((s,r)=>s+(parseFloat(r.format||0)*parseInt(r.nbreeps||0)/60),0); const a=rows.reduce((s,r)=>s+parseAmount(r._montanteur),0); return h>0?a/h:0; }, fmt: v => v>0?Math.round(v).toLocaleString('fr-FR')+' €':'—' },
  { key: 'prix_md',   label: 'Prix moy./MD',      fn: rows => { const md=rows.reduce((s,r)=>{ if(!r.nbremd||r.nbremd==='(vide)') return s; if(r.nbremd==='Illimité') return s+5; return s+Math.min(parseInt(r.nbremd)||0,5); },0); const a=rows.reduce((s,r)=>s+parseAmount(r._montanteur),0); return md>0?a/md:0; }, fmt: v => v>0?Math.round(v).toLocaleString('fr-FR')+' €':'—' },
];

// --- COULEURS DÉGRADÉES POUR SOUS-TOTAUX ---
// Plus le niveau est profond, plus la couleur est claire
const SUBTOTAL_COLORS = [
  { bg: '#C4A97A', text: '#1a1a1a' }, // niveau 0 — doré foncé
  { bg: '#D4BF9A', text: '#1a1a1a' }, // niveau 1
  { bg: '#E4D5BA', text: '#1a1a1a' }, // niveau 2
  { bg: '#F0E8D5', text: '#1a1a1a' }, // niveau 3
  { bg: '#F5F0E8', text: '#444'    }, // niveau 4+
];

function getSubtotalColor(levelIdx) {
  return SUBTOTAL_COLORS[Math.min(levelIdx, SUBTOTAL_COLORS.length - 1)];
}

// --- ONGLETS ---
let pivotTabs = [{ id: 1, name: 'Vue 1', state: freshState() }];
let pivotActiveTab = 1;
let pivotTabCounter = 1;

function freshState() {
  return { rows: [], cols: [], vals: ['montant'], filters: [], levelSorts: [], manualOrders: {}, subtotalLevels: [], tabular: false, repeatLabels: true };
}

function getState() {
  return pivotTabs.find(t => t.id === pivotActiveTab).state;
}

// --- PERSISTANCE LOCALSTORAGE ---
function savePivotConfig() {
  try {
    localStorage.setItem('mediawan_pivot_tabs', JSON.stringify(pivotTabs));
    localStorage.setItem('mediawan_pivot_active', String(pivotActiveTab));
    localStorage.setItem('mediawan_pivot_counter', String(pivotTabCounter));
  } catch(e) { console.warn('Pivot save error', e); }
}

function loadPivotConfig() {
  try {
    const tabs    = localStorage.getItem('mediawan_pivot_tabs');
    const active  = localStorage.getItem('mediawan_pivot_active');
    const counter = localStorage.getItem('mediawan_pivot_counter');
    if (tabs) {
      pivotTabs       = JSON.parse(tabs);
      pivotActiveTab  = parseInt(active) || pivotTabs[0].id;
      pivotTabCounter = parseInt(counter) || pivotTabs.length;
    }
  } catch(e) { console.warn('Pivot load error', e); }
}

// --- DONNÉES ---
let pivotData = [];

function buildPivotData() {
  pivotData = [];
  deals.forEach(deal => {
    const statut = getStatus(deal);
    const base = {
      acheteur: deal.acheteur||'(vide)', typeachat: deal.typeachat||'(vide)',
      cessionnaire: deal.cessionnaire||'(vide)', etat: deal.etat||'(vide)',
      statut: statut==='anteriorite'?'Antériorité':statut==='encours'?'En cours':'Annulé',
      distributeur: deal.distributeur||'(vide)', anneodm: deal.anneodm||'(vide)',
      moisdm: deal.moisdm||'(vide)', devise: deal.devise||'EUR €',
      creePar: deal.creePar||'(vide)', modifiePar: deal.modifiePar||'(vide)',
      _dealId: deal.id,
    };
    if (deal.titres && deal.titres.length) {
      deal.titres.forEach(t => {
        pivotData.push({ ...base,
          titrevf: t.titrevf||t.titreoriginal||'(sans titre)',
          genre: t.genre||'(vide)', typeacht: t.typeacht||'(vide)',
          chaine: t.chaine||'(vide)',
          grpchaine: t.grpchaine||(t.chaine?(GROUPES[t.chaine]||'(vide)'):'(vide)'),
          format: t.format||'0', nbreeps: t.nbreeps||'1',
          anneeddd: t.anneeddd||'(vide)', moisddd: t.moisddd||'(vide)',
          dureedroits: t.dureedroits||'(vide)',
          nbremd: t.nbremdillimite==='OUI'?'Illimité':(t.nbremd||'(vide)'),
          svod: t.svod||'NON', europeen: t.europeen||'NON',
          eof: t.eof||'NON', vfex: t.vfex||'NON',
          prodinde: t.prodinde||'NON', arcom: t.arcom||'(vide)',
          prixunit: t.prixunit||'0', _montanteur: t.montanteur||'0',
        });
      });
    } else {
      pivotData.push({ ...base,
        titrevf:'(sans titre)',genre:'(vide)',typeacht:'(vide)',
        chaine:'(vide)',grpchaine:'(vide)',format:'0',nbreeps:'0',
        anneeddd:'(vide)',moisddd:'(vide)',dureedroits:'(vide)',
        nbremd:'(vide)',svod:'NON',europeen:'NON',eof:'NON',
        vfex:'NON',prodinde:'NON',arcom:'(vide)',
        prixunit:'0',_montanteur:deal.montanttotaldeal||'0',
      });
    }
  });
}

// --- INIT ---
function initPivot() {
  loadPivotConfig();
  buildPivotData();
  renderPivotTabs();
  renderPivotBuilder();
  renderPivotTable();
}

// --- REFRESH (appelé après chaque sauvegarde de deal) ---
function refreshPivotIfOpen() {
  const page = document.getElementById('page-analyse');
  if (page && page.classList.contains('active')) {
    buildPivotData();
    renderPivotTable();
  }
}

// --- ONGLETS ---
function renderPivotTabs() {
  const el = document.getElementById('pivot-tabs');
  if (!el) return;
  el.innerHTML = pivotTabs.map(t => `
    <div class="pivot-tab ${t.id===pivotActiveTab?'active':''}" onclick="switchPivotTab(${t.id})">
      <span class="pivot-tab-name" ondblclick="renamePivotTab(${t.id})" title="Double-cliquez pour renommer">${t.name}</span>
      ${pivotTabs.length>1?`<span onclick="event.stopPropagation();deletePivotTab(${t.id})" class="pivot-tab-close">×</span>`:''}
    </div>`).join('')
  + `<button onclick="addPivotTab()" class="pivot-tab-add" title="Ajouter un onglet"><i class="bi bi-plus"></i></button>`;
}

function switchPivotTab(id) {
  pivotActiveTab = id;
  savePivotConfig();
  renderPivotTabs();
  renderPivotBuilder();
  renderPivotTable();
}

function addPivotTab() {
  pivotTabCounter++;
  const newTab = { id: pivotTabCounter, name: 'Vue '+pivotTabCounter, state: freshState() };
  pivotTabs.push(newTab);
  pivotActiveTab = pivotTabCounter;
  savePivotConfig();
  renderPivotTabs();
  renderPivotBuilder();
  renderPivotTable();
}

function deletePivotTab(id) {
  if (pivotTabs.length <= 1) return;
  pivotTabs = pivotTabs.filter(t => t.id !== id);
  if (pivotActiveTab === id) pivotActiveTab = pivotTabs[0].id;
  savePivotConfig();
  renderPivotTabs();
  renderPivotBuilder();
  renderPivotTable();
}

function renamePivotTab(id) {
  const tab = pivotTabs.find(t => t.id === id);
  if (!tab) return;
  const newName = prompt('Renommer cet onglet :', tab.name);
  if (newName && newName.trim()) {
    tab.name = newName.trim();
    savePivotConfig();
    renderPivotTabs();
  }
}

// --- FILTRES ---
function getFilteredData() {
  const state = getState();
  return pivotData.filter(row => {
    return state.filters.every(f => {
      if (!f.vals || f.vals.length === 0) return false; // rien coché = rien ne passe
      return f.vals.includes(row[f.key]);
    });
  });
}

function getDistinctValues(key) {
  const vals = [...new Set(pivotData.map(r => r[key]))].filter(v => v && v !== '(vide)');
  const field = PIVOT_FIELDS.find(f => f.key === key);
  if (field && field.isMois) {
    return vals.sort((a,b) => {
      const ia = MOIS_ORDER.indexOf(a), ib = MOIS_ORDER.indexOf(b);
      return (ia===-1?99:ia)-(ib===-1?99:ib);
    });
  }
  return vals.sort();
}

function addPivotFilter() {
  const state = getState();
  const usedKeys = state.filters.map(f => f.key);
  const available = PIVOT_FIELDS.filter(f => !usedKeys.includes(f.key));
  if (!available.length) { showToast('Tous les filtres sont déjà ajoutés','danger'); return; }
  const sel = document.getElementById('pivot-filter-field-sel');
  if (sel) {
    sel.innerHTML = '<option value="">-- Choisir une étiquette --</option>' +
      available.map(f => `<option value="${f.key}">${f.label}</option>`).join('');
    sel.style.display = 'inline-block';
    sel.focus();
    sel.onchange = () => {
      if (!sel.value) return;
      const allV = getDistinctValues(sel.value);
      state.filters.push({ key: sel.value, vals: [...allV] }); // tout coché par défaut
      sel.style.display = 'none';
      savePivotConfig();
      renderPivotBuilder();
      renderPivotTable();
    };
  }
}

function togglePivotFilterVal(idx, val) {
  const state = getState();
  const f = state.filters[idx];
  if (!f.vals) f.vals = [];
  const i = f.vals.indexOf(val);
  if (i >= 0) f.vals.splice(i, 1);
  else f.vals.push(val);
  savePivotConfig();
  renderPivotTable();
}

function togglePivotFilterAll(idx) {
  const state = getState();
  const f = state.filters[idx];
  const allVals = getDistinctValues(f.key);
  f.vals = f.vals.length === allVals.length ? [] : [...allVals];
  savePivotConfig();
  renderPivotBuilder();
  renderPivotTable();
}

function removePivotFilter(idx) {
  const state = getState();
  state.filters.splice(idx, 1);
  savePivotConfig();
  renderPivotBuilder();
  renderPivotTable();
}

function toggleTabularMode() {
  const state = getState();
  state.tabular = !state.tabular;
  savePivotConfig();
  renderPivotBuilder();
  renderPivotTable();
}

function toggleRepeatLabels() {
  const state = getState();
  state.repeatLabels = !state.repeatLabels;
  savePivotConfig();
  renderPivotTable();
}

// --- DRAG & DROP ---
let draggedKey = null;
let draggedFrom = null;

function pivotDragStart(e) {
  const chip = e.target.closest('.pivot-chip');
  draggedKey  = chip?.dataset.key;
  draggedFrom = chip?.dataset.zone || 'available';
  e.dataTransfer.effectAllowed = 'move';
}

function pivotDragOver(e, zone) {
  e.preventDefault();
  e.stopPropagation();
}

function pivotDrop(e, zone) {
  e.preventDefault();
  e.stopPropagation();
  if (!draggedKey) return;
  const state = getState();
  state.rows = state.rows.filter(k => k !== draggedKey);
  state.cols = state.cols.filter(k => k !== draggedKey);
  if (zone === 'rows' && !state.rows.includes(draggedKey)) state.rows.push(draggedKey);
  if (zone === 'cols' && !state.cols.includes(draggedKey)) state.cols.push(draggedKey);
  state.manualOrder = null;
  draggedKey = draggedFrom = null;
  savePivotConfig();
  renderPivotBuilder();
  renderPivotTable();
}

function pivotRemove(key) {
  const state = getState();
  state.rows = state.rows.filter(k => k !== key);
  state.cols = state.cols.filter(k => k !== key);
  state.manualOrder = null;
  renderPivotBuilder();
  renderPivotTable();
}

function togglePivotVal(key) {
  const state = getState();
  if (state.vals.includes(key)) {
    if (state.vals.length > 1) state.vals = state.vals.filter(k => k !== key);
  } else {
    state.vals.push(key);
  }
  renderPivotBuilder();
  renderPivotTable();
}

// --- TRI PAR NIVEAU ---

function setPivotLevelSort(levelIdx, valKey, dir) {
  const state = getState();
  while (state.levelSorts.length <= levelIdx) state.levelSorts.push(null);
  // Toggle : si même tri déjà actif, on le désactive
  const cur = state.levelSorts[levelIdx];
  if (cur && cur.valKey === valKey && cur.dir === dir) {
    state.levelSorts[levelIdx] = null;
  } else {
    state.levelSorts[levelIdx] = { valKey, dir };
  }
  state.manualOrders = {};
  savePivotConfig();
  renderPivotTable();
}

function getLevelSort(levelIdx) {
  const state = getState();
  return state.levelSorts?.[levelIdx] || null;
}

// --- SOUS-TOTAUX PAR NIVEAU ---

function toggleSubtotalLevel(levelIdx) {
  const state = getState();
  while (state.subtotalLevels.length <= levelIdx) state.subtotalLevels.push(false);
  state.subtotalLevels[levelIdx] = !state.subtotalLevels[levelIdx];
  savePivotConfig();
  renderPivotBuilder();
  renderPivotTable();
}

function isSubtotalEnabled(levelIdx) {
  const state = getState();
  return state.subtotalLevels[levelIdx] === true;
}

// --- DRAG DES LIGNES (par parent) ---
let dragRowKey    = null;
let dragRowParent = null;

function rowDragStart(e, rk, parentKey) {
  dragRowKey    = rk;
  dragRowParent = parentKey;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', rk); // requis pour Firefox
  e.stopPropagation();
}

function rowDragOver(e) {
  e.preventDefault();
  e.stopPropagation();
}

function rowDrop(e, targetRk, parentKey) {
  e.preventDefault();
  e.stopPropagation();
  if (!dragRowKey || dragRowKey === targetRk || dragRowParent !== parentKey) { dragRowKey = null; return; }
  const state  = getState();
  const mapKey = parentKey || '__root__';
  if (!state.manualOrders) state.manualOrders = {};
  if (!state.manualOrders[mapKey]) { dragRowKey = null; return; }
  const arr  = state.manualOrders[mapKey];
  const from = arr.indexOf(dragRowKey);
  const to   = arr.indexOf(targetRk);
  if (from < 0 || to < 0) { dragRowKey = null; return; }
  arr.splice(from, 1);
  arr.splice(to, 0, dragRowKey);
  dragRowKey = dragRowParent = null;
  savePivotConfig();
  renderPivotTable();
}

// --- BUILDER UI ---
function renderPivotBuilder() {
  const container = document.getElementById('pivot-builder');
  if (!container) return;
  const state = getState();
  const usedKeys = [...state.rows, ...state.cols];
  const available = PIVOT_FIELDS.filter(f => !usedKeys.includes(f.key));

  container.innerHTML = `
    <div style="display:grid;grid-template-columns:210px 1fr 1fr 1fr;gap:1rem;align-items:start">

      <!-- Étiquettes disponibles -->
      <div>
        <div class="pivot-zone-label">Étiquettes disponibles</div>
        <div id="pivot-available" class="pivot-zone pivot-zone-available"
             ondragover="pivotDragOver(event,'available')"
             ondrop="pivotDrop(event,'available')">
          ${available.map(f => pivotChip(f.key,f.label,f.level,false)).join('')}
          ${available.length===0?'<span style="font-size:.72rem;color:#aaa">Toutes utilisées</span>':''}
        </div>
      </div>

      <!-- Lignes -->
      <div>
        <div class="pivot-zone-label"><i class="bi bi-arrow-down me-1"></i>Lignes</div>
        <div id="pivot-rows" class="pivot-zone pivot-zone-active"
             ondragover="pivotDragOver(event,'rows')"
             ondrop="pivotDrop(event,'rows')">
          ${state.rows.map(k => { const f=PIVOT_FIELDS.find(x=>x.key===k); return f?pivotChip(k,f.label,f.level,true):''; }).join('')}
          ${state.rows.length===0?'<span style="font-size:.72rem;color:#aaa">Glissez ici</span>':''}
        </div>

        <!-- Colonnes -->
        <div class="pivot-zone-label" style="margin-top:.75rem"><i class="bi bi-arrow-right me-1"></i>Colonnes</div>
        <div id="pivot-cols" class="pivot-zone pivot-zone-active"
             ondragover="pivotDragOver(event,'cols')"
             ondrop="pivotDrop(event,'cols')">
          ${state.cols.map(k => { const f=PIVOT_FIELDS.find(x=>x.key===k); return f?pivotChip(k,f.label,f.level,true):''; }).join('')}
          ${state.cols.length===0?'<span style="font-size:.72rem;color:#aaa">Glissez ici</span>':''}
        </div>
      </div>

      <!-- Valeurs -->
      <div>
        <div class="pivot-zone-label"><i class="bi bi-calculator me-1"></i>Valeurs</div>
        <div style="display:flex;flex-direction:column;gap:.22rem">
          ${PIVOT_VALUES.map(v => `
            <label style="display:flex;align-items:center;gap:.5rem;font-size:.75rem;cursor:pointer;padding:.22rem .5rem;border-radius:3px;background:${state.vals.includes(v.key)?'var(--primary)':'white'};color:${state.vals.includes(v.key)?'white':'var(--text)'};border:1px solid ${state.vals.includes(v.key)?'var(--primary)':'var(--border)'}">
              <input type="checkbox" ${state.vals.includes(v.key)?'checked':''} onchange="togglePivotVal('${v.key}')" style="cursor:pointer;accent-color:var(--accent)">
              ${v.label}
            </label>`).join('')}
          <div style="margin-top:.5rem;padding-top:.4rem;border-top:1px solid var(--border)">
            <div class="pivot-zone-label" style="margin-bottom:.3rem"><i class="bi bi-table me-1"></i>Format</div>
            <div style="display:flex;gap:.3rem;margin-bottom:.3rem">
              <button onclick="if(getState().tabular)toggleTabularMode()" style="flex:1;font-size:.7rem;padding:.25rem .4rem;border-radius:3px;cursor:pointer;border:1px solid ${!state.tabular?'var(--accent)':'var(--border)'};background:${!state.tabular?'var(--primary)':'white'};color:${!state.tabular?'var(--accent)':'var(--text-soft)'}">
                <i class="bi bi-list-ul me-1"></i>Compact
              </button>
              <button onclick="if(!getState().tabular)toggleTabularMode()" style="flex:1;font-size:.7rem;padding:.25rem .4rem;border-radius:3px;cursor:pointer;border:1px solid ${state.tabular?'var(--accent)':'var(--border)'};background:${state.tabular?'var(--primary)':'white'};color:${state.tabular?'var(--accent)':'var(--text-soft)'}">
                <i class="bi bi-grid me-1"></i>Tabulaire
              </button>
            </div>
            ${state.tabular ? `
            <label style="display:flex;align-items:center;gap:.4rem;font-size:.72rem;cursor:pointer">
              <input type="checkbox" ${state.repeatLabels!==false?'checked':''} onchange="toggleRepeatLabels()" style="accent-color:var(--accent)">
              <span style="color:var(--text-soft)">Répéter les étiquettes</span>
            </label>` : ''}
          </div>
        </div>
      </div>

      <!-- Filtres multi-sélection -->
      <div>
        <div class="pivot-zone-label"><i class="bi bi-funnel me-1"></i>Filtres actifs</div>
        <div style="display:flex;flex-direction:column;gap:.4rem">
          ${state.filters.map((f,i) => {
            const field   = PIVOT_FIELDS.find(x => x.key === f.key);
            const allVals = getDistinctValues(f.key);
            const selVals = f.vals || [];
            const allSel  = selVals.length === 0 || selVals.length === allVals.length;
            const label   = selVals.length === 0 ? 'Tout' : selVals.length === 1 ? selVals[0] : `${selVals.length} sélectionnés`;
            return `<div style="position:relative">
              <div style="display:flex;align-items:center;gap:.3rem">
                <span style="font-size:.68rem;font-weight:600;color:var(--accent-dk);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${field?.label||f.key}</span>
                <span onclick="removePivotFilter(${i})" style="cursor:pointer;color:#aaa;font-size:.85rem">×</span>
              </div>
              <div style="position:relative;margin-top:.15rem">
                <button onclick="document.getElementById('pf-drop-${i}').style.display=document.getElementById('pf-drop-${i}').style.display==='block'?'none':'block'"
                  style="width:100%;text-align:left;font-size:.72rem;padding:.22rem .5rem;border:1px solid ${selVals.length>0?'var(--accent)':'var(--border)'};border-radius:2px;background:${selVals.length>0?'#faf5eb':'white'};cursor:pointer;font-family:Jost,sans-serif;display:flex;justify-content:space-between;align-items:center">
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${label}</span>
                  <i class="bi bi-chevron-down" style="font-size:.6rem;flex-shrink:0"></i>
                </button>
                <div id="pf-drop-${i}" style="display:none;position:absolute;top:100%;left:0;right:0;background:white;border:1px solid var(--border);border-top:none;border-radius:0 0 3px 3px;box-shadow:0 4px 12px rgba(0,0,0,.1);z-index:999;max-height:180px;overflow-y:auto">
                  <label style="display:flex;align-items:center;gap:.4rem;padding:.3rem .5rem;font-size:.72rem;cursor:pointer;border-bottom:1px solid var(--beige-md);font-weight:600">
                    <input type="checkbox" ${allSel?'checked':''} onchange="togglePivotFilterAll(${i})" style="accent-color:var(--accent)">
                    Tout sélectionner
                  </label>
                  ${allVals.map(v => `
                    <label style="display:flex;align-items:center;gap:.4rem;padding:.25rem .5rem;font-size:.72rem;cursor:pointer;hover:background:#faf8f4">
                      <input type="checkbox" ${selVals.includes(v)||selVals.length===0?'checked':''} onchange="togglePivotFilterVal(${i},'${v.replace(/'/g,"\\'")}');document.getElementById('pf-drop-${i}').style.display='block'" style="accent-color:var(--accent)">
                      ${v}
                    </label>`).join('')}
                </div>
              </div>
            </div>`;
          }).join('')}
          <button onclick="addPivotFilter()" style="font-size:.72rem;padding:.25rem .5rem;border:1px dashed var(--accent);border-radius:3px;background:white;cursor:pointer;color:var(--accent-dk);margin-top:.1rem">
            <i class="bi bi-plus me-1"></i>Ajouter un filtre
          </button>
          <select id="pivot-filter-field-sel" style="display:none;font-size:.75rem;border:1px solid var(--accent);border-radius:3px;padding:.25rem;font-family:Jost,sans-serif"></select>
        </div>
      </div>
    </div>`;
}

function pivotChip(key, label, level, removable) {
  const bg     = level==='deal' ? '#f5f0e8' : '#e8eef5';
  const border = level==='deal' ? 'var(--accent)' : '#9ab3cc';
  const color  = level==='deal' ? 'var(--accent-dk)' : '#1565c0';
  return `<span class="pivot-chip" draggable="true"
    data-key="${key}" data-level="${level}" data-zone="${removable?'zone':'available'}"
    ondragstart="pivotDragStart(event)"
    style="display:inline-flex;align-items:center;gap:.3rem;background:${bg};border:1px solid ${border};border-radius:3px;padding:.2rem .5rem;font-size:.72rem;cursor:grab;white-space:nowrap;user-select:none;margin:.1rem">
    <span style="color:${color};font-weight:600">${label}</span>
    ${removable?`<span onclick="pivotRemove('${key}')" style="cursor:pointer;color:#888;margin-left:.2rem;font-weight:700">×</span>`:''}
  </span>`;
}

// --- TABLEAU ---
function sortPivotValues(vals, fieldKey) {
  const field = PIVOT_FIELDS.find(f => f.key === fieldKey);
  if (field && field.isMois) {
    return vals.sort((a,b) => {
      const ma=a.split('|||').find(p=>MOIS_ORDER.includes(p));
      const mb=b.split('|||').find(p=>MOIS_ORDER.includes(p));
      const ia=ma?MOIS_ORDER.indexOf(ma):99;
      const ib=mb?MOIS_ORDER.indexOf(mb):99;
      return ia!==ib ? ia-ib : a.localeCompare(b);
    });
  }
  return vals.sort();
}

function getRowKey(row, fields) {
  return fields.map(k => row[k]||'(vide)').join('|||');
}

function renderPivotTable() {
  const container = document.getElementById('pivot-table');
  if (!container) return;
  const state = getState();

  if (state.rows.length===0 && state.cols.length===0) {
    container.innerHTML = '<div class="no-data" style="padding:3rem">Glissez au moins une étiquette dans Lignes ou Colonnes</div>';
    return;
  }

  const data = getFilteredData();
  const vals = PIVOT_VALUES.filter(v => state.vals.includes(v.key));

  // Colonnes
  let colValues = state.cols.length>0
    ? [...new Set(data.map(r => getRowKey(r,state.cols)))]
    : ['__total__'];
  if (state.cols.length===1) colValues = sortPivotValues(colValues, state.cols[0]);
  else colValues = colValues.sort();

  // Lignes
  let rowValues = state.rows.length>0
    ? [...new Set(data.map(r => getRowKey(r,state.rows)))]
    : ['__total__'];
  if (state.rows.length===1) rowValues = sortPivotValues(rowValues, state.rows[0]);
  else rowValues = rowValues.sort();

  // Map cellules
  const cellMap = {};
  data.forEach(row => {
    const rk = state.rows.length>0 ? getRowKey(row,state.rows) : '__total__';
    const ck = state.cols.length>0 ? getRowKey(row,state.cols) : '__total__';
    if (!cellMap[rk]) cellMap[rk]={};
    if (!cellMap[rk][ck]) cellMap[rk][ck]=[];
    cellMap[rk][ck].push(row);
  });

  // Totaux
  const rowTotals = {};
  rowValues.forEach(rk => { rowTotals[rk]=[]; colValues.forEach(ck => (cellMap[rk]?.[ck]||[]).forEach(r=>rowTotals[rk].push(r))); });
  const colTotals = {};
  colValues.forEach(ck => { colTotals[ck]=[]; rowValues.forEach(rk => (cellMap[rk]?.[ck]||[]).forEach(r=>colTotals[ck].push(r))); });

  // Tri par valeur
  if (state.sortCol !== null) {
    const sortValFn = PIVOT_VALUES.find(v=>v.key===state.sortCol)?.fn || (rows=>rows.length);
    rowValues.sort((a,b) => {
      const va = sortValFn(rowTotals[a]||[]);
      const vb = sortValFn(rowTotals[b]||[]);
      return state.sortDir==='asc' ? va-vb : vb-va;
    });
    state.manualOrder = [...rowValues];
  }

  // Ordre manuel
  if (state.manualOrder) {
    rowValues = state.manualOrder.filter(k => rowValues.includes(k));
    const missing = rowValues.filter(k => !state.manualOrder.includes(k));
    rowValues = [...rowValues, ...missing];
  }

  if (!state.manualOrder) state.manualOrder = [...rowValues];

  const nbRowCols = state.rows.length || 1;
  const nbValCols = vals.length;

  let html = `<div style="overflow-x:auto"><table style="border-collapse:collapse;font-size:.75rem;width:100%">`;

  // Header
  html += '<thead>';
  if (state.cols.length>0) {
    html += `<tr style="background:var(--primary)">`;
    html += `<th colspan="${nbRowCols}" style="padding:.4rem .75rem;border-right:2px solid var(--accent)"></th>`;
    colValues.forEach(ck => {
      const label = ck==='__total__'?'Total':ck.split('|||').join(' / ');
      html += `<th colspan="${nbValCols}" style="padding:.4rem .75rem;text-align:center;color:white;font-size:.68rem;letter-spacing:.05em;text-transform:uppercase;border-right:1px solid rgba(255,255,255,.1)">${label}</th>`;
    });
    html += `<th colspan="${nbValCols}" style="padding:.4rem .75rem;text-align:center;color:var(--accent);font-size:.68rem;text-transform:uppercase;border-left:2px solid var(--accent)">TOTAL</th>`;
    html += '</tr>';
  }

  // Header : champs de ligne (avec ∑ et tris par niveau) + valeurs
  html += `<tr style="background:var(--secondary)">`;
  (state.rows.length>0?state.rows:['__']).forEach((k,i) => {
    const lbl    = PIVOT_FIELDS.find(f=>f.key===k)?.label||'—';
    const isLast = i===nbRowCols-1;
    const subOn  = isSubtotalEnabled(i);
    const lvSort = getLevelSort(i);
    html += `<th style="padding:.4rem .6rem;color:rgba(255,255,255,.8);font-size:.63rem;text-transform:uppercase;letter-spacing:.06em;${isLast?'border-right:2px solid var(--accent)':''}">
      <div style="display:flex;align-items:center;gap:.3rem;flex-wrap:wrap">
        <span style="flex:1">${k==='__'?'':lbl}</span>
        ${k!=='__' ? `
        <span style="display:flex;flex-direction:column;gap:1px" title="Trier ce niveau">
          <button onclick="setPivotLevelSort(${i},'montant','asc')" style="background:none;border:none;cursor:pointer;padding:0;line-height:1;font-size:.65rem;color:${lvSort?.dir==='asc'?'var(--accent)':'rgba(255,255,255,.35)'}">▲</button>
          <button onclick="setPivotLevelSort(${i},'montant','desc')" style="background:none;border:none;cursor:pointer;padding:0;line-height:1;font-size:.65rem;color:${lvSort?.dir==='desc'?'var(--accent)':'rgba(255,255,255,.35)'}">▼</button>
        </span>
        <button onclick="toggleSubtotalLevel(${i})" title="${subOn?'Désactiver':'Activer'} sous-totaux"
          style="background:none;border:1px solid ${subOn?'var(--accent)':'rgba(255,255,255,.25)'};border-radius:2px;cursor:pointer;padding:.05rem .22rem;font-size:.6rem;color:${subOn?'var(--accent)':'rgba(255,255,255,.35)'}">∑</button>
        ` : ''}
      </div>
    </th>`;
  });
  const allColGroups = state.cols.length>0 ? [...colValues,'__grand__'] : ['__total__'];
  allColGroups.forEach((ck) => {
    vals.forEach((v) => {
      const isGrand = ck==='__grand__';
      html += `<th style="padding:.35rem .5rem;text-align:right;color:${isGrand?'var(--accent)':'rgba(255,255,255,.7)'};font-size:.63rem;text-transform:uppercase;${isGrand?'border-left:2px solid var(--accent)':''}">
        <span>${v.label}</span>
      </th>`;
    });
  });
  html += '</tr></thead><tbody>';

  // --- Rendu récursif par niveau ---
  const allCols = state.cols.length > 0 ? [...colValues, '__grand__'] : ['__total__'];

  function renderLevel(levelIdx, parentFilter, indent, parentKey) {
    const field = state.rows[levelIdx];
    if (!field) return '';
    const isLastLevel  = levelIdx === state.rows.length - 1;
    const showSubtotal = isSubtotalEnabled(levelIdx);
    const lvSort       = getLevelSort(levelIdx);
    const mapKey       = parentKey || '__root__';

    // Valeurs distinctes à ce niveau
    const fieldDef = PIVOT_FIELDS.find(f => f.key === field);
    let levelVals  = [...new Set(parentFilter.map(r => r[field]))];

    // Tri automatique par valeur
    if (lvSort) {
      const valFn = PIVOT_VALUES.find(v => v.key === lvSort.valKey)?.fn || (r => r.length);
      levelVals.sort((a, b) => {
        const ra = parentFilter.filter(r => r[field] === a);
        const rb = parentFilter.filter(r => r[field] === b);
        const va = valFn(ra), vb = valFn(rb);
        return lvSort.dir === 'asc' ? va - vb : vb - va;
      });
      // Initialise l'ordre manuel si pas déjà fait
      if (!state.manualOrders) state.manualOrders = {};
      if (!state.manualOrders[mapKey]) state.manualOrders[mapKey] = [...levelVals];
    } else if (fieldDef?.isMois) {
      levelVals.sort((a,b) => {
        const ia=MOIS_ORDER.indexOf(a), ib=MOIS_ORDER.indexOf(b);
        return (ia===-1?99:ia)-(ib===-1?99:ib);
      });
    } else {
      levelVals.sort();
    }

    // Applique l'ordre manuel s'il existe
    if (!state.manualOrders) state.manualOrders = {};
    if (!state.manualOrders[mapKey]) {
      state.manualOrders[mapKey] = [...levelVals];
    } else {
      // Ajoute les nouvelles valeurs qui ne seraient pas encore dans l'ordre manuel
      const existing = state.manualOrders[mapKey];
      levelVals.forEach(v => { if (!existing.includes(v)) existing.push(v); });
      // Filtre les valeurs qui n'existent plus
      state.manualOrders[mapKey] = existing.filter(v => levelVals.includes(v));
      levelVals = state.manualOrders[mapKey];
    }

    let out = '';
    const paddingLeft = 0.75 + indent * 1.2;

    levelVals.forEach((val, vi) => {
      const isLast   = vi === levelVals.length - 1;
      const filtered = parentFilter.filter(r => r[field] === val);
      const valSafe  = val.replace(/\\/g,'\\\\').replace(/'/g,"\\'");
      const mapKeySafe = mapKey.replace(/\\/g,'\\\\').replace(/'/g,"\\'");
      const bgEven   = indent===0?(vi%2===0?'white':'#faf8f4'):indent===1?'#fafaf7':'#f8f8f8';

      if (isLastLevel) {
        // Feuille draggable
        out += `<tr draggable="true"
          ondragstart="rowDragStart(event,'${valSafe}','${mapKeySafe}')"
          ondragover="rowDragOver(event)"
          ondrop="rowDrop(event,'${valSafe}','${mapKeySafe}')"
          style="background:${bgEven};border-bottom:1px solid var(--beige-md);cursor:grab">`;
        if (state.tabular) {
          // Mode tabulaire : une cellule par niveau
          for (let l = 0; l < levelIdx; l++) out += `<td style="border-right:1px solid var(--beige-md)"></td>`;
          out += `<td style="padding:.3rem .5rem .3rem .75rem;font-weight:500;color:var(--primary);border-right:2px solid var(--accent)">
            <span style="color:#ccc;margin-right:.3rem;font-size:.75rem">≡</span>${val}
          </td>`;
        } else {
          // Mode compact
          out += `<td colspan="${nbRowCols}" style="padding:.3rem .5rem .3rem ${paddingLeft}rem;font-weight:500;color:var(--primary);border-right:2px solid var(--accent)">
            <span style="color:#ccc;margin-right:.3rem;font-size:.75rem">≡</span>${val}
          </td>`;
        }
        allCols.forEach(ck => {
          const colRows = (ck==='__grand__'||ck==='__total__') ? filtered : filtered.filter(r => getRowKey(r,state.cols)===ck);
          vals.forEach(v => {
            const isGrand = ck==='__grand__';
            out += `<td style="padding:.3rem .75rem;text-align:right;${isGrand?'font-weight:700;background:#f5f0e8;border-left:2px solid var(--accent)':''}">${v.fmt(v.fn(colRows))}</td>`;
          });
        });
        out += '</tr>';
      } else {
        // Nœud intermédiaire draggable — affiche les montants agrégés
        out += `<tr draggable="true"
          ondragstart="rowDragStart(event,'${valSafe}','${mapKeySafe}')"
          ondragover="rowDragOver(event)"
          ondrop="rowDrop(event,'${valSafe}','${mapKeySafe}')"
          style="background:${bgEven};border-bottom:1px solid var(--beige-md);cursor:grab">`;
        if (state.tabular) {
          for (let l = 0; l < levelIdx; l++) out += `<td style="border-right:1px solid var(--beige-md)"></td>`;
          out += `<td style="padding:.35rem .5rem .35rem .75rem;font-weight:700;color:var(--primary);border-right:2px solid var(--accent)">
            <span style="color:#ccc;margin-right:.3rem;font-size:.75rem">≡</span>${val}
          </td>`;
          // Cellules vides pour les niveaux enfants
          for (let l = levelIdx + 1; l < nbRowCols; l++) out += `<td style="border-right:${l===nbRowCols-1?'2px solid var(--accent)':'1px solid var(--beige-md)'}"></td>`;
        } else {
          out += `<td colspan="${nbRowCols}" style="padding:.35rem .5rem .35rem ${paddingLeft}rem;font-weight:700;color:var(--primary);border-right:2px solid var(--accent)">
            <span style="color:#ccc;margin-right:.3rem;font-size:.75rem">≡</span>${val}
          </td>`;
        }
        // Montants agrégés sur le nœud intermédiaire
        allCols.forEach(ck => {
          const colRows = (ck==='__grand__'||ck==='__total__') ? filtered : filtered.filter(r => getRowKey(r,state.cols)===ck);
          vals.forEach(v => {
            const isGrand = ck==='__grand__';
            out += `<td style="padding:.35rem .75rem;text-align:right;font-weight:600;color:#555;${isGrand?'background:#f5f0e8;border-left:2px solid var(--accent)':''}">${v.fmt(v.fn(colRows))}</td>`;
          });
        });
        out += '</tr>';
        // Enfants
        out += renderLevel(levelIdx + 1, filtered, indent + 1, mapKey + '|||' + val);
      }

      // Sous-total si activé et pas dernier
      if (showSubtotal && !isLast) {
        const subColor = getSubtotalColor(levelIdx);
        out += `<tr style="background:${subColor.bg};border-top:1px solid var(--accent);border-bottom:2px solid var(--accent)">`;
        out += `<td colspan="${nbRowCols}" style="padding:.28rem .75rem .28rem ${paddingLeft}rem;font-weight:700;color:${subColor.text};font-size:.72rem;border-right:2px solid var(--accent)">∑ ${val}</td>`;
        allCols.forEach(ck => {
          const colRows = (ck==='__grand__'||ck==='__total__') ? filtered : filtered.filter(r => getRowKey(r,state.cols)===ck);
          vals.forEach(v => {
            const isGrand = ck==='__grand__';
            out += `<td style="padding:.28rem .75rem;text-align:right;font-weight:700;color:${subColor.text};${isGrand?'border-left:2px solid var(--accent)':''}">${v.fmt(v.fn(colRows))}</td>`;
          });
        });
        out += '</tr>';
      }
    });
    return out;
  }

  if (!state.tabular || state.rows.length === 0) {
    html += renderLevel(0, data, 0, null);
  } else {
    function collectLeaves(levelIdx, parentFilter, ancestors) {
      const field = state.rows[levelIdx];
      if (!field) return [];
      const isLastLevel = levelIdx === state.rows.length - 1;
      const fieldDef    = PIVOT_FIELDS.find(f => f.key === field);
      let levelVals     = [...new Set(parentFilter.map(r => r[field]))];
      const lvSort      = getLevelSort(levelIdx);
      if (lvSort) {
        const valFn = PIVOT_VALUES.find(v => v.key === lvSort.valKey)?.fn || (r => r.length);
        levelVals.sort((a,b) => { const ra=parentFilter.filter(r=>r[field]===a),rb=parentFilter.filter(r=>r[field]===b); return lvSort.dir==='asc'?valFn(ra)-valFn(rb):valFn(rb)-valFn(ra); });
      } else if (fieldDef?.isMois) {
        levelVals.sort((a,b)=>{ const ia=MOIS_ORDER.indexOf(a),ib=MOIS_ORDER.indexOf(b); return (ia===-1?99:ia)-(ib===-1?99:ib); });
      } else levelVals.sort();
      const leaves = [];
      levelVals.forEach(val => {
        const filtered = parentFilter.filter(r => r[field] === val);
        const newAnc   = [...ancestors, val];
        if (isLastLevel) leaves.push({ ancestors: newAnc, filtered });
        else leaves.push(...collectLeaves(levelIdx + 1, filtered, newAnc));
      });
      return leaves;
    }

    const leaves = collectLeaves(0, data, []);

    // renderLevel n'est pas appelé en mode tabulaire : on initialise manualOrders manuellement
    if (!state.manualOrders) state.manualOrders = {};
    const _tabGroups = {};
    leaves.forEach(leaf => {
      const pk = ['__root__', ...leaf.ancestors.slice(0, -1)].join('|||');
      if (!_tabGroups[pk]) _tabGroups[pk] = [];
      const v = leaf.ancestors[leaf.ancestors.length - 1];
      if (!_tabGroups[pk].includes(v)) _tabGroups[pk].push(v);
    });
    Object.keys(_tabGroups).forEach(pk => {
      if (!state.manualOrders[pk]) {
        state.manualOrders[pk] = [..._tabGroups[pk]];
      } else {
        const ex = state.manualOrders[pk];
        _tabGroups[pk].forEach(v => { if (!ex.includes(v)) ex.push(v); });
        state.manualOrders[pk] = ex.filter(v => _tabGroups[pk].includes(v));
      }
    });
    // Applique l'ordre manuel au résultat de collectLeaves
    leaves.sort((a, b) => {
      const pkA = ['__root__', ...a.ancestors.slice(0, -1)].join('|||');
      const pkB = ['__root__', ...b.ancestors.slice(0, -1)].join('|||');
      if (pkA !== pkB) return 0;
      const ord = state.manualOrders[pkA] || [];
      const ia  = ord.indexOf(a.ancestors[a.ancestors.length - 1]);
      const ib  = ord.indexOf(b.ancestors[b.ancestors.length - 1]);
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
    });

    let prevAncestors = [];
    leaves.forEach((leaf, li) => {
      const isEven    = li % 2 === 0;
      const lastVal   = leaf.ancestors[leaf.ancestors.length - 1];
      const lastSafe  = lastVal.replace(/\\/g,'\\\\').replace(/'/g,"\\'");
      const parentKey = ['__root__', ...leaf.ancestors.slice(0, -1)].join('|||');
      const parSafe   = parentKey.replace(/\\/g,'\\\\').replace(/'/g,"\\'");

      // Sous-totaux en tabulaire : insère une ligne de sous-total quand un ancêtre change
      if (prevAncestors.length > 0) {
        // Trouve le niveau le plus haut qui a changé
        let firstChangedLevel = -1;
        leaf.ancestors.forEach((anc, ai) => {
          if (ai < leaf.ancestors.length - 1 && firstChangedLevel === -1 && anc !== prevAncestors[ai]) {
            firstChangedLevel = ai;
          }
        });

        if (firstChangedLevel >= 0) {
          // Génère les sous-totaux du niveau le plus profond au moins profond (droite → gauche)
          for (let ai = state.rows.length - 2; ai >= firstChangedLevel; ai--) {
            if (!isSubtotalEnabled(ai)) continue;
            const prevGroupVal    = prevAncestors[ai];
            const prevGroupFilter = data.filter(r => state.rows.slice(0, ai + 1).every((f, fi) => r[f] === prevAncestors[fi]));
            const subColor        = getSubtotalColor(ai);
            html += `<tr style="background:${subColor.bg};border-top:1px solid var(--accent);border-bottom:1px solid rgba(0,0,0,.06)">`;
            for (let l = 0; l < ai; l++) html += `<td style="border-right:1px solid var(--beige-md)"></td>`;
            html += `<td colspan="${nbRowCols - ai}" style="padding:.3rem .75rem;font-weight:700;color:${subColor.text};font-size:.72rem;border-right:2px solid var(--accent)">∑ ${prevGroupVal}</td>`;
            allCols.forEach(ck => {
              const colRows = (ck==='__grand__'||ck==='__total__') ? prevGroupFilter : prevGroupFilter.filter(r => getRowKey(r,state.cols)===ck);
              vals.forEach(v => {
                const isGrand = ck==='__grand__';
                html += `<td style="padding:.3rem .75rem;text-align:right;font-weight:700;color:${subColor.text};${isGrand?'border-left:2px solid var(--accent)':''}">${v.fmt(v.fn(colRows))}</td>`;
              });
            });
            html += '</tr>';
          }
        }
      }

      html += `<tr draggable="true"
        ondragstart="rowDragStart(event,'${lastSafe}','${parSafe}')"
        ondragover="rowDragOver(event)"
        ondrop="rowDrop(event,'${lastSafe}','${parSafe}')"
        style="background:${isEven?'white':'#faf8f4'};border-bottom:1px solid var(--beige-md);cursor:grab">`;

      leaf.ancestors.forEach((anc, ai) => {
        const isLastCol = ai === leaf.ancestors.length - 1;
        const show      = state.repeatLabels !== false || ai >= prevAncestors.length || anc !== prevAncestors[ai];
        html += `<td style="padding:.3rem .5rem .3rem .75rem;font-weight:${isLastCol?500:400};color:${show?'var(--primary)':'transparent'};border-right:${isLastCol?'2px solid var(--accent)':'1px solid var(--beige-md)'}">
          ${isLastCol?`<span style="color:#ccc;margin-right:.3rem;font-size:.75rem">≡</span>`:''}${anc}
        </td>`;
      });

      allCols.forEach(ck => {
        const colRows = (ck==='__grand__'||ck==='__total__') ? leaf.filtered : leaf.filtered.filter(r => getRowKey(r,state.cols)===ck);
        vals.forEach(v => {
          const isGrand = ck==='__grand__';
          html += `<td style="padding:.3rem .75rem;text-align:right;${isGrand?'font-weight:700;background:#f5f0e8;border-left:2px solid var(--accent)':''}">${v.fmt(v.fn(colRows))}</td>`;
        });
      });
      html += '</tr>';
      prevAncestors = leaf.ancestors;
    });

    // Sous-totaux des derniers groupes (du plus profond au moins profond)
    if (prevAncestors.length > 0) {
      for (let ai = state.rows.length - 2; ai >= 0; ai--) {
        if (!isSubtotalEnabled(ai)) continue;
        const prevGroupVal    = prevAncestors[ai];
        const prevGroupFilter = data.filter(r => state.rows.slice(0, ai + 1).every((f2, fi) => r[f2] === prevAncestors[fi]));
        const subColor        = getSubtotalColor(ai);
        html += `<tr style="background:${subColor.bg};border-top:1px solid var(--accent);border-bottom:1px solid rgba(0,0,0,.06)">`;
        for (let l = 0; l < ai; l++) html += `<td style="border-right:1px solid var(--beige-md)"></td>`;
        html += `<td colspan="${nbRowCols - ai}" style="padding:.3rem .75rem;font-weight:700;color:${subColor.text};font-size:.72rem;border-right:2px solid var(--accent)">∑ ${prevGroupVal}</td>`;
        allCols.forEach(ck => {
          const colRows = (ck==='__grand__'||ck==='__total__') ? prevGroupFilter : prevGroupFilter.filter(r => getRowKey(r,state.cols)===ck);
          vals.forEach(v => {
            const isGrand = ck==='__grand__';
            html += `<td style="padding:.3rem .75rem;text-align:right;font-weight:700;color:${subColor.text};${isGrand?'border-left:2px solid var(--accent)':''}">${v.fmt(v.fn(colRows))}</td>`;
          });
        });
        html += '</tr>';
      }
    }
  }

  // Total général
  html += `<tr style="background:var(--primary);border-top:2px solid var(--accent)">`;
  html += `<td colspan="${nbRowCols}" style="padding:.4rem .75rem;color:var(--accent);font-weight:700;font-size:.72rem;text-transform:uppercase;border-right:2px solid var(--accent)">TOTAL GÉNÉRAL</td>`;
  allCols.forEach(ck => {
    const rows = ck === '__grand__' ? data : (colTotals[ck] || []);
    vals.forEach(v => {
      const isGrand = ck === '__grand__';
      html += `<td style="padding:.4rem .75rem;text-align:right;font-weight:700;color:${isGrand ? 'var(--accent)' : 'white'};${isGrand ? 'border-left:2px solid var(--accent)' : ''}">${v.fmt(v.fn(rows))}</td>`;
    });
  });
  html += `</tr></tbody></table></div>`;
  html += `<div style="font-size:.7rem;color:var(--text-soft);margin-top:.4rem;text-align:right">${data.length} lignes · ${pivotData.length} total</div>`;

  container.innerHTML = html;
}

function renderSubtotalRow(groupLabel, groupRowKeys, allCols, vals, nbRowCols, cellMap, rowTotals) {
  let html = `<tr style="background:#f5f0e8;border-top:2px solid var(--accent);border-bottom:2px solid var(--accent)">`;
  html += `<td colspan="${nbRowCols}" style="padding:.35rem .75rem;font-weight:700;color:var(--accent-dk);font-size:.72rem;border-right:2px solid var(--accent)">∑ ${groupLabel}</td>`;
  allCols.forEach(ck => {
    const rows = groupRowKeys.reduce((acc, rk) => {
      const src = ck === '__grand__' ? (rowTotals[rk]||[]) : (cellMap[rk]?.[ck]||[]);
      src.forEach(r => acc.push(r));
      return acc;
    }, []);
    vals.forEach(v => {
      const isGrand = ck === '__grand__';
      html += `<td style="padding:.35rem .75rem;text-align:right;font-weight:700;color:var(--primary);${isGrand?'border-left:2px solid var(--accent)':''}">${v.fmt(v.fn(rows))}</td>`;
    });
  });
  html += '</tr>';
  return html;
}

async function exportPivot() {
  if (typeof ExcelJS === 'undefined') { showToast('Bibliothèque Excel non chargée', 'danger'); return; }
  const table = document.querySelector('#pivot-table table');
  if (!table) { showToast('Aucun tableau à exporter', 'danger'); return; }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Suivi Acquisitions Mediawan';
  const theadCount = table.querySelectorAll('thead tr').length;
  const ws = wb.addWorksheet('TCD', {
    views: [{ state: 'frozen', ySplit: theadCount }],
    properties: { defaultRowHeight: 16 },
  });

  // rgb(r,g,b) → ARGB hex (FF = opaque)
  function toArgb(rgb) {
    const m = rgb && rgb.match(/[\d.]+/g);
    if (!m || m.length < 3) return null;
    const h = n => Math.round(+n).toString(16).padStart(2, '0').toUpperCase();
    const a = m.length >= 4 ? Math.round(parseFloat(m[3]) * 255) : 255;
    return h(a) + h(m[0]) + h(m[1]) + h(m[2]);
  }

  // Fond calculé d'un élément (null si transparent)
  function getBg(el) {
    const v = getComputedStyle(el).backgroundColor;
    if (!v || v === 'rgba(0, 0, 0, 0)') return null;
    return toArgb(v);
  }

  // Couleur texte calculée
  function getFg(el) { return toArgb(getComputedStyle(el).color); }

  // Texte propre (sans flèches de tri ni boutons)
  function cleanText(cell) {
    return cell.textContent.replace(/[▲▼∑×]/g, '').replace(/\s+/g, ' ').trim();
  }

  // Tente de parser une valeur numérique (ex: "1 240 000 €", "12.5 h")
  function parseVal(text) {
    if (!text || text === '—') return text || '';
    const cleaned = text.replace(/[\s ]/g, '').replace(',', '.').replace(/[€h]/g, '');
    const n = parseFloat(cleaned);
    return isNaN(n) ? text : n;
  }

  const domRows = [...table.querySelectorAll('tr')];
  // Nombre max de colonnes (en tenant compte des colspans)
  const colCount = Math.max(...domRows.map(tr =>
    [...tr.querySelectorAll('th,td')].reduce((s, c) => s + parseInt(c.getAttribute('colspan') || 1), 0)
  ));

  // Suivi des cellules déjà occupées par des fusions (rowspan > 1)
  const occupied = {};

  domRows.forEach((tr, ri) => {
    const rowIdx  = ri + 1;
    const trBg    = getBg(tr);
    const isHead  = !!tr.closest('thead');
    const wsRow   = ws.getRow(rowIdx);
    wsRow.height  = isHead ? 20 : 16;

    let col = 1;
    [...tr.querySelectorAll('th,td')].forEach(cell => {
      while (occupied[rowIdx]?.[col]) col++;

      const colspan = parseInt(cell.getAttribute('colspan') || '1');
      const rowspan = parseInt(cell.getAttribute('rowspan') || '1');
      const text    = cleanText(cell);
      const cellBg  = getBg(cell) || trBg;
      const cellFg  = getFg(cell);
      const bold    = isHead || parseInt(getComputedStyle(cell).fontWeight) >= 600;

      const wsCell   = wsRow.getCell(col);
      const parsed   = parseVal(text);
      wsCell.value   = parsed;
      wsCell.font    = { size: 8, bold, ...(cellFg ? { color: { argb: cellFg } } : {}) };
      wsCell.alignment = typeof parsed === 'number'
        ? { vertical: 'middle', horizontal: 'right' }
        : { vertical: 'middle', horizontal: isHead ? 'center' : 'left' };
      if (cellBg) wsCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: cellBg } };
      if (typeof parsed === 'number') wsCell.numFmt = '#,##0 "€"';

      // Fusion si colspan ou rowspan > 1
      if (colspan > 1 || rowspan > 1) {
        const endRow = rowIdx + rowspan - 1;
        const endCol = col + colspan - 1;
        try { ws.mergeCells(rowIdx, col, endRow, endCol); } catch (_) {}
        wsCell.alignment = { vertical: 'middle', horizontal: 'center' };
        for (let r2 = rowIdx; r2 <= endRow; r2++) {
          for (let c2 = col; c2 <= endCol; c2++) {
            if (r2 !== rowIdx || c2 !== col) {
              if (!occupied[r2]) occupied[r2] = {};
              occupied[r2][c2] = true;
            }
          }
        }
      }
      col += colspan;
    });
  });

  // Largeurs automatiques basées sur le contenu
  for (let c = 1; c <= colCount; c++) {
    let max = 8;
    ws.getColumn(c).eachCell({ includeEmpty: false }, cell => {
      const len = String(cell.value || '').length;
      if (len > max) max = len;
    });
    ws.getColumn(c).width = Math.min(max + 2, 40);
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob   = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url    = URL.createObjectURL(blob);
  const a      = Object.assign(document.createElement('a'), { href: url, download: `TCD_Acquisitions_${new Date().toISOString().split('T')[0]}.xlsx` });
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Export TCD réussi ✅', 'success');
}

// ============================================================
// MODE PRÉSENTATION
// ============================================================

let _presKeyListener = null;

function enterPresentationMode() {
  document.body.classList.add('pres-mode');
  updatePresBar();
  _presKeyListener = (e) => {
    if (e.key === 'Escape')     exitPresentationMode();
    if (e.key === 'ArrowRight') presSlideNext();
    if (e.key === 'ArrowLeft')  presSlidePrev();
  };
  document.addEventListener('keydown', _presKeyListener);
}

function exitPresentationMode() {
  document.body.classList.remove('pres-mode');
  if (_presKeyListener) {
    document.removeEventListener('keydown', _presKeyListener);
    _presKeyListener = null;
  }
}

function presSlideNext() {
  const idx = pivotTabs.findIndex(t => t.id === pivotActiveTab);
  if (idx < pivotTabs.length - 1) {
    switchPivotTab(pivotTabs[idx + 1].id);
    updatePresBar();
  }
}

function presSlidePrev() {
  const idx = pivotTabs.findIndex(t => t.id === pivotActiveTab);
  if (idx > 0) {
    switchPivotTab(pivotTabs[idx - 1].id);
    updatePresBar();
  }
}

function updatePresBar() {
  const bar = document.getElementById('pres-bar');
  if (!bar) return;
  const idx     = pivotTabs.findIndex(t => t.id === pivotActiveTab);
  const tab     = pivotTabs[idx];
  const hasPrev = idx > 0;
  const hasNext = idx < pivotTabs.length - 1;

  const btnStyle = (on) =>
    `background:none;border:1px solid ${on ? 'var(--accent)' : 'rgba(255,255,255,.12)'};` +
    `color:${on ? 'var(--accent)' : 'rgba(255,255,255,.2)'};border-radius:2px;` +
    `padding:.25rem .75rem;font-size:.72rem;font-family:Jost,sans-serif;` +
    `cursor:${on ? 'pointer' : 'default'};transition:all .15s`;

  bar.innerHTML = `
    <div style="font-family:'Cormorant Garamond',serif;font-size:1.15rem;font-weight:700;color:white;flex:1;letter-spacing:.04em">
      <i class="bi bi-easel2" style="color:var(--accent);margin-right:.6rem"></i>${tab.name}
    </div>
    <div style="display:flex;align-items:center;gap:.6rem">
      <span style="font-size:.68rem;color:rgba(255,255,255,.35);letter-spacing:.05em;white-space:nowrap">${idx + 1} / ${pivotTabs.length}</span>
      <button onclick="presSlidePrev()" ${!hasPrev ? 'disabled' : ''} style="${btnStyle(hasPrev)}">
        <i class="bi bi-chevron-left"></i> Précédent
      </button>
      <button onclick="presSlideNext()" ${!hasNext ? 'disabled' : ''} style="${btnStyle(hasNext)}">
        Suivant <i class="bi bi-chevron-right"></i>
      </button>
      <button onclick="exportPivot()" title="Exporter cette vue" style="${btnStyle(true)}">
        <i class="bi bi-file-earmark-excel"></i>
      </button>
      <button onclick="exitPresentationMode()" style="background:transparent;border:1px solid rgba(255,255,255,.25);color:rgba(255,255,255,.65);border-radius:2px;padding:.25rem .85rem;cursor:pointer;font-size:.65rem;font-family:Jost,sans-serif;letter-spacing:.06em;text-transform:uppercase">
        <i class="bi bi-x-lg me-1"></i>Quitter
      </button>
      <span style="font-size:.58rem;color:rgba(255,255,255,.2);letter-spacing:.04em;white-space:nowrap">← → · Échap</span>
    </div>
  `;
}
