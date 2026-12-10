const APP_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbz7bA62q88ZE8cywiaLfS8-dej1pMvacWJSGcLd1qzeoiesmbC7JCs9ktv-azpH14ul/exec",
  LOGO_URL: "./adf.JPG"
};

function getToken() {
  return sessionStorage.getItem("sds_token") || localStorage.getItem("sds_token") || "";
}

function getCurrentUser() {
  try {
    return JSON.parse(sessionStorage.getItem("sds_user") || localStorage.getItem("sds_user") || "null");
  } catch (_) {
    return null;
  }
}

function saveSession(token, user) {
  sessionStorage.setItem("sds_token", token);
  sessionStorage.setItem("sds_user", JSON.stringify(user));
  localStorage.setItem("sds_token", token);
  localStorage.setItem("sds_user", JSON.stringify(user));
}

function clearSession() {
  sessionStorage.removeItem("sds_token");
  sessionStorage.removeItem("sds_user");
  localStorage.removeItem("sds_token");
  localStorage.removeItem("sds_user");
}

function ensureFixedTopbarStyle() {
  if (document.getElementById("sds-fixed-topbar-style")) return;
  const style = document.createElement("style");
  style.id = "sds-fixed-topbar-style";
  style.textContent = `
    body { padding-top: 64px; }
    .topbar {
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      right: 0 !important;
      width: 100% !important;
      box-sizing: border-box !important;
      z-index: 9999 !important;
    }
    @media print {
      body { padding-top: 0 !important; }
      .topbar { display: none !important; }
    }
  `;
  document.head.appendChild(style);
}

function syncTopbarOffset() {
  ensureFixedTopbarStyle();
  const tb = document.querySelector(".topbar");
  if (tb && tb.offsetHeight > 0) {
    document.body.style.paddingTop = tb.offsetHeight + "px";
  }
}

window.addEventListener("DOMContentLoaded", () => {
  syncTopbarOffset();
  setTimeout(syncTopbarOffset, 150);
});
window.addEventListener("load", syncTopbarOffset);
window.addEventListener("resize", syncTopbarOffset);

async function callApi(action, payload = {}, method = "GET") {
  const token = getToken();
  const frontendUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, "");

  if (method === "GET") {
    const url = new URL(APP_CONFIG.API_URL);
    url.searchParams.set("action", action);
    if (token) url.searchParams.set("token", token);
    url.searchParams.set("frontend_url", frontendUrl);
    Object.entries(payload).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v) !== "") {
        url.searchParams.set(k, String(v));
      }
    });
    const res = await fetch(url.toString(), { method: "GET" });
    const data = await res.json();
    if (data.error === "UNAUTHORIZED") {
      clearSession();
      window.location.href = "./login.html";
      throw new Error(data.message);
    }
    return data;
  }

  const res = await fetch(APP_CONFIG.API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(Object.assign({ action, token, frontend_url: frontendUrl }, payload))
  });
  const data = await res.json();
  if (data.error === "UNAUTHORIZED") {
    clearSession();
    window.location.href = "./login.html";
    throw new Error(data.message);
  }
  return data;
}

function requireAuthOrRedirect() {
  const user = getCurrentUser();
  if (!getToken() || !user) {
    window.location.href = "./login.html";
    return null;
  }
  return user;
}

function renderTopbar(activePage) {
  ensureFixedTopbarStyle();
  setTimeout(syncTopbarOffset, 0);

  const user = getCurrentUser();
  const showUsers = user && (user.role === "admin" || String(user.nik) === "123456");
  const showAdmin = user && user.role === "admin";
  return `
    <header class="topbar">
      <div class="inline">
        <a href="./index.html" class="menu-brand">
          <img src="${APP_CONFIG.LOGO_URL}" alt="Logo ADF" class="menu-logo" onload="syncTopbarOffset()" onerror="this.style.display='none'; syncTopbarOffset();" />
          <span>SDS Management</span>
        </a>
        <nav class="nav-links">
          <a href="./index.html" class="${activePage === "index" ? "active" : ""}">Data &amp; Request SDS</a>
          <a href="./dashboard.html" class="${activePage === "dashboard" ? "active" : ""}">Dashboard</a>
          <a href="./report.html" class="${activePage === "report" ? "active" : ""}">Report</a>
          ${showAdmin ? `<a href="./master_org.html" class="${activePage === "master_org" ? "active" : ""}">Master Org &amp; Facility</a>` : ""}
          ${showUsers ? `<a href="./users.html" class="${activePage === "users" ? "active" : ""}">Users</a>` : ""}
        </nav>
      </div>
      ${user ? `
        <div class="inline">
          <span style="font-size:13px; font-weight:600; color:#0369a1;">${escapeHtml(user.name)} (${escapeHtml(user.nik)})</span>
          <button type="button" class="btn btn-gray" onclick="logoutApp()">Logout</button>
        </div>` : ""}
    </header>
  `;
}

async function logoutApp() {
  try { await callApi("logout", {}, "POST"); } catch (_) {}
  clearSession();
  window.location.href = "./login.html";
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function populateCascade(parentSelect, childSelect, emptyLabel, allChildren, presetVal = "") {
  const pVal = parentSelect.value;
  childSelect.innerHTML = `<option value="">${escapeHtml(emptyLabel)}</option>`;
  const list = pVal ? allChildren.filter((x) => String(x.parent_id) === String(pVal)) : allChildren;
  list.forEach((item) => {
    const opt = document.createElement("option");
    opt.value = item.id;
    opt.textContent = item.label;
    if (presetVal && String(item.id) === String(presetVal)) opt.selected = true;
    childSelect.appendChild(opt);
  });
}

function bindFacilityCascade(pEl, gEl, lnEl, lEl, masters, prefix = "-- Pilih ") {
  const allGdgs = (masters.gedung || []).map((g) => ({ id: g.id, label: g.nama_gedung, parent_id: g.plant_id }));
  const allLines = (masters.line || []).map((ln) => ({ id: ln.id, label: ln.nama_line, parent_id: ln.gedung_id }));
  const allLocs = (masters.lokasi || []).map((l) => ({ id: l.id, label: l.nama_lokasi, parent_id: l.line_id }));

  pEl.innerHTML = `<option value="">${prefix}Plant</option>` +
    (masters.plant || []).map((p) => `<option value="${p.id}">${escapeHtml(p.nama_plant)}</option>`).join("");

  const syncFromPlant = () => {
    populateCascade(pEl, gEl, `${prefix}Gedung`, allGdgs);
    populateCascade(gEl, lnEl, `${prefix}Line`, allLines);
    populateCascade(lnEl, lEl, `${prefix}Lokasi`, allLocs);
  };
  const syncFromGedung = () => {
    populateCascade(gEl, lnEl, `${prefix}Line`, allLines);
    populateCascade(lnEl, lEl, `${prefix}Lokasi`, allLocs);
  };
  const syncFromLine = () => {
    populateCascade(lnEl, lEl, `${prefix}Lokasi`, allLocs);
  };

  pEl.onchange = syncFromPlant;
  gEl.onchange = syncFromGedung;
  lnEl.onchange = syncFromLine;
  syncFromPlant();
}
