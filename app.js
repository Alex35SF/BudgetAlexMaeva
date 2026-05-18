'use strict';

// ─── CONSTANTES ──────────────────────────────────────────────────────────────

const STORAGE_KEY = 'budget_transactions';
const INCOME_KEY  = 'budget_household_income';

const CATEGORIES = [
  'Alimentation', 'Transport', 'Loisirs', 'Santé', 'Énergie',
  'Crédit auto', 'Crédit immobilier', 'Assurance',
  'Frais de garde Crèche', 'Téléphone - Internet',
  'École', 'Cantine', 'Services Streaming', 'Banque', 'Autres'
];

const CATEGORY_COLORS = {
  'Alimentation':          '#f59e0b',  // amber
  'Transport':             '#3b82f6',  // bleu
  'Loisirs':               '#ef4444',  // rouge
  'Santé':                 '#10b981',  // vert menthe
  'Énergie':               '#f97316',  // orange
  'Crédit auto':           '#92400e',  // marron
  'Crédit immobilier':     '#1e293b',  // noir ardoise
  'Assurance':             '#6b7280',  // gris
  'Frais de garde Crèche': '#ec4899',  // rose
  'Téléphone - Internet':  '#0d9488',  // teal
  'École':                 '#eab308',  // jaune
  'Cantine':               '#84cc16',  // vert lime
  'Services Streaming':    '#7c3aed',  // violet
  'Banque':                '#b45309',  // brun doré
  'Autres':                '#94a3b8',  // gris clair
};

const MONTH_NAMES = [
  'Janvier','Février','Mars','Avril','Mai','Juin',
  'Juillet','Août','Septembre','Octobre','Novembre','Décembre'
];

// Mois actif au format "YYYY-MM"
let currentMonth = new Date().toISOString().slice(0, 7);

// ─── PERSISTANCE & UTILITAIRES ────────────────────────────────────────────────

// ─── TOAST ────────────────────────────────────────────────────────────────────

let _toastTimer = null;
function showSaveToast(msg = '✓ Données sauvegardées') {
  const toast = document.getElementById('save-toast');
  toast.textContent = msg;
  toast.classList.add('visible');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => toast.classList.remove('visible'), 2200);
}

// ─── BANNIÈRE SAUVEGARDE AUTO ─────────────────────────────────────────────────

function setBanner(state, html) {
  const b = document.getElementById('auto-save-banner');
  b.className = `auto-save-banner state-${state}`;
  b.innerHTML = html;
  b.style.display = 'flex';
}

function hideBanner() {
  const b = document.getElementById('auto-save-banner');
  b.style.display = 'none';
}

// ─── INDEXEDDB : PERSISTANCE DU FILE HANDLE ───────────────────────────────────

const IDB_NAME    = 'budget_fsa';
const IDB_STORE   = 'handles';
const IDB_KEY     = 'main';

function openIDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = e => e.target.result.createObjectStore(IDB_STORE);
    req.onsuccess  = e => resolve(e.target.result);
    req.onerror    = ()  => reject();
  });
}

async function storeHandle(handle) {
  try {
    const db = await openIDB();
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(handle, IDB_KEY);
  } catch { /* IndexedDB non disponible */ }
}

async function retrieveHandle() {
  try {
    const db = await openIDB();
    return new Promise(resolve => {
      const tx  = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = e => resolve(e.target.result || null);
      req.onerror   = () => resolve(null);
    });
  } catch { return null; }
}

// ─── FILE SYSTEM ACCESS API ───────────────────────────────────────────────────

let _fsHandle   = null;
let _writeTimer = null;

function scheduleFileWrite() {
  clearTimeout(_writeTimer);
  _writeTimer = setTimeout(writeToFile, 600);
}

async function writeToFile() {
  if (!_fsHandle) return;
  try {
    const perm = await _fsHandle.queryPermission({ mode: 'readwrite' });
    if (perm !== 'granted') return;
    const payload = {
      savedAt:      new Date().toISOString(),
      transactions: loadTransactions(),
      incomes:      loadIncomes(),
    };
    const writable = await _fsHandle.createWritable();
    await writable.write(JSON.stringify(payload, null, 2));
    await writable.close();
  } catch { /* échec silencieux, localStorage reste intact */ }
}

async function readFromFile() {
  if (!_fsHandle) return false;
  try {
    const file = await _fsHandle.getFile();
    const text = await file.text();
    const data = JSON.parse(text);
    // écriture directe dans localStorage, sans déclencher de write-to-file
    if (data.transactions) localStorage.setItem(STORAGE_KEY, JSON.stringify(data.transactions));
    if (data.incomes)      localStorage.setItem(INCOME_KEY,  JSON.stringify(data.incomes));
    return true;
  } catch { return false; }
}

async function setupNewFile() {
  try {
    const handle = await window.showSaveFilePicker({
      suggestedName: 'mon-budget-alexandre-maeva.json',
      types: [{ description: 'Données Budget', accept: { 'application/json': ['.json'] } }],
    });
    _fsHandle = handle;
    await storeHandle(handle);
    await writeToFile();
    hideBanner();
    showSaveToast('✓ Sauvegarde automatique activée');
  } catch { /* annulé par l'utilisateur */ }
}

async function grantAccess() {
  if (!_fsHandle) return;
  try {
    const perm = await _fsHandle.requestPermission({ mode: 'readwrite' });
    if (perm === 'granted') {
      const ok = await readFromFile();
      if (ok) {
        hideBanner();
        refresh();
        showSaveToast('✓ Données chargées');
      }
    }
  } catch { /* refus */ }
}

async function initAutoSave() {
  const fsaAvailable = typeof window.showSaveFilePicker === 'function';
  const isLocalhost  = location.protocol === 'http:' || location.protocol === 'https:';

  if (fsaAvailable && isLocalhost) {
    // ── Mode File System Access API (Chrome via http://localhost) ──
    await initFSA();
  } else {
    // ── Mode localStorage (fichier ouvert en file://, ou navigateur sans FSA) ──
    initLocalStorageMode();
  }
}

async function initFSA() {
  const handle = await retrieveHandle();

  if (!handle) {
    setBanner('setup',
      `<span>💾 Activez la sauvegarde automatique — vos données seront écrites dans un fichier JSON à chaque saisie</span>
       <button class="btn btn--primary btn--sm" id="btn-setup-fsa">Configurer (une seule fois)</button>`
    );
    document.getElementById('btn-setup-fsa').addEventListener('click', setupNewFile);
    return;
  }

  _fsHandle = handle;
  const perm = await handle.queryPermission({ mode: 'readwrite' });

  if (perm === 'granted') {
    await readFromFile();
    refresh();
    showSaveToast('✓ Données chargées');
  } else {
    // Chrome exige un clic utilisateur pour réautoriser après fermeture du navigateur
    setBanner('prompt',
      `<span>📂 Un clic suffit pour charger vos données (sécurité Chrome)</span>
       <button class="btn btn--primary btn--sm" id="btn-grant-fsa">Accéder à mes données</button>`
    );
    document.getElementById('btn-grant-fsa').addEventListener('click', grantAccess);
  }
}

function initLocalStorageMode() {
  // Vérifier que localStorage fonctionne
  try {
    localStorage.setItem('__chk__', '1');
    localStorage.removeItem('__chk__');
  } catch {
    setBanner('error',
      `<span>⚠️ Le stockage local est bloqué par ce navigateur. Utilisez les boutons Exporter/Importer dans le footer.</span>`
    );
    return;
  }

  // Les données sont déjà dans localStorage — elles persistent automatiquement
  // Afficher un indicateur discret de statut
  const saved = localStorage.getItem('_lastSaved');
  if (saved) {
    const d = new Date(saved);
    const label = d.toLocaleDateString('fr-FR', { day:'2-digit', month:'2-digit' })
                + ' à ' + d.toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' });
    setBanner('ok',
      `<span>✓ Données sauvegardées automatiquement — dernière sauvegarde : ${label}</span>
       <button class="btn btn--ghost btn--sm" id="btn-dismiss-banner">✕</button>`
    );
    document.getElementById('btn-dismiss-banner').addEventListener('click', hideBanner);
  } else {
    // Toute première ouverture sans données
    setBanner('setup',
      `<span>💾 Vos données seront sauvegardées automatiquement dans ce navigateur à chaque saisie</span>
       <button class="btn btn--ghost btn--sm" id="btn-dismiss-banner">✕</button>`
    );
    document.getElementById('btn-dismiss-banner').addEventListener('click', hideBanner);
  }

  // Sauvegarder aussi à chaque perte de focus (changement d'onglet, fermeture)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') stampLastSaved();
  });
}

function stampLastSaved() {
  try { localStorage.setItem('_lastSaved', new Date().toISOString()); } catch {}
}

// Sauvegarde finale à la fermeture de l'onglet
window.addEventListener('beforeunload', () => {
  if (_fsHandle) writeToFile();
});

// Export / Import manuel (boutons footer, toujours disponibles)
function exportData() {
  const payload = {
    savedAt:      new Date().toISOString(),
    transactions: loadTransactions(),
    incomes:      loadIncomes(),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `mon-budget-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      if (data.transactions) localStorage.setItem(STORAGE_KEY, JSON.stringify(data.transactions));
      if (data.incomes)      localStorage.setItem(INCOME_KEY,  JSON.stringify(data.incomes));
      refresh();
      showSaveToast('✓ Données importées');
    } catch {
      alert('Fichier invalide. Veuillez sélectionner un export Mon Budget (.json).');
    }
  };
  reader.readAsText(file);
}

// ─── STORAGE : TRANSACTIONS ───────────────────────────────────────────────────

function loadTransactions() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch { return []; }
}

function saveTransactions(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    stampLastSaved();
    scheduleFileWrite();
    showSaveToast();
  } catch { /* quota dépassé */ }
}

function addTransaction(data) {
  const list = loadTransactions();
  const recurringGroupId = data.recurring ? crypto.randomUUID() : null;

  const buildTx = (date) => ({
    id:               crypto.randomUUID(),
    type:             data.type,
    amount:           parseFloat(data.amount),
    category:         data.category,
    date,
    description:      data.description || '',
    recurring:        !!data.recurring,
    recurringGroupId,
  });

  list.unshift(buildTx(data.date));

  if (data.recurring) {
    const [year, month, day] = data.date.split('-').map(Number);
    // Créer 11 copies glissantes (complète les 12 mois du cycle),
    // en franchissant le changement d'année si nécessaire
    for (let i = 1; i <= 11; i++) {
      const totalMonth = month - 1 + i;          // 0-indexé
      const copyYear   = year + Math.floor(totalMonth / 12);
      const copyMonth  = (totalMonth % 12) + 1;  // 1-indexé
      const lastDay    = new Date(copyYear, copyMonth, 0).getDate();
      const copyDay    = Math.min(day, lastDay);
      const copyDate   = `${copyYear}-${String(copyMonth).padStart(2, '0')}-${String(copyDay).padStart(2, '0')}`;
      list.unshift(buildTx(copyDate));
    }
  }

  saveTransactions(list);
}

function deleteTransaction(id) {
  const list = loadTransactions().filter(tx => tx.id !== id);
  saveTransactions(list);
}

// ─── STORAGE : REVENUS DU FOYER ───────────────────────────────────────────────

function loadIncomes() {
  try {
    return JSON.parse(localStorage.getItem(INCOME_KEY)) || [];
  } catch { return []; }
}

function saveIncomes(list) {
  try {
    localStorage.setItem(INCOME_KEY, JSON.stringify(list));
    stampLastSaved();
    scheduleFileWrite();
    showSaveToast();
  } catch { /* quota dépassé */ }
}

function addIncome(data) {
  const list = loadIncomes();
  list.push({
    id:        crypto.randomUUID(),
    label:     data.label,
    amount:    parseFloat(data.amount),
    frequency: data.frequency,
  });
  saveIncomes(list);
}

function deleteIncome(id) {
  saveIncomes(loadIncomes().filter(i => i.id !== id));
}

function computeMonthlyHousehold() {
  return loadIncomes().reduce((sum, inc) => {
    return sum + (inc.frequency === 'annuel' ? inc.amount / 12 : inc.amount);
  }, 0);
}

// ─── CALCULS ──────────────────────────────────────────────────────────────────

function txsForMonth() {
  return loadTransactions().filter(t => t.date.startsWith(currentMonth));
}

function computeBalance() {
  const txs = txsForMonth();
  const txRevenu  = txs.filter(t => t.type === 'revenu').reduce((s, t) => s + t.amount, 0);
  const txDepense = txs.filter(t => t.type === 'depense').reduce((s, t) => s + t.amount, 0);
  return computeMonthlyHousehold() + txRevenu - txDepense;
}

function computeTotalExpenses() {
  return txsForMonth()
    .filter(t => t.type === 'depense')
    .reduce((s, t) => s + t.amount, 0);
}

function computeTotalIncome() {
  const txRevenu = txsForMonth()
    .filter(t => t.type === 'revenu')
    .reduce((s, t) => s + t.amount, 0);
  return computeMonthlyHousehold() + txRevenu;
}

function computeCategoryTotals() {
  const totals = {};
  txsForMonth()
    .filter(t => t.type === 'depense')
    .forEach(t => {
      totals[t.category] = (totals[t.category] || 0) + t.amount;
    });
  return totals;
}

// ─── FORMATAGE ────────────────────────────────────────────────────────────────

function fmt(amount) {
  return amount.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}

// ─── RENDU : KPI ──────────────────────────────────────────────────────────────

function renderKPICards() {
  const balance = computeBalance();
  const income  = computeTotalIncome();
  const expense = computeTotalExpenses();

  const balanceEls = [
    document.getElementById('header-balance'),
    document.getElementById('kpi-balance'),
  ];

  balanceEls.forEach(el => {
    if (!el) return;
    el.textContent = fmt(balance);
    el.classList.toggle('positive', balance >= 0);
    el.classList.toggle('negative', balance < 0);
  });

  document.getElementById('kpi-income').textContent  = fmt(income);
  document.getElementById('kpi-expense').textContent = fmt(expense);
}

// ─── RENDU : REVENUS DU FOYER ─────────────────────────────────────────────────

function renderHouseholdIncomes() {
  const list = loadIncomes();
  const container = document.getElementById('income-list');
  const totalEl   = document.getElementById('household-total');

  container.innerHTML = '';

  list.forEach(inc => {
    const div = document.createElement('div');
    div.className = 'income-item';
    const monthly = inc.frequency === 'annuel' ? inc.amount / 12 : inc.amount;
    div.innerHTML = `
      <span class="income-item__label">${escHtml(inc.label)}</span>
      <span class="income-item__amount">${fmt(monthly)}/mois</span>
      <span class="income-item__freq">${inc.frequency}</span>
      <button class="btn--danger" data-id="${inc.id}">✕</button>
    `;
    div.querySelector('[data-id]').addEventListener('click', () => {
      deleteIncome(inc.id);
      refresh();
    });
    container.appendChild(div);
  });

  totalEl.textContent = fmt(computeMonthlyHousehold());
}

// ─── RENDU : HISTORIQUE ───────────────────────────────────────────────────────

function getFilters() {
  return {
    type:     document.getElementById('filter-type').value,
    category: document.getElementById('filter-category').value,
    from:     document.getElementById('filter-from').value,
    to:       document.getElementById('filter-to').value,
  };
}

function renderHistory() {
  const filters = getFilters();
  let txs = txsForMonth();

  if (filters.type)     txs = txs.filter(t => t.type === filters.type);
  if (filters.category) txs = txs.filter(t => t.category === filters.category);
  if (filters.from)     txs = txs.filter(t => t.date >= filters.from);
  if (filters.to)       txs = txs.filter(t => t.date <= filters.to);

  const tbody    = document.getElementById('history-body');
  const emptyMsg = document.getElementById('table-empty');

  tbody.innerHTML = '';

  if (txs.length === 0) {
    emptyMsg.style.display = 'block';
    return;
  }
  emptyMsg.style.display = 'none';

  txs.forEach(tx => {
    const color = CATEGORY_COLORS[tx.category] || '#94a3b8';
    const sign  = tx.type === 'depense' ? '−' : '+';
    const tr = document.createElement('tr');
    const recurBadge = tx.recurring
      ? `<span class="recurring-badge" title="Charge récurrente">↻</span>`
      : '';
    tr.innerHTML = `
      <td>${formatDate(tx.date)}</td>
      <td><span class="type-badge type-badge--${tx.type}">${tx.type === 'depense' ? 'Dépense' : 'Revenu'}</span>${recurBadge}</td>
      <td><span class="badge" style="background:${color}">${escHtml(tx.category)}</span></td>
      <td>${escHtml(tx.description || '—')}</td>
      <td class="text-right tx-amount--${tx.type}">${sign}${fmt(tx.amount)}</td>
      <td><button class="btn--danger" data-id="${tx.id}">✕</button></td>
    `;
    tr.querySelector('[data-id]').addEventListener('click', () => {
      deleteTransaction(tx.id);
      refresh();
    });
    tbody.appendChild(tr);
  });
}

function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── RENDU : GRAPHIQUE DONUT ──────────────────────────────────────────────────

// Données des tranches conservées pour le hit-test au survol
let _chartSlices = [];

function getOrCreateTooltip() {
  let tip = document.getElementById('chart-tooltip');
  if (!tip) {
    tip = document.createElement('div');
    tip.id = 'chart-tooltip';
    tip.className = 'chart-tooltip';
    document.body.appendChild(tip);
  }
  return tip;
}

function drawDonutChart() {
  const canvas  = document.getElementById('donut-chart');
  const legend  = document.getElementById('chart-legend');
  const empty   = document.getElementById('chart-empty');
  const ctx     = canvas.getContext('2d');
  const totals  = computeCategoryTotals();
  const entries = Object.entries(totals).filter(([, v]) => v > 0);
  const total   = entries.reduce((s, [, v]) => s + v, 0);

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  legend.innerHTML = '';
  _chartSlices = [];

  if (entries.length === 0) {
    canvas.style.display = 'none';
    legend.style.display  = 'none';
    empty.style.display   = 'block';
    return;
  }

  canvas.style.display  = 'block';
  legend.style.display  = 'flex';
  empty.style.display   = 'none';

  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const outerR = 110;
  const innerR = 60;
  let startAngle = -Math.PI / 2;

  entries.sort(([, a], [, b]) => b - a);

  entries.forEach(([cat, val]) => {
    const slice = (val / total) * 2 * Math.PI;
    const color = CATEGORY_COLORS[cat] || '#94a3b8';

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, outerR, startAngle, startAngle + slice);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    _chartSlices.push({ cat, val, color, startAngle, endAngle: startAngle + slice });
    startAngle += slice;
  });

  // trou intérieur
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, 2 * Math.PI);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // texte central
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = '600 12px system-ui';
  ctx.fillText('Dépenses', cx, cy - 6);
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 15px system-ui';
  ctx.fillText(fmt(total), cx, cy + 14);

  // légende avec montant + pourcentage
  entries.forEach(([cat, val]) => {
    const pct = ((val / total) * 100).toFixed(1);
    const color = CATEGORY_COLORS[cat] || '#94a3b8';
    const item = document.createElement('div');
    item.className = 'legend-item';
    item.innerHTML = `
      <span class="legend-dot" style="background:${color}"></span>
      <span class="legend-label">${escHtml(cat)}</span>
      <span class="legend-amount">${fmt(val)}</span>
      <span class="legend-pct">${pct}%</span>
    `;
    legend.appendChild(item);
  });
}

// ─── TOOLTIP SURVOL DONUT ─────────────────────────────────────────────────────

function initDonutTooltip() {
  const canvas = document.getElementById('donut-chart');
  const tip    = getOrCreateTooltip();
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const outerR = 110;
  const innerR = 60;

  canvas.addEventListener('mousemove', e => {
    if (_chartSlices.length === 0) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width  / rect.width;
    const scaleY = canvas.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX - cx;
    const my = (e.clientY - rect.top)  * scaleY - cy;
    const dist = Math.sqrt(mx * mx + my * my);

    if (dist < innerR || dist > outerR) {
      tip.style.display = 'none';
      return;
    }

    let angle = Math.atan2(my, mx);
    // normaliser à partir de -π/2 (comme le dessin)
    angle = angle - (-Math.PI / 2);
    if (angle < 0) angle += 2 * Math.PI;

    const total = _chartSlices.reduce((s, sl) => s + sl.val, 0);
    const hit = _chartSlices.find(sl => {
      const start = sl.startAngle + Math.PI / 2;
      const end   = sl.endAngle   + Math.PI / 2;
      const a = ((start % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      const b = ((end   % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      if (a <= b) return angle >= a && angle < b;
      return angle >= a || angle < b;
    });

    if (!hit) { tip.style.display = 'none'; return; }

    const pct = ((hit.val / total) * 100).toFixed(1);
    tip.innerHTML = `
      <span class="tip-dot" style="background:${hit.color}"></span>
      <span class="tip-cat">${escHtml(hit.cat)}</span>
      <span class="tip-val">${fmt(hit.val)}</span>
      <span class="tip-pct">${pct}%</span>
    `;
    tip.style.display = 'flex';
    tip.style.left = (e.clientX + 14) + 'px';
    tip.style.top  = (e.clientY - 12) + 'px';
  });

  canvas.addEventListener('mouseleave', () => {
    tip.style.display = 'none';
  });
}

// ─── SÉLECTEUR DE CATÉGORIES ─────────────────────────────────────────────────

function buildCategorySelects() {
  // Formulaire : toutes les catégories
  const txSel = document.getElementById('tx-category');
  txSel.innerHTML = '';
  CATEGORIES.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    txSel.appendChild(opt);
  });

  // Filtre historique : option "Toutes" + catégories
  const filterSel = document.getElementById('filter-category');
  filterSel.innerHTML = '<option value="">Toutes</option>';
  CATEGORIES.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    filterSel.appendChild(opt);
  });
}

// ─── SÉLECTEUR DE MOIS ───────────────────────────────────────────────────────

function buildMonthSelect() {
  const select = document.getElementById('month-select');
  const year   = new Date().getFullYear();
  select.innerHTML = '';
  for (let m = 0; m < 12; m++) {
    const value = `${year}-${String(m + 1).padStart(2, '0')}`;
    const opt   = document.createElement('option');
    opt.value       = value;
    opt.textContent = `${MONTH_NAMES[m]} ${year}`;
    if (value === currentMonth) opt.selected = true;
    select.appendChild(opt);
  }
}

function updateMonthDisplay() {
  const [year, month] = currentMonth.split('-');
  document.getElementById('month-display').textContent =
    `${MONTH_NAMES[parseInt(month, 10) - 1]} ${year}`;
}

function defaultDateForMonth() {
  const todayStr = new Date().toISOString().slice(0, 7);
  if (currentMonth === todayStr) return new Date().toISOString().slice(0, 10);
  return `${currentMonth}-01`;
}

// ─── RAFRAÎCHISSEMENT GLOBAL ──────────────────────────────────────────────────

function refresh() {
  renderKPICards();
  renderHouseholdIncomes();
  renderHistory();
  drawDonutChart();
}

// ─── GESTIONNAIRES D'ÉVÉNEMENTS ───────────────────────────────────────────────

document.getElementById('transaction-form').addEventListener('submit', e => {
  e.preventDefault();
  addTransaction({
    type:        document.getElementById('tx-type').value,
    amount:      document.getElementById('tx-amount').value,
    category:    document.getElementById('tx-category').value,
    date:        document.getElementById('tx-date').value,
    description: document.getElementById('tx-description').value,
    recurring:   document.getElementById('tx-recurring').checked,
  });
  e.target.reset();
  document.getElementById('tx-date').value = defaultDateForMonth();
  refresh();
});

document.getElementById('income-form').addEventListener('submit', e => {
  e.preventDefault();
  addIncome({
    label:     document.getElementById('income-label').value.trim(),
    amount:    document.getElementById('income-amount').value,
    frequency: document.getElementById('income-frequency').value,
  });
  e.target.reset();
  refresh();
});

['filter-type', 'filter-category', 'filter-from', 'filter-to'].forEach(id => {
  document.getElementById(id).addEventListener('change', renderHistory);
});

document.getElementById('filter-reset').addEventListener('click', () => {
  ['filter-type', 'filter-category', 'filter-from', 'filter-to'].forEach(id => {
    document.getElementById(id).value = '';
  });
  renderHistory();
});

document.getElementById('btn-export').addEventListener('click', exportData);

document.getElementById('btn-import').addEventListener('change', e => {
  const file = e.target.files[0];
  if (file) importData(file);
  e.target.value = '';
});

// ─── INITIALISATION ───────────────────────────────────────────────────────────

document.getElementById('month-select').addEventListener('change', e => {
  currentMonth = e.target.value;
  updateMonthDisplay();
  document.getElementById('tx-date').value = defaultDateForMonth();
  refresh();
});

buildCategorySelects();
buildMonthSelect();
updateMonthDisplay();
document.getElementById('tx-date').value = defaultDateForMonth();
initDonutTooltip();
refresh();
initAutoSave();
