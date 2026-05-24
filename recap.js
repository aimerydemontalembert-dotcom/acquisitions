// ============================================================
// RECAP.JS — Modale récapitulatif deals par chaîne / distributeur / genre
// ============================================================

const CHAIN_LOGOS = {
  'RTL9':        'https://upload.wikimedia.org/wikipedia/fr/c/c0/Logo_RTL9_%282023%29.svg',
  'CRIME':       'https://upload.wikimedia.org/wikipedia/fr/thumb/c/c5/Crime_District_logo_2016.svg/1280px-Crime_District_logo_2016.svg.png',
  'INSOMNIA':    'https://insomnia-lachaine.com/upload/media/logo-insomnia-header-65f31abc171bd.png',
  'EXPLORE':     'https://www.universfreebox.com/wp-content/uploads/2025/06/LogoExplore_Cartouche-Blanc-800x315.png',
  'ANIMAUX':     'https://upload.wikimedia.org/wikipedia/fr/thumb/a/a2/Logo-Animaux-2017.svg/3840px-Logo-Animaux-2017.svg.png',
  'TLH':         'https://upload.wikimedia.org/wikipedia/fr/thumb/c/c2/Toute_l%27Histoire_%282013%29.svg/1280px-Toute_l%27Histoire_%282013%29.svg.png',
  'KITCHEN':     'https://kitchen-mania.com/upload/media/logo-kitchenmania-header-65f46da3baa1b.png',
  'AB3':         'https://upload.wikimedia.org/wikipedia/commons/4/4f/AB3_logo_2025.png',
  'ABX':         'https://upload.wikimedia.org/wikipedia/commons/thumb/1/10/ABX_logo.svg/960px-ABX_logo.svg.png',
  'SVOD':        'https://upload.wikimedia.org/wikipedia/commons/a/ab/SVTV_LOGO.png',
  'TREK':        'https://upload.wikimedia.org/wikipedia/fr/thumb/f/f8/Trek_logo_2015.svg/3840px-Trek_logo_2015.svg.png',
  'GOLF_CHANNEL':'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRW2oBtU1F_dyWFdsIo_YRhUG8STzhLP54cyA&s',
  'MANGAS':      'https://upload.wikimedia.org/wikipedia/fr/9/96/Logo-mangaschaine2022.png',
  'AB1':         'https://upload.wikimedia.org/wikipedia/commons/4/46/AB1_2024.svg',
  'ACTION':      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS8WbQfL4zhhzFGNSRbtv1Wn2Q-GUNPBWg7AA&s',
  'AUTOMOTO':    'https://upload.wikimedia.org/wikipedia/fr/b/ba/Logo_Automoto_%28chaine_TV_2018%29.jpg',
  'C&P':         'https://upload.wikimedia.org/wikipedia/fr/6/64/Chasse_%2526_P%25C3%25AAche_%25282013%2529.svg',
  'S&V':         null,
};

const GROUPE_COLORS = {
  'CHAINES DIV':               { bg: '#6a1b9a', fg: 'white' },
  'CHAINES DOCU':              { bg: '#1565c0', fg: 'white' },
  'SVOD':                      { bg: '#1b5e20', fg: 'white' },
  'VIDEO':                     { bg: '#e65100', fg: 'white' },
  'DIVERS CHAINES':            { bg: '#37474f', fg: 'white' },
  'MON SCIENCE ET VIE JUNIOR': { bg: '#0277bd', fg: 'white' },
};

let recapContext = null;

function openRecap(etat, typeachat) {
  recapContext = { etat: etat, typeachat: typeachat || null, isSignes: etat === 'SIGNES' };
  renderRecap();
  new bootstrap.Modal(document.getElementById('recapModal')).show();
}

function getRecapDeals() {
  var yr   = new Date().getFullYear();
  var list = deals.filter(function(d){ return getStatus(d) !== 'annule'; });
  if (recapContext.typeachat) list = list.filter(function(d){ return d.typeachat === recapContext.typeachat; });
  if (recapContext.isSignes) {
    list = list.filter(function(d){
      return getStatus(d) === 'anteriorite'
  && (!d.datesigdm || new Date(d.datesigdm + 'T00:00:00').getFullYear() === yr);
    });
    var moisSel = getRecapMoisSel();
    if (moisSel.length > 0 && moisSel.length < 12) {
      list = list.filter(function(d){
        return moisSel.indexOf(new Date(d.datesigdm + 'T00:00:00').getMonth()) >= 0;
      });
    }
  } else {
    list = list.filter(function(d){ return d.etat === recapContext.etat; });
  }
  var grpSel   = (document.getElementById('recap-f-groupe')  || {}).value || '';
  var chainSel = (document.getElementById('recap-f-chaine')  || {}).value || '';
  if (grpSel)   list = list.filter(function(d){ return (d.titres||[]).some(function(t){ return GROUPES[t.chaine] === grpSel; }); });
  if (chainSel) list = list.filter(function(d){ return (d.titres||[]).some(function(t){ return t.chaine === chainSel; }); });
  return list;
}

function getRecapMoisSel() {
  return Array.from(document.querySelectorAll('.recap-mois-cb:checked')).map(function(cb){ return parseInt(cb.value); });
}

function toggleAllRecapMois(selectAll) {
  document.querySelectorAll('.recap-mois-cb').forEach(function(cb){ cb.checked = selectAll; });
  renderRecapContent();
}

function renderRecap() {
  var isSignes  = recapContext.isSignes;
  var etatLabel = isSignes ? 'Deals Signés' : recapContext.etat;
  var typeLabels = { chaines: 'Achats Chaînes', preachats: 'Préachats', td: 'TD' };
  var typeLabel = recapContext.typeachat ? typeLabels[recapContext.typeachat] : '';
  document.getElementById('recap-modal-title').innerHTML =
    '<i class="bi bi-bar-chart-steps me-2"></i>' + etatLabel + (typeLabel ? ' — ' + typeLabel : '');
  document.getElementById('recap-filtres').innerHTML = buildFiltresHTML(isSignes);
  renderRecapContent();
}

function buildFiltresHTML(isSignes) {
  var groupes = Object.values(GROUPES).filter(function(v,i,a){ return a.indexOf(v)===i; }).sort();
  var yr = new Date().getFullYear();
  var html = '<div style="display:flex;gap:.75rem;flex-wrap:wrap;align-items:flex-start;padding:.75rem 1rem;background:#f8f9fa;border-bottom:1px solid #e9ecef">';
  if (isSignes) {
    html += '<div>'
      + '<div style="display:flex;align-items:center;gap:.5rem;margin-bottom:.3rem">'
      + '<span style="font-size:.7rem;font-weight:700;color:#444;text-transform:uppercase;letter-spacing:.4px">Mois ' + yr + '</span>'
      + '<button onclick="toggleAllRecapMois(true)"  style="font-size:.65rem;padding:.1rem .4rem;border:1px solid #dee2e6;border-radius:3px;background:white;cursor:pointer;color:#1565c0">Tout</button>'
      + '<button onclick="toggleAllRecapMois(false)" style="font-size:.65rem;padding:.1rem .4rem;border:1px solid #dee2e6;border-radius:3px;background:white;cursor:pointer;color:#666">Aucun</button>'
      + '</div><div style="display:flex;gap:.25rem;flex-wrap:wrap">';
    MOIS_FR.forEach(function(m, i) {
      html += '<label style="display:flex;align-items:center;gap:.2rem;font-size:.72rem;cursor:pointer;background:white;border:1px solid #dee2e6;border-radius:4px;padding:.15rem .4rem">'
        + '<input type="checkbox" class="recap-mois-cb" value="' + i + '" checked onchange="renderRecapContent()" style="cursor:pointer">'
        + m + '</label>';
    });
    html += '</div></div>';
  }
  html += '<div><div style="font-size:.7rem;font-weight:700;color:#444;margin-bottom:.3rem;text-transform:uppercase;letter-spacing:.4px">Groupe</div>'
    + '<select id="recap-f-groupe" class="form-select" style="font-size:.78rem;min-width:160px" onchange="updateRecapChaineOptions();renderRecapContent()">'
    + '<option value="">Tous les groupes</option>'
    + groupes.map(function(g){ return '<option>' + g + '</option>'; }).join('')
    + '</select></div>';
  html += '<div><div style="font-size:.7rem;font-weight:700;color:#444;margin-bottom:.3rem;text-transform:uppercase;letter-spacing:.4px">Chaîne</div>'
    + '<select id="recap-f-chaine" class="form-select" style="font-size:.78rem;min-width:160px" onchange="renderRecapContent()">'
    + '<option value="">Toutes les chaînes</option>'
    + CHAINES.map(function(c){ return '<option>' + c + '</option>'; }).join('')
    + '</select></div>';
  html += '</div>';
  return html;
}

function updateRecapChaineOptions() {
  var grp = (document.getElementById('recap-f-groupe') || {}).value || '';
  var sel = document.getElementById('recap-f-chaine');
  if (!sel) return;
  var filtered = grp ? CHAINES.filter(function(c){ return GROUPES[c] === grp; }) : CHAINES;
  sel.innerHTML = '<option value="">Toutes les chaînes</option>' + filtered.map(function(c){ return '<option>' + c + '</option>'; }).join('');
}

function renderRecapContent() {
  var list      = getRecapDeals();
  var container = document.getElementById('recap-content');
  var chainSel  = (document.getElementById('recap-f-chaine')  || {}).value || '';
  var grpSel    = (document.getElementById('recap-f-groupe')  || {}).value || '';

  var allTitres = [];
  list.forEach(function(deal) {
    (deal.titres || []).forEach(function(t) {
      if (!t.chaine && recapContext.typeachat !== 'td') return;
      if (chainSel && t.chaine !== chainSel) return;
      if (grpSel && GROUPES[t.chaine] !== grpSel) return;
      var tc = Object.assign({}, t);
      tc._deal = deal;
      allTitres.push(tc);
    });
  });

  if (!allTitres.length) {
    container.innerHTML = '<div class="no-data" style="padding:3rem">Aucun titre trouvé pour ces filtres</div>';
    updateRecapTotaux(0, 0, 0);
    return;
  }

  var totalMontant = allTitres.reduce(function(s,t){ return s + parseAmount(t.montanteur); }, 0);
  var totalEps     = allTitres.reduce(function(s,t){ return s + parseInt(t.nbreeps || 1); }, 0);
  updateRecapTotaux(allTitres.length, totalMontant, totalEps);

  // Regroupement : groupe → chaîne → distributeur → genre → titres
  var byGroupe = {};
  allTitres.forEach(function(t) {
    var grp  = GROUPES[t.chaine] || 'AUTRE';
    var ch   = t.chaine;
    var dist = t._deal.distributeur || '(Non défini)';
    var gen  = t.genre || '(Non défini)';
    if (!byGroupe[grp])            byGroupe[grp] = {};
    if (!byGroupe[grp][ch])        byGroupe[grp][ch] = {};
    if (!byGroupe[grp][ch][dist])  byGroupe[grp][ch][dist] = {};
    if (!byGroupe[grp][ch][dist][gen]) byGroupe[grp][ch][dist][gen] = [];
    byGroupe[grp][ch][dist][gen].push(t);
  });

  var html = '';
  var blockId = 0;

  Object.keys(byGroupe).sort().forEach(function(grp) {
    var grpColor = GROUPE_COLORS[grp] || { bg: '#455a64', fg: 'white' };
    // Calcul totaux groupe pour l'afficher dans le header
    var grpTitres = [];
    Object.values(byGroupe[grp]).forEach(function(chains) {
      Object.values(chains).forEach(function(dists) {
        Object.values(dists).forEach(function(titres) { titres.forEach(function(t){ grpTitres.push(t); }); });
      });
    });
    var grpMontant = grpTitres.reduce(function(s,t){ return s+parseAmount(t.montanteur); }, 0);
    var grpEps     = grpTitres.reduce(function(s,t){ return s+parseInt(t.nbreeps||1); }, 0);
    var grpNb      = grpTitres.length;
    var grpPrixMoy = grpEps > 0 ? grpMontant / grpEps : 0;

    html += '<div style="margin-bottom:1.5rem">'
      + '<div style="background:' + grpColor.bg + ';color:' + grpColor.fg + ';padding:.5rem .85rem;font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.6px;border-radius:6px 6px 0 0;display:flex;align-items:center;justify-content:space-between">'
      + '<span>' + grp + '</span>'
      + '<div style="display:flex;gap:1.25rem;font-size:.72rem;text-align:right">'
      + '<div><span style="opacity:.6">Titres : </span><strong>' + grpNb + '</strong></div>'
      + '<div><span style="opacity:.6">Ép. : </span><strong>' + grpEps + '</strong></div>'
      + '<div><span style="opacity:.6">Montant : </span><strong style="color:#a5d6a7">' + (grpMontant>=1000000?(grpMontant/1000000).toFixed(2)+'M':grpMontant.toLocaleString('fr-FR')) + ' €</strong></div>'
      + '<div><span style="opacity:.6">Prix moy./ép. : </span><strong style="color:#90caf9">' + (grpPrixMoy>0?Math.round(grpPrixMoy).toLocaleString('fr-FR')+' €':'-') + '</strong></div>'
      + '</div></div>';

    Object.keys(byGroupe[grp]).sort().forEach(function(chain) {
      var chainTitres = [];
      Object.values(byGroupe[grp][chain]).forEach(function(dists){
        Object.values(dists).forEach(function(titres){ titres.forEach(function(t){ chainTitres.push(t); }); });
      });
      var chainMontant  = chainTitres.reduce(function(s,t){ return s+parseAmount(t.montanteur); }, 0);
      var chainEps      = chainTitres.reduce(function(s,t){ return s+parseInt(t.nbreeps||1); }, 0);
      var chainNb       = chainTitres.length;
      var prixMoyEp     = chainEps > 0 ? chainMontant / chainEps : 0;

      html += '<div style="border:1px solid #e9ecef;border-top:none;margin-bottom:.75rem;overflow:hidden;border-radius:0 0 6px 6px">'
        + '<div style="display:flex;align-items:center;justify-content:space-between;padding:.6rem .85rem;background:#f8f9fa;border-bottom:2px solid #e9ecef">'
        + '<div style="display:flex;align-items:center;gap:.85rem">'
        + getLogoHTML(chain, grpColor)
        + '<span style="font-weight:700;font-size:.9rem;color:#1a2e4a">' + chain + '</span>'
        + '</div>'
        + '<div style="display:flex;gap:1.5rem;font-size:.75rem;text-align:right">'
        + '<div><div style="color:#888;font-size:.6rem;text-transform:uppercase">Titres</div><strong>' + chainNb + '</strong></div>'
        + '<div><div style="color:#888;font-size:.6rem;text-transform:uppercase">Épisodes</div><strong>' + chainEps + '</strong></div>'
        + '<div><div style="color:#888;font-size:.6rem;text-transform:uppercase">Montant total</div><strong style="color:#1b5e20">' + chainMontant.toLocaleString('fr-FR') + ' €</strong></div>'
        + '<div><div style="color:#888;font-size:.6rem;text-transform:uppercase">Prix moy./ép.</div><strong style="color:#1565c0">' + (prixMoyEp > 0 ? Math.round(prixMoyEp).toLocaleString('fr-FR') + ' €' : '-') + '</strong></div>'
        + '</div></div>';

      Object.keys(byGroupe[grp][chain]).sort().forEach(function(dist) {
        var distData    = byGroupe[grp][chain][dist];
        var distTitres  = Object.values(distData).reduce(function(a,v){ return a.concat(v); }, []);
        var distMontant = distTitres.reduce(function(s,t){ return s+parseAmount(t.montanteur); }, 0);
        var distEps     = distTitres.reduce(function(s,t){ return s+parseInt(t.nbreeps||1); }, 0);
        var distNb      = distTitres.length;
        var distPrixEp  = distEps > 0 ? distMontant / distEps : 0;

        html += '<div style="border-top:1px solid #e9ecef">'
          + '<div style="display:flex;align-items:center;justify-content:space-between;padding:.45rem .85rem;background:#f0f7ff">'
          + '<span style="font-size:.8rem;font-weight:700;color:#1565c0"><i class="bi bi-building me-1"></i>' + dist + '</span>'
          + '<div style="display:flex;gap:1rem;font-size:.72rem;color:#666">'
          + '<span>' + distNb + ' titre(s)</span><span>' + distEps + ' ép.</span>'
          + '<span style="color:#1b5e20;font-weight:600">' + distMontant.toLocaleString('fr-FR') + ' €</span>'
          + (distPrixEp > 0 ? '<span style="color:#1565c0">' + Math.round(distPrixEp).toLocaleString('fr-FR') + ' €/ép.</span>' : '')
          + '</div></div>';

        Object.keys(distData).sort().forEach(function(genre) {
          var genreTitres  = distData[genre];
          var genreMontant = genreTitres.reduce(function(s,t){ return s+parseAmount(t.montanteur); }, 0);
          var genreEps     = genreTitres.reduce(function(s,t){ return s+parseInt(t.nbreeps||1); }, 0);
          var genreNb      = genreTitres.length;
          blockId++;
          var bid = 'recap-block-' + blockId;

          html += '<div style="border-top:1px solid #f1f3f5">'
            + '<div style="display:flex;align-items:center;justify-content:space-between;padding:.35rem .85rem .35rem 1.5rem;background:#fafafa;cursor:pointer" onclick="toggleRecapBlock(\'' + bid + '\')">'
            + '<div style="display:flex;align-items:center;gap:.5rem">'
            + '<i class="bi bi-chevron-right" id="' + bid + '-icon" style="font-size:.7rem;color:#888;transition:transform .2s"></i>'
            + '<span style="font-size:.75rem;font-weight:600;color:#444"><i class="bi bi-tag me-1"></i>' + genre + '</span>'
            + '<span style="font-size:.7rem;color:#888;background:#eee;border-radius:10px;padding:.05rem .4rem">' + genreNb + ' titre(s)</span>'
            + '</div>'
            + '<div style="font-size:.72rem;color:#666;display:flex;gap:.75rem">'
            + '<span>' + genreEps + ' ép.</span>'
            + '<span style="color:#1b5e20;font-weight:600">' + genreMontant.toLocaleString('fr-FR') + ' €</span>'
            + '</div></div>'
            + '<div id="' + bid + '" style="display:none">'
            + '<table style="width:100%;border-collapse:collapse;font-size:.75rem">'
            + '<thead><tr style="background:#f8f9fa">'
            + '<th style="padding:.3rem .75rem .3rem 2rem;text-align:left;font-weight:600;color:#555;border-bottom:1px solid #e9ecef">Titre</th>'
            + '<th style="padding:.3rem .75rem;text-align:center;font-weight:600;color:#555;border-bottom:1px solid #e9ecef">Éps.</th>'
            + '<th style="padding:.3rem .75rem;text-align:right;font-weight:600;color:#555;border-bottom:1px solid #e9ecef">Prix unit.</th>'
            + '<th style="padding:.3rem .75rem;text-align:right;font-weight:600;color:#555;border-bottom:1px solid #e9ecef">Montant €</th>'
            + '<th style="padding:.3rem .75rem;text-align:right;font-weight:600;color:#555;border-bottom:1px solid #e9ecef">Prix/ép.</th>'
            + '<th style="padding:.3rem .75rem;text-align:left;font-weight:600;color:#555;border-bottom:1px solid #e9ecef">Acheteur</th>'
            + '</tr></thead><tbody>';

          genreTitres.forEach(function(t, i) {
            var eps    = parseInt(t.nbreeps || 1);
            var mont   = parseAmount(t.montanteur);
            var prixU  = parseAmount(t.prixunit);
            var prixEp = eps > 0 ? mont / eps : 0;
            var titre  = t.titrevf || t.titreoriginal || '(sans titre)';
            html += '<tr style="border-bottom:1px solid #f5f5f5' + (i%2!==0?';background:#fafafa':'') + '">'
              + '<td style="padding:.3rem .75rem .3rem 2rem;font-weight:500">' + titre + '</td>'
              + '<td style="padding:.3rem .75rem;text-align:center">' + eps + '</td>'
              + '<td style="padding:.3rem .75rem;text-align:right">' + (prixU>0?prixU.toLocaleString('fr-FR')+' €':'-') + '</td>'
              + '<td style="padding:.3rem .75rem;text-align:right;color:#1b5e20;font-weight:600">' + (mont>0?mont.toLocaleString('fr-FR')+' €':'-') + '</td>'
              + '<td style="padding:.3rem .75rem;text-align:right;color:#1565c0">' + (prixEp>0?Math.round(prixEp).toLocaleString('fr-FR')+' €':'-') + '</td>'
              + '<td style="padding:.3rem .75rem;color:#888">' + (t._deal.acheteur||'-') + '</td>'
              + '</tr>';
          });

          html += '</tbody></table></div></div>';
        });

        html += '</div>'; // fin dist
      });

      html += '</div>'; // fin chain
    });

    html += '</div>'; // fin groupe
  });

  container.innerHTML = html;
}

function toggleRecapBlock(id) {
  var el   = document.getElementById(id);
  var icon = document.getElementById(id + '-icon');
  if (!el) return;
  var isOpen = el.style.display !== 'none';
  el.style.display = isOpen ? 'none' : 'block';
  if (icon) icon.style.transform = isOpen ? '' : 'rotate(90deg)';
}

function getLogoHTML(chain, grpColor) {
  var url = CHAIN_LOGOS[chain];
  if (url) {
    return '<div style="width:56px;height:32px;display:flex;align-items:center;justify-content:center;background:white;border-radius:4px;border:1px solid #e9ecef;padding:2px;overflow:hidden">'
      + '<img src="' + url + '" alt="' + chain + '" style="max-width:52px;max-height:28px;object-fit:contain"'
      + ' onerror="this.parentElement.innerHTML=\'<span style=\\\'font-size:.62rem;font-weight:700;color:' + grpColor.fg + ';background:' + grpColor.bg + ';padding:2px 4px;border-radius:3px\\\'>' + chain + '</span>\'">'
      + '</div>';
  }
  return '<div style="width:56px;height:32px;display:flex;align-items:center;justify-content:center;background:' + grpColor.bg + ';border-radius:4px">'
    + '<span style="font-size:.62rem;font-weight:700;color:' + grpColor.fg + '">' + chain.substring(0,3) + '</span></div>';
}

function updateRecapTotaux(nbTitres, montant, eps) {
  var el = document.getElementById('recap-totaux');
  if (!el) return;
  var prixMoy = eps > 0 ? montant / eps : 0;
  el.innerHTML = '<div style="display:flex;gap:1.5rem;flex-wrap:wrap">'
    + '<div style="text-align:center"><div style="font-size:.65rem;color:rgba(255,255,255,.7);text-transform:uppercase;letter-spacing:.4px">Titres</div><div style="font-size:1.3rem;font-weight:700">' + nbTitres + '</div></div>'
    + '<div style="text-align:center"><div style="font-size:.65rem;color:rgba(255,255,255,.7);text-transform:uppercase;letter-spacing:.4px">Épisodes</div><div style="font-size:1.3rem;font-weight:700">' + eps + '</div></div>'
    + '<div style="text-align:center"><div style="font-size:.65rem;color:rgba(255,255,255,.7);text-transform:uppercase;letter-spacing:.4px">Montant total</div><div style="font-size:1.3rem;font-weight:700">' + (montant>=1000000?(montant/1000000).toFixed(2)+'M':montant.toLocaleString('fr-FR')) + ' €</div></div>'
    + '<div style="text-align:center"><div style="font-size:.65rem;color:rgba(255,255,255,.7);text-transform:uppercase;letter-spacing:.4px">Prix moy./ép.</div><div style="font-size:1.3rem;font-weight:700">' + (prixMoy>0?Math.round(prixMoy).toLocaleString('fr-FR')+' €':'-') + '</div></div>'
    + '</div>';
}
