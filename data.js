// ============================================================
// DATA.JS — Constantes, données, calculs, sauvegarde
// ============================================================

// --- CONSTANTES MÉTIER ---

const CHAINES = ['RTL9','AB1','AB3','ABX','ACTION','MANGAS','AUTOMOTO','GOLF_CHANNEL','ANIMAUX','C&P','S&V','TREK','TLH','ULTRA','CRIME','MON_SCIENCE_ET_VIE_JUNIOR','DIVERS CHAINES','SVOD','EXPLORE','KITCHEN','INSOMNIA','ACTION MAX','VIDEO'];

const GROUPES = {
  'RTL9':'CHAINES DIV','AB1':'CHAINES DIV','AB3':'CHAINES DIV','ACTION':'CHAINES DIV',
  'MANGAS':'CHAINES DIV','GOLF_CHANNEL':'CHAINES DIV','ULTRA':'CHAINES DIV',
  'ABX':'CHAINES DOCU','AUTOMOTO':'CHAINES DOCU','ANIMAUX':'CHAINES DOCU',
  'C&P':'CHAINES DOCU','S&V':'CHAINES DOCU','TREK':'CHAINES DOCU',
  'TLH':'CHAINES DOCU','CRIME':'CHAINES DOCU',
  'MON_SCIENCE_ET_VIE_JUNIOR':'MON SCIENCE ET VIE JUNIOR',
  'DIVERS CHAINES':'DIVERS CHAINES',
  'SVOD':'SVOD','EXPLORE':'SVOD','KITCHEN':'SVOD','INSOMNIA':'SVOD','ACTION MAX':'SVOD',
  'VIDEO':'VIDEO'
};

const GENRES = ['FILM','SERIE','TVF','DOCUMENTAIRE','TV REALITE','PROGRAMME COURT','RETRANSMISSION SPORTIVE','MAGAZINE','AUTRE','ANIMATION'];
const MOIS_FR = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];
const TYPES_CH = ['ACQUISITION SIMPLE','ACCES VF','GRATUIT','ACCES NOUVEAUX TERRITOIRE'];
const ETAT_DM = ['DM ENVOYE SIGNE','DEAL TERMINE ATTENTE SIGNATURE'];
const ETATS = ['OFFRE A FAIRE','NEGOCIATION EN COURS','NEGOCIATION AVANCEE','DM ENVOYE SIGNE','DEAL TERMINE ATTENTE SIGNATURE','A VALIDER'];

const DEFAULT_BUDGETS = {
  chaines: 22110000,
  preachats: 1590000,
  td: 5000000,
  cess: {
    'MDW THEMA': 0,
    'MDW RIGHTS': 0,
    'THEMATICS PROD': 0,
    'MEDIAWAN LUX': 0,
    'MEDIAWAN LP': 0
  }
};

// --- ÉTAT GLOBAL ---

let deals   = JSON.parse(localStorage.getItem('mediawan_deals')   || '[]');
let budgets = JSON.parse(localStorage.getItem('mediawan_budgets') || JSON.stringify(DEFAULT_BUDGETS));

// --- GESTION UTILISATEURS ---

const ADMIN_PWD  = 'Karina66';
const ADMIN_NAME = 'Karina';

// Utilisateur courant : { nom, isAdmin }
let currentUser = null;

/**
 * Affiche/masque le champ mot de passe selon la sélection
 */
function togglePwd() {
  const sel = document.getElementById('login-user').value;
  const wrap = document.getElementById('login-pwd-wrap');
  const err  = document.getElementById('login-error');
  wrap.style.display = sel === '__admin__' ? 'block' : 'none';
  err.style.display  = 'none';
  if (sel === '__admin__') document.getElementById('login-pwd').focus();
}

/**
 * Tente la connexion selon l'utilisateur sélectionné
 */
function doLogin() {
  const sel = document.getElementById('login-user').value;
  const err = document.getElementById('login-error');
  if (!sel) { err.textContent = 'Veuillez sélectionner votre prénom.'; err.style.display = 'block'; return; }

  if (sel === '__admin__') {
    const pwd = document.getElementById('login-pwd').value;
    if (pwd !== ADMIN_PWD) { err.textContent = 'Mot de passe incorrect.'; err.style.display = 'block'; document.getElementById('login-pwd').select(); return; }
    currentUser = { nom: ADMIN_NAME, isAdmin: true };
  } else {
    currentUser = { nom: sel, isAdmin: false };
  }

  // Cache l'écran de connexion
  document.getElementById('login-screen').style.display = 'none';

  // Affiche le nom dans la navbar
  const navName = document.getElementById('nav-user-name');
  if (navName) navName.textContent = currentUser.isAdmin ? currentUser.nom + ' ★' : currentUser.nom;

  // Adapte l'interface selon le rôle
  applyUserRole();
  renderAll();
}

/**
 * Déconnexion — réaffiche l'écran de login
 */
function doLogout() {
  currentUser = null;
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('login-user').value = '';
  document.getElementById('login-pwd-wrap').style.display = 'none';
  document.getElementById('login-pwd').value = '';
  document.getElementById('login-error').style.display = 'none';
}

/**
 * Applique les restrictions visuelles selon le rôle
 * - Non-admin : bouton Budgets masqué
 * - Les boutons Supprimer sont gérés dynamiquement dans renderTable
 */
function applyUserRole() {
  // Bouton Budgets visible uniquement pour admin
  document.querySelectorAll('[onclick="openSettings()"]').forEach(btn => {
    btn.style.display = currentUser?.isAdmin ? '' : 'none';
  });
}

// --- HELPERS UTILITAIRES ---

/**
 * Détermine le statut d'un deal : 'annule', 'anteriorite', ou 'encours'
 */
function getStatus(d) {
  if (d.etat === 'DEAL ANNULE') return 'annule';
  if (d.datesigdm && d.nummf && d.validba === 'OUI') return 'anteriorite';
  return 'encours';
}

/**
 * Parse un montant affiché (ex: "12 500,00 €") en nombre flottant
 */
function parseAmount(str) {
  if (!str) return 0;
  return parseFloat(str.replace(/\s/g, '').replace(',', '.').replace(/[€$£]/g, '')) || 0;
}

/**
 * Formate une date ISO (YYYY-MM-DD) en date française (DD/MM/YYYY)
 */
function fmtDate(d) {
  if (!d) return '-';
  try { return new Date(d + 'T00:00:00').toLocaleDateString('fr-FR'); }
  catch(e) { return d; }
}

/**
 * Formate un grand nombre en M € ou € selon la taille
 */
function fmtBig(v) {
  if (!v && v !== 0) return '0 €';
  if (Math.abs(v) >= 1000000) return (v / 1000000).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + 'M €';
  return Math.round(v).toLocaleString('fr-FR') + ' €';
}

/**
 * Génère les options HTML pour la liste des chaînes
 */
function chOpts(s = '') {
  return CHAINES.map(c => `<option ${s === c ? 'selected' : ''}>${c}</option>`).join('');
}

/**
 * Génère les options HTML pour la liste des genres
 */
function genOpts(s = '') {
  return GENRES.map(g => `<option ${s === g ? 'selected' : ''}>${g}</option>`).join('');
}

/**
 * Lit la valeur d'un champ de titre (checkbox → OUI/NON, autres → valeur)
 */
function getT(n, f) {
  const el = document.getElementById(`t${n}-${f}`);
  if (!el) return '';
  if (el.type === 'checkbox') return el.checked ? 'OUI' : '';
  return el.value || '';
}

// --- CALCULS ---

/**
 * Met à jour les champs cachés année/mois à partir de la date de signature DM
 */
function calcDM() {
  const v = document.getElementById('f-datesigdm').value;
  if (v) {
    const d = new Date(v + 'T00:00:00');
    document.getElementById('f-anneodm').value = d.getFullYear();
    document.getElementById('f-moisdm').value = MOIS_FR[d.getMonth()];
  } else {
    document.getElementById('f-anneodm').value = '';
    document.getElementById('f-moisdm').value = '';
  }
}

/**
 * Met à jour les champs cachés année/mois à partir de la date de début de droits d'un titre
 */
function calcDDD(n) {
  const v = document.getElementById(`t${n}-dateddd`)?.value;
  if (v) {
    const d = new Date(v + 'T00:00:00');
    const a = document.getElementById(`t${n}-anneeddd`);
    const m = document.getElementById(`t${n}-moisddd`);
    if (a) a.value = d.getFullYear();
    if (m) m.value = MOIS_FR[d.getMonth()];
  }
}

/**
 * Calcule la date de fin de droits = date début + durée en mois - 1 jour
 */
function calcDateFin(n) {
  const ddd = document.getElementById(`t${n}-dateddd`)?.value;
  const dur = parseInt(document.getElementById(`t${n}-dureedroits`)?.value || 0);
  const el = document.getElementById(`t${n}-datefin`);
  if (el) {
    if (ddd && dur) {
      const d = new Date(ddd + 'T00:00:00');
      d.setMonth(d.getMonth() + dur);
      d.setDate(d.getDate() - 1);
      const yr = d.getFullYear();
      const mo = String(d.getMonth() + 1).padStart(2, '0');
      const dy = String(d.getDate()).padStart(2, '0');
      el.value = `${yr}-${mo}-${dy}`;
    } else {
      el.value = '';
    }
  }
}

/**
 * Calcule la durée totale en heures (format × épisodes / 60)
 */
function calcDuree(n) {
  const f = parseFloat(document.getElementById(`t${n}-format`)?.value || 0);
  const e = parseFloat(document.getElementById(`t${n}-nbreeps`)?.value || 0);
  const el = document.getElementById(`t${n}-dureetot`);
  if (el) el.value = (f && e) ? (f * e / 60).toFixed(2) + ' h' : '';
}

// --- TAUX DE CHANGE ---

// Cache des taux live : { 'USD': { rate: 0.9134, fetchedAt: timestamp }, ... }
let liveRates = {};

/**
 * Récupère le taux de change live EUR depuis l'API exchangerate-api
 * Met en cache pendant 10 minutes pour éviter trop de requêtes
 */
async function fetchLiveRate(currency) {
  if (currency === 'EUR') return 1;

  const cached = liveRates[currency];
  const now = Date.now();
  // Cache valide 10 minutes
  if (cached && (now - cached.fetchedAt) < 10 * 60 * 1000) {
    return cached.rate;
  }

  try {
    const res = await fetch(`https://api.exchangerate-api.com/v4/latest/EUR`);
    const data = await res.json();
    // Stocke tous les taux d'un coup
    ['USD', 'GBP'].forEach(cur => {
      if (data.rates[cur]) {
        liveRates[cur] = {
          rate: parseFloat((1 / data.rates[cur]).toFixed(6)),
          fetchedAt: now
        };
      }
    });
    updateTauxBanner();
    return liveRates[currency]?.rate || FALLBACK_RATES[currency] || 1;
  } catch(e) {
    console.warn('Taux live indisponible, utilisation du taux de secours');
    return FALLBACK_RATES[currency] || 1;
  }
}

// Taux de secours si l'API est indisponible
const FALLBACK_RATES = { 'USD': 0.92, 'GBP': 1.16 };

/**
 * Retourne le taux à utiliser pour un deal :
 * - Si deal signé avec taux figé → taux figé
 * - Sinon → taux live (ou fallback)
 */
function getTauxForCalc(currency) {
  if (currency === 'EUR') return 1;
  // Vérifie si le deal en cours d'édition a un taux figé
  if (editId) {
    const deal = deals.find(d => d.id === editId);
    if (deal?.tauxFige?.[currency]) return deal.tauxFige[currency];
  }
  const cur = currency.replace(' $','').replace(' £','').replace(' €','');
  return liveRates[cur]?.rate || FALLBACK_RATES[cur] || 1;
}

/**
 * Met à jour la bannière d'info taux dans le formulaire
 */
function updateTauxBanner() {
  const dev = document.getElementById('f-devise')?.value || 'EUR €';
  const banner = document.getElementById('taux-banner');
  if (!banner) return;

  if (dev === 'EUR €') { banner.style.display = 'none'; return; }

  const cur = dev === 'USD $' ? 'USD' : 'GBP';
  const etat = document.getElementById('f-etat')?.value || '';
  const estSigne = ETAT_DM.includes(etat);

  // Deal avec taux figé
  if (editId) {
    const deal = deals.find(d => d.id === editId);
    if (deal?.tauxFige?.[cur]) {
      const dateFige = deal.dateFigeTaux?.[cur] ? new Date(deal.dateFigeTaux[cur]).toLocaleDateString('fr-FR') : '?';
      banner.innerHTML = `<i class="bi bi-lock-fill me-1"></i>Taux ${cur}/EUR figé : <strong>1 ${cur} = ${deal.tauxFige[cur]} €</strong> — figé le ${dateFige}`;
      banner.style.cssText = 'display:block;background:#e8f5e9;border:1px solid #a5d6a7;color:#1b5e20;border-radius:6px;padding:.35rem .75rem;font-size:.75rem;margin-top:.4rem';
      return;
    }
  }

  const live = liveRates[cur];
  if (live) {
    const age = Math.round((Date.now() - live.fetchedAt) / 60000);
    const ageStr = age < 1 ? 'à l\'instant' : `il y a ${age} min`;
    const msg = estSigne
      ? `<i class="bi bi-info-circle me-1"></i>Taux ${cur}/EUR du jour : <strong>1 ${cur} = ${live.rate} €</strong> — mis à jour ${ageStr} — <em>sera figé à la sauvegarde</em>`
      : `<i class="bi bi-info-circle me-1"></i>Taux ${cur}/EUR du jour : <strong>1 ${cur} = ${live.rate} €</strong> — mis à jour ${ageStr} — <em>sera figé à la signature</em>`;
    banner.innerHTML = msg;
    banner.style.cssText = 'display:block;background:#e3f2fd;border:1px solid #90caf9;color:#1565c0;border-radius:6px;padding:.35rem .75rem;font-size:.75rem;margin-top:.4rem';
  } else {
    banner.innerHTML = `<i class="bi bi-exclamation-triangle me-1"></i>Taux live indisponible — taux de secours utilisé (${cur} : ${FALLBACK_RATES[cur]})`;
    banner.style.cssText = 'display:block;background:#fff8e1;border:1px solid #ffe082;color:#c17000;border-radius:6px;padding:.35rem .75rem;font-size:.75rem;margin-top:.4rem';
  }
}

/**
 * Calcule le montant total d'un titre (prix unitaire × épisodes) et la conversion en €
 * Utilise le taux live ou figé selon l'état du deal
 */
async function calcMontant(n) {
  const p   = parseFloat(document.getElementById(`t${n}-prixunit`)?.value || 0);
  const e   = parseFloat(document.getElementById(`t${n}-nbreeps`)?.value || 1);
  const dev = document.getElementById('f-devise')?.value || 'EUR €';
  const sym = dev.split(' ')[1] || '€';
  const tot = p * (e || 1);
  const cur = dev === 'USD $' ? 'USD' : dev === 'GBP £' ? 'GBP' : 'EUR';

  // Récupère le taux (live ou figé)
  const rate = cur === 'EUR' ? 1 : await fetchLiveRate(cur);

  const tEl  = document.getElementById(`t${n}-montanttot`);
  const euEl = document.getElementById(`t${n}-montanteur`);
  if (tEl)  tEl.value  = p ? tot.toLocaleString('fr-FR') + ' ' + sym : '';
  if (euEl) euEl.value = p ? (tot * rate).toLocaleString('fr-FR') + ' €' : '';
  updateSummary(n);
  calcTotalDeal();
  updateTauxBanner();
}

/**
 * Recalcule les montants de tous les titres (utile lors d'un changement de devise)
 */
function recalcAllTitres() {
  const dev = document.getElementById('f-devise')?.value || 'EUR €';
  const cur = dev === 'USD $' ? 'USD' : dev === 'GBP £' ? 'GBP' : null;
  if (cur) fetchLiveRate(cur); // Déclenche la récupération du taux
  document.getElementById('titres-container').querySelectorAll('.tc').forEach(card => {
    calcMontant(card.id.replace('tc-', ''));
  });
  updateTauxBanner();
}

/**
 * Additionne les montants € de tous les titres pour obtenir le montant total du deal
 */
function calcTotalDeal() {
  let total = 0;
  document.getElementById('titres-container').querySelectorAll('.tc').forEach(card => {
    const n = card.id.replace('tc-', '');
    const el = document.getElementById(`t${n}-montanteur`);
    if (el && el.value) total += parseAmount(el.value);
  });
  const el = document.getElementById('f-montanttotaldeal');
  if (el) el.value = total > 0
    ? total.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
    : '';
}

/**
 * Retourne les taux figés pour un deal :
 * - Si déjà figés (deal existant) → on les conserve
 * - Si état signé et devise étrangère → on fige le taux live actuel
 * - Sinon → pas de taux figé
 */
function figerTaux(id) {
  const etat = document.getElementById('f-etat').value;
  const dev  = document.getElementById('f-devise').value;
  const cur  = dev === 'USD $' ? 'USD' : dev === 'GBP £' ? 'GBP' : null;
  const existingDeal = id ? deals.find(d => d.id === id) : null;

  // Conserve les taux déjà figés
  const existing = existingDeal?.tauxFige || {};

  if (cur && ETAT_DM.includes(etat) && !existing[cur]) {
    // Fige le taux live au moment de la signature
    const rate = liveRates[cur]?.rate || FALLBACK_RATES[cur];
    return { ...existing, [cur]: rate };
  }
  return existing;
}

/**
 * Retourne les dates auxquelles les taux ont été figés
 */
function figerDateTaux(id) {
  const etat = document.getElementById('f-etat').value;
  const dev  = document.getElementById('f-devise').value;
  const cur  = dev === 'USD $' ? 'USD' : dev === 'GBP £' ? 'GBP' : null;
  const existingDeal = id ? deals.find(d => d.id === id) : null;
  const existing = existingDeal?.dateFigeTaux || {};

  if (cur && ETAT_DM.includes(etat) && !existing[cur]) {
    return { ...existing, [cur]: new Date().toISOString() };
  }
  return existing;
}

// --- SAUVEGARDE ---

/**
 * Collecte toutes les données du formulaire et sauvegarde le deal dans localStorage
 */
function saveDeal() {
  const type     = document.getElementById('f-typeachat').value;
  const acheteur = document.getElementById('f-acheteur').value;

  // Nettoie les erreurs précédentes
  document.querySelectorAll('.field-error').forEach(el => el.classList.remove('field-error'));

  // --- BLOCAGES ---
  if (!acheteur) {
    showToast('Acheteur obligatoire', 'danger');
    document.getElementById('f-acheteur').classList.add('field-error');
    document.getElementById('f-acheteur').focus();
    return;
  }
  if (!type) {
    showToast("Type d'achat obligatoire", 'danger');
    document.getElementById('f-typeachat').classList.add('field-error');
    document.getElementById('f-typeachat').focus();
    return;
  }

  // Au moins un titre avec un nom
  const titreCards = document.getElementById('titres-container').querySelectorAll('.tc');
  let auMoinsUnTitre = false;
  titreCards.forEach(card => {
    const n = card.id.replace('tc-', '');
    const nom = type === 'td'
      ? document.getElementById('t'+n+'-titreoriginal')?.value?.trim()
      : document.getElementById('t'+n+'-titrevf')?.value?.trim();
    if (nom) auMoinsUnTitre = true;
  });
  if (titreCards.length > 0 && !auMoinsUnTitre) {
    showToast('Au moins un titre doit avoir un nom', 'danger');
    return;
  }

  // --- AVERTISSEMENTS (on peut sauvegarder malgré tout) ---
  const warnings = [];
  const montantTotal = parseAmount(document.getElementById('f-montanttotaldeal').value);
  if (titreCards.length > 0 && montantTotal === 0) {
    warnings.push('le montant total est à 0 €');
  }
  titreCards.forEach(card => {
    const n   = card.id.replace('tc-', '');
    const ddd = document.getElementById(`t${n}-dateddd`)?.value;
    const fin = document.getElementById(`t${n}-datefin`)?.value;
    if (ddd && fin && fin < ddd) warnings.push(`titre ${n} : date de fin antérieure à la date de début`);
  });
  if (warnings.length > 0) {
    if (!confirm('⚠️ Attention :\n\n' + warnings.map(w => '• ' + w).join('\n') + '\n\nSauvegarder quand même ?')) return;
  }

  const titres = [];
  document.getElementById('titres-container').querySelectorAll('.tc').forEach(card => {
    const n = card.id.replace('tc-', '');
    const t = {
      genre: getT(n, 'genre'), format: getT(n, 'format'), nbreeps: getT(n, 'nbreeps'),
      dureetot: getT(n, 'dureetot'), dateddd: getT(n, 'dateddd'), anneeddd: getT(n, 'anneeddd'),
      moisddd: getT(n, 'moisddd'), dureedroits: getT(n, 'dureedroits'), datefin: getT(n, 'datefin'),
      prixunit: getT(n, 'prixunit'), montanttot: getT(n, 'montanttot'), montanteur: getT(n, 'montanteur'),
      europeen: getT(n, 'europeen'), eof: getT(n, 'eof'), vfex: getT(n, 'vfex'),
      remarques: getT(n, 'remarques')
    };
    if (type === 'chaines') Object.assign(t, {
      titrevf: getT(n, 'titrevf'), vof: getT(n, 'vof'), typeacht: getT(n, 'typeacht'),
      chaine: getT(n, 'chaine'), grpchaine: getT(n, 'grpchaine'),
      nbremdillimite: getT(n, 'nbremdillimite'), nbremd: getT(n, 'nbremd'),
      svod: getT(n, 'svod'), partsvod: getT(n, 'partsvod'),
      prodinde: getT(n, 'prodinde'), arcom: getT(n, 'arcom')
    });
    if (type === 'preachats') Object.assign(t, {
      titrevf: getT(n, 'titrevf'), chaine: getT(n, 'chaine'), grpchaine: getT(n, 'grpchaine'),
      nbremdillimite: getT(n, 'nbremdillimite'), nbremd: getT(n, 'nbremd'),
      svod: getT(n, 'svod'), partsvod: getT(n, 'partsvod'),
      couloirs: getT(n, 'couloirs'), chainespart: getT(n, 'chainespart'), datealerte: getT(n, 'datealerte'),
      apportinde: getT(n, 'apportinde'), apportind: getT(n, 'apportind'), apportnum: getT(n, 'apportnum'),
      prodinde: getT(n, 'prodinde'), arcom: getT(n, 'arcom')
    });
    if (type === 'td') Object.assign(t, {
      titreoriginal: getT(n, 'titreoriginal'), debutdroits: getT(n, 'debutdroits'),
      territoires: getT(n, 'territoires'), droitsacquis: getT(n, 'droitsacquis')
    });
    titres.push(t);
  });

  const deal = {
    id: editId || Date.now().toString(),
    datesaisie: document.getElementById('f-datesaisie').value,
    acheteur,
    typeachat: type,
    cessionnaire: document.getElementById('f-cessionnaire').value,
    etat: document.getElementById('f-etat').value,
    distributeur: document.getElementById('f-distributeur').value,
    datesigdm: document.getElementById('f-datesigdm').value,
    anneodm: document.getElementById('f-anneodm').value,
    moisdm: document.getElementById('f-moisdm').value,
    numfa: document.getElementById('f-numfa').value,
    nummf: document.getElementById('f-nummf').value,
    validba: document.getElementById('f-validba').checked ? 'OUI' : '',
    devise: document.getElementById('f-devise').value,
    montanttotaldeal: document.getElementById('f-montanttotaldeal').value,
    titres,
    // Traçabilité : qui a créé / modifié ce deal
    creePar:    editId ? (deals.find(d => d.id === editId)?.creePar || currentUser?.nom || '') : (currentUser?.nom || ''),
    creeLE:     editId ? (deals.find(d => d.id === editId)?.creeLE  || new Date().toISOString()) : new Date().toISOString(),
    modifiePar: currentUser?.nom || '',
    modifieLE:  new Date().toISOString(),
    // Taux de change : figé si deal signé, conservé si déjà figé
    tauxFige:     figerTaux(editId),
    dateFigeTaux: figerDateTaux(editId)
  };

  if (editId) {
    const i = deals.findIndex(d => d.id === editId);
    if (i > -1) deals[i] = deal;
  } else {
    deals.unshift(deal);
  }

  localStorage.setItem('mediawan_deals', JSON.stringify(deals));
  bootstrap.Modal.getInstance(document.getElementById('dealModal')).hide();
  renderAll();
  if (typeof refreshPivotIfOpen === 'function') refreshPivotIfOpen();
  showToast(editId ? 'Deal modifié !' : 'Deal enregistré !', 'success');
  editId = null;
}

// --- EXPORT EXCEL ---

async function exportToExcel() {
  if (typeof ExcelJS === 'undefined') { showToast('Bibliothèque Excel non chargée', 'danger'); return; }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Suivi Acquisitions Mediawan';
  wb.created = new Date();

  const C = {
    primary: 'FF1A1A1A', accent: 'FFC4A97A', white: 'FFFFFFFF', alt: 'FFFAF8F4',
    ch: 'FFF5F0E8', pr: 'FFE8EEF5', td: 'FFF5F2E8', text: 'FF1A1A1A',
  };
  const TYPE_BG = { chaines: C.ch, preachats: C.pr, td: C.td };

  const COLS = [
    { h: 'Date saisie',               w: 13 },
    { h: 'Acheteur',                   w: 12 },
    { h: 'Type achat',                 w: 16 },
    { h: 'Cessionnaire',               w: 18 },
    { h: 'État',                       w: 32 },
    { h: 'Distributeur',               w: 24 },
    { h: 'Signature DM',               w: 14 },
    { h: 'Année DM',                   w: 10 },
    { h: 'Mois DM',                    w: 10 },
    { h: 'N° FA',                      w: 12 },
    { h: 'N° MF',                      w: 10 },
    { h: 'Validation BA',              w: 14 },
    { h: 'Devise',                     w:  8 },
    { h: 'Montant Total Deal',         w: 20, money: true },
    { h: 'Titre VF / Titre original',  w: 38 },
    { h: 'VF originale française',     w: 12 },
    { h: 'Type achat titre',           w: 18 },
    { h: 'Genre CSA',                  w: 14 },
    { h: "Format (')",                 w: 10 },
    { h: "Nbre d'éps",                 w: 10 },
    { h: 'Durée totale (H)',           w: 14 },
    { h: 'Date début droits',          w: 16 },
    { h: 'Année DDD',                  w: 10 },
    { h: 'Mois DDD',                   w: 10 },
    { h: 'Durée droits (mois)',        w: 16 },
    { h: 'Date fin droits',            w: 14 },
    { h: 'Prix unitaire',              w: 14, money: true },
    { h: 'Montant total',              w: 14, money: true },
    { h: 'Montant total €',            w: 16, money: true },
    { h: 'Européen',                   w: 10 },
    { h: 'EOF',                        w:  8 },
    { h: 'VF existante',               w: 12 },
    { h: 'Chaîne',                     w: 20 },
    { h: 'Groupe chaîne',              w: 16 },
    { h: 'Nbre MD Illimité',           w: 14 },
    { h: 'Nbre MD',                    w: 10 },
    { h: 'SVOD',                       w:  8 },
    { h: 'Part SVOD',                  w: 12 },
    { h: 'PRODUCTION indé',            w: 16 },
    { h: 'Année ARCOM',                w: 12 },
    { h: 'Apport en industrie',        w: 12 },
    { h: 'Apport industrie (€)',       w: 18, money: true },
    { h: 'Apport numéraire (€)',       w: 18, money: true },
    { h: 'Suivi des couloirs',         w: 20 },
    { h: 'Chaîne de partage',          w: 18 },
    { h: "Date d'alerte",              w: 14 },
    { h: 'Début des droits',           w: 16 },
    { h: 'Territoires',                w: 22 },
    { h: 'Droits acquis',              w: 22 },
    { h: 'Remarques',                  w: 35 },
  ];

  const toNum = v => {
    if (v == null || v === '') return '';
    const n = parseFloat(String(v).replace(/[\s ]/g, '').replace(',', '.'));
    return isNaN(n) ? (v || '') : n;
  };

  function buildSheet(name, list) {
    const ws = wb.addWorksheet(name, {
      views: [{ state: 'frozen', ySplit: 1 }],
      properties: { defaultRowHeight: 16 },
    });

    ws.columns = COLS.map(c => ({ header: c.h, width: c.w }));
    ws.autoFilter = { from: 'A1', to: { row: 1, column: COLS.length } };

    // En-tête
    const hRow = ws.getRow(1);
    hRow.height = 22;
    hRow.eachCell({ includeEmpty: true }, cell => {
      cell.fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.primary } };
      cell.font      = { color: { argb: C.accent }, bold: true, size: 8 };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border    = { bottom: { style: 'medium', color: { argb: C.accent } } };
    });

    // Lignes de données
    list.forEach((d, di) => {
      const titres = d.titres && d.titres.length ? d.titres : [{}];
      const bg = di % 2 === 0 ? (TYPE_BG[d.typeachat] || C.white) : C.alt;

      titres.forEach(t => {
        const row = ws.addRow([
          fmtDate(d.datesaisie), d.acheteur||'', d.typeachat||'', d.cessionnaire||'', d.etat||'',
          d.distributeur||'', fmtDate(d.datesigdm), d.anneodm||'', d.moisdm||'',
          d.numfa||'', d.nummf||'', d.validba||'', d.devise||'',
          toNum(d.montanttotaldeal),
          d.typeachat==='td' ? t.titreoriginal||'' : t.titrevf||'',
          t.vof||'', t.typeacht||'', t.genre||'', t.format||'', t.nbreeps||'', t.dureetot||'',
          fmtDate(t.dateddd), t.anneeddd||'', t.moisddd||'', t.dureedroits||'', fmtDate(t.datefin),
          toNum(t.prixunit), toNum(t.montanttot), toNum(t.montanteur),
          t.europeen||'', t.eof||'', t.vfex||'', t.chaine||'', t.grpchaine||'',
          t.nbremdillimite||'', t.nbremd||'', t.svod||'', t.partsvod||'',
          t.prodinde||'', t.arcom||'', t.apportinde||'',
          toNum(t.apportind), toNum(t.apportnum),
          t.couloirs||'', t.chainespart||'', fmtDate(t.datealerte),
          t.debutdroits||'', t.territoires||'', t.droitsacquis||'', t.remarques||'',
        ]);
        row.height = 16;
        row.eachCell({ includeEmpty: true }, (cell, colNum) => {
          cell.fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
          cell.font      = { size: 8, color: { argb: C.text } };
          cell.alignment = { vertical: 'middle' };
          if (COLS[colNum - 1]?.money && typeof cell.value === 'number') {
            cell.numFmt    = '#,##0 "€"';
            cell.alignment = { vertical: 'middle', horizontal: 'right' };
          }
        });
      });
    });
  }

  const encours     = deals.filter(d => getStatus(d) === 'encours');
  const anteriorite = deals.filter(d => getStatus(d) === 'anteriorite');
  buildSheet('En Cours', encours);
  buildSheet('Antériorité', anteriorite);

  const buffer = await wb.xlsx.writeBuffer();
  const blob   = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url    = URL.createObjectURL(blob);
  const a      = Object.assign(document.createElement('a'), { href: url, download: `Suivi_Acquisitions_${new Date().toISOString().split('T')[0]}.xlsx` });
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`Export réussi — ${encours.length} en cours · ${anteriorite.length} antériorité ✅`, 'success');
}

// --- PARAMÈTRES BUDGETS ---

const PWD_SETTINGS = 'Mediawan2026';

function openSettings() {
  const pwd = prompt('Mot de passe requis :');
  if (pwd === null) return;
  if (pwd !== PWD_SETTINGS) { showToast('Mot de passe incorrect', 'danger'); return; }
  const yr = new Date().getFullYear();
  const syr = document.getElementById('set-yr');
  if (syr) syr.textContent = yr;
  document.getElementById('set-bud-chaines').value = budgets.chaines || 0;
  document.getElementById('set-bud-preachats').value = budgets.preachats || 0;
  document.getElementById('set-bud-td').value = budgets.td || 0;
  const bc = budgets.cess || {};
  ['MDW_THEMA','MDW_RIGHTS','THEMATICS_PROD','MEDIAWAN_LUX','MEDIAWAN_LP'].forEach(c => {
    const el = document.getElementById('set-cess-' + c);
    if (el) el.value = bc[c.replace(/_/g, ' ')] || 0;
  });
  new bootstrap.Modal(document.getElementById('settingsModal')).show();
}

function saveSettings() {
  budgets.chaines = parseFloat(document.getElementById('set-bud-chaines').value) || 0;
  budgets.preachats = parseFloat(document.getElementById('set-bud-preachats').value) || 0;
  budgets.td = parseFloat(document.getElementById('set-bud-td').value) || 0;
  if (!budgets.cess) budgets.cess = {};
  ['MDW_THEMA','MDW_RIGHTS','THEMATICS_PROD','MEDIAWAN_LUX','MEDIAWAN_LP'].forEach(c => {
    const el = document.getElementById('set-cess-' + c);
    if (el) budgets.cess[c.replace(/_/g, ' ')] = parseFloat(el.value) || 0;
  });
  localStorage.setItem('mediawan_budgets', JSON.stringify(budgets));
  bootstrap.Modal.getInstance(document.getElementById('settingsModal')).hide();
  renderDashboard();
  showToast('Budgets enregistrés !', 'success');
}
