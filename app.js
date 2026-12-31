(function () {
  "use strict";

  const CONFIG = window.APP_CONFIG || {};
  const APPS_SCRIPT_URL = (CONFIG.APPS_SCRIPT_URL || "").trim();
  const IS_LIVE = APPS_SCRIPT_URL.length > 0;
  const SESSION_STORAGE_KEY = "ps_case_session_token";

  // Single made-up user & sample cases used only in Demo Mode (when APPS_SCRIPT_URL is blank)
  const DEMO_USER = {
    username: "station",
    password: "station123",
    display_name: "Station Officer"
  };
  const DEMO_SESSIONS = {};

  const DEMO_CASES = [
    {
      sl_no: 1,
      register_no: "REG-2026-001",
      complainant_and_address: "Aarav Sharma, 14 Lakeview Road, Sector 4",
      case_date: "12-01-2026",
      opponent: "Vikram Nair",
      gist_of_case: "Dispute regarding boundary wall encroachment.",
      police_station: "Central Station",
      case_status: "Pending",
      created_at: "12-01-2026 10:15:00",
      updated_at: "12-01-2026 10:15:00"
    },
    {
      sl_no: 2,
      register_no: "REG-2026-002",
      complainant_and_address: "Priya Menon, 22 MG Road, Apt 3B",
      case_date: "18-01-2026",
      opponent: "Unknown",
      gist_of_case: "Reported missing bicycle from apartment parking.",
      police_station: "North Station",
      case_status: "Closed",
      created_at: "18-01-2026 14:20:00",
      updated_at: "25-01-2026 16:40:00"
    },
    {
      sl_no: 3,
      register_no: "REG-2026-001",
      complainant_and_address: "Rohan Verma, 88 Market Street",
      case_date: "02-02-2026",
      opponent: "Suresh Traders",
      gist_of_case: "Noise complaint during late night loading.",
      police_station: "East Station",
      case_status: "Pending",
      created_at: "02-02-2026 09:05:00",
      updated_at: "02-02-2026 09:05:00"
    },
    {
      sl_no: 4,
      register_no: "REG-2026-003",
      complainant_and_address: "Neha Kulkarni, 7 Hilltop Colony",
      case_date: "14-02-2026",
      opponent: "Karan Joshi",
      gist_of_case: "Minor vehicle fender-bender near main signal.",
      police_station: "Central Station",
      case_status: "Closed",
      created_at: "14-02-2026 11:30:00",
      updated_at: "20-02-2026 17:10:00"
    }
  ];

  const DEMO_HISTORY = [
    {
      history_id: 1,
      sl_no: 1,
      register_no: "REG-2026-001",
      police_station: "Central Station",
      action: "INSERT",
      changed_by: "Station Officer",
      changed_at: "12-01-2026 10:15:00",
      changes: {
        register_no: { old: null, new: "REG-2026-001" },
        case_status: { old: null, new: "Pending" }
      }
    },
    {
      history_id: 2,
      sl_no: 2,
      register_no: "REG-2026-002",
      police_station: "North Station",
      action: "UPDATE",
      changed_by: "Station Officer",
      changed_at: "25-01-2026 16:40:00",
      changes: {
        case_status: { old: "Pending", new: "Closed" }
      }
    }
  ];

  const state = {
    token: sessionStorage.getItem(SESSION_STORAGE_KEY) || "",
    user: null,
    cases: [],
    filteredCases: [],
    currentPage: 1,
    pageSize: 10,
    stationFilter: "",
    statusFilter: "",
    lastSearchQuery: ""
  };

  // DOM Elements
  const connectionBadge = document.getElementById("connection-badge");
  const userControls = document.getElementById("user-controls");
  const userBadge = document.getElementById("user-badge");
  const refreshBtn = document.getElementById("refresh-btn");
  const logoutBtn = document.getElementById("logout-btn");

  const loginView = document.getElementById("login-view");
  const loginForm = document.getElementById("login-form");
  const loginUsername = document.getElementById("login-username");
  const loginPassword = document.getElementById("login-password");
  const loginError = document.getElementById("login-error");
  const loginSubmitBtn = document.getElementById("login-submit-btn");
  const demoAccountsBox = document.getElementById("demo-accounts-box");

  const appView = document.getElementById("app-view");
  const globalAlert = document.getElementById("global-alert");

  const searchForm = document.getElementById("search-form");
  const searchInput = document.getElementById("search-register-input");
  const clearSearchBtn = document.getElementById("clear-search-btn");
  const searchResultsContainer = document.getElementById("search-results-container");

  const toggleAddFormBtn = document.getElementById("toggle-add-form-btn");
  const addCaseForm = document.getElementById("add-case-form");
  const addSubmitBtn = document.getElementById("add-submit-btn");

  const filterStation = document.getElementById("filter-station");
  const filterStatus = document.getElementById("filter-status");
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

  function showGlobalAlert(message, type) {
    globalAlert.textContent = message;
    globalAlert.className = `alert ${type === "error" ? "alert-error" : "alert-success"}`;
    globalAlert.classList.remove("hidden");
  }

  function hideGlobalAlert() {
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

  // ---------- Auth & API Layer ----------

  function demoRequireUser() {
    const u = DEMO_SESSIONS[state.token];
    if (!u) throw new Error("Unauthorized. Please sign in.");
    return u;
  }

  async function fetchJson(url, options) {
    let res;
    try {
      res = await fetch(url, options);
    } catch (_) {
      throw new Error(
        "Cannot reach Google Apps Script. Make sure the Web App is deployed with 'Execute as: Me' and 'Who has access: Anyone', and open the app via GitHub Pages or a local server (not file://)."
      );
    }
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      if (res.status === 401 || res.status === 403) {
        throw new Error(
          "Google Apps Script returned 401 Unauthorized. Redeploy the Web App with 'Who has access: Anyone'."
        );
      }
      throw new Error(`Unexpected response from server (HTTP ${res.status}).`);
    }
    return data;
  }

  async function apiLogin(username, password) {
    if (!IS_LIVE) {
      if (norm(username) !== norm(DEMO_USER.username) || password !== DEMO_USER.password) {
        throw new Error("Invalid username or password.");
      }
      const token = "demo-" + Math.random().toString(36).slice(2);
      const userObj = {
        username: DEMO_USER.username,
        display_name: DEMO_USER.display_name
      };
      DEMO_SESSIONS[token] = userObj;
      return { token, user: userObj };
    }

    const data = await fetchJson(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "login", username, password })
    });
    if (!data.ok) throw new Error(data.error || "Sign in failed");
    return { token: data.token, user: data.user };
  }

  async function apiMe() {
    if (!state.token) return null;
    if (!IS_LIVE) {
      return DEMO_SESSIONS[state.token] || null;
    }
    const data = await fetchJson(`${APPS_SCRIPT_URL}?action=me&token=${encodeURIComponent(state.token)}`);
    if (!data.ok) return null;
    return data.user;
  }

  async function apiLogout() {
    if (!state.token) return;
    if (!IS_LIVE) {
      delete DEMO_SESSIONS[state.token];
      return;
    }
    await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "logout", token: state.token })
    });
  }

  async function apiListCases() {
    if (!IS_LIVE) {
      demoRequireUser();
      return DEMO_CASES.map((c) => ({ ...c }));
    }
    const data = await fetchJson(`${APPS_SCRIPT_URL}?action=list&token=${encodeURIComponent(state.token)}`);
    if (!data.ok) throw new Error(data.error || "Failed to load cases");
    return data.cases || [];
  }

  async function apiAddCase(record) {
    if (!IS_LIVE) {
      const user = demoRequireUser();
      const dup = DEMO_CASES.find(
        (c) =>
          norm(c.register_no) === norm(record.register_no) &&
          norm(c.police_station) === norm(record.police_station)
      );
      if (dup) {
        throw new Error(
          `Register No "${record.register_no}" already exists for Police Station "${record.police_station || "(Unspecified)"}".`
        );
      }
      const nextSl = DEMO_CASES.reduce((max, c) => Math.max(max, Number(c.sl_no) || 0), 0) + 1;
      const ts = nowTimestamp();
      const created = {
        sl_no: nextSl,
        register_no: record.register_no,
        complainant_and_address: record.complainant_and_address,
        case_date: formatDisplayDate(record.case_date),
        opponent: record.opponent,
        gist_of_case: record.gist_of_case,
        police_station: record.police_station,
        case_status: record.case_status,
        created_at: ts,
        updated_at: ts
      };
      DEMO_CASES.push(created);
      DEMO_HISTORY.push({
        history_id: DEMO_HISTORY.length + 1,
        sl_no: nextSl,
        register_no: created.register_no,
        police_station: created.police_station,
        action: "INSERT",
        changed_by: user.display_name || user.username,
        changed_at: ts,
        changes: {
          register_no: { old: null, new: created.register_no },
          complainant_and_address: { old: null, new: created.complainant_and_address },
          case_date: { old: null, new: created.case_date },
          opponent: { old: null, new: created.opponent },
          gist_of_case: { old: null, new: created.gist_of_case },
          police_station: { old: null, new: created.police_station },
          case_status: { old: null, new: created.case_status }
        }
      });
      return created;
    }

    const data = await fetchJson(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "add", token: state.token, record })
    });
    if (!data.ok) throw new Error(data.error || "Failed to add case");
    return data.record;
  }

  async function apiUpdateCase(record) {
    if (!IS_LIVE) {
      const user = demoRequireUser();
      const idx = DEMO_CASES.findIndex((c) => Number(c.sl_no) === Number(record.sl_no));
      if (idx === -1) throw new Error(`Case Sl. No ${record.sl_no} not found.`);

      const dup = DEMO_CASES.find(
        (c) =>
          Number(c.sl_no) !== Number(record.sl_no) &&
          norm(c.register_no) === norm(record.register_no) &&
          norm(c.police_station) === norm(record.police_station)
      );
      if (dup) {
        throw new Error(
          `Register No "${record.register_no}" already exists for Police Station "${record.police_station || "(Unspecified)"}".`
        );
      }

      const oldRec = DEMO_CASES[idx];
      const formattedDate = formatDisplayDate(record.case_date);
      const ts = nowTimestamp();
      const updated = {
        ...oldRec,
        register_no: record.register_no,
        complainant_and_address: record.complainant_and_address,
        case_date: formattedDate,
        opponent: record.opponent,
        gist_of_case: record.gist_of_case,
        police_station: record.police_station,
        case_status: record.case_status,
        updated_at: ts
      };

      const diff = {};
      [
        "register_no",
        "complainant_and_address",
        "case_date",
        "opponent",
        "gist_of_case",
        "police_station",
        "case_status"
      ].forEach((k) => {
        if (String(oldRec[k] || "") !== String(updated[k] || "")) {
          diff[k] = { old: oldRec[k] || "", new: updated[k] || "" };
        }
      });

      DEMO_CASES[idx] = updated;
      if (Object.keys(diff).length > 0) {
        DEMO_HISTORY.push({
          history_id: DEMO_HISTORY.length + 1,
          sl_no: updated.sl_no,
          register_no: updated.register_no,
          police_station: updated.police_station,
          action: "UPDATE",
          changed_by: user.display_name || user.username,
          changed_at: ts,
          changes: diff
        });
      }
      return updated;
    }

    const data = await fetchJson(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "update", token: state.token, record })
    });
    if (!data.ok) throw new Error(data.error || "Failed to update case");
    return data.record;
  }

  async function apiGetHistory(slNo) {
    if (!IS_LIVE) {
      demoRequireUser();
      return DEMO_HISTORY.filter((h) => Number(h.sl_no) === Number(slNo)).slice().reverse();
    }
    const data = await fetchJson(
      `${APPS_SCRIPT_URL}?action=history&token=${encodeURIComponent(state.token)}&sl_no=${encodeURIComponent(slNo)}`
    );
    if (!data.ok) throw new Error(data.error || "Failed to load history");
    return data.history || [];
  }

  // ---------- View State ----------

  function showLoginView() {
    loginView.classList.remove("hidden");
    appView.classList.add("hidden");
    userControls.classList.add("hidden");
    loginError.classList.add("hidden");
    loginForm.reset();
  }

  function showAppView() {
    loginView.classList.add("hidden");
    appView.classList.remove("hidden");
    userControls.classList.remove("hidden");
    userBadge.textContent = state.user.display_name || state.user.username;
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
    state.filteredCases = state.cases.filter((c) => {
      if (state.stationFilter && (c.police_station || "").trim() !== state.stationFilter) {
        return false;
      }
      if (state.statusFilter && c.case_status !== state.statusFilter) {
        return false;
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
      tr.appendChild(createEl("td", "", rec.sl_no));
      tr.appendChild(createEl("td", "", rec.register_no));
      tr.appendChild(createEl("td", "", formatDisplayDate(rec.case_date)));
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
      top.appendChild(createEl("strong", "", `Sl. ${rec.sl_no} • ${rec.register_no}`));
      top.appendChild(createStatusBadge(rec.case_status));
      card.appendChild(top);

      const meta = createEl("div", "mobile-case-meta");
      meta.appendChild(createEl("div", "", `Date: ${formatDisplayDate(rec.case_date)}`));
      meta.appendChild(createEl("div", "", `Station: ${rec.police_station || "-"}`));
      meta.appendChild(createEl("div", "", `Complainant: ${rec.complainant_and_address}`));
      if (rec.opponent) meta.appendChild(createEl("div", "", `Opponent: ${rec.opponent}`));
      if (rec.gist_of_case) meta.appendChild(createEl("div", "", `Gist: ${rec.gist_of_case}`));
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

  function renderSearchResults(query) {
    const q = norm(query);
    searchResultsContainer.textContent = "";

    if (!q) {
      searchResultsContainer.classList.add("hidden");
      clearSearchBtn.classList.add("hidden");
      return;
    }

    clearSearchBtn.classList.remove("hidden");
    searchResultsContainer.classList.remove("hidden");

    const matches = state.cases.filter((c) => norm(c.register_no).includes(q));

    if (matches.length === 0) {
      searchResultsContainer.appendChild(
        createEl("div", "hint", `No records found matching Register No "${query}".`)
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
        createEl("strong", "", `Sl. No ${rec.sl_no} — ${rec.register_no} (${rec.police_station || "Unspecified Station"})`)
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
        ["Date", formatDisplayDate(rec.case_date)],
        ["Police Station", rec.police_station || "-"],
        ["Opponent", rec.opponent || "-"],
        ["Complainant and Address", rec.complainant_and_address],
        ["Gist of Case", rec.gist_of_case || "-"]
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

    document.getElementById("edit-sl-no").value = rec.sl_no;
    document.getElementById("edit-sl-display").value = rec.sl_no;
    document.getElementById("edit-register-no").value = rec.register_no || "";
    document.getElementById("edit-case-date").value = toInputDate(rec.case_date);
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
    historyModalTitle.textContent = `Change History — Sl. No ${rec.sl_no} (${rec.register_no})`;
    historyModalBody.textContent = "Loading history...";
    historyModal.classList.remove("hidden");

    try {
      const entries = await apiGetHistory(rec.sl_no);
      historyModalBody.textContent = "";

      if (entries.length === 0) {
        historyModalBody.appendChild(createEl("p", "hint", "No history entries recorded yet."));
        return;
      }

      entries.forEach((entry) => {
        const box = createEl("div", "history-entry");
        const head = createEl("div", "history-entry-head");
        head.appendChild(createEl("span", "", `${entry.action} by ${entry.changed_by || "Station Officer"}`));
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
      "Sl. No": r.sl_no,
      "Register No": r.register_no,
      "Complainant and Address": r.complainant_and_address,
      "Date": formatDisplayDate(r.case_date),
      "Opponent": r.opponent || "",
      "Gist of Case": r.gist_of_case || "",
      "Police Station": r.police_station || "",
      "Case Status": r.case_status || "Pending"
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
      state.cases = list.sort((a, b) => Number(a.sl_no) - Number(b.sl_no));
      populateStationFilter();
      applyFilters();
      if (state.lastSearchQuery) {
        renderSearchResults(state.lastSearchQuery);
      }
    } catch (err) {
      showGlobalAlert(err.message || "Unable to load case records.", "error");
    }
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.classList.add("hidden");
    loginSubmitBtn.disabled = true;
    loginSubmitBtn.textContent = "Signing in...";

    try {
      const { token, user } = await apiLogin(loginUsername.value.trim(), loginPassword.value);
      state.token = token;
      state.user = user;
      sessionStorage.setItem(SESSION_STORAGE_KEY, token);
      showAppView();
      await loadAllCases();
    } catch (err) {
      loginError.textContent = err.message || "Sign in failed.";
      loginError.classList.remove("hidden");
    } finally {
      loginSubmitBtn.disabled = false;
      loginSubmitBtn.textContent = "Sign In";
    }
  });

  logoutBtn.addEventListener("click", async () => {
    try {
      await apiLogout();
    } catch (_) {
      // Ignore logout network error
    }
    state.token = "";
    state.user = null;
    state.cases = [];
    state.filteredCases = [];
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    hideGlobalAlert();
    closeEditModal();
    closeHistoryModal();
    showLoginView();
  });

  toggleAddFormBtn.addEventListener("click", () => {
    const isHidden = addCaseForm.classList.toggle("hidden");
    toggleAddFormBtn.textContent = isHidden ? "Show Form" : "Hide Form";
    toggleAddFormBtn.setAttribute("aria-expanded", String(!isHidden));
  });

  addCaseForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideGlobalAlert();
    clearFormErrors("add");

    const registerNo = document.getElementById("add-register-no").value.trim();
    const caseDate = document.getElementById("add-case-date").value.trim();
    const complainant = document.getElementById("add-complainant").value.trim();
    const policeStation = document.getElementById("add-police-station").value.trim();
    const opponent = document.getElementById("add-opponent").value.trim();
    const gist = document.getElementById("add-gist").value.trim();
    const status = document.getElementById("add-case-status").value;

    let valid = true;
    if (!registerNo) {
      setFieldError("add-register-no", "Register No is required.");
      valid = false;
    }
    if (!caseDate) {
      setFieldError("add-case-date", "Date is required.");
      valid = false;
    }
    if (!complainant) {
      setFieldError("add-complainant", "Complainant and Address is required.");
      valid = false;
    }
    if (!valid) return;

    addSubmitBtn.disabled = true;
    addSubmitBtn.textContent = "Saving...";
    try {
      const saved = await apiAddCase({
        register_no: registerNo,
        case_date: caseDate,
        complainant_and_address: complainant,
        police_station: policeStation,
        opponent,
        gist_of_case: gist,
        case_status: status
      });
      addCaseForm.reset();
      document.getElementById("add-case-status").value = "Pending";
      await loadAllCases();
      showGlobalAlert(`Case saved successfully (Sl. No ${saved.sl_no}, Register No ${saved.register_no}).`, "success");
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

    const slNo = Number(document.getElementById("edit-sl-no").value);
    const registerNo = document.getElementById("edit-register-no").value.trim();
    const caseDate = document.getElementById("edit-case-date").value.trim();
    const complainant = document.getElementById("edit-complainant").value.trim();
    const policeStation = document.getElementById("edit-police-station").value.trim();
    const opponent = document.getElementById("edit-opponent").value.trim();
    const gist = document.getElementById("edit-gist").value.trim();
    const status = document.getElementById("edit-case-status").value;

    let valid = true;
    if (!registerNo) {
      setFieldError("edit-register-no", "Register No is required.");
      valid = false;
    }
    if (!caseDate) {
      setFieldError("edit-case-date", "Date is required.");
      valid = false;
    }
    if (!complainant) {
      setFieldError("edit-complainant", "Complainant and Address is required.");
      valid = false;
    }
    if (!valid) return;

    editSubmitBtn.disabled = true;
    editSubmitBtn.textContent = "Saving...";
    try {
      const updated = await apiUpdateCase({
        sl_no: slNo,
        register_no: registerNo,
        case_date: caseDate,
        complainant_and_address: complainant,
        police_station: policeStation,
        opponent,
        gist_of_case: gist,
        case_status: status
      });
      closeEditModal();
      await loadAllCases();
      showGlobalAlert(`Case Sl. No ${updated.sl_no} updated successfully.`, "success");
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
    state.lastSearchQuery = searchInput.value.trim();
    renderSearchResults(state.lastSearchQuery);
  });

  clearSearchBtn.addEventListener("click", () => {
    searchInput.value = "";
    state.lastSearchQuery = "";
    renderSearchResults("");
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

  pageSizeSelect.addEventListener("change", () => {
    state.pageSize = Number(pageSizeSelect.value) || 10;
    state.currentPage = 1;
    applyFilters();
  });

  resetFiltersBtn.addEventListener("click", () => {
    state.stationFilter = "";
    state.statusFilter = "";
    filterStation.value = "";
    filterStatus.value = "";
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

  // ---------- Init ----------

  async function init() {
    if (IS_LIVE) {
      connectionBadge.textContent = "Google Sheets Live";
      connectionBadge.className = "connection-badge live";
    } else {
      connectionBadge.textContent = "Demo Mode (Local Sample Data)";
      connectionBadge.className = "connection-badge demo";
      demoAccountsBox.classList.remove("hidden");
    }

    if (state.token) {
      try {
        const user = await apiMe();
        if (user) {
          state.user = user;
          showAppView();
          await loadAllCases();
          return;
        }
      } catch (_) {
        // Invalid or expired session
      }
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      state.token = "";
    }
    showLoginView();
  }

  init();
})();
