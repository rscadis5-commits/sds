const APP_CONFIG = {
  // Ganti dengan URL Web App Google Apps Script Anda
  API_URL: "https://script.google.com/macros/s/AKfycbxwIn_1MG_HLwnkQbXE2hi7rMBqAIkZTnapi1DUPknQ8wOkRfiE-A9m6fONTk1_lkDI/exec",
  // Opsional: URL logo ADF di repo GitHub / eksternal, atau kosongkan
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
  const user = getCurrentUser();
  const showUsers = user && (user.role === "admin" || String(user.nik) === "123456");
  const showAdmin = user && user.role === "admin";
  return `
    <header class="topbar">
      <div class="inline">
        <a href="./index.html" class="menu-brand">
          <img src="${APP_CONFIG.LOGO_URL}" alt="Logo ADF" class="menu-logo" onerror="this.style.display='none'" />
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
