(() => {
  "use strict";

  const STORAGE_KEYS = {
    expenses: "trackblop.expenses.v1",
    settings: "trackblop.settings.v1",
  };

  const IDB_NAME = "trackblop_db";
  const IDB_STORE = "kv";
  const GIST_FILENAME = "trackblop-expenses.json";

  const state = {
    expenses: [],
    settings: {
      theme: "light",
      eurToInr: 100.0,
      fxCustom: false,
      fxUpdatedAt: null,
      gistToken: "",
      gistId: "",
      gistLastSync: null,
    },
    selectedMethod: "card",
    selectedKind: "own", // "own" | "receive" | "give"
    activeView: "weekly", // "weekly" | "monthly"
    weekStart: getWeekStart(new Date()),
    monthDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    filters: {
      search: "",
      method: "all", // "all" | "card" | "cash"
      kind: "all", // "all" | "pending" | "receive" | "give" | "own"
      scope: "all", // "all" | "week" | "month"
      sort: "date-desc",
    },
    editingId: null,
    undoSnapshot: null,
    toastTimer: null,
    fileHandle: null,
    gistSyncTimer: null,
  };

  const els = {
    todayLabel: document.getElementById("todayLabel"),
    fxRateInput: document.getElementById("fxRateInput"),
    refreshFxBtn: document.getElementById("refreshFxBtn"),
    storageModalBtn: document.getElementById("storageModalBtn"),
    storageDot: document.getElementById("storageDot"),
    storageBadgeText: document.getElementById("storageBadgeText"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),

    exportCsvBtn: document.getElementById("exportCsvBtn"),
    backupBtn: document.getElementById("backupBtn"),
    backupDropdown: document.getElementById("backupDropdown"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),
    importJsonInput: document.getElementById("importJsonInput"),
    loadSampleBtn: document.getElementById("loadSampleBtn"),
    clearAllBtn: document.getElementById("clearAllBtn"),

    expenseForm: document.getElementById("expenseForm"),
    editingId: document.getElementById("editingId"),
    formModeHint: document.getElementById("formModeHint"),
    itemInput: document.getElementById("itemInput"),
    priceInput: document.getElementById("priceInput"),
    priceInrPreview: document.getElementById("priceInrPreview"),
    dateInput: document.getElementById("dateInput"),
    methodButtons: Array.from(document.querySelectorAll("[data-method]")),
    kindButtons: Array.from(document.querySelectorAll("[data-kind]")),
    kindHint: document.getElementById("kindHint"),
    submitExpenseBtn: document.getElementById("submitExpenseBtn"),
    cancelEditBtn: document.getElementById("cancelEditBtn"),
    formError: document.getElementById("formError"),

    pendingReceiveValue: document.getElementById("pendingReceiveValue"),
    pendingReceiveInr: document.getElementById("pendingReceiveInr"),
    pendingReceiveCount: document.getElementById("pendingReceiveCount"),
    filterReceiveBtn: document.getElementById("filterReceiveBtn"),
    pendingGiveValue: document.getElementById("pendingGiveValue"),
    pendingGiveInr: document.getElementById("pendingGiveInr"),
    pendingGiveCount: document.getElementById("pendingGiveCount"),
    filterGiveBtn: document.getElementById("filterGiveBtn"),

    weeklyRangeLabel: document.getElementById("weeklyRangeLabel"),
    weeklyTotalValue: document.getElementById("weeklyTotalValue"),
    weeklyInrValue: document.getElementById("weeklyInrValue"),
    weeklyDeltaLabel: document.getElementById("weeklyDeltaLabel"),
    weeklyCountLabel: document.getElementById("weeklyCountLabel"),
    prevWeekBtn: document.getElementById("prevWeekBtn"),
    resetWeekBtn: document.getElementById("resetWeekBtn"),
    nextWeekBtn: document.getElementById("nextWeekBtn"),

    monthlyRangeLabel: document.getElementById("monthlyRangeLabel"),
    monthlyTotalValue: document.getElementById("monthlyTotalValue"),
    monthlyInrValue: document.getElementById("monthlyInrValue"),
    monthlyDeltaLabel: document.getElementById("monthlyDeltaLabel"),
    monthlyCountLabel: document.getElementById("monthlyCountLabel"),
    prevMonthBtn: document.getElementById("prevMonthBtn"),
    resetMonthBtn: document.getElementById("resetMonthBtn"),
    nextMonthBtn: document.getElementById("nextMonthBtn"),

    splitScopeLabel: document.getElementById("splitScopeLabel"),
    splitPercentLabel: document.getElementById("splitPercentLabel"),
    splitCardValue: document.getElementById("splitCardValue"),
    splitCardInr: document.getElementById("splitCardInr"),
    splitCashValue: document.getElementById("splitCashValue"),
    splitCashInr: document.getElementById("splitCashInr"),
    splitBarCard: document.getElementById("splitBarCard"),
    splitBarCash: document.getElementById("splitBarCash"),

    chartHeading: document.getElementById("chartHeading"),
    chartSubheading: document.getElementById("chartSubheading"),
    viewTabs: Array.from(document.querySelectorAll(".tab-btn")),
    chartStage: document.getElementById("chartStage"),
    spendingChart: document.getElementById("spendingChart"),
    chartTooltip: document.getElementById("chartTooltip"),

    breakdownSubheading: document.getElementById("breakdownSubheading"),
    dailyAvgValue: document.getElementById("dailyAvgValue"),
    dailyAvgInr: document.getElementById("dailyAvgInr"),
    largestEntryValue: document.getElementById("largestEntryValue"),
    largestEntryInr: document.getElementById("largestEntryInr"),
    breakdownList: document.getElementById("breakdownList"),

    ledgerCountBadge: document.getElementById("ledgerCountBadge"),
    searchInput: document.getElementById("searchInput"),
    methodFilterButtons: Array.from(document.querySelectorAll("[data-method-filter]")),
    kindFilterSelect: document.getElementById("kindFilterSelect"),
    scopeSelect: document.getElementById("scopeSelect"),
    sortSelect: document.getElementById("sortSelect"),
    ledgerTable: document.getElementById("ledgerTable"),
    ledgerBody: document.getElementById("ledgerBody"),
    emptyState: document.getElementById("emptyState"),
    emptyTitle: document.getElementById("emptyTitle"),
    emptyCopy: document.getElementById("emptyCopy"),
    emptySampleBtn: document.getElementById("emptySampleBtn"),

    footerStorageInfo: document.getElementById("footerStorageInfo"),
    footerStorageLink: document.getElementById("footerStorageLink"),
    storageStatus: document.getElementById("storageStatus"),

    storageModal: document.getElementById("storageModal"),
    closeStorageModalBtn: document.getElementById("closeStorageModalBtn"),
    browserStorageSummary: document.getElementById("browserStorageSummary"),
    fileSyncTag: document.getElementById("fileSyncTag"),
    linkFileBtn: document.getElementById("linkFileBtn"),
    openFileBtn: document.getElementById("openFileBtn"),
    unlinkFileBtn: document.getElementById("unlinkFileBtn"),
    fileSyncNote: document.getElementById("fileSyncNote"),

    gistSyncTag: document.getElementById("gistSyncTag"),
    gistConfigForm: document.getElementById("gistConfigForm"),
    gistTokenInput: document.getElementById("gistTokenInput"),
    gistIdInput: document.getElementById("gistIdInput"),
    connectGistBtn: document.getElementById("connectGistBtn"),
    pullGistBtn: document.getElementById("pullGistBtn"),
    pushGistBtn: document.getElementById("pushGistBtn"),
    disconnectGistBtn: document.getElementById("disconnectGistBtn"),
    gistSyncNote: document.getElementById("gistSyncNote"),

    toast: document.getElementById("toast"),
    toastMessage: document.getElementById("toastMessage"),
    toastUndoBtn: document.getElementById("toastUndoBtn"),
  };

  /* -------------------- Date Helpers (Local Timezone) -------------------- */

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function toLocalDateStr(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function parseLocalDate(dateStr) {
    const parts = String(dateStr).split("-");
    if (parts.length !== 3) return null;
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    const day = Number(parts[2]);
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
      return null;
    }
    const d = new Date(year, month - 1, day);
    if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
      return null;
    }
    return d;
  }

  function addDays(date, days) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  }

  function getWeekStart(date) {
    const dayOfWeek = (date.getDay() + 6) % 7; // Monday = 0, Sunday = 6
    return addDays(date, -dayOfWeek);
  }

  function formatShortDate(date) {
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  function formatFullDate(dateStr) {
    const d = parseLocalDate(dateStr);
    if (!d) return dateStr;
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function formatCompactDate(dateStr) {
    const d = parseLocalDate(dateStr);
    if (!d) return dateStr;
    const nowYear = new Date().getFullYear();
    if (d.getFullYear() === nowYear) {
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }
    return formatFullDate(dateStr);
  }

  function formatMonthLabel(date) {
    return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }

  /* -------------------- Formatting (EUR Primary + INR Secondary) -------------------- */

  function formatEur(cents) {
    const value = cents / 100;
    try {
      return new Intl.NumberFormat("en-IE", {
        style: "currency",
        currency: "EUR",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value);
    } catch {
      return `€${value.toFixed(2)}`;
    }
  }

  function eurCentsToInr(cents) {
    const rate = state.settings.eurToInr > 0 ? state.settings.eurToInr : 100;
    return (cents / 100) * rate;
  }

  function formatInr(eurCents, withApprox = true) {
    const inr = eurCentsToInr(eurCents);
    const decimals = inr > 0 && inr < 10 ? 2 : 0;
    let formatted;
    try {
      formatted = new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(inr);
    } catch {
      formatted = `₹${inr.toFixed(decimals)}`;
    }
    return withApprox ? `≈ ${formatted}` : formatted;
  }

  function formatAxisEur(cents) {
    const value = cents / 100;
    if (value >= 1000) {
      return `€${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
    }
    if (Number.isInteger(value)) {
      return `€${Math.round(value)}`;
    }
    return `€${value.toFixed(value < 10 ? 2 : 1)}`;
  }

  function generateId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `exp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  /* -------------------- FX Rate (EUR -> INR) -------------------- */

  function applyFxUI() {
    els.fxRateInput.value = Number(state.settings.eurToInr || 100).toFixed(2);
    updatePriceInrPreview();
  }

  function updatePriceInrPreview() {
    const raw = parseFloat(els.priceInput.value);
    const cents = Number.isFinite(raw) && raw > 0 ? Math.round(raw * 100) : 0;
    els.priceInrPreview.textContent = formatInr(cents, true);
  }

  async function fetchLiveFxRate(showFeedback = false) {
    els.refreshFxBtn.classList.add("is-spinning");
    try {
      const res = await fetch("https://api.frankfurter.dev/v1/latest?base=EUR&symbols=INR");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rate = data && data.rates && Number(data.rates.INR);
      if (!Number.isFinite(rate) || rate <= 0) {
        throw new Error("Invalid FX rate payload");
      }
      state.settings.eurToInr = Math.round(rate * 100) / 100;
      state.settings.fxCustom = false;
      state.settings.fxUpdatedAt = new Date().toISOString();
      saveSettings();
      applyFxUI();
      renderAll();
      if (showFeedback) {
        showToast(`Updated rate: 1 € = ₹${state.settings.eurToInr.toFixed(2)}`, false);
      }
    } catch {
      if (showFeedback) {
        showToast("Could not fetch live rate; keeping current EUR/INR rate.", false);
      }
    } finally {
      els.refreshFxBtn.classList.remove("is-spinning");
    }
  }

  /* -------------------- IndexedDB + LocalStorage + File/Gist Persistence -------------------- */

  function openIdb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet(key) {
    try {
      const db = await openIdb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return undefined;
    }
  }

  async function idbSet(key, value) {
    try {
      const db = await openIdb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        const req = tx.objectStore(IDB_STORE).put(value, key);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // Ignore IDB errors when unavailable (e.g. strict private mode)
    }
  }

  async function idbDelete(key) {
    try {
      const db = await openIdb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        const req = tx.objectStore(IDB_STORE).delete(key);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // Ignore
    }
  }

  function isValidExpenseRecord(rec) {
    return (
      rec &&
      typeof rec === "object" &&
      typeof rec.id === "string" &&
      typeof rec.item === "string" &&
      rec.item.trim().length > 0 &&
      Number.isInteger(rec.priceCents) &&
      rec.priceCents > 0 &&
      typeof rec.date === "string" &&
      Boolean(parseLocalDate(rec.date)) &&
      (rec.method === "card" || rec.method === "cash")
    );
  }

  function loadLocalStorageSync() {
    try {
      const rawSettings = localStorage.getItem(STORAGE_KEYS.settings);
      if (rawSettings) {
        const parsed = JSON.parse(rawSettings);
        if (parsed && typeof parsed === "object") {
          if (parsed.theme === "dark" || parsed.theme === "light") {
            state.settings.theme = parsed.theme;
          }
          if (Number.isFinite(Number(parsed.eurToInr)) && Number(parsed.eurToInr) > 0) {
            state.settings.eurToInr = Number(parsed.eurToInr);
          }
          state.settings.fxCustom = Boolean(parsed.fxCustom);
          state.settings.fxUpdatedAt = parsed.fxUpdatedAt || null;
          state.settings.gistToken = typeof parsed.gistToken === "string" ? parsed.gistToken : "";
          state.settings.gistId = typeof parsed.gistId === "string" ? parsed.gistId : "";
          state.settings.gistLastSync = parsed.gistLastSync || null;
        }
      } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
        state.settings.theme = "dark";
      }

      const rawExpenses = localStorage.getItem(STORAGE_KEYS.expenses);
      if (rawExpenses) {
        const parsed = JSON.parse(rawExpenses);
        if (Array.isArray(parsed)) {
          state.expenses = parsed.filter(isValidExpenseRecord);
        }
      }
    } catch {
      state.expenses = [];
    }
  }

  async function hydrateFromIdb() {
    // Request persistent browser storage so OS/browser won't evict logs automatically
    if (navigator.storage && typeof navigator.storage.persist === "function") {
      navigator.storage.persist().catch(() => {});
    }

    // Recover from IndexedDB if localStorage was empty
    if (state.expenses.length === 0) {
      const idbExpenses = await idbGet(STORAGE_KEYS.expenses);
      if (Array.isArray(idbExpenses) && idbExpenses.length > 0) {
        state.expenses = idbExpenses.filter(isValidExpenseRecord);
        try {
          localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(state.expenses));
        } catch {
          // Ignore
        }
        renderAll();
      }
    }

    // Restore linked FileSystemFileHandle if previously authorized
    const savedHandle = await idbGet("fileHandle");
    if (savedHandle) {
      state.fileHandle = savedHandle;
    }

    updateStorageUI();

    // If GitHub Gist sync is configured, pull latest on startup
    if (state.settings.gistToken && state.settings.gistId) {
      syncGistPull(true);
    }
  }

  function buildBackupPayload() {
    return {
      app: "TrackBlop",
      version: 2,
      currency: "EUR",
      eurToInr: state.settings.eurToInr,
      exportedAt: new Date().toISOString(),
      expenses: state.expenses,
    };
  }

  function saveExpenses() {
    try {
      localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(state.expenses));
    } catch {
      showToast("Browser localStorage quota reached. Use Backup or File Sync.", false);
    }
    idbSet(STORAGE_KEYS.expenses, state.expenses);
    writeToLinkedFile();
    scheduleGistPush();
    updateStorageUI();
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(state.settings));
    } catch {
      // Ignore
    }
    idbSet(STORAGE_KEYS.settings, state.settings);
    updateStorageUI();
  }

  /* -------------------- Local File Auto-Save (File System Access API) -------------------- */

  async function linkSaveFile() {
    if (typeof window.showSaveFilePicker !== "function") {
      showToast("Auto-save to local file requires desktop Chrome or Edge. Use Backup JSON instead.", false);
      return;
    }
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: "trackblop-expenses.json",
        types: [
          {
            description: "TrackBlop JSON Ledger",
            accept: { "application/json": [".json"] },
          },
        ],
      });
      state.fileHandle = handle;
      await idbSet("fileHandle", handle);
      await writeToLinkedFile(true);
      updateStorageUI();
      showToast(`Auto-saving logs to ${handle.name}.`, false);
    } catch (err) {
      if (err && err.name !== "AbortError") {
        showToast("Could not link save file.", false);
      }
    }
  }

  async function openAndLinkFile() {
    if (typeof window.showOpenFilePicker !== "function") {
      els.importJsonInput.click();
      return;
    }
    try {
      const [handle] = await window.showOpenFilePicker({
        types: [
          {
            description: "TrackBlop JSON Ledger",
            accept: { "application/json": [".json"] },
          },
        ],
        multiple: false,
      });
      const file = await handle.getFile();
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed && parsed.expenses;
      if (!Array.isArray(list)) {
        throw new Error("Invalid file format");
      }
      const valid = list.filter(isValidExpenseRecord);
      state.undoSnapshot = [...state.expenses];
      state.expenses = valid;
      state.fileHandle = handle;
      await idbSet("fileHandle", handle);
      saveExpenses();
      renderAll();
      updateStorageUI();
      showToast(`Loaded ${valid.length} entries from ${handle.name}.`, true);
    } catch (err) {
      if (err && err.name !== "AbortError") {
        showToast("Could not load file.", false);
      }
    }
  }

  async function writeToLinkedFile(promptIfNeeded = false) {
    if (!state.fileHandle) return;
    try {
      let perm = await state.fileHandle.queryPermission({ mode: "readwrite" });
      if (perm !== "granted" && promptIfNeeded) {
        perm = await state.fileHandle.requestPermission({ mode: "readwrite" });
      }
      if (perm !== "granted") {
        updateStorageUI("needs-permission");
        return;
      }
      const writable = await state.fileHandle.createWritable();
      await writable.write(JSON.stringify(buildBackupPayload(), null, 2));
      await writable.close();
      updateStorageUI();
    } catch {
      updateStorageUI("file-error");
    }
  }

  async function unlinkSaveFile() {
    state.fileHandle = null;
    await idbDelete("fileHandle");
    updateStorageUI();
    showToast("Disconnected local save file.", false);
  }

  /* -------------------- Private GitHub Gist Sync -------------------- */

  function mergeExpenses(localList, remoteList) {
    const map = new Map();
    for (const item of remoteList) {
      if (isValidExpenseRecord(item)) map.set(item.id, item);
    }
    for (const item of localList) {
      if (isValidExpenseRecord(item)) map.set(item.id, item);
    }
    return Array.from(map.values());
  }

  function scheduleGistPush() {
    if (!state.settings.gistToken || !state.settings.gistId) return;
    clearTimeout(state.gistSyncTimer);
    setStorageIndicator("syncing", "Syncing...");
    state.gistSyncTimer = setTimeout(() => {
      syncGistPush(true);
    }, 900);
  }

  async function syncGistConnect(e) {
    e.preventDefault();
    const token = els.gistTokenInput.value.trim();
    const gistId = els.gistIdInput.value.trim();

    if (!token) {
      showToast("Paste a GitHub token with gist permission.", false);
      return;
    }

    state.settings.gistToken = token;
    state.settings.gistId = gistId;
    saveSettings();

    setStorageIndicator("syncing", "Connecting...");

    if (gistId) {
      const ok = await syncGistPull(false, true);
      if (ok && state.expenses.length > 0) {
        await syncGistPush(true);
      }
    } else {
      await createPrivateGist();
    }
    updateStorageUI();
  }

  async function createPrivateGist() {
    try {
      const res = await fetch("https://api.github.com/gists", {
        method: "POST",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${state.settings.gistToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          description: "TrackBlop Expense Ledger",
          public: false,
          files: {
            [GIST_FILENAME]: {
              content: JSON.stringify(buildBackupPayload(), null, 2),
            },
          },
        }),
      });
      if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
      const data = await res.json();
      state.settings.gistId = data.id;
      state.settings.gistLastSync = new Date().toISOString();
      saveSettings();
      showToast("Connected & created private GitHub Gist.", false);
    } catch {
      setStorageIndicator("error", "Gist error");
      showToast("Failed to create GitHub Gist. Check token permissions (gist scope).", false);
    }
  }

  async function syncGistPull(silent = false, mergeWithLocal = false) {
    if (!state.settings.gistToken || !state.settings.gistId) return false;
    setStorageIndicator("syncing", "Syncing...");
    try {
      const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(state.settings.gistId)}`, {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${state.settings.gistToken}`,
        },
      });
      if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
      const data = await res.json();
      const file = data.files && data.files[GIST_FILENAME];
      if (file && typeof file.content === "string") {
        const parsed = JSON.parse(file.content);
        const list = Array.isArray(parsed) ? parsed : parsed && parsed.expenses;
        if (Array.isArray(list)) {
          const validRemote = list.filter(isValidExpenseRecord);
          state.expenses = mergeWithLocal
            ? mergeExpenses(state.expenses, validRemote)
            : validRemote;
          try {
            localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(state.expenses));
          } catch {
            // Ignore
          }
          idbSet(STORAGE_KEYS.expenses, state.expenses);
          renderAll();
        }
      }
      state.settings.gistLastSync = new Date().toISOString();
      saveSettings();
      updateStorageUI();
      if (!silent) showToast("Pulled latest log from GitHub Gist.", false);
      return true;
    } catch {
      setStorageIndicator("error", "Sync error");
      if (!silent) showToast("Could not pull from GitHub Gist. Check token & Gist ID.", false);
      return false;
    }
  }

  async function syncGistPush(silent = false) {
    if (!state.settings.gistToken || !state.settings.gistId) return;
    setStorageIndicator("syncing", "Syncing...");
    try {
      const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(state.settings.gistId)}`, {
        method: "PATCH",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${state.settings.gistToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          files: {
            [GIST_FILENAME]: {
              content: JSON.stringify(buildBackupPayload(), null, 2),
            },
          },
        }),
      });
      if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
      state.settings.gistLastSync = new Date().toISOString();
      saveSettings();
      updateStorageUI();
      if (!silent) showToast("Saved log to private GitHub Gist.", false);
    } catch {
      setStorageIndicator("error", "Sync error");
      if (!silent) showToast("Could not push to GitHub Gist.", false);
    }
  }

  function disconnectGist() {
    state.settings.gistToken = "";
    state.settings.gistId = "";
    state.settings.gistLastSync = null;
    els.gistTokenInput.value = "";
    els.gistIdInput.value = "";
    saveSettings();
    updateStorageUI();
    showToast("Disconnected GitHub Gist sync.", false);
  }

  function setStorageIndicator(mode, label) {
    els.storageDot.classList.remove("is-syncing", "is-error");
    if (mode === "syncing") els.storageDot.classList.add("is-syncing");
    if (mode === "error") els.storageDot.classList.add("is-error");
    els.storageBadgeText.textContent = label;
  }

  function updateStorageUI(fileStatus) {
    const count = state.expenses.length;
    const hasGist = Boolean(state.settings.gistToken && state.settings.gistId);
    const hasFile = Boolean(state.fileHandle);

    els.browserStorageSummary.textContent = `${count} ${count === 1 ? "entry" : "entries"} stored in this browser (EUR)`;

    if (hasFile) {
      els.fileSyncTag.textContent = fileStatus === "needs-permission" ? "Needs click" : "Linked";
      els.fileSyncTag.classList.toggle("is-active", fileStatus !== "needs-permission");
      els.unlinkFileBtn.hidden = false;
      els.fileSyncNote.textContent =
        fileStatus === "needs-permission"
          ? `File "${state.fileHandle.name}" needs write permission — click "Choose save file" to re-grant.`
          : `Auto-saving to local file: ${state.fileHandle.name}`;
    } else {
      els.fileSyncTag.textContent =
        typeof window.showSaveFilePicker === "function" ? "Not linked" : "Desktop Chrome/Edge only";
      els.fileSyncTag.classList.remove("is-active");
      els.unlinkFileBtn.hidden = true;
      els.fileSyncNote.textContent = "";
    }

    if (hasGist) {
      els.gistSyncTag.textContent = "Connected";
      els.gistSyncTag.classList.add("is-active");
      els.gistTokenInput.value = state.settings.gistToken;
      els.gistIdInput.value = state.settings.gistId;
      els.pullGistBtn.hidden = false;
      els.pushGistBtn.hidden = false;
      els.disconnectGistBtn.hidden = false;
      els.connectGistBtn.textContent = "Update connection";
      const syncTime = state.settings.gistLastSync
        ? new Date(state.settings.gistLastSync).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : "pending";
      els.gistSyncNote.textContent = `Gist ID: ${state.settings.gistId} · Last synced ${syncTime}`;
    } else {
      els.gistSyncTag.textContent = "Off";
      els.gistSyncTag.classList.remove("is-active");
      els.pullGistBtn.hidden = true;
      els.pushGistBtn.hidden = true;
      els.disconnectGistBtn.hidden = true;
      els.connectGistBtn.textContent = "Connect & sync";
      els.gistSyncNote.textContent = "";
    }

    if (hasGist && hasFile) {
      setStorageIndicator("ok", "Gist + File synced");
      els.footerStorageInfo.textContent = "Saved in browser storage, local JSON file, and private GitHub Gist.";
    } else if (hasGist) {
      setStorageIndicator("ok", "GitHub synced");
      els.footerStorageInfo.textContent = "Saved in browser storage + private GitHub Gist.";
    } else if (hasFile) {
      setStorageIndicator("ok", "File synced");
      els.footerStorageInfo.textContent = `Saved in browser storage + local file (${state.fileHandle.name}).`;
    } else {
      setStorageIndicator("ok", "Saved locally");
      els.footerStorageInfo.textContent = "Saved locally in this browser (localStorage + IndexedDB).";
    }
  }

  /* -------------------- Theme -------------------- */

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.settings.theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", state.settings.theme === "dark" ? "#151412" : "#f7f4ee");
    }
  }

  /* -------------------- Period Queries -------------------- */

  function getExpenseKind(exp) {
    return exp && (exp.kind === "receive" || exp.kind === "give") ? exp.kind : "own";
  }

  function isExpenseSettled(exp) {
    return Boolean(exp && exp.settled);
  }

  function getExpensesInRange(startStr, endStr, personalOnly = true) {
    return state.expenses.filter((exp) => {
      if (exp.date < startStr || exp.date > endStr) return false;
      if (personalOnly && getExpenseKind(exp) === "receive") return false;
      return true;
    });
  }

  function sumExpenses(list) {
    let total = 0;
    let card = 0;
    let cash = 0;
    for (const exp of list) {
      total += exp.priceCents;
      if (exp.method === "card") {
        card += exp.priceCents;
      } else {
        cash += exp.priceCents;
      }
    }
    return { total, card, cash, count: list.length };
  }

  function computeDeltaText(currentTotal, prevTotal, periodNoun) {
    if (prevTotal === 0 && currentTotal === 0) {
      return { text: `No spending this or prior ${periodNoun}`, cls: "" };
    }
    if (prevTotal === 0) {
      return { text: `No prior ${periodNoun} data`, cls: "" };
    }
    const diff = currentTotal - prevTotal;
    if (diff === 0) {
      return { text: `Same as prior ${periodNoun}`, cls: "" };
    }
    const pct = Math.round((Math.abs(diff) / prevTotal) * 100);
    if (diff > 0) {
      return { text: `+${pct}% vs prior ${periodNoun}`, cls: "is-up" };
    }
    return { text: `-${pct}% vs prior ${periodNoun}`, cls: "is-down" };
  }

  function getActiveWeekBounds() {
    const start = state.weekStart;
    const end = addDays(start, 6);
    return {
      start,
      end,
      startStr: toLocalDateStr(start),
      endStr: toLocalDateStr(end),
    };
  }

  function getActiveMonthBounds() {
    const year = state.monthDate.getFullYear();
    const month = state.monthDate.getMonth();
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 0);
    return {
      year,
      month,
      start,
      end,
      daysInMonth: end.getDate(),
      startStr: toLocalDateStr(start),
      endStr: toLocalDateStr(end),
    };
  }

  /* -------------------- Render Summaries -------------------- */

  function renderSummaries() {
    const week = getActiveWeekBounds();
    const prevWeekStart = addDays(week.start, -7);
    const prevWeekEnd = addDays(week.start, -1);

    const weekExpenses = getExpensesInRange(week.startStr, week.endStr);
    const prevWeekExpenses = getExpensesInRange(
      toLocalDateStr(prevWeekStart),
      toLocalDateStr(prevWeekEnd)
    );

    const weekStats = sumExpenses(weekExpenses);
    const prevWeekStats = sumExpenses(prevWeekExpenses);
    const weekDelta = computeDeltaText(weekStats.total, prevWeekStats.total, "week");

    els.weeklyRangeLabel.textContent = `${formatShortDate(week.start)} – ${formatShortDate(week.end)}`;
    els.weeklyTotalValue.textContent = formatEur(weekStats.total);
    els.weeklyInrValue.textContent = formatInr(weekStats.total, true);
    els.weeklyCountLabel.textContent = `${weekStats.count} ${weekStats.count === 1 ? "item" : "items"}`;
    els.weeklyDeltaLabel.textContent = weekDelta.text;
    els.weeklyDeltaLabel.className = `stat-delta ${weekDelta.cls}`.trim();

    const month = getActiveMonthBounds();
    const prevMonthStart = new Date(month.year, month.month - 1, 1);
    const prevMonthEnd = new Date(month.year, month.month, 0);

    const monthExpenses = getExpensesInRange(month.startStr, month.endStr);
    const prevMonthExpenses = getExpensesInRange(
      toLocalDateStr(prevMonthStart),
      toLocalDateStr(prevMonthEnd)
    );

    const monthStats = sumExpenses(monthExpenses);
    const prevMonthStats = sumExpenses(prevMonthExpenses);
    const monthDelta = computeDeltaText(monthStats.total, prevMonthStats.total, "month");

    els.monthlyRangeLabel.textContent = formatMonthLabel(month.start);
    els.monthlyTotalValue.textContent = formatEur(monthStats.total);
    els.monthlyInrValue.textContent = formatInr(monthStats.total, true);
    els.monthlyCountLabel.textContent = `${monthStats.count} ${monthStats.count === 1 ? "item" : "items"}`;
    els.monthlyDeltaLabel.textContent = monthDelta.text;
    els.monthlyDeltaLabel.className = `stat-delta ${monthDelta.cls}`.trim();

    const activeStats = state.activeView === "weekly" ? weekStats : monthStats;
    els.splitScopeLabel.textContent =
      state.activeView === "weekly"
        ? `Week of ${formatShortDate(week.start)}`
        : formatMonthLabel(month.start);

    els.splitCardValue.textContent = formatEur(activeStats.card);
    els.splitCardInr.textContent = formatInr(activeStats.card, true);
    els.splitCashValue.textContent = formatEur(activeStats.cash);
    els.splitCashInr.textContent = formatInr(activeStats.cash, true);

    if (activeStats.total === 0) {
      els.splitPercentLabel.textContent = "No spend";
      els.splitBarCard.style.width = "50%";
      els.splitBarCash.style.width = "50%";
    } else {
      const cardPct = Math.round((activeStats.card / activeStats.total) * 100);
      els.splitPercentLabel.textContent = `${cardPct}% card`;
      els.splitBarCard.style.width = `${cardPct}%`;
      els.splitBarCash.style.width = `${100 - cardPct}%`;
    }

    renderPendingSummaries();
  }

  function renderPendingSummaries() {
    const receivePending = state.expenses.filter(
      (e) => getExpenseKind(e) === "receive" && !isExpenseSettled(e)
    );
    const givePending = state.expenses.filter(
      (e) => getExpenseKind(e) === "give" && !isExpenseSettled(e)
    );

    const receiveStats = sumExpenses(receivePending);
    const giveStats = sumExpenses(givePending);

    els.pendingReceiveValue.textContent = formatEur(receiveStats.total);
    els.pendingReceiveInr.textContent = formatInr(receiveStats.total, true);
    els.pendingReceiveCount.textContent = `${receiveStats.count} pending`;
    els.filterReceiveBtn.textContent = state.filters.kind === "receive" ? "Show all" : "View";

    els.pendingGiveValue.textContent = formatEur(giveStats.total);
    els.pendingGiveInr.textContent = formatInr(giveStats.total, true);
    els.pendingGiveCount.textContent = `${giveStats.count} pending`;
    els.filterGiveBtn.textContent = state.filters.kind === "give" ? "Show all" : "View";
  }

  /* -------------------- Render Chart & Breakdown -------------------- */

  function buildChartData() {
    const todayStr = toLocalDateStr(new Date());

    if (state.activeView === "weekly") {
      const week = getActiveWeekBounds();
      const expenses = getExpensesInRange(week.startStr, week.endStr);
      const days = [];
      for (let i = 0; i < 7; i++) {
        const d = addDays(week.start, i);
        const dateStr = toLocalDateStr(d);
        const dayItems = expenses.filter((e) => e.date === dateStr);
        const stats = sumExpenses(dayItems);
        days.push({
          key: dateStr,
          shortLabel: d.toLocaleDateString("en-US", { weekday: "short" }),
          subLabel: String(d.getDate()),
          fullLabel: d.toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
          }),
          isToday: dateStr === todayStr,
          ...stats,
        });
      }
      return {
        bars: days,
        expenses,
        daysElapsed: getDaysForAverage(week.start, week.end, 7),
      };
    }

    const month = getActiveMonthBounds();
    const expenses = getExpensesInRange(month.startStr, month.endStr);
    const bars = [];
    for (let dayNum = 1; dayNum <= month.daysInMonth; dayNum++) {
      const d = new Date(month.year, month.month, dayNum);
      const dateStr = toLocalDateStr(d);
      const dayItems = expenses.filter((e) => e.date === dateStr);
      const stats = sumExpenses(dayItems);
      const showTick =
        dayNum === 1 || dayNum % 5 === 0 || dayNum === month.daysInMonth;
      bars.push({
        key: dateStr,
        shortLabel: showTick ? String(dayNum) : "",
        subLabel: "",
        fullLabel: d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
        isToday: dateStr === todayStr,
        ...stats,
      });
    }
    return {
      bars,
      expenses,
      daysElapsed: getDaysForAverage(month.start, month.end, month.daysInMonth),
    };
  }

  function getDaysForAverage(start, end, totalDays) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (today >= start && today <= end) {
      return Math.floor((today - start) / 86400000) + 1;
    }
    return totalDays;
  }

  function renderAnalytics() {
    const isWeekly = state.activeView === "weekly";
    els.chartHeading.textContent = isWeekly ? "Weekly breakdown" : "Monthly breakdown";
    els.chartSubheading.textContent = isWeekly
      ? "Daily spending from Monday through Sunday (EUR)"
      : `Daily spending across ${formatMonthLabel(state.monthDate)} (EUR)`;
    els.breakdownSubheading.textContent = isWeekly
      ? "Day-by-day totals"
      : "Week-by-week totals";

    const { bars, expenses, daysElapsed } = buildChartData();
    renderSvgChart(bars, isWeekly);
    renderBreakdownList(bars, expenses, daysElapsed, isWeekly);
  }

  function renderSvgChart(bars, isWeekly) {
    const svg = els.spendingChart;
    const width = Math.max(280, Math.round(els.chartStage.clientWidth || 720));
    const height = Math.max(190, Math.round(els.chartStage.clientHeight || 248));
    const isNarrow = width < 460;
    const pad = { top: 14, right: 8, bottom: 30, left: isNarrow ? 42 : 52 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxCents = Math.max(...bars.map((b) => b.total), 0);
    const niceMax = computeNiceCeiling(maxCents);

    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    while (svg.firstChild) {
      svg.removeChild(svg.firstChild);
    }

    const ns = "http://www.w3.org/2000/svg";

    const ticks = 4;
    for (let i = 0; i <= ticks; i++) {
      const ratio = i / ticks;
      const y = pad.top + plotH - ratio * plotH;
      const val = niceMax * ratio;

      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", String(pad.left));
      line.setAttribute("x2", String(width - pad.right));
      line.setAttribute("y1", y.toFixed(1));
      line.setAttribute("y2", y.toFixed(1));
      line.setAttribute("class", "chart-grid-line");
      svg.appendChild(line);

      const label = document.createElementNS(ns, "text");
      label.setAttribute("x", String(pad.left - 8));
      label.setAttribute("y", (y + 4).toFixed(1));
      label.setAttribute("text-anchor", "end");
      label.setAttribute("class", "chart-axis-label");
      label.textContent = i === 0 ? formatAxisEur(0) : formatAxisEur(val);
      svg.appendChild(label);
    }

    const slotW = plotW / bars.length;
    const barW = isWeekly
      ? Math.min(38, slotW * 0.52)
      : Math.max(4, Math.min(16, slotW * 0.65));

    bars.forEach((bar, index) => {
      const slotX = pad.left + index * slotW;
      const barX = slotX + (slotW - barW) / 2;

      const group = document.createElementNS(ns, "g");
      group.setAttribute("class", "chart-bar-group");
      group.setAttribute("tabindex", "0");
      group.setAttribute(
        "aria-label",
        `${bar.fullLabel}: ${formatEur(bar.total)} (${formatInr(bar.total, false)}, ${bar.count} items)`
      );

      const bg = document.createElementNS(ns, "rect");
      bg.setAttribute("x", slotX.toFixed(1));
      bg.setAttribute("y", String(pad.top));
      bg.setAttribute("width", slotW.toFixed(1));
      bg.setAttribute("height", String(plotH));
      bg.setAttribute("rx", "4");
      bg.setAttribute("class", "chart-bar-bg");
      group.appendChild(bg);

      if (bar.total > 0 && niceMax > 0) {
        const totalH = Math.max(3, (bar.total / niceMax) * plotH);
        const cardH = bar.card > 0 ? (bar.card / bar.total) * totalH : 0;
        const cashH = bar.cash > 0 ? (bar.cash / bar.total) * totalH : 0;

        if (cardH > 0) {
          const cardRect = document.createElementNS(ns, "rect");
          cardRect.setAttribute("x", barX.toFixed(1));
          cardRect.setAttribute("y", (pad.top + plotH - cardH).toFixed(1));
          cardRect.setAttribute("width", barW.toFixed(1));
          cardRect.setAttribute("height", cardH.toFixed(1));
          cardRect.setAttribute("rx", cashH > 0 ? "0" : "3");
          cardRect.setAttribute("class", "chart-bar-card");
          group.appendChild(cardRect);
        }

        if (cashH > 0) {
          const cashRect = document.createElementNS(ns, "rect");
          cashRect.setAttribute("x", barX.toFixed(1));
          cashRect.setAttribute("y", (pad.top + plotH - cardH - cashH).toFixed(1));
          cashRect.setAttribute("width", barW.toFixed(1));
          cashRect.setAttribute("height", cashH.toFixed(1));
          cashRect.setAttribute("rx", "3");
          cashRect.setAttribute("class", "chart-bar-cash");
          group.appendChild(cashRect);
        }
      } else {
        const emptyBar = document.createElementNS(ns, "rect");
        emptyBar.setAttribute("x", barX.toFixed(1));
        emptyBar.setAttribute("y", String(pad.top + plotH - 2));
        emptyBar.setAttribute("width", barW.toFixed(1));
        emptyBar.setAttribute("height", "2");
        emptyBar.setAttribute("rx", "1");
        emptyBar.setAttribute("class", "chart-bar-empty");
        group.appendChild(emptyBar);
      }

      if (bar.shortLabel) {
        const xLabel = document.createElementNS(ns, "text");
        xLabel.setAttribute("x", (slotX + slotW / 2).toFixed(1));
        xLabel.setAttribute("y", String(height - 9));
        xLabel.setAttribute("text-anchor", "middle");
        xLabel.setAttribute("class", "chart-axis-label");
        xLabel.textContent = isWeekly
          ? isNarrow
            ? bar.shortLabel
            : `${bar.shortLabel} ${bar.subLabel}`
          : bar.shortLabel;
        group.appendChild(xLabel);
      }

      const showTip = () => showChartTooltip(bar, slotX + slotW / 2, width);
      group.addEventListener("mouseenter", showTip);
      group.addEventListener("focus", showTip);
      group.addEventListener("click", (e) => {
        e.stopPropagation();
        showTip();
      });
      group.addEventListener("mouseleave", hideChartTooltip);
      group.addEventListener("blur", hideChartTooltip);

      svg.appendChild(group);
    });
  }

  function computeNiceCeiling(maxCents) {
    if (maxCents <= 0) return 5000;
    const euros = maxCents / 100;
    const exp = Math.pow(10, Math.floor(Math.log10(euros)));
    const frac = euros / exp;
    let niceFrac = 10;
    if (frac <= 1) niceFrac = 1;
    else if (frac <= 2) niceFrac = 2;
    else if (frac <= 5) niceFrac = 5;
    return niceFrac * exp * 100;
  }

  function showChartTooltip(bar, svgX, svgWidth) {
    const tip = els.chartTooltip;
    tip.textContent = "";

    const title = document.createElement("div");
    title.className = "chart-tooltip-title";
    title.textContent = bar.fullLabel;
    tip.appendChild(title);

    const rows = [
      ["Total", `${formatEur(bar.total)} (${formatInr(bar.total, false)})`],
      ["Card", `${formatEur(bar.card)} (${formatInr(bar.card, false)})`],
      ["Cash", `${formatEur(bar.cash)} (${formatInr(bar.cash, false)})`],
      ["Items", String(bar.count)],
    ];

    for (const [label, val] of rows) {
      const row = document.createElement("div");
      row.className = "chart-tooltip-row";
      const k = document.createElement("span");
      k.textContent = label;
      const v = document.createElement("span");
      v.className = "mono";
      v.textContent = val;
      row.append(k, v);
      tip.appendChild(row);
    }

    tip.hidden = false;

    const stageRect = els.chartStage.getBoundingClientRect();
    const xPct = svgX / svgWidth;
    let left = xPct * stageRect.width - tip.offsetWidth / 2;
    left = Math.max(8, Math.min(left, stageRect.width - tip.offsetWidth - 8));
    tip.style.left = `${left}px`;
    tip.style.top = "8px";
  }

  function hideChartTooltip() {
    els.chartTooltip.hidden = true;
  }

  function renderBreakdownList(bars, expenses, daysElapsed, isWeekly) {
    const stats = sumExpenses(expenses);
    const avgCents = daysElapsed > 0 ? Math.round(stats.total / daysElapsed) : 0;
    els.dailyAvgValue.textContent = formatEur(avgCents);
    els.dailyAvgInr.textContent = formatInr(avgCents, true);

    if (expenses.length === 0) {
      els.largestEntryValue.textContent = "—";
      els.largestEntryInr.textContent = "";
    } else {
      const largest = expenses.reduce((best, cur) =>
        cur.priceCents > best.priceCents ? cur : best
      );
      els.largestEntryValue.textContent = `${formatEur(largest.priceCents)} · ${largest.item}`;
      els.largestEntryValue.title = `${largest.item} (${formatEur(largest.priceCents)} / ${formatInr(largest.priceCents, false)})`;
      els.largestEntryInr.textContent = formatInr(largest.priceCents, true);
    }

    els.breakdownList.textContent = "";

    let rows = [];
    if (isWeekly) {
      rows = bars.map((b) => ({
        name: `${b.shortLabel} ${b.subLabel}`,
        total: b.total,
        isCurrent: b.isToday,
      }));
    } else {
      const month = getActiveMonthBounds();
      for (let startDay = 1; startDay <= month.daysInMonth; startDay += 7) {
        const endDay = Math.min(startDay + 6, month.daysInMonth);
        const bucketBars = bars.slice(startDay - 1, endDay);
        const bucketTotal = bucketBars.reduce((acc, b) => acc + b.total, 0);
        const hasToday = bucketBars.some((b) => b.isToday);
        const monthShort = month.start.toLocaleDateString("en-US", { month: "short" });
        rows.push({
          name: `${monthShort} ${startDay}–${endDay}`,
          total: bucketTotal,
          isCurrent: hasToday,
        });
      }
    }

    const peak = Math.max(...rows.map((r) => r.total), 0);

    for (const r of rows) {
      const li = document.createElement("li");
      li.className = "breakdown-row";

      const top = document.createElement("div");
      top.className = "breakdown-row-top";

      const nameEl = document.createElement("span");
      nameEl.className = `breakdown-row-name${r.isCurrent ? " is-current" : ""}`;
      nameEl.textContent = r.name;

      const valWrap = document.createElement("span");
      valWrap.className = "breakdown-row-val mono";
      valWrap.textContent = formatEur(r.total);

      const inrSpan = document.createElement("span");
      inrSpan.className = "breakdown-row-inr mono";
      inrSpan.textContent = formatInr(r.total, false);
      valWrap.appendChild(inrSpan);

      top.append(nameEl, valWrap);

      const track = document.createElement("div");
      track.className = "breakdown-track";
      const fill = document.createElement("div");
      fill.className = "breakdown-fill";
      const pct = peak > 0 ? Math.round((r.total / peak) * 100) : 0;
      fill.style.width = `${pct}%`;
      track.appendChild(fill);

      li.append(top, track);
      els.breakdownList.appendChild(li);
    }
  }

  /* -------------------- Render Ledger -------------------- */

  function getFilteredExpenses() {
    const query = state.filters.search.trim().toLowerCase();
    const methodFilter = state.filters.method;
    const scope = state.filters.scope;

    let rangeStart = null;
    let rangeEnd = null;
    if (scope === "week") {
      const w = getActiveWeekBounds();
      rangeStart = w.startStr;
      rangeEnd = w.endStr;
    } else if (scope === "month") {
      const m = getActiveMonthBounds();
      rangeStart = m.startStr;
      rangeEnd = m.endStr;
    }

    const filtered = state.expenses.filter((exp) => {
      const kind = getExpenseKind(exp);
      const settled = isExpenseSettled(exp);
      if (methodFilter !== "all" && exp.method !== methodFilter) return false;
      if (state.filters.kind === "pending" && (kind === "own" || settled)) return false;
      if (state.filters.kind === "receive" && kind !== "receive") return false;
      if (state.filters.kind === "give" && kind !== "give") return false;
      if (state.filters.kind === "own" && kind !== "own") return false;
      if (rangeStart && (exp.date < rangeStart || exp.date > rangeEnd)) return false;
      if (query && !exp.item.toLowerCase().includes(query)) return false;
      return true;
    });

    const sortMode = state.filters.sort;
    filtered.sort((a, b) => {
      if (sortMode === "date-desc") {
        return b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0);
      }
      if (sortMode === "date-asc") {
        return a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0);
      }
      if (sortMode === "price-desc") {
        return b.priceCents - a.priceCents || b.date.localeCompare(a.date);
      }
      if (sortMode === "price-asc") {
        return a.priceCents - b.priceCents || b.date.localeCompare(a.date);
      }
      return 0;
    });

    return filtered;
  }

  function renderLedger() {
    const items = getFilteredExpenses();
    const totalCount = state.expenses.length;

    els.ledgerCountBadge.textContent =
      items.length === totalCount
        ? `${totalCount} ${totalCount === 1 ? "entry" : "entries"}`
        : `${items.length} of ${totalCount}`;

    els.storageStatus.textContent = `${totalCount} saved`;
    els.ledgerBody.textContent = "";

    if (items.length === 0) {
      els.ledgerTable.hidden = true;
      els.emptyState.hidden = false;

      if (totalCount === 0) {
        els.emptyTitle.textContent = "No expenses logged yet";
        els.emptyCopy.textContent =
          "Add your first item above in EUR with its date and payment method.";
        els.emptySampleBtn.hidden = false;
      } else {
        els.emptyTitle.textContent = "No matching expenses";
        els.emptyCopy.textContent = "Try clearing your search or switching the date or method filter.";
        els.emptySampleBtn.hidden = true;
      }
      return;
    }

    els.ledgerTable.hidden = false;
    els.emptyState.hidden = true;

    const fragment = document.createDocumentFragment();
    for (const exp of items) {
      const tr = document.createElement("tr");
      if (state.editingId === exp.id) {
        tr.className = "is-editing";
      }

      const tdDate = document.createElement("td");
      tdDate.className = "cell-date mono";
      tdDate.textContent = formatCompactDate(exp.date);
      tdDate.title = formatFullDate(exp.date);

      const tdItem = document.createElement("td");
      tdItem.className = "cell-item";
      tdItem.textContent = exp.item;
      tdItem.title = exp.item;

      const tdMethod = document.createElement("td");
      const badgesWrap = document.createElement("div");
      badgesWrap.className = "cell-badges";

      const badge = document.createElement("span");
      badge.className = `method-badge is-${exp.method}`;
      badge.innerHTML =
        exp.method === "card"
          ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>'
          : '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/></svg>';
      const methodText = document.createElement("span");
      methodText.textContent = exp.method === "card" ? "Card" : "Cash";
      badge.appendChild(methodText);
      badgesWrap.appendChild(badge);

      const kind = getExpenseKind(exp);
      const settled = isExpenseSettled(exp);
      if (kind !== "own") {
        const statusBadge = document.createElement("span");
        if (settled) {
          statusBadge.className = "status-badge is-settled";
          statusBadge.textContent = kind === "receive" ? "Received" : "Paid";
        } else {
          statusBadge.className = `status-badge is-${kind}`;
          statusBadge.textContent = kind === "receive" ? "To receive" : "To give";
        }
        badgesWrap.appendChild(statusBadge);
      }

      tdMethod.appendChild(badgesWrap);

      const tdPrice = document.createElement("td");
      tdPrice.className = "cell-price mono";
      const eurSpan = document.createElement("span");
      eurSpan.className = "cell-price-eur";
      eurSpan.textContent = formatEur(exp.priceCents);
      const inrSpan = document.createElement("span");
      inrSpan.className = "cell-price-inr";
      inrSpan.textContent = formatInr(exp.priceCents, true);
      tdPrice.append(eurSpan, inrSpan);

      const tdActions = document.createElement("td");
      tdActions.className = "col-actions";
      const actionsWrap = document.createElement("div");
      actionsWrap.className = "row-actions";

      if (kind !== "own") {
        const settleBtn = document.createElement("button");
        settleBtn.type = "button";
        settleBtn.className = "settle-btn";
        if (settled) {
          settleBtn.textContent = "Reopen";
          settleBtn.title = "Mark as pending again";
        } else {
          settleBtn.textContent = kind === "receive" ? "Received" : "Paid";
          settleBtn.title =
            kind === "receive" ? "Mark money received" : "Mark money paid back";
        }
        settleBtn.addEventListener("click", () => toggleSettleExpense(exp.id));
        actionsWrap.appendChild(settleBtn);
      }

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "row-action-btn";
      editBtn.title = "Edit expense";
      editBtn.setAttribute("aria-label", `Edit ${exp.item}`);
      editBtn.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
      editBtn.addEventListener("click", () => startEditExpense(exp.id));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "row-action-btn is-delete";
      deleteBtn.title = "Delete expense";
      deleteBtn.setAttribute("aria-label", `Delete ${exp.item}`);
      deleteBtn.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>';
      deleteBtn.addEventListener("click", () => deleteExpense(exp.id));

      actionsWrap.append(editBtn, deleteBtn);
      tdActions.appendChild(actionsWrap);

      tr.append(tdDate, tdItem, tdMethod, tdPrice, tdActions);
      fragment.appendChild(tr);
    }

    els.ledgerBody.appendChild(fragment);
  }

  function renderAll() {
    renderSummaries();
    renderAnalytics();
    renderLedger();
  }

  /* -------------------- Form & CRUD -------------------- */

  function setPaymentMethod(method) {
    state.selectedMethod = method === "cash" ? "cash" : "card";
    for (const btn of els.methodButtons) {
      const active = btn.dataset.method === state.selectedMethod;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", active ? "true" : "false");
    }
  }

  function setExpenseKind(kind) {
    state.selectedKind = kind === "receive" || kind === "give" ? kind : "own";
    for (const btn of els.kindButtons) {
      const active = btn.dataset.kind === state.selectedKind;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", active ? "true" : "false");
    }
    if (state.selectedKind === "receive") {
      els.kindHint.textContent =
        "You paid for someone else — tracked in Pending to receive (excluded from personal spending).";
      els.kindHint.hidden = false;
    } else if (state.selectedKind === "give") {
      els.kindHint.textContent =
        "Someone else paid for your item — tracked in Pending to give and included in your spending.";
      els.kindHint.hidden = false;
    } else {
      els.kindHint.textContent = "";
      els.kindHint.hidden = true;
    }
  }

  function showFormError(msg) {
    if (!msg) {
      els.formError.hidden = true;
      els.formError.textContent = "";
    } else {
      els.formError.hidden = false;
      els.formError.textContent = msg;
    }
  }

  function resetForm() {
    state.editingId = null;
    els.editingId.value = "";
    els.itemInput.value = "";
    els.priceInput.value = "";
    updatePriceInrPreview();
    els.dateInput.value = toLocalDateStr(new Date());
    setPaymentMethod("card");
    setExpenseKind("own");
    els.submitExpenseBtn.textContent = "Log expense";
    els.cancelEditBtn.hidden = true;
    els.formModeHint.textContent = "";
    showFormError("");
    renderLedger();
  }

  function startEditExpense(id) {
    const exp = state.expenses.find((e) => e.id === id);
    if (!exp) return;

    state.editingId = id;
    els.editingId.value = id;
    els.itemInput.value = exp.item;
    els.priceInput.value = (exp.priceCents / 100).toFixed(2);
    updatePriceInrPreview();
    els.dateInput.value = exp.date;
    setPaymentMethod(exp.method);
    setExpenseKind(getExpenseKind(exp));
    els.submitExpenseBtn.textContent = "Save changes";
    els.cancelEditBtn.hidden = false;
    els.formModeHint.textContent = `Editing "${exp.item}"`;
    showFormError("");
    renderLedger();
    els.itemInput.focus();
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    const item = els.itemInput.value.trim();
    const priceRaw = els.priceInput.value.trim();
    const dateStr = els.dateInput.value;

    if (!item) {
      showFormError("Enter an item name.");
      els.itemInput.focus();
      return;
    }

    const priceNum = Number(priceRaw);
    const priceCents = Math.round(priceNum * 100);
    if (!priceRaw || !Number.isFinite(priceNum) || priceCents <= 0) {
      showFormError("Enter a valid EUR price greater than zero.");
      els.priceInput.focus();
      return;
    }

    if (!parseLocalDate(dateStr)) {
      showFormError("Select a valid date.");
      els.dateInput.focus();
      return;
    }

    const parsedDate = parseLocalDate(dateStr);

    if (state.editingId) {
      const idx = state.expenses.findIndex((x) => x.id === state.editingId);
      if (idx !== -1) {
        const prev = state.expenses[idx];
        const nextKind = state.selectedKind;
        state.expenses[idx] = {
          ...prev,
          item,
          priceCents,
          date: dateStr,
          method: state.selectedMethod,
          kind: nextKind,
          settled: nextKind === "own" ? false : prev.kind === nextKind ? Boolean(prev.settled) : false,
        };
        saveExpenses();
        showToast("Expense updated.", false);
      }
      resetForm();
    } else {
      const record = {
        id: generateId(),
        item,
        priceCents,
        date: dateStr,
        method: state.selectedMethod,
        kind: state.selectedKind,
        settled: false,
        createdAt: Date.now(),
      };
      state.expenses.push(record);
      saveExpenses();

      state.weekStart = getWeekStart(parsedDate);
      state.monthDate = new Date(parsedDate.getFullYear(), parsedDate.getMonth(), 1);

      els.itemInput.value = "";
      els.priceInput.value = "";
      updatePriceInrPreview();
      showFormError("");
      els.itemInput.focus();
      showToast(`Logged ${item} (${formatEur(priceCents)} · ${formatInr(priceCents, false)}).`, false);
    }

    renderAll();
  }

  function toggleSettleExpense(id) {
    const idx = state.expenses.findIndex((e) => e.id === id);
    if (idx === -1) return;
    const exp = state.expenses[idx];
    const kind = getExpenseKind(exp);
    if (kind === "own") return;

    state.undoSnapshot = state.expenses.map((x) => ({ ...x }));
    const nextSettled = !isExpenseSettled(exp);
    state.expenses[idx] = { ...exp, settled: nextSettled };
    saveExpenses();
    renderAll();

    const msg = nextSettled
      ? kind === "receive"
        ? `Marked "${exp.item}" as received.`
        : `Marked "${exp.item}" as paid back.`
      : `Reopened "${exp.item}" as pending.`;
    showToast(msg, true);
  }

  function deleteExpense(id) {
    const idx = state.expenses.findIndex((e) => e.id === id);
    if (idx === -1) return;

    state.undoSnapshot = [...state.expenses];
    const [removed] = state.expenses.splice(idx, 1);

    if (state.editingId === id) {
      resetForm();
    }

    saveExpenses();
    renderAll();
    showToast(`Deleted "${removed.item}".`, true);
  }

  /* -------------------- Toast -------------------- */

  function showToast(message, canUndo) {
    clearTimeout(state.toastTimer);
    els.toastMessage.textContent = message;
    els.toastUndoBtn.hidden = !canUndo;
    els.toast.hidden = false;

    state.toastTimer = setTimeout(() => {
      els.toast.hidden = true;
      state.undoSnapshot = null;
    }, canUndo ? 6000 : 3200);
  }

  function handleUndo() {
    if (!state.undoSnapshot) return;
    state.expenses = state.undoSnapshot;
    state.undoSnapshot = null;
    saveExpenses();
    renderAll();
    els.toast.hidden = true;
    clearTimeout(state.toastTimer);
  }

  /* -------------------- Export / Import / Sample -------------------- */

  function escapeCsvCell(value) {
    const str = String(value);
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    if (/[",\n\r]/.test(safe)) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  }

  function exportCsv() {
    if (state.expenses.length === 0) {
      showToast("No expenses to export yet.", false);
      return;
    }

    const sorted = [...state.expenses].sort((a, b) => b.date.localeCompare(a.date));
    const lines = ["Date,Item,Payment Method,Settlement,Price (EUR),Approx (INR)"];
    for (const exp of sorted) {
      const eur = (exp.priceCents / 100).toFixed(2);
      const inr = eurCentsToInr(exp.priceCents).toFixed(2);
      const kind = getExpenseKind(exp);
      const settled = isExpenseSettled(exp);
      const settlementLabel =
        kind === "own"
          ? "Mine"
          : kind === "receive"
            ? settled
              ? "Settled (received)"
              : "Pending to receive"
            : settled
              ? "Settled (paid)"
              : "Pending to give";
      lines.push(
        [
          escapeCsvCell(exp.date),
          escapeCsvCell(exp.item),
          escapeCsvCell(exp.method === "card" ? "Card" : "Cash"),
          escapeCsvCell(settlementLabel),
          escapeCsvCell(eur),
          escapeCsvCell(inr),
        ].join(",")
      );
    }

    downloadFile(
      lines.join("\r\n"),
      `trackblop-expenses-${toLocalDateStr(new Date())}.csv`,
      "text/csv;charset=utf-8"
    );
    showToast("CSV exported with EUR & INR columns.", false);
  }

  function exportJson() {
    downloadFile(
      JSON.stringify(buildBackupPayload(), null, 2),
      `trackblop-backup-${toLocalDateStr(new Date())}.json`,
      "application/json"
    );
    closeDropdown();
    showToast("JSON backup downloaded.", false);
  }

  function importJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list = Array.isArray(parsed) ? parsed : parsed && parsed.expenses;
        if (!Array.isArray(list)) {
          throw new Error("Invalid format");
        }
        const valid = list.filter(isValidExpenseRecord);
        if (valid.length === 0 && list.length > 0) {
          throw new Error("No valid records");
        }
        state.undoSnapshot = [...state.expenses];
        state.expenses = valid;
        saveExpenses();
        renderAll();
        showToast(`Restored ${valid.length} entries.`, true);
      } catch {
        showToast("Could not read JSON backup file.", false);
      } finally {
        els.importJsonInput.value = "";
        closeDropdown();
      }
    };
    reader.readAsText(file);
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function loadSampleData() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const samples = [
      { offset: 0, item: "Pour-over coffee", cents: 420, method: "card", kind: "own" },
      { offset: 0, item: "Bakery sourdough loaf", cents: 580, method: "cash", kind: "own" },
      { offset: 0, item: "Friend's train ticket (split)", cents: 2400, method: "card", kind: "receive" },
      { offset: -1, item: "Shared pizza (Alex paid)", cents: 1350, method: "cash", kind: "give" },
      { offset: -1, item: "Rewe weekly groceries", cents: 3840, method: "card", kind: "own" },
      { offset: -2, item: "Metro transit pass", cents: 1850, method: "card", kind: "own" },
      { offset: -3, item: "Lunch falafel bowl", cents: 1150, method: "cash", kind: "own" },
      { offset: -4, item: "Apotheke essentials", cents: 1490, method: "card", kind: "own" },
      { offset: -5, item: "Farmers market produce", cents: 1900, method: "cash", kind: "own" },
      { offset: -7, item: "Cloud storage renewal", cents: 999, method: "card", kind: "own" },
      { offset: -9, item: "Dinner with friends", cents: 3240, method: "card", kind: "own" },
      { offset: -11, item: "Hardware store hooks", cents: 875, method: "cash", kind: "own" },
      { offset: -14, item: "Coffee beans (250g)", cents: 1450, method: "card", kind: "own" },
      { offset: -18, item: "Bookshop paperback", cents: 1695, method: "card", kind: "own" },
    ];

    state.undoSnapshot = [...state.expenses];
    const generated = samples.map((s, idx) => ({
      id: generateId(),
      item: s.item,
      priceCents: s.cents,
      date: toLocalDateStr(addDays(today, s.offset)),
      method: s.method,
      kind: s.kind,
      settled: false,
      createdAt: Date.now() - idx * 1000,
    }));

    state.expenses = [...state.expenses, ...generated];
    state.weekStart = getWeekStart(today);
    state.monthDate = new Date(today.getFullYear(), today.getMonth(), 1);

    saveExpenses();
    renderAll();
    closeDropdown();
    showToast("Sample EUR expenses added.", true);
  }

  function clearAllExpenses() {
    closeDropdown();
    if (state.expenses.length === 0) {
      showToast("Ledger is already empty.", false);
      return;
    }
    state.undoSnapshot = [...state.expenses];
    state.expenses = [];
    resetForm();
    saveExpenses();
    renderAll();
    showToast("All expenses cleared.", true);
  }

  function closeDropdown() {
    els.backupDropdown.hidden = true;
    els.backupBtn.setAttribute("aria-expanded", "false");
  }

  function openStorageModal() {
    updateStorageUI();
    els.storageModal.hidden = false;
    els.closeStorageModalBtn.focus();
  }

  function closeStorageModal() {
    els.storageModal.hidden = true;
  }

  /* -------------------- Event Wiring -------------------- */

  function bindEvents() {
    els.themeToggleBtn.addEventListener("click", () => {
      state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
      applyTheme();
      saveSettings();
    });

    els.fxRateInput.addEventListener("input", () => {
      const val = Number(els.fxRateInput.value);
      if (Number.isFinite(val) && val > 0) {
        state.settings.eurToInr = val;
        state.settings.fxCustom = true;
        saveSettings();
        updatePriceInrPreview();
        renderAll();
      }
    });

    els.fxRateInput.addEventListener("blur", () => {
      els.fxRateInput.value = Number(state.settings.eurToInr || 100).toFixed(2);
    });

    els.refreshFxBtn.addEventListener("click", () => fetchLiveFxRate(true));
    els.priceInput.addEventListener("input", updatePriceInrPreview);

    for (const btn of els.methodButtons) {
      btn.addEventListener("click", () => setPaymentMethod(btn.dataset.method));
    }

    for (const btn of els.kindButtons) {
      btn.addEventListener("click", () => setExpenseKind(btn.dataset.kind));
    }

    function toggleKindQuickFilter(kind) {
      state.filters.kind = state.filters.kind === kind ? "all" : kind;
      els.kindFilterSelect.value = state.filters.kind;
      if (state.filters.kind !== "all") {
        state.filters.scope = "all";
        els.scopeSelect.value = "all";
        document.getElementById("ledgerHeading").scrollIntoView({ behavior: "smooth", block: "start" });
      }
      renderPendingSummaries();
      renderLedger();
    }

    els.filterReceiveBtn.addEventListener("click", () => toggleKindQuickFilter("receive"));
    els.filterGiveBtn.addEventListener("click", () => toggleKindQuickFilter("give"));

    els.expenseForm.addEventListener("submit", handleFormSubmit);
    els.cancelEditBtn.addEventListener("click", resetForm);

    els.prevWeekBtn.addEventListener("click", () => {
      state.weekStart = addDays(state.weekStart, -7);
      renderAll();
    });
    els.nextWeekBtn.addEventListener("click", () => {
      state.weekStart = addDays(state.weekStart, 7);
      renderAll();
    });
    els.resetWeekBtn.addEventListener("click", () => {
      state.weekStart = getWeekStart(new Date());
      renderAll();
    });

    els.prevMonthBtn.addEventListener("click", () => {
      state.monthDate = new Date(state.monthDate.getFullYear(), state.monthDate.getMonth() - 1, 1);
      renderAll();
    });
    els.nextMonthBtn.addEventListener("click", () => {
      state.monthDate = new Date(state.monthDate.getFullYear(), state.monthDate.getMonth() + 1, 1);
      renderAll();
    });
    els.resetMonthBtn.addEventListener("click", () => {
      const now = new Date();
      state.monthDate = new Date(now.getFullYear(), now.getMonth(), 1);
      renderAll();
    });

    for (const tab of els.viewTabs) {
      tab.addEventListener("click", () => {
        const view = tab.dataset.view;
        if (view !== "weekly" && view !== "monthly") return;
        state.activeView = view;
        for (const t of els.viewTabs) {
          const active = t.dataset.view === view;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", active ? "true" : "false");
        }
        renderSummaries();
        renderAnalytics();
      });
    }

    els.searchInput.addEventListener("input", (e) => {
      state.filters.search = e.target.value;
      renderLedger();
    });

    for (const pill of els.methodFilterButtons) {
      pill.addEventListener("click", () => {
        state.filters.method = pill.dataset.methodFilter;
        for (const p of els.methodFilterButtons) {
          p.classList.toggle("is-active", p === pill);
        }
        renderLedger();
      });
    }

    els.kindFilterSelect.addEventListener("change", (e) => {
      state.filters.kind = e.target.value;
      renderPendingSummaries();
      renderLedger();
    });

    els.scopeSelect.addEventListener("change", (e) => {
      state.filters.scope = e.target.value;
      renderLedger();
    });

    els.sortSelect.addEventListener("change", (e) => {
      state.filters.sort = e.target.value;
      renderLedger();
    });

    els.exportCsvBtn.addEventListener("click", exportCsv);
    els.exportJsonBtn.addEventListener("click", exportJson);
    els.importJsonInput.addEventListener("change", (e) => importJson(e.target.files[0]));
    els.loadSampleBtn.addEventListener("click", loadSampleData);
    els.emptySampleBtn.addEventListener("click", loadSampleData);
    els.clearAllBtn.addEventListener("click", clearAllExpenses);

    els.backupBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = els.backupDropdown.hidden;
      els.backupDropdown.hidden = !willOpen;
      els.backupBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });

    els.storageModalBtn.addEventListener("click", openStorageModal);
    els.footerStorageLink.addEventListener("click", openStorageModal);
    els.closeStorageModalBtn.addEventListener("click", closeStorageModal);
    els.storageModal.addEventListener("click", (e) => {
      if (e.target === els.storageModal) closeStorageModal();
    });

    els.linkFileBtn.addEventListener("click", linkSaveFile);
    els.openFileBtn.addEventListener("click", openAndLinkFile);
    els.unlinkFileBtn.addEventListener("click", unlinkSaveFile);

    els.gistConfigForm.addEventListener("submit", syncGistConnect);
    els.pullGistBtn.addEventListener("click", () => syncGistPull(false, false));
    els.pushGistBtn.addEventListener("click", () => syncGistPush(false));
    els.disconnectGistBtn.addEventListener("click", disconnectGist);

    document.addEventListener("click", (e) => {
      if (!els.backupDropdown.hidden && !e.target.closest(".data-menu")) {
        closeDropdown();
      }
      if (!els.chartTooltip.hidden && !e.target.closest(".chart-stage")) {
        hideChartTooltip();
      }
    });

    if (typeof ResizeObserver === "function") {
      let resizeRaf = 0;
      const ro = new ResizeObserver(() => {
        cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => renderAnalytics());
      });
      ro.observe(els.chartStage);
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!els.storageModal.hidden) closeStorageModal();
        if (!els.backupDropdown.hidden) closeDropdown();
        if (state.editingId) resetForm();
      }
    });

    els.toastUndoBtn.addEventListener("click", handleUndo);
  }

  /* -------------------- Init -------------------- */

  function init() {
    loadLocalStorageSync();
    applyTheme();
    applyFxUI();

    const today = new Date();
    els.dateInput.value = toLocalDateStr(today);
    els.todayLabel.textContent = today.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });

    bindEvents();
    renderAll();
    hydrateFromIdb();

    // Fetch latest ECB EUR -> INR rate once if not manually customized and stale (>12h)
    const staleMs = 12 * 60 * 60 * 1000;
    const isStale =
      !state.settings.fxUpdatedAt ||
      Date.now() - new Date(state.settings.fxUpdatedAt).getTime() > staleMs;
    if (!state.settings.fxCustom && isStale) {
      fetchLiveFxRate(false);
    }
  }

  init();
})();
