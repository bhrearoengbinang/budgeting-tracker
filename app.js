(function () {
  'use strict';

  // =========================================================================
  // 1. CONSTANTS
  // =========================================================================
  const MONTH_NAMES = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const MONTH_SHORT = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const DAY_SHORT = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
  const CHART_COLORS = ['var(--chart-1)','var(--chart-2)','var(--chart-3)','var(--chart-4)','var(--chart-5)','var(--chart-6)','var(--chart-7)','var(--chart-8)','var(--chart-9)','var(--chart-10)','var(--chart-11)','var(--chart-12)'];

  // =========================================================================
  // 2. DATE & PAYDAY CYCLE ENGINE (25th WEEKDAY & MANUAL OVERRIDE)
  // =========================================================================
  function pad2(n) { return String(n).padStart(2, '0'); }
  function toISO(y, m, d) { return `${y}-${pad2(m)}-${pad2(d)}`; }
  function parseISO(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return { y, m, d };
  }
  function isoToDate(iso) {
    const { y, m, d } = parseISO(iso);
    return new Date(y, m - 1, d, 12, 0, 0);
  }
  function todayISO() {
    const now = new Date();
    return toISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }
  function addDays(iso, delta) {
    const dt = isoToDate(iso);
    dt.setDate(dt.getDate() + delta);
    return toISO(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  }
  function diffDays(isoA, isoB) {
    return Math.round((isoToDate(isoB).getTime() - isoToDate(isoA).getTime()) / 86400000);
  }
  function dayOfWeek(iso) { return isoToDate(iso).getDay(); }
  function formatDateID(iso, includeDay = false) {
    if (!iso) return '-';
    const { y, m, d } = parseISO(iso);
    const base = `${pad2(d)}/${pad2(m)}/${y}`;
    return includeDay ? `${DAY_SHORT[dayOfWeek(iso)]}, ${base}` : base;
  }
  function formatDateShort(iso) {
    return formatDateID(iso, false);
  }
  function formatDateTimeID(ts) {
    if (!ts) return 'Belum pernah';
    const dt = new Date(ts);
    return `${pad2(dt.getDate())}/${pad2(dt.getMonth() + 1)}/${dt.getFullYear()} ${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
  }
  function parseDMYtoISO(val) {
    const s = String(val || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (!m) return null;
    const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return null;
    const check = new Date(y, mo - 1, d, 12, 0, 0);
    if (check.getFullYear() !== y || check.getMonth() !== mo - 1 || check.getDate() !== d) return null;
    return toISO(y, mo, d);
  }
  function renderDateInput(id, isoValue = '', extraClass = '', required = true) {
    const dmyVal = isoValue ? formatDateID(isoValue) : '';
    return `
      <div class="date-field-wrap">
        <input id="${id}" type="text" inputmode="numeric" maxlength="10" ${required ? 'required' : ''} class="input tabular ${extraClass}" value="${esc(dmyVal)}" placeholder="dd/mm/yyyy" autocomplete="off" />
        <span class="date-picker-btn" title="Pilih dari kalender">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
          <input id="${id}__picker" type="date" class="date-picker-native" value="${esc(isoValue || '')}" tabindex="-1" aria-label="Pilih tanggal kalender" />
        </span>
      </div>
    `;
  }
  function wireDateInput(id) {
    const textEl = document.getElementById(id);
    const pickerEl = document.getElementById(`${id}__picker`);
    if (!textEl || !pickerEl) return;

    textEl.addEventListener('input', () => {
      const digits = textEl.value.replace(/[^0-9]/g, '').slice(0, 8);
      let formatted = digits;
      if (digits.length > 4) formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
      else if (digits.length > 2) formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
      textEl.value = formatted;
      const iso = parseDMYtoISO(formatted);
      if (iso) pickerEl.value = iso;
    });

    pickerEl.addEventListener('change', () => {
      if (pickerEl.value) textEl.value = formatDateID(pickerEl.value);
    });

    pickerEl.parentElement?.addEventListener('click', () => {
      if (typeof pickerEl.showPicker === 'function') {
        try { pickerEl.showPicker(); } catch (e) {}
      }
    });
  }
  function readDateInputISO(id) {
    const textEl = document.getElementById(id);
    return textEl ? parseDMYtoISO(textEl.value) : null;
  }
  function formatRp(amount, withSign = false) {
    const num = Math.round(Number(amount) || 0);
    const formatted = 'Rp ' + Math.abs(num).toLocaleString('id-ID');
    if (num < 0) return '-' + formatted;
    if (withSign && num > 0) return '+' + formatted;
    return formatted;
  }

  function getPaydayForMonth(year, month) {
    const key = `${year}-${pad2(month)}`;
    const baseDate = toISO(year, month, 25);

    if (state.paydayOverrides && state.paydayOverrides[key]) {
      return {
        key, year, month,
        date: state.paydayOverrides[key],
        baseDate,
        shifted: state.paydayOverrides[key] !== baseDate,
        isOverride: true,
        reasons: ['Tanggal gajian disesuaikan manual']
      };
    }

    let cur = baseDate;
    const reasons = [];
    let guard = 0;
    while (guard < 5) {
      const dow = dayOfWeek(cur);
      if (dow === 0) {
        reasons.push(`${formatDateShort(cur)} (Minggu)`);
        cur = addDays(cur, -1);
      } else if (dow === 6) {
        reasons.push(`${formatDateShort(cur)} (Sabtu)`);
        cur = addDays(cur, -1);
      } else {
        break;
      }
      guard++;
    }

    return { key, year, month, date: cur, baseDate, shifted: cur !== baseDate, isOverride: false, reasons };
  }

  function shiftMonth(year, month, delta) {
    const dt = new Date(year, month - 1 + delta, 1, 12, 0, 0);
    return { year: dt.getFullYear(), month: dt.getMonth() + 1 };
  }

  function getCycleInfo(year, month) {
    const startPayday = getPaydayForMonth(year, month);
    const next = shiftMonth(year, month, 1);
    const nextPayday = getPaydayForMonth(next.year, next.month);
    const endDate = addDays(nextPayday.date, -1);
    const totalDays = diffDays(startPayday.date, endDate) + 1;
    const label = `Siklus ${MONTH_SHORT[month - 1]}–${MONTH_SHORT[next.month - 1]} ${next.year === year ? year : `${year}/${String(next.year).slice(2)}`}`;
    return {
      key: `${year}-${pad2(month)}`,
      year, month, label,
      start: startPayday.date,
      end: endDate,
      nextPaydayDate: nextPayday.date,
      startPayday, nextPayday, totalDays
    };
  }

  function findCycleForDate(iso) {
    const { y, m } = parseISO(iso);
    const candidates = [shiftMonth(y, m, -1), { year: y, month: m }, shiftMonth(y, m, 1)];
    for (const c of candidates) {
      const info = getCycleInfo(c.year, c.month);
      if (iso >= info.start && iso <= info.end) return info;
    }
    return getCycleInfo(y, m);
  }

  // =========================================================================
  // 3. STATE — 100% USER-OWNED CATEGORIES (ZERO FORCED DEFAULTS) + CLOUD SYNC
  // =========================================================================
  const STORAGE_KEY = 'gajianflow_pwa_v2';
  const SYNC_CONFIG_KEY = 'gajianflow_sync_config_v1';
  const THEME_KEY = 'gajianflow_theme';

  // Optional template only if user clicks "Pakai Contoh Kategori Umum"
  const OPTIONAL_EXPENSE_TEMPLATE = [
    { id: 'cat_makan', name: 'Makan & Harian', group: 'Kebutuhan Pokok', colorIdx: 0, keywords: ['kopi','gofood','grabfood','warung','resto','indomaret','alfamart','superindo','makan'] },
    { id: 'cat_tagihan', name: 'Tagihan & Tempat Tinggal', group: 'Tagihan Rutin', colorIdx: 1, keywords: ['pln','listrik','pdam','indihome','biznet','kos','sewa','cicilan','kpr','pulsa'] },
    { id: 'cat_transport', name: 'Transportasi', group: 'Kebutuhan Pokok', colorIdx: 2, keywords: ['gojek','grab','bensin','pertamina','shell','tol','flazz','parkir','mrt','kai'] },
    { id: 'cat_gayahidup', name: 'Belanja & Hiburan', group: 'Gaya Hidup', colorIdx: 4, keywords: ['tokopedia','shopee','lazada','blibli','bioskop','xxi','belanja'] },
    { id: 'cat_kesehatan', name: 'Kesehatan', group: 'Proteksi', colorIdx: 5, keywords: ['apotek','kimia farma','halodoc','dokter','bpjs','klinik'] }
  ];

  const OPTIONAL_SAVINGS_TEMPLATE = [
    { id: 'sav_darurat', name: 'Dana Darurat', icon: 'piggy', colorIdx: 1, totalTarget: 0, keywords: ['darurat','emergency','tabungan','nabung'] },
    { id: 'sav_invest', name: 'Investasi', icon: 'briefcase', colorIdx: 0, totalTarget: 0, keywords: ['bibit','ajaib','stockbit','reksadana','deposito','saham','emas','invest'] },
    { id: 'sav_tujuan', name: 'Tabungan Tujuan', icon: 'plane', colorIdx: 2, totalTarget: 0, keywords: ['liburan','dp','rumah','nikah','travel'] }
  ];

  const DEFAULT_INCOME_CATEGORIES = [
    { id: 'inc_gaji', name: 'Gaji Pokok', keywords: ['gaji','payroll','salary'] },
    { id: 'inc_lain', name: 'Pemasukan Lainnya', keywords: ['bonus','thr','reimburse','refund','cashback','bunga'] }
  ];

  const GOOGLE_APPS_SCRIPT_CODE = `// 1. Buat Google Sheet baru di Google Drive Anda
// 2. Klik Ekstensi (Extensions) -> Apps Script
// 3. Hapus isi lama, tempel kode ini, lalu ganti SECRET_PIN sesuai keinginan Anda
// 4. Klik Terapkan (Deploy) -> Deployment Baru -> Aplikasi Web
//    - Jalankan sebagai: Saya (Me)
//    - Yang memiliki akses: Siapa saja (Anyone)
//    (Jika sebelumnya sudah pernah deploy & baru mengedit kode:
//     Deploy -> Kelola deployment -> ikon Pensil -> Versi: Versi baru -> Deploy)
// 5. Salin URL Web App (.../exec) lalu tempel di menu Jadwal & Sync GajianFlow

const SECRET_PIN = "1234"; // <-- Ganti dengan PIN rahasia Anda
const CHUNK_SIZE = 40000;  // Aman di bawah batas 50.000 karakter per sel Google Sheets

function doGet(e) {
  try {
    const pin = (e && e.parameter && e.parameter.pin) ? String(e.parameter.pin) : "";
    if (pin !== SECRET_PIN) {
      return jsonOut({ ok: false, error: "PIN tidak cocok" });
    }
    const sheet = getSheet();
    const updatedAt = Number(sheet.getRange("B1").getValue()) || 0;
    const chunkCount = Number(sheet.getRange("C1").getValue()) || 0;
    let raw = "";
    if (chunkCount > 0) {
      const vals = sheet.getRange(1, 1, chunkCount, 1).getValues();
      raw = vals.map(function (r) { return String(r[0] || ""); }).join("");
    } else {
      raw = String(sheet.getRange("A1").getValue() || "");
    }
    return jsonOut({ ok: true, updatedAt: updatedAt, data: raw ? JSON.parse(raw) : null });
  } catch (err) {
    return jsonOut({ ok: false, error: "Error server (GET): " + (err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const contents = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    const body = JSON.parse(contents);
    if (String(body.pin || "") !== SECRET_PIN) {
      return jsonOut({ ok: false, error: "PIN tidak cocok" });
    }
    const sheet = getSheet();
    const updatedAt = Number(body.updatedAt) || Date.now();
    const serialized = JSON.stringify(body.data || {});
    const chunks = [];
    for (let i = 0; i < serialized.length; i += CHUNK_SIZE) {
      chunks.push([serialized.slice(i, i + CHUNK_SIZE)]);
    }
    if (chunks.length === 0) chunks.push([""]);
    const prevCount = Math.max(Number(sheet.getRange("C1").getValue()) || 0, 1);
    if (prevCount > chunks.length) {
      sheet.getRange(chunks.length + 1, 1, prevCount - chunks.length, 1).clearContent();
    }
    sheet.getRange(1, 1, chunks.length, 1).setValues(chunks);
    sheet.getRange("B1").setValue(updatedAt);
    sheet.getRange("C1").setValue(chunks.length);
    return jsonOut({ ok: true, updatedAt: updatedAt, chunks: chunks.length });
  } catch (err) {
    return jsonOut({ ok: false, error: "Error server (POST): " + (err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName("GajianFlowData") || ss.insertSheet("GajianFlowData");
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}`;

  function uid() {
    return 'tx_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  const MAIN_WALLET_ID = 'wallet_main';
  const WALLET_TYPE_LABELS = {
    bank: 'Rekening Bank',
    ewallet: 'E-Wallet',
    cash: 'Uang Tunai',
    other: 'Dompet Lain'
  };

  function createDefaultWallets() {
    return [
      { id: MAIN_WALLET_ID, name: 'Rekening Utama', type: 'bank', initialBalance: 0, isPrimary: true }
    ];
  }

  function createEmptyState() {
    return {
      updatedAt: 0,
      paydayOverrides: {},
      expenseCategories: [], // 100% milik user — tidak dipaksa kategori bawaan!
      incomeCategories: JSON.parse(JSON.stringify(DEFAULT_INCOME_CATEGORIES)),
      savingsGoals: [], // pos/target tabungan milik user (bukan bagian dari pengeluaran)
      debts: [], // daftar hutang / cicilan milik user
      wallets: createDefaultWallets(), // rekening utama + dompet tambahan milik user
      descriptionRules: [],
      cycleBudgets: {},
      transactions: []
    };
  }

  function ensureWallets() {
    if (!Array.isArray(state.wallets) || state.wallets.length === 0) {
      state.wallets = createDefaultWallets();
      return;
    }
    let hasPrimary = state.wallets.some(w => w.id === MAIN_WALLET_ID || w.isPrimary);
    if (!hasPrimary) {
      state.wallets.unshift({ id: MAIN_WALLET_ID, name: 'Rekening Utama', type: 'bank', initialBalance: 0, isPrimary: true });
    }
  }

  function getPrimaryWallet() {
    ensureWallets();
    return state.wallets.find(w => w.id === MAIN_WALLET_ID) || state.wallets.find(w => w.isPrimary) || state.wallets[0];
  }

  function getWalletById(id) {
    ensureWallets();
    if (!id) return getPrimaryWallet();
    return state.wallets.find(w => w.id === id) || getPrimaryWallet();
  }

  function getWalletName(id) {
    const w = getWalletById(id);
    return w ? w.name : 'Rekening Utama';
  }

  function computeWalletBalances() {
    ensureWallets();
    const map = {};
    for (const w of state.wallets) {
      map[w.id] = Number(w.initialBalance) || 0;
    }
    const primaryId = getPrimaryWallet().id;
    for (const t of (state.transactions || [])) {
      const amt = Number(t.amount) || 0;
      if (amt <= 0) continue;
      if (t.type === 'transfer') {
        const fromId = map[t.fromWalletId] !== undefined ? t.fromWalletId : primaryId;
        const toId = map[t.toWalletId] !== undefined ? t.toWalletId : primaryId;
        map[fromId] -= amt;
        map[toId] += amt;
      } else {
        const wId = (t.walletId && map[t.walletId] !== undefined) ? t.walletId : primaryId;
        if (t.type === 'income') map[wId] += amt;
        else map[wId] -= amt; // expense & savings deduct from source wallet
      }
    }
    const list = state.wallets.map(w => ({ ...w, balance: map[w.id] || 0 }));
    const totalBalance = list.reduce((sum, w) => sum + w.balance, 0);
    return { list, totalBalance, byId: map };
  }

  function escapeRegex(s) {
    return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function matchWalletFromPhrase(phrase) {
    ensureWallets();
    const p = String(phrase || '').toLowerCase().trim();
    if (!p) return null;
    const stopWords = new Set(['dompet', 'kantong', 'rekening', 'rek', 'bank', 'uang', 'tabungan', 'saldo', 'akun', 'ke', 'dari']);
    const sorted = [...state.wallets].sort((a, b) => (b.name || '').length - (a.name || '').length);
    // 1. Exact or whole-name match
    for (const w of sorted) {
      const wn = (w.name || '').toLowerCase().trim();
      if (!wn) continue;
      if (p === wn || new RegExp('\\b' + escapeRegex(wn) + '\\b', 'i').test(p)) return w;
    }
    // 2. Significant word match on custom wallet names
    for (const w of sorted) {
      const tokens = (w.name || '').toLowerCase().split(/[^a-z0-9]+/).filter(t => t.length >= 3 && !stopWords.has(t));
      for (const tok of tokens) {
        if (new RegExp('\\b' + escapeRegex(tok) + '\\b', 'i').test(p)) return w;
      }
    }
    // 3. Unique prefix match on cleaned phrase (helps while typing e.g. "gop", "dar", "mak")
    const pClean = p.split(/[^a-z0-9]+/).filter(t => t && !stopWords.has(t)).join(' ');
    if (pClean.length >= 3) {
      const prefixMatches = sorted.filter(w => {
        const wn = (w.name || '').toLowerCase().trim();
        const wTokens = wn.split(/[^a-z0-9]+/).filter(t => t.length >= 3 && !stopWords.has(t));
        return wn.startsWith(pClean) || wTokens.some(t => t.startsWith(pClean));
      });
      if (prefixMatches.length === 1) return prefixMatches[0];
    }
    // 4. Cash aliases
    if (/\b(cash|tunai|uang\s*tunai|dompet\s*tunai|fisik)\b/i.test(p)) {
      const cashW = state.wallets.find(w => w.type === 'cash' || /(cash|tunai)/i.test(w.name));
      if (cashW) return cashW;
    }
    // 5. Primary account aliases
    if (/\b(rekening\s*utama|rek\s*utama|rekening|rek|utama|gaji|payroll|bca|atm|debit)\b/i.test(p)) {
      return getPrimaryWallet();
    }
    return null;
  }

  function extractWalletHintsFromText(text) {
    ensureWallets();
    const s = String(text || '');
    // Pattern 1: "dari X ke Y" (supports &, -, / in wallet names and partial Y)
    const fromToMatch = s.match(/\bdari\s+([a-z0-9\s&\-\/]{2,32}?)\s+ke\s+([a-z0-9\s&\-\/]{1,32}?)(?=\s+(?:sebesar|senilai|rp\.?|\d|tgl|tanggal|kemarin|hari\s+ini|untuk|buat)|[,;.]|$)/i);
    if (fromToMatch) {
      const fromW = matchWalletFromPhrase(fromToMatch[1]);
      const toW = matchWalletFromPhrase(fromToMatch[2]);
      if (fromW || toW) {
        return { fromWallet: fromW, toWallet: toW, usedWallet: fromW || toW, matchedText: fromToMatch[0] };
      }
    }
    // Pattern 2: "ke Y dari X"
    const toFromMatch = s.match(/\bke\s+([a-z0-9\s&\-\/]{2,32}?)\s+dari\s+([a-z0-9\s&\-\/]{2,32}?)(?=\s+(?:sebesar|senilai|rp\.?|\d|tgl|tanggal|kemarin|hari\s+ini|untuk|buat)|[,;.]|$)/i);
    if (toFromMatch) {
      const toW = matchWalletFromPhrase(toFromMatch[1]);
      const fromW = matchWalletFromPhrase(toFromMatch[2]);
      if (fromW || toW) {
        return { fromWallet: fromW, toWallet: toW, usedWallet: fromW || toW, matchedText: toFromMatch[0] };
      }
    }
    // Pattern 3: "pakai/pake/dari/via/lewat <wallet>"
    const usingMatch = s.match(/\b(?:pakai|pake|dari|via|lewat|pakek|dengan)\s+([a-z0-9][a-z0-9\s&\-\/]{1,28}?)(?=\s+(?:sebesar|senilai|rp\.?|\d|tgl|tanggal|kemarin|hari\s+ini|ke|untuk|buat)|[,;.]|$)/i);
    if (usingMatch) {
      const w = matchWalletFromPhrase(usingMatch[1]);
      if (w) return { fromWallet: w, toWallet: null, usedWallet: w, matchedText: usingMatch[0] };
    }
    // Pattern 4: "ke <wallet>"
    const toMatch = s.match(/\b(?:ke|masuk\s+ke|top\s*up|topup|isi\s+(?:saldo\s+)?)\s*([a-z0-9][a-z0-9\s&\-\/]{1,28}?)(?=\s+(?:sebesar|senilai|rp\.?|\d|tgl|tanggal|kemarin|hari\s+ini|dari|untuk|buat)|[,;.]|$)/i);
    if (toMatch) {
      const w = matchWalletFromPhrase(toMatch[1]);
      if (w) return { fromWallet: null, toWallet: w, usedWallet: w, matchedText: toMatch[0] };
    }
    // Fallback: direct wallet name anywhere in text
    const sorted = [...state.wallets].sort((a, b) => (b.name || '').length - (a.name || '').length);
    for (const w of sorted) {
      const wn = (w.name || '').toLowerCase().trim();
      if (!wn) continue;
      if (new RegExp('\\b' + escapeRegex(wn) + '\\b', 'i').test(s)) {
        return { fromWallet: null, toWallet: null, usedWallet: w, matchedText: '' };
      }
    }
    return { fromWallet: null, toWallet: null, usedWallet: null, matchedText: '' };
  }

  const DEFAULT_FIREBASE_CONFIG = {
    apiKey: 'AIzaSyDLJDq-hYqUo-voOrNgt-L2QDgeBUo99Lc',
    authDomain: 'autonomous-case-v4flp.firebaseapp.com',
    projectId: 'autonomous-case-v4flp',
    storageBucket: 'autonomous-case-v4flp.firebasestorage.app',
    messagingSenderId: '164035598966',
    appId: '1:164035598966:web:4cfd57b1342cb3e5769d57',
    firestoreDatabaseId: 'budgeting-tracker-db'
  };
  const ADMIN_EMAIL = 'bhre.wij@gmail.com';
  const FIREBASE_CFG_STORAGE_KEY = 'gajianflow_firebase_cfg_v1';
  const ACCESS_CACHE_KEY = 'gajianflow_access_email_v1';

  let state = createEmptyState();
  let syncConfig = { autoSync: true, lastSyncedAt: 0 };
  let syncTimer = null;
  let isSyncing = false;
  let lastSyncError = '';
  let fbApp = null;
  let fbAuth = null;
  let fbDb = null;
  let fbAuthUnsub = null;
  let currentUser = null;
  let accessState = 'checking'; // 'checking' | 'unauthenticated' | 'granted' | 'denied'
  let allowedUsersCache = [];
  let allowedUsersLoading = false;

  function isCurrentUserAdmin() {
    return Boolean(
      currentUser &&
      currentUser.email &&
      currentUser.email.trim().toLowerCase() === ADMIN_EMAIL
    );
  }

  function renderAuthGate() {
    const gate = document.getElementById('auth-gate');
    const card = document.getElementById('auth-gate-card');
    if (!gate || !card) return;

    if (accessState === 'granted') {
      gate.classList.add('hidden');
      return;
    }
    gate.classList.remove('hidden');

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const themeBtnHtml = `
      <button type="button" id="btn-gate-theme" class="btn btn-ghost btn-sm auth-theme-toggle" title="Ganti tema terang/gelap" aria-label="Ganti tema">
        ${isDark
          ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg><span>Terang</span>`
          : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg><span>Gelap</span>`}
      </button>
    `;

    if (accessState === 'checking') {
      card.className = 'auth-gate-card auth-gate-compact';
      card.innerHTML = `
        <div class="auth-checking-wrap">
          <img src="./icons/icon-192.png?v=2" alt="GajianFlow" class="auth-logo-lg auth-logo-pulse" width="56" height="56" />
          <div class="auth-checking-title">GajianFlow</div>
          <div class="text-sm muted">Menyiapkan ruang kerja keuangan Anda</div>
        </div>
      `;
      return;
    }

    if (accessState === 'denied') {
      const emailText = currentUser && currentUser.email ? currentUser.email : 'Akun tidak dikenal';
      card.className = 'auth-gate-card auth-gate-compact';
      card.innerHTML = `
        <div class="auth-denied-wrap">
          <div class="auth-denied-head">
            <div class="row" style="gap:10px; min-width:0;">
              <img src="./icons/icon-192.png?v=2" alt="GajianFlow" class="auth-logo-sm" width="38" height="38" />
              <div style="text-align:left; min-width:0;">
                <div class="font-bold" style="font-size:15px;">GajianFlow</div>
                <div class="text-xs muted">Alur Uang Setelah Gajian</div>
              </div>
            </div>
            ${themeBtnHtml}
          </div>
          <div class="auth-denied-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          </div>
          <div class="h2" style="margin:0; font-size:18px;">Akun belum diaktivasi</div>
          <div><span class="auth-gate-email-pill">${esc(emailText)}</span></div>
          <p class="text-sm muted" style="margin:0; line-height:1.55;">
            Ruang kerja GajianFlow hanya terbuka bagi anggota terdaftar. Hubungi admin (<strong>${esc(ADMIN_EMAIL)}</strong>) untuk mengaktifkan akses email ini.
          </p>
          <div class="auth-denied-actions">
            <button type="button" id="btn-gate-retry" class="btn btn-secondary">Cek ulang akses</button>
            <button type="button" id="btn-gate-logout" class="btn btn-primary">Ganti akun Google</button>
          </div>
        </div>
      `;
      document.getElementById('btn-gate-theme')?.addEventListener('click', () => {
        toggleTheme();
        renderAuthGate();
      });
      document.getElementById('btn-gate-retry')?.addEventListener('click', () => {
        if (currentUser) verifyUserAccess(currentUser);
      });
      document.getElementById('btn-gate-logout')?.addEventListener('click', () => signOutGoogle());
      return;
    }

    // Unauthenticated — Single-Screen (100dvh Zero-Scroll) Executive Fintech Showcase
    card.className = 'auth-gate-page';
    card.innerHTML = `
      <header class="auth-topbar">
        <div class="auth-brand-lockup">
          <img src="./icons/icon-192.png?v=2" alt="GajianFlow" class="auth-logo-sm" width="34" height="34" />
          <div style="min-width:0;">
            <div class="auth-brand-name">GajianFlow</div>
            <div class="auth-brand-tag">Alur Uang Setelah Gajian</div>
          </div>
        </div>
        ${themeBtnHtml}
      </header>

      <div class="auth-gate-shell">
        <div class="auth-hero-panel">
          <div class="auth-hero-copy">
            <h1 class="auth-headline">Atur alur uang gajian sampai tanggal 25 berikutnya</h1>
            <p class="auth-lead">
              Pisahkan anggaran belanja, tabungan, dan cicilan sejak gaji masuk — lengkap dengan mutasi myBCA &amp; catat cepat.
            </p>
          </div>

          <!-- Compact Realistic Product Preview Card (Mercury / Copilot Money Style) -->
          <div class="auth-preview-window" aria-hidden="true">
            <div class="auth-pv-topbar">
              <div class="row" style="gap:6px; min-width:0;">
                <span class="auth-pv-live-dot"></span>
                <span class="auth-pv-period tabular truncate">25/12/2026 – 24/01/2027</span>
              </div>
              <span class="badge badge-success" style="font-size:10.5px; padding:2px 8px;">Sesuai laju</span>
            </div>

            <div class="auth-pv-main">
              <div class="auth-pv-verdict-row">
                <div style="min-width:0;">
                  <div class="auth-pv-label">Sisa anggaran belanja</div>
                  <div class="auth-pv-figure tabular"><span class="rp-prefix">Rp</span>4.250.000</div>
                </div>
                <div class="auth-pv-side tabular">
                  <div class="auth-pv-label">Jatah aman</div>
                  <div class="auth-pv-daily">Rp 250.000<span>/hari</span></div>
                </div>
              </div>

              <div class="pace-bar-row" style="margin-top:2px;">
                <div class="pace-track">
                  <div class="pace-track-inner">
                    <div class="pace-fill" style="width:43.3%;"></div>
                  </div>
                  <span class="pace-marker" style="left:45.2%;"></span>
                </div>
                <span class="pace-pct tabular">43%</span>
              </div>

              <div class="auth-pv-meta-row tabular">
                <span>Terpakai Rp 3,25 jt / 7,5 jt</span>
                <span>17 hari ke gajian</span>
              </div>
            </div>

            <div class="auth-pv-subgrid">
              <div class="auth-pv-mini">
                <div class="row-between" style="gap:4px; flex-wrap:nowrap;">
                  <span class="auth-pv-mini-k">Tabungan</span>
                  <span class="badge badge-savings" style="font-size:9.5px; padding:1px 5px;">100%</span>
                </div>
                <div class="auth-pv-mini-v tabular text-savings">Rp 2.000.000</div>
              </div>
              <div class="auth-pv-mini">
                <div class="row-between" style="gap:4px; flex-wrap:nowrap;">
                  <span class="auth-pv-mini-k">Catat Cepat</span>
                  <span class="auth-pv-mini-tag">GoPay</span>
                </div>
                <div class="auth-pv-mini-v tabular truncate">Kopi · -Rp 28.000</div>
              </div>
            </div>
          </div>
        </div>

        <div class="auth-action-panel">
          <div class="auth-action-card">
            <div class="auth-action-top">
              <h2 class="auth-action-title">Masuk ke ruang kerja</h2>
              <p class="auth-action-sub">
                Gunakan akun Google terdaftar untuk membuka anggaran dan menyinkronkan data di semua perangkat Anda.
              </p>
            </div>

            <div class="auth-mobile-pills" aria-hidden="true">
              <span class="auth-mpill">Siklus tgl 25</span>
              <span class="auth-mpill">Impor myBCA</span>
              <span class="auth-mpill">Cloud privat</span>
            </div>

            <button type="button" id="btn-gate-login" class="btn-google-signin">
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
              </svg>
              <span>Lanjutkan dengan Google</span>
            </button>

            ${lastSyncError ? `<div class="auth-error-box">${esc(lastSyncError)}</div>` : ''}

            <ul class="auth-spec-list">
              <li>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                <div><strong>Siklus tanggal 25 cerdas</strong><span>Otomatis geser hari kerja &amp; jadwal gajian kustom</span></div>
              </li>
              <li>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>
                <div><strong>Impor mutasi myBCA &amp; struk</strong><span>Tempel teks mutasi atau pindai foto struk belanja</span></div>
              </li>
              <li>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
                <div><strong>Data privat &amp; siap offline</strong><span>Terisolasi per akun Google dan ringan dipasang di HP</span></div>
              </li>
            </ul>

            <div class="auth-trust-note">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
              <span>Terenkripsi per akun · Akses dikelola ${esc(ADMIN_EMAIL)}</span>
            </div>
          </div>
        </div>
      </div>
    `;
    document.getElementById('btn-gate-theme')?.addEventListener('click', () => {
      toggleTheme();
      renderAuthGate();
    });
    document.getElementById('btn-gate-login')?.addEventListener('click', () => signInWithGoogle());
  }

  async function verifyUserAccess(user) {
    if (!user) {
      accessState = 'unauthenticated';
      try { localStorage.removeItem(ACCESS_CACHE_KEY); } catch (e) {}
      renderAuthGate();
      return false;
    }

    const email = String(user.email || '').trim().toLowerCase();
    if (!email) {
      accessState = 'denied';
      try { localStorage.removeItem(ACCESS_CACHE_KEY); } catch (e) {}
      renderAuthGate();
      return false;
    }

    // Single bootstrapped admin always has access
    if (email === ADMIN_EMAIL) {
      accessState = 'granted';
      try { localStorage.setItem(ACCESS_CACHE_KEY, email); } catch (e) {}
      renderAuthGate();
      return true;
    }

    // Offline fallback only for previously verified account on this device
    if (!navigator.onLine) {
      let cached = '';
      try { cached = localStorage.getItem(ACCESS_CACHE_KEY) || ''; } catch (e) {}
      if (cached === email) {
        accessState = 'granted';
        renderAuthGate();
        return true;
      }
      accessState = 'denied';
      renderAuthGate();
      return false;
    }

    accessState = 'checking';
    renderAuthGate();
    const sdk = window.__fbSdk;
    try {
      if (!fbDb || !sdk) throw new Error('Firestore belum siap');
      const snap = await sdk.getDoc(sdk.doc(fbDb, 'allowed_users', email));
      if (snap.exists()) {
        accessState = 'granted';
        try { localStorage.setItem(ACCESS_CACHE_KEY, email); } catch (e) {}
        renderAuthGate();
        return true;
      }
      accessState = 'denied';
      try { localStorage.removeItem(ACCESS_CACHE_KEY); } catch (e) {}
      renderAuthGate();
      return false;
    } catch (err) {
      logFirestoreError(err, 'get', `allowed_users/${email}`);
      accessState = 'denied';
      try { localStorage.removeItem(ACCESS_CACHE_KEY); } catch (e) {}
      renderAuthGate();
      return false;
    }
  }

  async function loadAllowedUsers() {
    const sdk = window.__fbSdk;
    if (!isCurrentUserAdmin() || !fbDb || !sdk) return [];
    allowedUsersLoading = true;
    renderAdminAllowedList();
    try {
      const snap = await sdk.getDocs(sdk.collection(fbDb, 'allowed_users'));
      const list = [];
      snap.forEach((d) => {
        const val = d.data() || {};
        list.push({
          id: d.id,
          email: val.email || d.id,
          note: val.note || '',
          addedAt: Number(val.addedAt) || 0
        });
      });
      list.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
      allowedUsersCache = list;
      return list;
    } catch (err) {
      logFirestoreError(err, 'list', 'allowed_users');
      showToast('Gagal memuat daftar user: ' + (err.message || err), 'error');
      return allowedUsersCache;
    } finally {
      allowedUsersLoading = false;
      renderAdminAllowedList();
    }
  }

  async function addAllowedUser(rawEmail, rawNote = '') {
    const sdk = window.__fbSdk;
    if (!isCurrentUserAdmin() || !fbDb || !sdk) {
      showToast('Hanya admin yang dapat menambahkan user.', 'error');
      return false;
    }
    const email = String(rawEmail || '').trim().toLowerCase();
    const note = String(rawNote || '').trim().slice(0, 120);
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) || email.length > 320) {
      showToast('Format email Google tidak valid.', 'warning');
      return false;
    }
    if (email === ADMIN_EMAIL) {
      showToast('Akun admin utama sudah otomatis memiliki akses permanen.', 'warning');
      return false;
    }
    try {
      const existing = allowedUsersCache.find((u) => u.id === email);
      await sdk.setDoc(sdk.doc(fbDb, 'allowed_users', email), {
        email,
        note,
        addedBy: ADMIN_EMAIL,
        addedAt: existing && existing.addedAt ? existing.addedAt : Date.now()
      });
      showToast(existing ? `Catatan akses untuk ${email} diperbarui.` : `Akses diberikan untuk ${email}.`);
      await loadAllowedUsers();
      return true;
    } catch (err) {
      logFirestoreError(err, 'write', `allowed_users/${email}`);
      showToast('Gagal menambahkan user: ' + (err.message || err), 'error');
      return false;
    }
  }

  async function removeAllowedUser(emailKey) {
    const sdk = window.__fbSdk;
    if (!isCurrentUserAdmin() || !fbDb || !sdk) return false;
    const key = String(emailKey || '').trim().toLowerCase();
    if (!key || key === ADMIN_EMAIL) return false;
    try {
      await sdk.deleteDoc(sdk.doc(fbDb, 'allowed_users', key));
      showToast(`Akses untuk ${key} dicabut.`);
      await loadAllowedUsers();
      return true;
    } catch (err) {
      logFirestoreError(err, 'delete', `allowed_users/${key}`);
      showToast('Gagal mencabut akses: ' + (err.message || err), 'error');
      return false;
    }
  }

  function renderAdminAllowedList() {
    const host = document.getElementById('admin-allowed-list');
    if (!host) return;
    if (allowedUsersLoading) {
      host.innerHTML = `<div class="text-xs muted">Memuat daftar user...</div>`;
      return;
    }
    const rows = [
      `
        <div class="admin-user-row">
          <div class="admin-user-meta">
            <span class="admin-user-email">${esc(ADMIN_EMAIL)}</span>
            <span class="text-xs muted">Admin Utama (permanen)</span>
          </div>
          <span class="badge badge-primary">Admin</span>
        </div>
      `,
      ...allowedUsersCache.map((u) => `
        <div class="admin-user-row">
          <div class="admin-user-meta">
            <span class="admin-user-email">${esc(u.email)}</span>
            <span class="text-xs muted">${u.note ? esc(u.note) + ' • ' : ''}Ditambahkan ${esc(formatDateTimeID(u.addedAt))}</span>
          </div>
          <button type="button" class="btn btn-danger-ghost btn-sm" data-remove-allowed="${esc(u.id)}">Cabut</button>
        </div>
      `)
    ];
    host.innerHTML = rows.join('');
    host.querySelectorAll('[data-remove-allowed]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const target = btn.getAttribute('data-remove-allowed');
        if (!target) return;
        if (!confirm(`Cabut izin akses untuk ${target}?`)) return;
        await removeAllowedUser(target);
      });
    });
  }

  function parseGajianFlowCSV(csvText) {
    const text = String(csvText || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        if (text[i + 1] === '\n') i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    // Reconstruct chunked JSON from Column A (GajianFlowData sheet format: A1..An = JSON chunks, B1 = updatedAt, C1 = chunkCount)
    const colA = rows.map((r) => (r[0] || '')).filter((c) => c.length > 0);
    if (!colA.length) throw new Error('File CSV kosong atau tidak berisi data GajianFlowData.');
    const joined = colA.join('').trim();
    return JSON.parse(joined);
  }

  function applyImportedStateData(parsed) {
    const data = (parsed && parsed.data && Array.isArray(parsed.data.transactions)) ? parsed.data : parsed;
    if (!data || !Array.isArray(data.transactions)) {
      throw new Error('Format data tidak valid (tidak ditemukan daftar transaksi).');
    }
    state = {
      ...createEmptyState(),
      ...data,
      savingsGoals: Array.isArray(data.savingsGoals) ? data.savingsGoals : [],
      debts: Array.isArray(data.debts) ? data.debts : [],
      wallets: Array.isArray(data.wallets) && data.wallets.length ? data.wallets : createDefaultWallets(),
      descriptionRules: Array.isArray(data.descriptionRules) ? data.descriptionRules : []
    };
    ensureWallets();
    cleanupImportedMyBCADescriptions();
    saveState(true);
    return state.transactions.length;
  }

  async function importFromAppsScript(rawUrl, rawPin) {
    const url = String(rawUrl || '').trim().replace(/^["']+|["']+$/g, '');
    const pin = String(rawPin || '').trim();
    if (!url || !/^https:\/\//i.test(url)) {
      throw new Error('Isi URL Web App Apps Script yang diawali https:// dan berakhiran /exec.');
    }
    if (url.includes('docs.google.com/spreadsheets')) {
      throw new Error('Itu URL Google Sheet, bukan URL Web App Apps Script (/exec). Untuk file Sheet langsung, pilih File → Download → CSV lalu unggah lewat tombol Import.');
    }
    if (!pin) throw new Error('Isi PIN rahasia Apps Script lama terlebih dahulu.');

    const sep = url.includes('?') ? '&' : '?';
    const resp = await fetch(`${url}${sep}pin=${encodeURIComponent(pin)}`, { method: 'GET', cache: 'no-store' });
    const text = (await resp.text() || '').trim();
    if (!text.startsWith('{')) {
      throw new Error('Respons Apps Script bukan JSON valid. Pastikan URL berakhiran /exec dan akses "Anyone".');
    }
    const json = JSON.parse(text);
    if (!json.ok) throw new Error(json.error || 'Gagal menarik data dari Apps Script.');
    if (!json.data) throw new Error('Database Google Sheets kosong.');
    return applyImportedStateData(json.data);
  }

  function getFirebaseConfig() {
    try {
      const raw = localStorage.getItem(FIREBASE_CFG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.apiKey && parsed.projectId) return parsed;
      }
    } catch (e) {}
    if (DEFAULT_FIREBASE_CONFIG.apiKey && DEFAULT_FIREBASE_CONFIG.projectId) return DEFAULT_FIREBASE_CONFIG;
    return null;
  }

  function isFirebaseConfigured() {
    return Boolean(getFirebaseConfig());
  }

  function parseFirebaseConfigInput(rawText) {
    const raw = String(rawText || '').trim();
    if (!raw) return null;
    try {
      const obj = JSON.parse(raw);
      if (obj && obj.apiKey && obj.projectId) return obj;
    } catch (e) {}
    const keys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId', 'firestoreDatabaseId'];
    const out = {};
    for (const k of keys) {
      const m = raw.match(new RegExp(k + '\\s*:\\s*["\']([^"\']+)["\']'));
      if (m) out[k] = m[1].trim();
    }
    return (out.apiKey && out.projectId) ? out : null;
  }

  function loadSyncConfig() {
    try {
      const raw = localStorage.getItem(SYNC_CONFIG_KEY);
      if (raw) syncConfig = { autoSync: true, lastSyncedAt: 0, ...JSON.parse(raw) };
    } catch (e) {}
  }

  function saveSyncConfig() {
    try {
      localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(syncConfig));
    } catch (e) {}
    updateSyncIndicators();
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = {
          ...createEmptyState(),
          ...parsed,
          savingsGoals: Array.isArray(parsed.savingsGoals) ? parsed.savingsGoals : [],
          debts: Array.isArray(parsed.debts) ? parsed.debts : [],
          wallets: Array.isArray(parsed.wallets) && parsed.wallets.length ? parsed.wallets : createDefaultWallets(),
          descriptionRules: Array.isArray(parsed.descriptionRules) ? parsed.descriptionRules : [],
          settings: { ...(parsed.settings || {}) }
        };
        ensureWallets();
        return;
      }
      // Migrate real user data from v1 ONLY if user actually had transactions or budgets
      const rawV1 = localStorage.getItem('gajianflow_pwa_v1');
      if (rawV1) {
        const p1 = JSON.parse(rawV1);
        const hasRealData = (p1.transactions && p1.transactions.length > 0) ||
                            (p1.cycleBudgets && Object.keys(p1.cycleBudgets).length > 0);
        if (hasRealData) {
          state = { ...createEmptyState(), ...p1, updatedAt: Date.now() };
          saveState(false);
          return;
        }
      }
    } catch (e) {
      console.warn('Gagal memuat localStorage:', e);
    }
    state = createEmptyState();
    saveState(false);
  }

  function saveState(triggerCloud = true) {
    state.updatedAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Gagal menyimpan localStorage:', e);
    }
    if (triggerCloud && accessState === 'granted' && currentUser && fbDb && syncConfig.autoSync !== false && navigator.onLine) {
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => { pushToCloud(true); }, 1200);
    }
  }

  // =========================================================================
  // 4. GOOGLE LOGIN + FIRESTORE ONLINE DATABASE
  // =========================================================================
  function logFirestoreError(error, operationType, path) {
    const u = fbAuth ? fbAuth.currentUser : currentUser;
    const errInfo = {
      error: error instanceof Error ? error.message : String(error),
      operationType,
      path,
      authInfo: {
        userId: u ? u.uid : null,
        email: u ? u.email : null,
        emailVerified: u ? u.emailVerified : null,
        isAnonymous: u ? u.isAnonymous : null,
        tenantId: u ? u.tenantId : null,
        providerInfo: u && Array.isArray(u.providerData)
          ? u.providerData.map((p) => ({ providerId: p.providerId, email: p.email }))
          : []
      }
    };
    console.error('Firestore Error:', JSON.stringify(errInfo));
    return errInfo;
  }

  function initFirebase() {
    renderAuthGate();
    const cfg = getFirebaseConfig();
    const sdk = window.__fbSdk;
    if (!cfg || !sdk) {
      if (cfg && !sdk) {
        window.__onFirebaseSdkReady = () => {
          initFirebase();
        };
      }
      updateSyncIndicators();
      return false;
    }
    try {
      const existingApps = sdk.getApps();
      fbApp = existingApps.length ? sdk.getApp() : sdk.initializeApp(cfg);
      fbAuth = sdk.getAuth(fbApp);
      fbDb = cfg.firestoreDatabaseId
        ? sdk.getFirestore(fbApp, cfg.firestoreDatabaseId)
        : sdk.getFirestore(fbApp);
      if (typeof fbAuthUnsub === 'function') {
        fbAuthUnsub();
        fbAuthUnsub = null;
      }
      fbAuthUnsub = sdk.onAuthStateChanged(fbAuth, async (user) => {
        currentUser = user || null;
        lastSyncError = '';
        const allowed = await verifyUserAccess(currentUser);
        updateSyncIndicators();
        if (allowed && currentUser && navigator.onLine) {
          smartSyncWithCloud(true);
        }
      });
      return true;
    } catch (e) {
      lastSyncError = e.message || 'Gagal memuat Firebase';
      accessState = 'unauthenticated';
      renderAuthGate();
      updateSyncIndicators();
      return false;
    }
  }

  async function signInWithGoogle() {
    if (window.location.hostname === '127.0.0.1') {
      const standaloneUrl = new URL(window.location.href);
      standaloneUrl.hostname = 'localhost';
      window.location.replace(standaloneUrl.toString());
      return;
    }
    if (!fbAuth && !initFirebase()) {
      if (!isFirebaseConfigured()) {
        openSettingsModal();
        showToast('Tempel konfigurasi Firebase terlebih dahulu di Pengaturan.', 'warning');
      } else {
        showToast('Firebase SDK belum siap (periksa koneksi internet lalu coba lagi).', 'warning');
      }
      return;
    }
    const sdk = window.__fbSdk;
    const provider = new sdk.GoogleAuthProvider();
    try {
      await sdk.signInWithPopup(fbAuth, provider);
    } catch (err) {
      const code = err && err.code ? err.code : '';
      if (code === 'auth/popup-blocked') {
        lastSyncError = 'Popup login diblokir browser. Izinkan popup lalu coba lagi.';
        showToast(lastSyncError, 'warning');
        renderAuthGate();
        updateSyncIndicators();
      } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        lastSyncError = err.message || 'Gagal login Google';
        showToast('Gagal login Google: ' + lastSyncError, 'error');
        renderAuthGate();
        updateSyncIndicators();
      }
    }
  }

  async function signOutGoogle() {
    const sdk = window.__fbSdk;
    if (!fbAuth || !sdk) return;
    try {
      await sdk.signOut(fbAuth);
      currentUser = null;
      accessState = 'unauthenticated';
      lastSyncError = '';
      try { localStorage.removeItem(ACCESS_CACHE_KEY); } catch (e) {}
      closeModal();
      renderAuthGate();
      updateSyncIndicators();
      showToast('Berhasil keluar dari akun Google.');
    } catch (err) {
      showToast('Gagal keluar: ' + (err.message || err), 'error');
    }
  }

  function updateSyncIndicators() {
    const pill = document.getElementById('sync-status-pill');
    const syncBtn = document.getElementById('btn-sync-header');
    const authBtn = document.getElementById('btn-auth-header');
    const loggedIn = Boolean(currentUser && accessState === 'granted');

    if (authBtn) {
      authBtn.classList.toggle('auth-pill-btn', loggedIn);
      if (loggedIn) {
        const label = currentUser.displayName ? currentUser.displayName.split(' ')[0] : (currentUser.email || 'Akun').split('@')[0];
        const roleNote = isCurrentUserAdmin() ? ' (Admin)' : '';
        authBtn.innerHTML = `<span class="auth-status-dot" aria-hidden="true"></span><span class="auth-pill-label">${esc(label)}</span>`;
        authBtn.title = `Masuk sebagai ${currentUser.email || label}${roleNote}`;
      } else {
        authBtn.innerHTML = `<span class="auth-pill-label">Masuk</span>`;
        authBtn.title = 'Login dengan Google untuk simpan database online';
      }
    }

    if (syncBtn) syncBtn.classList.toggle('hidden', !loggedIn);
    if (!pill) return;
    if (!loggedIn) {
      pill.classList.add('hidden');
      return;
    }
    pill.classList.remove('hidden');
    pill.style.cursor = 'pointer';
    if (!pill.dataset.boundSettings) {
      pill.dataset.boundSettings = '1';
      pill.addEventListener('click', () => openSettingsModal());
    }
    if (isSyncing) {
      pill.className = 'badge badge-primary';
      pill.textContent = 'Syncing';
    } else if (!navigator.onLine) {
      pill.className = 'badge badge-warning';
      pill.textContent = 'Offline';
    } else if (lastSyncError) {
      pill.className = 'badge badge-warning';
      pill.textContent = 'Sync Gagal';
      pill.title = lastSyncError;
    } else {
      pill.className = 'badge badge-success';
      pill.textContent = 'Online';
      pill.title = currentUser.email || '';
    }
  }

  function buildCloudStatePayload() {
    const raw = JSON.parse(JSON.stringify(state || {}));
    const toObj = (v) => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
    const toArr = (v) => Array.isArray(v) ? v : [];
    return {
      updatedAt: Math.max(0, Number(raw.updatedAt) || Date.now()),
      paydayOverrides: toObj(raw.paydayOverrides),
      expenseCategories: toArr(raw.expenseCategories),
      incomeCategories: toArr(raw.incomeCategories),
      savingsGoals: toArr(raw.savingsGoals),
      debts: toArr(raw.debts),
      wallets: toArr(raw.wallets),
      descriptionRules: toArr(raw.descriptionRules),
      cycleBudgets: toObj(raw.cycleBudgets),
      transactions: toArr(raw.transactions),
      settings: toObj(raw.settings)
    };
  }

  async function pullFromCloud(silent = false) {
    const sdk = window.__fbSdk;
    if (accessState !== 'granted' || !currentUser || !fbDb || !sdk) {
      if (!silent) showToast('Login Google dengan akun terdaftar terlebih dahulu.', 'warning');
      return null;
    }
    if (!navigator.onLine) {
      if (!silent) showToast('Sedang offline — tidak dapat menarik data online.', 'warning');
      return null;
    }
    isSyncing = true;
    updateSyncIndicators();
    const docPath = `users/${currentUser.uid}`;
    try {
      const snap = await sdk.getDoc(sdk.doc(fbDb, 'users', currentUser.uid));
      lastSyncError = '';
      if (!snap.exists()) return { updatedAt: 0, data: null };
      const docData = snap.data() || {};
      return { updatedAt: Number(docData.updatedAt) || 0, data: docData.data || null };
    } catch (err) {
      logFirestoreError(err, 'get', docPath);
      lastSyncError = err.message || 'Gagal membaca database online';
      if (!silent) showToast('Gagal tarik data: ' + lastSyncError, 'error');
      return null;
    } finally {
      isSyncing = false;
      updateSyncIndicators();
    }
  }

  async function pushToCloud(silent = false) {
    const sdk = window.__fbSdk;
    if (accessState !== 'granted' || !currentUser || !fbDb || !sdk) {
      if (!silent) showToast('Login Google dengan akun terdaftar terlebih dahulu.', 'warning');
      return false;
    }
    if (!navigator.onLine) {
      if (!silent) showToast('Sedang offline — perubahan tersimpan lokal.', 'warning');
      return false;
    }
    isSyncing = true;
    updateSyncIndicators();
    const docPath = `users/${currentUser.uid}`;
    try {
      const cleanData = buildCloudStatePayload();
      await sdk.setDoc(sdk.doc(fbDb, 'users', currentUser.uid), {
        updatedAt: cleanData.updatedAt,
        email: currentUser.email || '',
        data: cleanData
      });
      lastSyncError = '';
      syncConfig.lastSyncedAt = Date.now();
      saveSyncConfig();
      if (!silent) showToast('Data tersimpan ke database online!');
      return true;
    } catch (err) {
      logFirestoreError(err, 'write', docPath);
      lastSyncError = err.message || 'Gagal menyimpan ke database online';
      if (!silent) showToast('Gagal simpan data: ' + lastSyncError, 'error');
      return false;
    } finally {
      isSyncing = false;
      updateSyncIndicators();
    }
  }

  async function smartSyncWithCloud(silent = false) {
    const cloud = await pullFromCloud(silent);
    if (!cloud) return;
    const localTime = Number(state.updatedAt) || 0;
    const cloudTime = Number(cloud.updatedAt) || 0;

    if (cloud.data && cloudTime > localTime) {
      state = { ...createEmptyState(), ...cloud.data };
      ensureWallets();
      cleanupImportedMyBCADescriptions();
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
      syncConfig.lastSyncedAt = Date.now();
      saveSyncConfig();
      renderAll();
      if (!silent) showToast('Data terbaru dari database online berhasil dimuat!');
    } else if (localTime > cloudTime) {
      await pushToCloud(silent);
    } else {
      syncConfig.lastSyncedAt = Date.now();
      saveSyncConfig();
      if (!silent) showToast('Data sudah sinkron dengan database online!');
    }
  }

  // Transient UI state
  let currentTab = 'overview';
  let overviewChartMode = 'donut';
  let selectedCycle = null;
  let txFilters = { search: '', type: 'all', category: 'all' };
  let importStaging = [];
  let importMeta = null;
  let scheduleYear = new Date().getFullYear();
  let deferredInstallPrompt = null;
  let swStatusText = 'Memeriksa dukungan offline...';

  // =========================================================================
  // 5. THEME & PWA SERVICE WORKER / INSTALL PROMPT
  // =========================================================================
  function applyTheme(theme) {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', resolved);
    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) metaTheme.setAttribute('content', resolved === 'dark' ? '#0d1318' : '#fafbfd');
    document.getElementById('icon-theme-sun')?.classList.toggle('hidden', resolved === 'light');
    document.getElementById('icon-theme-moon')?.classList.toggle('hidden', resolved === 'dark');
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') applyTheme(saved);
    else applyTheme(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }

  function toggleTheme() {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, next);
    applyTheme(next);
  }

  function updateOnlineBadge() {
    document.getElementById('offline-pill')?.classList.toggle('hidden', navigator.onLine);
    updateSyncIndicators();
  }

  function registerPWA() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
          .then((reg) => {
            swStatusText = reg.active ? 'Aktif — Siap berjalan 100% offline' : 'Terdaftar — Menyimpan cache offline...';
            if (currentTab === 'schedule') renderAll();
          })
          .catch(() => {
            swStatusText = 'Aktif saat dibuka lewat HTTPS atau localhost';
          });
      });
    } else {
      swStatusText = 'Browser tidak mendukung Service Worker';
    }

    const IOS_INSTALL_DISMISS_KEY = 'gajianflow_ios_install_dismissed';

    function isIOSDevice() {
      const ua = navigator.userAgent || '';
      return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    }

    function isRunningStandalone() {
      return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
             window.navigator.standalone === true;
    }

    function isIOSSafari() {
      const ua = navigator.userAgent || '';
      return isIOSDevice() && /Safari/i.test(ua) && !/(CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo)/i.test(ua);
    }

    function openIOSInstallModal() {
      const onSafari = isIOSSafari();
      openModal(`
        <div class="stack-sm">
          <div class="row-between">
            <h3 class="h2">Pasang GajianFlow di iPhone</h3>
            <button type="button" id="modal-close-x" class="btn btn-ghost btn-icon">✕</button>
          </div>
          <div class="text-xs muted">
            iPhone tidak menampilkan tombol <em>Install</em> otomatis seperti Android. Ikuti 3 langkah singkat ini untuk memasang GajianFlow ke Layar Utama:
          </div>
          ${onSafari ? '' : `
            <div class="surface-subtle text-xs" style="padding:10px 12px; border-color:var(--warning); background:var(--warning-soft);">
              <strong>Tips:</strong> Kamu sedang tidak membuka lewat Safari. Untuk hasil terbaik di iPhone, buka link ini di <strong>Safari</strong>, lalu ikuti langkah di bawah (atau ketuk ikon Bagikan di kanan atas address bar).
            </div>
          `}
          <ol class="text-xs stack-xs" style="padding-left:18px; margin:0; line-height:1.55;">
            <li>Ketuk ikon <strong>Bagikan (Share)</strong> — kotak dengan panah ke atas <strong>↑</strong> di bagian bawah layar Safari.</li>
            <li>Gulir ke bawah lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.</li>
            <li>Ketuk <strong>Tambah (Add)</strong> di pojok kanan atas. Ikon <strong>GajianFlow</strong> akan muncul di Layar Utama dan berjalan layar penuh.</li>
          </ol>
          <div class="row" style="justify-content:flex-end;">
            <button type="button" id="modal-cancel" class="btn btn-primary btn-sm">Mengerti</button>
          </div>
        </div>
      `);
      document.getElementById('modal-close-x')?.addEventListener('click', closeModal);
      document.getElementById('modal-cancel')?.addEventListener('click', closeModal);
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      document.getElementById('pwa-install-banner')?.classList.remove('hidden');
      document.getElementById('btn-install-header')?.classList.remove('hidden');
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      document.getElementById('pwa-install-banner')?.classList.add('hidden');
      document.getElementById('btn-install-header')?.classList.add('hidden');
      showToast('GajianFlow berhasil dipasang di perangkat Anda!');
    });

    // iOS doesn't support beforeinstallprompt — show manual Install button & banner
    if (isIOSDevice() && !isRunningStandalone()) {
      const descEl = document.getElementById('pwa-install-banner-desc');
      const trigBtn = document.getElementById('btn-trigger-install');
      if (descEl) descEl.textContent = 'Di iPhone: ketuk ikon Bagikan (Share) → Tambah ke Layar Utama.';
      if (trigBtn) trigBtn.textContent = 'Cara Pasang';
      document.getElementById('btn-install-header')?.classList.remove('hidden');
      try {
        if (localStorage.getItem(IOS_INSTALL_DISMISS_KEY) !== '1') {
          document.getElementById('pwa-install-banner')?.classList.remove('hidden');
        }
      } catch (e) {
        document.getElementById('pwa-install-banner')?.classList.remove('hidden');
      }
    }

    async function triggerInstall() {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const { outcome } = await deferredInstallPrompt.userChoice;
        if (outcome === 'accepted') {
          document.getElementById('pwa-install-banner')?.classList.add('hidden');
          document.getElementById('btn-install-header')?.classList.add('hidden');
        }
        deferredInstallPrompt = null;
        return;
      }
      if (isIOSDevice() && !isRunningStandalone()) {
        openIOSInstallModal();
      }
    }

    document.getElementById('btn-trigger-install')?.addEventListener('click', triggerInstall);
    document.getElementById('btn-install-header')?.addEventListener('click', triggerInstall);
    document.getElementById('btn-dismiss-install')?.addEventListener('click', () => {
      document.getElementById('pwa-install-banner')?.classList.add('hidden');
      if (isIOSDevice()) {
        try { localStorage.setItem(IOS_INSTALL_DISMISS_KEY, '1'); } catch (e) {}
      }
    });

    window.addEventListener('online', () => {
      updateOnlineBadge();
      if (currentUser && fbDb && syncConfig.autoSync !== false) smartSyncWithCloud(true);
    });
    window.addEventListener('offline', () => {
      updateOnlineBadge();
      showToast('Mode offline aktif — perubahan disimpan lokal.', 'warning');
    });
    updateOnlineBadge();
  }

  // =========================================================================
  // 6. MYBCA MUTASI PARSER (MOBILE OCR / WEB TABLE / KLIKBCA CSV / E-STATEMENT)
  // =========================================================================
  const ID_MONTH_MAP = {
    jan: 1, januari: 1, january: 1,
    feb: 2, februari: 2, february: 2,
    mar: 3, maret: 3, march: 3,
    apr: 4, april: 4,
    mei: 5, may: 5,
    jun: 6, juni: 6, june: 6,
    jul: 7, juli: 7, july: 7,
    agu: 8, ags: 8, agustus: 8, aug: 8, august: 8,
    sep: 9, sept: 9, september: 9,
    okt: 10, oktober: 10, oct: 10, october: 10,
    nov: 11, november: 11,
    des: 12, desember: 12, dec: 12, december: 12
  };

  function parseBCAAmount(str) {
    if (str == null) return NaN;
    let s = String(str).trim()
      .replace(/^(rp\.?|idr)\s*/i, '')
      .replace(/\s*(db|cr)$/i, '')
      .replace(/^[+-]\s*/, '')
      .replace(/\s+/g, '');
    if (!s) return NaN;

    if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) return Math.round(parseFloat(s.replace(/,/g, '')));
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) return Math.round(parseFloat(s.replace(/\./g, '').replace(',', '.')));
    if (s.includes(',') && !s.includes('.')) {
      const parts = s.split(',');
      if (parts.length === 2 && parts[1].length <= 2) return Math.round(parseFloat(s.replace(',', '.')));
      return Math.round(parseFloat(s.replace(/,/g, '')));
    }
    if (s.includes('.') && !s.includes(',')) {
      const parts = s.split('.');
      if (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3) return Math.round(parseFloat(s.replace(/\./g, '')));
      return Math.round(parseFloat(s));
    }
    const cleaned = s.replace(/[^0-9.]/g, '');
    return cleaned ? Math.round(parseFloat(cleaned)) : NaN;
  }

  function parseBCADate(token, fallbackYear) {
    if (!token) return null;
    let t = String(token).trim().replace(/^'+/, '').trim();
    if (!t) return null;
    if (/^(pend|hari ini|today)$/i.test(t)) return todayISO();
    if (/^(kemarin|yesterday)$/i.test(t)) return addDays(todayISO(), -1);

    let m = t.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (m) return toISO(Number(m[1]), Number(m[2]), Number(m[3]));

    m = t.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
    if (m) {
      let yr = Number(m[3]);
      if (yr < 100) yr += 2000;
      return toISO(yr, Number(m[2]), Number(m[1]));
    }

    m = t.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (m) {
      const day = Number(m[1]), month = Number(m[2]);
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) return toISO(fallbackYear, month, day);
    }

    // "16 Des 2026" or "16 Desember 2026" or "16 Des"
    m = t.match(/^(?:[A-Za-z]+,\s*)?(\d{1,2})\s+([A-Za-z]+)(?:\s+(\d{2,4}))?$/);
    if (m) {
      const mon = ID_MONTH_MAP[m[2].toLowerCase()];
      if (mon) {
        let yr = m[3] ? Number(m[3]) : fallbackYear;
        if (yr < 100) yr += 2000;
        return toISO(yr, mon, Number(m[1]));
      }
    }
    return null;
  }

  function inferTypeFromBCADesc(desc, explicitMarker, signChar) {
    const marker = (explicitMarker || '').trim().toUpperCase();
    if (marker === 'DB' || marker === 'D' || marker === 'DEBET' || marker === 'DEBIT' || signChar === '-') return 'expense';
    if (marker === 'CR' || marker === 'C' || marker === 'KREDIT' || marker === 'CREDIT' || signChar === '+') return 'income';
    const upper = (desc || '').toUpperCase();
    if (/\bCR\b|E-BANKING CR|BI-FAST CR|SWITCHING CR|TRANSFER MASUK|DANA MASUK|SETORAN|BUNGA\b|KR OTOMATIS|PAYROLL|GAJI|CASHBACK|REFUND/.test(upper)) return 'income';
    if (/\bDB\b|E-BANKING DB|BI-FAST DB|SWITCHING DB|TRANSFER KELUAR|DEBIT|TARIKAN|QRIS|BIAYA ADM|PAJAK BUNGA|PEMBAYARAN|FLAZZ|KARTU DEBIT|VIRTUAL ACCOUNT/.test(upper)) return 'expense';
    return 'expense';
  }

  function extractEmbeddedBCADate(text, fallbackYear) {
    const s = String(text || '');
    // BCA QRIS format: "TGL: 1221 QR ..." -> MMDD (12=month, 21=day)
    let m = s.match(/\b(?:TGL|TANGGAL)\s*[:.]?\s*(\d{2})(\d{2})\b/i);
    if (m) {
      let a = Number(m[1]), b = Number(m[2]);
      let mon = a, day = b;
      if (a > 12 && b >= 1 && b <= 12) { day = a; mon = b; }
      if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
        return { iso: toISO(fallbackYear, mon, day), hadExplicitYear: false };
      }
    }
    // BCA FTFVA / FTSCY / transfer format: "2112/FTFVA/..." -> DDMM (21=day, 12=month)
    m = s.match(/(?:^|\s)(\d{2})(\d{2})\/(?:FTFVA|FTSCY|FT|TRSF|QR|BI|SW|VA)/i);
    if (m) {
      let a = Number(m[1]), b = Number(m[2]);
      let day = a, mon = b;
      if (b > 12 && a >= 1 && a <= 12) { mon = a; day = b; }
      if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
        return { iso: toISO(fallbackYear, mon, day), hadExplicitYear: false };
      }
    }
    // Explicit DD/MM in text like "TGL: 21/12"
    m = s.match(/\b(?:TGL|TANGGAL)\s*[:.]?\s*(\d{1,2})\/(\d{1,2})\b/i);
    if (m) {
      const day = Number(m[1]), mon = Number(m[2]);
      if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
        return { iso: toISO(fallbackYear, mon, day), hadExplicitYear: false };
      }
    }
    return null;
  }

  function cleanBCADescription(raw) {
    let s = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!s) return s;

    // Special clean formatting for BCA Flazz Top Up ("TOPUPO85772777344 0145202104704356 ... FLAZZ BCA")
    if (/\b(?:TOP\s*UP|TOPUPO?\d+)\b.*\bFLAZZ\b/i.test(s) || /\bFLAZZ\s+BCA\b/i.test(s)) {
      return 'Top Up Flazz BCA';
    }

    // m-BCA BI-FAST transfer & admin fee (handles glued OCR like "KE147DARYANTI—-M- BCA BI-FASTDB", "PELITAM-BCA")
    const stripMBCATail = (t) => t
      .replace(/[—\-–\s]*M\s*[—\-–]?\s*BCA\b/gi, ' ')
      .replace(/\bBI-?FAST\s*(?:DB|CR)?\b/gi, ' ')
      .replace(/\b(?:DB|CR)\b/gi, ' ')
      .replace(/[—\-–]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    const biayaM = s.match(/^(?:\d{2}\/\d{2}\/\d{4}\s+)?BIAYA\s+TXN\s+KE\s*\d{2,4}\s*(.+)$/i);
    if (biayaM) {
      const target = stripMBCATail(biayaM[1]);
      if (target) return `Biaya Admin Transfer (${target})`;
    }
    const tfM = s.match(/^(?:\d{2}\/\d{2}\/\d{4}\s+)?TRANSFER\s+KE\s*\d{2,4}\s*(.+)$/i);
    if (tfM) {
      const target = stripMBCATail(tfM[1]);
      if (target) return `Transfer ke ${target}`;
    }

    // 1. Strip BCA transaction type labels (leading or trailing, including OCR typos like TRANSAKS! DEBIT)
    let cleaned = s
      .replace(/\b(TRSF E-BANKING (?:DB|CR)|BI-?FAST\s*(?:DB|CR)?|SWITCHING (?:DB|CR)|TRANSAKS[I!1]?\s*(?:DEBIT|KREDIT)|KARTU DEBIT|DB OTOMATIS|KR OTOMATIS|TRANSFER (?:DEBIT|KREDIT)|M\s*[—\-–]?\s*BCA)\b/gi, ' ')
      .replace(/\b(?:DEBIT|KREDIT)\b/gi, ' ')
      // 2. Strip myBCA & m-BCA QRIS headers (including OCR typos like TeL1223 aR O14, TGL:1224 = QR 915, (00000.00CHIKEN)
      .replace(/\b(?:TANGGAL|TGL|TEL)\s*[:;.]?\s*(?:\d{2,4}[\s=;:]*)?(?:QR|AR|QRIS)\s*[0-9O]*\s*(?:\(?\s*0{3,5}[.,]\d{2,3})?\s*/gi, ' ')
      .replace(/\b(?:QR|QRIS)\s+[0-9O]{2,4}\s*(?:\(?\s*0{3,5}[.,]\d{2,3})?\s*/gi, ' ')
      .replace(/\(?\b0{4,5}[.,]0{2,3}(?=\s+[A-Za-z]|[A-Za-z])/g, ' ')
      .replace(/\b(?:TANGGAL|TGL|TEL)\s*[:;.]?\s*\d{2}\/\d{2}\b/gi, ' ')
      // 3. Strip myBCA FTFVA / FTSCY / VA prefixes: "2112/FTFVA/WS95271 20500/", "2012/FTFVA/WS9527180777/"
      .replace(/\b\d{4}\/[A-Z0-9]+\/[A-Z0-9]+(?:\s+\d+)?\//gi, ' ')
      .replace(/\b\d{4}\/[A-Z0-9]+\/[A-Z0-9]+\b/gi, ' ')
      // 4. Strip TOPUP/VA reference blobs & long 6+ digit numeric IDs
      .replace(/\bTOPUPO?\d+\b/gi, 'Top Up')
      .replace(/(?:\s*-\s*)+\d{5,}\b/g, ' ')
      .replace(/\b\d{6,}\b/g, ' ')
      .replace(/\b\d{2}\/\d{2}(?:\/\d{4})?\b/g, ' ')
      .replace(/\b\d{1,3}(?:,\d{3})+\.\d{2}\b/g, ' ')
      .replace(/^[\s\-/:.,(]+|[\s\-/:]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    // 5. Collapse exact duplicated halves from OCR overlap (e.g., "Hi and Dry Hi and Dry" -> "Hi and Dry")
    const dupHalf = cleaned.match(/^(.{3,40}?)\s+\1$/i);
    if (dupHalf) cleaned = dupHalf[1].trim();

    return cleaned.length >= 2 ? cleaned : s;
  }

  function normalizeRuleText(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/\s*&\s*/g, ' and ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function applyDescriptionRules(desc, rawDesc = '') {
    const rules = (state && Array.isArray(state.descriptionRules)) ? state.descriptionRules : [];
    if (!rules.length) return desc;
    const hayDesc = normalizeRuleText(desc);
    const hayRaw = normalizeRuleText(rawDesc);
    const sorted = [...rules]
      .filter(r => r && r.match && r.label)
      .sort((a, b) => b.match.length - a.match.length);
    for (const r of sorted) {
      const needle = normalizeRuleText(r.match);
      if (needle && (hayDesc.includes(needle) || (hayRaw && hayRaw.includes(needle)))) {
        return r.label.trim();
      }
    }
    return desc;
  }

  function reapplyDescriptionRulesToTransactions() {
    let updated = 0;
    for (const t of (state.transactions || [])) {
      const next = applyDescriptionRules(t.description || '', t.rawDescription || '');
      if (next && next !== t.description) {
        if (!t.rawDescription) t.rawDescription = t.description;
        t.description = next;
        updated++;
      }
    }
    for (const r of (importStaging || [])) {
      const next = applyDescriptionRules(r.description || '', r.rawDescription || '');
      if (next && next !== r.description) {
        r.description = next;
        if (!r.categoryId) {
          const sugg = suggestCategory((r.rawDescription || '') + ' ' + next, r.type);
          if (sugg) { r.categoryId = sugg; r.suggestedCategoryId = sugg; r.autoCategorized = true; }
        }
        updated++;
      }
    }
    return updated;
  }

  function cleanupImportedMyBCADescriptions() {
    if (!state || !Array.isArray(state.transactions)) return false;
    let changed = false;
    const rawMessRegex = /(TOPUPO?\d+|FTFVA|FTSCY|TGL\s*:|TEL\s*\d+|QR\s+\d+|0{4,5}\.00|BIAYA\s+TXN\s+KE|TRANSFER\s+KE\s*\d+|TRANSAKS[I!1]?\s+(?:DEBIT|KREDIT)|BI-?FAST|\b\d{8,}\b)/i;
    for (const t of state.transactions) {
      let next = t.description || '';
      if (t.source === 'myBCA' && rawMessRegex.test(next)) {
        next = cleanBCADescription(next) || next;
      }
      next = applyDescriptionRules(next, t.rawDescription || t.description || '');
      if (next && next !== t.description) {
        if (!t.rawDescription) t.rawDescription = t.description;
        t.description = next;
        changed = true;
      }
    }
    return changed;
  }

  function getCategoryListForType(type) {
    if (type === 'income') return state.incomeCategories || [];
    if (type === 'savings') return state.savingsGoals || [];
    if (type === 'debt') return state.debts || [];
    return state.expenseCategories || [];
  }

  function nextTxType(type) {
    if (type === 'expense') return 'income';
    if (type === 'income') return 'savings';
    if (type === 'savings') return 'debt';
    if (type === 'debt') return (state.wallets && state.wallets.length >= 2) ? 'transfer' : 'expense';
    return 'expense';
  }

  function txTypeLabel(type) {
    if (type === 'income') return 'Pemasukan';
    if (type === 'savings') return 'Tabungan';
    if (type === 'debt') return 'Cicilan';
    if (type === 'transfer') return 'Transfer';
    return 'Pengeluaran';
  }

  function suggestCategory(desc, type) {
    const lower = (desc || '').toLowerCase();
    const list = getCategoryListForType(type);
    for (const cat of list) {
      if (cat.keywords && cat.keywords.length) {
        for (const kw of cat.keywords) {
          if (kw && lower.includes(kw.toLowerCase())) return cat.id;
        }
      }
      if (cat.name && cat.name.length >= 3 && lower.includes(cat.name.toLowerCase())) {
        return cat.id;
      }
    }
    return typeof matchUserCategoryForChat === 'function' ? matchUserCategoryForChat(desc, type) : null;
  }

  function makeFingerprint(date, type, amount, rawDesc) {
    const norm = String(rawDesc || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 48);
    return `${date}|${type}|${Math.round(amount)}|${norm}`;
  }

  function parseCSVLine(line, delimiter = ',') {
    const cells = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
        else { inQuotes = !inQuotes; }
      } else if (ch === delimiter && !inQuotes) {
        cells.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  }

  function parseMyBCAMutasi(rawText, defaultYear) {
    const lines = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    let detectedYear = defaultYear || new Date().getFullYear();
    let detectedPeriodText = '';
    let detectedFormat = 'Teks / Copy-Paste';
    let periodYearRange = null;

    for (let i = 0; i < Math.min(lines.length, 25); i++) {
      const l = lines[i];
      const ym = l.match(/periode\s*[:=,]?\s*(.+)/i);
      if (ym) {
        detectedPeriodText = ym[1].replace(/["']/g, '').trim();
        const allYears = [...detectedPeriodText.matchAll(/\b(20\d{2})\b/g)].map(m => Number(m[1]));
        if (allYears.length >= 2 && allYears[allYears.length - 1] === allYears[0] + 1) {
          detectedYear = allYears[0];
          periodYearRange = { startYear: allYears[0], endYear: allYears[allYears.length - 1] };
        } else if (allYears.length >= 1) {
          detectedYear = allYears[0];
        }
      }
    }

    function parseBCADateWithContext(token) {
      const raw = String(token || '').trim().replace(/^'+/, '').trim();
      const hadExplicitYear = /\b\d{4}\b/.test(raw) || /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(raw) || /^(hari ini|kemarin|today|yesterday)$/i.test(raw);
      let iso = parseBCADate(token, detectedYear);
      if (iso && !hadExplicitYear && periodYearRange) {
        const { m, d } = parseISO(iso);
        if (m <= 2) iso = toISO(periodYearRange.endYear, m, d);
      }
      return { iso, hadExplicitYear };
    }

    const results = [];
    const skipRowRegex = /^(saldo awal|saldo akhir|mutasi debet|mutasi debit|mutasi kredit|total|halaman|page|catatan|rekening tahapan|no\.?\s*rekening|nama\s*:|mata uang|kode mata uang|periode|cari transaksi|mutasi rekening|e-statement|filter)/i;

    // ---- STRATEGY A: CSV / TSV Table (KlikBCA CSV / myBCA Web copy-paste) ----
    const nonEmpty = lines.filter(l => l.trim().length > 0);
    const commaScore = nonEmpty.filter(l => l.includes(',')).length;
    const semiScore = nonEmpty.filter(l => l.includes(';')).length;
    const tabScore = nonEmpty.filter(l => l.includes('\t')).length;

    let delim = null;
    if (tabScore >= 2 && tabScore >= commaScore) delim = '\t';
    else if (semiScore >= 2 && semiScore > commaScore) delim = ';';
    else if (commaScore >= 2) delim = ',';

    if (delim) {
      let headerIdx = -1;
      let colMap = { date: 0, desc: 1, amount: 3, dc: -1 };
      for (let i = 0; i < Math.min(lines.length, 30); i++) {
        const cols = parseCSVLine(lines[i], delim).map(c => c.toLowerCase().replace(/['"]/g, '').trim());
        const hasDate = cols.some(c => c.includes('tanggal') || c === 'tgl' || c === 'date');
        const hasDesc = cols.some(c => c.includes('keterangan') || c.includes('deskripsi') || c.includes('description') || c.includes('berita'));
        const hasAmt = cols.some(c => c.includes('jumlah') || c.includes('mutasi') || c.includes('nominal') || c.includes('amount'));
        if (hasDate && (hasDesc || hasAmt)) {
          headerIdx = i;
          colMap.date = cols.findIndex(c => c.includes('tanggal') || c === 'tgl' || c === 'date');
          colMap.desc = cols.findIndex(c => c.includes('keterangan') || c.includes('deskripsi') || c.includes('description') || c.includes('berita'));
          colMap.amount = cols.findIndex(c => c.includes('jumlah') || c.includes('mutasi') || c.includes('nominal') || c.includes('amount'));
          colMap.dc = cols.findIndex(c => c === 'db/cr' || c === 'tipe' || c === 'type' || c === 'jenis');
          detectedFormat = delim === '\t' ? 'Tabel myBCA Web / Excel' : 'CSV KlikBCA / myBCA';
          break;
        }
      }

      const startIdx = headerIdx >= 0 ? headerIdx + 1 : 0;
      for (let i = startIdx; i < lines.length; i++) {
        const rawLine = lines[i].trim();
        if (!rawLine || skipRowRegex.test(rawLine.replace(/^["']+/, ''))) continue;
        const cols = parseCSVLine(rawLine, delim);
        if (cols.length < 3) continue;

        const parsedDate = parseBCADateWithContext(cols[colMap.date]);
        if (!parsedDate.iso) continue;

        const rawDesc = (cols[colMap.desc] || '').replace(/^'+/, '').trim();
        if (!rawDesc || skipRowRegex.test(rawDesc)) continue;

        let amtStr = colMap.amount >= 0 && cols[colMap.amount] ? cols[colMap.amount] : '';
        let dcStr = colMap.dc >= 0 && cols[colMap.dc] ? cols[colMap.dc] : '';
        if (!dcStr && colMap.amount >= 0 && cols[colMap.amount + 1] && /^(db|cr)$/i.test(cols[colMap.amount + 1].trim())) {
          dcStr = cols[colMap.amount + 1].trim();
        }
        const embeddedDC = amtStr.match(/\b(DB|CR)\b/i);
        if (embeddedDC && !dcStr) dcStr = embeddedDC[1];

        let amount = parseBCAAmount(amtStr);
        if (isNaN(amount) || amount <= 0) {
          for (let c = 2; c < cols.length; c++) {
            const cell = cols[c];
            if (/^\s*[']?\d{4}\s*$/.test(cell)) continue;
            const a = parseBCAAmount(cell);
            if (!isNaN(a) && a > 0) {
              amount = a;
              const m2 = cell.match(/\b(DB|CR)\b/i);
              if (m2 && !dcStr) dcStr = m2[1];
              if (!dcStr && cols[c + 1] && /^(db|cr)$/i.test(cols[c + 1].trim())) dcStr = cols[c + 1].trim();
              break;
            }
          }
        }
        if (isNaN(amount) || amount <= 0) continue;

        const signChar = amtStr.trim().startsWith('-') ? '-' : (amtStr.trim().startsWith('+') ? '+' : '');
        const type = inferTypeFromBCADesc(rawDesc, dcStr, signChar);
        results.push({ date: parsedDate.iso, hadExplicitYear: parsedDate.hadExplicitYear, rawDesc, amount, type });
      }
    }

    // ---- STRATEGY B: Grouped Date-Header / myBCA App HP / OCR Text ----
    // Handles both grouped date headers ("16 Des 2026"), stacked 3-line dates ("20\nDec\n2026"),
    // "PEND" rows with embedded dates ("2112/FTFVA/...", "TGL: 1221 QR ..."), and "IDR 51,750.00"
    if (results.length === 0) {
      const standaloneDateRegex = /^(?:(?:senin|selasa|rabu|kamis|jumat|sabtu|minggu|sen|sel|rab|kam|jum|sab|min),?\s*)?(?:\d{1,2}\s+(?:jan|feb|mar|apr|mei|may|jun|jul|agu|ags|aug|sep|sept|okt|oct|nov|des|dec)[a-z]*(?:\s+\d{2,4})?|\d{1,2}[-/]\d{1,2}(?:[-/]\d{2,4})?|hari ini|kemarin|today|yesterday)$/i;
      const standaloneAmtRegex = /^([+-])?\s*(?:Rp\.?\s*|IDR\s*)?(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{2}))\s*(DB|CR)?$/i;
      const monthOnlyRegex = /^(january|february|march|april|may|june|july|august|september|october|november|december|januari|februari|maret|mei|juni|juli|agustus|oktober|desember|jan|feb|mar|apr|jun|jul|agu|ags|aug|sep|sept|okt|oct|nov|des|dec)$/i;
      const myBCANoiseRegex = /^(account information|account no\.?|account transactions|card|pocket|search|pend|pending|transaksi|mutasi|^\d{3}\s*-\s*\d{3}\s*-\s*\d{4})$/i;

      const amtLineCount = nonEmpty.filter(l => standaloneAmtRegex.test(l.trim())).length;
      const dateHeaderCount = nonEmpty.filter(l => standaloneDateRegex.test(l.trim()) || /^pend$/i.test(l.trim())).length;
      const hasMyBCACues = /\b(IDR\s+\d|TRSF E-BANKING|TRANSAKSI DEBIT|TRANSAKSI KREDIT|BI-FAST|QRIS|FTFVA|FTSCY|TGL:\s*\d{4})\b/i.test(rawText);

      if (amtLineCount >= 1 && (dateHeaderCount >= 1 || hasMyBCACues)) {
        detectedFormat = 'Teks Aplikasi myBCA HP / OCR';
        let activeDate = null; // null means use embedded date or todayISO()
        let descBuffer = [];

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          if (!line || skipRowRegex.test(line)) continue;
          if (myBCANoiseRegex.test(line) || /^\d{3}\s*-\s*\d{3}\s*-\s*\d{4}$/.test(line)) {
            if (/^pend$/i.test(line)) activeDate = null;
            continue;
          }

          // Stacked 3-line date: "20" + "Dec" + "2026"
          if (/^\d{1,2}$/.test(line) && i + 1 < lines.length && monthOnlyRegex.test(lines[i + 1].trim())) {
            const dNum = Number(line);
            const monStr = lines[i + 1].trim();
            const yrLine = (i + 2 < lines.length && /^20\d{2}$/.test(lines[i + 2].trim())) ? lines[i + 2].trim() : '';
            const pd = parseBCADateWithContext(`${dNum} ${monStr}${yrLine ? ' ' + yrLine : ''}`);
            if (pd.iso) {
              activeDate = pd;
              i += yrLine ? 2 : 1;
              continue;
            }
          }

          // Standalone month header ("December") or standalone year ("2026")
          if (monthOnlyRegex.test(line) || /^20\d{2}$/.test(line)) {
            if (/^20\d{2}$/.test(line)) detectedYear = Number(line);
            continue;
          }

          if (standaloneDateRegex.test(line)) {
            const pd = parseBCADateWithContext(line);
            if (pd.iso) {
              activeDate = pd;
              descBuffer = [];
              continue;
            }
          }

          const am = line.match(standaloneAmtRegex);
          if (am) {
            const val = parseBCAAmount(am[2]);
            if (!isNaN(val) && val > 0 && descBuffer.length > 0) {
              const rawDesc = descBuffer.join(' ').replace(/\s+/g, ' ').trim();
              const type = inferTypeFromBCADesc(rawDesc, am[3] || '', am[1] || '');
              const embedded = extractEmbeddedBCADate(rawDesc, detectedYear);
              const chosenDate = activeDate || embedded || { iso: todayISO(), hadExplicitYear: true };
              results.push({
                date: chosenDate.iso,
                hadExplicitYear: chosenDate.hadExplicitYear,
                rawDesc,
                amount: val,
                type
              });
              descBuffer = [];
              continue;
            }
          }

          // Ignore standalone timestamps like "19:17" or "14:22 WIB"
          if (/^\d{1,2}:\d{2}(?::\d{2})?(?:\s*WIB|WITA|WIT)?$/i.test(line)) continue;
          descBuffer.push(line);
        }
      }
    }

    // ---- STRATEGY C: e-Statement PDF / Date-Prefixed Multi-Line Blocks ----
    if (results.length === 0) {
      detectedFormat = 'Teks e-Statement / myBCA';
      let currentBlock = null;
      const blocks = [];

      const lineStartsWithDate = (l) => (
        /^'?\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/.test(l) ||
        /^\d{4}-\d{2}-\d{2}\b/.test(l) ||
        /^\d{1,2}\s+(?:jan|feb|mar|apr|mei|may|jun|jul|agu|ags|aug|sep|okt|oct|nov|des|dec)[a-z]*(?:\s+\d{2,4})?\b/i.test(l)
      );

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || skipRowRegex.test(line)) continue;
        if (/^tanggal\s+keterangan/i.test(line)) continue;

        if (lineStartsWithDate(line)) {
          if (currentBlock) blocks.push(currentBlock);
          currentBlock = [line];
        } else if (currentBlock) {
          currentBlock.push(line);
        }
      }
      if (currentBlock) blocks.push(currentBlock);

      for (const block of blocks) {
        const full = block.join(' ').replace(/\s+/g, ' ').trim();
        const dm = full.match(/^('?\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-z]+(?:\s+\d{2,4})?)\s+(.+)$/);
        if (!dm) continue;
        const parsedDate = parseBCADateWithContext(dm[1]);
        if (!parsedDate.iso) continue;

        const rest = dm[2];
        const amtRegex = /([+-])?\s*(?:Rp\.?\s*|IDR\s*)?(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{2}))\s*(DB|CR)?/gi;
        const matches = [];
        let m;
        while ((m = amtRegex.exec(rest)) !== null) {
          const val = parseBCAAmount(m[2]);
          const hasDecorator = Boolean(m[1] || m[3] || /rp|idr/i.test(m[0]) || /[.,]\d{2}$/.test(m[2]) || /[.,]\d{3}/.test(m[2]));
          if (!isNaN(val) && val > 0 && hasDecorator) {
            matches.push({ full: m[0], sign: m[1] || '', rawNum: m[2], dc: m[3] || '', val, idx: m.index });
          }
        }
        if (matches.length === 0) continue;

        let picked = matches.find(x => x.dc || x.sign) || matches[0];
        let rawDesc = rest.slice(0, picked.idx).trim();
        if (rawDesc.length < 3) rawDesc = rest.replace(picked.full, '').trim();

        if (block.length > 1) {
          const extraLines = block.slice(1).filter(l => !/^([+-]?\s*(?:Rp\.?\s*|IDR\s*)?\d[\d.,]*\s*(?:DB|CR)?)$/i.test(l.trim()));
          if (extraLines.length) {
            const extraJoined = extraLines.join(' ').trim();
            if (extraJoined && !rawDesc.includes(extraJoined)) rawDesc = (rawDesc + ' ' + extraJoined).trim();
          }
        }
        rawDesc = rawDesc.replace(/\s+0\d{3}$/, '').trim();
        if (!rawDesc || skipRowRegex.test(rawDesc)) continue;

        let dcMarker = picked.dc;
        if (!dcMarker && !picked.sign && matches.length >= 2) {
          if (!/\bDB\b|DEBIT|TARIKAN|QRIS|BIAYA ADM|PAJAK/i.test(rawDesc)) dcMarker = 'CR';
        }
        const type = inferTypeFromBCADesc(rawDesc, dcMarker, picked.sign);
        results.push({ date: parsedDate.iso, hadExplicitYear: parsedDate.hadExplicitYear, rawDesc, amount: picked.val, type });
      }
    }

    if (!periodYearRange) {
      const hasDec = results.some(r => !r.hadExplicitYear && parseISO(r.date).m === 12);
      const hasJan = results.some(r => !r.hadExplicitYear && parseISO(r.date).m === 1);
      if (hasDec && hasJan) {
        results.forEach(r => {
          if (!r.hadExplicitYear) {
            const p = parseISO(r.date);
            if (p.m === 1) r.date = toISO(p.y + 1, p.m, p.d);
          }
        });
      }
    }

    return buildStagedRowsFromRaw(results, detectedFormat, detectedPeriodText, detectedYear);
  }

  function buildStagedRowsFromRaw(results, detectedFormat, detectedPeriodText = '', detectedYear = new Date().getFullYear()) {
    const existingFingerprints = new Set(
      state.transactions.map(t => t.fingerprint || makeFingerprint(t.date, t.type, t.amount, t.rawDescription || t.description))
    );
    const seenInBatch = new Set();

    const staged = [];
    results.forEach((r, idx) => {
      const cleanDesc = applyDescriptionRules(cleanBCADescription(r.rawDesc), r.rawDesc);
      const fp = makeFingerprint(r.date, r.type, r.amount, r.rawDesc);
      // Skip exact overlap across multiple scrolling screenshots in the same batch
      if (seenInBatch.has(fp)) return;
      seenInBatch.add(fp);

      const isDuplicate = existingFingerprints.has(fp);
      const suggestedCategoryId = suggestCategory(r.rawDesc + ' ' + cleanDesc, r.type);
      const cycle = findCycleForDate(r.date);
      staged.push({
        tempId: 'imp_' + idx + '_' + Math.random().toString(36).slice(2, 6),
        selected: !isDuplicate,
        isDuplicate,
        date: r.date,
        type: r.type,
        amount: r.amount,
        description: cleanDesc,
        rawDescription: r.rawDesc,
        categoryId: suggestedCategoryId || null,
        autoCategorized: Boolean(suggestedCategoryId),
        suggestedCategoryId,
        cycleKey: cycle.key,
        cycleLabel: cycle.label,
        fingerprint: fp
      });
    });

    return { rows: staged, format: detectedFormat, periodHint: detectedPeriodText, yearUsed: detectedYear };
  }

  // =========================================================================
  // 6A. IN-BROWSER myBCA SCREENSHOT (.JPG/.PNG) OCR ENGINE (TESSERACT.JS v5)
  // =========================================================================
  let ocrBusy = false;
  let ocrStatusText = '';
  let ocrProgressPct = 0;

  function ensureTesseractLoaded() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    return new Promise((resolve, reject) => {
      const existing = document.getElementById('tesseract-cdn-script');
      if (existing) {
        existing.addEventListener('load', () => resolve(window.Tesseract));
        existing.addEventListener('error', () => reject(new Error('Gagal memuat mesin OCR (cek koneksi internet).')));
        return;
      }
      const s = document.createElement('script');
      s.id = 'tesseract-cdn-script';
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      s.async = true;
      s.onload = () => window.Tesseract ? resolve(window.Tesseract) : reject(new Error('Mesin OCR tidak tersedia.'));
      s.onerror = () => reject(new Error('Gagal mengunduh mesin OCR. Pastikan perangkat terhubung internet saat pemindaian pertama.'));
      document.head.appendChild(s);
    });
  }

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`File gambar "${file.name}" tidak dapat dibaca.`)); };
      img.src = url;
    });
  }

  function sampleAmountColorType(origCtx, origW, origH, bbox, cropX, cropY, scale) {
    if (!origCtx || !bbox) return null;
    const sx = Math.max(0, Math.floor(cropX + bbox.x0 / scale));
    const sy = Math.max(0, Math.floor(cropY + bbox.y0 / scale));
    const sw = Math.max(1, Math.min(origW - sx, Math.ceil((bbox.x1 - bbox.x0) / scale)));
    const sh = Math.max(1, Math.min(origH - sy, Math.ceil((bbox.y1 - bbox.y0) / scale)));
    const data = origCtx.getImageData(sx, sy, sw, sh).data;
    let redScore = 0, greenScore = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (r - g > 35 && r - b > 30 && r > 105) redScore++;
      if (g - r > 20 && g > 85 && g >= b) greenScore++;
    }
    if (greenScore >= 12 && greenScore > redScore * 1.4) return 'income';
    if (redScore >= 12 && redScore > greenScore * 1.4) return 'expense';
    return null;
  }

  function parseMyBCATwoColumnOCR(rightLines, leftWords, defaultYear, colorSampler = null) {
    const amtRegex = /^([+-])?\s*(?:IDR|Rp\.?)\s*(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{2}))\s*(DB|CR)?$/i;
    const monthMapRegex = /^(january|february|march|april|may|june|july|august|september|october|november|december|januari|februari|maret|mei|juni|juli|agustus|oktober|desember|jan|feb|mar|apr|jun|jul|agu|ags|aug|sep|sept|okt|oct|nov|des|dec)$/i;
    const headerNoiseRegex = /^(account|transactions|card|pocket|search|mutasi|filter|riwayat|\W+|.{1,3})$/i;

    // Detect any explicit 4-digit year in left column (e.g. 2026)
    let pageYear = defaultYear || new Date().getFullYear();
    for (const w of (leftWords || [])) {
      const t = (w.text || '').trim();
      if (/^20\d{2}$/.test(t)) { pageYear = Number(t); break; }
    }

    // Find all IDR amount lines in right column as exact transaction anchors
    const cleanLines = (rightLines || [])
      .map(l => ({ text: String(l.text || '').replace(/\s+/g, ' ').trim(), bbox: l.bbox || { x0: 0, y0: 0, x1: 0, y1: 0 } }))
      .filter(l => l.text.length > 0);

    const anchors = [];
    cleanLines.forEach((l, idx) => {
      const m = l.text.match(amtRegex);
      if (m) {
        const val = parseBCAAmount(m[2]);
        if (!isNaN(val) && val > 0) {
          anchors.push({ idx, line: l, sign: m[1] || '', rawAmt: m[2], dc: m[3] || '', amount: val });
        }
      }
    });

    if (anchors.length === 0) return [];

    const results = [];
    let prevAnchorIdx = -1;
    let prevAnchorY1 = 0;

    for (const anc of anchors) {
      const ancLineH = Math.max(16, (anc.line.bbox.y1 - anc.line.bbox.y0) || 32);
      const segLines = [];
      for (let i = prevAnchorIdx + 1; i < anc.idx; i++) {
        const txt = cleanLines[i].text;
        // Skip distant header/search-bar lines above the first transaction (myBCA rows sit within ~7.5 line-heights of their IDR anchor)
        if (prevAnchorIdx === -1) {
          if (anc.line.bbox.y0 - cleanLines[i].bbox.y1 > ancLineH * 7.5) continue;
          if (headerNoiseRegex.test(txt) || /transactions\s+card|card\s+pocket|account\s+info/i.test(txt)) continue;
        }
        if (/^[^a-zA-Z0-9]{1,4}$/.test(txt)) continue;
        segLines.push(txt);
      }

      const rawDesc = segLines.join(' ').replace(/\s+/g, ' ').trim();
      const bandTop = prevAnchorIdx === -1 ? Math.max(0, anc.line.bbox.y0 - 260) : prevAnchorY1;
      const bandBottom = anc.line.bbox.y1 + 28;

      // Gather left-column tokens vertically aligned with this transaction band
      const leftInBand = (leftWords || [])
        .map(w => ({ text: String(w.text || '').trim(), bbox: w.bbox || { y0: 0, y1: 0 } }))
        .filter(w => {
          if (!w.text) return false;
          const cy = (w.bbox.y0 + w.bbox.y1) / 2;
          return cy >= bandTop && cy <= bandBottom;
        })
        .sort((a, b) => a.bbox.y0 - b.bbox.y0);

      let dateInfo = null;
      const isPend = leftInBand.some(w => /^pend/i.test(w.text));
      if (!isPend && leftInBand.length > 0) {
        const dayTok = leftInBand.find(w => /^\d{1,2}$/.test(w.text) && Number(w.text) >= 1 && Number(w.text) <= 31);
        const monTok = leftInBand.find(w => monthMapRegex.test(w.text));
        const yrTok = leftInBand.find(w => /^20\d{2}$/.test(w.text));
        if (dayTok && monTok) {
          const yr = yrTok ? Number(yrTok.text) : pageYear;
          const iso = parseBCADate(`${dayTok.text} ${monTok.text} ${yr}`, yr);
          if (iso) dateInfo = { iso, hadExplicitYear: Boolean(yrTok) };
        }
      }

      // If PEND or left date not found, extract embedded BCA date ("TGL: 1221", "2112/FTFVA/...")
      if (!dateInfo) {
        dateInfo = extractEmbeddedBCADate(rawDesc, pageYear) || { iso: todayISO(), hadExplicitYear: true };
      }

      // Type: explicit text cue + RGB color verification on the IDR line
      let type = inferTypeFromBCADesc(rawDesc, anc.dc, anc.sign);
      const hasExplicitTextType = Boolean(anc.dc || anc.sign || /\b(DB|CR|DEBIT|KREDIT|CREDIT|DEBET)\b/i.test(rawDesc));
      if (colorSampler) {
        const colorType = colorSampler(anc.line.bbox);
        if (colorType && !hasExplicitTextType) type = colorType;
        else if (colorType === 'income' && !/\b(DB|DEBIT|DEBET)\b/i.test(rawDesc)) type = 'income';
      }

      if (rawDesc.length >= 2) {
        results.push({
          date: dateInfo.iso,
          hadExplicitYear: dateInfo.hadExplicitYear,
          rawDesc,
          amount: anc.amount,
          type
        });
      }

      prevAnchorIdx = anc.idx;
      prevAnchorY1 = anc.line.bbox.y1;
    }

    return results;
  }

  function buildPreprocessedCanvas(origCanvas, cropX, cropY, cropW, cropH, scale, mode, isDarkScreenshot) {
    const tmp = document.createElement('canvas');
    tmp.width = Math.max(1, Math.round(cropW * scale));
    tmp.height = Math.max(1, Math.round(cropH * scale));
    const ctx = tmp.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(origCanvas, cropX, cropY, cropW, cropH, 0, 0, tmp.width, tmp.height);

    const imgData = ctx.getImageData(0, 0, tmp.width, tmp.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i], g = d[i + 1], b = d[i + 2];
      if (isDarkScreenshot) { r = 255 - r; g = 255 - g; b = 255 - b; }
      const mn = Math.min(r, g, b);
      let v;
      if (mode === 'left') {
        // Stronger darkening for light-gray "20 / Dec / 2026" date stack
        v = mn > 205 ? 255 : Math.max(0, Math.round((mn - 70) * 1.8));
      } else {
        // min(R,G,B) makes red IDR, green IDR, and navy text all crisp black
        v = mn > 215 ? 255 : Math.max(0, Math.round((mn - 30) * 1.45));
      }
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    return tmp;
  }

  function parseMBCAScreenshotOCR(fullLines, fullWords, canvasW, defaultYear, colorSampler = null) {
    const lines = (fullLines || [])
      .map(l => ({ text: String(l.text || '').replace(/\s+/g, ' ').trim(), bbox: l.bbox || { x0: 0, y0: 0, x1: 0, y1: 0 } }))
      .filter(l => l.text.length > 0);
    if (!lines.length) return [];

    // Locate m-BCA row headers: "dd/mm/yyyy ... Rp. 25,000.00" or "Rp. 25,000.00"
    const amtRe = /Rp\.?\s*(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{2})?)/i;
    const dateRe = /(\d{2}\/\d{2}\/\d{4})/;
    const anchors = [];
    for (const l of lines) {
      const am = l.text.match(amtRe);
      if (!am) continue;
      // Ignore header summary lines ("Tanggal Inquiry", "Periode", "Hemat")
      if (/(?:periode|inquiry|rekening|jenis transaksi)/i.test(l.text)) continue;
      const val = parseBCAAmount(am[1]);
      if (isNaN(val) || val <= 0) continue;
      const dm = l.text.match(dateRe);
      anchors.push({
        y0: l.bbox.y0,
        y1: l.bbox.y1,
        bbox: l.bbox,
        amount: val,
        date: dm ? parseBCADate(dm[1], defaultYear) : null
      });
    }
    if (!anchors.length) return [];

    const words = (fullWords || [])
      .map(w => ({ text: String(w.text || '').trim(), bbox: w.bbox || { x0: 0, y0: 0, x1: 0, y1: 0 } }))
      .filter(w => w.text.length > 0);
    const splitX = canvasW * 0.68; // Left 0..68% = date + description; Right 68..100% = Rp. + DB/CR

    const results = [];
    let lastDate = null;

    for (let i = 0; i < anchors.length; i++) {
      const anc = anchors[i];
      const lineH = Math.max(18, (anc.y1 - anc.y0) || 28);
      const bandTop = anc.y0 + lineH * 0.35;
      const bandBottom = (i + 1 < anchors.length) ? (anchors[i + 1].y0 - lineH * 0.25) : (anc.y1 + lineH * 8.5);

      const leftWords = words.filter(w => w.bbox.y0 >= bandTop && w.bbox.y0 <= bandBottom && w.bbox.x0 < splitX);
      const rightWords = words.filter(w => w.bbox.y0 >= anc.y0 - 6 && w.bbox.y0 <= bandBottom && w.bbox.x0 >= splitX);

      // Reconstruct clean description from left-side words only (excludes DB/CR/pe/te/pai noise on the right)
      const descTokens = [];
      for (const w of leftWords) {
        if (/^(?:share|cari|mutasi|home|feed|plus|transaksi|akun)$/i.test(w.text)) continue;
        if (dateRe.test(w.text)) continue;
        descTokens.push(w.text);
      }
      const rawDesc = descTokens.join(' ').replace(/\s+/g, ' ').trim();
      if (!rawDesc) continue;

      let date = anc.date;
      if (!date) {
        // Check left words near anchor y0 in case date was on a slightly offset line
        const nearDateW = words.find(w => Math.abs(w.bbox.y0 - anc.y0) <= lineH * 0.9 && w.bbox.x0 < splitX && dateRe.test(w.text));
        if (nearDateW) date = parseBCADate(nearDateW.text.match(dateRe)[1], defaultYear);
      }
      if (!date) date = lastDate || todayISO();
      lastDate = date;

      // Determine DB (expense) vs CR (income): prefer RGB color on Rp. amount, fallback to CR/DB text
      let type = null;
      if (colorSampler) {
        type = colorSampler({
          x0: Math.max(anc.bbox.x0, splitX),
          y0: anc.bbox.y0,
          x1: anc.bbox.x1,
          y1: anc.bbox.y1
        });
      }
      if (!type) {
        const rightText = rightWords.map(w => w.text).join(' ');
        type = /\bCR\b/i.test(rightText) && !/\bDB\b/i.test(rightText) ? 'income' : 'expense';
      }

      results.push({ date, type, amount: anc.amount, rawDesc });
    }
    return results;
  }

  async function scanMyBCAScreenshots(files, defaultYear, onProgress) {
    const fileList = Array.from(files || []).filter(f => /^image\//i.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name));
    if (!fileList.length) throw new Error('Pilih minimal 1 file gambar screenshot (.JPG / .PNG).');

    onProgress('Memuat mesin OCR lokal (Tesseract.js)...', 8);
    const Tesseract = await ensureTesseractLoaded();

    onProgress('Menyiapkan model pembaca teks...', 18);
    const worker = await Tesseract.createWorker('eng', 1);

    const allRawResults = [];
    const fallbackTexts = [];

    try {
      for (let fIdx = 0; fIdx < fileList.length; fIdx++) {
        const file = fileList[fIdx];
        const basePct = 22 + Math.round((fIdx / fileList.length) * 72);
        onProgress(`Membaca gambar ${fIdx + 1}/${fileList.length}: ${file.name}...`, basePct);

        const img = await loadImageFromFile(file);
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;

        const origCanvas = document.createElement('canvas');
        origCanvas.width = w;
        origCanvas.height = h;
        const origCtx = origCanvas.getContext('2d', { willReadFrequently: true });
        origCtx.drawImage(img, 0, 0, w, h);

        // Detect light vs dark mode screenshot from center sample
        const centerData = origCtx.getImageData(Math.floor(w * 0.25), Math.floor(h * 0.45), Math.floor(w * 0.5), Math.floor(h * 0.3)).data;
        let lumSum = 0, lumCnt = 0;
        for (let i = 0; i < centerData.length; i += 16) {
          lumSum += (centerData[i] + centerData[i + 1] + centerData[i + 2]) / 3;
          lumCnt++;
        }
        const isDarkScreenshot = lumCnt > 0 && (lumSum / lumCnt) < 120;

        // Detect white (or dark) transaction body vertically, skipping myBCA/m-BCA dark-blue header & nav bar
        const fullData = origCtx.getImageData(0, 0, w, h).data;
        const isBgPixel = (r, g, b) => isDarkScreenshot
          ? (r < 42 && g < 48 && b < 58)
          : (r > 232 && g > 232 && b > 232);

        let yStart = 0;
        for (let y = Math.floor(h * 0.08); y < Math.floor(h * 0.62); y++) {
          let bgCnt = 0, tot = 0;
          for (let x = 0; x < w; x += 4) {
            const o = (y * w + x) * 4;
            if (isBgPixel(fullData[o], fullData[o + 1], fullData[o + 2])) bgCnt++;
            tot++;
          }
          if (tot > 0 && bgCnt / tot > 0.84) { yStart = y; break; }
        }

        let yEnd = h;
        for (let y = h - 1; y > Math.floor(h * 0.72); y--) {
          let bgCnt = 0, tot = 0;
          for (let x = 0; x < w; x += 4) {
            const o = (y * w + x) * 4;
            if (isBgPixel(fullData[o], fullData[o + 1], fullData[o + 2])) bgCnt++;
            tot++;
          }
          if (tot > 0 && bgCnt / tot > 0.84) { yEnd = y + 1; break; }
        }
        if (yEnd - yStart < h * 0.25) { yStart = 0; yEnd = h; }

        const bodyH = yEnd - yStart;
        const scale = w < 900 ? 2 : 1.5;

        // Pass 1: Right column (22%..99% width) with min-RGB darkening (myBCA Account Transactions)
        const rCropX = Math.floor(w * 0.22);
        const rCropW = Math.floor(w * 0.77);
        const rightCanvas = buildPreprocessedCanvas(origCanvas, rCropX, yStart, rCropW, bodyH, scale, 'right', isDarkScreenshot);

        onProgress(`Gambar ${fIdx + 1}/${fileList.length}: membaca nominal & keterangan...`, basePct + Math.round(25 / fileList.length));
        await worker.setParameters({ tessedit_pageseg_mode: '6' });
        const rightRes = await worker.recognize(rightCanvas);
        const rightText = rightRes?.data?.text || '';
        const looksLikeMBCA = !/\bIDR\b/i.test(rightText) && /\bRp\.?\s*\d/i.test(rightText);

        let parsedRows = [];
        if (!looksLikeMBCA) {
          // Pass 2: Left column (2%..23% width) for stacked dates ("20 / Dec / 2026") & "PEND"
          const lCropX = Math.floor(w * 0.02);
          const lCropW = Math.floor(w * 0.21);
          const leftCanvas = buildPreprocessedCanvas(origCanvas, lCropX, yStart, lCropW, bodyH, scale, 'left', isDarkScreenshot);

          onProgress(`Gambar ${fIdx + 1}/${fileList.length}: membaca tanggal & warna mutasi...`, basePct + Math.round(50 / fileList.length));
          await worker.setParameters({ tessedit_pageseg_mode: '11' });
          const leftRes = await worker.recognize(leftCanvas);

          parsedRows = parseMyBCATwoColumnOCR(
            rightRes?.data?.lines || [],
            leftRes?.data?.words || [],
            defaultYear,
            (bbox) => sampleAmountColorType(origCtx, w, h, bbox, rCropX, yStart, scale)
          );
        }

        if (parsedRows.length > 0) {
          allRawResults.push(...parsedRows);
        } else {
          // Full-width OCR for m-BCA (m-Info) or cropped screenshots
          onProgress(`Gambar ${fIdx + 1}/${fileList.length}: membaca format m-BCA...`, basePct + Math.round(50 / fileList.length));
          const fullCanvas = buildPreprocessedCanvas(origCanvas, 0, yStart, w, bodyH, scale, 'right', isDarkScreenshot);
          await worker.setParameters({ tessedit_pageseg_mode: '6' });
          const fullRes = await worker.recognize(fullCanvas);
          const mbcaRows = parseMBCAScreenshotOCR(
            fullRes?.data?.lines || [],
            fullRes?.data?.words || [],
            fullCanvas.width,
            defaultYear,
            (bbox) => sampleAmountColorType(origCtx, w, h, bbox, 0, yStart, scale)
          );
          if (mbcaRows.length > 0) {
            allRawResults.push(...mbcaRows);
          } else if (fullRes?.data?.text) {
            fallbackTexts.push(fullRes.data.text);
          }
        }
      }
    } finally {
      await worker.terminate();
    }

    onProgress('Menyusun daftar transaksi...', 96);

    if (allRawResults.length > 0) {
      return buildStagedRowsFromRaw(
        allRawResults,
        `Scan Screenshot myBCA (${fileList.length} gambar)`,
        '',
        defaultYear
      );
    }

    if (fallbackTexts.length > 0) {
      return parseMyBCAMutasi(fallbackTexts.join('\n'), defaultYear);
    }

    return { rows: [], format: 'Screenshot OCR', periodHint: '', yearUsed: defaultYear };
  }

  // =========================================================================
  // 6B. CROSS-CHECK ITEM TOKOPEDIA & SHOPEE (SCREENSHOT HP + COPY-PASTE PC)
  // =========================================================================
  function parseMarketplaceDateFromLine(line, fallbackYear = new Date().getFullYear()) {
    const s = String(line || '');
    // Tokopedia invoice format embeds exact YYYYMMDD: INV/20261220/MPL/...
    const inv = s.match(/INV\/(20\d{2})(\d{2})(\d{2})\b/i);
    if (inv) return toISO(Number(inv[1]), Number(inv[2]), Number(inv[3]));
    // Indonesian/English dates like "20 Des 2026" or "20 Dec 2026"
    const mMap = { jan:1, feb:2, mar:3, apr:4, mei:5, may:5, jun:6, jul:7, agu:8, ags:8, aug:8, sep:9, okt:10, oct:10, nov:11, des:12, dec:12 };
    const dm = s.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|mei|may|jun|jul|agu|ags|aug|sep|okt|oct|nov|des|dec)[a-z]*\s*(20\d{2})?\b/i);
    if (dm) {
      const m = mMap[dm[2].toLowerCase().slice(0, 3)];
      if (m) return toISO(dm[3] ? Number(dm[3]) : fallbackYear, m, Number(dm[1]));
    }
    const dmy = s.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/);
    if (dmy) return toISO(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]));
    return null;
  }

  function parseMarketplaceRp(text) {
    const m = String(text || '').match(/Rp\.?\s*([0-9][0-9.,]*)/i);
    if (!m) return NaN;
    const raw = m[1].replace(/,00$/, '').replace(/\.00$/, '').replace(/[.,]/g, '');
    const n = Number(raw);
    return (!isNaN(n) && n >= 100) ? n : NaN;
  }

  function trimProductTitle(title, maxLen = 58) {
    const s = String(title || '').replace(/\s+/g, ' ').trim();
    if (s.length <= maxLen) return s;
    const cut = s.slice(0, maxLen);
    const lastSp = cut.lastIndexOf(' ');
    return (lastSp > 24 ? cut.slice(0, lastSp) : cut).trim() + '…';
  }

  function cleanMarketplaceTitleLine(raw) {
    let s = String(raw || '').trim();
    // Strip leading OCR debris from product thumbnails on the left edge
    s = s.replace(/^[^a-zA-Z0-9\[]+/, '');
    s = s.replace(/^(?:[a-z0-9]{1,2}\s+|(?=[a-z]{4,}\s+[^a-zA-Z0-9\[]+\s+)[a-z]+\s+[^a-zA-Z0-9\[]+\s+)/, '');
    // Strip lowercase OCR bleed from thumbnail text right before an ALL-CAPS product title (e.g. "fessor KABEL BODY")
    s = s.replace(/^[a-z]{4,}\s+(?=[A-Z]{3,}\b)/, '');
    // Strip leading/trailing UI badges if OCR merged them onto the same line
    s = s.replace(/^(?:mall|star\+?|official store|power merchant)\s*[|·\-:]?\s*/i, '');
    s = s.replace(/\b(?:chat|kunjungi toko|selesai|sedang dikirim|tiba di tujuan|beli lagi|ulas|lihat detail|lihat semua)\b/gi, '');
    s = s.replace(/^[^a-zA-Z0-9\[]+/, '').replace(/\s+/g, ' ').trim();
    return s;
  }

  function parseMarketplaceOrdersText(rawText, fallbackYear = new Date().getFullYear()) {
    const lines = String(rawText || '')
      .replace(/\r/g, '\n')
      .split('\n')
      .map(l => l.replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    const fullLower = lines.join('\n').toLowerCase();
    const hasShopeeCues = /total\s+\d+\s*produk|total pesanan|pesanan saya|ajukan pengembalian|nilai pesanan sebelum|shopee/i.test(fullLower);
    const hasTokpedCues = /total belanja|jaminan tiba|hemat rp|ulas produ|tokopedia|inv\/20\d{6}/i.test(fullLower);
    const globalPlatform = hasShopeeCues && !hasTokpedCues ? 'Shopee' : (hasTokpedCues && !hasShopeeCues ? 'Tokopedia' : '');

    // Locate each order's Total anchor:
    // Tokopedia: "Total belanja" + next line "Rp24.466"
    // Shopee mobile: "Total 1 produk: Rp289.999", "Total 2 produk: Rp14.000"
    // Shopee web: "Total Pesanan: Rp128.500"
    const anchors = [];
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const prodCountM = l.match(/\btotal\s+(\d+)\s*(?:produk|barang|item)\s*:?/i);
      const isTotalAnchor = Boolean(prodCountM) ||
        /^(?:total\s+(?:belanja|pesanan|bayar|pembayaran|harga)\b|jumlah\s+bayar\b)/i.test(l) ||
        /total\s+(?:belanja|pesanan|bayar|pembayaran)\s*:?\s*rp/i.test(l);
      if (!isTotalAnchor) continue;

      let amt = parseMarketplaceRp(l);
      let consumedNext = false;
      if (isNaN(amt) && i + 1 < lines.length) {
        amt = parseMarketplaceRp(lines[i + 1]);
        if (!isNaN(amt)) consumedNext = true;
      }
      if (!isNaN(amt) && amt >= 100) {
        anchors.push({
          idx: i,
          endIdx: consumedNext ? i + 1 : i,
          amount: amt,
          totalQty: prodCountM ? Number(prodCountM[1]) : 1,
          isShopeeAnchor: Boolean(prodCountM) || /total\s+pesanan/i.test(l)
        });
      }
    }

    const noiseRe = /^(?:belanja\b|selesai\b|dibatalkan\b|dikirim\b|dikemas\b|sedang dikirim\b|menunggu\b|tiba di\s*tujuan\b|pesanan selesai\b|ulas\s+produ|beri penilaian|nilai\s+pesanan|nilai\b|dapatkan\s+\d+\s*koin|beli lagi|lihat detail|lihat semua|detail transaksi|hubungi penjual|chat(?:\s+sekarang)?|kunjungi toko|lacak\b|ajukan pengembalian|perpanjang garansi|rincian\b|variasi\s*:|warna\s*:|ukuran\s*:|catatan\s*:|total\s+|subtotal|ongkir|ongkos kirim|biaya\s+|diskon|voucher|jaminan tiba|dapat voucher|hemat\s+rp|\d[\d.,]*\s+dengan\b|mall\b|star\+?|power merchant|official store|pro\b|cod\b|bebas ongkir|gratis ongkir|semua status|semua produk|berlangsung|berhasil|tidak berhasil|cari transaksi|daftar transaksi|pesanan saya|home\s+feed|inv\/)/i;

    const orders = [];
    const seen = new Set();

    anchors.forEach((anc, aIdx) => {
      const prevEnd = aIdx > 0 ? anchors[aIdx - 1].endIdx + 1 : 0;
      const start = Math.max(prevEnd, anc.idx - 16);
      const block = lines.slice(start, anc.idx);
      const blockText = block.join('\n') + '\n' + lines[anc.idx];

      // Skip cancelled orders (ignore tab header "Dibatalkan" on Shopee top bar)
      if (block.some(bl => !/dikemas.*dikirim/i.test(bl) && /\b(?:dibatalkan|batal|gagal)\b/i.test(bl))) return;

      const platform = anc.isShopeeAnchor || /total\s+\d+\s*produk|total pesanan|variasi:|hubungi penjual|kunjungi toko|ajukan pengembalian|nilai pesanan/i.test(blockText)
        ? 'Shopee'
        : (/total belanja|inv\/|tokopedia|jaminan tiba|\b\d+\s*barang\b/i.test(blockText) ? 'Tokopedia' : (globalPlatform || 'Marketplace'));

      let date = null;
      let extraItems = anc.totalQty > 1 ? ` (+${anc.totalQty - 1} item)` : '';
      const titleCandidates = [];

      for (const bl of block) {
        // Ignore review deadline dates ("Nilai pesanan sebelum 16 Apr") & ETA ("Jaminan tiba 21 Des - 23 Des")
        const isMetaDateLine = /nilai\s+pesanan|jaminan\s+tiba|sebelum\s+\d{1,2}\s+[a-z]/i.test(bl);
        if (isMetaDateLine) continue;
        if (!date) {
          const d = parseMarketplaceDateFromLine(bl, fallbackYear);
          if (d) date = d;
        }
        const extraM = bl.match(/\+(\d+)\s*produk\s*lain/i);
        if (extraM) { extraItems = ` (+${extraM[1]} item)`; continue; }

        const blCore = bl.replace(/^[^a-zA-Z0-9\[]+/, '');
        if (noiseRe.test(blCore)) continue;
        // Skip header/nav rows, bare quantities ("1 barang", "ft 1 barang", "= 4 barang"), variation lines ("MCM 606BSBC x1"), and prices
        if (/dikemas.*dikirim|semua\s+status|cari\s+transaksi/i.test(bl)) continue;
        if (/^[^a-zA-Z]*\d+\s*(?:barang|produk|item)\b/i.test(bl)) continue;
        if (/^[a-z]{1,2}\s+\d+\s*(?:barang|produk|item)\b/i.test(bl)) continue;
        if (/\bx\s*\d+\s*$/i.test(bl)) continue;
        if (/^[^a-zA-Z]*rp\.?\s*[\d.,]+/i.test(bl)) continue;
        // Skip Shopee seller status rows ("Star Click Appliances Selesai", "powerpop Selesai")
        if (/\b(?:selesai|sedang dikirim|tiba di\s*tujuan|dikemas)\s*[\])|;:]*\s*$/i.test(bl)) continue;
        if (!isMetaDateLine && parseMarketplaceDateFromLine(bl, fallbackYear) && bl.length < 40) continue;

        const cleaned = cleanMarketplaceTitleLine(bl);
        if (cleaned.length >= 5 && /[a-zA-Z]{3,}/.test(cleaned)) {
          titleCandidates.push(cleaned);
        }
      }

      if (!titleCandidates.length) return;
      // Pick the strongest product title candidate (longest descriptive line)
      const bestTitle = [...titleCandidates].sort((a, b) => b.length - a.length)[0];
      if (!bestTitle) return;

      const title = trimProductTitle(bestTitle) + extraItems;
      const key = `${platform}|${date || ''}|${anc.amount}|${title.toLowerCase().slice(0, 20)}`;
      if (seen.has(key)) return;
      seen.add(key);

      orders.push({ platform, date, amount: anc.amount, title });
    });

    return orders;
  }

  async function scanMarketplaceScreenshots(files, defaultYear, onProgress) {
    const fileList = Array.from(files || []).filter(f => /^image\//i.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name));
    if (!fileList.length) throw new Error('Pilih minimal 1 file screenshot (.JPG / .PNG).');

    onProgress('Memuat mesin OCR lokal (Tesseract.js)...', 10);
    const Tesseract = await ensureTesseractLoaded();
    onProgress('Menyiapkan pembaca teks...', 20);
    const worker = await Tesseract.createWorker('eng', 1);
    const allOrders = [];
    const dedup = new Set();
    try {
      await worker.setParameters({ tessedit_pageseg_mode: '6' });
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        onProgress(`Membaca screenshot ${i + 1}/${fileList.length}: ${file.name}...`, 25 + Math.round((i / fileList.length) * 68));
        const img = await loadImageFromFile(file);
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const origCanvas = document.createElement('canvas');
        origCanvas.width = w;
        origCanvas.height = h;
        const ctx = origCanvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const sample = ctx.getImageData(Math.floor(w * 0.2), Math.floor(h * 0.4), Math.floor(w * 0.6), Math.floor(h * 0.25)).data;
        let lum = 0, cnt = 0;
        for (let p = 0; p < sample.length; p += 16) { lum += (sample[p] + sample[p + 1] + sample[p + 2]) / 3; cnt++; }
        const isDark = cnt > 0 && (lum / cnt) < 110;
        const scale = w < 900 ? 1.8 : 1.3;
        const pre = buildPreprocessedCanvas(origCanvas, 0, 0, w, h, scale, 'right', isDark);
        const res = await worker.recognize(pre);
        if (res?.data?.text) {
          const found = parseMarketplaceOrdersText(res.data.text, defaultYear);
          for (const ord of found) {
            const k = `${ord.platform}|${ord.date || ''}|${ord.amount}|${ord.title.toLowerCase().slice(0, 18)}`;
            if (!dedup.has(k)) { dedup.add(k); allOrders.push(ord); }
          }
        }
      }
    } finally {
      await worker.terminate();
    }
    onProgress('Mencocokkan item dengan mutasi...', 96);
    return allOrders;
  }

  function daysBetweenISO(a, b) {
    if (!a || !b) return 999;
    const pa = parseISO(a), pb = parseISO(b);
    const da = Date.UTC(pa.y, pa.m - 1, pa.d);
    const db = Date.UTC(pb.y, pb.m - 1, pb.d);
    return Math.round((da - db) / 86400000);
  }

  function matchMarketplaceOrdersToTransactions(orders) {
    const allExpenses = (state.transactions || []).filter(t => t.type === 'expense' && t.amount > 0);

    // Recognize direct marketplace + GoPay / ShopeePay / VA e-wallet payments
    const classifyTxChannel = (t) => {
      const hay = `${t.rawDescription || ''} ${t.description || ''}`.toLowerCase();
      if (/shopee|shopeepay|spay|airpay/i.test(hay)) return 'Shopee';
      if (/tokopedia|tokped|gopay|go-pay|gojek|dompet anak bangsa/i.test(hay)) return 'Tokopedia';
      if (/dana|ovo|va\b|ftfva|virtual account/i.test(hay)) return 'EWallet';
      return 'Other';
    };

    const isChannelCompatible = (ordPlat, txChan) => {
      if (txChan === 'EWallet') return true;
      if (ordPlat === 'Marketplace') return txChan !== 'Other';
      if (ordPlat === 'Tokopedia') return txChan === 'Tokopedia';
      if (ordPlat === 'Shopee') return txChan === 'Shopee';
      return false;
    };

    const isOddAmount = (n) => (n % 1000 !== 0); // e.g. Rp 172.035 or Rp 289.999 is a strong fingerprint even on generic VA/topup rows

    const usedTx = new Set();
    const usedOrd = new Set();
    const matches = [];

    // Phase 1: 1-to-1 exact amount match (preferred channel first, or odd exact amount fallback)
    const p1 = [];
    orders.forEach((ord, oIdx) => {
      allExpenses.forEach(tx => {
        if (tx.amount !== ord.amount) return;
        const chan = classifyTxChannel(tx);
        const compat = isChannelCompatible(ord.platform, chan);
        // Allow generic expense rows ONLY on exact odd-Rupiah amount (e.g. Rp 24.466) or exact date match
        const dDiff = ord.date ? Math.abs(daysBetweenISO(tx.date, ord.date)) : 1;
        if (dDiff > 4) return;
        if (!compat && !(isOddAmount(ord.amount) && dDiff <= 2)) return;
        const score = (compat ? 0 : 6) + dDiff;
        p1.push({ oIdx, tx, ord, feeDiff: 0, score });
      });
    });
    p1.sort((a, b) => a.score - b.score || b.tx.date.localeCompare(a.tx.date));
    for (const c of p1) {
      if (usedTx.has(c.tx.id) || usedOrd.has(c.oIdx)) continue;
      usedTx.add(c.tx.id);
      usedOrd.add(c.oIdx);
      const plat = c.ord.platform !== 'Marketplace' ? c.ord.platform : classifyTxChannel(c.tx);
      const desc = `${c.ord.title} (${plat})`;
      matches.push({
        txId: c.tx.id, txDate: c.tx.date, txAmount: c.tx.amount, oldDesc: c.tx.description,
        newDesc: desc, platform: plat, feeDiff: 0, invoiceCount: 1, selected: true,
        suggestedCatId: !c.tx.categoryId ? suggestCategory(c.ord.title + ' ' + plat, 'expense') : c.tx.categoryId
      });
    }

    // Phase 2: Combined multi-invoice checkout (2 to 4 remaining orders on same platform -> 1 myBCA payment)
    // Example: 2 Tokopedia invoices on 18 Des (Rp24.466 + Rp113.322) paid together as Rp137.788 (or +Rp1.000-3.000 admin)
    const remOrderIdxs = orders.map((_, i) => i).filter(i => !usedOrd.has(i));
    const remTxs = allExpenses.filter(t => !usedTx.has(t.id));
    const comboCandidates = [];

    const byPlatform = {};
    remOrderIdxs.forEach(idx => {
      const p = orders[idx].platform || 'Marketplace';
      if (!byPlatform[p]) byPlatform[p] = [];
      byPlatform[p].push(idx);
    });

    Object.entries(byPlatform).forEach(([plat, idxs]) => {
      if (idxs.length < 2) return;
      // Cap pool to 16 newest orders per platform so subset combinations stay instantaneous (<2ms)
      const pool = idxs.slice(0, 16);
      const subsets = [];
      const gen = (start, chosen, sum) => {
        if (chosen.length >= 2) subsets.push({ idxs: [...chosen], sum });
        if (chosen.length === 4) return;
        for (let i = start; i < pool.length; i++) {
          const nextOrd = orders[pool[i]];
          // Require dates within ±1 day of first dated order in the same combined checkout
          const datedFirst = chosen.map(k => orders[k].date).find(Boolean);
          if (datedFirst && nextOrd.date && Math.abs(daysBetweenISO(datedFirst, nextOrd.date)) > 1) continue;
          chosen.push(pool[i]);
          gen(i + 1, chosen, sum + nextOrd.amount);
          chosen.pop();
        }
      };
      gen(0, [], 0);

      for (const sub of subsets) {
        const subDate = sub.idxs.map(k => orders[k].date).find(Boolean) || null;
        for (const tx of remTxs) {
          const chan = classifyTxChannel(tx);
          const compat = isChannelCompatible(plat, chan);
          const diff = tx.amount - sub.sum; // positive when bank includes VA/service fee
          if (diff < -1000 || diff > 3500) continue;
          const dDiff = subDate ? Math.abs(daysBetweenISO(tx.date, subDate)) : 1;
          if (dDiff > 3) continue;
          if (!compat && !(diff === 0 && isOddAmount(sub.sum) && dDiff <= 2)) continue;
          const score = (diff === 0 ? 0 : 4 + Math.abs(diff) / 1000) + (compat ? 0 : 8) + dDiff + sub.idxs.length * 0.2;
          comboCandidates.push({ tx, plat, sub, feeDiff: diff, score });
        }
      }
    });

    comboCandidates.sort((a, b) => a.score - b.score || b.tx.date.localeCompare(a.tx.date));
    for (const c of comboCandidates) {
      if (usedTx.has(c.tx.id) || c.sub.idxs.some(i => usedOrd.has(i))) continue;
      usedTx.add(c.tx.id);
      c.sub.idxs.forEach(i => usedOrd.add(i));
      const titles = c.sub.idxs.map(i => trimProductTitle(orders[i].title, 28));
      const combinedTitle = titles.length <= 2
        ? titles.join(' + ')
        : `${titles[0]} + ${titles[1]} (+${titles.length - 2} lainnya)`;
      const desc = `${combinedTitle} (${c.plat})`;
      const allText = c.sub.idxs.map(i => orders[i].title).join(' ') + ' ' + c.plat;
      matches.push({
        txId: c.tx.id, txDate: c.tx.date, txAmount: c.tx.amount, oldDesc: c.tx.description,
        newDesc: desc, platform: c.plat, feeDiff: c.feeDiff, invoiceCount: c.sub.idxs.length, selected: true,
        suggestedCatId: !c.tx.categoryId ? suggestCategory(allText, 'expense') : c.tx.categoryId
      });
    }

    // Phase 3: 1-to-1 single invoice with VA/service admin fee tolerance (up to Rp 3.000)
    const p3 = [];
    orders.forEach((ord, oIdx) => {
      if (usedOrd.has(oIdx)) return;
      allExpenses.forEach(tx => {
        if (usedTx.has(tx.id)) return;
        const chan = classifyTxChannel(tx);
        if (!isChannelCompatible(ord.platform, chan)) return;
        const diff = tx.amount - ord.amount;
        if (diff === 0 || diff < -1000 || diff > 3000) return;
        const dDiff = ord.date ? Math.abs(daysBetweenISO(tx.date, ord.date)) : 1;
        if (dDiff > 2) return;
        p3.push({ oIdx, tx, ord, feeDiff: diff, score: dDiff * 2 + Math.abs(diff) / 1000 });
      });
    });
    p3.sort((a, b) => a.score - b.score || b.tx.date.localeCompare(a.tx.date));
    for (const c of p3) {
      if (usedTx.has(c.tx.id) || usedOrd.has(c.oIdx)) continue;
      usedTx.add(c.tx.id);
      usedOrd.add(c.oIdx);
      const plat = c.ord.platform !== 'Marketplace' ? c.ord.platform : classifyTxChannel(c.tx);
      const desc = `${c.ord.title} (${plat})`;
      matches.push({
        txId: c.tx.id, txDate: c.tx.date, txAmount: c.tx.amount, oldDesc: c.tx.description,
        newDesc: desc, platform: plat, feeDiff: c.feeDiff, invoiceCount: 1, selected: true,
        suggestedCatId: !c.tx.categoryId ? suggestCategory(c.ord.title + ' ' + plat, 'expense') : c.tx.categoryId
      });
    }

    const unmatchedOrders = orders.filter((_, i) => !usedOrd.has(i));
    return { matches, unmatchedOrders, unmatchedCount: unmatchedOrders.length, totalOrders: orders.length };
  }

  function generateSampleMyBCAMobileText() {
    const cycle = getCycleInfo(selectedCycle.year, selectedCycle.month);
    const d1 = formatDateID(cycle.start);
    const d2 = formatDateID(addDays(cycle.start, 2));
    const d3 = formatDateID(addDays(cycle.start, 4));
    return [
      d3,
      'QRIS',
      'KOPI KENANGAN SCBD',
      'IDR 38.000,00 DB',
      'TRSF E-BANKING DB',
      'TOKEN LISTRIK PLN',
      'IDR 300.000,00 DB',
      '',
      d2,
      'QRIS',
      'INDOMARET SUDIRMAN',
      'IDR 114.500,00 DB',
      'BI-FAST DB',
      'REKSADANA BIBIT',
      'IDR 1.500.000,00 DB',
      '',
      d1,
      'TRSF E-BANKING CR',
      'GAJI BULANAN PT NUSANTARA',
      'IDR 10.000.000,00 CR'
    ].join('\n');
  }

  // =========================================================================
  // 6B. OFFLINE INDONESIAN CHATBOT PARSER ("gajian 10juta", "beli kopi 50rb")
  // =========================================================================
  let chatHistory = []; // { role: 'user'|'bot', text: string, txIds?: string[], summaryHtml?: string }
  let lastQuickChatReply = null; // shown inline below home Quick Chat bar

  const CHAT_SYNONYM_GROUPS = [
    {
      catTokens: ['makan','minum','kopi','jajan','konsumsi','kuliner','harian','pokok','dapur','grocer','belanja bulanan'],
      textTokens: ['kopi','ngopi','starbucks','kenangan','fore','janji jiwa','makan','minum','nasi','bakmi','mie','ayam','soto','bakso','warteg','padang','gofood','grabfood','shopeefood','jajan','roti','snack','boba','teh','sarapan','lunch','dinner','indomaret','alfamart','alfamidi','superindo','buah','sayur','galon','air','qrrest','fmi']
    },
    {
      catTokens: ['transport','bensin','kendaraan','motor','mobil','ojol','komuter'],
      textTokens: ['bensin','pertalite','pertamax','pertamina','shell','spbu','gojek','grab','maxim','ojol','parkir','tol','flazz','emoney','e-money','mrt','krl','lrt','transjakarta','kereta','kai','servis','oli','cuci motor','cuci mobil','tambal ban']
    },
    {
      catTokens: ['tagihan','listrik','kos','kost','rumah','sewa','internet','rutin','cicilan','kpr','utang'],
      textTokens: ['pln','listrik','token','pdam','air','wifi','indihome','biznet','firstmedia','myrepublic','pulsa','kuota','paket data','telkomsel','xl','indosat','kos','kost','kontrakan','sewa','ipl','cicilan','kpr','netflix','spotify','youtube','icloud']
    },
    {
      catTokens: ['tabung','invest','simpan','dana darurat','darurat','emas','saham','reksadana','haji'],
      textTokens: ['nabung','tabung','tabungan','invest','investasi','bibit','ajaib','stockbit','bareksa','reksadana','deposito','emas','saham','rdn','sbn']
    },
    {
      catTokens: ['hiburan','gaya hidup','lifestyle','belanja','shopping','hobi','nongkrong'],
      textTokens: ['tokopedia','tokped','shopee','lazada','blibli','tiktok','bioskop','xxi','cgv','cinema','tix','nonton','gym','fitness','salon','barber','potong rambut','baju','sepatu','mall','game','steam']
    },
    {
      catTokens: ['kesehatan','sehat','obat','medis','dokter','asuransi','bpjs'],
      textTokens: ['obat','apotek','kimia farma','k24','dokter','klinik','rumah sakit','rs','halodoc','bpjs','asuransi','vitamin','cek lab']
    }
  ];

  function matchUserCategoryForChat(desc, type) {
    const lower = String(desc || '').toLowerCase();
    const list = getCategoryListForType(type);
    if (!list.length) return null;

    // 1. Exact keyword or full category name match
    for (const cat of list) {
      if (cat.name && cat.name.length >= 3 && lower.includes(cat.name.toLowerCase())) return cat.id;
      if (cat.keywords && cat.keywords.length) {
        for (const kw of cat.keywords) {
          if (kw && kw.length >= 2 && lower.includes(kw.toLowerCase())) return cat.id;
        }
      }
    }

    // 2. Meaningful token overlap with user's category names (e.g. "kucing" -> "Makanan kucing")
    const stopWords = new Set(['beli','bayar','buat','untuk','dari','dan','yang','uang','dana','biaya','lain','lainnya','bulanan','harian']);
    const descWords = lower.split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !stopWords.has(w));
    let bestCat = null, bestScore = 0;
    for (const cat of list) {
      const catWords = (cat.name || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !stopWords.has(w));
      let score = 0;
      for (const dw of descWords) {
        for (const cw of catWords) {
          if (dw === cw) score += 3;
          else if (dw.includes(cw) || cw.includes(dw)) score += 2;
        }
      }
      if (score > bestScore) { bestScore = score; bestCat = cat.id; }
    }
    if (bestCat && bestScore >= 2) return bestCat;
    if (type === 'debt' && list.length === 1) return list[0].id;

    // 3. Synonym fallback mapped strictly to user's existing categories (best-score match)
    if (type === 'expense') {
      const textMentionsPet = /(kucing|anjing|pet|hewan|peliharaan|whiskas|pasir)/i.test(lower);
      for (const grp of CHAT_SYNONYM_GROUPS) {
        const textHit = grp.textTokens.some(tk => new RegExp(`(?:^|[^a-z0-9])${tk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`, 'i').test(lower));
        if (!textHit) continue;
        let bestSynCat = null, bestSynScore = 0;
        for (const cat of list) {
          const nm = `${cat.name || ''} ${cat.group || ''}`.toLowerCase();
          // Don't route human food/coffee chats to pet categories like "Makanan kucing"
          if (!textMentionsPet && /(kucing|anjing|pet|hewan|peliharaan)/i.test(nm)) continue;
          let sc = 0;
          for (const ct of grp.catTokens) {
            if (nm.includes(ct)) sc += (lower.includes(ct) || (ct === 'kopi' && nm.includes('ngopi'))) ? 4 : 2;
          }
          if (sc > bestSynScore) { bestSynScore = sc; bestSynCat = cat; }
        }
        if (bestSynCat) return bestSynCat.id;
      }
    }

    // 4. Income fallback to first matching income category (e.g., Gaji Pokok)
    if (type === 'income') {
      if (/\b(gaji|gajian|payroll|salary)\b/i.test(lower)) {
        const g = list.find(c => /gaji/i.test(c.name));
        if (g) return g.id;
      }
      const other = list.find(c => /lain/i.test(c.name));
      return other ? other.id : list[0].id;
    }
    return null;
  }

  function parseIndonesianAmountFromSegment(text) {
    // Match patterns like: +10juta, 10jt, 50rb, 50 ribu, 50k, Rp 250.000, 250000, 1,25jt
    const re = /([+-])?\s*(?:rp\.?\s*|idr\s*)?(\d+(?:[.,]\d+)*)\s*(juta|jt|ribu|rb|k)\b|([+-])?\s*(?:rp\.?\s*|idr\s*)(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+)|([+-])?\b(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d{4,})\b/gi;
    let best = null;
    let m;
    while ((m = re.exec(text)) !== null) {
      let sign = '', val = NaN;
      if (m[2] && m[3]) {
        sign = m[1] || '';
        const unit = m[3].toLowerCase();
        const rawNum = m[2].replace(',', '.');
        // Handle e.g. 1.500rb vs 10jt
        const parts = m[2].split(/[.,]/);
        let base;
        if (parts.length === 2 && parts[1].length <= 2) {
          base = parseFloat(parts[0] + '.' + parts[1]);
        } else {
          base = parseFloat(m[2].replace(/[.,]/g, ''));
        }
        const mult = (unit === 'juta' || unit === 'jt') ? 1000000 : 1000;
        val = Math.round(base * mult);
      } else if (m[5]) {
        sign = m[4] || '';
        val = parseBCAAmount(m[5]);
      } else if (m[7]) {
        sign = m[6] || '';
        val = parseBCAAmount(m[7]);
      }
      if (!isNaN(val) && val > 0) {
        best = { amount: val, sign, rawMatch: m[0], index: m.index };
      }
    }
    return best;
  }

  function parseIndonesianChat(rawInput) {
    const trimmed = String(rawInput || '').trim();
    if (!trimmed) return { kind: 'empty', items: [] };

    const lowerAll = trimmed.toLowerCase();
    if (/^(saldo\s+dompet|cek\s+dompet|dompet|cek\s+saldo\s+dompet|daftar\s+dompet|saldo\s+rekening|cek\s+rekening)\??$/i.test(lowerAll)) {
      return { kind: 'wallets', queryWallet: null, items: [] };
    }
    const singleWalletSaldoMatch = lowerAll.match(/^(?:cek\s+)?saldo\s+(.+?)\??$/i);
    if (singleWalletSaldoMatch && !/^(budget|uang|tabungan|sisa)$/i.test(singleWalletSaldoMatch[1].trim())) {
      const mw = matchWalletFromPhrase(singleWalletSaldoMatch[1].trim());
      if (mw) return { kind: 'wallets', queryWallet: mw.id, items: [] };
    }
    if (/^(sisa|cek|budget|rekap|saldo|ringkasan|status|cek budget|sisa budget|sisa uang|laporan)\??$/i.test(lowerAll)) {
      return { kind: 'summary', items: [] };
    }
    if (/^(help|bantuan|cara|contoh|\?)$/i.test(lowerAll)) {
      return { kind: 'help', items: [] };
    }

    // Split multi-item input cleanly (without splitting decimal commas like "10juta")
    // Soft conjunctions ("dan", "sama", "plus", "&", "terus") only split if every sub-part has its own amount
    const hardSegments = trimmed
      .split(/\n+|;|,\s+(?![0-9])/i)
      .map(s => s.trim())
      .filter(Boolean);

    const segments = [];
    for (const hs of hardSegments) {
      const softParts = hs.split(/\s+(?:dan|sama|plus|terus|trs|&)\s+/i).map(s => s.trim()).filter(Boolean);
      if (softParts.length > 1 && softParts.every(p => parseIndonesianAmountFromSegment(p))) {
        segments.push(...softParts);
      } else {
        segments.push(hs);
      }
    }

    const activeCycle = selectedCycle ? getCycleInfo(selectedCycle.year, selectedCycle.month) : findCycleForDate(todayISO());
    const items = [];
    let inheritedDateISO = null;

    for (const seg of segments) {
      let work = seg;
      let dateISO = inheritedDateISO || todayISO();
      let explicitDateFound = false;

      // 1. Extract date tokens first so numbers in dates aren't misread as Rupiah!
      const dmyMatch = work.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/);
      if (dmyMatch) {
        const parsed = parseBCADate(dmyMatch[0], activeCycle.year);
        if (parsed) {
          dateISO = parsed;
          explicitDateFound = true;
          work = work.replace(dmyMatch[0], ' ');
        }
      } else if (/\bkemarin\s+lusa\b/i.test(work)) {
        dateISO = addDays(todayISO(), -2);
        explicitDateFound = true;
        work = work.replace(/\bkemarin\s+lusa\b/gi, ' ');
      } else if (/\b(kemarin|kmrn|kemaren)\b/i.test(work)) {
        dateISO = addDays(todayISO(), -1);
        explicitDateFound = true;
        work = work.replace(/\b(kemarin|kmrn|kemaren)\b/gi, ' ');
      } else if (/\bhari\s+ini\b/i.test(work)) {
        dateISO = todayISO();
        explicitDateFound = true;
        work = work.replace(/\bhari\s+ini\b/gi, ' ');
      } else {
        const daysAgo = work.match(/\b(\d{1,2})\s*hari\s*(?:yg\s*|yang\s*)?lalu\b/i);
        if (daysAgo) {
          dateISO = addDays(todayISO(), -Number(daysAgo[1]));
          explicitDateFound = true;
          work = work.replace(daysAgo[0], ' ');
        } else {
          const tglMatch = work.match(/\b(?:tgl|tanggal)\s*(\d{1,2})\b/i);
          if (tglMatch) {
            const dNum = Number(tglMatch[1]);
            if (dNum >= 1 && dNum <= 31) {
              const nowP = parseISO(todayISO());
              dateISO = toISO(nowP.y, nowP.m, dNum);
              explicitDateFound = true;
              work = work.replace(tglMatch[0], ' ');
            }
          }
        }
      }
      if (explicitDateFound) inheritedDateISO = dateISO;

      // Remove time tokens like 14:30
      work = work.replace(/\b\d{1,2}:\d{2}\b/g, ' ');

      // 2. Extract amount
      const amtInfo = parseIndonesianAmountFromSegment(work);
      if (!amtInfo) continue;

      // 3. Extract wallet / transfer hints from segment
      const workNoAmt = (work.slice(0, amtInfo.index) + ' ' + work.slice(amtInfo.index + amtInfo.rawMatch.length))
        .replace(/\b(sebesar|senilai|seharga|harga|nominal|rp\.?)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const walletHint = extractWalletHintsFromText(workNoAmt);
      const hasTransferCue = /\b(pindah|pindahin|mindahin|pindahkan|geser|alihkan|transfer|tf|kirim|top\s*up|topup|isi\s+saldo|isi\s+ulang|tarik\s+tunai|tarik\s+atm|ambil\s+cash|ambil\s+tunai)\b/i.test(seg)
        && !/\b(tf\s*masuk|transfer\s*masuk)\b/i.test(seg);

      // Detect transfer between wallets (even when destination wallet isn't matched yet so preview shows Transfer)
      const primaryW = getPrimaryWallet();
      let isTransfer = false;
      let fromWalletId = primaryW.id;
      let toWalletId = null;

      if (hasTransferCue && state.wallets.length >= 2) {
        isTransfer = true;
        if (walletHint.fromWallet && walletHint.toWallet && walletHint.fromWallet.id !== walletHint.toWallet.id) {
          fromWalletId = walletHint.fromWallet.id;
          toWalletId = walletHint.toWallet.id;
        } else if (walletHint.toWallet && walletHint.toWallet.id !== primaryW.id) {
          fromWalletId = primaryW.id;
          toWalletId = walletHint.toWallet.id;
        } else if (walletHint.fromWallet) {
          fromWalletId = walletHint.fromWallet.id;
          toWalletId = null;
        } else if (/\b(tarik\s+tunai|tarik\s+atm|ambil\s+cash|ambil\s+tunai)\b/i.test(seg)) {
          const cashW = state.wallets.find(w => w.type === 'cash' || /(cash|tunai)/i.test(w.name));
          if (cashW && cashW.id !== primaryW.id) {
            fromWalletId = primaryW.id;
            toWalletId = cashW.id;
          }
        }
      }

      if (isTransfer) {
        const desc = toWalletId
          ? `Transfer ${getWalletName(fromWalletId)} → ${getWalletName(toWalletId)}`
          : `Transfer dari ${getWalletName(fromWalletId)}`;
        items.push({ date: dateISO, type: 'transfer', amount: amtInfo.amount, description: desc, categoryId: null, fromWalletId, toWalletId, walletId: fromWalletId });
        continue;
      }

      // 4. Build clean description
      let desc = workNoAmt;
      if (walletHint.matchedText && walletHint.usedWallet) {
        desc = desc.replace(walletHint.matchedText, ' ');
      }
      desc = desc.replace(/^[\s\-:,]+|[\s\-:,]+$/g, '').replace(/\s+/g, ' ').trim();

      // 5. Infer income vs debt vs savings vs expense
      let type = 'expense';
      if (amtInfo.sign === '+') {
        type = 'income';
      } else if (amtInfo.sign === '-') {
        type = 'expense';
      } else {
        const hasDebtCue = /\b(cicilan|nyicil|angsuran|kpr|kpa|paylater|bayar\s+hutang|bayar\s+utang|pelunasan)\b/i.test(seg);
        const hasSavingsCue = /\b(nabung|menabung|tabung|tabungan|setor\s+tabungan|sisihkan|sisihin|saving|savings|dana\s+darurat|invest|investasi|reksadana|reksa\s+dana|bibit|ajaib|stockbit|deposito|beli\s+emas|tabung\s+emas)\b/i.test(seg);
        const hasIncomeCue = /\b(gaji|gajian|salary|payroll|bonus|thr|insentif|komisi|pemasukan|uang masuk|dana masuk|tf masuk|transfer masuk|terima|dapat|dapet|dpt|refund|cashback|reimburse|dividen|bunga|freelance|honor|fee|jual|jualan|untung|profit|pendapatan|dibayar|balikin|hadiah|angpao|masuk)\b/i.test(seg);
        const hasStrongExpenseCue = /\b(beli|bayar|jajan|makan|minum|ngopi|kopi|ongkir|parkir|bensin|tol|kos|kost|sewa|listrik|pln|belanja|topup|top up|keluar|pengeluaran|cicilan|tagihan|checkout)\b/i.test(seg);
        if (hasDebtCue && !hasIncomeCue) type = 'debt';
        else if (hasSavingsCue && !hasIncomeCue) type = 'savings';
        else if (hasIncomeCue && !hasStrongExpenseCue && !hasSavingsCue && !hasDebtCue) type = 'income';
      }

      const walletId = walletHint.usedWallet ? walletHint.usedWallet.id : primaryW.id;
      if (!desc) desc = type === 'income' ? 'Pemasukan' : (type === 'savings' ? 'Tabungan' : (type === 'debt' ? 'Cicilan' : 'Pengeluaran'));
      desc = desc.charAt(0).toUpperCase() + desc.slice(1);
      desc = applyDescriptionRules(desc, seg);

      const categoryId = matchUserCategoryForChat(desc + ' ' + seg, type);
      items.push({ date: dateISO, type, amount: amtInfo.amount, description: desc, categoryId, walletId });
    }

    if (items.length === 0) return { kind: 'unrecognized', items: [] };
    return { kind: 'transactions', items };
  }

  function processChatMessage(rawText, overrides = null) {
    const text = String(rawText || '').trim();
    if (!text) return null;

    chatHistory.push({ role: 'user', text });
    if (chatHistory.length > 30) chatHistory = chatHistory.slice(-30);

    const parsed = parseIndonesianChat(text);
    let botMsg = null;

    if (parsed.kind === 'wallets') {
      const wb = computeWalletBalances();
      const targetList = parsed.queryWallet ? wb.list.filter(w => w.id === parsed.queryWallet) : wb.list;
      botMsg = {
        role: 'bot',
        text: parsed.queryWallet
          ? `Saldo ${getWalletName(parsed.queryWallet)} saat ini:`
          : `Ringkasan saldo semua dompet & rekening:`,
        summaryHtml: `
          <div class="chat-tx-card text-xs tabular stack-xs">
            ${targetList.map(w => `
              <div class="row-between">
                <span class="muted">${esc(w.name)}${w.id === MAIN_WALLET_ID || w.isPrimary ? ' (Utama)' : ''}</span>
                <strong class="${w.balance < 0 ? 'text-error' : ''}">${formatRp(w.balance)}</strong>
              </div>
            `).join('')}
            ${!parsed.queryWallet ? `
              <div class="divider" style="margin:4px 0;"></div>
              <div class="row-between">
                <span class="font-bold">Total Saldo</span>
                <strong class="text-primary">${formatRp(wb.totalBalance)}</strong>
              </div>
            ` : ''}
          </div>
        `
      };
    } else if (parsed.kind === 'summary') {
      const cycle = getCycleInfo(selectedCycle.year, selectedCycle.month);
      const s = computeCycleSummary(cycle);
      botMsg = {
        role: 'bot',
        text: `Ringkasan ${cycle.label} (${formatDateID(cycle.start)} – ${formatDateID(cycle.end)}):`,
        summaryHtml: `
          <div class="chat-tx-card text-xs tabular">
            <div class="row-between"><span class="muted">Total Budget</span><strong>${formatRp(s.totalBudget)}</strong></div>
            <div class="row-between"><span class="muted">Realisasi Pengeluaran</span><strong>${formatRp(s.totalExpense)} (${s.budgetUsedPct.toFixed(1)}%)</strong></div>
            <div class="row-between"><span class="muted">Sisa Budget</span><strong class="${s.remainingBudget < 0 ? 'text-error' : 'text-success'}">${formatRp(s.remainingBudget)}</strong></div>
            <div class="row-between"><span class="muted">Pemasukan Tercatat</span><strong class="text-success">${formatRp(s.totalIncome)}</strong></div>
            <div class="row-between"><span class="muted">Tabungan (Achievement)</span><strong class="text-savings">${formatRp(s.totalSavings)}${s.savingsTarget > 0 ? ` / ${formatRp(s.savingsTarget)} (${Math.round(s.savingsPct)}%)` : ''}</strong></div>
            ${s.cycleStatus === 'active' ? `<div class="row-between"><span class="muted">Batas Aman Harian</span><strong>${formatRp(s.dailySafeSpend)}/hari (${s.daysRemaining} hr)</strong></div>` : ''}
          </div>
        `
      };
    } else if (parsed.kind === 'help') {
      botMsg = {
        role: 'bot',
        text: 'Ketik transaksi seperti chat biasa, langsung otomatis tercatat:',
        summaryHtml: `
          <div class="chat-tx-card text-xs muted stack-xs">
            <div>• <strong>gajian 10juta</strong> → Pemasukan Rp 10.000.000</div>
            <div>• <strong>beli kopi 50rb</strong> → Pengeluaran Rp 50.000</div>
            <div>• <strong>nabung 500rb</strong> → Tabungan (Achievement, bukan pengeluaran)</div>
            <div>• <strong>kemarin makanan kucing 125k</strong> → Tanggal kemarin, cocok kategori otomatis</div>
            <div>• <strong>kopi 35rb, bensin 50rb</strong> → Catat banyak transaksi sekaligus</div>
            <div>• <strong>kopi 35rb pakai gopay</strong> → Pengeluaran dari dompet tertentu</div>
            <div>• <strong>pindah 500rb dari rekening utama ke gopay</strong> → Transfer antar dompet</div>
            <div>• <strong>saldo dompet</strong> → Cek saldo semua rekening &amp; dompet</div>
            <div>• <strong>sisa budget</strong> → Cek sisa anggaran &amp; tabungan siklus ini</div>
          </div>
        `
      };
    } else if (parsed.kind === 'transactions') {
      const createdIds = [];
      let latestDate = null;
      for (const item of parsed.items) {
        const finalType = (overrides && overrides.type) ? overrides.type : item.type;
        let finalCatId = item.categoryId;
        if (overrides && overrides.categoryId !== undefined) {
          finalCatId = overrides.categoryId;
        } else if (finalType !== item.type) {
          finalCatId = matchUserCategoryForChat(item.description + ' ' + text, finalType);
        }
        const finalDate = (overrides && overrides.date) ? overrides.date : item.date;
        if (finalType === 'transfer') {
          ensureWallets();
          const finalFromId = (overrides && overrides.fromWalletId) ? overrides.fromWalletId : (item.fromWalletId || item.walletId || getPrimaryWallet().id);
          const finalToId = (overrides && overrides.toWalletId) ? overrides.toWalletId : item.toWalletId;
          if (!finalToId || finalFromId === finalToId) {
            botMsg = {
              role: 'bot',
              text: 'Dompet/kantong tujuan belum dipilih atau sama dengan dompet asal. Ketik mis. "pindah 50rb dari rekening utama ke kantong ..." atau tap pill Tujuan di atas bar chat.'
            };
            chatHistory.push(botMsg);
            lastQuickChatReply = { userText: text, botMsg };
            return botMsg;
          }
          const tfDesc = `Transfer ${getWalletName(finalFromId)} → ${getWalletName(finalToId)}`;
          const id = uid();
          state.transactions.push({
            id,
            date: finalDate,
            type: 'transfer',
            amount: item.amount,
            categoryId: null,
            fromWalletId: finalFromId,
            toWalletId: finalToId,
            walletId: finalFromId,
            description: tfDesc,
            rawDescription: text,
            source: 'chat',
            fingerprint: makeFingerprint(finalDate, 'transfer', item.amount, tfDesc)
          });
          createdIds.push(id);
        } else {
          const id = uid();
          state.transactions.push({
            id,
            date: finalDate,
            type: finalType,
            amount: item.amount,
            categoryId: finalCatId,
            walletId: item.walletId || getPrimaryWallet().id,
            description: item.description,
            rawDescription: text,
            source: 'chat',
            fingerprint: makeFingerprint(finalDate, finalType, item.amount, item.description)
          });
          createdIds.push(id);
        }
        if (!latestDate || finalDate > latestDate) latestDate = finalDate;
      }
      if (latestDate) {
        const txCycle = findCycleForDate(latestDate);
        selectedCycle = { year: txCycle.year, month: txCycle.month };
      }
      saveState();
      botMsg = {
        role: 'bot',
        text: createdIds.length === 1
          ? 'Tercatat! Bisa langsung ubah tipe/kategori atau batalkan di bawah jika perlu:'
          : `${createdIds.length} transaksi berhasil dicatat:`,
        txIds: createdIds
      };
    } else {
      botMsg = {
        role: 'bot',
        text: 'Nominalnya belum terbaca. Coba sertakan angka seperti "beli kopi 50rb", "nabung 500rb", "gajian 10juta", atau ketik "sisa budget".'
      };
    }

    chatHistory.push(botMsg);
    lastQuickChatReply = { userText: text, botMsg };
    return botMsg;
  }

  function renderChatTxCards(txIds) {
    if (!txIds || !txIds.length) return '';
    return txIds.map(id => {
      const tx = state.transactions.find(t => t.id === id);
      if (!tx) {
        return `<div class="chat-tx-card text-xs muted"><em>Transaksi ini sudah dibatalkan / dihapus.</em></div>`;
      }
      ensureWallets();
      if (tx.type === 'transfer') {
        return `
          <div class="chat-tx-card" data-chat-tx-id="${esc(tx.id)}">
            <div class="row-between">
              <div class="row-wrap" style="gap:6px;">
                <span class="badge badge-primary">Transfer</span>
                <span class="text-xs muted tabular">${formatDateID(tx.date)}</span>
              </div>
              <strong class="tabular text-sm">${formatRp(tx.amount)}</strong>
            </div>
            <div class="font-bold text-sm budget-cat-name">${esc(getWalletName(tx.fromWalletId))} → ${esc(getWalletName(tx.toWalletId))}</div>
            <div class="row-between" style="gap:6px;">
              <span class="text-xs muted">Saldo kedua dompet sudah diperbarui</span>
              <button type="button" class="btn btn-danger-ghost btn-sm chat-undo-tx" data-tx-id="${esc(tx.id)}">Batalkan</button>
            </div>
          </div>
        `;
      }
      const cats = getCategoryListForType(tx.type);
      const needsCat = !tx.categoryId;
      const badgeCls = tx.type === 'income' ? 'badge-success' : (tx.type === 'savings' ? 'badge-savings' : 'badge-error');
      const amtCls = tx.type === 'income' ? 'text-success' : (tx.type === 'savings' ? 'text-savings' : '');
      const amtPrefix = tx.type === 'income' ? '+' : (tx.type === 'savings' ? '↗ ' : '-');
      const curWalletId = tx.walletId || getPrimaryWallet().id;
      return `
        <div class="chat-tx-card" data-chat-tx-id="${esc(tx.id)}">
          <div class="row-between">
            <div class="row-wrap" style="gap:6px;">
              <button type="button" class="badge ${badgeCls} chat-flip-type" data-tx-id="${esc(tx.id)}" style="border:none; cursor:pointer;" title="Klik untuk tukar Pengeluaran / Pemasukan / Tabungan">
                ${txTypeLabel(tx.type)} ⇄
              </button>
              <span class="text-xs muted tabular">${formatDateID(tx.date)}</span>
            </div>
            <strong class="tabular text-sm ${amtCls}">
              ${amtPrefix}${formatRp(tx.amount)}
            </strong>
          </div>
          <div class="font-bold text-sm budget-cat-name">${esc(tx.description)}</div>
          <div class="row-wrap" style="gap:6px;">
            <select class="input input-sm chat-tx-cat" data-tx-id="${esc(tx.id)}" style="flex:1; min-width:120px; ${needsCat && tx.type !== 'savings' ? 'border-color:var(--warning);' : ''}">
              <option value="">${tx.type === 'savings' ? '-- Pilih Pos Tabungan --' : '-- Pilih Kategori --'}</option>
              ${cats.map(c => `<option value="${esc(c.id)}" ${tx.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
            <select class="input input-sm chat-tx-wallet" data-tx-id="${esc(tx.id)}" style="width:auto; max-width:150px;" aria-label="Dompet">
              ${state.wallets.map(w => `<option value="${esc(w.id)}" ${curWalletId === w.id ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-danger-ghost btn-sm chat-undo-tx" data-tx-id="${esc(tx.id)}">Batalkan</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function wireChatCards(container, onUpdate) {
    if (!container) return;
    container.querySelectorAll('.chat-tx-cat').forEach(sel => {
      sel.addEventListener('change', (e) => {
        const tx = state.transactions.find(t => t.id === sel.dataset.txId);
        if (!tx) return;
        tx.categoryId = e.target.value || null;
        saveState();
        showToast(tx.categoryId ? 'Kategori disimpan.' : 'Kategori dikosongkan.');
        onUpdate();
      });
    });
    container.querySelectorAll('.chat-tx-wallet').forEach(sel => {
      sel.addEventListener('change', (e) => {
        const tx = state.transactions.find(t => t.id === sel.dataset.txId);
        if (!tx) return;
        tx.walletId = e.target.value || getPrimaryWallet().id;
        saveState();
        showToast('Dompet diperbarui.');
        onUpdate();
      });
    });
    container.querySelectorAll('.chat-flip-type').forEach(btn => {
      btn.addEventListener('click', () => {
        const tx = state.transactions.find(t => t.id === btn.dataset.txId);
        if (!tx) return;
        tx.type = nextTxType(tx.type);
        tx.categoryId = matchUserCategoryForChat(tx.description, tx.type);
        saveState();
        showToast(`Diubah jadi ${txTypeLabel(tx.type)}.`);
        onUpdate();
      });
    });
    container.querySelectorAll('.chat-undo-tx').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.txId;
        state.transactions = state.transactions.filter(t => t.id !== id);
        saveState();
        showToast('Transaksi dibatalkan.');
        onUpdate();
      });
    });
  }

  // =========================================================================
  // 7. CYCLE METRICS & HELPERS
  // =========================================================================
  function getCycleBudgetData(cycleKey) {
    if (!state.cycleBudgets[cycleKey]) return { incomeTarget: 0, savingsTarget: 0, allocations: {}, savingsAllocations: {}, debtAllocations: {}, isEmpty: true };
    const b = state.cycleBudgets[cycleKey];
    const allocs = b.allocations || {};
    const savAllocs = b.savingsAllocations || {};
    const debtAllocs = b.debtAllocations || {};
    const total = Object.values(allocs).reduce((a, v) => a + (Number(v) || 0), 0);
    const totalSav = Object.values(savAllocs).reduce((a, v) => a + (Number(v) || 0), 0);
    const totalDebt = Object.values(debtAllocs).reduce((a, v) => a + (Number(v) || 0), 0);
    return {
      ...b,
      savingsTarget: Number(b.savingsTarget) || 0,
      savingsAllocations: savAllocs,
      debtAllocations: debtAllocs,
      isEmpty: total === 0 && totalSav === 0 && totalDebt === 0 && !(b.incomeTarget > 0) && !(b.savingsTarget > 0)
    };
  }

  function ensureCycleBudget(cycleKey) {
    if (!state.cycleBudgets[cycleKey]) {
      state.cycleBudgets[cycleKey] = { incomeTarget: 0, savingsTarget: 0, allocations: {}, savingsAllocations: {}, debtAllocations: {} };
    } else {
      if (!state.cycleBudgets[cycleKey].allocations) state.cycleBudgets[cycleKey].allocations = {};
      if (!state.cycleBudgets[cycleKey].savingsAllocations) state.cycleBudgets[cycleKey].savingsAllocations = {};
      if (!state.cycleBudgets[cycleKey].debtAllocations) state.cycleBudgets[cycleKey].debtAllocations = {};
      if (state.cycleBudgets[cycleKey].savingsTarget === undefined) state.cycleBudgets[cycleKey].savingsTarget = 0;
    }
    return state.cycleBudgets[cycleKey];
  }

  function getCycleTransactions(cycleInfo) {
    return state.transactions
      .filter(t => t.date >= cycleInfo.start && t.date <= cycleInfo.end)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }

  function getCategoryById(catId, type) {
    if (!catId) return null;
    const list = getCategoryListForType(type);
    return list.find(c => c.id === catId) || null;
  }

  function computeCycleSummary(cycleInfo) {
    const txs = getCycleTransactions(cycleInfo);
    const budgetObj = getCycleBudgetData(cycleInfo.key);
    const allocs = budgetObj.allocations || {};
    const savAllocs = budgetObj.savingsAllocations || {};
    const debtAllocs = budgetObj.debtAllocations || {};

    let totalBudget = 0;
    const spentByCat = {};
    for (const cat of state.expenseCategories) {
      const b = Number(allocs[cat.id]) || 0;
      totalBudget += b;
      spentByCat[cat.id] = 0;
    }

    const savingsGoals = state.savingsGoals || [];
    let goalsCycleTargetSum = 0;
    const savedByGoalCycle = {};
    for (const g of savingsGoals) {
      goalsCycleTargetSum += Number(savAllocs[g.id]) || 0;
      savedByGoalCycle[g.id] = 0;
    }

    const debts = state.debts || [];
    let debtTargetCycle = 0;
    const paidByDebtCycle = {};
    for (const d of debts) {
      const tCycle = debtAllocs[d.id] !== undefined ? Number(debtAllocs[d.id]) || 0 : Number(d.monthlyTarget) || 0;
      debtTargetCycle += tCycle;
      paidByDebtCycle[d.id] = 0;
    }

    let totalExpense = 0, totalIncome = 0, totalSavings = 0, totalDebtPaidCycle = 0;
    let uncatExpense = 0, uncatExpenseCount = 0, uncatIncomeCount = 0, uncatSavings = 0, uncatSavingsCount = 0, uncatDebt = 0, uncatDebtCount = 0;
    for (const t of txs) {
      if (t.type === 'transfer') continue;
      const amt = Number(t.amount) || 0;
      if (t.type === 'income') {
        totalIncome += amt;
        if (!t.categoryId) uncatIncomeCount++;
      } else if (t.type === 'savings') {
        totalSavings += amt;
        if (t.categoryId && savedByGoalCycle[t.categoryId] !== undefined) savedByGoalCycle[t.categoryId] += amt;
        else { uncatSavings += amt; uncatSavingsCount++; }
      } else if (t.type === 'debt') {
        totalDebtPaidCycle += amt;
        if (t.categoryId && paidByDebtCycle[t.categoryId] !== undefined) paidByDebtCycle[t.categoryId] += amt;
        else { uncatDebt += amt; uncatDebtCount++; }
      } else {
        totalExpense += amt;
        if (t.categoryId && spentByCat[t.categoryId] !== undefined) spentByCat[t.categoryId] += amt;
        else { uncatExpense += amt; uncatExpenseCount++; }
      }
    }

    // All-time savings accumulation per goal (and overall)
    const savedByGoalAllTime = {};
    let totalSavingsAllTime = 0;
    for (const g of savingsGoals) savedByGoalAllTime[g.id] = 0;
    const paidByDebtAllTime = {};
    let totalDebtPaidAllTime = 0;
    let uncatDebtAllTime = 0;
    for (const d of debts) paidByDebtAllTime[d.id] = 0;
    for (const t of state.transactions) {
      const amt = Number(t.amount) || 0;
      if (t.type === 'savings') {
        totalSavingsAllTime += amt;
        if (t.categoryId && savedByGoalAllTime[t.categoryId] !== undefined) {
          savedByGoalAllTime[t.categoryId] += amt;
        }
      } else if (t.type === 'debt') {
        totalDebtPaidAllTime += amt;
        if (t.categoryId && paidByDebtAllTime[t.categoryId] !== undefined) {
          paidByDebtAllTime[t.categoryId] += amt;
        } else {
          uncatDebtAllTime += amt;
        }
      }
    }
    if (debts.length === 1) {
      if (uncatDebt > 0) paidByDebtCycle[debts[0].id] = (paidByDebtCycle[debts[0].id] || 0) + uncatDebt;
      if (uncatDebtAllTime > 0) paidByDebtAllTime[debts[0].id] = (paidByDebtAllTime[debts[0].id] || 0) + uncatDebtAllTime;
    }

    // If per-goal targets are configured in this cycle, use their sum; otherwise fallback to cycle global savingsTarget
    const savingsTarget = goalsCycleTargetSum > 0 ? goalsCycleTargetSum : (Number(budgetObj.savingsTarget) || 0);
    const savingsRemaining = Math.max(0, savingsTarget - totalSavings);
    const savingsExcess = totalSavings > savingsTarget && savingsTarget > 0 ? totalSavings - savingsTarget : 0;
    const savingsPct = savingsTarget > 0 ? (totalSavings / savingsTarget) * 100 : (totalSavings > 0 ? 100 : 0);
    const savingsAchieved = savingsTarget > 0 && totalSavings >= savingsTarget;

    const savingsGoalRows = savingsGoals.map((g, idx) => {
      const targetCycle = Number(savAllocs[g.id]) || 0;
      const actualCycle = savedByGoalCycle[g.id] || 0;
      const pctCycle = targetCycle > 0 ? (actualCycle / targetCycle) * 100 : (actualCycle > 0 ? 100 : 0);
      const totalTarget = Number(g.totalTarget) || 0;
      const actualAllTime = savedByGoalAllTime[g.id] || 0;
      const pctAllTime = totalTarget > 0 ? (actualAllTime / totalTarget) * 100 : 0;
      return {
        ...g,
        color: CHART_COLORS[(g.colorIdx ?? idx) % CHART_COLORS.length],
        targetCycle,
        actualCycle,
        pctCycle,
        remainingCycle: Math.max(0, targetCycle - actualCycle),
        achievedCycle: targetCycle > 0 && actualCycle >= targetCycle,
        totalTarget,
        actualAllTime,
        pctAllTime
      };
    });

    const debtRows = debts.map((d, idx) => {
      const targetCycle = debtAllocs[d.id] !== undefined ? Number(debtAllocs[d.id]) || 0 : Number(d.monthlyTarget) || 0;
      const actualCycle = paidByDebtCycle[d.id] || 0;
      const pctCycle = targetCycle > 0 ? (actualCycle / targetCycle) * 100 : (actualCycle > 0 ? 100 : 0);
      const totalAmount = Number(d.totalAmount) || 0;
      const actualAllTime = paidByDebtAllTime[d.id] || 0;
      const remaining = Math.max(0, totalAmount - actualAllTime);
      const remainingCycle = Math.max(0, targetCycle - actualCycle);
      const pctAllTime = totalAmount > 0 ? Math.min(100, (actualAllTime / totalAmount) * 100) : 0;
      const remAllTimePct = totalAmount > 0 ? Math.max(0, Math.min(100, (remaining / totalAmount) * 100)) : 0;
      const remCyclePct = targetCycle > 0 ? Math.max(0, Math.min(100, (remainingCycle / targetCycle) * 100)) : 0;
      return {
        ...d,
        color: CHART_COLORS[(d.colorIdx ?? idx) % CHART_COLORS.length],
        targetCycle,
        actualCycle,
        pctCycle,
        remainingCycle,
        achievedCycle: targetCycle > 0 && actualCycle >= targetCycle,
        totalAmount,
        actualAllTime,
        remaining,
        pctAllTime,
        remAllTimePct,
        remCyclePct
      };
    });

    const totalDebt = debtRows.reduce((a, r) => a + r.totalAmount, 0);
    const totalDebtRemaining = totalDebt > 0 ? Math.max(0, totalDebt - totalDebtPaidAllTime) : 0;
    const debtCyclePct = debtTargetCycle > 0 ? (totalDebtPaidCycle / debtTargetCycle) * 100 : (totalDebtPaidCycle > 0 ? 100 : 0);
    const debtPayoffPct = totalDebt > 0 ? Math.min(100, ((totalDebt - totalDebtRemaining) / totalDebt) * 100) : (totalDebtPaidAllTime > 0 ? 100 : 0);
    const debtRemainingPct = totalDebt > 0
      ? Math.max(0, Math.min(100, (totalDebtRemaining / totalDebt) * 100))
      : (debtTargetCycle > 0 ? Math.max(0, Math.min(100, ((debtTargetCycle - totalDebtPaidCycle) / debtTargetCycle) * 100)) : 0);
    const debtAchieved = debtTargetCycle > 0 && totalDebtPaidCycle >= debtTargetCycle;

    const remainingBudget = totalBudget - totalExpense;
    const budgetUsedPct = totalBudget > 0 ? (totalExpense / totalBudget) * 100 : 0;

    const today = todayISO();
    let daysRemaining = 0, cycleStatus = 'active', pacePct = null;
    if (today < cycleInfo.start) {
      cycleStatus = 'upcoming';
      daysRemaining = cycleInfo.totalDays;
    } else if (today > cycleInfo.end) {
      cycleStatus = 'past';
      daysRemaining = 0;
    } else {
      cycleStatus = 'active';
      daysRemaining = diffDays(today, cycleInfo.end) + 1;
      const daysElapsed = Math.max(1, diffDays(cycleInfo.start, today) + 1);
      pacePct = cycleInfo.totalDays > 0 ? Math.min(100, Math.max(0, (daysElapsed / cycleInfo.totalDays) * 100)) : null;
    }

    const dailySafeSpend = daysRemaining > 0 && remainingBudget > 0 ? remainingBudget / daysRemaining : 0;

    const categoryRows = state.expenseCategories.map((cat, idx) => {
      const budget = Number(allocs[cat.id]) || 0;
      const actual = spentByCat[cat.id] || 0;
      const remaining = budget - actual;
      const pct = budget > 0 ? (actual / budget) * 100 : (actual > 0 ? 100 : 0);
      return {
        ...cat,
        color: CHART_COLORS[(cat.colorIdx ?? idx) % CHART_COLORS.length],
        budget, actual, remaining, pct
      };
    });

    return {
      txs, budgetObj, totalBudget, totalExpense, totalIncome,
      netCashflow: totalIncome - totalExpense,
      freeCashAfterSavings: totalIncome - totalExpense - totalSavings - totalDebtPaidCycle,
      remainingBudget, budgetUsedPct,
      totalSavings, totalSavingsAllTime, savingsTarget, savingsTargetFromGoals: goalsCycleTargetSum > 0,
      savingsRemaining, savingsExcess, savingsPct, savingsAchieved, savingsGoalRows,
      uncatSavings, uncatSavingsCount,
      totalDebt, totalDebtPaidCycle, totalDebtPaidAllTime, totalDebtRemaining,
      debtTargetCycle, debtCyclePct, debtPayoffPct, debtRemainingPct, debtAchieved, debtRows,
      uncatDebt, uncatDebtCount,
      uncatExpense, uncatExpenseCount, uncatIncomeCount,
      uncatTotalCount: uncatExpenseCount + uncatIncomeCount,
      daysRemaining, cycleStatus, pacePct, dailySafeSpend, categoryRows
    };
  }

  function renderSavingsBar(pct, opts = {}) {
    const large = !!opts.large;
    const anim = !!opts.animate;
    const fillPct = Math.min(100, Math.max(0, Number(pct) || 0));
    const pctNum = Math.round(Number(pct) || 0);
    return `
      <div class="pace-bar-row">
        <div class="pace-track ${large ? 'pace-track-lg' : ''}" role="progressbar" aria-valuenow="${Math.round(fillPct)}" aria-valuemin="0" aria-valuemax="100">
          <div class="pace-track-inner">
            <div class="savings-fill" ${anim ? `data-anim-bar="${fillPct.toFixed(1)}" style="width:0%;"` : `style="width:${fillPct.toFixed(1)}%;"`}></div>
          </div>
        </div>
        <span class="pace-pct tabular text-savings" ${anim ? `data-anim-pct="${pctNum}"` : ''}>${anim ? '0' : pctNum}%</span>
      </div>
    `;
  }

  function renderDebtBar(pct, opts = {}) {
    const large = !!opts.large;
    const anim = !!opts.animate;
    const fillPct = Math.min(100, Math.max(0, Number(pct) || 0));
    const pctNum = Math.round(Number(pct) || 0);
    return `
      <div class="pace-bar-row">
        <div class="pace-track ${large ? 'pace-track-lg' : ''}" role="progressbar" aria-valuenow="${Math.round(fillPct)}" aria-valuemin="0" aria-valuemax="100">
          <div class="pace-track-inner">
            <div class="debt-fill" ${anim ? `data-anim-bar="${fillPct.toFixed(1)}" style="width:0%;"` : `style="width:${fillPct.toFixed(1)}%;"`}></div>
          </div>
        </div>
        <span class="pace-pct tabular text-debt" ${anim ? `data-anim-pct="${pctNum}"` : ''}>${anim ? '0' : pctNum}%</span>
      </div>
    `;
  }

  function renderPaceBar(pctSpent, pacePct, opts = {}) {
    const large = !!opts.large;
    const anim = !!opts.animate;
    const isOver = opts.isOver !== undefined ? !!opts.isOver : pctSpent > 100;
    const fillPct = Math.min(100, Math.max(0, Number(pctSpent) || 0));
    const pctNum = Math.round(Number(pctSpent) || 0);
    const hasMarker = pacePct !== null && pacePct !== undefined && Number.isFinite(Number(pacePct));
    const markerLeft = hasMarker ? Math.min(99, Math.max(1, Number(pacePct))) : 0;
    const markerHtml = hasMarker
      ? `<span class="pace-marker" style="left:${markerLeft.toFixed(1)}%;" title="Laju waktu siklus (${Math.round(pacePct)}%)"></span>`
      : '';
    return `
      <div class="pace-bar-row">
        <div class="pace-track ${large ? 'pace-track-lg' : ''}" role="progressbar" aria-valuenow="${Math.round(fillPct)}" aria-valuemin="0" aria-valuemax="100">
          <div class="pace-track-inner">
            <div class="pace-fill ${isOver ? 'pace-fill-over' : ''}" ${anim ? `data-anim-bar="${fillPct.toFixed(1)}" style="width:0%;"` : `style="width:${fillPct.toFixed(1)}%;"`}></div>
          </div>
          ${markerHtml}
        </div>
        <span class="pace-pct tabular ${isOver ? 'text-error' : ''}" ${anim ? `data-anim-pct="${pctNum}"` : ''}>${anim ? '0' : pctNum}%</span>
      </div>
    `;
  }

  // =========================================================================
  // 7B. REPRESENTATIVE CATEGORY SVG ICONS (100% OFFLINE + AUTO-INFERENCE)
  // =========================================================================
  const CATEGORY_ICONS = {
    utensils: { label: 'Makan & Minum', tone: 'tone-peach', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>' },
    coffee: { label: 'Kopi & Jajan', tone: 'tone-peach', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></svg>' },
    home: { label: 'Rumah / Kos', tone: 'tone-honey', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>' },
    bolt: { label: 'Listrik & Tagihan', tone: 'tone-lavender', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>' },
    car: { label: 'Transport & Bensin', tone: 'tone-sky', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>' },
    bag: { label: 'Belanja', tone: 'tone-rose', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>' },
    paw: { label: 'Peliharaan', tone: 'tone-mint', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/></svg>' },
    heart: { label: 'Kesehatan', tone: 'tone-rose', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>' },
    piggy: { label: 'Tabungan & Investasi', tone: 'tone-mint', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z"/><path d="M2 9v1c0 1.1.9 2 2 2h1"/><path d="M16 11h.01"/></svg>' },
    users: { label: 'Keluarga & Sosial', tone: 'tone-indigo', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>' },
    film: { label: 'Hiburan & Hobi', tone: 'tone-indigo', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/></svg>' },
    repeat: { label: 'Langganan & Internet', tone: 'tone-pink', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>' },
    book: { label: 'Pendidikan & Buku', tone: 'tone-sky', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>' },
    credit: { label: 'Cicilan & Kredit', tone: 'tone-rose', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>' },
    gift: { label: 'Hadiah & Kado', tone: 'tone-pink', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>' },
    plane: { label: 'Liburan & Travel', tone: 'tone-sky', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>' },
    briefcase: { label: 'Kerja & Bisnis', tone: 'tone-slate', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>' },
    tag: { label: 'Lainnya', tone: 'tone-slate', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/></svg>' }
  };

  function inferCategoryIconKey(name, group = '') {
    const hay = `${name || ''} ${group || ''}`.toLowerCase();
    if (/(kucing|anjing|pet|hewan|peliharaan|whiskas|pasir)/.test(hay)) return 'paw';
    if (/(kopi|ngopi|cafe|kafe|coffee|boba|teh|starbucks|kenangan|fore)/.test(hay)) return 'coffee';
    if (/(makan|minum|kuliner|jajan|sarapan|warteg|resto|food|dapur|sembako|sayur|lauk|nasi)/.test(hay)) return 'utensils';
    if (/(kos|kost|kontrakan|rumah|sewa|apartemen|tempat tinggal|kpr|ipl)/.test(hay)) return 'home';
    if (/(listrik|pln|air|pdam|gas|token|tagihan|utilitas)/.test(hay)) return 'bolt';
    if (/(bensin|bbm|pertamina|parkir|tol|transport|ojol|gojek|grab|kereta|krl|mrt|bus|mobil|motor|servis)/.test(hay)) return 'car';
    if (/(belanja|grocer|mart|supermarket|baju|pakaian|sepatu|skincare|kosmetik|bulanan|shopping|tokped|shopee)/.test(hay)) return 'bag';
    if (/(sehat|kesehatan|obat|apotek|dokter|rumah sakit|bpjs|asuransi|proteksi|gym|olahraga|vitamin)/.test(hay)) return 'heart';
    if (/(tabung|nabung|tabungan|invest|reksadana|saham|emas|deposito|darurat|saving)/.test(hay)) return 'piggy';
    if (/(orang tua|ortu|ibu|bapak|keluarga|anak|istri|suami|sosial|sedekah|zakat|infaq|donasi|amal)/.test(hay)) return 'users';
    if (/(langganan|sub|netflix|spotify|youtube|icloud|wifi|internet|pulsa|kuota|paket data|indihome)/.test(hay)) return 'repeat';
    if (/(hiburan|nonton|bioskop|film|game|hobi|konser|hangout|nongkrong|healing)/.test(hay)) return 'film';
    if (/(belajar|kursus|sekolah|kuliah|buku|pendidikan|edukasi|les|spp)/.test(hay)) return 'book';
    if (/(cicilan|kredit|cc|kartu kredit|pinjam|hutang|utang|paylater|angsuran)/.test(hay)) return 'credit';
    if (/(hadiah|kado|traktir|kondangan|angpao|ultah)/.test(hay)) return 'gift';
    if (/(liburan|travel|tiket|pesawat|hotel|mudik|staycation|wisata)/.test(hay)) return 'plane';
    if (/(kerja|kantor|bisnis|usaha|laptop|gadget)/.test(hay)) return 'briefcase';
    if (/tagihan/.test(hay)) return 'bolt';
    if (/tabungan/.test(hay)) return 'piggy';
    if (/keluarga/.test(hay)) return 'users';
    if (/gaya hidup/.test(hay)) return 'film';
    if (/kebutuhan/.test(hay)) return 'bag';
    return 'tag';
  }

  function getCategoryIconDef(cat) {
    if (!cat) return CATEGORY_ICONS.tag;
    const key = (cat.icon && CATEGORY_ICONS[cat.icon]) ? cat.icon : inferCategoryIconKey(cat.name, cat.group);
    return CATEGORY_ICONS[key] || CATEGORY_ICONS.tag;
  }

  function renderCategoryIcon(cat, size = 'md') {
    const def = getCategoryIconDef(cat);
    const sz = size === 'sm' ? 'cat-icon-badge-sm' : '';
    return `<span class="cat-icon-badge ${sz} ${def.tone}" title="${esc(def.label)}" aria-hidden="true">${def.svg}</span>`;
  }

  function renderTxIcon(tx, cat) {
    if (tx.type === 'income') {
      return `<span class="cat-icon-badge cat-icon-badge-sm tone-mint" title="Pemasukan" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><line x1="17" y1="7" x2="7" y2="17"/><polyline points="17 17 7 17 7 7"/></svg></span>`;
    }
    if (tx.type === 'savings') {
      if (cat) return renderCategoryIcon(cat, 'sm');
      return `<span class="cat-icon-badge cat-icon-badge-sm tone-mint" title="Tabungan (Achievement)" aria-hidden="true">${CATEGORY_ICONS.piggy.svg}</span>`;
    }
    if (tx.type === 'debt') {
      if (cat) return renderCategoryIcon(cat, 'sm');
      return `<span class="cat-icon-badge cat-icon-badge-sm tone-rose" title="Hutang / Cicilan" aria-hidden="true">${CATEGORY_ICONS.credit.svg}</span>`;
    }
    if (cat) return renderCategoryIcon(cat, 'sm');
    return `<span class="cat-icon-badge cat-icon-badge-sm tone-honey" title="Belum dikategorikan" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></span>`;
  }

  function renderIconPicker(selectedKey, inputId) {
    const val = selectedKey && CATEGORY_ICONS[selectedKey] ? selectedKey : '';
    return `
      <input type="hidden" id="${esc(inputId)}" value="${esc(val)}" />
      <div class="icon-picker-grid" data-picker-for="${esc(inputId)}">
        <button type="button" class="icon-picker-btn ${val === '' ? 'active' : ''}" data-icon-val="" title="Deteksi otomatis dari nama kategori">Auto</button>
        ${Object.entries(CATEGORY_ICONS).map(([key, def]) => `
          <button type="button" class="icon-picker-btn ${val === key ? 'active' : ''}" data-icon-val="${key}" title="${esc(def.label)}" aria-label="${esc(def.label)}">
            ${def.svg}
          </button>
        `).join('')}
      </div>
    `;
  }

  function wireIconPicker(container, inputId) {
    const picker = (container || document).querySelector(`[data-picker-for="${inputId}"]`);
    const hidden = document.getElementById(inputId);
    if (!picker || !hidden) return;
    picker.querySelectorAll('.icon-picker-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        hidden.value = btn.dataset.iconVal || '';
        picker.querySelectorAll('.icon-picker-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });
  }

  // =========================================================================
  // 8. UI UTILITIES
  // =========================================================================
  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function showToast(msg, kind = 'success') {
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    const dotColor = kind === 'error' ? 'var(--error)' : (kind === 'warning' ? 'var(--warning)' : 'var(--success)');
    el.className = 'toast-item';
    el.innerHTML = `<span class="dot" style="background:${dotColor};"></span><span>${esc(msg)}</span>`;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 180ms ease';
      setTimeout(() => el.remove(), 200);
    }, 2600);
  }

  function openModal(html, opts = {}) {
    const root = document.getElementById('modal-root');
    root.classList.toggle('modal-center', !!opts.center);
    document.getElementById('modal-panel').innerHTML = html;
    root.classList.remove('hidden');
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    root.classList.add('hidden');
    root.classList.remove('modal-center');
  }

  document.getElementById('modal-root').addEventListener('click', (e) => {
    if (e.target.id === 'modal-root') closeModal();
  });

  // =========================================================================
  // 9. CHROME RENDER
  // =========================================================================
  function renderChrome() {
    const cycle = getCycleInfo(selectedCycle.year, selectedCycle.month);
    const summary = computeCycleSummary(cycle);
    const todayCycle = findCycleForDate(todayISO());
    const isCurrent = cycle.key === todayCycle.key;

    document.getElementById('btn-cycle-label').textContent = cycle.label;
    const settingsBtn = document.getElementById('btn-open-settings');
    if (settingsBtn) {
      settingsBtn.classList.toggle('btn-secondary', currentTab === 'schedule');
      settingsBtn.classList.toggle('btn-ghost', currentTab !== 'schedule');
    }

    const navBadge = document.getElementById('nav-uncat-badge');
    const mobBadge = document.getElementById('mob-uncat-badge');
    [navBadge, mobBadge].forEach(b => {
      if (!b) return;
      if (summary.uncatTotalCount > 0) {
        b.textContent = summary.uncatTotalCount;
        b.classList.remove('hidden');
      } else {
        b.classList.add('hidden');
      }
    });

    const statusText = summary.cycleStatus === 'active'
      ? `<strong class="tabular">${summary.daysRemaining} hari lagi</strong> menuju gajian (${formatDateID(cycle.nextPaydayDate, true)})`
      : summary.cycleStatus === 'upcoming'
        ? `Siklus mendatang (${cycle.totalDays} hari)`
        : `Siklus selesai (${cycle.totalDays} hari)`;

    document.getElementById('cycle-banner').innerHTML = `
      <div class="row-wrap">
        <span class="font-bold tabular">${formatDateID(cycle.start, true)} — ${formatDateID(cycle.end, true)}</span>
        ${!isCurrent ? `<button id="btn-jump-today" class="btn btn-ghost btn-sm" style="padding:2px 6px; text-decoration:underline;">Kembali ke sekarang</button>` : ''}
      </div>
      <div class="muted">${statusText}</div>
    `;

    document.getElementById('btn-jump-today')?.addEventListener('click', () => {
      selectedCycle = { year: todayCycle.year, month: todayCycle.month };
      renderAll();
    });

    document.querySelectorAll('.tab-btn, .mobile-nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === currentTab);
    });
    updateSyncIndicators();
  }

  // =========================================================================
  // 10. TAB 1: RINGKASAN & REALISASI
  // =========================================================================
  function renderOverviewTab(cycle, s) {
    const isBrandNew = state.expenseCategories.length === 0 && s.txs.length === 0;
    const pctClamped = Math.min(100, Math.max(0, s.budgetUsedPct));
    const statusColor = s.remainingBudget < 0 ? 'var(--error)' : (s.budgetUsedPct >= 80 ? 'var(--warning)' : 'var(--success)');

    const welcomeCard = isBrandNew ? `
      <div class="card welcome-card stack-sm">
        <div>
          <h2 class="h2">Selamat Datang di GajianFlow</h2>
          <p class="text-xs muted" style="margin:4px 0 0;">Semua mulai dari 0 — Anda bebas menentukan kategori budget Anda sendiri.</p>
        </div>
        <div class="two-col" style="gap:10px;">
          <div class="surface-subtle card-pad stack-xs" style="background:var(--surface);">
            <div class="row"><span class="step-pill">1</span><strong class="text-sm">Buat Kategori &amp; Budget Sendiri</strong></div>
            <p class="text-xs muted" style="margin:0;">Isi target gaji lalu tambahkan pos pengeluaran sesuai kebutuhan Anda.</p>
            <div style="padding-top:4px;"><button id="btn-welcome-budget" class="btn btn-primary btn-sm">Buat Kategori &amp; Budget</button></div>
          </div>
          <div class="surface-subtle card-pad stack-xs" style="background:var(--surface);">
            <div class="row"><span class="step-pill">2</span><strong class="text-sm">Catat / Impor Mutasi myBCA</strong></div>
            <p class="text-xs muted" style="margin:0;">Tempel hasil salin mutasi myBCA (HP / Web / KlikBCA) atau catat manual.</p>
            <div class="row-wrap" style="padding-top:4px;">
              <button id="btn-welcome-mybca" class="btn btn-secondary btn-sm">Impor Mutasi myBCA</button>
              <button id="btn-welcome-sync" class="btn btn-ghost btn-sm">Atur Sync HP ↔ PC</button>
            </div>
          </div>
        </div>
      </div>
    ` : '';

    const uncatAlert = s.uncatTotalCount > 0 ? `
      <div class="card card-pad row-between" style="border-color:var(--warning); background:var(--warning-soft);">
        <div class="text-xs">
          <div class="font-bold">Ada ${s.uncatTotalCount} transaksi belum dikategorikan (${formatRp(s.uncatExpense)})</div>
          <div class="muted">Transaksi tetap dihitung dalam total pengeluaran. Pilih kategorinya agar realisasi per pos akurat.</div>
        </div>
        <button id="btn-go-uncat" class="btn btn-primary btn-sm">Kategorikan</button>
      </div>
    ` : '';

    const catCardsHtml = s.categoryRows
      .filter(r => r.budget > 0 || r.actual > 0)
      .map(r => {
        const isOver = r.remaining < 0;
        const isWarn = !isOver && r.pct >= 80;
        const statusBadge = isOver
          ? `<span class="badge badge-error">Terlewat ${formatRp(Math.abs(r.remaining))}</span>`
          : isWarn
            ? `<span class="badge badge-warning">Sisa ${formatRp(r.remaining)}</span>`
            : `<span class="badge badge-success">Sisa ${formatRp(r.remaining)}</span>`;
        return `
          <div class="surface-subtle" style="padding:12px 14px;">
            <div class="row-between" style="align-items:center; margin-bottom:10px;">
              <div class="row" style="align-items:center; gap:10px; min-width:0; flex:1;">
                ${renderCategoryIcon(r, 'md')}
                <div style="min-width:0; flex:1;">
                  <div class="font-bold text-sm budget-cat-name">${esc(r.name)}</div>
                  <div class="text-xs muted tabular">${formatRp(r.budget)}</div>
                </div>
              </div>
              ${statusBadge}
            </div>
            ${renderPaceBar(r.pct, s.pacePct, { isOver, animate: !introOverviewDone })}
            <div class="row-between text-xs muted tabular" style="margin-top:8px;">
              <span>Terpakai: <strong style="color:var(--text);">${formatRp(r.actual)}</strong></span>
              <span>Budget: <strong style="color:var(--text);">${formatRp(r.budget)}</strong></span>
            </div>
          </div>
        `;
      }).join('');

    const uncatRowHtml = s.uncatExpenseCount > 0 ? `
      <div class="surface-subtle row-between" style="padding:12px 14px; border-style:dashed; border-color:var(--warning);">
        <div>
          <div class="row">
            <span class="dot" style="background:var(--warning);"></span>
            <strong class="text-sm">Belum Dikategorikan</strong>
            <span class="text-xs muted">(${s.uncatExpenseCount} pengeluaran)</span>
          </div>
          <div class="text-xs muted tabular" style="margin-top:3px;">Total terpakai: <strong style="color:var(--text);">${formatRp(s.uncatExpense)}</strong></div>
        </div>
        <button data-action="go-uncat" class="btn btn-secondary btn-sm">Pilih Kategori →</button>
      </div>
    ` : '';

    const prevYM = shiftMonth(cycle.year, cycle.month, -1);
    const prevSummary = computeCycleSummary(getCycleInfo(prevYM.year, prevYM.month));
    const prevSpentByCat = {};
    prevSummary.categoryRows.forEach(r => { prevSpentByCat[r.id] = r.actual; });

    const fmtCompactRp = (val) => {
      const a = Math.abs(Number(val) || 0);
      if (a >= 1e6) return `Rp ${(a / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
      if (a >= 1e3) return `Rp ${Math.round(a / 1e3).toLocaleString('id-ID')} rb`;
      return `Rp ${Math.round(a).toLocaleString('id-ID')}`;
    };

    // Build spending slices (sorted largest share first) for Donut + Insights
    const spendSlices = s.categoryRows
      .filter(r => r.actual > 0)
      .map(r => ({
        id: r.id, name: r.name, actual: r.actual, budget: r.budget, pct: r.pct,
        color: r.color, iconHtml: renderCategoryIcon(r, 'sm'),
        prevActual: prevSpentByCat[r.id] || 0
      }));
    if (s.uncatExpense > 0) {
      spendSlices.push({
        id: '__uncat__', name: 'Belum Dikategorikan', actual: s.uncatExpense, budget: 0, pct: 0,
        color: '#c9883a', iconHtml: renderTxIcon({ type: 'expense' }, null),
        prevActual: prevSummary.uncatExpense || 0
      });
    }
    spendSlices.sort((a, b) => b.actual - a.actual);
    const usedSliceColors = new Set();
    spendSlices.forEach((slice, i) => {
      if (slice.color && !usedSliceColors.has(slice.color)) {
        usedSliceColors.add(slice.color);
        return;
      }
      const fallback = CHART_COLORS.find(c => !usedSliceColors.has(c));
      const picked = fallback || `hsl(${Math.round((i * 137.508) % 360)}, 62%, 52%)`;
      slice.color = picked;
      usedSliceColors.add(picked);
    });

    // Smart Spending Insight Card (Money Journal-style actionable nudge)
    const insightItems = [];
    let hasWarnInsight = false;
    const overCats = s.categoryRows.filter(r => r.budget > 0 && r.actual > r.budget).sort((a, b) => b.pct - a.pct);
    const fastCats = s.cycleStatus === 'active' && s.pacePct !== null
      ? s.categoryRows.filter(r => r.budget > 0 && r.actual <= r.budget && r.pct >= Math.max(55, s.pacePct + 15)).sort((a, b) => b.pct - a.pct)
      : [];

    if (overCats.length > 0) {
      hasWarnInsight = true;
      const topOver = overCats[0];
      const extra = overCats.length > 1 ? ` (+${overCats.length - 1} pos lain)` : '';
      insightItems.push({
        dot: 'var(--error)',
        html: `<strong>Perlu dikontrol:</strong> <strong>${esc(topOver.name)}</strong> sudah ${Math.round(topOver.pct)}% dari budget (lewat ${formatRp(Math.abs(topOver.remaining))})${extra}.`
      });
    } else if (fastCats.length > 0) {
      hasWarnInsight = true;
      const topFast = fastCats[0];
      insightItems.push({
        dot: 'var(--warning)',
        html: `<strong>Laju cepat:</strong> <strong>${esc(topFast.name)}</strong> sudah ${Math.round(topFast.pct)}% terpakai (siklus baru ${Math.round(s.pacePct)}%).`
      });
    }

    if (spendSlices.length > 0 && s.totalExpense > 0) {
      const topSlice = spendSlices[0];
      const share = Math.round((topSlice.actual / s.totalExpense) * 100);
      insightItems.push({
        dot: topSlice.color,
        html: `Pos terbesar: <strong>${esc(topSlice.name)}</strong> menyerap <strong>${share}%</strong> pengeluaran (${formatRp(topSlice.actual)}).`
      });
    }

    if (prevSummary.totalExpense > 0 && s.totalExpense > 0) {
      const deltaPct = Math.round(((s.totalExpense - prevSummary.totalExpense) / prevSummary.totalExpense) * 100);
      if (Math.abs(deltaPct) >= 5) {
        const up = deltaPct > 0;
        insightItems.push({
          dot: up ? 'var(--error)' : 'var(--success)',
          html: `Total pengeluaran <strong class="${up ? 'text-error' : 'text-success'}">${up ? `↗ +${deltaPct}%` : `↘ ${deltaPct}%`}</strong> dibanding siklus lalu (${formatRp(prevSummary.totalExpense)}).`
        });
      }
    }

    const insightCardHtml = insightItems.length ? `
      <div class="insight-card ${hasWarnInsight ? 'insight-card-warn' : ''}">
        <div class="row-between">
          <span class="kpi-label" style="margin:0;">Sorotan Pengeluaran</span>
          <span class="text-xs muted">${esc(cycle.label)}</span>
        </div>
        ${insightItems.map(it => `
          <div class="insight-item">
            <span class="insight-dot" style="background:${it.dot};"></span>
            <span>${it.html}</span>
          </div>
        `).join('')}
      </div>
    ` : '';

    // Mode 1: Pure-SVG Donut Chart + Ranked Porsi Pengeluaran
    const animDonut = !introDonutDone && overviewChartMode === 'donut';
    const donutHtml = (spendSlices.length && s.totalExpense > 0) ? (() => {
      const r = 46;
      const circ = 2 * Math.PI * r;
      let offset = 0;
      const circles = spendSlices.map(sl => {
        const frac = sl.actual / s.totalExpense;
        const len = Math.max(0.005, frac) * circ;
        const gap = spendSlices.length > 1 ? Math.min(2.2, len * 0.25) : 0;
        const segLen = Math.max(0.5, len - gap);
        const dash = animDonut ? `0 ${circ.toFixed(2)}` : `${segLen.toFixed(2)} ${(circ - segLen).toFixed(2)}`;
        const dashOffset = animDonut ? '0' : (-offset).toFixed(2);
        const animAttrs = animDonut
          ? `data-donut-len="${segLen.toFixed(2)}" data-donut-offset="${(-offset).toFixed(2)}" data-donut-circ="${circ.toFixed(2)}"`
          : '';
        const seg = `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${sl.color}" stroke-width="14" stroke-dasharray="${dash}" stroke-dashoffset="${dashOffset}" stroke-linecap="butt" ${animAttrs}><title>${esc(sl.name)}: ${formatRp(sl.actual)} (${Math.round(frac * 100)}%)</title></circle>`;
        offset += len;
        return seg;
      }).join('');

      const rankRows = spendSlices.map(sl => {
        const sharePct = Math.round((sl.actual / s.totalExpense) * 100);
        const barW = Math.max(3, (sl.actual / spendSlices[0].actual) * 100);
        let trendPill = '';
        if (sl.prevActual > 0) {
          const d = Math.round(((sl.actual - sl.prevActual) / sl.prevActual) * 100);
          if (d >= 10) trendPill = `<span class="badge badge-error" style="font-size:10.5px; padding:1px 6px;">↗ +${d}%</span>`;
          else if (d <= -10) trendPill = `<span class="badge badge-success" style="font-size:10.5px; padding:1px 6px;">↘ ${d}%</span>`;
        }
        return `
          <div class="spend-rank-row">
            <div class="spend-rank-head">
              <div class="row" style="gap:8px; min-width:0; flex:1;">
                ${sl.iconHtml}
                <div style="min-width:0; flex:1;">
                  <div class="row" style="gap:5px; flex-wrap:wrap;">
                    <span class="font-bold text-xs budget-cat-name">${esc(sl.name)}</span>
                    <span class="badge badge-neutral" style="font-size:10.5px; padding:1px 6px;" ${animDonut ? `data-anim-pct="${sharePct}"` : ''}>${animDonut ? '0' : sharePct}%</span>
                    ${trendPill}
                  </div>
                </div>
              </div>
              <span class="tabular font-bold text-xs" style="white-space:nowrap;">${formatRp(sl.actual)}</span>
            </div>
            <div class="spend-rank-bar">
              <div class="spend-rank-fill" ${animDonut ? `data-anim-bar="${barW.toFixed(1)}" style="width:0%; background:${sl.color};"` : `style="width:${barW.toFixed(1)}%; background:${sl.color};"`}></div>
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="donut-layout">
          <div class="donut-wrap">
            <svg class="donut-svg" viewBox="0 0 120 120" role="img" aria-label="Diagram porsi pengeluaran per kategori">
              <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--chart-track)" stroke-width="14"></circle>
              ${circles}
            </svg>
            <div class="donut-center">
              <span class="donut-center-label">Total Keluar</span>
              <span class="donut-center-val tabular">${fmtCompactRp(s.totalExpense)}</span>
            </div>
          </div>
          <div class="spend-rank-list">${rankRows}</div>
        </div>
      `;
    })() : `<div class="text-xs muted" style="text-align:center; padding:22px 0;">Diagram porsi muncul otomatis setelah ada pengeluaran di siklus ini.</div>`;

    // Mode 2: Budget vs Realisasi (sorted worst-utilization-first)
    const animBudgetCmp = !introBudgetCompareDone && overviewChartMode === 'budget';
    const activeCatRows = s.categoryRows
      .filter(r => r.budget > 0 || r.actual > 0)
      .sort((a, b) => b.pct - a.pct);
    const budgetCompareHtml = activeCatRows.length ? (() => {
      const maxVal = Math.max(...activeCatRows.map(r => Math.max(r.budget, r.actual)), 1);
      return `
        <div class="row text-xs muted" style="gap:10px; margin-bottom:2px;">
          <span class="row" style="gap:5px;"><span class="dot" style="background:var(--chart-budget-dot);"></span>Budget</span>
          <span class="row" style="gap:5px;"><span class="dot" style="background:var(--success);"></span>Terpakai</span>
          <span class="row" style="gap:5px;"><span class="dot" style="background:var(--error);"></span>Over</span>
        </div>
        <div class="stack-sm">
          ${activeCatRows.map(r => {
            const bW = r.budget > 0 ? Math.max(3, (r.budget / maxVal) * 100) : 0;
            const aW = r.actual > 0 ? Math.max(3, (r.actual / maxVal) * 100) : 0;
            const isOver = r.actual > r.budget && r.budget > 0;
            const aFill = isOver ? 'var(--pace-fill-over)' : 'var(--pace-fill-safe)';
            const pctNum = Math.round(r.pct);
            return `
              <div class="stack-xs" style="gap:5px;">
                <div class="row-between text-xs">
                  <span class="font-bold budget-cat-name" style="flex:1; min-width:0;">${esc(r.name)}</span>
                  <span class="tabular font-bold ${isOver ? 'text-error' : 'muted'}" style="flex-shrink:0;" ${animBudgetCmp ? `data-anim-pct="${pctNum}"` : ''}>${animBudgetCmp ? '0' : pctNum}%</span>
                </div>
                <div class="progress-track progress-track-sm" style="background:var(--chart-track); height:7px;">
                  <div class="progress-fill" ${animBudgetCmp ? `data-anim-bar="${bW.toFixed(1)}" style="width:0%; background:var(--chart-budget-bar);"` : `style="width:${bW.toFixed(1)}%; background:var(--chart-budget-bar);"`}></div>
                </div>
                <div class="progress-track progress-track-sm" style="background:var(--chart-track); height:7px;">
                  <div class="progress-fill" ${animBudgetCmp ? `data-anim-bar="${aW.toFixed(1)}" style="width:0%; background:${aFill};"` : `style="width:${aW.toFixed(1)}%; background:${aFill};"`}></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    })() : `<div class="text-xs muted" style="text-align:center; padding:22px 0;">Grafik muncul otomatis setelah kategori &amp; anggaran diisi.</div>`;

    const recentHtml = s.txs.slice(0, 6).map(t => {
      const cat = getCategoryById(t.categoryId, t.type);
      const catChip = t.type === 'savings'
        ? `<span class="badge badge-savings">${esc(cat ? cat.name : 'Tabungan')}</span>`
        : (t.type === 'debt'
          ? `<span class="badge badge-debt">${esc(cat ? cat.name : 'Cicilan')}</span>`
          : (cat ? `<span class="badge badge-neutral">${esc(cat.name)}</span>` : `<span class="badge badge-warning">Belum Dikategorikan</span>`));
      const amtCls = t.type === 'income' ? 'text-success' : (t.type === 'savings' ? 'text-savings' : '');
      const amtPrefix = t.type === 'income' ? '+' : (t.type === 'savings' ? '↗ ' : '-');
      const walletLabel = getWalletName(t.walletId);
      return `
        <div class="recent-tx-row">
          <div class="row" style="align-items:center; gap:10px; min-width:0; flex:1;">
            ${renderTxIcon(t, cat)}
            <div style="min-width:0; flex:1;">
              <div class="font-bold text-sm budget-cat-name">${esc(t.description)}</div>
              <div class="row-wrap text-xs muted" style="margin-top:3px; gap:6px;">
                <span class="tabular">${formatDateID(t.date)}</span>
                ${catChip}
                <span class="text-xs muted truncate" style="max-width:110px;">· ${esc(walletLabel)}</span>
              </div>
            </div>
          </div>
          <div class="tabular font-bold text-sm ${amtCls}" style="white-space:nowrap;">
            ${amtPrefix}${formatRp(t.amount)}
          </div>
        </div>
      `;
    }).join('');

    const savingsBadgeHtml = s.savingsTarget > 0
      ? (s.savingsAchieved
        ? `<span class="badge badge-savings">Target Tercapai</span>`
        : `<span class="badge badge-neutral">Menuju Target</span>`)
      : (s.totalSavings > 0
        ? `<span class="badge badge-savings">Tercatat</span>`
        : `<span class="badge badge-neutral">Belum Diatur</span>`);

    const activeGoalRows = s.savingsGoalRows.filter(g => g.targetCycle > 0 || g.actualCycle > 0 || g.totalTarget > 0 || g.actualAllTime > 0);
    const savingsGoalsHtml = activeGoalRows.length ? `
      <div class="savings-goal-list">
        ${activeGoalRows.map(g => {
          const allTimeLine = g.totalTarget > 0
            ? `Akumulasi: <strong class="text-savings">${formatRp(g.actualAllTime)}</strong> / ${formatRp(g.totalTarget)} (${Math.round(g.pctAllTime)}%)`
            : (g.actualAllTime > 0 ? `Akumulasi total: <strong class="text-savings">${formatRp(g.actualAllTime)}</strong>` : '');
          return `
            <div class="savings-goal-item">
              <div class="row-between" style="gap:8px; align-items:center;">
                <div class="row" style="gap:8px; min-width:0; flex:1;">
                  ${renderCategoryIcon(g, 'sm')}
                  <div style="min-width:0; flex:1;">
                    <div class="font-bold text-xs budget-cat-name">${esc(g.name)}</div>
                    ${allTimeLine ? `<div class="text-xs muted tabular" style="font-size:11px;">${allTimeLine}</div>` : ''}
                  </div>
                </div>
                ${g.achievedCycle
                  ? `<span class="badge badge-savings" style="font-size:10.5px;">Tercapai</span>`
                  : (g.targetCycle > 0 ? `<span class="text-xs muted tabular">Kurang ${formatRp(g.remainingCycle)}</span>` : '')}
              </div>
              ${(g.targetCycle > 0 || g.actualCycle > 0) ? renderSavingsBar(g.pctCycle, { animate: animateIntro }) : ''}
              <div class="row-between text-xs muted tabular">
                <span>Realisasi: <strong style="color:var(--text);">${formatRp(g.actualCycle)}</strong></span>
                <span>Target siklus: <strong style="color:var(--text);">${formatRp(g.targetCycle)}</strong></span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : '';

    const animateIntro = !introOverviewDone;
    const animRpHtml = (val, opts = {}) => {
      const n = Math.round(Number(val) || 0);
      if (!animateIntro) {
        if (opts.hero) return `${n < 0 ? '-' : ''}<span class="rp-prefix">Rp</span>${Math.abs(n).toLocaleString('id-ID')}`;
        return formatRp(n, !!opts.withSign);
      }
      const signAttr = opts.withSign ? (n > 0 ? '+' : (n < 0 ? '-' : '')) : (n < 0 ? '-' : '');
      const absTarget = Math.abs(n);
      const rpPrefix = opts.hero ? '<span class="rp-prefix">Rp</span>' : 'Rp ';
      return `${signAttr}${rpPrefix}<span class="anim-rp" data-target="${absTarget}">0</span>`;
    };

    const savingsAchievementCardHtml = `
      <div class="savings-card">
        <div class="savings-card-head">
          <div class="savings-title-group">
            <span class="cat-icon-badge cat-icon-badge-sm tone-mint" aria-hidden="true">${CATEGORY_ICONS.piggy.svg}</span>
            <div style="min-width:0;">
              <div class="row" style="gap:6px; flex-wrap:wrap; align-items:center;">
                <h2 class="h2">Pos Tabungan</h2>
                ${savingsBadgeHtml}
              </div>
              <div class="text-xs muted">Disisihkan terpisah dari anggaran belanja pada ${esc(cycle.label)}</div>
            </div>
          </div>
          <div class="row-wrap" style="gap:6px;">
            <button type="button" id="btn-quick-add-savings" class="btn btn-tonal-savings btn-sm">+ Setor</button>
            <button type="button" id="btn-edit-savings-link" class="btn btn-secondary btn-sm">Atur Target</button>
          </div>
        </div>

        <div class="allocation-tray">
          <div class="savings-values">
            <div style="min-width:0;">
              <div class="kpi-label">Realisasi Nabung</div>
              <div class="savings-hero-val tabular text-savings">${animRpHtml(s.totalSavings)}</div>
            </div>
            <div class="savings-val-col-right" style="min-width:0;">
              <div class="kpi-label">Target Siklus</div>
              <div class="savings-hero-val tabular">${animRpHtml(s.savingsTarget)}</div>
            </div>
          </div>

          ${(s.savingsTarget > 0 || s.totalSavings > 0) ? renderSavingsBar(s.savingsPct, { large: true, animate: animateIntro }) : ''}

          <div class="row-between text-xs muted tabular" style="gap:8px; flex-wrap:wrap;">
            <span>
              ${s.savingsTarget > 0
                ? (s.savingsAchieved
                  ? (s.savingsExcess > 0 ? `Melebihi target <strong class="text-savings">+${formatRp(s.savingsExcess)}</strong>` : 'Target tabungan siklus ini tercapai')
                  : `Sisa target siklus: <strong style="color:var(--text);">${formatRp(s.savingsRemaining)}</strong>`)
                : 'Atur target tabungan siklus ini agar progres terlihat'}
            </span>
            <span>
              ${s.totalSavingsAllTime > 0 ? `Total terkumpul: <strong class="text-savings">${animRpHtml(s.totalSavingsAllTime)}</strong>` : ''}
            </span>
          </div>
        </div>

        ${savingsGoalsHtml}
      </div>
    `;

    const debtBadgeHtml = s.totalDebt > 0 && s.totalDebtRemaining === 0
      ? `<span class="badge badge-success">Lunas</span>`
      : (s.debtAchieved
        ? `<span class="badge badge-debt">Cicilan Siklus Lunas</span>`
        : (s.debtRows.length > 0 ? `<span class="badge badge-neutral">Berjalan</span>` : `<span class="badge badge-neutral">Belum Diatur</span>`));

    const debtItemsHtml = s.debtRows.length === 1 ? (() => {
      const d = s.debtRows[0];
      return `
        <div class="debt-single-strip">
          <div class="row" style="gap:8px; min-width:0;">
            ${renderCategoryIcon(d, 'sm')}
            <div style="min-width:0;">
              <div class="font-bold text-xs budget-cat-name">${esc(d.name)}</div>
              <div class="text-xs muted tabular">Cicilan/bln: <strong style="color:var(--text);">${formatRp(d.targetCycle)}</strong></div>
            </div>
          </div>
          ${d.achievedCycle
            ? `<span class="badge badge-debt">Cicilan Siklus Lunas</span>`
            : (d.targetCycle > 0 ? `<span class="badge badge-neutral tabular">Kurang ${formatRp(d.remainingCycle)}</span>` : '')}
        </div>
      `;
    })() : (s.debtRows.length > 1 ? `
      <div class="debt-list-grid">
        ${s.debtRows.map(d => {
          const barPct = d.totalAmount > 0 ? d.remAllTimePct : d.remCyclePct;
          return `
            <div class="savings-goal-item">
              <div class="row-between" style="gap:8px; align-items:center;">
                <div class="row" style="gap:8px; min-width:0; flex:1;">
                  ${renderCategoryIcon(d, 'sm')}
                  <div style="min-width:0; flex:1;">
                    <div class="font-bold text-xs budget-cat-name">${esc(d.name)}</div>
                    <div class="text-xs muted tabular" style="font-size:11px;">Sisa: <strong class="text-debt">${formatRp(d.remaining)}</strong>${d.totalAmount > 0 ? ` / ${formatRp(d.totalAmount)}` : ''}</div>
                  </div>
                </div>
                ${d.achievedCycle
                  ? `<span class="badge badge-debt" style="font-size:10.5px;">Terbayar</span>`
                  : (d.targetCycle > 0 ? `<span class="badge badge-neutral tabular" style="font-size:10.5px;">-${formatRp(d.remainingCycle)}</span>` : '')}
              </div>
              ${(d.totalAmount > 0 || d.targetCycle > 0 || d.actualCycle > 0) ? renderDebtBar(barPct, { animate: animateIntro }) : ''}
              <div class="row-between text-xs muted tabular">
                <span>Siklus: <strong style="color:var(--text);">${formatRp(d.actualCycle)}</strong></span>
                <span>Target: <strong style="color:var(--text);">${formatRp(d.targetCycle)}</strong></span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : '');

    const debtCycleRem = Math.max(0, s.debtTargetCycle - s.totalDebtPaidCycle);
    const debtOverviewCardHtml = (s.debtRows.length > 0 || s.totalDebtPaidCycle > 0) ? `
      <div class="debt-card">
        <div class="savings-card-head">
          <div class="savings-title-group">
            <span class="cat-icon-badge cat-icon-badge-sm tone-rose" aria-hidden="true">${CATEGORY_ICONS.credit.svg}</span>
            <div style="min-width:0;">
              <div class="row" style="gap:6px; flex-wrap:wrap; align-items:center;">
                <h2 class="h2">Hutang &amp; Cicilan</h2>
                ${debtBadgeHtml}
              </div>
              <div class="text-xs muted">Kewajiban cicilan terpisah dari belanja · ${esc(cycle.label)}</div>
            </div>
          </div>
          <div class="row-wrap" style="gap:6px;">
            <button type="button" id="btn-quick-add-debt" class="btn btn-secondary btn-sm">+ Bayar</button>
            <button type="button" id="btn-edit-debt-link" class="btn btn-ghost btn-sm">Kelola</button>
          </div>
        </div>

        <div class="allocation-tray">
          <div class="debt-values">
            <div class="debt-val-col">
              <div class="kpi-label">Total Kewajiban</div>
              <div class="debt-val-num tabular">${animRpHtml(s.totalDebt)}</div>
            </div>
            <div class="debt-val-col">
              <div class="kpi-label">Terbayar Siklus Ini</div>
              <div class="debt-val-num tabular text-debt">${animRpHtml(s.totalDebtPaidCycle)}</div>
              <div class="text-xs muted tabular">dari ${animRpHtml(s.debtTargetCycle)}</div>
            </div>
            <div class="debt-val-col">
              <div class="kpi-label">Sisa Pokok</div>
              <div class="debt-val-num tabular">${animRpHtml(s.totalDebtRemaining)}</div>
            </div>
          </div>

          ${(s.totalDebt > 0 || s.debtTargetCycle > 0 || s.totalDebtPaidCycle > 0) ? renderDebtBar(s.debtRemainingPct, { large: true, animate: animateIntro }) : ''}

          <div class="row-between text-xs muted tabular" style="gap:8px; flex-wrap:wrap;">
            <span>${s.debtTargetCycle > 0 ? (s.debtAchieved ? 'Cicilan siklus ini sudah lunas' : `Sisa cicilan siklus ini: <strong style="color:var(--text);">${formatRp(debtCycleRem)}</strong>`) : 'Atur nominal cicilan bulanan di tab Cicilan'}</span>
            ${s.totalDebt > 0 ? `<span>Terbayar total: <strong class="text-debt">${formatRp(Math.max(0, s.totalDebt - s.totalDebtRemaining))}</strong></span>` : ''}
          </div>
        </div>

        ${debtItemsHtml}
      </div>
    ` : '';

    const heroOver = s.remainingBudget < 0;
    const heroPct = s.totalBudget > 0 ? s.budgetUsedPct : (s.totalExpense > 0 ? 100 : 0);
    const daysElapsed = s.cycleStatus === 'active'
      ? Math.max(1, cycle.totalDays - s.daysRemaining + 1)
      : (s.cycleStatus === 'past' ? cycle.totalDays : 0);

    let heroVerdictBadge = `<span class="badge badge-neutral">Belum dianggarkan</span>`;
    if (s.totalBudget > 0 || s.totalExpense > 0) {
      if (heroOver) {
        heroVerdictBadge = `<span class="badge badge-error">Melewati anggaran</span>`;
      } else if (s.cycleStatus === 'active' && s.pacePct !== null && heroPct > s.pacePct + 10) {
        heroVerdictBadge = `<span class="badge badge-warning">Laju lebih cepat</span>`;
      } else if (s.cycleStatus === 'active') {
        heroVerdictBadge = `<span class="badge badge-success">Aman · Sesuai laju</span>`;
      } else {
        heroVerdictBadge = `<span class="badge badge-neutral">${s.cycleStatus === 'past' ? 'Siklus selesai' : 'Siklus mendatang'}</span>`;
      }
    }

    const expDeltaBadge = (() => {
      if (prevSummary.totalExpense > 0 && s.totalExpense > 0) {
        const d = Math.round(((s.totalExpense - prevSummary.totalExpense) / prevSummary.totalExpense) * 100);
        if (d !== 0) {
          return `<span class="tabular ${d > 0 ? 'text-error' : 'text-success'}">${d > 0 ? `+${d}%` : `${d}%`} vs siklus lalu</span>`;
        }
      }
      return `<span class="tabular">${s.txs.filter(t => t.type === 'expense').length} transaksi keluar</span>`;
    })();

    const walletIconSvg = (wType) => {
      if (wType === 'ewallet') {
        return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>`;
      }
      if (wType === 'cash') {
        return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"></rect><circle cx="12" cy="12" r="2.5"></circle><path d="M6 12h.01M18 12h.01"></path></svg>`;
      }
      if (wType === 'other') {
        return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"></path><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"></path><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"></path></svg>`;
      }
      return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="22" x2="21" y2="22"></line><line x1="6" y1="18" x2="6" y2="11"></line><line x1="10" y1="18" x2="10" y2="11"></line><line x1="14" y1="18" x2="14" y2="11"></line><line x1="18" y1="18" x2="18" y2="11"></line><polygon points="12 2 20 7 4 7"></polygon></svg>`;
    };

    return `
      <div class="stack">
        ${welcomeCard}
        ${uncatAlert}

        <!-- Verdict Hero Card (Mercury + Copilot Money Benchmark) -->
        <div class="budget-hero-card">
          <div class="hero-verdict-top">
            <span class="hero-verdict-label">${heroOver ? 'Anggaran belanja terlewat' : 'Sisa anggaran belanja'}</span>
            ${heroVerdictBadge}
          </div>

          <div class="hero-verdict-main">
            <div class="hero-verdict-figure tabular ${heroOver ? 'text-error' : 'text-success'}">${animRpHtml(s.remainingBudget, { hero: true })}</div>
            <div class="hero-verdict-sub tabular">
              Terpakai <strong class="text-error">${animRpHtml(s.totalExpense)}</strong> dari anggaran <strong style="color:var(--text);">${animRpHtml(s.totalBudget)}</strong>
            </div>
          </div>

          <div class="hero-pace-block">
            ${renderPaceBar(heroPct, s.pacePct, { large: true, isOver: heroOver, animate: animateIntro })}
            <div class="row-between text-xs muted tabular" style="gap:8px; margin-top:6px;">
              <span>Realisasi belanja siklus ini</span>
              <span>
                ${s.cycleStatus === 'active' && s.pacePct !== null
                  ? `Garis hari ke-${daysElapsed}/${cycle.totalDays} (${Math.round(s.pacePct)}%)`
                  : `${cycle.totalDays} hari siklus`}
              </span>
            </div>
          </div>

          <div class="hero-metrics-tray">
            <div class="hero-metric-cell">
              <span class="hero-metric-k">${s.cycleStatus === 'active' ? 'Jatah Aman / Hari' : 'Rata-rata / Hari'}</span>
              <span class="hero-metric-v tabular ${s.cycleStatus === 'active' && !heroOver ? 'text-success' : ''}">
                ${s.cycleStatus === 'active'
                  ? formatRp(s.dailySafeSpend)
                  : formatRp(cycle.totalDays > 0 ? s.totalExpense / cycle.totalDays : 0)}
              </span>
            </div>
            <div class="hero-metric-cell">
              <span class="hero-metric-k">Menuju Gajian</span>
              <span class="hero-metric-v tabular">
                ${s.cycleStatus === 'active' ? `${s.daysRemaining} hari lagi` : (s.cycleStatus === 'past' ? 'Selesai' : `${cycle.totalDays} hari`)}
              </span>
            </div>
            <div class="hero-metric-cell">
              <span class="hero-metric-k">${s.totalIncome > 0 ? 'Pemasukan Masuk' : 'Target Gaji'}</span>
              <span class="hero-metric-v tabular">
                ${s.totalIncome > 0 ? animRpHtml(s.totalIncome) : formatRp(s.budgetObj.incomeTarget || 0)}
              </span>
            </div>
          </div>
        </div>

        ${insightCardHtml}

        <!-- Monarch-Style Cashflow Summary Trio -->
        <div class="cashflow-trio">
          <div class="card cashflow-stat-card">
            <div class="cashflow-stat-head">
              <span class="kpi-label">Pemasukan Tercatat</span>
              <span class="cashflow-dir cashflow-dir-in" aria-hidden="true">↙</span>
            </div>
            <div class="cashflow-stat-val tabular text-success">${animRpHtml(s.totalIncome)}</div>
            <div class="kpi-sub tabular">Target: ${formatRp(s.budgetObj.incomeTarget || 0)}</div>
          </div>
          <div class="card cashflow-stat-card">
            <div class="cashflow-stat-head">
              <span class="kpi-label">Realisasi Belanja</span>
              <span class="cashflow-dir cashflow-dir-out" aria-hidden="true">↗</span>
            </div>
            <div class="cashflow-stat-val tabular text-error">${animRpHtml(s.totalExpense)}</div>
            <div class="kpi-sub">${expDeltaBadge}</div>
          </div>
          <div class="card cashflow-stat-card">
            <div class="cashflow-stat-head">
              <span class="kpi-label">Sisa Kas Bersih</span>
              <span class="cashflow-dir cashflow-dir-net" aria-hidden="true">◆</span>
            </div>
            <div class="cashflow-stat-val tabular ${s.freeCashAfterSavings < 0 ? 'text-error' : ''}">${animRpHtml(s.freeCashAfterSavings, { withSign: true })}</div>
            <div class="kpi-sub">Setelah belanja &amp; tabungan</div>
          </div>
        </div>

        ${savingsAchievementCardHtml}
        ${debtOverviewCardHtml}

        ${(() => {
          const wb = computeWalletBalances();
          return `
            <div class="card card-pad stack-sm">
              <div class="row-between" style="flex-wrap:wrap; gap:8px;">
                <div>
                  <div class="row-wrap" style="gap:8px;">
                    <h2 class="h2">Dompet &amp; Rekening</h2>
                    <span class="badge badge-neutral tabular">Total ${animRpHtml(wb.totalBalance)}</span>
                  </div>
                  <div class="text-xs muted">Saldo lintas rekening bank, e-wallet, dan kas tunai</div>
                </div>
                <div class="row-wrap" style="gap:6px;">
                  ${wb.list.length >= 2 ? `<button id="btn-wallet-transfer" class="btn btn-secondary btn-sm">Transfer</button>` : ''}
                  <button id="btn-add-wallet" class="btn btn-secondary btn-sm">+ Dompet</button>
                </div>
              </div>
              <div class="wallet-grid">
                ${wb.list.map(w => {
                  const isMain = w.id === MAIN_WALLET_ID || w.isPrimary;
                  return `
                    <button type="button" class="wallet-card-item edit-wallet-btn" data-wallet-id="${esc(w.id)}">
                      <div class="wallet-tile-top">
                        <span class="wallet-tile-icon" aria-hidden="true">${walletIconSvg(w.type)}</span>
                        <div class="wallet-tile-meta">
                          <span class="font-bold text-sm truncate">${esc(w.name)}</span>
                          <span class="text-xs muted">${esc(WALLET_TYPE_LABELS[w.type] || 'Rekening')}</span>
                        </div>
                        ${isMain ? `<span class="badge badge-primary" style="font-size:10px; padding:1px 7px;">Utama</span>` : ''}
                      </div>
                      <div class="wallet-tile-bal tabular ${w.balance < 0 ? 'text-error' : ''}">${animRpHtml(w.balance)}</div>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          `;
        })()}

        <div class="two-col-main">
          <div class="card card-pad stack-sm">
            <div class="row-between">
              <div>
                <h2 class="h2">Realisasi per Kategori</h2>
                <div class="text-xs muted">Laju belanja dibanding anggaran ${esc(cycle.label)}</div>
              </div>
              <button id="btn-edit-budget-link" class="btn btn-secondary btn-sm">Atur Budget</button>
            </div>
            <div class="stack-sm">
              ${catCardsHtml || `<div class="surface-subtle text-xs muted" style="padding:22px; text-align:center;">Belum ada kategori dianggarkan. Buat kategori sesuai kebutuhan Anda di tab <strong>Anggaran</strong>.</div>`}
              ${uncatRowHtml}
            </div>
          </div>

          <div class="stack">
            <div class="card card-pad stack-sm">
              <div class="row-between" style="flex-wrap:wrap; gap:8px;">
                <h2 class="h2">Analisis Pengeluaran</h2>
                <div class="chart-mode-tabs" role="tablist" aria-label="Mode grafik pengeluaran">
                  <button type="button" class="chart-mode-btn ${overviewChartMode === 'donut' ? 'active' : ''}" data-chart-mode="donut">Porsi</button>
                  <button type="button" class="chart-mode-btn ${overviewChartMode === 'budget' ? 'active' : ''}" data-chart-mode="budget">vs Budget</button>
                </div>
              </div>
              ${overviewChartMode === 'donut' ? donutHtml : budgetCompareHtml}
            </div>

            <div class="card card-pad stack-sm">
              <div class="row-between">
                <h2 class="h2">Transaksi Terbaru</h2>
                <button id="btn-see-all-tx" class="btn btn-ghost btn-sm text-primary">Lihat semua (${s.txs.length})</button>
              </div>
              <div class="recent-tx-list">
                ${recentHtml || `<div class="text-xs muted" style="padding:18px 0; text-align:center;">Belum ada transaksi tercatat di siklus ini</div>`}
              </div>
              <button id="btn-quick-import-mybca" class="btn btn-secondary" style="width:100%;">Impor Mutasi / Screenshot myBCA</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 11. TAB 2: ATUR ANGGARAN (100% KATEGORI BUATAN USER SENDIRI)
  // =========================================================================
  function renderBudgetTab(cycle, s) {
    const incomeTarget = s.budgetObj.incomeTarget || 0;
    const unallocated = incomeTarget - s.totalBudget - s.savingsTarget;

    const rowsHtml = s.categoryRows.map((cat, idx) => {
      const sharePct = incomeTarget > 0 ? ((cat.budget / incomeTarget) * 100).toFixed(1) : '0.0';
      const isFirst = idx === 0;
      const isLast = idx === s.categoryRows.length - 1;
      return `
        <div class="surface-subtle budget-cat-card" data-budget-cat-card="${esc(cat.id)}">
          <div class="budget-cat-head">
            <div class="budget-cat-title-wrap" style="align-items:center; gap:10px;">
              ${renderCategoryIcon(cat, 'md')}
              <div style="min-width:0; flex:1;">
                <div class="font-bold text-sm budget-cat-name">${esc(cat.name)}</div>
                <div class="text-xs muted">${esc(cat.group || 'Umum')}</div>
              </div>
            </div>
            <div class="row" style="gap:2px; flex-shrink:0;">
              <button type="button" class="btn btn-ghost btn-icon move-cat-btn" data-cat-id="${esc(cat.id)}" data-dir="-1" title="Geser naik" aria-label="Geser ${esc(cat.name)} naik" ${isFirst ? 'disabled' : ''}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>
              </button>
              <button type="button" class="btn btn-ghost btn-icon move-cat-btn" data-cat-id="${esc(cat.id)}" data-dir="1" title="Geser turun" aria-label="Geser ${esc(cat.name)} turun" ${isLast ? 'disabled' : ''}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
              </button>
              <button class="btn btn-ghost btn-icon edit-cat-btn" data-cat-id="${esc(cat.id)}" title="Edit nama/simbol/kata kunci kategori">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
              </button>
              <button class="btn btn-danger-ghost btn-icon delete-cat-btn" data-cat-id="${esc(cat.id)}" title="Hapus kategori">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>
              </button>
            </div>
          </div>
          ${(cat.budget > 0 || cat.actual > 0) ? renderPaceBar(cat.pct, s.pacePct, { isOver: cat.remaining < 0, animate: !introBudgetBarsDone }) : ''}
          <div class="budget-cat-foot">
            <div class="row-wrap text-xs muted tabular" style="gap:6px;">
              <span>Terpakai: <strong style="color:var(--text);">${formatRp(cat.actual)}</strong></span>
              <span class="badge budget-cat-share-badge ${cat.remaining < 0 ? 'badge-error' : 'badge-neutral'}">${cat.remaining < 0 ? `Terlewat ${formatRp(Math.abs(cat.remaining))}` : `${sharePct}%`}</span>
            </div>
            <div class="input-prefix-wrap budget-cat-input-wrap">
              <span class="input-prefix">Rp</span>
              <input type="text" inputmode="numeric" class="input input-with-prefix tabular budget-cat-input" data-cat-id="${esc(cat.id)}" data-cat-actual="${cat.actual}" value="${cat.budget ? cat.budget.toLocaleString('id-ID') : ''}" placeholder="0" />
            </div>
          </div>
        </div>
      `;
    }).join('');

    const incCatChips = state.incomeCategories.map(ic => `
      <span class="badge badge-neutral" style="padding:5px 10px; font-size:12px;">
        <span>${esc(ic.name)}</span>
        <button class="del-inc-cat-btn" data-inc-id="${esc(ic.id)}" title="Hapus kategori pemasukan" style="border:none; background:transparent; color:var(--error); cursor:pointer; font-weight:700; padding:0 0 0 4px;">×</button>
      </span>
    `).join('');

    return `
      <div class="stack">
        <!-- Target Income & Summary -->
        <div class="card card-pad stack-sm">
          <div class="row-between" style="flex-wrap:wrap; gap:8px;">
            <div>
              <h2 class="h2">Rencana Anggaran — ${esc(cycle.label)}</h2>
              <div class="text-xs muted">Perubahan nominal tersimpan otomatis secara real-time.</div>
            </div>
            <button id="btn-copy-prev-budget" class="btn btn-secondary btn-sm">Salin dari Siklus Lalu</button>
          </div>

          <div class="four-col">
            <div class="surface-subtle stack-xs" style="padding:12px 14px;">
              <label for="input-income-target" class="text-xs muted font-bold">Target Gaji / Pemasukan</label>
              <div class="input-prefix-wrap">
                <span class="input-prefix">Rp</span>
                <input id="input-income-target" type="text" inputmode="numeric" class="input input-with-prefix tabular" value="${incomeTarget ? incomeTarget.toLocaleString('id-ID') : ''}" placeholder="Ketik nominal..." />
              </div>
            </div>
            <div class="surface-subtle stack-xs" style="padding:12px 14px;">
              <div class="text-xs muted">Budget Pengeluaran</div>
              <div id="budget-total-allocated" class="kpi-value tabular" style="font-size:17px; margin:0;">${formatRp(s.totalBudget)}</div>
              <div id="budget-alloc-pct" class="text-xs muted tabular">${incomeTarget > 0 ? ((s.totalBudget / incomeTarget) * 100).toFixed(1) : '0.0'}% dari gaji</div>
            </div>
            <button type="button" id="btn-go-savings-tab" class="surface-subtle stack-xs" style="padding:12px 14px; text-align:left; cursor:pointer;">
              <div class="text-xs muted">Target Tabungan →</div>
              <div id="budget-total-savings" class="kpi-value tabular text-savings" style="font-size:17px; margin:0;">${formatRp(s.savingsTarget)}</div>
              <div class="text-xs muted tabular">${incomeTarget > 0 ? ((s.savingsTarget / incomeTarget) * 100).toFixed(1) : '0.0'}% dari gaji</div>
            </button>
            <div class="surface-subtle stack-xs" style="padding:12px 14px;">
              <div class="text-xs muted">Belum Dialokasikan</div>
              <div id="budget-unallocated" class="kpi-value tabular ${unallocated < 0 ? 'text-error' : 'text-success'}" style="font-size:17px; margin:0;">${formatRp(unallocated)}</div>
              <div id="budget-unalloc-note" class="text-xs muted">${unallocated < 0 ? 'Alokasi melebihi gaji!' : 'Sisa belum dibagi'}</div>
            </div>
          </div>
        </div>

        <!-- Category Allocation List -->
        <div class="card card-pad stack-sm">
          <div class="row-between" style="flex-wrap:wrap; gap:6px;">
            <h3 class="h3">Pos Anggaran Pengeluaran (${state.expenseCategories.length} Kategori)</h3>
            <span id="budget-autosave-status" class="badge badge-neutral text-xs">Tersimpan otomatis</span>
          </div>
          <div class="stack-sm">
            ${rowsHtml || `
              <div class="surface-subtle stack-sm" style="padding:24px; text-align:center; align-items:center;">
                <div class="text-sm font-bold">Belum ada kategori anggaran</div>
                <div class="text-xs muted" style="max-width:420px;">Gunakan formulir <strong>Buat Kategori Budget Pengeluaran</strong> di bawah untuk menambahkan kategori sesuai kebutuhan Anda.</div>
                <button id="btn-load-optional-template" class="btn btn-secondary btn-sm">Atau pakai contoh kategori umum (opsional)</button>
              </div>
            `}
          </div>
        </div>

        <!-- Hutang & Cicilan Budgeting Card -->
        <div class="card card-pad stack-sm">
          <div class="row-between" style="flex-wrap:wrap; gap:8px;">
            <div>
              <h3 class="h3">Cicilan &amp; Hutang (${s.debtRows.length})</h3>
              <div class="text-xs muted">Masukkan cicilan bulanan saat menyusun anggaran · Realisasi siklus ${formatRp(s.totalDebtPaidCycle)} / ${formatRp(s.debtTargetCycle)}</div>
            </div>
            <button type="button" id="btn-budget-add-debt" class="btn btn-secondary btn-sm">+ Tambah Hutang</button>
          </div>
          ${s.debtRows.length ? `
            <div class="stack-sm">
              ${s.debtRows.map(d => {
                const barPct = d.totalAmount > 0 ? d.remAllTimePct : d.remCyclePct;
                return `
                  <div class="budget-row-card" style="padding:12px;">
                    <div class="row-between" style="gap:8px; flex-wrap:wrap;">
                      <div class="row" style="gap:8px; min-width:0; flex:1;">
                        ${renderCategoryIcon(d, 'sm')}
                        <div style="min-width:0;">
                          <div class="font-bold text-sm budget-cat-name">${esc(d.name)}</div>
                          <div class="text-xs muted tabular">Sisa hutang: <strong class="text-debt">${formatRp(d.remaining)}</strong>${d.totalAmount > 0 ? ` / ${formatRp(d.totalAmount)}` : ''}</div>
                        </div>
                      </div>
                      <div class="input-prefix-wrap" style="width:160px;">
                        <span class="input-prefix">Rp</span>
                        <input type="text" inputmode="numeric" class="input input-sm input-with-prefix tabular budget-debt-input" data-debt-id="${esc(d.id)}" value="${d.targetCycle ? Number(d.targetCycle).toLocaleString('id-ID') : ''}" placeholder="Cicilan/bln" />
                      </div>
                    </div>
                    ${(d.totalAmount > 0 || d.targetCycle > 0 || d.actualCycle > 0) ? renderDebtBar(barPct, { animate: !introBudgetBarsDone }) : ''}
                  </div>
                `;
              }).join('')}
            </div>
          ` : `<div class="text-xs muted">Belum ada cicilan/hutang tercatat. Klik <strong>+ Tambah Hutang</strong> bila ada cicilan yang perlu dianggarkan.</div>`}
        </div>

        <!-- Inline Create Your Own Category Form -->
        <div class="card card-pad stack-sm">
          <div>
            <h3 class="h3">Buat Kategori Budget Pengeluaran</h3>
            <div class="text-xs muted">Ketik nama kategori &amp; nominal budget langsung di sini — simbol otomatis menyesuaikan atau pilih sendiri.</div>
          </div>
          <form id="form-quick-add-cat" class="stack-sm">
            <div class="quick-add-grid">
              <div class="stack-xs">
                <label for="quick-cat-name" class="text-xs muted font-bold">Nama Kategori</label>
                <input id="quick-cat-name" type="text" required class="input" placeholder="Misal: Makan, Kos, Bensin, Orang Tua..." />
              </div>
              <div class="stack-xs">
                <label for="quick-cat-group" class="text-xs muted font-bold">Kelompok (Opsional)</label>
                <select id="quick-cat-group" class="input">
                  <option value="Kebutuhan Pokok">Kebutuhan Pokok</option>
                  <option value="Tagihan Rutin">Tagihan Rutin</option>
                  <option value="Gaya Hidup">Gaya Hidup / Hiburan</option>
                  <option value="Keluarga">Keluarga / Sosial</option>
                  <option value="Proteksi">Proteksi / Kesehatan</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
              <div class="stack-xs">
                <label for="quick-cat-budget" class="text-xs muted font-bold">Budget Siklus Ini (Rp)</label>
                <div class="input-prefix-wrap">
                  <span class="input-prefix">Rp</span>
                  <input id="quick-cat-budget" type="text" inputmode="numeric" class="input input-with-prefix tabular" placeholder="0" />
                </div>
              </div>
              <button type="submit" class="btn btn-primary" style="height:39px;">+ Tambah</button>
            </div>
            <div class="stack-xs">
              <span class="text-xs muted font-bold">Simbol Kategori (Default: Auto)</span>
              ${renderIconPicker('', 'quick-cat-icon')}
            </div>
          </form>
        </div>

        <!-- Custom Income Categories -->
        <div class="card card-pad stack-sm">
          <h3 class="h3">Kategori Pemasukan Anda</h3>
          <div class="row-wrap">${incCatChips || `<span class="text-xs muted">Belum ada kategori pemasukan.</span>`}</div>
          <form id="form-add-inc-cat" class="row-wrap">
            <input id="new-inc-cat-name" type="text" required class="input input-sm" style="flex:1; min-width:180px;" placeholder="Tambah kategori pemasukan (misal: Freelance, Dividen)..." />
            <button type="submit" class="btn btn-secondary btn-sm">+ Tambah Pemasukan</button>
          </form>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 11B. TAB: TABUNGAN (ACHIEVEMENT — TERPISAH DARI PENGELUARAN & ANGGARAN)
  // =========================================================================
  function renderSavingsTab(cycle, s) {
    const incomeTarget = s.budgetObj.incomeTarget || 0;
    const savingsTxs = s.txs.filter(t => t.type === 'savings');

    const savingsBadgeHtml = s.savingsTarget > 0
      ? (s.savingsAchieved
        ? `<span class="badge badge-savings">Target Tercapai</span>`
        : `<span class="badge badge-neutral">Menuju Target</span>`)
      : (s.totalSavings > 0
        ? `<span class="badge badge-savings">Tercatat</span>`
        : `<span class="badge badge-neutral">Belum Diatur</span>`);

    const savingsRowsHtml = s.savingsGoalRows.map(g => {
      const sharePct = incomeTarget > 0 ? ((g.targetCycle / incomeTarget) * 100).toFixed(1) : '0.0';
      return `
        <div class="surface-subtle budget-cat-card" data-sav-goal-card="${esc(g.id)}">
          <div class="budget-cat-head">
            <div class="budget-cat-title-wrap" style="align-items:center; gap:10px;">
              ${renderCategoryIcon(g, 'md')}
              <div style="min-width:0; flex:1;">
                <div class="font-bold text-sm budget-cat-name">${esc(g.name)}</div>
                <div class="text-xs muted tabular">${g.totalTarget > 0 ? `Target akumulasi: ${formatRp(g.totalTarget)} · Terkumpul: ${formatRp(g.actualAllTime)} (${Math.round(g.pctAllTime)}%)` : (g.actualAllTime > 0 ? `Terkumpul total: ${formatRp(g.actualAllTime)}` : 'Pos tabungan (bukan pengeluaran)')}</div>
              </div>
            </div>
            <div class="row" style="gap:2px; flex-shrink:0;">
              <button class="btn btn-ghost btn-icon edit-sav-btn" data-sav-id="${esc(g.id)}" title="Edit pos tabungan">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
              </button>
              <button class="btn btn-danger-ghost btn-icon delete-sav-btn" data-sav-id="${esc(g.id)}" title="Hapus pos tabungan">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>
              </button>
            </div>
          </div>
          ${(g.targetCycle > 0 || g.actualCycle > 0) ? renderSavingsBar(g.pctCycle, { animate: !introSavingsBarsDone }) : ''}
          <div class="budget-cat-foot">
            <div class="row-wrap text-xs muted tabular" style="gap:6px;">
              <span>Realisasi siklus: <strong class="text-savings">${formatRp(g.actualCycle)}</strong></span>
              <span class="badge ${g.achievedCycle ? 'badge-savings' : 'badge-neutral'}">${g.achievedCycle ? 'Tercapai' : `${sharePct}% gaji`}</span>
            </div>
            <div class="input-prefix-wrap budget-cat-input-wrap">
              <span class="input-prefix">Rp</span>
              <input type="text" inputmode="numeric" class="input input-with-prefix tabular budget-sav-input" data-sav-id="${esc(g.id)}" value="${g.targetCycle ? g.targetCycle.toLocaleString('id-ID') : ''}" placeholder="0" />
            </div>
          </div>
        </div>
      `;
    }).join('');

    const savingsTxHtml = savingsTxs.length ? savingsTxs.map(t => {
      const cat = getCategoryById(t.categoryId, 'savings');
      return `
        <div class="row-between" style="padding:10px 0; border-bottom:1px solid var(--border); gap:10px;">
          <div class="row" style="align-items:center; gap:10px; min-width:0; flex:1;">
            ${renderTxIcon(t, cat)}
            <div style="min-width:0; flex:1;">
              <div class="font-bold text-sm budget-cat-name">${esc(t.description)}</div>
              <div class="row-wrap text-xs muted" style="margin-top:3px;">
                <span class="tabular">${formatDateID(t.date)}</span>
                <span class="badge badge-savings" style="font-size:10.5px; padding:1px 6px;">${esc(cat ? cat.name : 'Tabungan Umum')}</span>
              </div>
            </div>
          </div>
          <div class="row" style="gap:4px; align-items:center; flex-shrink:0;">
            <strong class="tabular text-sm text-savings">↗ ${formatRp(t.amount)}</strong>
            <button class="btn btn-ghost btn-icon edit-tx-btn" data-tx-id="${esc(t.id)}" title="Edit">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
            </button>
          </div>
        </div>
      `;
    }).join('') : `<div class="text-xs muted" style="text-align:center; padding:18px 0;">Belum ada setoran tabungan di siklus ini. Ketik <strong>nabung 500rb</strong> di chat atau klik <strong>+ Setor</strong>.</div>`;

    return `
      <div class="stack">
        <!-- Savings Achievement Summary -->
        <div class="savings-card">
          <div class="savings-card-head">
            <div class="savings-title-group">
              <span class="cat-icon-badge cat-icon-badge-sm tone-mint" aria-hidden="true">${CATEGORY_ICONS.piggy.svg}</span>
              <div style="min-width:0;">
                <div class="row" style="gap:6px; flex-wrap:wrap; align-items:center;">
                  <h2 class="h2" style="font-size:16px;">Achievement Tabungan</h2>
                  ${savingsBadgeHtml}
                </div>
                <div class="text-xs muted">Bukan bagian dari pengeluaran · ${esc(cycle.label)}</div>
              </div>
            </div>
            <button type="button" id="btn-savings-quick-deposit" class="btn btn-primary btn-sm">+ Setor</button>
          </div>

          <div class="savings-values">
            <div style="min-width:0;">
              <div class="kpi-label">Realisasi Nabung</div>
              <div class="savings-hero-val tabular text-savings">${formatRp(s.totalSavings)}</div>
            </div>
            <div class="savings-val-col-right" style="min-width:0;">
              <div class="kpi-label">Target Nabung</div>
              <div id="sav-tab-target-val" class="savings-hero-val tabular">${formatRp(s.savingsTarget)}</div>
            </div>
          </div>

          ${(s.savingsTarget > 0 || s.totalSavings > 0) ? renderSavingsBar(s.savingsPct, { large: true, animate: !introSavingsBarsDone }) : ''}

          <div class="row-between text-xs muted tabular" style="gap:8px; flex-wrap:wrap;">
            <span id="sav-tab-status-note">
              ${s.savingsTarget > 0
                ? (s.savingsAchieved
                  ? (s.savingsExcess > 0 ? `Mantap! Melebihi target <strong class="text-savings">+${formatRp(s.savingsExcess)}</strong>` : 'Target tabungan siklus ini tercapai.')
                  : `Sisa target siklus: <strong style="color:var(--text);">${formatRp(s.savingsRemaining)}</strong>`)
                : 'Atur target tabungan siklus ini di bawah.'}
            </span>
            <span>
              ${s.totalSavingsAllTime > 0 ? `Total terkumpul: <strong class="text-savings">${formatRp(s.totalSavingsAllTime)}</strong>` : ''}
            </span>
          </div>
        </div>

        <!-- Global Target + Real-time Auto-Save -->
        <div class="card card-pad stack-sm">
          <div class="row-between" style="flex-wrap:wrap; gap:6px;">
            <div>
              <h3 class="h3">Target Nabung Siklus Ini</h3>
              <div class="text-xs muted">Tersimpan otomatis saat Anda mengetik nominal.</div>
            </div>
            <span id="savings-autosave-status" class="badge badge-neutral text-xs">Tersimpan otomatis</span>
          </div>
          <div class="stack-xs">
            <label for="input-savings-target" class="text-xs muted font-bold">Target Nabung Global (Rp)</label>
            <div class="input-prefix-wrap">
              <span class="input-prefix">Rp</span>
              <input id="input-savings-target" type="text" inputmode="numeric" class="input input-with-prefix tabular" value="${s.budgetObj.savingsTarget ? s.budgetObj.savingsTarget.toLocaleString('id-ID') : ''}" placeholder="0" ${s.savingsTargetFromGoals ? 'disabled title="Otomatis dijumlah dari pos tabungan di bawah"' : ''} />
            </div>
            <div class="text-xs muted">${s.savingsTargetFromGoals ? 'Otomatis dijumlah dari target pos tabungan di bawah.' : 'Dipakai jika belum mengisi target per pos tabungan.'}</div>
          </div>
        </div>

        <!-- Pos Tabungan List -->
        <div class="card card-pad stack-sm">
          <div class="row-between" style="flex-wrap:wrap; gap:6px;">
            <h3 class="h3">Pos Tabungan (${s.savingsGoalRows.length})</h3>
          </div>
          <div class="stack-sm">
            ${savingsRowsHtml || `
              <div class="surface-subtle stack-xs" style="padding:18px; text-align:center; align-items:center;">
                <div class="text-xs muted">Belum ada pos tabungan khusus. Anda bisa cukup memakai Target Global di atas, atau membuat pos seperti Dana Darurat / Investasi.</div>
                <button type="button" id="btn-load-savings-template" class="btn btn-secondary btn-sm">Pakai contoh pos tabungan</button>
              </div>
            `}
          </div>
        </div>

        <!-- Add Savings Goal Form -->
        <div class="card card-pad stack-sm">
          <h3 class="h3">Tambah Pos Tabungan</h3>
          <form id="form-quick-add-savings" class="savings-add-grid">
            <div class="stack-xs">
              <label for="quick-sav-name" class="text-xs muted font-bold">Nama Pos Tabungan</label>
              <input id="quick-sav-name" type="text" required class="input" placeholder="Misal: Dana Darurat, Liburan..." />
            </div>
            <div class="stack-xs">
              <label for="quick-sav-cycle" class="text-xs muted font-bold">Target Siklus Ini (Rp)</label>
              <div class="input-prefix-wrap">
                <span class="input-prefix">Rp</span>
                <input id="quick-sav-cycle" type="text" inputmode="numeric" class="input input-with-prefix tabular" placeholder="0" />
              </div>
            </div>
            <div class="stack-xs">
              <label for="quick-sav-total" class="text-xs muted font-bold">Target Akumulasi (Opsional)</label>
              <div class="input-prefix-wrap">
                <span class="input-prefix">Rp</span>
                <input id="quick-sav-total" type="text" inputmode="numeric" class="input input-with-prefix tabular" placeholder="0" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary savings-add-btn" style="height:39px;">+ Tambah Pos</button>
          </form>
        </div>

        <!-- Cycle Savings Deposits History -->
        <div class="card card-pad stack-sm">
          <h3 class="h3">Riwayat Setoran Siklus Ini (${savingsTxs.length})</h3>
          <div>${savingsTxHtml}</div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 11C. TAB: HUTANG & CICILAN (TERPISAH DARI TABUNGAN & PENGELUARAN)
  // =========================================================================
  function renderDebtTab(cycle, s) {
    const debtTxs = s.txs.filter(t => t.type === 'debt');
    const debtBadgeHtml = s.totalDebt > 0 && s.totalDebtRemaining === 0
      ? `<span class="badge badge-success">Lunas</span>`
      : (s.debtAchieved
        ? `<span class="badge badge-debt">Cicilan Siklus Lunas</span>`
        : `<span class="badge badge-neutral">${s.debtRows.length} Pos</span>`);

    const debtRowsHtml = s.debtRows.length ? s.debtRows.map(d => {
      const barPct = d.totalAmount > 0 ? d.remAllTimePct : d.remCyclePct;
      const pctLabel = d.totalAmount > 0 ? `${Math.round(d.remAllTimePct)}% tersisa` : `${Math.round(d.remCyclePct)}% sisa siklus`;
      return `
        <div class="budget-row-card" style="padding:14px;">
          <div class="budget-cat-head">
            <div class="row" style="gap:10px; min-width:0; flex:1;">
              ${renderCategoryIcon(d, 'sm')}
              <div style="min-width:0; flex:1;">
                <div class="font-bold text-sm budget-cat-name">${esc(d.name)}</div>
                <div class="text-xs muted tabular">Sisa: <strong class="text-debt">${formatRp(d.remaining)}</strong>${d.totalAmount > 0 ? ` / ${formatRp(d.totalAmount)}` : ''}</div>
              </div>
            </div>
            <div class="row" style="gap:2px; flex-shrink:0;">
              <button class="btn btn-ghost btn-icon edit-debt-btn" data-debt-id="${esc(d.id)}" title="Edit hutang">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
              </button>
              <button class="btn btn-danger-ghost btn-icon delete-debt-btn" data-debt-id="${esc(d.id)}" title="Hapus hutang">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>
              </button>
            </div>
          </div>
          ${(d.totalAmount > 0 || d.targetCycle > 0 || d.actualCycle > 0) ? renderDebtBar(barPct, { animate: !introDebtBarsDone }) : ''}
          <div class="budget-cat-foot">
            <div class="row-wrap text-xs muted tabular" style="gap:6px;">
              <span>Realisasi siklus: <strong class="text-debt">${formatRp(d.actualCycle)}</strong></span>
              <span class="badge ${d.achievedCycle ? 'badge-debt' : 'badge-neutral'}">${d.achievedCycle ? 'Terbayar' : pctLabel}</span>
            </div>
            <div class="input-prefix-wrap budget-cat-input-wrap">
              <span class="input-prefix">Rp</span>
              <input type="text" inputmode="numeric" class="input input-with-prefix tabular debt-cycle-input" data-debt-id="${esc(d.id)}" value="${d.targetCycle ? d.targetCycle.toLocaleString('id-ID') : ''}" placeholder="0" />
            </div>
          </div>
        </div>
      `;
    }).join('') : `
      <div class="surface-subtle stack-xs" style="padding:18px; text-align:center; align-items:center;">
        <div class="text-xs muted">Belum ada daftar hutang / cicilan. Tambahkan di formulir di bawah atau klik <strong>+ Tambah Hutang</strong>.</div>
      </div>
    `;

    const debtTxHtml = debtTxs.length ? debtTxs.map(t => {
      const cat = getCategoryById(t.categoryId, 'debt');
      return `
        <div class="row-between" style="padding:10px 0; border-bottom:1px solid var(--border); gap:10px;">
          <div class="row" style="align-items:center; gap:10px; min-width:0; flex:1;">
            ${renderTxIcon(t, cat)}
            <div style="min-width:0; flex:1;">
              <div class="font-bold text-sm budget-cat-name">${esc(t.description)}</div>
              <div class="row-wrap text-xs muted" style="margin-top:3px;">
                <span class="tabular">${formatDateID(t.date)}</span>
                <span class="badge badge-debt" style="font-size:10.5px; padding:1px 6px;">${esc(cat ? cat.name : 'Cicilan Umum')}</span>
              </div>
            </div>
          </div>
          <div class="row" style="gap:4px; align-items:center; flex-shrink:0;">
            <strong class="tabular text-sm text-debt">-${formatRp(t.amount)}</strong>
            <button class="btn btn-ghost btn-icon edit-tx-btn" data-tx-id="${esc(t.id)}" title="Edit">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
            </button>
          </div>
        </div>
      `;
    }).join('') : `<div class="text-xs muted" style="text-align:center; padding:18px 0;">Belum ada pembayaran cicilan di siklus ini. Ketik <strong>bayar cicilan 500rb</strong> di chat atau klik <strong>+ Bayar Cicilan</strong>.</div>`;

    return `
      <div class="stack">
        <!-- Debt Summary Card -->
        <div class="debt-card">
          <div class="savings-card-head">
            <div class="savings-title-group">
              <span class="cat-icon-badge cat-icon-badge-sm tone-rose" aria-hidden="true">${CATEGORY_ICONS.credit.svg}</span>
              <div style="min-width:0;">
                <div class="row" style="gap:6px; flex-wrap:wrap; align-items:center;">
                  <h2 class="h2" style="font-size:16px;">Hutang &amp; Cicilan</h2>
                  ${debtBadgeHtml}
                </div>
                <div class="text-xs muted">Terpisah dari pengeluaran · ${esc(cycle.label)}</div>
              </div>
            </div>
            <div class="row-wrap" style="gap:6px;">
              <button type="button" id="btn-debt-quick-pay" class="btn btn-primary btn-sm">+ Bayar Cicilan</button>
              <button type="button" id="btn-debt-add-modal" class="btn btn-secondary btn-sm">+ Tambah Hutang</button>
            </div>
          </div>

          <div class="debt-values">
            <div class="debt-val-col">
              <div class="kpi-label">Total Hutang</div>
              <div class="debt-val-num tabular">${formatRp(s.totalDebt)}</div>
            </div>
            <div class="debt-val-col">
              <div class="kpi-label">Realisasi Cicilan</div>
              <div class="debt-val-num tabular text-debt">${formatRp(s.totalDebtPaidCycle)}</div>
              <div class="text-xs muted tabular">dari <span id="debt-tab-target-val">${formatRp(s.debtTargetCycle)}</span></div>
            </div>
            <div class="debt-val-col">
              <div class="kpi-label">Sisa Hutang</div>
              <div class="debt-val-num tabular">${formatRp(s.totalDebtRemaining)}</div>
            </div>
          </div>

          ${(s.totalDebt > 0 || s.debtTargetCycle > 0 || s.totalDebtPaidCycle > 0) ? renderDebtBar(s.debtRemainingPct, { large: true, animate: !introDebtBarsDone }) : ''}
        </div>

        <!-- Debt List -->
        <div class="card card-pad stack-sm">
          <div class="row-between" style="flex-wrap:wrap; gap:6px;">
            <div>
              <h3 class="h3">Daftar Hutang &amp; Cicilan (${s.debtRows.length})</h3>
              <div class="text-xs muted">Nominal cicilan bulanan tersimpan otomatis saat diketik.</div>
            </div>
            <span id="debt-autosave-status" class="badge badge-neutral text-xs">Tersimpan otomatis</span>
          </div>
          <div class="stack-sm">${debtRowsHtml}</div>
        </div>

        <!-- Add Debt Inline Form -->
        <div class="card card-pad stack-sm">
          <h3 class="h3">Tambah Hutang / Cicilan</h3>
          <form id="form-quick-add-debt" class="savings-add-grid">
            <div class="stack-xs">
              <label for="quick-debt-name" class="text-xs muted font-bold">Nama Hutang / Cicilan</label>
              <input id="quick-debt-name" type="text" required class="input" placeholder="Misal: Cicilan Motor, KPR..." />
            </div>
            <div class="stack-xs">
              <label for="quick-debt-total" class="text-xs muted font-bold">Total Hutang (Rp)</label>
              <div class="input-prefix-wrap">
                <span class="input-prefix">Rp</span>
                <input id="quick-debt-total" type="text" inputmode="numeric" class="input input-with-prefix tabular" placeholder="0" />
              </div>
            </div>
            <div class="stack-xs">
              <label for="quick-debt-monthly" class="text-xs muted font-bold">Cicilan / Bulan (Rp)</label>
              <div class="input-prefix-wrap">
                <span class="input-prefix">Rp</span>
                <input id="quick-debt-monthly" type="text" inputmode="numeric" class="input input-with-prefix tabular" placeholder="0" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary savings-add-btn" style="height:39px;">+ Tambah</button>
          </form>
        </div>

        <!-- Cycle Debt Payments History -->
        <div class="card card-pad stack-sm">
          <h3 class="h3">Riwayat Pembayaran Cicilan Siklus Ini (${debtTxs.length})</h3>
          <div>${debtTxHtml}</div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 12. TAB 3: TRANSAKSI (KELOMPOK PER MINGGU, TANPA SCROLL SAMPING)
  // =========================================================================
  const txWeekOpenMap = {}; // key: `${cycle.key}:w${weekNum}` -> boolean

  function groupTransactionsByCycleWeek(txs, cycle) {
    const groupsMap = new Map();
    for (const t of txs) {
      const offsetDays = Math.max(0, daysBetweenISO(t.date, cycle.start));
      const weekNum = Math.floor(offsetDays / 7) + 1;
      if (!groupsMap.has(weekNum)) {
        const wStart = addDays(cycle.start, (weekNum - 1) * 7);
        const wEndRaw = addDays(cycle.start, weekNum * 7 - 1);
        const wEnd = wEndRaw > cycle.end ? cycle.end : wEndRaw;
        groupsMap.set(weekNum, { weekNum, start: wStart, end: wEnd, items: [], expense: 0, income: 0, savings: 0 });
      }
      const g = groupsMap.get(weekNum);
      g.items.push(t);
      if (t.type === 'income') g.income += t.amount;
      else if (t.type === 'savings') g.savings += t.amount;
      else if (t.type === 'transfer') { /* transfer does not count as expense/income */ }
      else g.expense += t.amount;
    }
    return Array.from(groupsMap.values()).sort((a, b) => b.weekNum - a.weekNum);
  }

  function renderTransactionsTab(cycle, s) {
    const filtered = s.txs.filter(t => {
      if (txFilters.type !== 'all' && t.type !== txFilters.type) return false;
      if (txFilters.category === 'uncategorized') { if (t.categoryId) return false; }
      else if (txFilters.category !== 'all') { if (t.categoryId !== txFilters.category) return false; }
      if (txFilters.search.trim()) {
        const q = txFilters.search.toLowerCase();
        const hit = (t.description || '').toLowerCase().includes(q) ||
                    (t.rawDescription || '').toLowerCase().includes(q) ||
                    String(t.amount).includes(q);
        if (!hit) return false;
      }
      return true;
    });

    const catFilterOptions = `
      <option value="all" ${txFilters.category === 'all' ? 'selected' : ''}>Semua Kategori</option>
      <option value="uncategorized" ${txFilters.category === 'uncategorized' ? 'selected' : ''}>Belum Dikategorikan (${s.uncatTotalCount})</option>
      <optgroup label="Kategori Pengeluaran">
        ${state.expenseCategories.map(c => `<option value="${esc(c.id)}" ${txFilters.category === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
      </optgroup>
      <optgroup label="Pos Tabungan (Achievement)">
        ${(state.savingsGoals || []).map(c => `<option value="${esc(c.id)}" ${txFilters.category === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
      </optgroup>
      <optgroup label="Hutang &amp; Cicilan">
        ${(state.debts || []).map(c => `<option value="${esc(c.id)}" ${txFilters.category === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
      </optgroup>
      <optgroup label="Kategori Pemasukan">
        ${state.incomeCategories.map(c => `<option value="${esc(c.id)}" ${txFilters.category === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
      </optgroup>
    `;

    const fExp = filtered.filter(t => t.type === 'expense').reduce((a, b) => a + b.amount, 0);
    const fInc = filtered.filter(t => t.type === 'income').reduce((a, b) => a + b.amount, 0);
    const fSav = filtered.filter(t => t.type === 'savings').reduce((a, b) => a + b.amount, 0);
    const isFiltering = Boolean(txFilters.search.trim() || txFilters.type !== 'all' || txFilters.category !== 'all');
    const weeks = groupTransactionsByCycleWeek(filtered, cycle);

    const weeksHtml = weeks.map((w, idx) => {
      const wkKey = `${cycle.key}:w${w.weekNum}`;
      const isOpen = isFiltering
        ? true
        : (txWeekOpenMap[wkKey] !== undefined ? txWeekOpenMap[wkKey] : idx === 0);

      const itemsHtml = w.items.map(t => {
        if (t.type === 'transfer') {
          return `
            <div class="tx-row" data-tx-row="${esc(t.id)}">
              <div class="tx-row-top">
                <span class="tx-row-icon" style="background:var(--primary-soft, #eef2ff); color:var(--primary); display:inline-flex; align-items:center; justify-content:center; border-radius:10px; width:34px; height:34px; font-weight:700;">⇄</span>
                <div style="min-width:0; flex:1;" title="${esc(t.rawDescription || t.description)}">
                  <div class="font-bold text-sm budget-cat-name">${esc(t.description || (`Transfer ${getWalletName(t.fromWalletId)} → ${getWalletName(t.toWalletId)}`))}</div>
                </div>
                <div class="tabular font-bold text-sm" style="white-space:nowrap; flex-shrink:0;">
                  ${formatRp(t.amount)}
                </div>
              </div>
              <div class="tx-row-bottom">
                <span class="text-xs muted tabular" style="white-space:nowrap;">${formatDateID(t.date)}</span>
                <span class="badge badge-primary" style="font-size:10.5px; padding:2px 6px;">Transfer</span>
                <span class="wallet-pill">${esc(getWalletName(t.fromWalletId))} → ${esc(getWalletName(t.toWalletId))}</span>
                <div class="row" style="gap:2px; flex-shrink:0; margin-left:auto;">
                  <button class="btn btn-ghost btn-icon edit-tx-btn" data-tx-id="${esc(t.id)}" title="Edit">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                  </button>
                  <button class="btn btn-danger-ghost btn-icon delete-tx-btn" data-tx-id="${esc(t.id)}" title="Hapus">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>
                  </button>
                </div>
              </div>
            </div>
          `;
        }
        const cats = getCategoryListForType(t.type);
        const cat = getCategoryById(t.categoryId, t.type);
        const needsCat = !t.categoryId && t.type !== 'savings' && t.type !== 'debt';
        const amtCls = t.type === 'income' ? 'text-success' : (t.type === 'savings' ? 'text-savings' : (t.type === 'debt' ? 'text-debt' : ''));
        const amtPrefix = t.type === 'income' ? '+' : (t.type === 'savings' ? '↗ ' : '-');
        const placeholderOpt = t.type === 'savings' ? '-- Pos Tabungan (Umum) --' : (t.type === 'debt' ? '-- Cicilan (Umum) --' : '-- Pilih Kategori --');
        return `
          <div class="tx-row" data-tx-row="${esc(t.id)}">
            <div class="tx-row-top">
              <span class="tx-row-icon">${renderTxIcon(t, cat)}</span>
              <div style="min-width:0; flex:1;" title="${esc(t.rawDescription || t.description)}">
                <div class="font-bold text-sm budget-cat-name">${esc(t.description)}</div>
              </div>
              <div class="tabular font-bold text-sm ${amtCls}" style="white-space:nowrap; flex-shrink:0;">
                ${amtPrefix}${formatRp(t.amount)}
              </div>
            </div>
            <div class="tx-row-bottom">
              <span class="text-xs muted tabular" style="white-space:nowrap;">${formatDateID(t.date)}</span>
              ${t.type === 'savings' ? `<span class="badge badge-savings" style="font-size:10.5px; padding:2px 6px;">Tabungan</span>` : ''}
              <span class="wallet-pill">${esc(getWalletName(t.walletId))}</span>
              <select class="input input-sm tx-cat-select inline-tx-cat" style="${needsCat ? 'border-color:var(--warning); font-weight:600;' : ''}" data-tx-id="${esc(t.id)}" aria-label="Kategori ${esc(t.description)}">
                <option value="">${placeholderOpt}</option>
                ${cats.map(c => `<option value="${esc(c.id)}" ${t.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
              </select>
              <div class="row" style="gap:2px; flex-shrink:0;">
                <button class="btn btn-ghost btn-icon edit-tx-btn" data-tx-id="${esc(t.id)}" title="Edit">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                </button>
                <button class="btn btn-danger-ghost btn-icon delete-tx-btn" data-tx-id="${esc(t.id)}" title="Hapus">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('');

      return `
        <details class="card tx-week-group" data-week-key="${esc(wkKey)}" ${isOpen ? 'open' : ''}>
          <summary class="tx-week-head">
            <div style="min-width:0; flex:1;">
              <div class="row" style="gap:6px; align-items:center;">
                <strong class="text-sm">Minggu ${w.weekNum}</strong>
                <span class="badge badge-neutral" style="font-size:11px; padding:1px 7px;">${w.items.length}</span>
              </div>
              <div class="text-xs muted tabular" style="margin-top:2px;">${formatDateID(w.start)} – ${formatDateID(w.end)}</div>
            </div>
            <div class="row" style="gap:8px; flex-shrink:0;">
              <div class="text-right tabular">
                ${w.expense > 0 ? `<div class="font-bold text-xs">-${formatRp(w.expense)}</div>` : ''}
                ${w.income > 0 ? `<div class="font-bold text-xs text-success">+${formatRp(w.income)}</div>` : ''}
                ${w.savings > 0 ? `<div class="font-bold text-xs text-savings">↗ ${formatRp(w.savings)}</div>` : ''}
              </div>
              <svg class="tx-week-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
            </div>
          </summary>
          <div class="tx-row-list">
            ${itemsHtml}
          </div>
        </details>
      `;
    }).join('');

    return `
      <div class="stack">
        <div class="card card-pad stack-xs">
          <div class="row-wrap">
            <input id="tx-search" type="search" class="input input-sm" style="flex:1; min-width:170px;" placeholder="Cari keterangan atau nominal..." value="${esc(txFilters.search)}" />
            <select id="tx-filter-type" class="input input-sm" style="width:auto;">
              <option value="all" ${txFilters.type === 'all' ? 'selected' : ''}>Semua Tipe</option>
              <option value="expense" ${txFilters.type === 'expense' ? 'selected' : ''}>Pengeluaran</option>
              <option value="savings" ${txFilters.type === 'savings' ? 'selected' : ''}>Tabungan</option>
              <option value="income" ${txFilters.type === 'income' ? 'selected' : ''}>Pemasukan</option>
              <option value="transfer" ${txFilters.type === 'transfer' ? 'selected' : ''}>Transfer Dompet</option>
            </select>
            <select id="tx-filter-cat" class="input input-sm" style="width:auto;">${catFilterOptions}</select>
          </div>
          <div class="row-between" style="flex-wrap:wrap; gap:8px;">
            <span class="text-xs tabular muted">${filtered.length} transaksi</span>
            <div class="row-wrap text-xs tabular muted" style="gap:8px;">
              ${fInc > 0 ? `<span class="text-success font-bold">+${formatRp(fInc)}</span>` : ''}
              ${fSav > 0 ? `<span class="text-savings font-bold">↗ ${formatRp(fSav)}</span>` : ''}
              <span class="font-bold" style="color:var(--text);">-${formatRp(fExp)}</span>
            </div>
          </div>
        </div>

        ${weeksHtml || `<div class="card card-pad text-xs muted" style="text-align:center; padding:32px;">Belum ada transaksi pada siklus ini.</div>`}

        <div id="tx-import-section" class="stack-sm" style="margin-top:8px;">
          ${renderMyBCATab(cycle)}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 13. TAB 4: IMPOR MUTASI myBCA (BULAN BERJALAN & BULAN LALU)
  // =========================================================================
  function renderMyBCATab(cycle) {
    const selectedRows = importStaging.filter(r => r.selected);
    const totalDB = selectedRows.filter(r => r.type === 'expense').reduce((a, b) => a + b.amount, 0);
    const totalCR = selectedRows.filter(r => r.type === 'income').reduce((a, b) => a + b.amount, 0);
    const dupCount = importStaging.filter(r => r.isDuplicate).length;
    const suggCount = importStaging.filter(r => !r.categoryId && r.suggestedCategoryId).length;

    const stagingHtml = importStaging.length > 0 ? `
      <div class="card card-pad stack-sm">
        <div class="row-between">
          <div>
            <div class="row-wrap">
              <h3 class="h2">Hasil Scan (${importStaging.length} transaksi)</h3>
              ${importMeta ? `<span class="badge badge-primary">${esc(importMeta.format)}</span>` : ''}
              ${dupCount > 0 ? `<span class="badge badge-warning">${dupCount} duplikat dilewati</span>` : ''}
            </div>
            <div class="text-xs muted" style="margin-top:3px;">Kategori yang cocok sudah <strong>otomatis dipilih</strong>. Tinggal cek sekilas atau ubah jika perlu, lalu simpan.</div>
          </div>
          <div class="row-wrap">
            <button id="btn-clear-staging" class="btn btn-ghost btn-sm">Bersihkan</button>
            <button id="btn-commit-import" class="btn btn-primary btn-sm">Masukkan <span id="imp-commit-count">${selectedRows.length}</span> ke Realisasi</button>
          </div>
        </div>

        <div class="three-col">
          <div class="surface-subtle row-between" style="padding:10px 12px;">
            <label class="row text-xs muted" style="cursor:pointer; gap:7px;">
              <input id="imp-check-all" type="checkbox" ${selectedRows.length === importStaging.length ? 'checked' : ''} />
              <span>Dipilih</span>
            </label>
            <strong id="imp-sel-count" class="tabular">${selectedRows.length} / ${importStaging.length}</strong>
          </div>
          <div class="surface-subtle row-between" style="padding:10px 12px;">
            <span class="text-xs muted">Total Pengeluaran</span>
            <strong id="imp-total-db" class="tabular text-error">-${formatRp(totalDB)}</strong>
          </div>
          <div class="surface-subtle row-between" style="padding:10px 12px;">
            <span class="text-xs muted">Total Pemasukan</span>
            <strong id="imp-total-cr" class="tabular text-success">+${formatRp(totalCR)}</strong>
          </div>
        </div>

        <div class="imp-card-list">
          ${importStaging.map(r => {
            const cats = getCategoryListForType(r.type);
            const cat = getCategoryById(r.categoryId, r.type);
            const needsCat = !r.categoryId;
            const badgeCls = r.type === 'income' ? 'badge-success' : (r.type === 'savings' ? 'badge-savings' : 'badge-error');
            const shortLbl = r.type === 'income' ? 'Masuk' : (r.type === 'savings' ? 'Tabung' : 'Keluar');
            const amtCls = r.type === 'income' ? 'text-success' : (r.type === 'savings' ? 'text-savings' : '');
            const amtPrefix = r.type === 'income' ? '+' : (r.type === 'savings' ? '↗ ' : '-');
            return `
              <div class="surface-subtle imp-card ${!r.selected ? 'imp-card-muted' : ''}" data-card-id="${esc(r.tempId)}">
                <div class="imp-card-top">
                  <input type="checkbox" class="imp-row-check" data-temp-id="${esc(r.tempId)}" ${r.selected ? 'checked' : ''} aria-label="Pilih transaksi" />
                  <span class="imp-card-icon" data-icon-for="${esc(r.tempId)}">${renderTxIcon(r, cat)}</span>
                  <input type="text" class="input input-sm imp-desc-input" style="flex:1; min-width:0;" data-temp-id="${esc(r.tempId)}" value="${esc(r.description)}" title="${esc(r.rawDescription)}" />
                  <strong class="tabular text-sm ${amtCls}" style="white-space:nowrap;">
                    ${amtPrefix}${formatRp(r.amount)}
                  </strong>
                </div>
                <div class="imp-card-bottom">
                  <div class="row" style="gap:6px; flex-shrink:0;">
                    <span class="text-xs muted tabular">${formatDateID(r.date)}</span>
                    ${r.isDuplicate ? `<span class="badge badge-warning">Duplikat</span>` : ''}
                    <button type="button" class="badge ${badgeCls} imp-toggle-type" style="border:none; cursor:pointer; padding:4px 8px;" data-temp-id="${esc(r.tempId)}" title="Klik untuk tukar Pengeluaran / Pemasukan / Tabungan">
                      ${shortLbl} ⇄
                    </button>
                  </div>
                  <select class="input input-sm imp-cat-select" style="flex:1; min-width:140px; ${needsCat && r.type !== 'savings' ? 'border-color:var(--warning);' : ''}" data-temp-id="${esc(r.tempId)}">
                    <option value="">${r.type === 'savings' ? '-- Pos Tabungan (Umum) --' : '-- Pilih Kategori --'}</option>
                    ${cats.map(c => `<option value="${esc(c.id)}" ${r.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
                  </select>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    ` : '';

    const ocrProgressHtml = ocrBusy ? `
      <div id="ocr-progress-box" class="surface-subtle stack-xs" style="padding:12px 14px; border-color:var(--primary);">
        <div class="row-between text-xs">
          <strong id="ocr-status-label">${esc(ocrStatusText || 'Memindai screenshot myBCA...')}</strong>
          <span id="ocr-pct-label" class="tabular font-bold">${ocrProgressPct}%</span>
        </div>
        <div class="progress-track progress-track-sm">
          <div id="ocr-progress-fill" class="progress-fill" style="width:${ocrProgressPct}%; background:var(--pace-fill-safe);"></div>
        </div>
      </div>
    ` : '';

    return `
      <div class="stack">
        <!-- Direct JPG / PNG Screenshot Scanner for myBCA Mobile -->
        <div class="card card-pad stack-sm">
          <div class="row-between">
            <div>
              <h2 class="h2">Import Transaksi (Screenshot Mutasi)</h2>
              <div class="text-xs muted">Unggah screenshot daftar mutasi (misal myBCA <em>Account Transactions</em>) — bisa pilih beberapa gambar sekaligus.</div>
            </div>
            <div class="row-wrap text-xs" style="gap:8px; align-items:center;">
              <button type="button" id="btn-open-desc-rules" class="btn btn-secondary btn-sm" title="Atur kamus kode mutasi jadi nama transaksi yang jelas">Kamus Nama${(state.descriptionRules || []).length ? ` (${state.descriptionRules.length})` : ''}</button>
              <button type="button" id="btn-open-mp-crosscheck" class="btn btn-secondary btn-sm" title="Cocokkan transaksi Tokopedia & Shopee dengan daftar item pesanan">Cek Item Tokped/Shopee</button>
              <label for="mybca-year-select" class="muted">Tahun:</label>
              <select id="mybca-year-select" class="input input-sm tabular" style="width:auto;">
                ${[cycle.year - 1, cycle.year, cycle.year + 1].map(y => `<option value="${y}" ${y === cycle.year ? 'selected' : ''}>${y}</option>`).join('')}
              </select>
            </div>
          </div>

          <label id="mybca-img-dropzone" for="mybca-img-input" class="dropzone" style="padding:24px 16px; border-color:var(--border-strong); background:var(--hero-bg); ${ocrBusy ? 'opacity:0.6; pointer-events:none;' : ''}">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="color:var(--success);">
              <rect x="3" y="3" width="18" height="18" rx="3"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <polyline points="21 15 16 10 5 21"></polyline>
            </svg>
            <div class="font-bold text-sm">Pilih Screenshot Mutasi myBCA (.JPG / .PNG)</div>
            <div class="text-xs muted" style="max-width:460px;">100% diproses lokal di HP/PC Anda (gambar tidak pernah dikirim ke server). Otomatis baca <strong>PEND</strong>, tanggal <strong>dd/mm/yyyy</strong>, nama transaksi bersih, nominal <strong>IDR</strong>, dan warna merah/hijau untuk pisahkan Pengeluaran &amp; Pemasukan.</div>
            <span class="btn btn-primary btn-sm" style="margin-top:4px;">Pilih Gambar dari Galeri</span>
            <input id="mybca-img-input" type="file" accept="image/*" multiple class="hidden" />
          </label>

          ${ocrProgressHtml}
        </div>

        ${stagingHtml}
      </div>
    `;
  }

  // =========================================================================
  // 14. TAB 5: JADWAL GAJIAN, CLOUD SYNC (HP ↔ PC) & BACKUP
  // =========================================================================
  function renderScheduleTab() {
    const cycle = getCycleInfo(selectedCycle.year, selectedCycle.month);
    const nextYM = shiftMonth(cycle.year, cycle.month, 1);
    const nextKey = `${nextYM.year}-${pad2(nextYM.month)}`;
    const nextPd = getPaydayForMonth(nextYM.year, nextYM.month);
    const isNextOverride = Boolean(state.paydayOverrides[nextKey]);
    const isSyncReady = Boolean(syncConfig.url && syncConfig.pin);
    const lastSyncLabel = formatDateTimeID(syncConfig.lastSyncedAt);

    return `
      <div class="stack">
        <!-- SIMPLE NEXT PAYDAY SETTING -->
        <div class="card card-pad stack-sm">
          <div>
            <h2 class="h2">Tanggal Gajian Bulan Berikutnya</h2>
            <div class="text-xs muted">Siklus aktif: <strong class="tabular">${formatDateID(cycle.start)} – ${formatDateID(cycle.end)}</strong>. Ubah tanggal gajian berikutnya jika ada penyesuaian.</div>
          </div>

          <form id="form-next-payday" class="row-wrap" style="align-items:flex-end; gap:10px;">
            <div class="stack-xs" style="flex:1; min-width:190px;">
              <label class="text-xs muted font-bold">Gajian ${MONTH_NAMES[nextYM.month - 1]} ${nextYM.year} (dd/mm/yyyy)</label>
              ${renderDateInput('next-payday-date', nextPd.date, '', true)}
            </div>
            <button type="submit" class="btn btn-primary btn-sm" style="height:39px;">Simpan Tanggal</button>
            ${isNextOverride ? `<button type="button" id="btn-reset-next-payday" class="btn btn-secondary btn-sm" style="height:39px;">Reset ke Default</button>` : ''}
          </form>
        </div>

        <!-- CLOUD SYNC CARD (HP <-> KOMPUTER) -->
        <div class="card card-pad stack-sm">
          <div class="row-between" style="flex-wrap:wrap; gap:8px;">
            <div>
              <div class="row-wrap">
                <h2 class="h2">Sinkronisasi Cloud (HP ↔ Komputer)</h2>
                <span class="badge ${isSyncReady ? (lastSyncError ? 'badge-warning' : 'badge-success') : 'badge-neutral'}">${isSyncReady ? (lastSyncError ? 'Perlu Dicek' : 'Terhubung') : 'Belum Diatur'}</span>
              </div>
              <div class="text-xs muted" style="margin-top:2px;">Data tersimpan di Google Sheet milik Anda sendiri sehingga otomatis sinkron antara HP dan komputer.</div>
            </div>
            <button id="btn-show-sync-guide" class="btn btn-secondary btn-sm">Panduan &amp; Kode Script</button>
          </div>

          <form id="form-sync-config" class="stack-sm">
            <div class="two-col" style="gap:10px;">
              <div class="stack-xs">
                <label for="sync-url" class="text-xs muted font-bold">URL Web App Google Apps Script</label>
                <input id="sync-url" type="url" class="input input-sm" value="${esc(syncConfig.url)}" placeholder="https://script.google.com/macros/s/.../exec" />
              </div>
              <div class="stack-xs">
                <label for="sync-pin" class="text-xs muted font-bold">PIN Rahasia (harus sama dengan di Script)</label>
                <input id="sync-pin" type="password" class="input input-sm" value="${esc(syncConfig.pin)}" placeholder="Misal: 1234" />
              </div>
            </div>

            <div class="row-between" style="flex-wrap:wrap; gap:8px;">
              <label class="row text-xs" style="cursor:pointer;">
                <input id="sync-auto" type="checkbox" ${syncConfig.autoSync ? 'checked' : ''} />
                <span><strong>Auto-Sync otomatis</strong> (terakhir: ${esc(lastSyncLabel)})</span>
              </label>
              <div class="row-wrap">
                <button type="submit" class="btn btn-primary btn-sm">Simpan &amp; Sinkronkan</button>
                ${isSyncReady ? `
                  <button type="button" id="btn-sync-push" class="btn btn-secondary btn-sm">Kirim ke Cloud</button>
                  <button type="button" id="btn-sync-pull" class="btn btn-secondary btn-sm">Tarik dari Cloud</button>
                  <button type="button" id="btn-copy-sync-code" class="btn btn-ghost btn-sm">Salin Kode ke HP/PC Lain</button>
                ` : `
                  <button type="button" id="btn-paste-sync-code" class="btn btn-ghost btn-sm">Tempel Kode dari Perangkat Lain</button>
                `}
              </div>
            </div>
          </form>
          ${lastSyncError ? `
            <div class="surface-subtle text-xs" style="padding:10px 12px; border-left:3px solid var(--danger, #dc2626); color:var(--danger, #dc2626);">
              <strong>Error Sync Terakhir:</strong> ${esc(lastSyncError)}
            </div>
          ` : ''}
        </div>

        <!-- BACKUP & EXPORT -->
        <div class="card card-pad stack-sm">
          <h3 class="h3">PWA Offline &amp; Backup Manual</h3>
          <div class="surface-subtle text-xs" style="padding:10px 12px;">
            <div><strong>Status Offline:</strong> <span class="muted">${esc(swStatusText)}</span></div>
            <div class="muted" style="margin-top:4px;">
              • <strong>iPhone (Safari):</strong> ketuk ikon <strong>Bagikan (Share) ↑</strong> → <strong>Tambah ke Layar Utama</strong>.<br />
              • <strong>Android (Chrome):</strong> ketuk menu <strong>⋮</strong> → <strong>Tambahkan ke Layar Utama / Install App</strong>.
            </div>
          </div>
          <div class="row-wrap">
            <button id="btn-export-json" class="btn btn-secondary btn-sm">Unduh Backup (.JSON)</button>
            <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
              Pulihkan Backup (.JSON)
              <input id="input-import-json" type="file" accept=".json,application/json" class="hidden" />
            </label>
            <button id="btn-export-csv" class="btn btn-secondary btn-sm">Ekspor Siklus (.CSV)</button>
          </div>
          <div class="divider"></div>
          <div class="row-wrap">
            <button id="btn-reset-empty" class="btn btn-danger-ghost btn-sm">Hapus Semua Transaksi</button>
          </div>
        </div>
      </div>
    `;
  }

  function openSettingsModal() {
    const cycle = getCycleInfo(selectedCycle.year, selectedCycle.month);
    const nextYM = shiftMonth(cycle.year, cycle.month, 1);
    const nextKey = `${nextYM.year}-${pad2(nextYM.month)}`;
    const nextPd = getPaydayForMonth(nextYM.year, nextYM.month);
    const isNextOverride = Boolean(state.paydayOverrides[nextKey]);
    const fbConfigured = isFirebaseConfigured();
    const loggedIn = Boolean(currentUser);
    const lastSyncLabel = formatDateTimeID(syncConfig.lastSyncedAt);

    openModal(`
      <div class="stack-sm">
        <div class="row-between">
          <h3 class="h2">Pengaturan</h3>
          <button type="button" id="modal-close-x" class="btn btn-ghost btn-icon" aria-label="Tutup">✕</button>
        </div>

        <!-- 1. Akun Google & Database Online -->
        <div class="settings-section">
          <div class="row-between" style="flex-wrap:wrap; gap:6px;">
            <div class="row-wrap" style="gap:6px; align-items:center;">
              <span class="font-bold text-sm">Akun Google &amp; Database Online</span>
              <span class="badge ${loggedIn ? (lastSyncError ? 'badge-warning' : 'badge-success') : 'badge-neutral'}">${loggedIn ? (lastSyncError ? 'Perlu Dicek' : 'Terhubung') : 'Lokal'}</span>
              ${isCurrentUserAdmin() ? `<span class="badge badge-primary">Admin</span>` : ''}
            </div>
            ${loggedIn ? `<span class="text-xs muted">${esc(currentUser.email || '')}</span>` : ''}
          </div>

          ${loggedIn ? `
            <div class="text-xs muted">Data otomatis tersimpan &amp; sinkron per akun Google (terakhir: ${esc(lastSyncLabel)}).</div>
            <div class="row-wrap" style="gap:6px;">
              <button type="button" id="btn-fb-sync-now" class="btn btn-primary btn-sm">Sinkronkan Sekarang</button>
              <button type="button" id="btn-fb-pull-now" class="btn btn-secondary btn-sm">Tarik dari Database</button>
              <button type="button" id="btn-fb-logout" class="btn btn-danger-ghost btn-sm">Keluar</button>
            </div>
          ` : (fbConfigured ? `
            <div class="text-xs muted">Masuk dengan akun Google Anda agar data tersimpan aman di database online dan sinkron di semua perangkat.</div>
            <div class="row-wrap" style="gap:6px;">
              <button type="button" id="btn-fb-login" class="btn btn-primary btn-sm">Masuk dengan Google</button>
            </div>
          ` : `
            <div class="text-xs muted">Tempel <code>firebaseConfig</code> dari Firebase Console (1x saja untuk menghubungkan Login Google &amp; Firestore):</div>
            <form id="form-fb-config" class="stack-xs">
              <textarea id="fb-config-input" rows="3" class="input input-sm" style="font-family:monospace; font-size:11px;" placeholder='{ apiKey: "...", authDomain: "...", projectId: "...", ... }'></textarea>
              <div class="row-between" style="flex-wrap:wrap; gap:6px;">
                <span class="text-xs muted">Firebase Console → Project Settings → Your Apps</span>
                <button type="submit" class="btn btn-primary btn-sm">Simpan &amp; Aktifkan</button>
              </div>
            </form>
          `)}
          ${lastSyncError ? `<div class="text-xs text-error"><strong>Error:</strong> ${esc(lastSyncError)}</div>` : ''}
        </div>

        ${isCurrentUserAdmin() ? `
        <!-- 1b. Panel Admin — Kelola Akses User -->
        <div class="settings-section">
          <div class="row-between" style="flex-wrap:wrap; gap:6px;">
            <span class="font-bold text-sm">Panel Admin — Kelola Akses User</span>
            <button type="button" id="btn-admin-refresh" class="btn btn-ghost btn-sm">Muat Ulang</button>
          </div>
          <div class="text-xs muted">Hanya akun Google yang terdaftar di bawah ini yang dapat masuk &amp; memakai aplikasi.</div>
          <form id="form-admin-add-user" class="stack-xs">
            <div class="row-wrap" style="gap:6px;">
              <input id="admin-user-email" type="email" required class="input input-sm" style="flex:1.4; min-width:170px;" placeholder="email.user@gmail.com" autocomplete="off" />
              <input id="admin-user-note" type="text" maxlength="120" class="input input-sm" style="flex:1; min-width:120px;" placeholder="Nama / catatan (opsional)" autocomplete="off" />
              <button type="submit" class="btn btn-primary btn-sm">Izinkan</button>
            </div>
          </form>
          <div id="admin-allowed-list" class="admin-user-list">
            <div class="text-xs muted">Memuat daftar user...</div>
          </div>
        </div>
        ` : ''}

        <!-- 2. Jadwal Gajian -->
        <div class="settings-section">
          <div>
            <div class="font-bold text-sm">Jadwal Gajian Berikutnya</div>
            <div class="text-xs muted">Siklus aktif: <strong class="tabular">${formatDateID(cycle.start)} – ${formatDateID(cycle.end)}</strong></div>
          </div>
          <form id="form-next-payday" class="row-wrap" style="align-items:flex-end; gap:8px;">
            <div class="stack-xs" style="flex:1; min-width:170px;">
              <label class="text-xs muted font-bold">Gajian ${MONTH_NAMES[nextYM.month - 1]} ${nextYM.year} (dd/mm/yyyy)</label>
              ${renderDateInput('next-payday-date', nextPd.date, '', true)}
            </div>
            <button type="submit" class="btn btn-primary btn-sm" style="height:39px;">Simpan</button>
            ${isNextOverride ? `<button type="button" id="btn-reset-next-payday" class="btn btn-secondary btn-sm" style="height:39px;">Reset</button>` : ''}
          </form>
        </div>

        <!-- 3. Import & Backup Data (.JSON / Google Sheets) -->
        <div class="settings-section">
          <div class="row-between" style="flex-wrap:wrap; gap:6px;">
            <span class="font-bold text-sm">Import &amp; Backup Data</span>
            <span class="text-xs muted">${esc(swStatusText)}</span>
          </div>
          <div class="text-xs muted">
            Impor dari backup <code>.json</code> atau dari file <strong>Google Sheets database pertama</strong>: buka tab <code>GajianFlowData</code> di Google Sheets → <strong>File → Download → CSV (.csv)</strong>, lalu pilih filenya di bawah.
          </div>
          <div class="row-wrap" style="gap:6px;">
            <label class="btn btn-primary btn-sm" style="cursor:pointer;">
              Import .JSON / .CSV Sheets
              <input id="input-import-json" type="file" accept=".json,.csv,application/json,text/csv" class="hidden" />
            </label>
            <button type="button" id="btn-export-json" class="btn btn-secondary btn-sm">Unduh Backup (.JSON)</button>
            <button type="button" id="btn-export-csv" class="btn btn-secondary btn-sm">Ekspor (.CSV)</button>
          </div>
          <details class="sheets-import-details">
            <summary>Atau tarik langsung dari URL Apps Script Sheets lama</summary>
            <form id="form-import-sheets-url" class="stack-xs" style="margin-top:8px;">
              <input id="sheets-legacy-url" type="url" class="input input-sm" placeholder="https://script.google.com/macros/s/.../exec" autocomplete="off" />
              <div class="row-wrap" style="gap:6px;">
                <input id="sheets-legacy-pin" type="password" class="input input-sm" style="flex:1; min-width:120px;" placeholder="PIN Apps Script lama" autocomplete="off" />
                <button type="submit" id="btn-import-sheets-url" class="btn btn-secondary btn-sm">Tarik dari Sheets</button>
              </div>
            </form>
          </details>
          <div class="row-between" style="padding-top:4px;">
            <button type="button" id="btn-reset-empty" class="btn btn-danger-ghost btn-sm">Hapus Semua Transaksi</button>
            <button type="button" id="modal-close-done" class="btn btn-secondary btn-sm">Tutup</button>
          </div>
        </div>
      </div>
    `, { center: true });

    document.getElementById('modal-close-x')?.addEventListener('click', closeModal);
    document.getElementById('modal-close-done')?.addEventListener('click', closeModal);
    bindScheduleEvents(cycle, { inModal: true });
  }

  // =========================================================================
  // 15. MODALS
  // =========================================================================
  function openSyncGuideModal() {
    openModal(`
      <div class="stack-sm">
        <div class="row-between">
          <h3 class="h2">Cara Hubungkan Sync HP ↔ Komputer (Gratis)</h3>
          <button type="button" id="modal-close-x" class="btn btn-ghost btn-icon">✕</button>
        </div>
        <ol class="text-xs muted stack-xs" style="padding-left:18px; margin:0;">
          <li>Buka <strong>Google Sheets</strong> (<a href="https://sheets.new" target="_blank" style="color:var(--primary);">sheets.new</a>) dengan akun Google Anda.</li>
          <li>Klik menu <strong>Ekstensi (Extensions) → Apps Script</strong>.</li>
          <li>Hapus semua kode yang ada, lalu <strong>tempel kode di bawah ini</strong> (ganti <code>SECRET_PIN</code> jika mau) dan klik Simpan.</li>
          <li>Klik <strong>Terapkan (Deploy) → Deployment Baru</strong> → pilih jenis <strong>Aplikasi Web</strong>:
            <br />• Jalankan sebagai: <strong>Saya (Me)</strong>
            <br />• Yang memiliki akses: <strong>Siapa saja (Anyone)</strong>
          </li>
          <li>Salin <strong>URL Aplikasi Web</strong> (berakhiran <code>/exec</code>, bukan <code>/dev</code>), lalu tempel di halaman <strong>Jadwal &amp; Sync</strong> di laptop maupun HP Anda (atau pakai tombol <em>Salin Kode ke HP/PC Lain</em>).</li>
          <li><strong>Penting jika memperbarui kode script:</strong> klik <strong>Terapkan → Kelola deployment → ikon Pensil → Versi: Versi baru (New version) → Terapkan</strong>. Versi script baru sudah mendukung pemecahan sel otomatis (bebas batas 50.000 karakter Google Sheets).</li>
        </ol>
        <div class="code-box">${esc(GOOGLE_APPS_SCRIPT_CODE)}</div>
        <div class="row" style="justify-content:flex-end;">
          <button type="button" id="btn-copy-gas-code" class="btn btn-primary btn-sm">Salin Kode Apps Script</button>
          <button type="button" id="modal-cancel" class="btn btn-secondary btn-sm">Tutup</button>
        </div>
      </div>
    `);
    document.getElementById('modal-close-x').addEventListener('click', closeModal);
    document.getElementById('modal-cancel').addEventListener('click', closeModal);
    document.getElementById('btn-copy-gas-code').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
        showToast('Kode Google Apps Script disalin!');
      } catch (e) {
        showToast('Silakan blok dan salin teks kode secara manual.', 'warning');
      }
    });
  }

  function openWalletModal(walletId = null) {
    ensureWallets();
    const existing = walletId ? state.wallets.find(w => w.id === walletId) : null;
    const isPrimary = Boolean(existing && (existing.id === MAIN_WALLET_ID || existing.isPrimary));
    const wb = computeWalletBalances();
    const currentBal = existing ? (wb.byId[existing.id] || 0) : 0;

    openModal(`
      <div class="stack-sm">
        <div class="row-between">
          <h3 class="h2">${existing ? 'Edit Dompet / Rekening' : 'Tambah Dompet Baru'}</h3>
          <button type="button" id="modal-close-x" class="btn btn-ghost btn-icon">✕</button>
        </div>
        <form id="form-wallet" class="stack-sm">
          <div class="stack-xs">
            <label class="text-xs muted font-bold" for="wallet-name">Nama Dompet / Rekening</label>
            <input id="wallet-name" type="text" required class="input" value="${esc(existing ? existing.name : '')}" placeholder="Misal: GoPay, OVO, Cash, Bank Jago..." />
          </div>
          <div class="two-col" style="gap:10px;">
            <div class="stack-xs">
              <label class="text-xs muted font-bold" for="wallet-type">Jenis</label>
              <select id="wallet-type" class="input" ${isPrimary ? 'disabled' : ''}>
                <option value="bank" ${(existing?.type || 'ewallet') === 'bank' ? 'selected' : ''}>Rekening Bank</option>
                <option value="ewallet" ${(existing?.type || 'ewallet') === 'ewallet' ? 'selected' : ''}>E-Wallet</option>
                <option value="cash" ${(existing?.type || 'ewallet') === 'cash' ? 'selected' : ''}>Uang Tunai</option>
                <option value="other" ${(existing?.type || 'ewallet') === 'other' ? 'selected' : ''}>Dompet Lain</option>
              </select>
            </div>
            <div class="stack-xs">
              <label class="text-xs muted font-bold" for="wallet-init">Saldo Awal (Rp)</label>
              <input id="wallet-init" type="text" inputmode="numeric" class="input text-right tabular font-bold" value="${existing ? (Number(existing.initialBalance) || 0).toLocaleString('id-ID') : '0'}" placeholder="0" />
            </div>
          </div>
          ${existing ? `<div class="surface-subtle text-xs muted" style="padding:8px 10px;">Saldo berjalan saat ini: <strong class="tabular" style="color:var(--text);">${formatRp(currentBal)}</strong></div>` : ''}
          <div class="row-between" style="padding-top:6px;">
            ${existing && !isPrimary ? `<button type="button" id="btn-delete-wallet" class="btn btn-danger-ghost btn-sm">Hapus</button>` : '<span></span>'}
            <div class="row" style="gap:8px;">
              <button type="button" id="modal-cancel" class="btn btn-secondary">Batal</button>
              <button type="submit" class="btn btn-primary">${existing ? 'Simpan' : 'Tambah Dompet'}</button>
            </div>
          </div>
        </form>
      </div>
    `);

    const initInput = document.getElementById('wallet-init');
    initInput?.addEventListener('input', () => {
      const digits = initInput.value.replace(/[^0-9]/g, '');
      initInput.value = digits ? Number(digits).toLocaleString('id-ID') : '0';
    });

    document.getElementById('modal-close-x')?.addEventListener('click', closeModal);
    document.getElementById('modal-cancel')?.addEventListener('click', closeModal);
    document.getElementById('btn-delete-wallet')?.addEventListener('click', () => {
      if (!confirm(`Hapus dompet "${existing.name}"? Transaksi di dompet ini akan dipindahkan ke Rekening Utama.`)) return;
      const primaryId = getPrimaryWallet().id;
      for (const t of state.transactions) {
        if (t.walletId === existing.id) t.walletId = primaryId;
        if (t.fromWalletId === existing.id) t.fromWalletId = primaryId;
        if (t.toWalletId === existing.id) t.toWalletId = primaryId;
      }
      state.wallets = state.wallets.filter(w => w.id !== existing.id);
      saveState();
      closeModal();
      renderAll();
      showToast('Dompet dihapus.');
    });

    document.getElementById('form-wallet')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = (document.getElementById('wallet-name').value || '').trim();
      const type = isPrimary ? 'bank' : (document.getElementById('wallet-type').value || 'ewallet');
      const initialBalance = Number((initInput.value || '0').replace(/[^0-9]/g, '')) || 0;
      if (!name) return;
      if (existing) {
        existing.name = name;
        existing.type = type;
        existing.initialBalance = initialBalance;
        showToast('Dompet diperbarui.');
      } else {
        state.wallets.push({ id: 'wal_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6), name, type, initialBalance, isPrimary: false });
        showToast(`Dompet "${name}" ditambahkan.`);
      }
      saveState();
      closeModal();
      renderAll();
    });
  }

  function openTransactionModal(txId = null, initialMode = 'chat', initialType = 'expense') {
    const existing = txId ? state.transactions.find(t => t.id === txId) : null;
    let activeMode = existing ? 'manual' : initialMode;

    function renderModalBody() {
      const cycle = getCycleInfo(selectedCycle.year, selectedCycle.month);
      const today = todayISO();
      const defaultDate = existing ? existing.date : (today >= cycle.start && today <= cycle.end ? today : cycle.start);
      const initType = existing ? existing.type : (initialType || 'expense');

      const modeSwitcher = existing ? '' : `
        <div class="modal-mode-tabs">
          <button type="button" class="modal-mode-btn ${activeMode === 'chat' ? 'active' : ''}" data-mode="chat">Chat Cepat</button>
          <button type="button" class="modal-mode-btn ${activeMode === 'manual' ? 'active' : ''}" data-mode="manual">Form Manual</button>
        </div>
      `;

      if (activeMode === 'chat') {
        const historyHtml = chatHistory.length ? chatHistory.map(m => {
          if (m.role === 'user') {
            return `<div class="chat-bubble-row user"><div class="chat-msg-user">${esc(m.text)}</div></div>`;
          }
          return `
            <div class="chat-bubble-row bot">
              <div class="chat-msg-bot">
                <div>${esc(m.text)}</div>
                ${m.summaryHtml || ''}
                ${renderChatTxCards(m.txIds)}
              </div>
            </div>
          `;
        }).join('') : `
          <div class="chat-bubble-row bot">
            <div class="chat-msg-bot">
              <div>Halo! Ketik pemasukan, pengeluaran, atau tabungan seperti chat biasa, lalu tekan <strong>Enter</strong>:</div>
              <div class="text-xs muted">Contoh: <strong>gajian 10juta</strong>, <strong>beli kopi 50rb</strong>, <strong>nabung 500rb</strong>, atau <strong>sisa budget</strong>.</div>
            </div>
          </div>
        `;

        openModal(`
          <div class="stack-sm">
            <div class="row-between">
              <h3 class="h2">Catat Transaksi</h3>
              <button type="button" id="modal-close-x" class="btn btn-ghost btn-icon">✕</button>
            </div>
            ${modeSwitcher}
            <div id="modal-chat-thread" class="chat-thread">${historyHtml}</div>
            <div class="chat-chips">
              <button type="button" class="chat-chip" data-sample="gajian 10juta">gajian 10juta</button>
              <button type="button" class="chat-chip" data-sample="beli kopi 50rb">beli kopi 50rb</button>
              <button type="button" class="chat-chip" data-sample="nabung 500rb">nabung 500rb</button>
              <button type="button" class="chat-chip" data-sample="pindah 200rb ke ">transfer dompet</button>
              <button type="button" class="chat-chip" data-sample="saldo dompet">saldo dompet</button>
              <button type="button" class="chat-chip" data-sample="sisa budget">sisa budget</button>
            </div>
            <form id="form-modal-chat" class="quick-chat-bar">
              <input id="modal-chat-input" type="text" class="quick-chat-input" placeholder="Ketik transaksi lalu Enter..." autocomplete="off" />
              <button type="submit" class="btn btn-primary btn-sm">Kirim</button>
            </form>
          </div>
        `);

        const threadEl = document.getElementById('modal-chat-thread');
        if (threadEl) threadEl.scrollTop = threadEl.scrollHeight;

        wireChatCards(threadEl, () => {
          renderAll();
          renderModalBody();
        });

        document.querySelectorAll('.chat-chip').forEach(chip => {
          chip.addEventListener('click', () => {
            const inp = document.getElementById('modal-chat-input');
            if (inp) { inp.value = chip.dataset.sample; inp.focus(); }
          });
        });

        document.getElementById('form-modal-chat').addEventListener('submit', (e) => {
          e.preventDefault();
          const inp = document.getElementById('modal-chat-input');
          const text = inp.value.trim();
          if (!text) return;
          processChatMessage(text);
          renderAll();
          renderModalBody();
          document.getElementById('modal-chat-input')?.focus();
        });

        document.getElementById('modal-chat-input')?.focus();
      } else {
        openModal(`
          <div class="stack-sm">
            <div class="row-between">
              <h3 class="h2">${existing ? 'Edit Transaksi' : (initType === 'savings' ? 'Setor Tabungan' : (initType === 'debt' ? 'Bayar Cicilan / Hutang' : 'Catat Transaksi'))}</h3>
              <button type="button" id="modal-close-x" class="btn btn-ghost btn-icon">✕</button>
            </div>
            ${modeSwitcher}
            <form id="form-tx" class="stack-sm">
              <div class="type-toggle-grid">
                <label class="type-option">
                  <input type="radio" name="txType" value="expense" ${initType === 'expense' ? 'checked' : ''} />
                  <div class="type-option-box">Pengeluaran</div>
                </label>
                <label class="type-option">
                  <input type="radio" name="txType" value="income" ${initType === 'income' ? 'checked' : ''} />
                  <div class="type-option-box">Pemasukan</div>
                </label>
                <label class="type-option">
                  <input type="radio" name="txType" value="savings" ${initType === 'savings' ? 'checked' : ''} />
                  <div class="type-option-box">Tabungan</div>
                </label>
                <label class="type-option">
                  <input type="radio" name="txType" value="debt" ${initType === 'debt' ? 'checked' : ''} />
                  <div class="type-option-box">Cicilan</div>
                </label>
                <label class="type-option">
                  <input type="radio" name="txType" value="transfer" ${initType === 'transfer' ? 'checked' : ''} />
                  <div class="type-option-box">Transfer</div>
                </label>
              </div>

              <div class="two-col" style="gap:10px;">
                <div class="stack-xs">
                  <label class="text-xs muted font-bold">Tanggal (dd/mm/yyyy)</label>
                  ${renderDateInput('tx-date', defaultDate, '', true)}
                </div>
                <div class="stack-xs">
                  <label class="text-xs muted font-bold">Nominal (Rp)</label>
                  <input id="tx-amount" type="text" inputmode="numeric" required class="input text-right tabular font-bold" value="${existing ? existing.amount.toLocaleString('id-ID') : ''}" placeholder="50.000" />
                </div>
              </div>

              <div id="tx-wallet-single-wrap" class="stack-xs ${initType === 'transfer' ? 'hidden' : ''}">
                <label id="tx-wallet-label" class="text-xs muted font-bold">${initType === 'income' ? 'Masuk ke Rekening / Dompet' : 'Sumber Dompet / Rekening'}</label>
                <select id="tx-wallet" class="input">
                  ${state.wallets.map(w => `<option value="${esc(w.id)}" ${(existing?.walletId || getPrimaryWallet().id) === w.id ? 'selected' : ''}>${esc(w.name)}${w.id === MAIN_WALLET_ID || w.isPrimary ? ' (Utama)' : ''}</option>`).join('')}
                </select>
              </div>

              <div id="tx-transfer-wrap" class="two-col ${initType === 'transfer' ? '' : 'hidden'}" style="gap:10px;">
                <div class="stack-xs">
                  <label class="text-xs muted font-bold">Dari Dompet</label>
                  <select id="tx-from-wallet" class="input">
                    ${state.wallets.map(w => `<option value="${esc(w.id)}" ${(existing?.fromWalletId || getPrimaryWallet().id) === w.id ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="stack-xs">
                  <label class="text-xs muted font-bold">Ke Dompet</label>
                  <select id="tx-to-wallet" class="input">
                    ${state.wallets.map((w, idx) => {
                      const defTo = existing?.toWalletId || (state.wallets[1]?.id || w.id);
                      return `<option value="${esc(w.id)}" ${defTo === w.id ? 'selected' : ''}>${esc(w.name)}</option>`;
                    }).join('')}
                  </select>
                </div>
              </div>

              <div id="tx-cat-wrap" class="stack-xs ${initType === 'transfer' ? 'hidden' : ''}">
                <label id="tx-cat-label" class="text-xs muted font-bold">${initType === 'savings' ? 'Pos / Tujuan Tabungan' : 'Kategori Anggaran'}</label>
                <select id="tx-category" class="input"></select>
              </div>

              <div class="stack-xs">
                <label class="text-xs muted font-bold">Keterangan / Catatan</label>
                <input id="tx-desc" type="text" class="input" value="${esc(existing ? existing.description : '')}" placeholder="${initType === 'transfer' ? 'Opsional (misal: Top up GoPay bulanan)' : (initType === 'savings' ? 'Misal: Setor dana darurat, Nabung Bibit...' : 'Misal: Makan siang, Bayar kos, Gaji...')}" />
              </div>

              <div class="row" style="justify-content:flex-end; padding-top:6px;">
                <button type="button" id="modal-cancel" class="btn btn-secondary">Batal</button>
                <button type="submit" class="btn btn-primary">${existing ? 'Simpan Perubahan' : 'Simpan Transaksi'}</button>
              </div>
            </form>
          </div>
        `);

        wireDateInput('tx-date');

        const catSelect = document.getElementById('tx-category');
        const catLabel = document.getElementById('tx-cat-label');
        const catWrap = document.getElementById('tx-cat-wrap');
        const walletSingleWrap = document.getElementById('tx-wallet-single-wrap');
        const walletLabel = document.getElementById('tx-wallet-label');
        const transferWrap = document.getElementById('tx-transfer-wrap');
        const descInput = document.getElementById('tx-desc');
        function populateCats(type, selectedId) {
          const isTf = type === 'transfer';
          catWrap?.classList.toggle('hidden', isTf);
          walletSingleWrap?.classList.toggle('hidden', isTf);
          transferWrap?.classList.toggle('hidden', !isTf);
          if (walletLabel) walletLabel.textContent = type === 'income' ? 'Masuk ke Rekening / Dompet' : 'Sumber Dompet / Rekening';
          if (isTf) {
            if (descInput) descInput.placeholder = 'Opsional (misal: Top up GoPay bulanan)';
            return;
          }
          const list = getCategoryListForType(type);
          const placeholder = type === 'savings' ? '-- Pos Tabungan (Umum) --' : (type === 'debt' ? '-- Cicilan (Umum) --' : '-- Belum Dikategorikan --');
          if (catLabel) catLabel.textContent = type === 'savings' ? 'Pos / Tujuan Tabungan' : (type === 'debt' ? 'Pos Hutang / Cicilan' : 'Kategori Anggaran');
          if (descInput) descInput.placeholder = type === 'savings' ? 'Misal: Setor dana darurat, Nabung Bibit...' : (type === 'debt' ? 'Misal: Bayar cicilan motor, Angsuran KPR...' : 'Misal: Makan siang, Bayar kos, Gaji...');
          catSelect.innerHTML = `<option value="">${placeholder}</option>` +
            list.map(c => `<option value="${esc(c.id)}" ${selectedId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
        }
        const defaultSelectedCat = existing
          ? existing.categoryId
          : (initType === 'expense' ? state.expenseCategories[0]?.id : (initType === 'income' ? state.incomeCategories[0]?.id : (initType === 'debt' ? (state.debts?.[0]?.id || '') : (state.savingsGoals[0]?.id || ''))));
        populateCats(initType, defaultSelectedCat);

        document.querySelectorAll('input[name="txType"]').forEach(r => {
          r.addEventListener('change', (e) => populateCats(e.target.value, ''));
        });

        const amtInput = document.getElementById('tx-amount');
        amtInput.addEventListener('input', () => {
          const digits = amtInput.value.replace(/[^0-9]/g, '');
          amtInput.value = digits ? Number(digits).toLocaleString('id-ID') : '';
        });

        document.getElementById('modal-cancel').addEventListener('click', closeModal);

        document.getElementById('form-tx').addEventListener('submit', (e) => {
          e.preventDefault();
          const type = document.querySelector('input[name="txType"]:checked').value;
          const date = readDateInputISO('tx-date');
          const amount = Number(amtInput.value.replace(/[^0-9]/g, '')) || 0;
          const categoryId = type === 'transfer' ? null : (catSelect.value || null);
          const walletId = document.getElementById('tx-wallet')?.value || getPrimaryWallet().id;
          const fromWalletId = document.getElementById('tx-from-wallet')?.value || getPrimaryWallet().id;
          const toWalletId = document.getElementById('tx-to-wallet')?.value || getPrimaryWallet().id;
          let description = document.getElementById('tx-desc').value.trim();

          if (!date) {
            showToast('Format tanggal harus dd/mm/yyyy yang valid (contoh: 17/12/2026).', 'warning');
            return;
          }
          if (amount <= 0) {
            showToast('Nominal harus lebih dari 0.', 'warning');
            return;
          }
          if (type === 'transfer') {
            if (state.wallets.length < 2) {
              showToast('Tambahkan minimal 1 dompet lain terlebih dahulu untuk transfer.', 'warning');
              return;
            }
            if (fromWalletId === toWalletId) {
              showToast('Dompet asal dan tujuan tidak boleh sama.', 'warning');
              return;
            }
            if (!description) description = `Transfer ${getWalletName(fromWalletId)} → ${getWalletName(toWalletId)}`;
          } else if (!description) {
            showToast('Lengkapi keterangan transaksi.', 'warning');
            return;
          }

          if (existing) {
            existing.type = type;
            existing.date = date;
            existing.amount = amount;
            existing.categoryId = categoryId;
            existing.description = description;
            if (type === 'transfer') {
              existing.fromWalletId = fromWalletId;
              existing.toWalletId = toWalletId;
              existing.walletId = fromWalletId;
            } else {
              existing.walletId = walletId;
            }
            showToast('Transaksi diperbarui.');
          } else {
            state.transactions.push({
              id: uid(), date, type, amount, categoryId, description,
              walletId: type === 'transfer' ? fromWalletId : walletId,
              ...(type === 'transfer' ? { fromWalletId, toWalletId } : {}),
              rawDescription: description, source: 'manual',
              fingerprint: makeFingerprint(date, type, amount, description)
            });
            const txCycle = findCycleForDate(date);
            selectedCycle = { year: txCycle.year, month: txCycle.month };
            showToast(type === 'transfer' ? 'Transfer antar dompet dicatat!' : 'Transaksi berhasil dicatat.');
          }
          saveState();
          closeModal();
          renderAll();
        });
      }

      document.getElementById('modal-close-x')?.addEventListener('click', closeModal);
      document.querySelectorAll('.modal-mode-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          activeMode = btn.dataset.mode;
          renderModalBody();
        });
      });
    }

    renderModalBody();
  }

  function openDescriptionRulesModal() {
    function renderRulesModal() {
      const rules = Array.isArray(state.descriptionRules) ? state.descriptionRules : [];
      const listHtml = rules.length ? rules.map(r => `
        <div class="surface-subtle row-between" style="padding:8px 10px; gap:8px;">
          <div style="min-width:0; flex:1;">
            <div class="row-wrap" style="gap:6px; align-items:center;">
              <span class="badge badge-neutral">${esc(r.match)}</span>
              <span class="text-xs muted">→</span>
              <strong class="text-sm">${esc(r.label)}</strong>
            </div>
          </div>
          <button type="button" class="btn btn-danger-ghost btn-icon del-rule-btn" data-rule-id="${esc(r.id)}" title="Hapus aturan">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>
          </button>
        </div>
      `).join('') : `<div class="surface-subtle text-xs muted" style="padding:14px; text-align:center;">Belum ada aturan. Contoh: <strong>PLN</strong> → <strong>Token Listrik</strong>, <strong>Hi &amp; dry</strong> → <strong>Laundry</strong>, <strong>SPBU</strong> → <strong>Isi Bensin</strong>, <strong>Jumpstart</strong> → <strong>Jajan</strong>.</div>`;

      openModal(`
        <div class="stack-sm">
          <div class="row-between">
            <div>
              <h3 class="h2">Kamus Nama Transaksi</h3>
              <div class="text-xs muted">Otomatis ubah kode mutasi atau nama merchant jadi keterangan yang jelas.</div>
            </div>
            <button type="button" id="modal-close-x" class="btn btn-ghost btn-icon">✕</button>
          </div>
          <form id="form-desc-rule" class="stack-xs">
            <div class="two-col" style="gap:8px;">
              <div class="stack-xs">
                <label class="text-xs muted font-bold" for="rule-match">Jika mengandung kode / kata</label>
                <input id="rule-match" type="text" required class="input input-sm" placeholder="mis. PLN, Hi & dry, SPBU" autocomplete="off" />
              </div>
              <div class="stack-xs">
                <label class="text-xs muted font-bold" for="rule-label">Tampilkan sebagai</label>
                <input id="rule-label" type="text" required class="input input-sm" placeholder="mis. Token Listrik, Laundry" autocomplete="off" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary btn-sm" style="width:100%;">+ Tambah &amp; Rapikan Transaksi</button>
          </form>
          <div class="stack-xs" style="max-height:240px; overflow-y:auto;">
            ${listHtml}
          </div>
          <div class="text-xs muted">Berlaku otomatis untuk hasil scan myBCA, chat, dan transaksi lama yang cocok. Kode asli bank tetap tersimpan saat disorot.</div>
        </div>
      `);

      document.getElementById('modal-close-x')?.addEventListener('click', closeModal);
      document.getElementById('form-desc-rule')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const match = (document.getElementById('rule-match')?.value || '').trim();
        const label = (document.getElementById('rule-label')?.value || '').trim();
        if (!match || !label) return;
        if (!Array.isArray(state.descriptionRules)) state.descriptionRules = [];
        const norm = normalizeRuleText(match);
        const existing = state.descriptionRules.find(r => normalizeRuleText(r.match) === norm);
        if (existing) {
          existing.match = match;
          existing.label = label;
        } else {
          state.descriptionRules.push({ id: 'rule_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), match, label });
        }
        const renamed = reapplyDescriptionRulesToTransactions();
        saveState();
        renderAll();
        renderRulesModal();
        document.getElementById('rule-match')?.focus();
        showToast(renamed > 0 ? `Aturan disimpan — ${renamed} transaksi ikut dirapikan.` : 'Aturan kamus nama disimpan.');
      });

      document.querySelectorAll('.del-rule-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          state.descriptionRules = (state.descriptionRules || []).filter(r => r.id !== btn.dataset.ruleId);
          saveState();
          renderAll();
          renderRulesModal();
          showToast('Aturan dihapus.');
        });
      });
    }
    renderRulesModal();
  }

  function openMarketplaceCrossCheckModal() {
    let mpResult = null; // { matches, unmatchedCount, totalOrders }
    let mpBusy = false;
    let mpProgressText = '';
    let mpProgressPct = 0;
    let mpPasteDraft = '';
    const defaultYear = selectedCycle ? selectedCycle.year : new Date().getFullYear();

    function renderMPModal() {
      const mpTxCount = (state.transactions || []).filter(t =>
        t.type === 'expense' && /tokopedia|tokped|shopee|shopeepay|spay|airpay|gopay|go-pay|gojek|dompet anak bangsa|ftfva/i.test(`${t.rawDescription || ''} ${t.description || ''}`)
      ).length;

      const progressHtml = mpBusy ? `
        <div class="surface-subtle stack-xs" style="padding:10px 12px; border-color:var(--primary);">
          <div class="row-between text-xs">
            <strong id="mp-ocr-status">${esc(mpProgressText || 'Memindai screenshot...')}</strong>
            <span id="mp-ocr-pct" class="tabular font-bold">${mpProgressPct}%</span>
          </div>
          <div class="progress-track progress-track-sm">
            <div id="mp-ocr-fill" class="progress-fill" style="width:${mpProgressPct}%; background:var(--pace-fill-safe);"></div>
          </div>
        </div>
      ` : '';

      let resultHtml = '';
      if (mpResult) {
        const selCount = mpResult.matches.filter(m => m.selected).length;
        const unmatchedListHtml = (mpResult.unmatchedOrders && mpResult.unmatchedOrders.length) ? `
          <details class="surface-subtle" style="padding:8px 10px;">
            <summary class="text-xs muted" style="cursor:pointer;">Lihat ${mpResult.unmatchedOrders.length} pesanan terbaca yang belum cocok di myBCA (mis. dibayar saldo e-wallet)</summary>
            <div class="stack-xs text-xs" style="margin-top:8px; max-height:130px; overflow-y:auto;">
              ${mpResult.unmatchedOrders.map(u => `
                <div class="row-between" style="gap:8px;">
                  <span style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(u.platform)} · ${u.date ? formatDateID(u.date) + ' · ' : ''}${esc(u.title)}</span>
                  <strong class="tabular" style="flex-shrink:0;">${formatRp(u.amount)}</strong>
                </div>
              `).join('')}
            </div>
          </details>
        ` : '';

        if (mpResult.matches.length > 0) {
          resultHtml = `
            <div class="stack-xs">
              <div class="row-between">
                <strong class="text-sm">Cocok dengan ${mpResult.matches.length} transaksi</strong>
                <span class="text-xs muted">dari ${mpResult.totalOrders} pesanan terbaca</span>
              </div>
              <div class="stack-xs" style="max-height:240px; overflow-y:auto;">
                ${mpResult.matches.map((m, idx) => `
                  <div class="surface-subtle stack-xs" style="padding:9px 10px;">
                    <div class="row-between" style="gap:8px; flex-wrap:wrap;">
                      <label class="row-wrap text-xs muted" style="gap:6px; cursor:pointer;">
                        <input type="checkbox" class="mp-match-chk" data-idx="${idx}" ${m.selected ? 'checked' : ''} />
                        <span class="tabular">${formatDateID(m.txDate)}</span>
                        <span class="badge badge-neutral">${esc(m.oldDesc)}</span>
                        ${m.invoiceCount > 1 ? `<span class="badge badge-primary">Gabungan ${m.invoiceCount} invoice</span>` : ''}
                        ${m.feeDiff !== 0 ? `<span class="badge badge-warning">Selisih ${formatRp(Math.abs(m.feeDiff))}</span>` : ''}
                      </label>
                      <strong class="text-xs tabular">-${formatRp(m.txAmount)}</strong>
                    </div>
                    <input type="text" class="input input-sm mp-match-desc" data-idx="${idx}" value="${esc(m.newDesc)}" />
                  </div>
                `).join('')}
              </div>
              <button type="button" id="btn-apply-mp-matches" class="btn btn-primary btn-sm" style="width:100%;" ${selCount ? '' : 'disabled'}>Terapkan ke ${selCount} Transaksi</button>
              ${unmatchedListHtml}
            </div>
          `;
        } else {
          resultHtml = `
            <div class="stack-xs">
              <div class="surface-subtle text-xs muted" style="padding:12px; text-align:center;">
                ${mpResult.totalOrders > 0
                  ? `Terbaca <strong>${mpResult.totalOrders} pesanan</strong>, tapi belum ada transaksi (Tokped/Shopee/GoPay/ShopeePay/VA) di GajianFlow dengan nominal (tunggal maupun gabungan) yang cocok.`
                  : 'Belum terbaca baris pesanan ("Total belanja" / "Total 1 produk" / "Total Pesanan"). Pastikan screenshot mencakup nama barang &amp; nominal total.'}
              </div>
              ${unmatchedListHtml}
            </div>
          `;
        }
      }

      openModal(`
        <div class="stack-sm">
          <div class="row-between">
            <div>
              <h3 class="h2">Cek Item Tokopedia &amp; Shopee</h3>
              <div class="text-xs muted">Cocokkan ke ${mpTxCount} transaksi Tokped/Shopee/GoPay/ShopeePay (termasuk gabungan beberapa invoice).</div>
            </div>
            <button type="button" id="modal-close-x" class="btn btn-ghost btn-icon">✕</button>
          </div>

          <label for="mp-img-input" class="dropzone" style="padding:14px 12px; background:var(--hero-bg); ${mpBusy ? 'opacity:0.6; pointer-events:none;' : ''}">
            <div class="font-bold text-xs">1. Upload Screenshot Daftar Transaksi HP (.JPG / .PNG)</div>
            <div class="text-xs muted">Screenshot halaman <em>Daftar Transaksi</em> Tokopedia atau <em>Pesanan Saya</em> Shopee (bisa pilih beberapa gambar).</div>
            <span class="btn btn-secondary btn-sm" style="margin-top:2px;">Pilih Screenshot</span>
            <input id="mp-img-input" type="file" accept="image/*" multiple class="hidden" />
          </label>

          ${progressHtml}

          <div class="stack-xs">
            <label class="text-xs font-bold muted" for="mp-paste-box">2. Atau Copy-Paste dari Browser PC (paling cepat &amp; akurat)</label>
            <textarea id="mp-paste-box" class="input text-xs" rows="3" placeholder="Buka Daftar Transaksi Tokopedia / Pesanan Saya Shopee di PC → Ctrl+A → Ctrl+C → tempel di sini...">${esc(mpPasteDraft)}</textarea>
            <button type="button" id="btn-parse-mp-paste" class="btn btn-secondary btn-sm" style="width:100%;" ${mpBusy ? 'disabled' : ''}>Cari Kecocokan dari Teks</button>
          </div>

          ${resultHtml}
        </div>
      `);

      document.getElementById('modal-close-x')?.addEventListener('click', closeModal);
      const pasteEl = document.getElementById('mp-paste-box');
      pasteEl?.addEventListener('input', (e) => { mpPasteDraft = e.target.value; });

      document.getElementById('mp-img-input')?.addEventListener('change', async (e) => {
        const files = e.target.files;
        if (!files || !files.length || mpBusy) return;
        mpBusy = true;
        mpProgressText = 'Menyiapkan scanner...';
        mpProgressPct = 5;
        renderMPModal();
        try {
          const orders = await scanMarketplaceScreenshots(files, defaultYear, (txt, pct) => {
            mpProgressText = txt;
            mpProgressPct = pct;
            const sEl = document.getElementById('mp-ocr-status');
            const pEl = document.getElementById('mp-ocr-pct');
            const fEl = document.getElementById('mp-ocr-fill');
            if (sEl) sEl.textContent = txt;
            if (pEl) pEl.textContent = `${pct}%`;
            if (fEl) fEl.style.width = `${pct}%`;
          });
          mpResult = matchMarketplaceOrdersToTransactions(orders);
        } catch (err) {
          showToast(err?.message || 'Gagal membaca screenshot.', 'error');
        } finally {
          mpBusy = false;
          renderMPModal();
        }
      });

      document.getElementById('btn-parse-mp-paste')?.addEventListener('click', () => {
        const text = (pasteEl?.value || '').trim();
        if (!text) { showToast('Tempel dulu salinan daftar transaksi Tokopedia/Shopee.', 'warning'); return; }
        const orders = parseMarketplaceOrdersText(text, defaultYear);
        mpResult = matchMarketplaceOrdersToTransactions(orders);
        renderMPModal();
      });

      document.querySelectorAll('.mp-match-chk').forEach(chk => {
        chk.addEventListener('change', () => {
          const idx = Number(chk.dataset.idx);
          if (mpResult?.matches[idx]) mpResult.matches[idx].selected = chk.checked;
          const cnt = mpResult.matches.filter(m => m.selected).length;
          const btn = document.getElementById('btn-apply-mp-matches');
          if (btn) { btn.textContent = `Terapkan ke ${cnt} Transaksi`; btn.disabled = cnt === 0; }
        });
      });

      document.querySelectorAll('.mp-match-desc').forEach(inp => {
        inp.addEventListener('input', () => {
          const idx = Number(inp.dataset.idx);
          if (mpResult?.matches[idx]) mpResult.matches[idx].newDesc = inp.value;
        });
      });

      document.getElementById('btn-apply-mp-matches')?.addEventListener('click', () => {
        if (!mpResult) return;
        let applied = 0;
        for (const m of mpResult.matches) {
          if (!m.selected) continue;
          const tx = state.transactions.find(t => t.id === m.txId);
          if (!tx) continue;
          const finalDesc = (m.newDesc || '').trim();
          if (!finalDesc) continue;
          if (!tx.rawDescription) tx.rawDescription = tx.description;
          tx.description = finalDesc;
          if (!tx.categoryId && m.suggestedCatId) tx.categoryId = m.suggestedCatId;
          applied++;
        }
        saveState();
        closeModal();
        renderAll();
        showToast(`Berhasil melengkapi nama item pada ${applied} transaksi!`);
      });
    }

    renderMPModal();
  }

  function openCategoryModal(catId) {
    const existing = state.expenseCategories.find(c => c.id === catId);
    if (!existing) return;
    const groups = ['Kebutuhan Pokok', 'Tagihan Rutin', 'Tabungan', 'Gaya Hidup', 'Keluarga', 'Proteksi', 'Lainnya'];
    openModal(`
      <div class="stack-sm">
        <div class="row-between">
          <h3 class="h2">Edit Kategori</h3>
          <button type="button" id="modal-close-x" class="btn btn-ghost btn-icon">✕</button>
        </div>
        <form id="form-cat" class="stack-sm">
          <div class="stack-xs">
            <label class="text-xs muted font-bold">Nama Kategori</label>
            <input id="cat-name" type="text" required class="input" value="${esc(existing.name)}" />
          </div>
          <div class="stack-xs">
            <label class="text-xs muted font-bold">Kelompok</label>
            <select id="cat-group" class="input">
              ${groups.map(g => `<option value="${esc(g)}" ${existing.group === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}
            </select>
          </div>
          <div class="stack-xs">
            <label class="text-xs muted font-bold">Simbol Kategori</label>
            ${renderIconPicker(existing.icon || '', 'cat-icon')}
          </div>
          <div class="stack-xs">
            <label class="text-xs muted font-bold">Kata Kunci Saran Otomatis myBCA (pisahkan koma)</label>
            <input id="cat-kw" type="text" class="input input-sm" value="${esc((existing.keywords || []).join(', '))}" placeholder="kopi, indomaret, alfamart" />
          </div>
          <div class="row" style="justify-content:flex-end; padding-top:6px;">
            <button type="button" id="modal-cancel" class="btn btn-secondary">Batal</button>
            <button type="submit" class="btn btn-primary">Simpan</button>
          </div>
        </form>
      </div>
    `);
    wireIconPicker(document.getElementById('modal-panel'), 'cat-icon');
    document.getElementById('modal-close-x').addEventListener('click', closeModal);
    document.getElementById('modal-cancel').addEventListener('click', closeModal);
    document.getElementById('form-cat').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('cat-name').value.trim();
      const group = document.getElementById('cat-group').value;
      const icon = document.getElementById('cat-icon')?.value || null;
      const keywords = document.getElementById('cat-kw').value.split(',').map(s => s.trim()).filter(Boolean);
      if (!name) return;
      existing.name = name;
      existing.group = group;
      existing.icon = icon;
      existing.keywords = keywords;
      saveState();
      closeModal();
      showToast('Kategori diperbarui.');
      renderAll();
    });
  }

  function openSavingsGoalModal(savId) {
    const existing = (state.savingsGoals || []).find(g => g.id === savId);
    if (!existing) return;
    openModal(`
      <div class="stack-sm">
        <div class="row-between">
          <h3 class="h2">Edit Pos Tabungan</h3>
          <button type="button" id="modal-close-x" class="btn btn-ghost btn-icon">✕</button>
        </div>
        <form id="form-sav-goal" class="stack-sm">
          <div class="stack-xs">
            <label class="text-xs muted font-bold">Nama Pos Tabungan</label>
            <input id="sav-name" type="text" required class="input" value="${esc(existing.name)}" />
          </div>
          <div class="stack-xs">
            <label class="text-xs muted font-bold">Target Akumulasi Total (Opsional, Rp)</label>
            <div class="input-prefix-wrap">
              <span class="input-prefix">Rp</span>
              <input id="sav-total-target" type="text" inputmode="numeric" class="input input-with-prefix tabular" value="${existing.totalTarget ? Number(existing.totalTarget).toLocaleString('id-ID') : ''}" placeholder="0" />
            </div>
          </div>
          <div class="stack-xs">
            <label class="text-xs muted font-bold">Simbol Pos Tabungan</label>
            ${renderIconPicker(existing.icon || 'piggy', 'sav-icon')}
          </div>
          <div class="stack-xs">
            <label class="text-xs muted font-bold">Kata Kunci Saran Otomatis (pisahkan koma)</label>
            <input id="sav-kw" type="text" class="input input-sm" value="${esc((existing.keywords || []).join(', '))}" placeholder="bibit, dana darurat, emas" />
          </div>
          <div class="row" style="justify-content:flex-end; padding-top:6px;">
            <button type="button" id="modal-cancel" class="btn btn-secondary">Batal</button>
            <button type="submit" class="btn btn-primary">Simpan</button>
          </div>
        </form>
      </div>
    `);
    wireIconPicker(document.getElementById('modal-panel'), 'sav-icon');
    const totalInp = document.getElementById('sav-total-target');
    totalInp?.addEventListener('input', () => {
      const digits = totalInp.value.replace(/[^0-9]/g, '');
      totalInp.value = digits ? Number(digits).toLocaleString('id-ID') : '';
    });
    document.getElementById('modal-close-x').addEventListener('click', closeModal);
    document.getElementById('modal-cancel').addEventListener('click', closeModal);
    document.getElementById('form-sav-goal').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('sav-name').value.trim();
      const totalTarget = Number(totalInp.value.replace(/[^0-9]/g, '')) || 0;
      const icon = document.getElementById('sav-icon')?.value || 'piggy';
      const keywords = document.getElementById('sav-kw').value.split(',').map(s => s.trim()).filter(Boolean);
      if (!name) return;
      existing.name = name;
      existing.totalTarget = totalTarget;
      existing.icon = icon;
      existing.keywords = keywords;
      saveState();
      closeModal();
      showToast('Pos tabungan diperbarui.');
      renderAll();
    });
  }

  function openDebtModal(debtId = null) {
    const existing = debtId ? (state.debts || []).find(d => d.id === debtId) : null;
    openModal(`
      <div class="stack-sm">
        <div class="row-between">
          <h3 class="h2">${existing ? 'Edit Hutang / Cicilan' : 'Tambah Hutang / Cicilan'}</h3>
          <button type="button" id="modal-close-x" class="btn btn-ghost btn-icon">✕</button>
        </div>
        <form id="form-debt-item" class="stack-sm">
          <div class="stack-xs">
            <label class="text-xs muted font-bold">Nama Hutang / Cicilan</label>
            <input id="debt-name" type="text" required class="input" value="${esc(existing?.name || '')}" placeholder="cth: Cicilan Motor / KPR / Paylater" />
          </div>
          <div class="grid-2">
            <div class="stack-xs">
              <label class="text-xs muted font-bold">Total Hutang (Rp)</label>
              <div class="input-prefix-wrap">
                <span class="input-prefix">Rp</span>
                <input id="debt-total" type="text" inputmode="numeric" class="input input-with-prefix tabular" value="${existing?.totalAmount ? Number(existing.totalAmount).toLocaleString('id-ID') : ''}" placeholder="0" />
              </div>
            </div>
            <div class="stack-xs">
              <label class="text-xs muted font-bold">Cicilan / Bulan (Rp)</label>
              <div class="input-prefix-wrap">
                <span class="input-prefix">Rp</span>
                <input id="debt-monthly" type="text" inputmode="numeric" class="input input-with-prefix tabular" value="${existing?.monthlyTarget ? Number(existing.monthlyTarget).toLocaleString('id-ID') : ''}" placeholder="0" />
              </div>
            </div>
          </div>
          <div class="stack-xs">
            <label class="text-xs muted font-bold">Simbol</label>
            ${renderIconPicker(existing?.icon || 'credit', 'debt-icon')}
          </div>
          <div class="stack-xs">
            <label class="text-xs muted font-bold">Kata Kunci Saran Otomatis (pisahkan koma)</label>
            <input id="debt-kw" type="text" class="input input-sm" value="${esc((existing?.keywords || []).join(', '))}" placeholder="cicilan, angsuran, kpr, paylater" />
          </div>
          <div class="row" style="justify-content:flex-end; padding-top:6px;">
            <button type="button" id="modal-cancel" class="btn btn-secondary">Batal</button>
            <button type="submit" class="btn btn-primary">Simpan</button>
          </div>
        </form>
      </div>
    `);
    wireIconPicker(document.getElementById('modal-panel'), 'debt-icon');
    const totalInp = document.getElementById('debt-total');
    const monthlyInp = document.getElementById('debt-monthly');
    [totalInp, monthlyInp].forEach(inp => inp?.addEventListener('input', () => {
      const digits = inp.value.replace(/[^0-9]/g, '');
      inp.value = digits ? Number(digits).toLocaleString('id-ID') : '';
    }));
    document.getElementById('modal-close-x').addEventListener('click', closeModal);
    document.getElementById('modal-cancel').addEventListener('click', closeModal);
    document.getElementById('form-debt-item').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('debt-name').value.trim();
      const totalAmount = Number(totalInp.value.replace(/[^0-9]/g, '')) || 0;
      const monthlyTarget = Number(monthlyInp.value.replace(/[^0-9]/g, '')) || 0;
      const icon = document.getElementById('debt-icon')?.value || 'credit';
      const keywords = document.getElementById('debt-kw').value.split(',').map(s => s.trim()).filter(Boolean);
      if (!name) return;
      if (existing) {
        existing.name = name;
        existing.totalAmount = totalAmount;
        existing.monthlyTarget = monthlyTarget;
        existing.icon = icon;
        existing.keywords = keywords;
        showToast('Hutang / cicilan diperbarui.');
      } else {
        if (!Array.isArray(state.debts)) state.debts = [];
        state.debts.push({
          id: uid('debt'),
          name,
          totalAmount,
          monthlyTarget,
          icon,
          colorIdx: state.debts.length % CHART_COLORS.length,
          keywords
        });
        showToast('Hutang / cicilan ditambahkan.');
      }
      saveState();
      closeModal();
      renderAll();
    });
  }

  function openPaydayOverrideModal(year, month) {
    const key = `${year}-${pad2(month)}`;
    const pd = getPaydayForMonth(year, month);
    openModal(`
      <div class="stack-sm">
        <div class="row-between">
          <h3 class="h2">Ubah Tanggal Gajian — ${MONTH_NAMES[month - 1]} ${year}</h3>
          <button type="button" id="modal-close-x" class="btn btn-ghost btn-icon">✕</button>
        </div>
        <p class="text-xs muted" style="margin:0;">Saat ini: <strong>${formatDateID(pd.date, true)}</strong>.</p>
        <form id="form-override-payday" class="stack-sm">
          <div class="stack-xs">
            <label class="text-xs muted font-bold">Tanggal Gajian Aktual (dd/mm/yyyy)</label>
            ${renderDateInput('override-date', pd.date, '', true)}
          </div>
          <div class="row-between" style="padding-top:6px;">
            <button type="button" id="btn-reset-override" class="btn btn-ghost btn-sm">Kembalikan Otomatis</button>
            <div class="row">
              <button type="button" id="modal-cancel" class="btn btn-secondary">Batal</button>
              <button type="submit" class="btn btn-primary">Simpan</button>
            </div>
          </div>
        </form>
      </div>
    `);
    wireDateInput('override-date');
    document.getElementById('modal-close-x').addEventListener('click', closeModal);
    document.getElementById('modal-cancel').addEventListener('click', closeModal);
    document.getElementById('btn-reset-override').addEventListener('click', () => {
      delete state.paydayOverrides[key];
      saveState();
      closeModal();
      showToast('Dikembalikan ke jadwal otomatis.');
      renderAll();
    });
    document.getElementById('form-override-payday').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = readDateInputISO('override-date');
      if (!val) {
        showToast('Format tanggal harus dd/mm/yyyy yang valid.', 'warning');
        return;
      }
      state.paydayOverrides[key] = val;
      saveState();
      closeModal();
      showToast(`Gajian ${MONTH_NAMES[month - 1]} ${year} diatur ke ${formatDateID(val, true)}.`);
      renderAll();
    });
  }

  // =========================================================================
  // 16. EVENT BINDINGS
  // =========================================================================
  function copyBudgetFromPreviousCycle(cycle) {
    const prev = shiftMonth(cycle.year, cycle.month, -1);
    const prevKey = `${prev.year}-${pad2(prev.month)}`;
    const prevData = state.cycleBudgets[prevKey];
    const hasPrevContent = prevData && (
      Object.keys(prevData.allocations || {}).length > 0 ||
      Object.keys(prevData.savingsAllocations || {}).length > 0 ||
      (prevData.savingsTarget || 0) > 0
    );
    if (hasPrevContent) {
      state.cycleBudgets[cycle.key] = {
        incomeTarget: prevData.incomeTarget || 0,
        savingsTarget: prevData.savingsTarget || 0,
        allocations: { ...(prevData.allocations || {}) },
        savingsAllocations: { ...(prevData.savingsAllocations || {}) }
      };
      saveState();
      showToast(`Budget & target tabungan disalin dari ${MONTH_SHORT[prev.month - 1]} ${prev.year}.`);
      renderAll();
      return;
    }
    const keys = Object.keys(state.cycleBudgets).sort().reverse();
    const latestKey = keys.find(k => {
      if (k === cycle.key) return false;
      const d = state.cycleBudgets[k];
      return d && (Object.keys(d.allocations || {}).length > 0 || Object.keys(d.savingsAllocations || {}).length > 0 || (d.savingsTarget || 0) > 0);
    });
    if (latestKey) {
      const ld = state.cycleBudgets[latestKey];
      state.cycleBudgets[cycle.key] = {
        incomeTarget: ld.incomeTarget || 0,
        savingsTarget: ld.savingsTarget || 0,
        allocations: { ...(ld.allocations || {}) },
        savingsAllocations: { ...(ld.savingsAllocations || {}) }
      };
      saveState();
      showToast(`Budget & target tabungan disalin dari periode ${latestKey}.`);
      renderAll();
    } else {
      showToast('Belum ada anggaran di siklus sebelumnya untuk disalin.', 'warning');
    }
  }

  function bindTabEvents(cycle) {
    document.getElementById('btn-open-desc-rules')?.addEventListener('click', openDescriptionRulesModal);
    document.getElementById('btn-open-mp-crosscheck')?.addEventListener('click', openMarketplaceCrossCheckModal);
    if (currentTab === 'overview') {
      document.getElementById('btn-welcome-budget')?.addEventListener('click', () => { currentTab = 'budget'; renderAll(); });
      document.getElementById('btn-welcome-mybca')?.addEventListener('click', () => {
        currentTab = 'transactions';
        renderAll();
        document.getElementById('tx-import-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      document.getElementById('btn-welcome-sync')?.addEventListener('click', () => openSettingsModal());
      document.getElementById('btn-go-uncat')?.addEventListener('click', () => { txFilters = { search: '', type: 'all', category: 'uncategorized' }; currentTab = 'transactions'; renderAll(); });
      document.querySelector('[data-action="go-uncat"]')?.addEventListener('click', () => { txFilters = { search: '', type: 'all', category: 'uncategorized' }; currentTab = 'transactions'; renderAll(); });
      document.getElementById('btn-edit-budget-link')?.addEventListener('click', () => { currentTab = 'budget'; renderAll(); });
      document.getElementById('btn-add-wallet')?.addEventListener('click', () => openWalletModal(null));
      document.getElementById('btn-wallet-transfer')?.addEventListener('click', () => openTransactionModal(null, 'manual', 'transfer'));
      document.querySelectorAll('.edit-wallet-btn').forEach(btn => {
        btn.addEventListener('click', () => openWalletModal(btn.dataset.walletId));
      });
      document.getElementById('btn-quick-add-savings')?.addEventListener('click', () => openTransactionModal(null, 'manual', 'savings'));
      document.getElementById('btn-edit-savings-link')?.addEventListener('click', () => {
        currentTab = 'savings';
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      document.getElementById('btn-quick-add-debt')?.addEventListener('click', () => openTransactionModal(null, 'manual', 'debt'));
      document.getElementById('btn-edit-debt-link')?.addEventListener('click', () => {
        currentTab = 'debt';
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      document.getElementById('btn-see-all-tx')?.addEventListener('click', () => { txFilters = { search: '', type: 'all', category: 'all' }; currentTab = 'transactions'; renderAll(); });
      document.getElementById('btn-quick-import-mybca')?.addEventListener('click', () => {
        currentTab = 'transactions';
        renderAll();
        document.getElementById('tx-import-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      document.querySelectorAll('.chart-mode-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.chartMode === 'budget' ? 'budget' : 'donut';
          if (mode === overviewChartMode) return;
          overviewChartMode = mode;
          renderAll();
        });
      });
    }

    if (currentTab === 'budget') {
      const incomeEl = document.getElementById('input-income-target');
      const catInputs = Array.from(document.querySelectorAll('.budget-cat-input'));
      const debtInputs = Array.from(document.querySelectorAll('.budget-debt-input'));
      const quickBudgetEl = document.getElementById('quick-cat-budget');
      const statusBadge = document.getElementById('budget-autosave-status');
      let autoSaveTimer = null;

      document.getElementById('btn-budget-add-debt')?.addEventListener('click', () => openDebtModal(null));
      document.getElementById('btn-go-savings-tab')?.addEventListener('click', () => {
        currentTab = 'savings';
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      function setSavedStatus(label, isSaving = false) {
        if (!statusBadge) return;
        statusBadge.textContent = label;
        statusBadge.className = `badge text-xs ${isSaving ? 'badge-warning' : 'badge-success'}`;
      }

      function recalcAndUpdateDOM() {
        const inc = Number(incomeEl.value.replace(/[^0-9]/g, '')) || 0;
        let sum = 0;
        catInputs.forEach(inp => {
          const bVal = Number(inp.value.replace(/[^0-9]/g, '')) || 0;
          sum += bVal;
          const card = inp.closest('[data-budget-cat-card]');
          if (card) {
            const actual = Number(inp.dataset.catActual) || 0;
            const rem = bVal - actual;
            const pct = bVal > 0 ? (actual / bVal) * 100 : (actual > 0 ? 100 : 0);
            const sharePct = inc > 0 ? ((bVal / inc) * 100).toFixed(1) : '0.0';
            const badge = card.querySelector('.budget-cat-share-badge');
            if (badge) {
              badge.className = `badge budget-cat-share-badge ${rem < 0 ? 'badge-error' : 'badge-neutral'}`;
              badge.textContent = rem < 0 ? `Terlewat ${formatRp(Math.abs(rem))}` : `${sharePct}%`;
            }
            const fill = card.querySelector('.pace-fill');
            const pctTxt = card.querySelector('.pace-pct');
            if (fill) {
              fill.style.width = `${Math.min(100, Math.max(0, pct)).toFixed(1)}%`;
              fill.classList.toggle('pace-fill-over', rem < 0);
            }
            if (pctTxt) {
              pctTxt.textContent = `${Math.round(pct)}%`;
              pctTxt.classList.toggle('text-error', rem < 0);
            }
          }
        });
        const curSummary = computeCycleSummary(cycle);
        const unalloc = inc - sum - curSummary.savingsTarget;
        const totEl = document.getElementById('budget-total-allocated');
        const allocPctEl = document.getElementById('budget-alloc-pct');
        const unEl = document.getElementById('budget-unallocated');
        const unNoteEl = document.getElementById('budget-unalloc-note');
        if (totEl) totEl.textContent = formatRp(sum);
        if (allocPctEl) allocPctEl.textContent = `${inc > 0 ? ((sum / inc) * 100).toFixed(1) : '0.0'}% dari gaji`;
        if (unEl) {
          unEl.textContent = formatRp(unalloc);
          unEl.className = `kpi-value tabular ${unalloc < 0 ? 'text-error' : 'text-success'}`;
        }
        if (unNoteEl) unNoteEl.textContent = unalloc < 0 ? 'Alokasi melebihi gaji!' : 'Sisa belum dibagi';
      }

      function persistBudgetRealtime() {
        const targetObj = ensureCycleBudget(cycle.key);
        targetObj.incomeTarget = Number(incomeEl.value.replace(/[^0-9]/g, '')) || 0;
        targetObj.allocations = targetObj.allocations || {};
        catInputs.forEach(inp => { targetObj.allocations[inp.dataset.catId] = Number(inp.value.replace(/[^0-9]/g, '')) || 0; });
        targetObj.debtAllocations = targetObj.debtAllocations || {};
        debtInputs.forEach(inp => { targetObj.debtAllocations[inp.dataset.debtId] = Number(inp.value.replace(/[^0-9]/g, '')) || 0; });
        saveState();
        setSavedStatus('Tersimpan otomatis', false);
      }

      [incomeEl, ...catInputs, ...debtInputs].filter(Boolean).forEach(inp => {
        inp.addEventListener('input', () => {
          const digits = inp.value.replace(/[^0-9]/g, '');
          inp.value = digits ? Number(digits).toLocaleString('id-ID') : '';
          recalcAndUpdateDOM();
          setSavedStatus('Menyimpan...', true);
          clearTimeout(autoSaveTimer);
          autoSaveTimer = setTimeout(persistBudgetRealtime, 350);
        });
        inp.addEventListener('change', () => {
          clearTimeout(autoSaveTimer);
          persistBudgetRealtime();
        });
      });

      quickBudgetEl?.addEventListener('input', () => {
        const digits = quickBudgetEl.value.replace(/[^0-9]/g, '');
        quickBudgetEl.value = digits ? Number(digits).toLocaleString('id-ID') : '';
      });

      wireIconPicker(document, 'quick-cat-icon');

      document.getElementById('form-quick-add-cat')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('quick-cat-name').value.trim();
        const group = document.getElementById('quick-cat-group').value;
        const icon = document.getElementById('quick-cat-icon')?.value || null;
        const budgetVal = Number(quickBudgetEl.value.replace(/[^0-9]/g, '')) || 0;
        if (!name) return;

        clearTimeout(autoSaveTimer);
        const targetObj = ensureCycleBudget(cycle.key);
        targetObj.incomeTarget = Number(incomeEl.value.replace(/[^0-9]/g, '')) || 0;

        const newId = 'cat_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
        state.expenseCategories.push({
          id: newId,
          name,
          group,
          icon,
          colorIdx: state.expenseCategories.length % CHART_COLORS.length,
          keywords: [name.toLowerCase()]
        });
        if (budgetVal > 0) targetObj.allocations[newId] = budgetVal;
        saveState();
        showToast(`Kategori "${name}" ditambahkan!`);
        renderAll();
      });

      document.getElementById('btn-copy-prev-budget')?.addEventListener('click', () => copyBudgetFromPreviousCycle(cycle));
      document.getElementById('btn-load-optional-template')?.addEventListener('click', () => {
        state.expenseCategories = JSON.parse(JSON.stringify(OPTIONAL_EXPENSE_TEMPLATE));
        saveState();
        showToast('Template kategori umum ditambahkan — bebas diedit atau dihapus.');
        renderAll();
      });

      document.querySelectorAll('.move-cat-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const cid = btn.dataset.catId;
          const dir = Number(btn.dataset.dir) || 0;
          const idx = state.expenseCategories.findIndex(c => c.id === cid);
          const targetIdx = idx + dir;
          if (idx < 0 || targetIdx < 0 || targetIdx >= state.expenseCategories.length) return;
          const tmp = state.expenseCategories[idx];
          state.expenseCategories[idx] = state.expenseCategories[targetIdx];
          state.expenseCategories[targetIdx] = tmp;
          saveState();
          renderAll();
        });
      });
      document.querySelectorAll('.edit-cat-btn').forEach(btn => btn.addEventListener('click', () => openCategoryModal(btn.dataset.catId)));
      document.querySelectorAll('.delete-cat-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const cid = btn.dataset.catId;
          const cat = state.expenseCategories.find(c => c.id === cid);
          if (!cat || !confirm(`Hapus kategori "${cat.name}"?`)) return;
          state.expenseCategories = state.expenseCategories.filter(c => c.id !== cid);
          state.transactions.forEach(t => { if (t.categoryId === cid) t.categoryId = null; });
          Object.values(state.cycleBudgets).forEach(b => { if (b.allocations) delete b.allocations[cid]; });
          saveState();
          showToast('Kategori dihapus.');
          renderAll();
        });
      });

      document.getElementById('form-add-inc-cat')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const nm = document.getElementById('new-inc-cat-name').value.trim();
        if (!nm) return;
        state.incomeCategories.push({ id: 'inc_' + Date.now().toString(36), name: nm, keywords: [nm.toLowerCase()] });
        saveState();
        showToast(`Kategori pemasukan "${nm}" ditambahkan.`);
        renderAll();
      });
      document.querySelectorAll('.del-inc-cat-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.incId;
          state.incomeCategories = state.incomeCategories.filter(c => c.id !== id);
          state.transactions.forEach(t => { if (t.categoryId === id) t.categoryId = null; });
          saveState();
          renderAll();
        });
      });
    }

    if (currentTab === 'savings') {
      const savingsGlobalEl = document.getElementById('input-savings-target');
      const savInputs = Array.from(document.querySelectorAll('.budget-sav-input'));
      const quickSavCycleEl = document.getElementById('quick-sav-cycle');
      const quickSavTotalEl = document.getElementById('quick-sav-total');
      const savStatusBadge = document.getElementById('savings-autosave-status');
      let savSaveTimer = null;

      function setSavStatus(label, isSaving = false) {
        if (!savStatusBadge) return;
        savStatusBadge.textContent = label;
        savStatusBadge.className = `badge text-xs ${isSaving ? 'badge-warning' : 'badge-success'}`;
      }

      function persistSavingsRealtime() {
        const targetObj = ensureCycleBudget(cycle.key);
        if (savingsGlobalEl && !savingsGlobalEl.disabled) {
          targetObj.savingsTarget = Number(savingsGlobalEl.value.replace(/[^0-9]/g, '')) || 0;
        }
        targetObj.savingsAllocations = targetObj.savingsAllocations || {};
        savInputs.forEach(inp => {
          targetObj.savingsAllocations[inp.dataset.savId] = Number(inp.value.replace(/[^0-9]/g, '')) || 0;
        });
        saveState();
        setSavStatus('Tersimpan otomatis', false);

        const sNow = computeCycleSummary(cycle);
        const targetValEl = document.getElementById('sav-tab-target-val');
        const statusNoteEl = document.getElementById('sav-tab-status-note');
        if (targetValEl) targetValEl.textContent = formatRp(sNow.savingsTarget);
        if (statusNoteEl) {
          statusNoteEl.innerHTML = sNow.savingsTarget > 0
            ? (sNow.savingsAchieved
              ? (sNow.savingsExcess > 0 ? `Mantap! Melebihi target <strong class="text-savings">+${formatRp(sNow.savingsExcess)}</strong>` : 'Target tabungan siklus ini tercapai.')
              : `Sisa target siklus: <strong style="color:var(--text);">${formatRp(sNow.savingsRemaining)}</strong>`)
            : 'Atur target tabungan siklus ini di bawah.';
        }
      }

      [savingsGlobalEl, ...savInputs].filter(Boolean).forEach(inp => {
        inp.addEventListener('input', () => {
          const digits = inp.value.replace(/[^0-9]/g, '');
          inp.value = digits ? Number(digits).toLocaleString('id-ID') : '';
          setSavStatus('Menyimpan...', true);
          clearTimeout(savSaveTimer);
          savSaveTimer = setTimeout(persistSavingsRealtime, 350);
        });
        inp.addEventListener('change', () => {
          clearTimeout(savSaveTimer);
          persistSavingsRealtime();
        });
      });

      [quickSavCycleEl, quickSavTotalEl].filter(Boolean).forEach(inp => {
        inp.addEventListener('input', () => {
          const digits = inp.value.replace(/[^0-9]/g, '');
          inp.value = digits ? Number(digits).toLocaleString('id-ID') : '';
        });
      });

      document.getElementById('btn-savings-quick-deposit')?.addEventListener('click', () => openTransactionModal(null, 'manual', 'savings'));

      document.getElementById('form-quick-add-savings')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('quick-sav-name').value.trim();
        const cycleVal = Number(quickSavCycleEl?.value.replace(/[^0-9]/g, '')) || 0;
        const totalVal = Number(quickSavTotalEl?.value.replace(/[^0-9]/g, '')) || 0;
        if (!name) return;

        clearTimeout(savSaveTimer);
        const targetObj = ensureCycleBudget(cycle.key);
        if (savingsGlobalEl && !savingsGlobalEl.disabled) {
          targetObj.savingsTarget = Number(savingsGlobalEl.value.replace(/[^0-9]/g, '')) || 0;
        }

        const newId = 'sav_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
        state.savingsGoals = state.savingsGoals || [];
        state.savingsGoals.push({
          id: newId,
          name,
          icon: inferCategoryIconKey(name, 'tabungan'),
          colorIdx: state.savingsGoals.length % CHART_COLORS.length,
          totalTarget: totalVal,
          keywords: [name.toLowerCase()]
        });
        if (cycleVal > 0) targetObj.savingsAllocations[newId] = cycleVal;
        saveState();
        showToast(`Pos tabungan "${name}" ditambahkan!`);
        renderAll();
      });

      document.getElementById('btn-load-savings-template')?.addEventListener('click', () => {
        state.savingsGoals = JSON.parse(JSON.stringify(OPTIONAL_SAVINGS_TEMPLATE));
        saveState();
        showToast('Contoh pos tabungan ditambahkan — bebas diedit atau dihapus.');
        renderAll();
      });
      document.querySelectorAll('.edit-sav-btn').forEach(btn => btn.addEventListener('click', () => openSavingsGoalModal(btn.dataset.savId)));
      document.querySelectorAll('.delete-sav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const sid = btn.dataset.savId;
          const g = (state.savingsGoals || []).find(x => x.id === sid);
          if (!g || !confirm(`Hapus pos tabungan "${g.name}"?`)) return;
          state.savingsGoals = (state.savingsGoals || []).filter(x => x.id !== sid);
          state.transactions.forEach(t => { if (t.type === 'savings' && t.categoryId === sid) t.categoryId = null; });
          Object.values(state.cycleBudgets).forEach(b => { if (b.savingsAllocations) delete b.savingsAllocations[sid]; });
          saveState();
          showToast('Pos tabungan dihapus.');
          renderAll();
        });
      });
      document.querySelectorAll('.edit-tx-btn').forEach(btn => btn.addEventListener('click', () => openTransactionModal(btn.dataset.txId)));
    }

    if (currentTab === 'debt') {
      const debtInputs = Array.from(document.querySelectorAll('.debt-cycle-input'));
      const quickDebtTotalEl = document.getElementById('quick-debt-total');
      const quickDebtMonthlyEl = document.getElementById('quick-debt-monthly');
      const debtStatusBadge = document.getElementById('debt-autosave-status');
      let debtSaveTimer = null;

      function setDebtStatus(label, isSaving = false) {
        if (!debtStatusBadge) return;
        debtStatusBadge.textContent = label;
        debtStatusBadge.className = `badge text-xs ${isSaving ? 'badge-warning' : 'badge-success'}`;
      }

      function persistDebtRealtime() {
        const targetObj = ensureCycleBudget(cycle.key);
        targetObj.debtAllocations = targetObj.debtAllocations || {};
        debtInputs.forEach(inp => {
          targetObj.debtAllocations[inp.dataset.debtId] = Number(inp.value.replace(/[^0-9]/g, '')) || 0;
        });
        saveState();
        setDebtStatus('Tersimpan otomatis', false);
        const sNow = computeCycleSummary(cycle);
        const targetValEl = document.getElementById('debt-tab-target-val');
        if (targetValEl) targetValEl.textContent = formatRp(sNow.debtTargetCycle);
      }

      debtInputs.forEach(inp => {
        inp.addEventListener('input', () => {
          const digits = inp.value.replace(/[^0-9]/g, '');
          inp.value = digits ? Number(digits).toLocaleString('id-ID') : '';
          setDebtStatus('Menyimpan...', true);
          clearTimeout(debtSaveTimer);
          debtSaveTimer = setTimeout(persistDebtRealtime, 350);
        });
        inp.addEventListener('change', () => {
          clearTimeout(debtSaveTimer);
          persistDebtRealtime();
        });
      });

      [quickDebtTotalEl, quickDebtMonthlyEl].filter(Boolean).forEach(inp => {
        inp.addEventListener('input', () => {
          const digits = inp.value.replace(/[^0-9]/g, '');
          inp.value = digits ? Number(digits).toLocaleString('id-ID') : '';
        });
      });

      document.getElementById('btn-debt-quick-pay')?.addEventListener('click', () => openTransactionModal(null, 'manual', 'debt'));
      document.getElementById('btn-debt-add-modal')?.addEventListener('click', () => openDebtModal(null));
      document.querySelectorAll('.edit-debt-btn').forEach(btn => btn.addEventListener('click', () => openDebtModal(btn.dataset.debtId)));
      document.querySelectorAll('.delete-debt-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.debtId;
          const d = (state.debts || []).find(x => x.id === id);
          if (!d) return;
          if (!confirm(`Hapus hutang "${d.name}"? Riwayat transaksi pembayaran tetap tersimpan.`)) return;
          state.debts = (state.debts || []).filter(x => x.id !== id);
          state.transactions.forEach(t => { if (t.type === 'debt' && t.categoryId === id) t.categoryId = null; });
          Object.values(state.cycleBudgets).forEach(b => { if (b.debtAllocations) delete b.debtAllocations[id]; });
          saveState();
          showToast('Hutang / cicilan dihapus.');
          renderAll();
        });
      });
      document.getElementById('form-quick-add-debt')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('quick-debt-name').value.trim();
        const totalAmount = Number(quickDebtTotalEl?.value.replace(/[^0-9]/g, '')) || 0;
        const monthlyTarget = Number(quickDebtMonthlyEl?.value.replace(/[^0-9]/g, '')) || 0;
        if (!name) return;
        clearTimeout(debtSaveTimer);
        state.debts = state.debts || [];
        state.debts.push({
          id: uid('debt'),
          name,
          totalAmount,
          monthlyTarget,
          icon: inferCategoryIconKey(name, 'cicilan'),
          colorIdx: state.debts.length % CHART_COLORS.length,
          keywords: [name.toLowerCase()]
        });
        saveState();
        showToast(`Hutang / cicilan "${name}" ditambahkan!`);
        renderAll();
      });
      document.querySelectorAll('.edit-tx-btn').forEach(btn => btn.addEventListener('click', () => openTransactionModal(btn.dataset.txId)));
    }

    if (currentTab === 'transactions') {
      document.getElementById('tx-search')?.addEventListener('input', (e) => {
        txFilters.search = e.target.value;
        const pos = e.target.selectionStart;
        renderAll();
        const n = document.getElementById('tx-search');
        if (n) { n.focus(); n.setSelectionRange(pos, pos); }
      });
      document.getElementById('tx-filter-type')?.addEventListener('change', (e) => { txFilters.type = e.target.value; renderAll(); });
      document.getElementById('tx-filter-cat')?.addEventListener('change', (e) => { txFilters.category = e.target.value; renderAll(); });

      document.querySelectorAll('.tx-week-group').forEach(det => {
        det.addEventListener('toggle', () => {
          const isFiltering = Boolean(txFilters.search.trim() || txFilters.type !== 'all' || txFilters.category !== 'all');
          if (!isFiltering && det.dataset.weekKey) txWeekOpenMap[det.dataset.weekKey] = det.open;
        });
      });

      document.querySelectorAll('.inline-tx-cat').forEach(sel => {
        sel.addEventListener('change', (e) => {
          const tx = state.transactions.find(t => t.id === sel.dataset.txId);
          if (!tx) return;
          tx.categoryId = e.target.value || null;
          saveState();
          showToast(tx.categoryId ? 'Kategori diperbarui.' : 'Kategori dikosongkan.');
          if (txFilters.category !== 'all') {
            renderAll();
            return;
          }
          // Update icon, border, and nav badge in-place so mobile scroll never jumps
          sel.style.borderColor = tx.categoryId ? '' : 'var(--warning)';
          sel.style.fontWeight = tx.categoryId ? '' : '600';
          const rowEl = sel.closest('.tx-row');
          const iconSlot = rowEl?.querySelector('.tx-row-icon');
          if (iconSlot) iconSlot.innerHTML = renderTxIcon(tx, getCategoryById(tx.categoryId, tx.type));
          renderChrome();
        });
      });
      document.querySelectorAll('.edit-tx-btn').forEach(btn => btn.addEventListener('click', () => openTransactionModal(btn.dataset.txId)));
      document.querySelectorAll('.delete-tx-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const tx = state.transactions.find(t => t.id === btn.dataset.txId);
          if (!tx || !confirm(`Hapus transaksi "${tx.description}" (${formatRp(tx.amount)})?`)) return;
          state.transactions = state.transactions.filter(t => t.id !== btn.dataset.txId);
          saveState();
          showToast('Transaksi dihapus.');
          renderAll();
        });
      });
    }

    if (currentTab === 'mybca' || currentTab === 'transactions') {
      const pasteArea = document.getElementById('mybca-paste-area');
      const yearSel = document.getElementById('mybca-year-select');
      const fileInput = document.getElementById('mybca-file-input');
      const dropzone = document.getElementById('mybca-dropzone');
      const imgInput = document.getElementById('mybca-img-input');
      const imgDropzone = document.getElementById('mybca-img-dropzone');

      function updateOcrUI(status, pct) {
        ocrStatusText = status;
        ocrProgressPct = pct;
        const lbl = document.getElementById('ocr-status-label');
        const pctEl = document.getElementById('ocr-pct-label');
        const fillEl = document.getElementById('ocr-progress-fill');
        if (lbl) lbl.textContent = status;
        if (pctEl) pctEl.textContent = `${pct}%`;
        if (fillEl) fillEl.style.width = `${pct}%`;
      }

      async function handleScreenshots(files) {
        if (!files || !files.length || ocrBusy) return;
        const yr = Number(yearSel?.value) || cycle.year;
        ocrBusy = true;
        ocrStatusText = 'Menyiapkan pemindai screenshot...';
        ocrProgressPct = 5;
        renderAll();
        try {
          const res = await scanMyBCAScreenshots(files, yr, (status, pct) => updateOcrUI(status, pct));
          ocrBusy = false;
          if (!res.rows.length) {
            showToast('Tidak ditemukan transaksi IDR pada gambar tersebut. Pastikan screenshot jelas menampilkan daftar mutasi myBCA.', 'warning');
            renderAll();
            return;
          }
          importStaging = res.rows;
          importMeta = { format: res.format, periodHint: res.periodHint, yearUsed: res.yearUsed };
          showToast(`${res.rows.length} transaksi berhasil dibaca dari screenshot!`);
          renderAll();
        } catch (err) {
          ocrBusy = false;
          showToast('Gagal membaca screenshot: ' + (err.message || err), 'error');
          renderAll();
        }
      }

      imgInput?.addEventListener('change', (e) => {
        if (e.target.files?.length) handleScreenshots(e.target.files);
      });
      if (imgDropzone) {
        imgDropzone.addEventListener('dragover', (e) => { e.preventDefault(); imgDropzone.classList.add('dragover'); });
        imgDropzone.addEventListener('dragleave', () => imgDropzone.classList.remove('dragover'));
        imgDropzone.addEventListener('drop', (e) => {
          e.preventDefault();
          imgDropzone.classList.remove('dragover');
          if (e.dataTransfer?.files?.length) handleScreenshots(e.dataTransfer.files);
        });
      }

      function refreshStagingTotalsInPlace() {
        const sel = importStaging.filter(r => r.selected);
        const db = sel.filter(r => r.type === 'expense').reduce((a, b) => a + b.amount, 0);
        const cr = sel.filter(r => r.type === 'income').reduce((a, b) => a + b.amount, 0);
        const selEl = document.getElementById('imp-sel-count');
        const dbEl = document.getElementById('imp-total-db');
        const crEl = document.getElementById('imp-total-cr');
        const btnCnt = document.getElementById('imp-commit-count');
        const chkAll = document.getElementById('imp-check-all');
        if (selEl) selEl.textContent = `${sel.length} / ${importStaging.length}`;
        if (dbEl) dbEl.textContent = `-${formatRp(db)}`;
        if (crEl) crEl.textContent = `+${formatRp(cr)}`;
        if (btnCnt) btnCnt.textContent = String(sel.length);
        if (chkAll) chkAll.checked = sel.length === importStaging.length;
      }

      document.getElementById('imp-check-all')?.addEventListener('change', (e) => {
        const checked = e.target.checked;
        importStaging.forEach(r => { r.selected = checked; });
        document.querySelectorAll('.imp-row-check').forEach(chk => { chk.checked = checked; });
        document.querySelectorAll('.imp-card').forEach(card => card.classList.toggle('imp-card-muted', !checked));
        refreshStagingTotalsInPlace();
      });

      document.querySelectorAll('.imp-row-check').forEach(chk => chk.addEventListener('change', (e) => {
        const row = importStaging.find(r => r.tempId === chk.dataset.tempId);
        if (row) row.selected = e.target.checked;
        const card = document.querySelector(`.imp-card[data-card-id="${chk.dataset.tempId}"]`);
        if (card) card.classList.toggle('imp-card-muted', !e.target.checked);
        refreshStagingTotalsInPlace();
      }));

      document.querySelectorAll('.imp-desc-input').forEach(inp => inp.addEventListener('change', (e) => {
        const row = importStaging.find(r => r.tempId === inp.dataset.tempId);
        if (row) row.description = e.target.value.trim() || row.rawDescription;
      }));

      document.querySelectorAll('.imp-toggle-type').forEach(btn => btn.addEventListener('click', () => {
        const row = importStaging.find(r => r.tempId === btn.dataset.tempId);
        if (!row) return;
        row.type = nextTxType(row.type);
        row.suggestedCategoryId = suggestCategory(row.rawDescription + ' ' + row.description, row.type);
        row.categoryId = row.suggestedCategoryId || null;
        renderAll();
      }));

      document.querySelectorAll('.imp-cat-select').forEach(sel => sel.addEventListener('change', (e) => {
        const row = importStaging.find(r => r.tempId === sel.dataset.tempId);
        if (!row) return;
        row.categoryId = e.target.value || null;
        row.autoCategorized = false;
        sel.style.borderColor = row.categoryId ? '' : 'var(--warning)';
        const iconHolder = document.querySelector(`[data-icon-for="${sel.dataset.tempId}"]`);
        if (iconHolder) {
          const cat = getCategoryById(row.categoryId, row.type);
          iconHolder.innerHTML = renderTxIcon(row, cat);
        }
      }));

      document.getElementById('btn-clear-staging')?.addEventListener('click', () => { importStaging = []; importMeta = null; renderAll(); });
      document.getElementById('btn-commit-import')?.addEventListener('click', () => {
        const toImport = importStaging.filter(r => r.selected);
        if (!toImport.length) { showToast('Pilih minimal 1 transaksi.', 'warning'); return; }
        toImport.forEach(r => {
          state.transactions.push({
            id: uid(), date: r.date, type: r.type, amount: r.amount,
            categoryId: r.categoryId || null, description: r.description,
            rawDescription: r.rawDescription, source: 'myBCA', fingerprint: r.fingerprint
          });
        });
        saveState();
        const latestDate = toImport.map(r => r.date).sort().reverse()[0];
        const targetCycle = findCycleForDate(latestDate);
        selectedCycle = { year: targetCycle.year, month: targetCycle.month };
        const uncatImported = toImport.filter(r => !r.categoryId).length;
        importStaging = [];
        importMeta = null;
        if (uncatImported > 0) {
          txFilters = { search: '', type: 'all', category: 'uncategorized' };
          currentTab = 'transactions';
          showToast(`${toImport.length} mutasi diimpor! ${uncatImported} menunggu dipilih kategorinya.`);
        } else {
          currentTab = 'overview';
          showToast(`${toImport.length} mutasi myBCA masuk ke realisasi!`);
        }
        renderAll();
      });
    }

    if (currentTab === 'schedule') {
      bindScheduleEvents(cycle, { inModal: false });
    }
  }

  function bindScheduleEvents(cycle, opts = {}) {
    const refreshAfter = () => {
      renderAll();
      if (opts.inModal) openSettingsModal();
    };
    // Google Login & Firestore DB events
    document.getElementById('btn-fb-login')?.addEventListener('click', async () => {
      await signInWithGoogle();
      if (opts.inModal) openSettingsModal();
    });
    document.getElementById('btn-fb-logout')?.addEventListener('click', async () => {
      await signOutGoogle();
      if (opts.inModal) openSettingsModal();
    });
    document.getElementById('btn-fb-sync-now')?.addEventListener('click', async () => {
      await smartSyncWithCloud(false);
      if (opts.inModal) openSettingsModal();
    });
    document.getElementById('btn-fb-pull-now')?.addEventListener('click', async () => {
      const cloud = await pullFromCloud(false);
      if (cloud && cloud.data) {
        if (!confirm('Timpa data lokal di perangkat ini dengan data dari database online?')) return;
        state = { ...createEmptyState(), ...cloud.data };
        ensureWallets();
        cleanupImportedMyBCADescriptions();
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
        syncConfig.lastSyncedAt = Date.now();
        saveSyncConfig();
        showToast('Data dari database online berhasil dimuat!');
        refreshAfter();
      } else if (cloud && !cloud.data) {
        showToast('Database online untuk akun ini masih kosong — klik "Sinkronkan Sekarang" untuk mengunggah data lokal.', 'warning');
      }
    });
    document.getElementById('form-fb-config')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = document.getElementById('fb-config-input')?.value || '';
      const cfg = parseFirebaseConfigInput(raw);
      if (!cfg) {
        showToast('Format firebaseConfig tidak valid. Pastikan ada apiKey dan projectId.', 'error');
        return;
      }
      try { localStorage.setItem(FIREBASE_CFG_STORAGE_KEY, JSON.stringify(cfg)); } catch (err) {}
      if (initFirebase()) {
        showToast('Firebase terhubung! Silakan klik Masuk dengan Google.');
        if (opts.inModal) openSettingsModal();
      } else {
        showToast('Gagal mengaktifkan Firebase: ' + (lastSyncError || 'cek konfigurasi'), 'error');
      }
    });

    wireDateInput('next-payday-date');
    document.getElementById('form-next-payday')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const iso = readDateInputISO('next-payday-date');
      if (!iso) {
        showToast('Format tanggal harus dd/mm/yyyy yang valid.', 'warning');
        return;
      }
      const nextYM = shiftMonth(cycle.year, cycle.month, 1);
      const nextKey = `${nextYM.year}-${pad2(nextYM.month)}`;
      state.paydayOverrides[nextKey] = iso;
      saveState();
      showToast(`Tanggal gajian berikutnya diset ke ${formatDateID(iso)}.`);
      refreshAfter();
    });
    document.getElementById('btn-reset-next-payday')?.addEventListener('click', () => {
      const nextYM = shiftMonth(cycle.year, cycle.month, 1);
      const nextKey = `${nextYM.year}-${pad2(nextYM.month)}`;
      delete state.paydayOverrides[nextKey];
      saveState();
      showToast('Tanggal gajian dikembalikan ke default.');
      refreshAfter();
    });

    document.getElementById('btn-export-json')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gajianflow-backup-${todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup JSON diunduh.');
    });
    // Admin allowlist panel events
    if (isCurrentUserAdmin() && document.getElementById('admin-allowed-list')) {
      loadAllowedUsers();
      document.getElementById('btn-admin-refresh')?.addEventListener('click', () => loadAllowedUsers());
      document.getElementById('form-admin-add-user')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const emailEl = document.getElementById('admin-user-email');
        const noteEl = document.getElementById('admin-user-note');
        const ok = await addAllowedUser(emailEl?.value || '', noteEl?.value || '');
        if (ok) {
          if (emailEl) emailEl.value = '';
          if (noteEl) noteEl.value = '';
        }
      });
    }

    document.getElementById('input-import-json')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const rawText = String(ev.target.result || '');
          const trimmed = rawText.trim();
          const isCsv = /\.csv$/i.test(f.name || '') || (!trimmed.startsWith('{') && !trimmed.startsWith('['));
          const parsed = isCsv ? parseGajianFlowCSV(rawText) : JSON.parse(rawText);
          const count = applyImportedStateData(parsed);
          showToast(`Berhasil mengimpor ${count} transaksi${isCsv ? ' dari Google Sheets CSV' : ''}!`);
          refreshAfter();
        } catch (err) {
          showToast('Gagal mengimpor file: ' + err.message, 'error');
        }
      };
      reader.readAsText(f);
    });

    document.getElementById('form-import-sheets-url')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const urlEl = document.getElementById('sheets-legacy-url');
      const pinEl = document.getElementById('sheets-legacy-pin');
      const btn = document.getElementById('btn-import-sheets-url');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Menarik...';
      }
      try {
        const count = await importFromAppsScript(urlEl?.value || '', pinEl?.value || '');
        showToast(`Berhasil menarik ${count} transaksi dari Google Sheets & disinkronkan ke Firestore!`);
        refreshAfter();
      } catch (err) {
        showToast('Gagal tarik dari Sheets: ' + (err.message || err), 'error');
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Tarik dari Sheets';
        }
      }
    });
    document.getElementById('btn-export-csv')?.addEventListener('click', () => {
      const txs = getCycleTransactions(cycle);
      const header = ['Tanggal', 'Tipe', 'Kategori', 'Keterangan', 'Nominal', 'Sumber'];
      const rows = txs.map(t => {
        const cat = getCategoryById(t.categoryId, t.type);
        const typeLabel = t.type === 'income' ? 'Pemasukan (CR)' : (t.type === 'savings' ? 'Tabungan (Achievement)' : (t.type === 'debt' ? 'Cicilan' : 'Pengeluaran (DB)'));
        return [formatDateID(t.date), typeLabel, cat ? cat.name : (t.type === 'savings' ? 'Tabungan Umum' : 'Belum Dikategorikan'), `"${String(t.description || '').replace(/"/g, '""')}"`, t.amount, t.source || 'manual'].join(',');
      });
      const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `laporan-${cycle.key}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Laporan ${cycle.label} diunduh (.CSV).`);
    });
    document.getElementById('btn-reset-empty')?.addEventListener('click', () => {
      if (!confirm('Hapus semua transaksi yang ada?')) return;
      state.transactions = [];
      saveState();
      showToast('Semua transaksi dikosongkan.');
      refreshAfter();
    });
  }

  // =========================================================================
  // 17. MAIN RENDER & BOOT
  // =========================================================================
  function renderDockChatReply() {
    const el = document.getElementById('dock-chat-reply');
    if (!el) return;
    if (!lastQuickChatReply) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }
    el.classList.remove('hidden');
    el.innerHTML = `
      <div class="row-between" style="gap:8px;">
        <span class="text-xs muted truncate">Chat: <strong>"${esc(lastQuickChatReply.userText)}"</strong></span>
        <div class="row" style="gap:4px; flex-shrink:0;">
          <button type="button" id="btn-dock-open-history" class="btn btn-ghost btn-sm" style="padding:2px 7px; font-size:11px;">Riwayat</button>
          <button type="button" id="btn-close-dock-reply" class="btn btn-ghost btn-icon" style="padding:2px 6px; font-size:12px;" title="Tutup">✕</button>
        </div>
      </div>
      <div class="text-xs">${esc(lastQuickChatReply.botMsg.text)}</div>
      ${lastQuickChatReply.botMsg.summaryHtml || ''}
      ${renderChatTxCards(lastQuickChatReply.botMsg.txIds)}
    `;
    document.getElementById('btn-close-dock-reply')?.addEventListener('click', () => {
      lastQuickChatReply = null;
      renderDockChatReply();
    });
    document.getElementById('btn-dock-open-history')?.addEventListener('click', () => {
      lastQuickChatReply = null;
      renderDockChatReply();
      openTransactionModal(null, 'chat');
    });
    wireChatCards(el, () => renderAll());
  }

  let introOverviewDone = false;
  let introBudgetBarsDone = false;
  let introSavingsBarsDone = false;
  let introDebtBarsDone = false;
  let introDonutDone = false;
  let introBudgetCompareDone = false;
  let introObserver = null;

  function animateIntroBlock(block, durationMs = 950) {
    if (!block || block.dataset.animStarted) return;
    block.dataset.animStarted = '1';
    const numEls = Array.from(block.querySelectorAll('.anim-rp'));
    const barEls = Array.from(block.querySelectorAll('[data-anim-bar]'));
    const pctEls = Array.from(block.querySelectorAll('[data-anim-pct]'));
    const donutEls = Array.from(block.querySelectorAll('[data-donut-len]'));
    if (!numEls.length && !barEls.length && !donutEls.length) return;

    const reduced = durationMs <= 0 || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (reduced) {
      numEls.forEach(el => { el.textContent = Number(el.dataset.target || 0).toLocaleString('id-ID'); });
      barEls.forEach(el => { el.style.width = `${el.dataset.animBar}%`; });
      pctEls.forEach(el => { el.textContent = `${el.dataset.animPct}%`; });
      donutEls.forEach(el => {
        const len = Number(el.dataset.donutLen || 0);
        const circ = Number(el.dataset.donutCirc || 289.03);
        el.setAttribute('stroke-dasharray', `${len.toFixed(2)} ${(circ - len).toFixed(2)}`);
        el.setAttribute('stroke-dashoffset', String(el.dataset.donutOffset || 0));
      });
      return;
    }

    // Prevent CSS `transition: width 260ms` from fighting frame-by-frame rAF updates
    barEls.forEach(el => { el.style.transition = 'none'; });

    const start = performance.now();
    function easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }
    function tick(now) {
      const raw = Math.min(1, (now - start) / durationMs);
      const eased = easeInOutCubic(raw);
      numEls.forEach(el => {
        el.textContent = Math.round(Number(el.dataset.target || 0) * eased).toLocaleString('id-ID');
      });
      barEls.forEach(el => {
        el.style.width = `${(Number(el.dataset.animBar || 0) * eased).toFixed(2)}%`;
      });
      pctEls.forEach(el => {
        el.textContent = `${Math.round(Number(el.dataset.animPct || 0) * eased)}%`;
      });
      donutEls.forEach(el => {
        const len = Number(el.dataset.donutLen || 0) * eased;
        const off = Number(el.dataset.donutOffset || 0) * eased;
        const circ = Number(el.dataset.donutCirc || 289.03);
        el.setAttribute('stroke-dasharray', `${len.toFixed(2)} ${(circ - len).toFixed(2)}`);
        el.setAttribute('stroke-dashoffset', off.toFixed(2));
      });
      if (raw < 1) {
        requestAnimationFrame(tick);
      } else {
        barEls.forEach(el => { el.style.transition = ''; });
      }
    }
    requestAnimationFrame(tick);
  }

  function runIntroAnimation(durationMs = 950) {
    if (introObserver) { introObserver.disconnect(); introObserver = null; }
    const main = document.getElementById('tab-content');
    if (!main) return;
    const targets = main.querySelectorAll('.anim-rp, [data-anim-bar], [data-anim-pct], [data-donut-len]');
    if (!targets.length) return;

    const blocks = new Set();
    targets.forEach(el => {
      const block = el.closest('.budget-hero-card, .savings-card, .debt-card, .budget-cat-card, .surface-subtle, .card') || el;
      blocks.add(block);
    });

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) {
      blocks.forEach(b => animateIntroBlock(b, 0));
      return;
    }

    introObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        introObserver?.unobserve(entry.target);
        animateIntroBlock(entry.target, durationMs);
      }
    }, { threshold: 0.12 });

    blocks.forEach(b => introObserver.observe(b));
  }

  function renderAll() {
    const cycle = getCycleInfo(selectedCycle.year, selectedCycle.month);
    const summary = computeCycleSummary(cycle);
    renderChrome();

    const main = document.getElementById('tab-content');
    const animateOverview = !introOverviewDone && currentTab === 'overview';
    const animateBudget = !introBudgetBarsDone && currentTab === 'budget';
    const animateSavings = !introSavingsBarsDone && currentTab === 'savings';
    const animateDebt = !introDebtBarsDone && currentTab === 'debt';
    const animateDonut = !introDonutDone && currentTab === 'overview' && overviewChartMode === 'donut';
    const animateBudgetCmp = !introBudgetCompareDone && currentTab === 'overview' && overviewChartMode === 'budget';
    if (currentTab === 'overview') main.innerHTML = renderOverviewTab(cycle, summary);
    else if (currentTab === 'budget') main.innerHTML = renderBudgetTab(cycle, summary);
    else if (currentTab === 'savings') main.innerHTML = renderSavingsTab(cycle, summary);
    else if (currentTab === 'debt') main.innerHTML = renderDebtTab(cycle, summary);
    else if (currentTab === 'transactions') main.innerHTML = renderTransactionsTab(cycle, summary);
    else if (currentTab === 'mybca') main.innerHTML = renderMyBCATab(cycle);
    else if (currentTab === 'schedule') main.innerHTML = renderScheduleTab();

    bindTabEvents(cycle);
    renderDockChatReply();
    if (animateOverview || animateDonut || animateBudgetCmp) {
      if (animateOverview) introOverviewDone = true;
      if (animateDonut) introDonutDone = true;
      if (animateBudgetCmp) introBudgetCompareDone = true;
      runIntroAnimation(950);
    } else if (animateBudget) {
      introBudgetBarsDone = true;
      runIntroAnimation(950);
    } else if (animateSavings) {
      introSavingsBarsDone = true;
      runIntroAnimation(950);
    } else if (animateDebt) {
      introDebtBarsDone = true;
      runIntroAnimation(950);
    }
  }

  document.querySelectorAll('.tab-btn, .mobile-nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentTab = btn.dataset.tab;
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  let chatDraftOverrides = { type: null, categoryId: undefined, date: null, fromWalletId: null, toWalletId: null };
  let chatPickerOpen = false; // false | 'cat' | 'from-wallet' | 'to-wallet'
  const CHAT_CHEV_SVG = '<svg class="chat-pv-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
  const CHAT_HELP_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
  const CHAT_CAL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';

  function resetChatDraftOverrides() {
    chatDraftOverrides = { type: null, categoryId: undefined, date: null, fromWalletId: null, toWalletId: null };
    chatPickerOpen = false;
  }

  function formatChatDateLabel(iso) {
    const today = todayISO();
    if (iso === today) return 'Hari ini';
    if (iso === addDays(today, -1)) return 'Kemarin';
    return formatDateID(iso);
  }

  function renderDockChatSuggestions(show) {
    const box = document.getElementById('dock-chat-suggestions');
    const inp = document.getElementById('dock-chat-input');
    if (!box || !inp) return;
    const trimmed = (inp.value || '').trim();
    if (!show || !trimmed) {
      box.classList.add('hidden');
      box.innerHTML = '';
      if (!trimmed) resetChatDraftOverrides();
      return;
    }

    const parsed = parseIndonesianChat(trimmed);

    // 1. Summary / Wallets / Help quick command hint
    if (parsed.kind === 'summary' || parsed.kind === 'help' || parsed.kind === 'wallets') {
      box.classList.remove('hidden');
      const hintLabel = parsed.kind === 'wallets' ? 'cek saldo dompet & rekening' : (parsed.kind === 'summary' ? 'cek ringkasan sisa budget' : 'lihat panduan chat');
      box.innerHTML = `<div class="chat-pv-hint">${CHAT_HELP_SVG}<span>Tekan <strong>Kirim</strong> untuk ${hintLabel}</span></div>`;
      return;
    }

    // 2. Typing words without a readable amount yet (Money Journal style hint + optional bare-number unit pills)
    if (parsed.kind !== 'transactions' || !parsed.items.length) {
      chatPickerOpen = false;
      const numTail = trimmed.match(/^(.*?\s)?(\d+(?:[.,]\d+)?)$/);
      let unitChips = '';
      if (numTail && numTail[1]) {
        const val = parseFloat(numTail[2].replace(',', '.'));
        if (val > 0 && val < 1000) {
          const opts = [];
          if (numTail[2].includes(',') || numTail[2].includes('.') || val <= 50) opts.push(`${trimmed}jt`);
          opts.push(`${trimmed}rb`);
          if (!numTail[2].includes(',') && !numTail[2].includes('.') && val <= 99) opts.push(`${trimmed}0rb`);
          unitChips = opts.map(u => `<button type="button" class="chat-pv-unit" data-pv-fill="${esc(u)}">${esc(u)}</button>`).join('');
        }
      }
      box.classList.remove('hidden');
      box.innerHTML = unitChips
        ? `<div class="chat-pv-hint">${CHAT_HELP_SVG}<span>Lengkapi satuan:</span>${unitChips}</div>`
        : `<div class="chat-pv-hint">${CHAT_HELP_SVG}<span>Jumlah belum terbaca — coba <button type="button" class="chat-pv-unit" data-pv-fill="${esc(trimmed)} 50rb">“${esc(trimmed)} 50rb”</button></span></div>`;
      return;
    }

    // 3. Amount detected -> floating frosted pastel interactive pills (Money Journal style)
    const first = parsed.items[0];
    const effType = chatDraftOverrides.type || first.type;
    const effDate = chatDraftOverrides.date || first.date;

    if (effType === 'transfer') {
      ensureWallets();
      const effFromId = chatDraftOverrides.fromWalletId || first.fromWalletId || first.walletId || getPrimaryWallet().id;
      const effToId = chatDraftOverrides.toWalletId || first.toWalletId || null;
      const walletPickerHtml = (chatPickerOpen === 'from-wallet' || chatPickerOpen === 'to-wallet') ? (() => {
        const role = chatPickerOpen === 'from-wallet' ? 'from' : 'to';
        const selectedId = role === 'from' ? effFromId : effToId;
        const excludeId = role === 'from' ? effToId : effFromId;
        const list = state.wallets.filter(w => w.id !== excludeId);
        return `
          <div class="chat-pv-picker" role="listbox" aria-label="Pilih kantong ${role === 'from' ? 'asal' : 'tujuan'}">
            ${(list.length ? list : state.wallets).map(w => `
              <button type="button" class="chat-pv-pick-opt ${w.id === selectedId ? 'active' : ''}" data-pv-wallet-role="${role}" data-pv-pick-wallet="${esc(w.id)}">
                <span>${esc(w.name)}</span>
              </button>
            `).join('')}
          </div>
        `;
      })() : '';

      box.classList.remove('hidden');
      box.innerHTML = `
        ${walletPickerHtml}
        <div class="chat-pv-row">
          <button type="button" class="chat-pv-pill tabular tone-sky" data-pv-action="toggle-type" title="Tap untuk ubah tipe transaksi">
            <span>⇄ ${esc(formatRp(first.amount))}</span>${CHAT_CHEV_SVG}
          </button>
          <button type="button" class="chat-pv-pill tone-slate" data-pv-action="pick-from-wallet" title="Tap untuk pilih kantong asal">
            <span>Dari: ${esc(getWalletName(effFromId))}</span>${CHAT_CHEV_SVG}
          </button>
          <button type="button" class="chat-pv-pill ${effToId ? 'tone-mint' : 'tone-honey'}" data-pv-action="pick-to-wallet" title="Tap untuk pilih kantong tujuan">
            <span>Ke: ${esc(effToId ? getWalletName(effToId) : 'Pilih tujuan')}</span>${CHAT_CHEV_SVG}
          </button>
          <button type="button" class="chat-pv-pill tone-slate" data-pv-action="toggle-date" title="Tap untuk ubah Hari ini / Kemarin">
            ${CHAT_CAL_SVG}<span>${esc(formatChatDateLabel(effDate))}</span>${CHAT_CHEV_SVG}
          </button>
        </div>
      `;
      return;
    }

    let effCatId = first.categoryId;
    if (chatDraftOverrides.categoryId !== undefined) {
      effCatId = chatDraftOverrides.categoryId;
    } else if (effType !== first.type) {
      effCatId = matchUserCategoryForChat(first.description + ' ' + trimmed, effType);
    }

    const cat = getCategoryById(effCatId, effType);
    const catList = getCategoryListForType(effType);
    const catIconDef = (effType === 'expense' || effType === 'savings' || effType === 'debt') && cat ? getCategoryIconDef(cat) : null;
    const catTone = effType === 'income' || effType === 'savings' ? 'tone-mint' : (effType === 'debt' ? 'tone-rose' : (catIconDef ? catIconDef.tone : 'tone-honey'));
    const catIconSvg = catIconDef ? catIconDef.svg : (effType === 'savings' ? CATEGORY_ICONS.piggy.svg : (effType === 'debt' ? CATEGORY_ICONS.credit.svg : CATEGORY_ICONS.tag.svg));
    const typeTone = effType === 'income' || effType === 'savings' ? 'tone-mint' : (effType === 'debt' ? 'tone-rose' : 'tone-rose');
    const amtText = effType === 'income' ? `+${formatRp(first.amount)}` : (effType === 'savings' ? `↗ ${formatRp(first.amount)}` : `−${formatRp(first.amount)}`);
    const extraPill = parsed.items.length > 1
      ? `<span class="chat-pv-pill tone-slate" style="cursor:default;">+${parsed.items.length - 1} item</span>`
      : '';

    const pickerHtml = chatPickerOpen === 'cat' ? `
      <div class="chat-pv-picker" role="listbox" aria-label="Pilih kategori">
        ${catList.map(c => {
          const ic = (effType === 'expense' || effType === 'savings' || effType === 'debt') ? getCategoryIconDef(c).svg : '';
          const active = c.id === effCatId ? 'active' : '';
          return `<button type="button" class="chat-pv-pick-opt ${active}" data-pv-pick-cat="${esc(c.id)}">${ic}<span>${esc(c.name)}</span></button>`;
        }).join('')}
        <button type="button" class="chat-pv-pick-opt ${!effCatId ? 'active' : ''}" data-pv-pick-cat=""><span>${effType === 'savings' ? 'Tabungan umum' : (effType === 'debt' ? 'Cicilan umum' : 'Tanpa kategori')}</span></button>
      </div>
    ` : '';

    box.classList.remove('hidden');
    box.innerHTML = `
      ${pickerHtml}
      <div class="chat-pv-row">
        <button type="button" class="chat-pv-pill tabular ${typeTone}" data-pv-action="toggle-type" title="Tap untuk ubah Keluar / Masuk / Tabungan / Cicilan / Transfer">
          <span>${esc(amtText)}</span>${CHAT_CHEV_SVG}
        </button>
        <button type="button" class="chat-pv-pill ${catTone}" data-pv-action="toggle-cat" title="Tap untuk ganti kategori / pos">
          ${catIconSvg}<span>${esc(cat ? cat.name : (effType === 'savings' ? 'Pos tabungan' : (effType === 'debt' ? 'Pos cicilan' : 'Pilih kategori')))}</span>${CHAT_CHEV_SVG}
        </button>
        <span class="chat-pv-pill tone-slate" style="cursor:default;" title="Dompet / Rekening">${esc(getWalletName(first.walletId))}</span>
        <button type="button" class="chat-pv-pill tone-slate" data-pv-action="toggle-date" title="Tap untuk ubah Hari ini / Kemarin">
          ${CHAT_CAL_SVG}<span>${esc(formatChatDateLabel(effDate))}</span>${CHAT_CHEV_SVG}
        </button>
        ${extraPill}
      </div>
    `;
  }

  const dockChatInputEl = document.getElementById('dock-chat-input');
  const dockSuggestBoxEl = document.getElementById('dock-chat-suggestions');
  dockChatInputEl?.addEventListener('focus', () => renderDockChatSuggestions(true));
  dockChatInputEl?.addEventListener('input', () => renderDockChatSuggestions(true));
  dockChatInputEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      chatPickerOpen = false;
      renderDockChatSuggestions(false);
    }
  });
  dockChatInputEl?.addEventListener('blur', () => {
    setTimeout(() => {
      if (document.activeElement !== dockChatInputEl && !chatPickerOpen) {
        renderDockChatSuggestions(false);
      }
    }, 150);
  });
  dockSuggestBoxEl?.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) e.preventDefault();
  });
  dockSuggestBoxEl?.addEventListener('click', (e) => {
    const fillBtn = e.target.closest('[data-pv-fill]');
    if (fillBtn && dockChatInputEl) {
      const val = fillBtn.dataset.pvFill || '';
      dockChatInputEl.value = val;
      dockChatInputEl.focus();
      dockChatInputEl.setSelectionRange(val.length, val.length);
      renderDockChatSuggestions(true);
      return;
    }

    const pickWalletBtn = e.target.closest('[data-pv-pick-wallet]');
    if (pickWalletBtn) {
      const role = pickWalletBtn.dataset.pvWalletRole;
      const wid = pickWalletBtn.dataset.pvPickWallet || null;
      if (role === 'from') chatDraftOverrides.fromWalletId = wid;
      else chatDraftOverrides.toWalletId = wid;
      chatPickerOpen = false;
      dockChatInputEl?.focus();
      renderDockChatSuggestions(true);
      return;
    }

    const pickBtn = e.target.closest('[data-pv-pick-cat]');
    if (pickBtn) {
      chatDraftOverrides.categoryId = pickBtn.dataset.pvPickCat || null;
      chatPickerOpen = false;
      dockChatInputEl?.focus();
      renderDockChatSuggestions(true);
      return;
    }

    const actBtn = e.target.closest('[data-pv-action]');
    if (!actBtn || !dockChatInputEl) return;
    const action = actBtn.dataset.pvAction;
    const parsed = parseIndonesianChat(dockChatInputEl.value);
    const first = parsed.items?.[0];
    if (!first) return;

    if (action === 'toggle-type') {
      const curr = chatDraftOverrides.type || first.type;
      chatDraftOverrides.type = nextTxType(curr);
      chatDraftOverrides.categoryId = undefined;
      chatPickerOpen = false;
    } else if (action === 'toggle-cat') {
      chatPickerOpen = chatPickerOpen === 'cat' ? false : 'cat';
    } else if (action === 'pick-from-wallet') {
      chatPickerOpen = chatPickerOpen === 'from-wallet' ? false : 'from-wallet';
    } else if (action === 'pick-to-wallet') {
      chatPickerOpen = chatPickerOpen === 'to-wallet' ? false : 'to-wallet';
    } else if (action === 'toggle-date') {
      const today = todayISO();
      const yesterday = addDays(today, -1);
      const curr = chatDraftOverrides.date || first.date;
      chatDraftOverrides.date = curr === today ? yesterday : today;
      chatPickerOpen = false;
    }
    dockChatInputEl.focus();
    renderDockChatSuggestions(true);
  });

  document.getElementById('form-dock-chat')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('dock-chat-input');
    const text = (inp?.value || '').trim();
    if (!text) return;
    const overrides = (chatDraftOverrides.type || chatDraftOverrides.categoryId !== undefined || chatDraftOverrides.date || chatDraftOverrides.fromWalletId || chatDraftOverrides.toWalletId)
      ? { ...chatDraftOverrides }
      : null;
    inp.value = '';
    resetChatDraftOverrides();
    renderDockChatSuggestions(false);
    processChatMessage(text, overrides);
    renderAll();
  });
  document.getElementById('btn-open-full-chat')?.addEventListener('click', () => {
    lastQuickChatReply = null;
    resetChatDraftOverrides();
    renderDockChatSuggestions(false);
    renderDockChatReply();
    openTransactionModal(null, 'chat');
  });

  document.getElementById('btn-prev-cycle').addEventListener('click', () => { selectedCycle = shiftMonth(selectedCycle.year, selectedCycle.month, -1); renderAll(); });
  document.getElementById('btn-next-cycle').addEventListener('click', () => { selectedCycle = shiftMonth(selectedCycle.year, selectedCycle.month, 1); renderAll(); });
  document.getElementById('btn-cycle-label').addEventListener('click', () => openSettingsModal());
  document.getElementById('btn-open-tx-modal')?.addEventListener('click', () => openTransactionModal(null));
  document.getElementById('btn-toggle-theme').addEventListener('click', toggleTheme);
  document.getElementById('btn-open-settings')?.addEventListener('click', () => openSettingsModal());
  document.getElementById('btn-sync-header')?.addEventListener('click', () => smartSyncWithCloud(false));

  function startDockChatTypewriter() {
    const inp = document.getElementById('dock-chat-input');
    if (!inp) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      inp.setAttribute('placeholder', 'Tambah transaksi...');
      return;
    }
    const samplePool = [
      'gajian 10juta',
      'beli kopi 50rb dari gopay',
      'makan siang 35rb dari dompet',
      'bayar listrik 200rb dari rekening utama',
      'pindah 200rb dari rekening utama ke gopay',
      'nabung 500rb dari rekening utama',
      'bayar cicilan 500rb dari rekening utama',
      'kemarin bensin 50k dari dompet',
      'sisa budget'
    ];
    for (let i = samplePool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [samplePool[i], samplePool[j]] = [samplePool[j], samplePool[i]];
    }
    const phrases = ['Tambah transaksi', ...samplePool];
    let pIdx = 0;
    let cIdx = 0;
    let deleting = false;
    let timer = null;

    function tick() {
      if (document.activeElement === inp || inp.value) {
        inp.setAttribute('placeholder', 'Tambah transaksi...');
        timer = setTimeout(tick, 400);
        return;
      }
      const phrase = phrases[pIdx];
      inp.setAttribute('placeholder', phrase.slice(0, cIdx) || ' ');

      if (!deleting) {
        if (cIdx < phrase.length) {
          cIdx++;
          timer = setTimeout(tick, 62);
        } else {
          deleting = true;
          timer = setTimeout(tick, 1600);
        }
      } else {
        if (cIdx > 0) {
          cIdx--;
          timer = setTimeout(tick, 28);
        } else {
          deleting = false;
          pIdx = (pIdx + 1) % phrases.length;
          timer = setTimeout(tick, 380);
        }
      }
    }

    inp.addEventListener('focus', () => {
      if (!inp.value) inp.setAttribute('placeholder', 'Tambah transaksi...');
    });
    inp.addEventListener('blur', () => {
      if (!inp.value) {
        cIdx = 0;
        deleting = false;
        clearTimeout(timer);
        timer = setTimeout(tick, 300);
      }
    });

    tick();
  }

  initTheme();
  loadSyncConfig();
  loadState();
  if (cleanupImportedMyBCADescriptions()) saveState(false);
  const initialCycle = findCycleForDate(todayISO());
  selectedCycle = { year: initialCycle.year, month: initialCycle.month };
  scheduleYear = initialCycle.year;
  registerPWA();
  renderAll();
  startDockChatTypewriter();
  initFirebase();

  document.getElementById('btn-auth-header')?.addEventListener('click', () => {
    if (currentUser) openSettingsModal();
    else signInWithGoogle();
  });

  window.__gajianFlow = { parseMyBCAMutasi, parseMyBCATwoColumnOCR, cleanBCADescription, parseIndonesianChat, processChatMessage, getPaydayForMonth, getState: () => state };
})();
