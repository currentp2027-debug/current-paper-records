(function () {
  "use strict";

  const CONFIG = window.APP_CONFIG || {};
  const GOOGLE_CLIENT_ID = (CONFIG.GOOGLE_CLIENT_ID || "").trim();
  const AUTH_BACKEND_URL = (CONFIG.AUTH_BACKEND_URL || "").trim().replace(/\/+$/, "");
  const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
  const SPREADSHEET_NAME = "Current Paper Records";
  const AUTH_STORAGE_KEY = "cpr_google_session";

  const CASES_SHEET = "Cases";
  const HISTORY_SHEET = "History";

  // Cases sheet column order: SDO (A), Reference Type (B), Reference Number (C), followed by others.
  const CASE_HEADERS = [
    "SDO",
    "Reference Type",
    "Reference Number",
    "Complainant and Address",
    "Date",
    "Opponent",
    "Gist of Case (in Tamil)",
    "Police Station",
    "Case Status",
    "Created At",
    "Updated At",
    "Closed Date"
  ];

  const HISTORY_HEADERS = [
    "History ID",
    "SDO",
    "Reference Type",
    "Reference Number",
    "Police Station",
    "Action",
    "Changed By",
    "Changed At",
    "Changes"
  ];

  const state = {
    accessToken: "",
    tokenClient: null,
    codeClient: null,
    spreadsheetId: "",
    userLabel: "Google User",
    cases: [],
    filteredCases: [],
    currentPage: 1,
    pageSize: 10,
    stationFilter: "",
    statusFilter: "",
    dateFieldFilter: "case_date",
    fromDateFilter: "",
    toDateFilter: "",
    lastSearchType: "",
    lastSearchNumber: ""
  };

  // DOM Elements
  const userControls = document.getElementById("user-controls");
  const userBadge = document.getElementById("user-badge");
  const refreshBtn = document.getElementById("refresh-btn");
  const logoutBtn = document.getElementById("logout-btn");

  const loginView = document.getElementById("login-view");
  const googleSignInBtn = document.getElementById("google-signin-btn");
  const loginError = document.getElementById("login-error");

  const appView = document.getElementById("app-view");
  const globalAlert = document.getElementById("global-alert");

  const searchForm = document.getElementById("search-form");
  const searchTypeInput = document.getElementById("search-register-type");
  const searchNumberInput = document.getElementById("search-register-number");
  const clearSearchBtn = document.getElementById("clear-search-btn");
  const searchResultsContainer = document.getElementById("search-results-container");

  const toggleAddFormBtn = document.getElementById("toggle-add-form-btn");
  const addCaseForm = document.getElementById("add-case-form");
  const addSubmitBtn = document.getElementById("add-submit-btn");

  const filterStation = document.getElementById("filter-station");
  const filterStatus = document.getElementById("filter-status");
  const filterDateField = document.getElementById("filter-date-field");
  const filterFromDate = document.getElementById("filter-from-date");
  const filterToDate = document.getElementById("filter-to-date");
  const pageSizeSelect = document.getElementById("page-size-select");
  const resetFiltersBtn = document.getElementById("reset-filters-btn");

  const exportFilteredBtn = document.getElementById("export-filtered-btn");
  const exportAllBtn = document.getElementById("export-all-btn");

  const recordsSummary = document.getElementById("records-summary");
  const casesTbody = document.getElementById("cases-tbody");
  const casesMobileList = document.getElementById("cases-mobile-list");
  const emptyState = document.getElementById("empty-state");
  const prevPageBtn = document.getElementById("prev-page-btn");
  const nextPageBtn = document.getElementById("next-page-btn");
  const pageInfo = document.getElementById("page-info");

  const editModal = document.getElementById("edit-modal");
  const editCaseForm = document.getElementById("edit-case-form");
  const editFormError = document.getElementById("edit-form-error");
  const editSubmitBtn = document.getElementById("edit-submit-btn");
  const closeEditModalBtn = document.getElementById("close-edit-modal");
  const cancelEditBtn = document.getElementById("cancel-edit-btn");

  const historyModal = document.getElementById("history-modal");
  const historyModalTitle = document.getElementById("history-modal-title");
  const historyModalBody = document.getElementById("history-modal-body");
  const closeHistoryModalBtn = document.getElementById("close-history-modal");
  const closeHistoryFooterBtn = document.getElementById("close-history-footer-btn");

  // ---------- Helpers ----------

  function norm(val) {
    return String(val == null ? "" : val).trim().toLowerCase();
  }

  function formatDisplayDate(val) {
    if (!val) return "";
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      const [y, m, d] = s.split("-");
      return `${d}-${m}-${y}`;
    }
    return s;
  }

  function toInputDate(ddmmyyyy) {
    const s = String(ddmmyyyy || "").trim();
    if (/^\d{2}-\d{2}-\d{4}$/.test(s)) {
      const [d, m, y] = s.split("-");
      return `${y}-${m}-${d}`;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    return "";
  }

  function nowTimestamp() {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    return `${dd}-${mm}-${yyyy} ${hh}:${mi}:${ss}`;
  }

  function formatRegisterLabel(rec) {
    const t = (rec.register_type || "").trim();
    const n = (rec.register_number || "").trim();
    return t ? `${t} - ${n}` : n;
  }

  function showLoginError(message) {
    loginError.textContent = message;
    loginError.classList.remove("hidden");
  }

  let globalAlertTimer = null;

  function showGlobalAlert(message, type) {
    if (globalAlertTimer) {
      clearTimeout(globalAlertTimer);
      globalAlertTimer = null;
    }
    globalAlert.textContent = message;
    globalAlert.className = `alert ${type === "error" ? "alert-error" : "alert-success"}`;
    globalAlert.classList.remove("hidden");
    globalAlertTimer = setTimeout(hideGlobalAlert, 5000);
  }

  function hideGlobalAlert() {
    if (globalAlertTimer) {
      clearTimeout(globalAlertTimer);
      globalAlertTimer = null;
    }
    globalAlert.classList.add("hidden");
    globalAlert.textContent = "";
  }

  function setFieldError(inputId, msg) {
    const el = document.querySelector(`[data-error-for="${inputId}"]`);
    if (el) el.textContent = msg || "";
  }

  function clearFormErrors(prefix) {
    document.querySelectorAll(`[data-error-for^="${prefix}-"]`).forEach((el) => {
      el.textContent = "";
    });
  }

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function createStatusBadge(status) {
    const isClosed = status === "Closed";
    return createEl(
      "span",
      `status-badge ${isClosed ? "status-closed" : "status-pending"}`,
      isClosed ? "Closed" : "Pending"
    );
  }

  function validateCaseInput(prefix, fields) {
    let valid = true;
    if (!fields.register_number) {
      setFieldError(`${prefix}-register-number`, "Reference Number is required.");
      valid = false;
    }
    if (!fields.case_date) {
      setFieldError(`${prefix}-case-date`, "Date is required.");
      valid = false;
    }
    if (!fields.complainant_and_address) {
      setFieldError(`${prefix}-complainant`, "Complainant and Address is required.");
      valid = false;
    }
    if (fields.case_status === "Closed" && !fields.closed_date) {
      setFieldError(`${prefix}-closed-date`, "Closed Date is required when Case Status is Closed.");
      valid = false;
    } else if (fields.closed_date && fields.case_date && fields.closed_date < fields.case_date) {
      setFieldError(`${prefix}-closed-date`, "Closed Date cannot be earlier than Case Date.");
      valid = false;
    }
    return valid;
  }

  // ---------- Google API Helpers ----------

  async function googleFetch(url, options, allowRetry = true) {
    if (!state.accessToken) {
      throw new Error("Not signed in. Please sign in with Google.");
    }
    const headers = Object.assign(
      { Authorization: `Bearer ${state.accessToken}` },
      (options && options.headers) || {}
    );
    const res = await fetch(url, Object.assign({}, options, { headers }));
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) {
        if (allowRetry && AUTH_BACKEND_URL && (await refreshAccessTokenFromBackend())) {
          return googleFetch(url, options, false);
        }
        signOut();
        throw new Error("Google session expired. Please sign in again.");
      }
      const msg = (data && data.error && data.error.message) || `Google API error (HTTP ${res.status})`;
      throw new Error(msg);
    }
    return data;
  }

  async function loadUserLabel() {
    try {
      const about = await googleFetch(
        "https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)"
      );
      if (about && about.user) {
        state.userLabel = about.user.displayName || about.user.emailAddress || "Google User";
      }
    } catch (_) {
      state.userLabel = "Google User";
    }
  }

  async function findOrCreateSpreadsheet() {
    const query = `name='${SPREADSHEET_NAME}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`;
    const searchUrl =
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}` +
      `&fields=files(id,name)&orderBy=createdTime`;

    const listData = await googleFetch(searchUrl);
    if (listData.files && listData.files.length > 0) {
      state.spreadsheetId = listData.files[0].id;
      await ensureTabsAndHeaders();
      return state.spreadsheetId;
    }

    const created = await googleFetch("https://sheets.googleapis.com/v4/spreadsheets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        properties: { title: SPREADSHEET_NAME },
        sheets: [
          { properties: { title: CASES_SHEET, gridProperties: { frozenRowCount: 1 } } },
          { properties: { title: HISTORY_SHEET, gridProperties: { frozenRowCount: 1 } } }
        ]
      })
    });

    state.spreadsheetId = created.spreadsheetId;
    await writeHeaders();
    return state.spreadsheetId;
  }

  async function writeHeaders() {
    await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(state.spreadsheetId)}/values:batchUpdate`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          valueInputOption: "RAW",
          data: [
            { range: `${CASES_SHEET}!A1:L1`, values: [CASE_HEADERS] },
            { range: `${HISTORY_SHEET}!A1:I1`, values: [HISTORY_HEADERS] }
          ]
        })
      }
    );
  }

  async function ensureTabsAndHeaders() {
    const meta = await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(state.spreadsheetId)}?fields=sheets.properties.title`
    );
    const titles = (meta.sheets || []).map((s) => s.properties && s.properties.title);
    const requests = [];
    if (!titles.includes(CASES_SHEET)) {
      requests.push({ addSheet: { properties: { title: CASES_SHEET, gridProperties: { frozenRowCount: 1 } } } });
    }
    if (!titles.includes(HISTORY_SHEET)) {
      requests.push({ addSheet: { properties: { title: HISTORY_SHEET, gridProperties: { frozenRowCount: 1 } } } });
    }
    if (requests.length > 0) {
      await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(state.spreadsheetId)}:batchUpdate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ requests })
        }
      );
    }

    const headerCheck = await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(state.spreadsheetId)}/values/${encodeURIComponent(CASES_SHEET + "!A1:L1")}`
    );
    const row1 = (headerCheck.values && headerCheck.values[0]) || [];
    if (row1.length === 0) {
      await writeHeaders();
      return;
    }

    // Auto-migrate existing rows if Reference Type is not yet in column B
    if (row1[1] !== "Reference Type") {
      const existingData = await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(state.spreadsheetId)}/values/${encodeURIComponent(CASES_SHEET + "!A2:L")}`
      );
      const oldRows = existingData.values || [];
      const migratedRows = oldRows.map((r) => [
        String(r[0] || ""),
        String(r[10] || ""),
        String(r[1] || ""),
        String(r[2] || ""),
        String(r[3] || ""),
        String(r[4] || ""),
        String(r[5] || ""),
        String(r[6] || ""),
        String(r[7] || "Pending"),
        String(r[8] || ""),
        String(r[9] || ""),
        String(r[11] || "")
      ]);
      const batchData = [
        { range: `${CASES_SHEET}!A1:L1`, values: [CASE_HEADERS] },
        { range: `${HISTORY_SHEET}!A1:I1`, values: [HISTORY_HEADERS] }
      ];
      if (migratedRows.length > 0) {
        batchData.push({
          range: `${CASES_SHEET}!A2:L${migratedRows.length + 1}`,
          values: migratedRows
        });
      }
      await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(state.spreadsheetId)}/values:batchUpdate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ valueInputOption: "RAW", data: batchData })
        }
      );
    }
  }

  // ---------- Sheets Data Operations ----------

  async function apiListCases() {
    const data = await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(state.spreadsheetId)}/values/${encodeURIComponent(CASES_SHEET + "!A2:L")}`
    );
    const rows = data.values || [];
    return rows
      .map((r, idx) => ({
        rowNumber: idx + 2,
        sdo: Number(r[0]),
        register_type: String(r[1] || ""),
        register_number: String(r[2] || ""),
        complainant_and_address: String(r[3] || ""),
        case_date: formatDisplayDate(r[4] || ""),
        opponent: String(r[5] || ""),
        gist_of_case: String(r[6] || ""),
        police_station: String(r[7] || ""),
        case_status: r[8] === "Closed" ? "Closed" : "Pending",
        created_at: String(r[9] || ""),
        updated_at: String(r[10] || ""),
        closed_date: formatDisplayDate(r[11] || "")
      }))
      .filter((c) => !isNaN(c.sdo) && c.sdo > 0);
  }

  async function apiGetNextHistoryId() {
    const data = await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(state.spreadsheetId)}/values/${encodeURIComponent(HISTORY_SHEET + "!A2:A")}`
    );
    const rows = data.values || [];
    return rows.length + 1;
  }

  async function apiAddCase(record) {
    const latestCases = await apiListCases();
    const dup = latestCases.find(
      (c) =>
        norm(c.register_type) === norm(record.register_type) &&
        norm(c.register_number) === norm(record.register_number) &&
        norm(c.police_station) === norm(record.police_station)
    );
    if (dup) {
      throw new Error(
        `Duplicate record: Reference Type "${record.register_type || "(None)"}", Reference Number "${record.register_number}" already exists for Police Station "${record.police_station || "(Unspecified)"}".`
      );
    }

    const nextSdo = latestCases.reduce((max, c) => Math.max(max, Number(c.sdo) || 0), 0) + 1;
    const formattedDate = formatDisplayDate(record.case_date);
    const formattedClosedDate = formatDisplayDate(record.closed_date);
    const ts = nowTimestamp();

    const newRow = [
      String(nextSdo),
      record.register_type,
      record.register_number,
      record.complainant_and_address,
      formattedDate,
      record.opponent,
      record.gist_of_case,
      record.police_station,
      record.case_status,
      ts,
      ts,
      formattedClosedDate
    ];

    await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(state.spreadsheetId)}/values/${encodeURIComponent(CASES_SHEET + "!A:L")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ values: [newRow] })
      }
    );

    const historyId = await apiGetNextHistoryId();
    const initialChanges = {
      reference_type: { old: null, new: record.register_type },
      reference_number: { old: null, new: record.register_number },
      complainant_and_address: { old: null, new: record.complainant_and_address },
      case_date: { old: null, new: formattedDate },
      closed_date: { old: null, new: formattedClosedDate },
      opponent: { old: null, new: record.opponent },
      gist_of_case: { old: null, new: record.gist_of_case },
      police_station: { old: null, new: record.police_station },
      case_status: { old: null, new: record.case_status }
    };

    await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(state.spreadsheetId)}/values/${encodeURIComponent(HISTORY_SHEET + "!A:I")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          values: [[
            String(historyId),
            String(nextSdo),
            record.register_type,
            record.register_number,
            record.police_station,
            "INSERT",
            state.userLabel,
            ts,
            JSON.stringify(initialChanges)
          ]]
        })
      }
    );

    return {
      sdo: nextSdo,
      register_type: record.register_type,
      register_number: record.register_number,
      complainant_and_address: record.complainant_and_address,
      case_date: formattedDate,
      closed_date: formattedClosedDate,
      opponent: record.opponent,
      gist_of_case: record.gist_of_case,
      police_station: record.police_station,
      case_status: record.case_status,
      created_at: ts,
      updated_at: ts
    };
  }

  async function apiUpdateCase(record) {
    const latestCases = await apiListCases();
    const target = latestCases.find((c) => Number(c.sdo) === Number(record.sdo));
    if (!target) {
      throw new Error(`Case SDO ${record.sdo} not found.`);
    }

    const dup = latestCases.find(
      (c) =>
        Number(c.sdo) !== Number(record.sdo) &&
        norm(c.register_type) === norm(record.register_type) &&
        norm(c.register_number) === norm(record.register_number) &&
        norm(c.police_station) === norm(record.police_station)
    );
    if (dup) {
      throw new Error(
        `Duplicate record: Reference Type "${record.register_type || "(None)"}", Reference Number "${record.register_number}" already exists for Police Station "${record.police_station || "(Unspecified)"}".`
      );
    }

    const formattedDate = formatDisplayDate(record.case_date);
    const formattedClosedDate = formatDisplayDate(record.closed_date);
    const ts = nowTimestamp();

    const updated = {
      sdo: target.sdo,
      register_type: record.register_type,
      register_number: record.register_number,
      complainant_and_address: record.complainant_and_address,
      case_date: formattedDate,
      closed_date: formattedClosedDate,
      opponent: record.opponent,
      gist_of_case: record.gist_of_case,
      police_station: record.police_station,
      case_status: record.case_status,
      created_at: target.created_at || ts,
      updated_at: ts
    };

    const diff = {};
    [
      ["register_type", "reference_type"],
      ["register_number", "reference_number"],
      ["complainant_and_address", "complainant_and_address"],
      ["case_date", "case_date"],
      ["closed_date", "closed_date"],
      ["opponent", "opponent"],
      ["gist_of_case", "gist_of_case"],
      ["police_station", "police_station"],
      ["case_status", "case_status"]
    ].forEach(([k, label]) => {
      if (String(target[k] || "") !== String(updated[k] || "")) {
        diff[label] = { old: target[k] || "", new: updated[k] || "" };
      }
    });

    const rowRange = `${CASES_SHEET}!A${target.rowNumber}:L${target.rowNumber}`;
    await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(state.spreadsheetId)}/values/${encodeURIComponent(rowRange)}?valueInputOption=RAW`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          values: [[
            String(updated.sdo),
            updated.register_type,
            updated.register_number,
            updated.complainant_and_address,
            updated.case_date,
            updated.opponent,
            updated.gist_of_case,
            updated.police_station,
            updated.case_status,
            updated.created_at,
            updated.updated_at,
            updated.closed_date
          ]]
        })
      }
    );

    if (Object.keys(diff).length > 0) {
      const historyId = await apiGetNextHistoryId();
      await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(state.spreadsheetId)}/values/${encodeURIComponent(HISTORY_SHEET + "!A:I")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            values: [[
              String(historyId),
              String(updated.sdo),
              updated.register_type,
              updated.register_number,
              updated.police_station,
              "UPDATE",
              state.userLabel,
              ts,
              JSON.stringify(diff)
            ]]
          })
        }
      );
    }

    return updated;
  }

  async function apiGetHistory(sdo) {
    const data = await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(state.spreadsheetId)}/values/${encodeURIComponent(HISTORY_SHEET + "!A2:I")}`
    );
    const rows = data.values || [];
    const entries = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (String(r[1] || "").trim() !== String(sdo).trim()) continue;
      // Support both new History layout (Changes at col I [8]) and legacy layout (Changes at col H [7])
      const isNewLayout = String(r[8] || "").trim().startsWith("{");
      const rawChanges = isNewLayout ? r[8] : r[7];
      let parsedChanges = {};
      try {
        parsedChanges = JSON.parse(rawChanges || "{}");
      } catch (_) {
        parsedChanges = { note: String(rawChanges || "") };
      }
      entries.push({
        history_id: Number(r[0]),
        sdo: Number(r[1]),
        register_type: isNewLayout ? String(r[2] || "") : String(r[8] || ""),
        register_number: isNewLayout ? String(r[3] || "") : String(r[2] || ""),
        police_station: isNewLayout ? String(r[4] || "") : String(r[3] || ""),
        action: isNewLayout ? String(r[5] || "") : String(r[4] || ""),
        changed_by: isNewLayout ? String(r[6] || "") : String(r[5] || ""),
        changed_at: isNewLayout ? String(r[7] || "") : String(r[6] || ""),
        changes: parsedChanges
      });
    }
    return entries.reverse();
  }

  // ---------- View State ----------

  function showLoginView() {
    loginView.classList.remove("hidden");
    appView.classList.add("hidden");
    userControls.classList.add("hidden");
    loginError.classList.add("hidden");
  }

  function showAppView() {
    loginView.classList.add("hidden");
    appView.classList.remove("hidden");
    userControls.classList.remove("hidden");
    userBadge.textContent = state.userLabel;
  }

  function saveSession(expiresInSec) {
    try {
      const ttlMs = (Number(expiresInSec) || 3600) * 1000;
      localStorage.setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({
          accessToken: state.accessToken,
          expiresAt: Date.now() + ttlMs,
          userLabel: state.userLabel,
          spreadsheetId: state.spreadsheetId
        })
      );
    } catch (_) {
      // Ignore storage quota/privacy mode errors
    }
  }

  function clearSavedSession() {
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch (_) {
      // Ignore storage errors
    }
  }

  function loadSavedSession() {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.accessToken || !parsed.expiresAt) return null;
      if (Date.now() >= Number(parsed.expiresAt) - 60000) {
        localStorage.removeItem(AUTH_STORAGE_KEY);
        return null;
      }
      return parsed;
    } catch (_) {
      return null;
    }
  }

  async function refreshAccessTokenFromBackend() {
    if (!AUTH_BACKEND_URL) return false;
    try {
      const res = await fetch(`${AUTH_BACKEND_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include"
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (!data.access_token) return false;
      state.accessToken = data.access_token;
      saveSession(data.expires_in);
      return true;
    } catch (_) {
      return false;
    }
  }

  function signOut() {
    const token = state.accessToken;
    state.accessToken = "";
    state.spreadsheetId = "";
    state.cases = [];
    state.filteredCases = [];
    clearSavedSession();
    if (AUTH_BACKEND_URL) {
      fetch(`${AUTH_BACKEND_URL}/auth/logout`, {
        method: "POST",
        credentials: "include"
      }).catch(() => {});
    }
    if (token && window.google && google.accounts && google.accounts.oauth2) {
      google.accounts.oauth2.revoke(token, () => {});
    }
    hideGlobalAlert();
    closeEditModal();
    closeHistoryModal();
    showLoginView();
  }

  // ---------- Rendering ----------

  function populateStationFilter() {
    const previous = state.stationFilter;
    const stations = Array.from(
      new Set(state.cases.map((c) => (c.police_station || "").trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));

    filterStation.textContent = "";
    const allOpt = createEl("option", "", "All Stations");
    allOpt.value = "";
    filterStation.appendChild(allOpt);

    stations.forEach((st) => {
      const opt = createEl("option", "", st);
      opt.value = st;
      filterStation.appendChild(opt);
    });

    if (stations.includes(previous)) {
      filterStation.value = previous;
    } else {
      filterStation.value = "";
      state.stationFilter = "";
    }
  }

  function applyFilters() {
    const useDateFilter = Boolean(state.fromDateFilter || state.toDateFilter);

    state.filteredCases = state.cases.filter((c) => {
      if (state.stationFilter && (c.police_station || "").trim() !== state.stationFilter) {
        return false;
      }
      if (state.statusFilter && c.case_status !== state.statusFilter) {
        return false;
      }
      if (useDateFilter) {
        const rawDate = state.dateFieldFilter === "closed_date" ? c.closed_date : c.case_date;
        const isoDate = toInputDate(rawDate);
        if (!isoDate) return false;
        if (state.fromDateFilter && isoDate < state.fromDateFilter) return false;
        if (state.toDateFilter && isoDate > state.toDateFilter) return false;
      }
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(state.filteredCases.length / state.pageSize));
    if (state.currentPage > totalPages) state.currentPage = totalPages;
    renderCases();
  }

  function renderCases() {
    const total = state.filteredCases.length;
    const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
    const startIdx = (state.currentPage - 1) * state.pageSize;
    const pageRows = state.filteredCases.slice(startIdx, startIdx + state.pageSize);

    recordsSummary.textContent = `Showing ${pageRows.length} of ${total} matching record(s) (Total: ${state.cases.length})`;
    pageInfo.textContent = `Page ${state.currentPage} of ${totalPages}`;
    prevPageBtn.disabled = state.currentPage <= 1;
    nextPageBtn.disabled = state.currentPage >= totalPages;

    casesTbody.textContent = "";
    casesMobileList.textContent = "";

    if (pageRows.length === 0) {
      emptyState.classList.remove("hidden");
      return;
    }
    emptyState.classList.add("hidden");

    pageRows.forEach((rec) => {
      const tr = document.createElement("tr");
      tr.appendChild(createEl("td", "", rec.sdo));
      tr.appendChild(createEl("td", "", rec.register_type || "-"));
      tr.appendChild(createEl("td", "", rec.register_number));
      tr.appendChild(createEl("td", "", formatDisplayDate(rec.case_date)));
      tr.appendChild(createEl("td", "", rec.closed_date ? formatDisplayDate(rec.closed_date) : "-"));
      tr.appendChild(createEl("td", "", rec.police_station || "-"));
      tr.appendChild(createEl("td", "wrap-cell", rec.complainant_and_address));
      tr.appendChild(createEl("td", "", rec.opponent || "-"));
      tr.appendChild(createEl("td", "wrap-cell", rec.gist_of_case || "-"));

      const statusTd = document.createElement("td");
      statusTd.appendChild(createStatusBadge(rec.case_status));
      tr.appendChild(statusTd);

      const actionTd = document.createElement("td");
      const actionWrap = createEl("div", "row-actions");
      const editBtn = createEl("button", "btn btn-secondary btn-sm", "Edit");
      editBtn.type = "button";
      editBtn.addEventListener("click", () => openEditModal(rec));
      const histBtn = createEl("button", "btn btn-secondary btn-sm", "History");
      histBtn.type = "button";
      histBtn.addEventListener("click", () => openHistoryModal(rec));
      actionWrap.appendChild(editBtn);
      actionWrap.appendChild(histBtn);
      actionTd.appendChild(actionWrap);
      tr.appendChild(actionTd);

      casesTbody.appendChild(tr);

      const card = createEl("div", "mobile-case-card");
      const top = createEl("div", "mobile-case-top");
      top.appendChild(createEl("strong", "", `SDO ${rec.sdo} • ${formatRegisterLabel(rec)}`));
      top.appendChild(createStatusBadge(rec.case_status));
      card.appendChild(top);

      const meta = createEl("div", "mobile-case-meta");
      meta.appendChild(createEl("div", "", `Date: ${formatDisplayDate(rec.case_date)}`));
      if (rec.closed_date) meta.appendChild(createEl("div", "", `Closed Date: ${formatDisplayDate(rec.closed_date)}`));
      meta.appendChild(createEl("div", "", `Station: ${rec.police_station || "-"}`));
      meta.appendChild(createEl("div", "", `Complainant: ${rec.complainant_and_address}`));
      if (rec.opponent) meta.appendChild(createEl("div", "", `Opponent: ${rec.opponent}`));
      if (rec.gist_of_case) meta.appendChild(createEl("div", "", `Gist (Tamil): ${rec.gist_of_case}`));
      card.appendChild(meta);

      const mActions = createEl("div", "row-actions");
      const mEdit = createEl("button", "btn btn-secondary btn-sm", "Edit");
      mEdit.type = "button";
      mEdit.addEventListener("click", () => openEditModal(rec));
      const mHist = createEl("button", "btn btn-secondary btn-sm", "History");
      mHist.type = "button";
      mHist.addEventListener("click", () => openHistoryModal(rec));
      mActions.appendChild(mEdit);
      mActions.appendChild(mHist);
      card.appendChild(mActions);

      casesMobileList.appendChild(card);
    });
  }

  function renderSearchResults(typeQuery, numberQuery) {
    const qType = norm(typeQuery);
    const qNum = norm(numberQuery);
    searchResultsContainer.textContent = "";

    if (!qType && !qNum) {
      searchResultsContainer.classList.add("hidden");
      clearSearchBtn.classList.add("hidden");
      return;
    }

    clearSearchBtn.classList.remove("hidden");
    searchResultsContainer.classList.remove("hidden");

    const matches = state.cases.filter((c) => {
      if (qType && norm(c.register_type) !== qType) return false;
      if (qNum && !norm(c.register_number).includes(qNum)) return false;
      return true;
    });

    if (matches.length === 0) {
      searchResultsContainer.appendChild(
        createEl("div", "hint", "No records found matching your search.")
      );
      return;
    }

    searchResultsContainer.appendChild(
      createEl("div", "hint", `Found ${matches.length} matching record(s):`)
    );

    matches.forEach((rec) => {
      const card = createEl("div", "detail-card");
      const header = createEl("div", "detail-card-header");
      header.appendChild(
        createEl(
          "strong",
          "",
          `SDO ${rec.sdo} — ${formatRegisterLabel(rec)} (${rec.police_station || "Unspecified Station"})`
        )
      );

      const right = createEl("div", "row-actions");
      right.appendChild(createStatusBadge(rec.case_status));
      const editBtn = createEl("button", "btn btn-secondary btn-sm", "Edit");
      editBtn.type = "button";
      editBtn.addEventListener("click", () => openEditModal(rec));
      right.appendChild(editBtn);
      header.appendChild(right);
      card.appendChild(header);

      const grid = createEl("div", "detail-grid");
      const fields = [
        ["Reference Type", rec.register_type || "-"],
        ["Reference Number", rec.register_number],
        ["Date", formatDisplayDate(rec.case_date)],
        ["Closed Date", rec.closed_date ? formatDisplayDate(rec.closed_date) : "-"],
        ["Police Station", rec.police_station || "-"],
        ["Opponent", rec.opponent || "-"],
        ["Complainant and Address", rec.complainant_and_address],
        ["Gist of Case (in Tamil)", rec.gist_of_case || "-"]
      ];
      fields.forEach(([label, val]) => {
        const item = createEl("div", "detail-item");
        item.appendChild(createEl("strong", "", label));
        item.appendChild(createEl("span", "", val));
        grid.appendChild(item);
      });

      card.appendChild(grid);
      searchResultsContainer.appendChild(card);
    });
  }

  // ---------- Modals ----------

  function openEditModal(rec) {
    clearFormErrors("edit");
    editFormError.classList.add("hidden");
    editFormError.textContent = "";

    document.getElementById("edit-sdo").value = rec.sdo;
    document.getElementById("edit-sdo-display").value = rec.sdo;
    document.getElementById("edit-register-type").value = rec.register_type || "";
    document.getElementById("edit-register-number").value = rec.register_number || "";
    document.getElementById("edit-case-date").value = toInputDate(rec.case_date);
    document.getElementById("edit-closed-date").value = toInputDate(rec.closed_date);
    document.getElementById("edit-police-station").value = rec.police_station || "";
    document.getElementById("edit-opponent").value = rec.opponent || "";
    document.getElementById("edit-case-status").value = rec.case_status === "Closed" ? "Closed" : "Pending";
    document.getElementById("edit-complainant").value = rec.complainant_and_address || "";
    document.getElementById("edit-gist").value = rec.gist_of_case || "";

    editModal.classList.remove("hidden");
  }

  function closeEditModal() {
    editModal.classList.add("hidden");
  }

  async function openHistoryModal(rec) {
    historyModalTitle.textContent = `Change History — SDO ${rec.sdo} (${formatRegisterLabel(rec)})`;
    historyModalBody.textContent = "Loading history...";
    historyModal.classList.remove("hidden");

    try {
      const entries = await apiGetHistory(rec.sdo);
      historyModalBody.textContent = "";

      if (entries.length === 0) {
        historyModalBody.appendChild(createEl("p", "hint", "No history entries recorded yet."));
        return;
      }

      entries.forEach((entry) => {
        const box = createEl("div", "history-entry");
        const head = createEl("div", "history-entry-head");
        head.appendChild(createEl("span", "", `${entry.action} by ${entry.changed_by || "Google User"}`));
        head.appendChild(createEl("span", "hint", entry.changed_at));
        box.appendChild(head);

        const list = createEl("ul", "history-diff-list");
        const changes = entry.changes || {};
        Object.keys(changes).forEach((field) => {
          const item = changes[field];
          const li = document.createElement("li");
          if (item && typeof item === "object" && "new" in item) {
            const oldVal = item.old === null || item.old === "" ? "(empty)" : item.old;
            const newVal = item.new === null || item.new === "" ? "(empty)" : item.new;
            li.textContent = `${field}: "${oldVal}" -> "${newVal}"`;
          } else {
            li.textContent = `${field}: ${String(item)}`;
          }
          list.appendChild(li);
        });
        box.appendChild(list);
        historyModalBody.appendChild(box);
      });
    } catch (err) {
      historyModalBody.textContent = "";
      historyModalBody.appendChild(createEl("div", "alert alert-error", err.message));
    }
  }

  function closeHistoryModal() {
    historyModal.classList.add("hidden");
  }

  // ---------- Excel (.xlsx) Export ----------

  function exportToExcel(records, filenamePrefix) {
    if (typeof XLSX === "undefined") {
      showGlobalAlert("SheetJS library failed to load. Check your internet connection.", "error");
      return;
    }
    if (!records || records.length === 0) {
      showGlobalAlert("No records available to export.", "error");
      return;
    }

    const rows = records.map((r) => ({
      "SDO": r.sdo,
      "Reference Type": r.register_type || "",
      "Reference Number": r.register_number,
      "Complainant and Address": r.complainant_and_address,
      "Date": formatDisplayDate(r.case_date),
      "Opponent": r.opponent || "",
      "Gist of Case (in Tamil)": r.gist_of_case || "",
      "Police Station": r.police_station || "",
      "Case Status": r.case_status || "Pending",
      "Closed Date": r.closed_date ? formatDisplayDate(r.closed_date) : ""
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Case Records");
    const stamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `${filenamePrefix}_${stamp}.xlsx`);
  }

  // ---------- Event Handlers ----------

  async function loadAllCases() {
    try {
      const list = await apiListCases();
      state.cases = list.sort((a, b) => Number(a.sdo) - Number(b.sdo));
      populateStationFilter();
      applyFilters();
      if (state.lastSearchType || state.lastSearchNumber) {
        renderSearchResults(state.lastSearchType, state.lastSearchNumber);
      }
    } catch (err) {
      showGlobalAlert(err.message || "Unable to load case records.", "error");
    }
  }

  async function completeGoogleSignIn(accessToken, expiresInSec) {
    state.accessToken = accessToken;
    try {
      googleSignInBtn.textContent = "Opening Current Paper Records...";
      await loadUserLabel();
      await findOrCreateSpreadsheet();
      saveSession(expiresInSec);
      showAppView();
      await loadAllCases();
    } catch (err) {
      showLoginError(err.message || "Failed to open Current Paper Records in Google Drive.");
      state.accessToken = "";
      clearSavedSession();
    } finally {
      googleSignInBtn.disabled = false;
      googleSignInBtn.textContent = "Sign in / Sign up with Google";
    }
  }

  googleSignInBtn.addEventListener("click", () => {
    loginError.classList.add("hidden");
    if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID === "[CLIENT ID]") {
      showLoginError("Google OAuth Client ID is not configured in config.js.");
      return;
    }
    if (!window.google || !google.accounts || !google.accounts.oauth2) {
      showLoginError("Google Identity Services failed to load. Check your internet connection and refresh.");
      return;
    }

    if (AUTH_BACKEND_URL) {
      if (!state.codeClient) {
        state.codeClient = google.accounts.oauth2.initCodeClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: DRIVE_SCOPE,
          ux_mode: "popup",
          select_account: true,
          error_callback: (err) => {
            googleSignInBtn.disabled = false;
            googleSignInBtn.textContent = "Sign in / Sign up with Google";
            showLoginError(`Google sign-in popup was closed or blocked (${err && err.type ? err.type : "cancelled"}).`);
          },
          callback: async (resp) => {
            if (resp.error || !resp.code) {
              googleSignInBtn.disabled = false;
              googleSignInBtn.textContent = "Sign in / Sign up with Google";
              showLoginError(`Google sign-in failed: ${resp.error || "No authorization code"}`);
              return;
            }
            try {
              googleSignInBtn.textContent = "Connecting session...";
              const exRes = await fetch(`${AUTH_BACKEND_URL}/auth/exchange`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ code: resp.code })
              });
              const exData = await exRes.json().catch(() => ({}));
              if (!exRes.ok || !exData.access_token) {
                throw new Error(exData.error || "Failed to connect session with auth backend.");
              }
              await completeGoogleSignIn(exData.access_token, exData.expires_in);
            } catch (err) {
              googleSignInBtn.disabled = false;
              googleSignInBtn.textContent = "Sign in / Sign up with Google";
              showLoginError(err.message || "Authentication failed.");
            }
          }
        });
      }
      googleSignInBtn.disabled = true;
      googleSignInBtn.textContent = "Signing in...";
      state.codeClient.requestCode();
      return;
    }

    if (!state.tokenClient) {
      state.tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: DRIVE_SCOPE,
        error_callback: (err) => {
          googleSignInBtn.disabled = false;
          googleSignInBtn.textContent = "Sign in / Sign up with Google";
          showLoginError(`Google sign-in popup was closed or blocked (${err && err.type ? err.type : "cancelled"}).`);
        },
        callback: async (resp) => {
          if (resp.error) {
            googleSignInBtn.disabled = false;
            googleSignInBtn.textContent = "Sign in / Sign up with Google";
            showLoginError(`Google sign-in failed: ${resp.error}`);
            return;
          }
          await completeGoogleSignIn(resp.access_token, resp.expires_in);
        }
      });
    }
    googleSignInBtn.disabled = true;
    googleSignInBtn.textContent = "Signing in...";
    state.tokenClient.requestAccessToken({ prompt: "select_account consent" });
  });

  logoutBtn.addEventListener("click", signOut);

  toggleAddFormBtn.addEventListener("click", () => {
    const isHidden = addCaseForm.classList.toggle("hidden");
    toggleAddFormBtn.textContent = isHidden ? "Show Form" : "Hide Form";
    toggleAddFormBtn.setAttribute("aria-expanded", String(!isHidden));
  });

  addCaseForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideGlobalAlert();
    clearFormErrors("add");

    const fields = {
      register_type: document.getElementById("add-register-type").value.trim(),
      register_number: document.getElementById("add-register-number").value.trim(),
      case_date: document.getElementById("add-case-date").value.trim(),
      closed_date: document.getElementById("add-closed-date").value.trim(),
      complainant_and_address: document.getElementById("add-complainant").value.trim(),
      police_station: document.getElementById("add-police-station").value.trim(),
      opponent: document.getElementById("add-opponent").value.trim(),
      gist_of_case: document.getElementById("add-gist").value.trim(),
      case_status: document.getElementById("add-case-status").value
    };

    if (!validateCaseInput("add", fields)) return;

    addSubmitBtn.disabled = true;
    addSubmitBtn.textContent = "Saving...";
    try {
      const saved = await apiAddCase(fields);
      addCaseForm.reset();
      document.getElementById("add-case-status").value = "Pending";
      await loadAllCases();
      showGlobalAlert(`Saved (SDO ${saved.sdo}, ${formatRegisterLabel(saved)}).`, "success");
    } catch (err) {
      showGlobalAlert(err.message || "Failed to save case.", "error");
    } finally {
      addSubmitBtn.disabled = false;
      addSubmitBtn.textContent = "Save Case";
    }
  });

  editCaseForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFormErrors("edit");
    editFormError.classList.add("hidden");

    const sdo = Number(document.getElementById("edit-sdo").value);
    const fields = {
      sdo,
      register_type: document.getElementById("edit-register-type").value.trim(),
      register_number: document.getElementById("edit-register-number").value.trim(),
      case_date: document.getElementById("edit-case-date").value.trim(),
      closed_date: document.getElementById("edit-closed-date").value.trim(),
      complainant_and_address: document.getElementById("edit-complainant").value.trim(),
      police_station: document.getElementById("edit-police-station").value.trim(),
      opponent: document.getElementById("edit-opponent").value.trim(),
      gist_of_case: document.getElementById("edit-gist").value.trim(),
      case_status: document.getElementById("edit-case-status").value
    };

    if (!validateCaseInput("edit", fields)) return;

    editSubmitBtn.disabled = true;
    editSubmitBtn.textContent = "Saving...";
    try {
      const updated = await apiUpdateCase(fields);
      closeEditModal();
      await loadAllCases();
      showGlobalAlert(`Saved changes to SDO ${updated.sdo}.`, "success");
    } catch (err) {
      editFormError.textContent = err.message || "Failed to update case.";
      editFormError.classList.remove("hidden");
    } finally {
      editSubmitBtn.disabled = false;
      editSubmitBtn.textContent = "Save Changes";
    }
  });

  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    state.lastSearchType = searchTypeInput.value.trim();
    state.lastSearchNumber = searchNumberInput.value.trim();
    renderSearchResults(state.lastSearchType, state.lastSearchNumber);
  });

  clearSearchBtn.addEventListener("click", () => {
    searchTypeInput.value = "";
    searchNumberInput.value = "";
    state.lastSearchType = "";
    state.lastSearchNumber = "";
    renderSearchResults("", "");
  });

  filterStation.addEventListener("change", () => {
    state.stationFilter = filterStation.value;
    state.currentPage = 1;
    applyFilters();
  });

  filterStatus.addEventListener("change", () => {
    state.statusFilter = filterStatus.value;
    state.currentPage = 1;
    applyFilters();
  });

  filterDateField.addEventListener("change", () => {
    state.dateFieldFilter = filterDateField.value;
    state.currentPage = 1;
    applyFilters();
  });

  filterFromDate.addEventListener("change", () => {
    state.fromDateFilter = filterFromDate.value;
    state.currentPage = 1;
    applyFilters();
  });

  filterToDate.addEventListener("change", () => {
    state.toDateFilter = filterToDate.value;
    state.currentPage = 1;
    applyFilters();
  });

  pageSizeSelect.addEventListener("change", () => {
    state.pageSize = Number(pageSizeSelect.value) || 10;
    state.currentPage = 1;
    applyFilters();
  });

  resetFiltersBtn.addEventListener("click", () => {
    state.stationFilter = "";
    state.statusFilter = "";
    state.dateFieldFilter = "case_date";
    state.fromDateFilter = "";
    state.toDateFilter = "";
    filterStation.value = "";
    filterStatus.value = "";
    filterDateField.value = "case_date";
    filterFromDate.value = "";
    filterToDate.value = "";
    state.currentPage = 1;
    applyFilters();
  });

  prevPageBtn.addEventListener("click", () => {
    if (state.currentPage > 1) {
      state.currentPage -= 1;
      renderCases();
    }
  });

  nextPageBtn.addEventListener("click", () => {
    const totalPages = Math.max(1, Math.ceil(state.filteredCases.length / state.pageSize));
    if (state.currentPage < totalPages) {
      state.currentPage += 1;
      renderCases();
    }
  });

  exportFilteredBtn.addEventListener("click", () => {
    exportToExcel(state.filteredCases, "case_records_filtered");
  });

  exportAllBtn.addEventListener("click", () => {
    exportToExcel(state.cases, "case_records_all");
  });

  refreshBtn.addEventListener("click", () => {
    hideGlobalAlert();
    loadAllCases();
  });

  closeEditModalBtn.addEventListener("click", closeEditModal);
  cancelEditBtn.addEventListener("click", closeEditModal);
  closeHistoryModalBtn.addEventListener("click", closeHistoryModal);
  closeHistoryFooterBtn.addEventListener("click", closeHistoryModal);

  async function init() {
    const saved = loadSavedSession();
    if (saved) {
      state.accessToken = saved.accessToken;
      state.userLabel = saved.userLabel || "Google User";
      state.spreadsheetId = saved.spreadsheetId || "";
      try {
        if (!state.spreadsheetId) {
          await findOrCreateSpreadsheet();
        } else {
          await ensureTabsAndHeaders();
        }
        showAppView();
        await loadAllCases();
        return;
      } catch (_) {
        state.accessToken = "";
        state.spreadsheetId = "";
        clearSavedSession();
      }
    }

    if (AUTH_BACKEND_URL && (await refreshAccessTokenFromBackend())) {
      try {
        await loadUserLabel();
        await findOrCreateSpreadsheet();
        saveSession(3600);
        showAppView();
        await loadAllCases();
        return;
      } catch (_) {
        state.accessToken = "";
        state.spreadsheetId = "";
        clearSavedSession();
      }
    }

    showLoginView();
  }

  init();
})();
