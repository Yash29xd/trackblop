(() => {
  "use strict";

  const STORAGE_KEYS = {
    expenses: "trackblop.expenses.v1",
    settings: "trackblop.settings.v1",
    shortcuts: "trackblop.shortcuts.v1",
    recurring: "trackblop.recurring.v1",
    fxHistory: "trackblop.fxHistory.v1",
  };

  const CATEGORIES = {
    food: "Food & Coffee",
    groceries: "Groceries",
    transit: "Transit",
    bills: "Bills & Utilities",
    shopping: "Shopping",
    health: "Health",
    entertainment: "Entertainment",
    other: "Other",
  };

  const CATEGORY_KEYWORDS = [
    ["transit", /\b(bus|metro|tram|train|uber|bolt|taxi|cab|flight|ticket|pass|fuel|petrol|parking)\b/i],
    ["groceries", /\b(rewe|aldi|lidl|edeka|penny|kaufland|grocery|groceries|supermarket|produce|milk|bread|market)\b/i],
    ["food", /\b(coffee|cafe|tea|bakery|lunch|dinner|breakfast|pizza|burger|falafel|restaurant|snack|beer|drink|boba)\b/i],
    ["bills", /\b(rent|electricity|water|gas|internet|wifi|phone|mobile|subscription|icloud|spotify|netflix|cloud|utility|insurance)\b/i],
    ["health", /\b(apotheke|pharmacy|doctor|dentist|medicine|gym|fitness|clinic|vitamin)\b/i],
    ["entertainment", /\b(movie|cinema|concert|game|steam|museum|book|bookshop|theater)\b/i],
    ["shopping", /\b(amazon|ikea|clothes|shoes|shirt|hardware|store|bag|electronics|gift)\b/i],
  ];

  const IDB_NAME = "trackblop_db";
  const IDB_STORE = "kv";
  const GIST_FILENAME = "trackblop-expenses.json";

  const state = {
    expenses: [],
    shortcuts: [],
    recurring: [],
    fxHistory: {
      businessRates: {},
      resolvedDates: {},
      latestDate: null,
    },
    settings: {
      theme: "light",
      eurToInr: 100.0,
      fxCustom: false,
      fxUpdatedAt: null,
      weeklyBudgetCents: 0,
      monthlyBudgetCents: 0,
      gistToken: "",
      gistId: "",
      gistLastSync: null,
    },
    selectedMethod: "card",
    selectedKind: "own", // "own" | "receive" | "give"
    categoryTouched: false,
    activeView: "weekly", // "weekly" | "monthly"
    breakdownMode: "time", // "time" | "category"
    weekStart: getWeekStart(new Date()),
    monthDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    filters: {
      search: "",
      method: "all", // "all" | "card" | "cash"
      category: "all", // "all" | category key
      kind: "all", // "all" | "pending" | "receive" | "give" | "own"
      scope: "all", // "all" | "week" | "month"
      day: "", // "" | "YYYY-MM-DD"
      person: "", // "" | normalized lowercase person name
      sort: "date-desc",
    },
    editingId: null,
    isEditingShortcuts: false,
    shortcutModalMethod: "card",
    shortcutModalKind: "own",
    deferredInstallPrompt: null,
    fxFetchPromise: null,
    fxFailedDates: new Set(),
    undoSnapshot: null,
    toastTimer: null,
    toastPaused: false,
    toastCanUndo: false,
    lastFocusedBeforeModal: null,
    fileHandle: null,
    gistSyncTimer: null,
  };

  const els = {
    appShell: document.getElementById("appShell"),
    todayLabel: document.getElementById("todayLabel"),
    fxPill: document.getElementById("fxPill"),
    fxRateInput: document.getElementById("fxRateInput"),
    refreshFxBtn: document.getElementById("refreshFxBtn"),
    recurringModalBtn: document.getElementById("recurringModalBtn"),
    recurringCountPill: document.getElementById("recurringCountPill"),
    installAppBtn: document.getElementById("installAppBtn"),
    storageModalBtn: document.getElementById("storageModalBtn"),
    storageDot: document.getElementById("storageDot"),
    storageBadgeText: document.getElementById("storageBadgeText"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),

    exportCsvBtn: document.getElementById("exportCsvBtn"),
    backupBtn: document.getElementById("backupBtn"),
    backupDropdown: document.getElementById("backupDropdown"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),
    importJsonBtn: document.getElementById("importJsonBtn"),
    importJsonInput: document.getElementById("importJsonInput"),
    loadSampleBtn: document.getElementById("loadSampleBtn"),
    clearAllBtn: document.getElementById("clearAllBtn"),

    shortcutsHint: document.getElementById("shortcutsHint"),
    shortcutsList: document.getElementById("shortcutsList"),
    manageShortcutsBtn: document.getElementById("manageShortcutsBtn"),
    addShortcutBtn: document.getElementById("addShortcutBtn"),

    shortcutModal: document.getElementById("shortcutModal"),
    shortcutModalTitle: document.getElementById("shortcutModalTitle"),
    closeShortcutModalBtn: document.getElementById("closeShortcutModalBtn"),
    shortcutForm: document.getElementById("shortcutForm"),
    shortcutEditId: document.getElementById("shortcutEditId"),
    shortcutItemInput: document.getElementById("shortcutItemInput"),
    shortcutPriceInput: document.getElementById("shortcutPriceInput"),
    shortcutCategorySelect: document.getElementById("shortcutCategorySelect"),
    shortcutMethodButtons: Array.from(document.querySelectorAll("[data-shortcut-method]")),
    shortcutKindButtons: Array.from(document.querySelectorAll("[data-shortcut-kind]")),
    shortcutPersonField: document.getElementById("shortcutPersonField"),
    shortcutPersonInput: document.getElementById("shortcutPersonInput"),
    shortcutUnavoidableInput: document.getElementById("shortcutUnavoidableInput"),
    shortcutFormError: document.getElementById("shortcutFormError"),
    deleteShortcutBtn: document.getElementById("deleteShortcutBtn"),
    cancelShortcutBtn: document.getElementById("cancelShortcutBtn"),
    saveShortcutBtn: document.getElementById("saveShortcutBtn"),

    recurringModal: document.getElementById("recurringModal"),
    closeRecurringModalBtn: document.getElementById("closeRecurringModalBtn"),
    recurringForm: document.getElementById("recurringForm"),
    recurringEditId: document.getElementById("recurringEditId"),
    recurringItemInput: document.getElementById("recurringItemInput"),
    recurringPriceInput: document.getElementById("recurringPriceInput"),
    recurringCategorySelect: document.getElementById("recurringCategorySelect"),
    recurringMethodSelect: document.getElementById("recurringMethodSelect"),
    recurringFreqSelect: document.getElementById("recurringFreqSelect"),
    recurringDayMonthField: document.getElementById("recurringDayMonthField"),
    recurringDayMonthInput: document.getElementById("recurringDayMonthInput"),
    recurringDayWeekField: document.getElementById("recurringDayWeekField"),
    recurringDayWeekSelect: document.getElementById("recurringDayWeekSelect"),
    recurringUnavoidableInput: document.getElementById("recurringUnavoidableInput"),
    recurringFormError: document.getElementById("recurringFormError"),
    saveRecurringBtn: document.getElementById("saveRecurringBtn"),
    cancelRecurringEditBtn: document.getElementById("cancelRecurringEditBtn"),
    recurringEmpty: document.getElementById("recurringEmpty"),
    recurringList: document.getElementById("recurringList"),

    expenseForm: document.getElementById("expenseForm"),
    editingId: document.getElementById("editingId"),
    formModeHint: document.getElementById("formModeHint"),
    itemInput: document.getElementById("itemInput"),
    priceInput: document.getElementById("priceInput"),
    priceInrPreview: document.getElementById("priceInrPreview"),
    dateInput: document.getElementById("dateInput"),
    categorySelect: document.getElementById("categorySelect"),
    methodButtons: Array.from(document.querySelectorAll("[data-method]")),
    kindButtons: Array.from(document.querySelectorAll("[data-kind]")),
    personField: document.getElementById("personField"),
    personInput: document.getElementById("personInput"),
    personSuggestions: document.getElementById("personSuggestions"),
    unavoidableInput: document.getElementById("unavoidableInput"),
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
    unavoidablePeriodLabel: document.getElementById("unavoidablePeriodLabel"),
    unavoidableValue: document.getElementById("unavoidableValue"),
    unavoidableInr: document.getElementById("unavoidableInr"),
    unavoidableCount: document.getElementById("unavoidableCount"),
    filterUnavoidableBtn: document.getElementById("filterUnavoidableBtn"),
    personBalancesCard: document.getElementById("personBalancesCard"),
    personBalancesList: document.getElementById("personBalancesList"),

    weeklyRangeLabel: document.getElementById("weeklyRangeLabel"),
    weeklyTotalValue: document.getElementById("weeklyTotalValue"),
    weeklyInrValue: document.getElementById("weeklyInrValue"),
    weeklyDeltaLabel: document.getElementById("weeklyDeltaLabel"),
    weeklyCountLabel: document.getElementById("weeklyCountLabel"),
    weeklyBudgetNote: document.getElementById("weeklyBudgetNote"),
    weeklyBudgetBtn: document.getElementById("weeklyBudgetBtn"),
    weeklyBudgetTrack: document.getElementById("weeklyBudgetTrack"),
    weeklyBudgetFill: document.getElementById("weeklyBudgetFill"),
    weeklyBudgetForm: document.getElementById("weeklyBudgetForm"),
    weeklyBudgetInput: document.getElementById("weeklyBudgetInput"),
    weeklyBudgetClearBtn: document.getElementById("weeklyBudgetClearBtn"),
    prevWeekBtn: document.getElementById("prevWeekBtn"),
    resetWeekBtn: document.getElementById("resetWeekBtn"),
    nextWeekBtn: document.getElementById("nextWeekBtn"),

    monthlyRangeLabel: document.getElementById("monthlyRangeLabel"),
    monthlyTotalValue: document.getElementById("monthlyTotalValue"),
    monthlyInrValue: document.getElementById("monthlyInrValue"),
    monthlyDeltaLabel: document.getElementById("monthlyDeltaLabel"),
    monthlyCountLabel: document.getElementById("monthlyCountLabel"),
    monthlyBudgetNote: document.getElementById("monthlyBudgetNote"),
    monthlyBudgetBtn: document.getElementById("monthlyBudgetBtn"),
    monthlyBudgetTrack: document.getElementById("monthlyBudgetTrack"),
    monthlyBudgetFill: document.getElementById("monthlyBudgetFill"),
    monthlyBudgetForm: document.getElementById("monthlyBudgetForm"),
    monthlyBudgetInput: document.getElementById("monthlyBudgetInput"),
    monthlyBudgetClearBtn: document.getElementById("monthlyBudgetClearBtn"),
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
    viewTabs: Array.from(document.querySelectorAll("[data-view]")),
    breakdownTabs: Array.from(document.querySelectorAll("[data-breakdown-mode]")),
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
    ledgerFilteredTotal: document.getElementById("ledgerFilteredTotal"),
    dayFilterPill: document.getElementById("dayFilterPill"),
    personFilterPill: document.getElementById("personFilterPill"),
    searchInput: document.getElementById("searchInput"),
    methodFilterButtons: Array.from(document.querySelectorAll("[data-method-filter]")),
    categoryFilterSelect: document.getElementById("categoryFilterSelect"),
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

    confirmModal: document.getElementById("confirmModal"),
    confirmModalCopy: document.getElementById("confirmModalCopy"),
    closeConfirmModalBtn: document.getElementById("closeConfirmModalBtn"),
    cancelConfirmBtn: document.getElementById("cancelConfirmBtn"),
    acceptConfirmBtn: document.getElementById("acceptConfirmBtn"),

    toast: document.getElementById("toast"),
    toastMessage: document.getElementById("toastMessage"),
    toastUndoBtn: document.getElementById("toastUndoBtn"),
    toastCloseBtn: document.getElementById("toastCloseBtn"),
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

  function getRateInfoForDate(dateStr) {
    const fallbackRate = state.settings.eurToInr > 0 ? state.settings.eurToInr : 100;
    if (state.settings.fxCustom) {
      return { rate: fallbackRate, rateDate: null, isCustom: true };
    }

    if (dateStr) {
      const resolved = state.fxHistory.resolvedDates[dateStr];
      if (resolved && Number.isFinite(resolved.rate) && resolved.rate > 0) {
        return { rate: resolved.rate, rateDate: resolved.rateDate || dateStr, isCustom: false };
      }

      const bDate = findNearestBusinessDate(dateStr);
      if (bDate) {
        return { rate: state.fxHistory.businessRates[bDate], rateDate: bDate, isCustom: false };
      }
    }

    return { rate: fallbackRate, rateDate: state.fxHistory.latestDate || null, isCustom: false };
  }

  function findNearestBusinessDate(dateStr) {
    const keys = Object.keys(state.fxHistory.businessRates).sort();
    let match = null;
    for (let i = keys.length - 1; i >= 0; i--) {
      if (keys[i] <= dateStr) {
        match = keys[i];
        break;
      }
    }
    return match;
  }

  function eurCentsToInr(cents, dateStr = null) {
    const { rate } = getRateInfoForDate(dateStr);
    return (cents / 100) * rate;
  }

  function formatInrAmount(inrAmount, withApprox = true) {
    const inr = Number.isFinite(inrAmount) ? inrAmount : 0;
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

  function formatInrForDate(eurCents, dateStr, withApprox = true) {
    return formatInrAmount(eurCentsToInr(eurCents, dateStr), withApprox);
  }

  function formatRateTooltip(dateStr) {
    const info = getRateInfoForDate(dateStr);
    if (info.isCustom) {
      return `Custom fixed rate: 1 € = ₹${info.rate.toFixed(2)}`;
    }
    if (info.rateDate) {
      if (info.rateDate === dateStr) {
        return `ECB rate on ${formatFullDate(dateStr)}: 1 € = ₹${info.rate.toFixed(2)}`;
      }
      return `ECB rate for ${formatFullDate(dateStr)} (from ${formatFullDate(info.rateDate)}): 1 € = ₹${info.rate.toFixed(2)}`;
    }
    return `Current rate: 1 € = ₹${info.rate.toFixed(2)}`;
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

  /* -------------------- FX Rate (EUR -> INR, Historical per Date) -------------------- */

  function applyFxUI() {
    els.fxRateInput.value = Number(state.settings.eurToInr || 100).toFixed(2);
    els.fxPill.classList.toggle("is-custom", Boolean(state.settings.fxCustom));
    updatePriceInrPreview();
  }

  function updatePriceInrPreview() {
    const raw = parseFloat(els.priceInput.value);
    const cents = Number.isFinite(raw) && raw > 0 ? Math.round(raw * 100) : 0;
    const dateStr = els.dateInput.value || toLocalDateStr(new Date());
    const info = getRateInfoForDate(dateStr);
    els.priceInrPreview.textContent = `${formatInrForDate(cents, dateStr, true)} (@${info.rate.toFixed(2)})`;
    els.priceInrPreview.title = formatRateTooltip(dateStr);
  }

  function isFxStale(maxAgeMs) {
    if (!state.settings.fxUpdatedAt) return true;
    const ts = new Date(state.settings.fxUpdatedAt).getTime();
    return !Number.isFinite(ts) || Date.now() - ts > maxAgeMs;
  }

  function needsFxFetchForDate(dateStr, forceRefresh = false) {
    if (!dateStr || !parseLocalDate(dateStr)) return false;
    if (state.fxFailedDates.has(dateStr) && !forceRefresh) return false;
    if (forceRefresh) return true;

    const resolved = state.fxHistory.resolvedDates[dateStr];
    if (!resolved || !Number.isFinite(resolved.rate) || resolved.rate <= 0) return true;

    if (state.fxHistory.latestDate && dateStr > state.fxHistory.latestDate) {
      return isFxStale(6 * 60 * 60 * 1000);
    }

    if (resolved.rateDate && resolved.rateDate < dateStr) {
      const today = new Date();
      const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const d = parseLocalDate(dateStr);
      const diffDays = (todayMidnight - d) / 86400000;
      if (diffDays <= 3) {
        return isFxStale(6 * 60 * 60 * 1000);
      }
    }

    return false;
  }

  function saveFxHistory() {
    try {
      localStorage.setItem(STORAGE_KEYS.fxHistory, JSON.stringify(state.fxHistory));
    } catch {
      // Ignore quota errors on FX cache
    }
    idbSet(STORAGE_KEYS.fxHistory, state.fxHistory);
  }

  async function syncMissingFxRates(extraDates = [], forceRefresh = false, showFeedback = false) {
    if (state.settings.fxCustom && !forceRefresh) return;
    if (forceRefresh) {
      state.fxFailedDates.clear();
    }

    const todayStr = toLocalDateStr(new Date());
    const dateSet = new Set([todayStr]);
    if (els.dateInput.value && parseLocalDate(els.dateInput.value)) {
      dateSet.add(els.dateInput.value);
    }
    for (const exp of state.expenses) {
      if (exp.date && parseLocalDate(exp.date)) dateSet.add(exp.date);
    }
    for (const d of extraDates) {
      if (d && parseLocalDate(d)) dateSet.add(d);
    }

    const allDates = Array.from(dateSet);
    const neededDates = allDates.filter((d) => needsFxFetchForDate(d, forceRefresh));
    const needLatest = forceRefresh || !state.fxHistory.latestDate || isFxStale(12 * 60 * 60 * 1000);

    if (neededDates.length === 0 && !needLatest) return;

    if (state.fxFetchPromise) {
      await state.fxFetchPromise;
      const stillNeeded = allDates.some((d) => needsFxFetchForDate(d, false));
      if (!stillNeeded && !forceRefresh) return;
    }

    els.refreshFxBtn.classList.add("is-spinning");

    const run = async () => {
      const latestRes = await fetch("https://api.frankfurter.dev/v1/latest?base=EUR&symbols=INR");
      if (!latestRes.ok) throw new Error(`HTTP ${latestRes.status}`);
      const latestData = await latestRes.json();
      const latestRate = latestData && latestData.rates && Number(latestData.rates.INR);
      const latestDate = latestData && typeof latestData.date === "string" ? latestData.date : todayStr;
      if (!Number.isFinite(latestRate) || latestRate <= 0) {
        throw new Error("Invalid FX rate payload");
      }

      state.fxHistory.latestDate = latestDate;
      state.fxHistory.businessRates[latestDate] = latestRate;
      state.settings.eurToInr = Math.round(latestRate * 100) / 100;
      state.settings.fxCustom = false;
      state.settings.fxUpdatedAt = new Date().toISOString();

      const historicalNeeded = neededDates.filter((d) => d < latestDate);
      if (historicalNeeded.length > 0) {
        historicalNeeded.sort();
        const minDate = historicalNeeded[0];
        const maxDate = historicalNeeded[historicalNeeded.length - 1];
        const minParsed = parseLocalDate(minDate);
        const startCandidate = toLocalDateStr(addDays(minParsed, -7));
        const startDate = startCandidate < "1999-01-04" ? "1999-01-04" : startCandidate;
        const endDate = maxDate < "1999-01-04" ? "1999-01-04" : maxDate;

        try {
          const histRes = await fetch(
            `https://api.frankfurter.dev/v1/${startDate}..${endDate}?base=EUR&symbols=INR`
          );
          if (histRes.ok) {
            const histData = await histRes.json();
            if (histData && histData.rates && typeof histData.rates === "object") {
              for (const [bDate, rateObj] of Object.entries(histData.rates)) {
                const r = rateObj && Number(rateObj.INR);
                if (Number.isFinite(r) && r > 0) {
                  state.fxHistory.businessRates[bDate] = r;
                }
              }
            }
          }
        } catch {
          // Keep latest rate and any previously cached business rates if range request fails
        }
      }

      for (const d of allDates) {
        if (d >= latestDate) {
          state.fxHistory.resolvedDates[d] = { rate: latestRate, rateDate: latestDate };
        } else {
          const bDate = findNearestBusinessDate(d);
          if (bDate) {
            state.fxHistory.resolvedDates[d] = {
              rate: state.fxHistory.businessRates[bDate],
              rateDate: bDate,
            };
          } else {
            state.fxFailedDates.add(d);
          }
        }
      }

      saveFxHistory();
      saveSettings();
      applyFxUI();
      renderAll();

      if (showFeedback) {
        showToast(`Updated ECB rates (latest: 1 € = ₹${state.settings.eurToInr.toFixed(2)})`, false);
      }
    };

    state.fxFetchPromise = run()
      .catch(() => {
        if (showFeedback) {
          showToast("Could not fetch live rates; keeping current EUR/INR rate.", false);
        }
      })
      .finally(() => {
        state.fxFetchPromise = null;
        els.refreshFxBtn.classList.remove("is-spinning");
      });

    await state.fxFetchPromise;
  }

  async function fetchLiveFxRate(showFeedback = false) {
    await syncMissingFxRates([], true, showFeedback);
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

  function normalizeCategory(cat) {
    return typeof cat === "string" && Object.prototype.hasOwnProperty.call(CATEGORIES, cat)
      ? cat
      : "other";
  }

  function getCategoryLabel(cat) {
    return CATEGORIES[normalizeCategory(cat)];
  }

  function guessCategory(itemText) {
    const text = String(itemText || "").trim();
    if (!text) return "other";
    for (const [cat, regex] of CATEGORY_KEYWORDS) {
      if (regex.test(text)) return cat;
    }
    return "other";
  }

  function getExpenseCategory(exp) {
    return normalizeCategory(exp && exp.category);
  }

  function getExpensePerson(exp) {
    if (!exp || typeof exp.person !== "string") return "";
    return exp.person.trim();
  }

  function isValidShortcutRecord(rec) {
    return (
      rec &&
      typeof rec === "object" &&
      typeof rec.id === "string" &&
      typeof rec.item === "string" &&
      rec.item.trim().length > 0 &&
      Number.isInteger(rec.priceCents) &&
      rec.priceCents > 0 &&
      (rec.method === "card" || rec.method === "cash")
    );
  }

  function isValidRecurringRecord(rec) {
    return (
      rec &&
      typeof rec === "object" &&
      typeof rec.id === "string" &&
      typeof rec.item === "string" &&
      rec.item.trim().length > 0 &&
      Number.isInteger(rec.priceCents) &&
      rec.priceCents > 0 &&
      (rec.method === "card" || rec.method === "cash") &&
      (rec.frequency === "monthly" || rec.frequency === "weekly") &&
      typeof rec.startDate === "string" &&
      Boolean(parseLocalDate(rec.startDate))
    );
  }

  function normalizeFxHistory(raw) {
    const out = { businessRates: {}, resolvedDates: {}, latestDate: null };
    if (!raw || typeof raw !== "object") return out;
    if (typeof raw.latestDate === "string" && parseLocalDate(raw.latestDate)) {
      out.latestDate = raw.latestDate;
    }
    if (raw.businessRates && typeof raw.businessRates === "object") {
      for (const [k, v] of Object.entries(raw.businessRates)) {
        const num = Number(v);
        if (parseLocalDate(k) && Number.isFinite(num) && num > 0) {
          out.businessRates[k] = num;
        }
      }
    }
    if (raw.resolvedDates && typeof raw.resolvedDates === "object") {
      for (const [k, v] of Object.entries(raw.resolvedDates)) {
        if (parseLocalDate(k) && v && typeof v === "object") {
          const num = Number(v.rate);
          if (Number.isFinite(num) && num > 0) {
            out.resolvedDates[k] = {
              rate: num,
              rateDate: typeof v.rateDate === "string" ? v.rateDate : null,
            };
          }
        }
      }
    }
    return out;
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
          if (Number.isInteger(parsed.weeklyBudgetCents) && parsed.weeklyBudgetCents > 0) {
            state.settings.weeklyBudgetCents = parsed.weeklyBudgetCents;
          }
          if (Number.isInteger(parsed.monthlyBudgetCents) && parsed.monthlyBudgetCents > 0) {
            state.settings.monthlyBudgetCents = parsed.monthlyBudgetCents;
          }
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

      const rawShortcuts = localStorage.getItem(STORAGE_KEYS.shortcuts);
      if (rawShortcuts) {
        const parsed = JSON.parse(rawShortcuts);
        if (Array.isArray(parsed)) {
          state.shortcuts = parsed.filter(isValidShortcutRecord);
        }
      }

      const rawRecurring = localStorage.getItem(STORAGE_KEYS.recurring);
      if (rawRecurring) {
        const parsed = JSON.parse(rawRecurring);
        if (Array.isArray(parsed)) {
          state.recurring = parsed.filter(isValidRecurringRecord);
        }
      }

      const rawFx = localStorage.getItem(STORAGE_KEYS.fxHistory);
      if (rawFx) {
        state.fxHistory = normalizeFxHistory(JSON.parse(rawFx));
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

    let hydrated = false;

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
        hydrated = true;
      }
    }

    if (state.shortcuts.length === 0) {
      const idbShortcuts = await idbGet(STORAGE_KEYS.shortcuts);
      if (Array.isArray(idbShortcuts) && idbShortcuts.length > 0) {
        state.shortcuts = idbShortcuts.filter(isValidShortcutRecord);
        try {
          localStorage.setItem(STORAGE_KEYS.shortcuts, JSON.stringify(state.shortcuts));
        } catch {
          // Ignore
        }
        renderShortcuts();
      }
    }

    if (state.recurring.length === 0) {
      const idbRecurring = await idbGet(STORAGE_KEYS.recurring);
      if (Array.isArray(idbRecurring) && idbRecurring.length > 0) {
        state.recurring = idbRecurring.filter(isValidRecurringRecord);
        try {
          localStorage.setItem(STORAGE_KEYS.recurring, JSON.stringify(state.recurring));
        } catch {
          // Ignore
        }
        renderRecurringList();
      }
    }

    if (Object.keys(state.fxHistory.businessRates).length === 0) {
      const idbFx = await idbGet(STORAGE_KEYS.fxHistory);
      if (idbFx && typeof idbFx === "object") {
        state.fxHistory = normalizeFxHistory(idbFx);
        try {
          localStorage.setItem(STORAGE_KEYS.fxHistory, JSON.stringify(state.fxHistory));
        } catch {
          // Ignore
        }
        hydrated = true;
      }
    }

    if (hydrated) {
      applyFxUI();
      renderAll();
    }

    // Restore linked FileSystemFileHandle if previously authorized
    const savedHandle = await idbGet("fileHandle");
    if (savedHandle) {
      state.fileHandle = savedHandle;
    }

    updateStorageUI();

    // If GitHub Gist sync is configured, pull latest on startup
    if (state.settings.gistToken && state.settings.gistId) {
      await syncGistPull(true);
    }

    processDueRecurringExpenses(true);
    syncMissingFxRates([], false, false);
  }

  function buildBackupPayload() {
    return {
      app: "TrackBlop",
      version: 4,
      currency: "EUR",
      eurToInr: state.settings.eurToInr,
      weeklyBudgetCents: state.settings.weeklyBudgetCents || 0,
      monthlyBudgetCents: state.settings.monthlyBudgetCents || 0,
      exportedAt: new Date().toISOString(),
      expenses: state.expenses,
      shortcuts: state.shortcuts,
      recurring: state.recurring,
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

  function saveShortcuts() {
    try {
      localStorage.setItem(STORAGE_KEYS.shortcuts, JSON.stringify(state.shortcuts));
    } catch {
      // Ignore
    }
    idbSet(STORAGE_KEYS.shortcuts, state.shortcuts);
    writeToLinkedFile();
    scheduleGistPush();
  }

  function saveRecurring() {
    try {
      localStorage.setItem(STORAGE_KEYS.recurring, JSON.stringify(state.recurring));
    } catch {
      // Ignore
    }
    idbSet(STORAGE_KEYS.recurring, state.recurring);
    writeToLinkedFile();
    scheduleGistPush();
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
      state.undoSnapshot = {
        type: "expenses",
        expenses: [...state.expenses],
        shortcuts: [...state.shortcuts],
      };
      state.expenses = valid;
      if (parsed && Array.isArray(parsed.shortcuts)) {
        state.shortcuts = parsed.shortcuts.filter(isValidShortcutRecord);
        saveShortcuts();
        renderShortcuts();
      }
      if (parsed && Array.isArray(parsed.recurring)) {
        state.recurring = parsed.recurring.filter(isValidRecurringRecord);
        saveRecurring();
        renderRecurringList();
      }
      if (parsed && typeof parsed === "object") {
        if (Number.isInteger(parsed.weeklyBudgetCents) && parsed.weeklyBudgetCents >= 0) {
          state.settings.weeklyBudgetCents = parsed.weeklyBudgetCents;
        }
        if (Number.isInteger(parsed.monthlyBudgetCents) && parsed.monthlyBudgetCents >= 0) {
          state.settings.monthlyBudgetCents = parsed.monthlyBudgetCents;
        }
        saveSettings();
      }
      state.fileHandle = handle;
      await idbSet("fileHandle", handle);
      saveExpenses();
      renderAll();
      syncMissingFxRates([], false, false);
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

  function mergeById(localList, remoteList, validator) {
    const map = new Map();
    for (const item of remoteList) {
      if (validator(item)) map.set(item.id, item);
    }
    for (const item of localList) {
      if (validator(item)) map.set(item.id, item);
    }
    return Array.from(map.values());
  }

  function scheduleGistPush() {
    if (!state.settings.gistToken || !state.settings.gistId) return;
    clearTimeout(state.gistSyncTimer);
    setStorageIndicator("syncing", "Syncing…");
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

    setStorageIndicator("syncing", "Connecting…");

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
    setStorageIndicator("syncing", "Syncing…");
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
            ? mergeById(state.expenses, validRemote, isValidExpenseRecord)
            : validRemote;
          try {
            localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(state.expenses));
          } catch {
            // Ignore
          }
          idbSet(STORAGE_KEYS.expenses, state.expenses);
          if (parsed && Array.isArray(parsed.shortcuts)) {
            const validShortcuts = parsed.shortcuts.filter(isValidShortcutRecord);
            state.shortcuts = mergeWithLocal
              ? mergeById(state.shortcuts, validShortcuts, isValidShortcutRecord)
              : validShortcuts;
            try {
              localStorage.setItem(STORAGE_KEYS.shortcuts, JSON.stringify(state.shortcuts));
            } catch {
              // Ignore
            }
            idbSet(STORAGE_KEYS.shortcuts, state.shortcuts);
            renderShortcuts();
          }
          if (parsed && Array.isArray(parsed.recurring)) {
            const validRecurring = parsed.recurring.filter(isValidRecurringRecord);
            state.recurring = mergeWithLocal
              ? mergeById(state.recurring, validRecurring, isValidRecurringRecord)
              : validRecurring;
            try {
              localStorage.setItem(STORAGE_KEYS.recurring, JSON.stringify(state.recurring));
            } catch {
              // Ignore
            }
            idbSet(STORAGE_KEYS.recurring, state.recurring);
            renderRecurringList();
          }
          renderAll();
          syncMissingFxRates([], false, false);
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
    setStorageIndicator("syncing", "Syncing…");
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

  /* -------------------- Theme & Accessibility Helpers -------------------- */

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function suppressThemeTransitions() {
    const style = document.createElement("style");
    style.textContent = "*,*::before,*::after{transition:none !important}";
    document.head.appendChild(style);
    void document.body.offsetHeight;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => style.remove());
    });
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.settings.theme);
    if (els.themeToggleBtn) {
      els.themeToggleBtn.setAttribute(
        "aria-pressed",
        state.settings.theme === "dark" ? "true" : "false"
      );
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", state.settings.theme === "dark" ? "#151412" : "#f7f4ee");
    }
  }

  function getOpenModal() {
    const modals = [els.recurringModal, els.shortcutModal, els.storageModal, els.confirmModal];
    return modals.find((m) => m && !m.hidden) || null;
  }

  function openModal(modalEl, initialFocusEl) {
    if (!modalEl) return;
    if (!getOpenModal()) {
      state.lastFocusedBeforeModal =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    if (els.appShell) els.appShell.inert = true;
    modalEl.hidden = false;
    if (initialFocusEl) {
      initialFocusEl.focus();
    }
  }

  function closeModal(modalEl) {
    if (!modalEl || modalEl.hidden) return;
    modalEl.hidden = true;
    if (!getOpenModal()) {
      if (els.appShell) els.appShell.inert = false;
      if (state.lastFocusedBeforeModal && state.lastFocusedBeforeModal.isConnected) {
        state.lastFocusedBeforeModal.focus();
      }
      state.lastFocusedBeforeModal = null;
    }
  }

  function trapFocusInModal(e, modalEl) {
    if (e.key !== "Tab" || !modalEl) return;
    const focusables = Array.from(
      modalEl.querySelectorAll(
        'button:not([disabled]):not([hidden]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el.offsetParent !== null);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function wireRovingGroup(buttons, onActivate) {
    buttons.forEach((btn, idx) => {
      btn.addEventListener("keydown", (e) => {
        let nextIdx = -1;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          nextIdx = (idx + 1) % buttons.length;
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          nextIdx = (idx - 1 + buttons.length) % buttons.length;
        } else if (e.key === "Home") {
          nextIdx = 0;
        } else if (e.key === "End") {
          nextIdx = buttons.length - 1;
        }
        if (nextIdx !== -1) {
          e.preventDefault();
          const target = buttons[nextIdx];
          target.focus();
          onActivate(target);
        }
      });
    });
  }

  /* -------------------- Period Queries -------------------- */

  function getExpenseKind(exp) {
    return exp && (exp.kind === "receive" || exp.kind === "give") ? exp.kind : "own";
  }

  function isExpenseSettled(exp) {
    return Boolean(exp && exp.settled);
  }

  function isExpenseUnavoidable(exp) {
    return Boolean(exp && exp.unavoidable);
  }

  function getExpensesInRange(startStr, endStr, personalOnly = true) {
    return state.expenses.filter((exp) => {
      if (exp.date < startStr || exp.date > endStr) return false;
      if (personalOnly && (getExpenseKind(exp) === "receive" || isExpenseUnavoidable(exp))) {
        return false;
      }
      return true;
    });
  }

  function sumExpenses(list) {
    let total = 0;
    let card = 0;
    let cash = 0;
    let totalInr = 0;
    let cardInr = 0;
    let cashInr = 0;
    for (const exp of list) {
      const inr = eurCentsToInr(exp.priceCents, exp.date);
      total += exp.priceCents;
      totalInr += inr;
      if (exp.method === "card") {
        card += exp.priceCents;
        cardInr += inr;
      } else {
        cash += exp.priceCents;
        cashInr += inr;
      }
    }
    return { total, card, cash, totalInr, cardInr, cashInr, count: list.length };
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
    els.weeklyInrValue.textContent = formatInrAmount(weekStats.totalInr, true);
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
    els.monthlyInrValue.textContent = formatInrAmount(monthStats.totalInr, true);
    els.monthlyCountLabel.textContent = `${monthStats.count} ${monthStats.count === 1 ? "item" : "items"}`;
    els.monthlyDeltaLabel.textContent = monthDelta.text;
    els.monthlyDeltaLabel.className = `stat-delta ${monthDelta.cls}`.trim();

    const activeStats = state.activeView === "weekly" ? weekStats : monthStats;
    els.splitScopeLabel.textContent =
      state.activeView === "weekly"
        ? `Week of ${formatShortDate(week.start)}`
        : formatMonthLabel(month.start);

    els.splitCardValue.textContent = formatEur(activeStats.card);
    els.splitCardInr.textContent = formatInrAmount(activeStats.cardInr, true);
    els.splitCashValue.textContent = formatEur(activeStats.cash);
    els.splitCashInr.textContent = formatInrAmount(activeStats.cashInr, true);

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

    renderBudgetBar({
      periodNoun: "weekly",
      spentCents: weekStats.total,
      budgetCents: state.settings.weeklyBudgetCents,
      startDate: week.start,
      endDate: week.end,
      totalDays: 7,
      noteEl: els.weeklyBudgetNote,
      btnEl: els.weeklyBudgetBtn,
      trackEl: els.weeklyBudgetTrack,
      fillEl: els.weeklyBudgetFill,
    });

    renderBudgetBar({
      periodNoun: "monthly",
      spentCents: monthStats.total,
      budgetCents: state.settings.monthlyBudgetCents,
      startDate: month.start,
      endDate: month.end,
      totalDays: month.daysInMonth,
      noteEl: els.monthlyBudgetNote,
      btnEl: els.monthlyBudgetBtn,
      trackEl: els.monthlyBudgetTrack,
      fillEl: els.monthlyBudgetFill,
    });

    renderPendingSummaries();
  }

  function renderBudgetBar({
    periodNoun,
    spentCents,
    budgetCents,
    startDate,
    endDate,
    totalDays,
    noteEl,
    btnEl,
    trackEl,
    fillEl,
  }) {
    if (!budgetCents || budgetCents <= 0) {
      noteEl.textContent = `No ${periodNoun} limit`;
      noteEl.className = "budget-note mono";
      btnEl.textContent = "Set limit";
      trackEl.hidden = true;
      fillEl.style.width = "0%";
      return;
    }

    trackEl.hidden = false;
    btnEl.textContent = `${formatEur(budgetCents)} limit`;
    const pct = Math.round((spentCents / budgetCents) * 100);
    const barPct = Math.min(100, Math.max(0, pct));
    const remaining = budgetCents - spentCents;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const inPeriod = today >= startDate && today <= endDate;

    fillEl.style.width = `${barPct}%`;
    fillEl.classList.remove("is-warn", "is-over");
    noteEl.className = "budget-note mono";

    if (remaining < 0) {
      fillEl.classList.add("is-over");
      noteEl.classList.add("is-over");
      noteEl.textContent = `Over by ${formatEur(-remaining)} (${pct}%)`;
      return;
    }

    if (inPeriod) {
      const daysElapsed = Math.max(1, Math.floor((today - startDate) / 86400000) + 1);
      const daysLeft = Math.max(1, totalDays - daysElapsed + 1);
      const perDay = Math.round(remaining / daysLeft);
      const elapsedPct = (daysElapsed / totalDays) * 100;
      if (pct >= 85 || pct > elapsedPct + 15) {
        fillEl.classList.add("is-warn");
        noteEl.classList.add("is-warn");
      }
      noteEl.textContent = `${pct}% · ${formatEur(remaining)} left (${formatEur(perDay)}/d)`;
    } else {
      if (pct >= 85) {
        fillEl.classList.add("is-warn");
        noteEl.classList.add("is-warn");
      }
      noteEl.textContent = `${pct}% used · ${formatEur(remaining)} left`;
    }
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
    els.pendingReceiveInr.textContent = formatInrAmount(receiveStats.totalInr, true);
    els.pendingReceiveCount.textContent = `${receiveStats.count} pending`;
    els.filterReceiveBtn.textContent = state.filters.kind === "receive" ? "Show all" : "View";

    els.pendingGiveValue.textContent = formatEur(giveStats.total);
    els.pendingGiveInr.textContent = formatInrAmount(giveStats.totalInr, true);
    els.pendingGiveCount.textContent = `${giveStats.count} pending`;
    els.filterGiveBtn.textContent = state.filters.kind === "give" ? "Show all" : "View";

    const isWeekly = state.activeView === "weekly";
    const activeBounds = isWeekly ? getActiveWeekBounds() : getActiveMonthBounds();
    const periodLabel = isWeekly
      ? `Week of ${formatShortDate(activeBounds.start)}`
      : formatMonthLabel(activeBounds.start);

    const allUnavoidable = state.expenses.filter((e) => isExpenseUnavoidable(e));
    const periodUnavoidable = allUnavoidable.filter(
      (e) => e.date >= activeBounds.startStr && e.date <= activeBounds.endStr
    );
    const periodUnavoidableStats = sumExpenses(periodUnavoidable);
    const allUnavoidableStats = sumExpenses(allUnavoidable);

    els.unavoidablePeriodLabel.textContent = `Excluded · ${periodLabel}`;
    els.unavoidableValue.textContent = formatEur(periodUnavoidableStats.total);
    els.unavoidableInr.textContent = formatInrAmount(periodUnavoidableStats.totalInr, true);
    if (allUnavoidableStats.count > periodUnavoidableStats.count) {
      els.unavoidableCount.textContent = `${periodUnavoidableStats.count} in period · ${formatEur(allUnavoidableStats.total)} total`;
    } else {
      els.unavoidableCount.textContent = `${periodUnavoidableStats.count} ${periodUnavoidableStats.count === 1 ? "item" : "items"}`;
    }
    els.filterUnavoidableBtn.textContent =
      state.filters.kind === "unavoidable" ? "Show all" : "View";

    renderPersonBalances();
  }

  function renderPersonBalances() {
    const map = new Map();
    const knownPeople = new Set();

    for (const exp of state.expenses) {
      const person = getExpensePerson(exp);
      if (!person) continue;
      knownPeople.add(person);
      const kind = getExpenseKind(exp);
      if (kind === "own" || isExpenseSettled(exp)) continue;

      const key = person.toLowerCase();
      if (!map.has(key)) {
        map.set(key, { key, name: person, netCents: 0, netInr: 0, count: 0 });
      }
      const entry = map.get(key);
      const inr = eurCentsToInr(exp.priceCents, exp.date);
      if (kind === "receive") {
        entry.netCents += exp.priceCents;
        entry.netInr += inr;
      } else {
        entry.netCents -= exp.priceCents;
        entry.netInr -= inr;
      }
      entry.count += 1;
    }

    for (const sc of state.shortcuts) {
      const p = getExpensePerson(sc);
      if (p) knownPeople.add(p);
    }

    if (els.personSuggestions) {
      els.personSuggestions.textContent = "";
      for (const name of Array.from(knownPeople).sort((a, b) => a.localeCompare(b))) {
        const opt = document.createElement("option");
        opt.value = name;
        els.personSuggestions.appendChild(opt);
      }
    }

    if (map.size === 0) {
      els.personBalancesCard.hidden = true;
      els.personBalancesList.textContent = "";
      return;
    }

    els.personBalancesCard.hidden = false;
    els.personBalancesList.textContent = "";
    const list = Array.from(map.values()).sort(
      (a, b) => Math.abs(b.netCents) - Math.abs(a.netCents) || a.name.localeCompare(b.name)
    );

    for (const item of list) {
      const chip = document.createElement("div");
      chip.className = "person-balance-chip";

      const filterBtn = document.createElement("button");
      filterBtn.type = "button";
      filterBtn.className = "person-balance-filter";
      filterBtn.title = `Filter ledger by ${item.name}`;

      const nameEl = document.createElement("span");
      nameEl.className = "person-balance-name";
      nameEl.textContent = item.name;

      const amtEl = document.createElement("span");
      amtEl.className = "person-balance-amt mono";
      if (item.netCents > 0) {
        amtEl.classList.add("is-receive");
        amtEl.textContent = `owes you ${formatEur(item.netCents)}`;
      } else if (item.netCents < 0) {
        amtEl.classList.add("is-give");
        amtEl.textContent = `you owe ${formatEur(-item.netCents)}`;
      } else {
        amtEl.classList.add("is-even");
        amtEl.textContent = "settled net €0.00";
      }

      filterBtn.append(nameEl, amtEl);
      filterBtn.addEventListener("click", () => {
        state.filters.person = state.filters.person === item.key ? "" : item.key;
        if (state.filters.person) {
          state.filters.kind = "pending";
          els.kindFilterSelect.value = "pending";
          document.getElementById("ledgerHeading").scrollIntoView({
            behavior: prefersReducedMotion() ? "auto" : "smooth",
            block: "start",
          });
        }
        renderLedger();
      });

      const settleBtn = document.createElement("button");
      settleBtn.type = "button";
      settleBtn.className = "settle-btn";
      settleBtn.textContent = "Settle all";
      settleBtn.title = `Mark all ${item.count} pending entries with ${item.name} as settled`;
      settleBtn.addEventListener("click", () => settlePersonBalances(item.key, item.name));

      chip.append(filterBtn, settleBtn);
      els.personBalancesList.appendChild(chip);
    }
  }

  function settlePersonBalances(personKey, displayName) {
    let changed = 0;
    const prevSnapshot = state.expenses.map((x) => ({ ...x }));
    state.expenses = state.expenses.map((exp) => {
      const kind = getExpenseKind(exp);
      if (
        kind !== "own" &&
        !isExpenseSettled(exp) &&
        getExpensePerson(exp).toLowerCase() === personKey
      ) {
        changed += 1;
        return { ...exp, settled: true };
      }
      return exp;
    });
    if (changed === 0) return;

    state.undoSnapshot = {
      type: "expenses",
      expenses: prevSnapshot,
    };
    if (state.filters.person === personKey) {
      state.filters.person = "";
    }
    saveExpenses();
    renderAll();
    showToast(`Settled ${changed} pending ${changed === 1 ? "entry" : "entries"} with ${displayName}.`, true);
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
    els.breakdownSubheading.textContent =
      state.breakdownMode === "category"
        ? "Spending by category"
        : isWeekly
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
      const isSelectedDay = state.filters.day === bar.key;
      group.setAttribute("class", `chart-bar-group${isSelectedDay ? " is-selected" : ""}`);
      group.setAttribute("tabindex", "0");
      group.setAttribute("role", "button");
      group.setAttribute("aria-pressed", isSelectedDay ? "true" : "false");
      group.setAttribute(
        "aria-label",
        `${bar.fullLabel}: ${formatEur(bar.total)} (${formatInrAmount(bar.totalInr, false)}, ${bar.count} items). Select to filter ledger.`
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
      const toggleBarFilter = (e) => {
        e.stopPropagation();
        showTip();
        state.filters.day = state.filters.day === bar.key ? "" : bar.key;
        if (state.filters.day) {
          state.filters.scope = "all";
          els.scopeSelect.value = "all";
        }
        renderSvgChart(bars, isWeekly);
        renderLedger();
      };
      group.addEventListener("mouseenter", showTip);
      group.addEventListener("focus", showTip);
      group.addEventListener("click", toggleBarFilter);
      group.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleBarFilter(e);
        }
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
      ["Total", `${formatEur(bar.total)} (${formatInrAmount(bar.totalInr, false)})`],
      ["Card", `${formatEur(bar.card)} (${formatInrAmount(bar.cardInr, false)})`],
      ["Cash", `${formatEur(bar.cash)} (${formatInrAmount(bar.cashInr, false)})`],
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
    const avgInr = daysElapsed > 0 ? stats.totalInr / daysElapsed : 0;
    els.dailyAvgValue.textContent = formatEur(avgCents);
    els.dailyAvgInr.textContent = formatInrAmount(avgInr, true);

    if (expenses.length === 0) {
      els.largestEntryValue.textContent = "—";
      els.largestEntryInr.textContent = "";
    } else {
      const largest = expenses.reduce((best, cur) =>
        cur.priceCents > best.priceCents ? cur : best
      );
      const largestInrFormatted = formatInrForDate(largest.priceCents, largest.date, false);
      els.largestEntryValue.textContent = `${formatEur(largest.priceCents)} · ${largest.item}`;
      els.largestEntryValue.title = `${largest.item} (${formatEur(largest.priceCents)} / ${largestInrFormatted})`;
      els.largestEntryInr.textContent = formatInrForDate(largest.priceCents, largest.date, true);
    }

    els.breakdownList.textContent = "";

    let rows = [];
    if (state.breakdownMode === "category") {
      const catTotals = new Map();
      for (const exp of expenses) {
        const cat = getExpenseCategory(exp);
        if (!catTotals.has(cat)) {
          catTotals.set(cat, { name: getCategoryLabel(cat), total: 0, totalInr: 0, isCurrent: false });
        }
        const entry = catTotals.get(cat);
        entry.total += exp.priceCents;
        entry.totalInr += eurCentsToInr(exp.priceCents, exp.date);
      }
      rows = Array.from(catTotals.values()).sort((a, b) => b.total - a.total);
      if (rows.length === 0) {
        const emptyLi = document.createElement("li");
        emptyLi.className = "panel-sub";
        emptyLi.textContent = "No spending in this period yet.";
        els.breakdownList.appendChild(emptyLi);
        return;
      }
    } else if (isWeekly) {
      rows = bars.map((b) => ({
        name: `${b.shortLabel} ${b.subLabel}`,
        total: b.total,
        totalInr: b.totalInr,
        isCurrent: b.isToday,
      }));
    } else {
      const month = getActiveMonthBounds();
      for (let startDay = 1; startDay <= month.daysInMonth; startDay += 7) {
        const endDay = Math.min(startDay + 6, month.daysInMonth);
        const bucketBars = bars.slice(startDay - 1, endDay);
        const bucketTotal = bucketBars.reduce((acc, b) => acc + b.total, 0);
        const bucketTotalInr = bucketBars.reduce((acc, b) => acc + b.totalInr, 0);
        const hasToday = bucketBars.some((b) => b.isToday);
        const monthShort = month.start.toLocaleDateString("en-US", { month: "short" });
        rows.push({
          name: `${monthShort} ${startDay}–${endDay}`,
          total: bucketTotal,
          totalInr: bucketTotalInr,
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
      inrSpan.textContent = formatInrAmount(r.totalInr, false);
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
      const cat = getExpenseCategory(exp);
      const person = getExpensePerson(exp).toLowerCase();
      if (methodFilter !== "all" && exp.method !== methodFilter) return false;
      if (state.filters.category !== "all" && cat !== state.filters.category) return false;
      if (state.filters.kind === "pending" && (kind === "own" || settled)) return false;
      if (state.filters.kind === "receive" && kind !== "receive") return false;
      if (state.filters.kind === "give" && kind !== "give") return false;
      if (state.filters.kind === "own" && kind !== "own") return false;
      if (state.filters.kind === "unavoidable" && !isExpenseUnavoidable(exp)) return false;
      if (state.filters.day && exp.date !== state.filters.day) return false;
      if (state.filters.person && person !== state.filters.person) return false;
      if (rangeStart && (exp.date < rangeStart || exp.date > rangeEnd)) return false;
      if (query && !exp.item.toLowerCase().includes(query) && !person.includes(query)) return false;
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
    const filteredStats = sumExpenses(items);

    els.ledgerCountBadge.textContent =
      items.length === totalCount
        ? `${totalCount} ${totalCount === 1 ? "entry" : "entries"}`
        : `${items.length} of ${totalCount}`;

    els.ledgerFilteredTotal.textContent = `${formatEur(filteredStats.total)} · ${formatInrAmount(filteredStats.totalInr, true)}`;

    if (state.filters.day) {
      els.dayFilterPill.hidden = false;
      els.dayFilterPill.textContent = `Day: ${formatCompactDate(state.filters.day)} ×`;
    } else {
      els.dayFilterPill.hidden = true;
    }

    if (state.filters.person) {
      els.personFilterPill.hidden = false;
      els.personFilterPill.textContent = `Person: ${state.filters.person} ×`;
    } else {
      els.personFilterPill.hidden = true;
    }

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

      const cat = getExpenseCategory(exp);
      if (cat !== "other") {
        const catBadge = document.createElement("span");
        catBadge.className = "category-badge";
        catBadge.textContent = getCategoryLabel(cat);
        badgesWrap.appendChild(catBadge);
      }

      const kind = getExpenseKind(exp);
      const settled = isExpenseSettled(exp);
      const person = getExpensePerson(exp);
      if (kind !== "own") {
        const statusBadge = document.createElement("span");
        if (settled) {
          statusBadge.className = "status-badge is-settled";
          statusBadge.textContent = kind === "receive" ? "Received" : "Paid";
        } else {
          statusBadge.className = `status-badge is-${kind}`;
          statusBadge.textContent = kind === "receive" ? "To receive" : "To give";
        }
        if (person) {
          statusBadge.textContent += ` · ${person}`;
        }
        badgesWrap.appendChild(statusBadge);
      }

      if (isExpenseUnavoidable(exp)) {
        const unavoidableBadge = document.createElement("span");
        unavoidableBadge.className = "status-badge is-unavoidable";
        unavoidableBadge.textContent = "Unavoidable";
        badgesWrap.appendChild(unavoidableBadge);
      }

      tdMethod.appendChild(badgesWrap);

      const tdPrice = document.createElement("td");
      tdPrice.className = "cell-price mono";
      const eurSpan = document.createElement("span");
      eurSpan.className = "cell-price-eur";
      eurSpan.textContent = formatEur(exp.priceCents);
      const inrSpan = document.createElement("span");
      inrSpan.className = "cell-price-inr";
      inrSpan.textContent = formatInrForDate(exp.priceCents, exp.date, true);
      inrSpan.title = formatRateTooltip(exp.date);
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

        const shareBtn = document.createElement("button");
        shareBtn.type = "button";
        shareBtn.className = "row-action-btn is-share";
        shareBtn.title = "Share expense details";
        shareBtn.setAttribute("aria-label", `Share expense details for ${exp.item}`);
        shareBtn.innerHTML =
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
        shareBtn.addEventListener("click", () => shareExpenseDetails(exp.id));
        actionsWrap.appendChild(shareBtn);
      }

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "row-action-btn";
      editBtn.title = "Edit expense";
      editBtn.setAttribute("aria-label", `Edit ${exp.item}`);
      editBtn.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
      editBtn.addEventListener("click", () => startEditExpense(exp.id));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "row-action-btn is-delete";
      deleteBtn.title = "Delete expense";
      deleteBtn.setAttribute("aria-label", `Delete ${exp.item}`);
      deleteBtn.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>';
      deleteBtn.addEventListener("click", () => deleteExpense(exp.id));

      actionsWrap.append(editBtn, deleteBtn);
      tdActions.appendChild(actionsWrap);

      tr.append(tdDate, tdItem, tdMethod, tdPrice, tdActions);
      fragment.appendChild(tr);
    }

    els.ledgerBody.appendChild(fragment);
  }

  function renderAll() {
    renderShortcuts();
    renderRecurringBadge();
    renderSummaries();
    renderAnalytics();
    renderLedger();
  }

  /* -------------------- Quick Shortcuts / Templates -------------------- */

  function renderShortcuts() {
    const count = state.shortcuts.length;
    if (count === 0) {
      state.isEditingShortcuts = false;
      els.shortcutsList.hidden = true;
      els.shortcutsList.textContent = "";
      els.manageShortcutsBtn.hidden = true;
      els.shortcutsHint.hidden = false;
      els.shortcutsHint.textContent =
        "Save frequent expenses like Bus (€1.50 · Card) for 1-tap logging";
      return;
    }

    els.shortcutsList.hidden = false;
    els.manageShortcutsBtn.hidden = false;
    els.manageShortcutsBtn.textContent = state.isEditingShortcuts ? "Done" : "Edit";
    els.manageShortcutsBtn.classList.toggle("is-active", state.isEditingShortcuts);
    els.shortcutsHint.hidden = !state.isEditingShortcuts;
    if (state.isEditingShortcuts) {
      els.shortcutsHint.textContent = "Tap a shortcut to edit, or × to remove";
    }

    els.shortcutsList.textContent = "";
    const fragment = document.createDocumentFragment();

    for (const sc of state.shortcuts) {
      const wrap = document.createElement("div");
      wrap.className = `shortcut-chip-wrap${state.isEditingShortcuts ? " is-editing" : ""}`;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shortcut-chip";

      const dot = document.createElement("span");
      dot.className = `dot dot-${sc.method}`;
      dot.setAttribute("aria-hidden", "true");

      const label = document.createElement("span");
      label.textContent = sc.item;

      const price = document.createElement("span");
      price.className = "shortcut-chip-price mono";
      price.textContent = formatEur(sc.priceCents);

      btn.append(dot, label, price);

      const kind = getExpenseKind(sc);
      if (kind !== "own") {
        const tag = document.createElement("span");
        tag.className = `shortcut-chip-tag is-${kind}`;
        const scPerson = getExpensePerson(sc);
        tag.textContent =
          (kind === "receive" ? "Receive" : "Give") + (scPerson ? ` · ${scPerson}` : "");
        btn.appendChild(tag);
      }

      if (state.isEditingShortcuts) {
        const editIcon = document.createElement("span");
        editIcon.className = "shortcut-chip-edit-icon";
        editIcon.setAttribute("aria-hidden", "true");
        editIcon.innerHTML =
          '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
        btn.appendChild(editIcon);
        btn.title = `Edit "${sc.item}" shortcut`;
        btn.addEventListener("click", () => openShortcutModal(sc.id));
      } else {
        const methodLabel = sc.method === "card" ? "Card" : "Cash";
        btn.title = `Log ${sc.item} (${formatEur(sc.priceCents)} · ${methodLabel}) for ${formatCompactDate(els.dateInput.value || toLocalDateStr(new Date()))}`;
        btn.addEventListener("click", () => triggerShortcut(sc.id));
      }

      wrap.appendChild(btn);

      if (state.isEditingShortcuts) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "shortcut-chip-del";
        delBtn.setAttribute("aria-label", `Delete ${sc.item} shortcut`);
        delBtn.title = "Delete shortcut";
        delBtn.textContent = "×";
        delBtn.addEventListener("click", () => deleteShortcut(sc.id));
        wrap.appendChild(delBtn);
      }

      fragment.appendChild(wrap);
    }

    els.shortcutsList.appendChild(fragment);
  }

  function triggerShortcut(id) {
    const sc = state.shortcuts.find((s) => s.id === id);
    if (!sc) return;

    const rawDate = els.dateInput.value;
    const dateStr = parseLocalDate(rawDate) ? rawDate : toLocalDateStr(new Date());
    const parsedDate = parseLocalDate(dateStr);

    state.undoSnapshot = {
      type: "expenses",
      expenses: state.expenses.map((x) => ({ ...x })),
    };

    const record = {
      id: generateId(),
      item: sc.item,
      priceCents: sc.priceCents,
      date: dateStr,
      category: normalizeCategory(sc.category || guessCategory(sc.item)),
      method: sc.method,
      kind: getExpenseKind(sc),
      person: getExpenseKind(sc) === "own" ? "" : getExpensePerson(sc),
      unavoidable: getExpenseKind(sc) === "receive" ? false : Boolean(sc.unavoidable),
      settled: false,
      createdAt: Date.now(),
    };

    state.expenses.push(record);
    saveExpenses();

    state.weekStart = getWeekStart(parsedDate);
    state.monthDate = new Date(parsedDate.getFullYear(), parsedDate.getMonth(), 1);

    renderAll();
    syncMissingFxRates([dateStr], false, false);
    showToast(
      `Added ${sc.item} (${formatEur(sc.priceCents)} · ${formatInrForDate(sc.priceCents, dateStr, false)}).`,
      true
    );
  }

  function setShortcutModalMethod(method) {
    state.shortcutModalMethod = method === "cash" ? "cash" : "card";
    for (const btn of els.shortcutMethodButtons) {
      const active = btn.dataset.shortcutMethod === state.shortcutModalMethod;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", active ? "true" : "false");
      btn.setAttribute("tabindex", active ? "0" : "-1");
    }
  }

  function setShortcutModalKind(kind) {
    state.shortcutModalKind = kind === "receive" || kind === "give" ? kind : "own";
    for (const btn of els.shortcutKindButtons) {
      const active = btn.dataset.shortcutKind === state.shortcutModalKind;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", active ? "true" : "false");
      btn.setAttribute("tabindex", active ? "0" : "-1");
    }
    els.shortcutPersonField.hidden = state.shortcutModalKind === "own";
    if (els.shortcutUnavoidableInput) {
      const isReceive = state.shortcutModalKind === "receive";
      els.shortcutUnavoidableInput.disabled = isReceive;
      if (isReceive) els.shortcutUnavoidableInput.checked = false;
      const pill = els.shortcutUnavoidableInput.closest(".checkbox-pill");
      if (pill) pill.classList.toggle("is-disabled", isReceive);
    }
  }

  function showShortcutFormError(msg, invalidEl = null) {
    for (const el of [els.shortcutItemInput, els.shortcutPriceInput]) {
      el.removeAttribute("aria-invalid");
      el.removeAttribute("aria-describedby");
    }
    if (!msg) {
      els.shortcutFormError.hidden = true;
      els.shortcutFormError.textContent = "";
    } else {
      els.shortcutFormError.hidden = false;
      els.shortcutFormError.textContent = msg;
      if (invalidEl) {
        invalidEl.setAttribute("aria-invalid", "true");
        invalidEl.setAttribute("aria-describedby", "shortcutFormError");
      }
    }
  }

  function openShortcutModal(editId = null) {
    showShortcutFormError("");
    if (editId) {
      const sc = state.shortcuts.find((s) => s.id === editId);
      if (!sc) return;
      els.shortcutEditId.value = sc.id;
      els.shortcutModalTitle.textContent = "Edit shortcut";
      els.shortcutItemInput.value = sc.item;
      els.shortcutPriceInput.value = (sc.priceCents / 100).toFixed(2);
      els.shortcutCategorySelect.value = normalizeCategory(sc.category || guessCategory(sc.item));
      els.shortcutPersonInput.value = getExpensePerson(sc);
      setShortcutModalMethod(sc.method);
      setShortcutModalKind(getExpenseKind(sc));
      els.shortcutUnavoidableInput.checked =
        getExpenseKind(sc) === "receive" ? false : Boolean(sc.unavoidable);
      els.deleteShortcutBtn.hidden = false;
      els.saveShortcutBtn.textContent = "Save changes";
    } else {
      els.shortcutEditId.value = "";
      els.shortcutModalTitle.textContent = "New shortcut";
      els.shortcutItemInput.value = "";
      els.shortcutPriceInput.value = "";
      els.shortcutCategorySelect.value = "other";
      els.shortcutPersonInput.value = "";
      setShortcutModalMethod("card");
      setShortcutModalKind("own");
      els.shortcutUnavoidableInput.checked = false;
      els.deleteShortcutBtn.hidden = true;
      els.saveShortcutBtn.textContent = "Save shortcut";
    }
    openModal(els.shortcutModal, els.shortcutItemInput);
  }

  function closeShortcutModal() {
    closeModal(els.shortcutModal);
    showShortcutFormError("");
  }

  function handleShortcutFormSubmit(e) {
    e.preventDefault();
    const item = els.shortcutItemInput.value.trim();
    const priceRaw = els.shortcutPriceInput.value.trim();
    const category = normalizeCategory(els.shortcutCategorySelect.value);
    const person = state.shortcutModalKind === "own" ? "" : els.shortcutPersonInput.value.trim();
    const unavoidable =
      state.shortcutModalKind === "receive" ? false : Boolean(els.shortcutUnavoidableInput.checked);

    if (!item) {
      showShortcutFormError("Enter an item name.", els.shortcutItemInput);
      els.shortcutItemInput.focus();
      return;
    }

    const priceNum = Number(priceRaw);
    const priceCents = Math.round(priceNum * 100);
    if (!priceRaw || !Number.isFinite(priceNum) || priceCents <= 0) {
      showShortcutFormError("Enter a valid EUR price greater than zero.", els.shortcutPriceInput);
      els.shortcutPriceInput.focus();
      return;
    }

    const editId = els.shortcutEditId.value;
    if (editId) {
      const idx = state.shortcuts.findIndex((s) => s.id === editId);
      if (idx !== -1) {
        state.shortcuts[idx] = {
          ...state.shortcuts[idx],
          item,
          priceCents,
          category,
          method: state.shortcutModalMethod,
          kind: state.shortcutModalKind,
          person,
          unavoidable,
        };
      }
      saveShortcuts();
      renderShortcuts();
      closeShortcutModal();
      showToast(`Updated shortcut "${item}".`, false);
    } else {
      state.shortcuts.push({
        id: generateId(),
        item,
        priceCents,
        category,
        method: state.shortcutModalMethod,
        kind: state.shortcutModalKind,
        person,
        unavoidable,
      });
      saveShortcuts();
      renderShortcuts();
      closeShortcutModal();
      showToast(`Shortcut "${item}" saved.`, false);
    }
  }

  function deleteShortcut(id) {
    const idx = state.shortcuts.findIndex((s) => s.id === id);
    if (idx === -1) return;

    state.undoSnapshot = {
      type: "shortcuts",
      shortcuts: state.shortcuts.map((x) => ({ ...x })),
    };
    const [removed] = state.shortcuts.splice(idx, 1);
    saveShortcuts();
    renderShortcuts();
    if (!els.shortcutModal.hidden) closeShortcutModal();
    showToast(`Deleted shortcut "${removed.item}".`, true);
  }

  /* -------------------- Recurring Bills & Subscriptions -------------------- */

  const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function renderRecurringBadge() {
    const activeCount = state.recurring.filter((r) => r.active !== false).length;
    if (activeCount > 0) {
      els.recurringCountPill.hidden = false;
      els.recurringCountPill.textContent = String(activeCount);
    } else {
      els.recurringCountPill.hidden = true;
    }
  }

  function toggleRecurringFrequencyFields() {
    const isWeekly = els.recurringFreqSelect.value === "weekly";
    els.recurringDayMonthField.hidden = isWeekly;
    els.recurringDayWeekField.hidden = !isWeekly;
  }

  function showRecurringFormError(msg, invalidEl = null) {
    for (const el of [els.recurringItemInput, els.recurringPriceInput]) {
      el.removeAttribute("aria-invalid");
      el.removeAttribute("aria-describedby");
    }
    if (!msg) {
      els.recurringFormError.hidden = true;
      els.recurringFormError.textContent = "";
    } else {
      els.recurringFormError.hidden = false;
      els.recurringFormError.textContent = msg;
      if (invalidEl) {
        invalidEl.setAttribute("aria-invalid", "true");
        invalidEl.setAttribute("aria-describedby", "recurringFormError");
      }
    }
  }

  function resetRecurringForm() {
    els.recurringEditId.value = "";
    els.recurringItemInput.value = "";
    els.recurringPriceInput.value = "";
    els.recurringCategorySelect.value = "bills";
    els.recurringMethodSelect.value = "card";
    els.recurringFreqSelect.value = "monthly";
    els.recurringDayMonthInput.value = String(new Date().getDate());
    els.recurringDayWeekSelect.value = String(new Date().getDay());
    if (els.recurringUnavoidableInput) els.recurringUnavoidableInput.checked = false;
    els.saveRecurringBtn.textContent = "Add recurring";
    els.cancelRecurringEditBtn.hidden = true;
    toggleRecurringFrequencyFields();
    showRecurringFormError("");
  }

  function openRecurringModal() {
    resetRecurringForm();
    renderRecurringList();
    openModal(els.recurringModal, els.recurringItemInput);
  }

  function closeRecurringModal() {
    closeModal(els.recurringModal);
    showRecurringFormError("");
  }

  function getMonthlyDueDateStr(year, month, dayOfMonth) {
    const maxDay = new Date(year, month + 1, 0).getDate();
    const clamped = Math.max(1, Math.min(dayOfMonth, maxDay));
    return toLocalDateStr(new Date(year, month, clamped));
  }

  function collectDueDatesForRule(rule, todayStr) {
    const afterStr = rule.lastLoggedDate || toLocalDateStr(addDays(parseLocalDate(rule.startDate), -1));
    const minWindowDate = toLocalDateStr(addDays(parseLocalDate(todayStr), -365));
    const effectiveStart = rule.startDate > minWindowDate ? rule.startDate : minWindowDate;
    const due = [];

    if (rule.frequency === "weekly") {
      const targetDow = Number.isInteger(rule.dayOfWeek) ? rule.dayOfWeek : 1;
      let cursor = parseLocalDate(effectiveStart);
      const todayDate = parseLocalDate(todayStr);
      while (cursor <= todayDate && due.length < 12) {
        const str = toLocalDateStr(cursor);
        if (cursor.getDay() === targetDow && str > afterStr && str <= todayStr) {
          due.push(str);
        }
        cursor = addDays(cursor, 1);
      }
      return due;
    }

    const dom = Number.isInteger(rule.dayOfMonth) ? rule.dayOfMonth : 1;
    const startParsed = parseLocalDate(effectiveStart);
    const todayParsed = parseLocalDate(todayStr);
    let y = startParsed.getFullYear();
    let m = startParsed.getMonth();
    const endY = todayParsed.getFullYear();
    const endM = todayParsed.getMonth();

    while ((y < endY || (y === endY && m <= endM)) && due.length < 12) {
      const dueStr = getMonthlyDueDateStr(y, m, dom);
      if (dueStr >= rule.startDate && dueStr > afterStr && dueStr <= todayStr) {
        due.push(dueStr);
      }
      m += 1;
      if (m > 11) {
        m = 0;
        y += 1;
      }
    }
    return due;
  }

  function processDueRecurringExpenses(showFeedback = true) {
    if (state.recurring.length === 0) return 0;
    const todayStr = toLocalDateStr(new Date());
    let loggedCount = 0;
    const newDates = [];

    for (const rule of state.recurring) {
      if (rule.active === false) continue;
      const dueDates = collectDueDatesForRule(rule, todayStr);
      if (dueDates.length === 0) continue;

      for (const dueStr of dueDates) {
        state.expenses.push({
          id: generateId(),
          item: rule.item,
          priceCents: rule.priceCents,
          date: dueStr,
          category: normalizeCategory(rule.category),
          method: rule.method,
          kind: "own",
          person: "",
          unavoidable: Boolean(rule.unavoidable),
          settled: false,
          createdAt: Date.now() + loggedCount,
        });
        newDates.push(dueStr);
        loggedCount += 1;
      }
      rule.lastLoggedDate = dueDates[dueDates.length - 1];
    }

    if (loggedCount > 0) {
      saveExpenses();
      saveRecurring();
      renderAll();
      renderRecurringList();
      syncMissingFxRates(newDates, false, false);
      if (showFeedback) {
        showToast(
          `Auto-logged ${loggedCount} recurring ${loggedCount === 1 ? "bill" : "bills"}.`,
          false
        );
      }
    }
    return loggedCount;
  }

  function handleRecurringSubmit(e) {
    e.preventDefault();
    const item = els.recurringItemInput.value.trim();
    const priceRaw = els.recurringPriceInput.value.trim();
    const category = normalizeCategory(els.recurringCategorySelect.value);
    const method = els.recurringMethodSelect.value === "cash" ? "cash" : "card";
    const frequency = els.recurringFreqSelect.value === "weekly" ? "weekly" : "monthly";
    const dayOfMonth = Math.max(1, Math.min(31, Number(els.recurringDayMonthInput.value) || 1));
    const dayOfWeek = Math.max(0, Math.min(6, Number(els.recurringDayWeekSelect.value) || 0));
    const unavoidable = Boolean(els.recurringUnavoidableInput && els.recurringUnavoidableInput.checked);

    if (!item) {
      showRecurringFormError("Enter an item name.", els.recurringItemInput);
      els.recurringItemInput.focus();
      return;
    }
    const priceNum = Number(priceRaw);
    const priceCents = Math.round(priceNum * 100);
    if (!priceRaw || !Number.isFinite(priceNum) || priceCents <= 0) {
      showRecurringFormError("Enter a valid EUR price greater than zero.", els.recurringPriceInput);
      els.recurringPriceInput.focus();
      return;
    }

    const editId = els.recurringEditId.value;
    const todayStr = toLocalDateStr(new Date());

    if (editId) {
      const idx = state.recurring.findIndex((r) => r.id === editId);
      if (idx !== -1) {
        state.recurring[idx] = {
          ...state.recurring[idx],
          item,
          priceCents,
          category,
          method,
          frequency,
          dayOfMonth,
          dayOfWeek,
          unavoidable,
        };
      }
      saveRecurring();
      resetRecurringForm();
      renderRecurringBadge();
      renderRecurringList();
      showToast(`Updated recurring bill "${item}".`, false);
    } else {
      state.recurring.push({
        id: generateId(),
        item,
        priceCents,
        category,
        method,
        frequency,
        dayOfMonth,
        dayOfWeek,
        unavoidable,
        startDate: todayStr,
        lastLoggedDate: null,
        active: true,
      });
      saveRecurring();
      resetRecurringForm();
      renderRecurringBadge();
      const addedNow = processDueRecurringExpenses(false);
      renderRecurringList();
      showToast(
        addedNow > 0
          ? `Added "${item}" and logged today's due entry.`
          : `Added recurring bill "${item}".`,
        false
      );
    }
  }

  function renderRecurringList() {
    renderRecurringBadge();
    if (!els.recurringList) return;
    els.recurringList.textContent = "";
    if (state.recurring.length === 0) {
      els.recurringEmpty.hidden = false;
      return;
    }
    els.recurringEmpty.hidden = true;

    for (const rule of state.recurring) {
      const li = document.createElement("li");
      li.className = `recurring-item${rule.active === false ? " is-paused" : ""}`;

      const main = document.createElement("div");
      main.className = "recurring-item-main";

      const title = document.createElement("span");
      title.className = "recurring-item-title";
      title.textContent = `${rule.item} · ${formatEur(rule.priceCents)}`;

      const scheduleLabel =
        rule.frequency === "weekly"
          ? `Every ${WEEKDAY_NAMES[rule.dayOfWeek ?? 1]}`
          : `Monthly on day ${rule.dayOfMonth ?? 1}`;
      const meta = document.createElement("span");
      meta.className = "recurring-item-meta mono";
      const lastLabel = rule.lastLoggedDate ? ` · Last: ${formatCompactDate(rule.lastLoggedDate)}` : "";
      const unavoidableLabel = rule.unavoidable ? " · Unavoidable" : "";
      meta.textContent = `${scheduleLabel} · ${rule.method === "card" ? "Card" : "Cash"} · ${getCategoryLabel(rule.category)}${unavoidableLabel}${lastLabel}`;

      main.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "recurring-item-actions";

      const logBtn = document.createElement("button");
      logBtn.type = "button";
      logBtn.className = "btn btn-secondary btn-xs";
      logBtn.textContent = "Log now";
      logBtn.addEventListener("click", () => {
        const todayStr = toLocalDateStr(new Date());
        state.undoSnapshot = {
          type: "expenses",
          expenses: state.expenses.map((x) => ({ ...x })),
        };
        state.expenses.push({
          id: generateId(),
          item: rule.item,
          priceCents: rule.priceCents,
          date: todayStr,
          category: normalizeCategory(rule.category),
          method: rule.method,
          kind: "own",
          person: "",
          unavoidable: Boolean(rule.unavoidable),
          settled: false,
          createdAt: Date.now(),
        });
        rule.lastLoggedDate = todayStr;
        saveExpenses();
        saveRecurring();
        renderAll();
        renderRecurringList();
        syncMissingFxRates([todayStr], false, false);
        showToast(`Logged ${rule.item} (${formatEur(rule.priceCents)}).`, true);
      });

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "btn btn-secondary btn-xs";
      toggleBtn.textContent = rule.active === false ? "Resume" : "Pause";
      toggleBtn.addEventListener("click", () => {
        rule.active = rule.active === false;
        saveRecurring();
        renderRecurringList();
      });

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-secondary btn-xs";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => {
        els.recurringEditId.value = rule.id;
        els.recurringItemInput.value = rule.item;
        els.recurringPriceInput.value = (rule.priceCents / 100).toFixed(2);
        els.recurringCategorySelect.value = normalizeCategory(rule.category);
        els.recurringMethodSelect.value = rule.method;
        els.recurringFreqSelect.value = rule.frequency;
        els.recurringDayMonthInput.value = String(rule.dayOfMonth ?? 1);
        els.recurringDayWeekSelect.value = String(rule.dayOfWeek ?? 1);
        if (els.recurringUnavoidableInput) {
          els.recurringUnavoidableInput.checked = Boolean(rule.unavoidable);
        }
        toggleRecurringFrequencyFields();
        els.saveRecurringBtn.textContent = "Save changes";
        els.cancelRecurringEditBtn.hidden = false;
        els.recurringItemInput.focus();
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-secondary btn-xs btn-danger";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => {
        state.recurring = state.recurring.filter((r) => r.id !== rule.id);
        saveRecurring();
        renderRecurringList();
        showToast(`Removed recurring bill "${rule.item}".`, false);
      });

      actions.append(logBtn, toggleBtn, editBtn, delBtn);
      li.append(main, actions);
      els.recurringList.appendChild(li);
    }
  }

  /* -------------------- Form & CRUD -------------------- */

  function setPaymentMethod(method) {
    state.selectedMethod = method === "cash" ? "cash" : "card";
    for (const btn of els.methodButtons) {
      const active = btn.dataset.method === state.selectedMethod;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", active ? "true" : "false");
      btn.setAttribute("tabindex", active ? "0" : "-1");
    }
  }

  function setExpenseKind(kind) {
    state.selectedKind = kind === "receive" || kind === "give" ? kind : "own";
    for (const btn of els.kindButtons) {
      const active = btn.dataset.kind === state.selectedKind;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", active ? "true" : "false");
      btn.setAttribute("tabindex", active ? "0" : "-1");
    }
    els.personField.hidden = state.selectedKind === "own";
    if (els.unavoidableInput) {
      const isReceive = state.selectedKind === "receive";
      els.unavoidableInput.disabled = isReceive;
      if (isReceive) els.unavoidableInput.checked = false;
      const pill = els.unavoidableInput.closest(".checkbox-pill");
      if (pill) pill.classList.toggle("is-disabled", isReceive);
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

  function showFormError(msg, invalidEl = null) {
    for (const el of [els.itemInput, els.priceInput, els.dateInput]) {
      el.removeAttribute("aria-invalid");
      el.removeAttribute("aria-describedby");
    }
    if (!msg) {
      els.formError.hidden = true;
      els.formError.textContent = "";
    } else {
      els.formError.hidden = false;
      els.formError.textContent = msg;
      if (invalidEl) {
        invalidEl.setAttribute("aria-invalid", "true");
        invalidEl.setAttribute("aria-describedby", "formError");
      }
    }
  }

  function resetForm() {
    state.editingId = null;
    state.categoryTouched = false;
    els.editingId.value = "";
    els.itemInput.value = "";
    els.priceInput.value = "";
    els.dateInput.value = toLocalDateStr(new Date());
    els.categorySelect.value = "other";
    els.personInput.value = "";
    if (els.unavoidableInput) els.unavoidableInput.checked = false;
    updatePriceInrPreview();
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
    state.categoryTouched = true;
    els.editingId.value = id;
    els.itemInput.value = exp.item;
    els.priceInput.value = (exp.priceCents / 100).toFixed(2);
    els.dateInput.value = exp.date;
    els.categorySelect.value = getExpenseCategory(exp);
    els.personInput.value = getExpensePerson(exp);
    updatePriceInrPreview();
    setPaymentMethod(exp.method);
    setExpenseKind(getExpenseKind(exp));
    if (els.unavoidableInput) {
      els.unavoidableInput.checked =
        getExpenseKind(exp) === "receive" ? false : isExpenseUnavoidable(exp);
    }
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
    const category = normalizeCategory(els.categorySelect.value);
    const person = state.selectedKind === "own" ? "" : els.personInput.value.trim();
    const unavoidable =
      state.selectedKind === "receive"
        ? false
        : Boolean(els.unavoidableInput && els.unavoidableInput.checked);

    if (!item) {
      showFormError("Enter an item name.", els.itemInput);
      els.itemInput.focus();
      return;
    }

    const priceNum = Number(priceRaw);
    const priceCents = Math.round(priceNum * 100);
    if (!priceRaw || !Number.isFinite(priceNum) || priceCents <= 0) {
      showFormError("Enter a valid EUR price greater than zero.", els.priceInput);
      els.priceInput.focus();
      return;
    }

    if (!parseLocalDate(dateStr)) {
      showFormError("Select a valid date.", els.dateInput);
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
          category,
          method: state.selectedMethod,
          kind: nextKind,
          person,
          unavoidable,
          settled: nextKind === "own" ? false : prev.kind === nextKind ? Boolean(prev.settled) : false,
        };
        saveExpenses();
        syncMissingFxRates([dateStr], false, false);
        showToast("Expense updated.", false);
      }
      resetForm();
    } else {
      const record = {
        id: generateId(),
        item,
        priceCents,
        date: dateStr,
        category,
        method: state.selectedMethod,
        kind: state.selectedKind,
        person,
        unavoidable,
        settled: false,
        createdAt: Date.now(),
      };
      state.expenses.push(record);
      saveExpenses();

      state.weekStart = getWeekStart(parsedDate);
      state.monthDate = new Date(parsedDate.getFullYear(), parsedDate.getMonth(), 1);
      state.categoryTouched = false;

      els.itemInput.value = "";
      els.priceInput.value = "";
      els.categorySelect.value = "other";
      els.personInput.value = "";
      if (els.unavoidableInput) els.unavoidableInput.checked = false;
      updatePriceInrPreview();
      showFormError("");
      els.itemInput.focus();
      syncMissingFxRates([dateStr], false, false);
      showToast(
        `Logged ${item} (${formatEur(priceCents)} · ${formatInrForDate(priceCents, dateStr, false)}).`,
        false
      );
    }

    renderAll();
  }

  function formatExpenseShareText(exp) {
    const kind = getExpenseKind(exp);
    const settled = isExpenseSettled(exp);
    const person = getExpensePerson(exp);
    const methodLabel = exp.method === "card" ? "Card" : "Cash";
    const categoryLabel = getCategoryLabel(getExpenseCategory(exp));
    const eur = formatEur(exp.priceCents);
    const inr = formatInrForDate(exp.priceCents, exp.date, true);

    let statusText =
      kind === "receive"
        ? settled
          ? "To receive (Settled)"
          : "To receive (Pending)"
        : settled
          ? "To give (Settled)"
          : "To give (Pending)";
    if (person) {
      statusText += ` · ${person}`;
    }

    const lines = [
      `Expense: ${exp.item}`,
      `Amount: ${eur} (${inr})`,
      `Date: ${formatFullDate(exp.date)}`,
      `Category: ${categoryLabel}`,
      `Paid via: ${methodLabel}`,
      `Status: ${statusText}`,
    ];
    if (isExpenseUnavoidable(exp)) {
      lines.push("Type: Unavoidable expense");
    }
    return lines.join("\n");
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fallback below
      }
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  async function shareExpenseDetails(id) {
    const exp = state.expenses.find((e) => e.id === id);
    if (!exp) return;

    const text = formatExpenseShareText(exp);
    const title = `${exp.item} (${formatEur(exp.priceCents)})`;

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }

    const copied = await copyTextToClipboard(text);
    showToast(
      copied ? "Expense details copied to clipboard." : "Could not share expense details.",
      false
    );
  }

  function toggleSettleExpense(id) {
    const idx = state.expenses.findIndex((e) => e.id === id);
    if (idx === -1) return;
    const exp = state.expenses[idx];
    const kind = getExpenseKind(exp);
    if (kind === "own") return;

    state.undoSnapshot = {
      type: "expenses",
      expenses: state.expenses.map((x) => ({ ...x })),
    };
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

    state.undoSnapshot = {
      type: "expenses",
      expenses: [...state.expenses],
    };
    const [removed] = state.expenses.splice(idx, 1);

    if (state.editingId === id) {
      resetForm();
    }

    saveExpenses();
    renderAll();
    showToast(`Deleted "${removed.item}".`, true);
  }

  /* -------------------- Toast -------------------- */

  function scheduleToastHide() {
    clearTimeout(state.toastTimer);
    if (state.toastCanUndo || state.toastPaused || els.toast.hidden) return;
    state.toastTimer = setTimeout(() => {
      dismissToast();
    }, 5000);
  }

  function dismissToast() {
    clearTimeout(state.toastTimer);
    els.toast.hidden = true;
    state.toastPaused = false;
    state.toastCanUndo = false;
    state.undoSnapshot = null;
  }

  function showToast(message, canUndo) {
    clearTimeout(state.toastTimer);
    state.toastCanUndo = Boolean(canUndo);
    state.toastPaused = false;
    els.toastMessage.textContent = message;
    els.toastUndoBtn.hidden = !canUndo;
    els.toast.hidden = false;
    scheduleToastHide();
  }

  function handleUndo() {
    if (!state.undoSnapshot) return;
    if (state.undoSnapshot.type === "shortcuts") {
      state.shortcuts = state.undoSnapshot.shortcuts;
      state.undoSnapshot = null;
      saveShortcuts();
      renderShortcuts();
    } else {
      state.expenses = state.undoSnapshot.expenses;
      if (Array.isArray(state.undoSnapshot.shortcuts)) {
        state.shortcuts = state.undoSnapshot.shortcuts;
        saveShortcuts();
        renderShortcuts();
      }
      state.undoSnapshot = null;
      saveExpenses();
      renderAll();
    }
    dismissToast();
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
    const lines = [
      "Date,Item,Category,Payment Method,Settlement,Person,Unavoidable,Price (EUR),FX Rate (EUR/INR),Approx (INR)",
    ];
    for (const exp of sorted) {
      const eur = (exp.priceCents / 100).toFixed(2);
      const rateInfo = getRateInfoForDate(exp.date);
      const inr = eurCentsToInr(exp.priceCents, exp.date).toFixed(2);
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
          escapeCsvCell(getCategoryLabel(getExpenseCategory(exp))),
          escapeCsvCell(exp.method === "card" ? "Card" : "Cash"),
          escapeCsvCell(settlementLabel),
          escapeCsvCell(getExpensePerson(exp)),
          escapeCsvCell(isExpenseUnavoidable(exp) ? "Yes" : "No"),
          escapeCsvCell(eur),
          escapeCsvCell(rateInfo.rate.toFixed(2)),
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
        state.undoSnapshot = {
          type: "expenses",
          expenses: [...state.expenses],
          shortcuts: [...state.shortcuts],
        };
        state.expenses = valid;
        if (parsed && Array.isArray(parsed.shortcuts)) {
          state.shortcuts = parsed.shortcuts.filter(isValidShortcutRecord);
          saveShortcuts();
        }
        if (parsed && Array.isArray(parsed.recurring)) {
          state.recurring = parsed.recurring.filter(isValidRecurringRecord);
          saveRecurring();
        }
        if (parsed && typeof parsed === "object") {
          if (Number.isInteger(parsed.weeklyBudgetCents) && parsed.weeklyBudgetCents >= 0) {
            state.settings.weeklyBudgetCents = parsed.weeklyBudgetCents;
          }
          if (Number.isInteger(parsed.monthlyBudgetCents) && parsed.monthlyBudgetCents >= 0) {
            state.settings.monthlyBudgetCents = parsed.monthlyBudgetCents;
          }
          saveSettings();
        }
        saveExpenses();
        renderAll();
        syncMissingFxRates([], false, false);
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
      { offset: 0, item: "Pour-over coffee", cents: 420, category: "food", method: "card", kind: "own", person: "" },
      { offset: 0, item: "Bakery sourdough loaf", cents: 580, category: "groceries", method: "cash", kind: "own", person: "" },
      { offset: 0, item: "Train ticket (split)", cents: 2400, category: "transit", method: "card", kind: "receive", person: "Alex" },
      { offset: -1, item: "Shared pizza", cents: 1350, category: "food", method: "cash", kind: "give", person: "Alex" },
      { offset: -1, item: "Rewe weekly groceries", cents: 3840, category: "groceries", method: "card", kind: "own", person: "" },
      { offset: -2, item: "Metro transit pass", cents: 1850, category: "transit", method: "card", kind: "own", person: "" },
      { offset: -3, item: "Lunch falafel bowl", cents: 1150, category: "food", method: "cash", kind: "own", person: "" },
      { offset: -4, item: "Apotheke essentials", cents: 1490, category: "health", method: "card", kind: "own", person: "" },
      { offset: -5, item: "Farmers market produce", cents: 1900, category: "groceries", method: "cash", kind: "own", person: "" },
      { offset: -7, item: "Cloud storage renewal", cents: 999, category: "bills", method: "card", kind: "own", person: "" },
      { offset: -9, item: "Dinner with friends", cents: 3240, category: "food", method: "card", kind: "own", person: "" },
      { offset: -11, item: "Hardware store hooks", cents: 875, category: "shopping", method: "cash", kind: "own", person: "" },
      { offset: -14, item: "Coffee beans (250g)", cents: 1450, category: "groceries", method: "card", kind: "own", person: "" },
      { offset: -18, item: "Bookshop paperback", cents: 1695, category: "entertainment", method: "card", kind: "own", person: "" },
    ];

    state.undoSnapshot = {
      type: "expenses",
      expenses: [...state.expenses],
    };
    const generated = samples.map((s, idx) => ({
      id: generateId(),
      item: s.item,
      priceCents: s.cents,
      date: toLocalDateStr(addDays(today, s.offset)),
      category: s.category,
      method: s.method,
      kind: s.kind,
      person: s.person,
      settled: false,
      createdAt: Date.now() - idx * 1000,
    }));

    state.expenses = [...state.expenses, ...generated];
    state.weekStart = getWeekStart(today);
    state.monthDate = new Date(today.getFullYear(), today.getMonth(), 1);

    saveExpenses();
    renderAll();
    syncMissingFxRates([], false, false);
    closeDropdown();
    showToast("Sample EUR expenses added.", true);
  }

  function clearAllExpenses() {
    closeDropdown();
    if (state.expenses.length === 0) {
      showToast("Ledger is already empty.", false);
      return;
    }
    const count = state.expenses.length;
    els.confirmModalCopy.textContent = `This removes all ${count} ${count === 1 ? "expense" : "expenses"} from this browser. You can undo right after.`;
    openModal(els.confirmModal, els.cancelConfirmBtn);
  }

  function executeClearAllExpenses() {
    closeModal(els.confirmModal);
    if (state.expenses.length === 0) return;
    state.undoSnapshot = {
      type: "expenses",
      expenses: [...state.expenses],
    };
    state.expenses = [];
    resetForm();
    saveExpenses();
    renderAll();
    showToast("All expenses cleared.", true);
  }

  function closeDropdown(returnFocus = false) {
    if (els.backupDropdown.hidden) return;
    els.backupDropdown.hidden = true;
    els.backupBtn.setAttribute("aria-expanded", "false");
    if (returnFocus) {
      els.backupBtn.focus();
    }
  }

  function openStorageModal() {
    updateStorageUI();
    openModal(els.storageModal, els.closeStorageModalBtn);
  }

  function closeStorageModal() {
    closeModal(els.storageModal);
  }

  /* -------------------- Event Wiring -------------------- */

  function bindEvents() {
    els.themeToggleBtn.addEventListener("click", () => {
      suppressThemeTransitions();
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
        applyFxUI();
        renderAll();
      }
    });

    els.fxRateInput.addEventListener("blur", () => {
      els.fxRateInput.value = Number(state.settings.eurToInr || 100).toFixed(2);
    });

    els.refreshFxBtn.addEventListener("click", () => fetchLiveFxRate(true));
    els.priceInput.addEventListener("input", () => {
      els.priceInput.removeAttribute("aria-invalid");
      updatePriceInrPreview();
    });
    els.itemInput.addEventListener("input", () => {
      els.itemInput.removeAttribute("aria-invalid");
      if (!state.categoryTouched) {
        els.categorySelect.value = guessCategory(els.itemInput.value);
      }
    });
    els.categorySelect.addEventListener("change", () => {
      state.categoryTouched = true;
    });
    els.dateInput.addEventListener("change", () => {
      els.dateInput.removeAttribute("aria-invalid");
      updatePriceInrPreview();
      if (els.dateInput.value && parseLocalDate(els.dateInput.value)) {
        syncMissingFxRates([els.dateInput.value], false, false);
      }
    });
    els.shortcutItemInput.addEventListener("input", () => els.shortcutItemInput.removeAttribute("aria-invalid"));
    els.shortcutPriceInput.addEventListener("input", () => els.shortcutPriceInput.removeAttribute("aria-invalid"));
    els.recurringItemInput.addEventListener("input", () => els.recurringItemInput.removeAttribute("aria-invalid"));
    els.recurringPriceInput.addEventListener("input", () => els.recurringPriceInput.removeAttribute("aria-invalid"));

    function wireBudgetEditor({ btnEl, formEl, inputEl, clearBtnEl, settingKey }) {
      btnEl.addEventListener("click", () => {
        const willOpen = formEl.hidden;
        formEl.hidden = !willOpen;
        if (willOpen) {
          const current = state.settings[settingKey];
          inputEl.value = current > 0 ? String(Math.round(current / 100)) : "";
          inputEl.focus();
        }
      });
      formEl.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = Number(inputEl.value);
        if (Number.isFinite(val) && val > 0) {
          state.settings[settingKey] = Math.round(val * 100);
          saveSettings();
          formEl.hidden = true;
          renderSummaries();
        }
      });
      clearBtnEl.addEventListener("click", () => {
        state.settings[settingKey] = 0;
        saveSettings();
        formEl.hidden = true;
        renderSummaries();
      });
    }

    wireBudgetEditor({
      btnEl: els.weeklyBudgetBtn,
      formEl: els.weeklyBudgetForm,
      inputEl: els.weeklyBudgetInput,
      clearBtnEl: els.weeklyBudgetClearBtn,
      settingKey: "weeklyBudgetCents",
    });
    wireBudgetEditor({
      btnEl: els.monthlyBudgetBtn,
      formEl: els.monthlyBudgetForm,
      inputEl: els.monthlyBudgetInput,
      clearBtnEl: els.monthlyBudgetClearBtn,
      settingKey: "monthlyBudgetCents",
    });

    els.recurringModalBtn.addEventListener("click", openRecurringModal);
    els.closeRecurringModalBtn.addEventListener("click", closeRecurringModal);
    els.recurringModal.addEventListener("click", (e) => {
      if (e.target === els.recurringModal) closeRecurringModal();
    });
    els.recurringFreqSelect.addEventListener("change", toggleRecurringFrequencyFields);
    els.recurringForm.addEventListener("submit", handleRecurringSubmit);
    els.cancelRecurringEditBtn.addEventListener("click", resetRecurringForm);

    if (els.installAppBtn) {
      els.installAppBtn.addEventListener("click", async () => {
        if (!state.deferredInstallPrompt) return;
        state.deferredInstallPrompt.prompt();
        await state.deferredInstallPrompt.userChoice.catch(() => {});
        state.deferredInstallPrompt = null;
        els.installAppBtn.hidden = true;
      });
    }
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      if (els.installAppBtn) els.installAppBtn.hidden = false;
    });

    els.addShortcutBtn.addEventListener("click", () => openShortcutModal());
    els.manageShortcutsBtn.addEventListener("click", () => {
      state.isEditingShortcuts = !state.isEditingShortcuts;
      renderShortcuts();
    });
    els.closeShortcutModalBtn.addEventListener("click", closeShortcutModal);
    els.cancelShortcutBtn.addEventListener("click", closeShortcutModal);
    els.shortcutModal.addEventListener("click", (e) => {
      if (e.target === els.shortcutModal) closeShortcutModal();
    });
    els.shortcutForm.addEventListener("submit", handleShortcutFormSubmit);
    els.deleteShortcutBtn.addEventListener("click", () => {
      if (els.shortcutEditId.value) deleteShortcut(els.shortcutEditId.value);
    });
    for (const btn of els.shortcutMethodButtons) {
      btn.addEventListener("click", () => setShortcutModalMethod(btn.dataset.shortcutMethod));
    }
    wireRovingGroup(els.shortcutMethodButtons, (btn) =>
      setShortcutModalMethod(btn.dataset.shortcutMethod)
    );
    for (const btn of els.shortcutKindButtons) {
      btn.addEventListener("click", () => setShortcutModalKind(btn.dataset.shortcutKind));
    }
    wireRovingGroup(els.shortcutKindButtons, (btn) =>
      setShortcutModalKind(btn.dataset.shortcutKind)
    );

    for (const btn of els.methodButtons) {
      btn.addEventListener("click", () => setPaymentMethod(btn.dataset.method));
    }
    wireRovingGroup(els.methodButtons, (btn) => setPaymentMethod(btn.dataset.method));

    for (const btn of els.kindButtons) {
      btn.addEventListener("click", () => setExpenseKind(btn.dataset.kind));
    }
    wireRovingGroup(els.kindButtons, (btn) => setExpenseKind(btn.dataset.kind));

    function toggleKindQuickFilter(kind) {
      state.filters.kind = state.filters.kind === kind ? "all" : kind;
      els.kindFilterSelect.value = state.filters.kind;
      if (state.filters.kind !== "all") {
        state.filters.scope = "all";
        els.scopeSelect.value = "all";
        document.getElementById("ledgerHeading").scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          block: "start",
        });
      }
      renderPendingSummaries();
      renderLedger();
    }

    els.filterReceiveBtn.addEventListener("click", () => toggleKindQuickFilter("receive"));
    els.filterGiveBtn.addEventListener("click", () => toggleKindQuickFilter("give"));
    els.filterUnavoidableBtn.addEventListener("click", () => toggleKindQuickFilter("unavoidable"));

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

    function setActiveViewTab(view) {
      if (view !== "weekly" && view !== "monthly") return;
      state.activeView = view;
      for (const t of els.viewTabs) {
        const active = t.dataset.view === view;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
        t.setAttribute("tabindex", active ? "0" : "-1");
      }
      renderSummaries();
      renderAnalytics();
    }

    for (const tab of els.viewTabs) {
      tab.setAttribute("tabindex", tab.dataset.view === state.activeView ? "0" : "-1");
      tab.addEventListener("click", () => setActiveViewTab(tab.dataset.view));
    }
    wireRovingGroup(els.viewTabs, (tab) => setActiveViewTab(tab.dataset.view));

    function setBreakdownModeTab(mode) {
      if (mode !== "time" && mode !== "category") return;
      state.breakdownMode = mode;
      for (const t of els.breakdownTabs) {
        const active = t.dataset.breakdownMode === mode;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
        t.setAttribute("tabindex", active ? "0" : "-1");
      }
      renderAnalytics();
    }

    for (const tab of els.breakdownTabs) {
      tab.setAttribute("tabindex", tab.dataset.breakdownMode === state.breakdownMode ? "0" : "-1");
      tab.addEventListener("click", () => setBreakdownModeTab(tab.dataset.breakdownMode));
    }
    wireRovingGroup(els.breakdownTabs, (tab) => setBreakdownModeTab(tab.dataset.breakdownMode));

    els.dayFilterPill.addEventListener("click", () => {
      state.filters.day = "";
      renderAnalytics();
      renderLedger();
    });

    els.personFilterPill.addEventListener("click", () => {
      state.filters.person = "";
      renderLedger();
    });

    els.categoryFilterSelect.addEventListener("change", (e) => {
      state.filters.category = e.target.value;
      renderLedger();
    });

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

    els.exportCsvBtn.addEventListener("click", () => {
      closeDropdown();
      exportCsv();
    });
    els.exportJsonBtn.addEventListener("click", exportJson);
    if (els.importJsonBtn) {
      els.importJsonBtn.addEventListener("click", () => {
        closeDropdown();
        els.importJsonInput.click();
      });
    }
    els.importJsonInput.addEventListener("change", (e) => importJson(e.target.files[0]));
    els.loadSampleBtn.addEventListener("click", loadSampleData);
    els.emptySampleBtn.addEventListener("click", loadSampleData);
    els.clearAllBtn.addEventListener("click", clearAllExpenses);

    function openBackupDropdown(focusIndex = 0) {
      els.backupDropdown.hidden = false;
      els.backupBtn.setAttribute("aria-expanded", "true");
      const items = Array.from(els.backupDropdown.querySelectorAll('[role="menuitem"]'));
      if (items[focusIndex]) items[focusIndex].focus();
    }

    els.backupBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = els.backupDropdown.hidden;
      if (willOpen) {
        openBackupDropdown(0);
      } else {
        closeDropdown(false);
      }
    });

    els.backupBtn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        openBackupDropdown(0);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const items = els.backupDropdown.querySelectorAll('[role="menuitem"]');
        openBackupDropdown(Math.max(0, items.length - 1));
      }
    });

    els.backupDropdown.addEventListener("keydown", (e) => {
      const items = Array.from(els.backupDropdown.querySelectorAll('[role="menuitem"]'));
      const curIdx = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        items[(curIdx + 1) % items.length]?.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        items[(curIdx - 1 + items.length) % items.length]?.focus();
      } else if (e.key === "Home") {
        e.preventDefault();
        items[0]?.focus();
      } else if (e.key === "End") {
        e.preventDefault();
        items[items.length - 1]?.focus();
      } else if (e.key === "Tab") {
        closeDropdown(false);
      }
    });

    els.closeConfirmModalBtn.addEventListener("click", () => closeModal(els.confirmModal));
    els.cancelConfirmBtn.addEventListener("click", () => closeModal(els.confirmModal));
    els.acceptConfirmBtn.addEventListener("click", executeClearAllExpenses);
    els.confirmModal.addEventListener("click", (e) => {
      if (e.target === els.confirmModal) closeModal(els.confirmModal);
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
      const openModalEl = getOpenModal();
      if (openModalEl) {
        if (e.key === "Tab") {
          trapFocusInModal(e, openModalEl);
          return;
        }
        if (e.key === "Escape") {
          if (openModalEl === els.confirmModal) closeModal(els.confirmModal);
          else if (openModalEl === els.recurringModal) closeRecurringModal();
          else if (openModalEl === els.shortcutModal) closeShortcutModal();
          else if (openModalEl === els.storageModal) closeStorageModal();
          return;
        }
      }
      if (e.key === "Escape") {
        if (!els.backupDropdown.hidden) {
          closeDropdown(true);
        } else if (state.editingId) {
          resetForm();
        }
      }
    });

    els.toastUndoBtn.addEventListener("click", handleUndo);
    els.toastCloseBtn.addEventListener("click", dismissToast);
    els.toast.addEventListener("mouseenter", () => {
      state.toastPaused = true;
      clearTimeout(state.toastTimer);
    });
    els.toast.addEventListener("mouseleave", () => {
      state.toastPaused = false;
      scheduleToastHide();
    });
    els.toast.addEventListener("focusin", () => {
      state.toastPaused = true;
      clearTimeout(state.toastTimer);
    });
    els.toast.addEventListener("focusout", () => {
      state.toastPaused = false;
      scheduleToastHide();
    });
  }

  function registerServiceWorker() {
    if (
      typeof navigator !== "undefined" &&
      "serviceWorker" in navigator &&
      typeof window !== "undefined" &&
      window.location &&
      (window.location.protocol === "https:" ||
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1")
    ) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  /* -------------------- Init -------------------- */

  function init() {
    loadLocalStorageSync();
    applyTheme();

    const today = new Date();
    els.dateInput.value = toLocalDateStr(today);
    applyFxUI();
    els.todayLabel.textContent = today.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });

    setPaymentMethod(state.selectedMethod);
    setExpenseKind(state.selectedKind);
    bindEvents();
    renderAll();
    hydrateFromIdb();
    registerServiceWorker();

    // Fetch latest & historical ECB EUR -> INR rates if not manually overridden
    if (!state.settings.fxCustom) {
      syncMissingFxRates([], false, false);
    }
  }

  init();
})();
