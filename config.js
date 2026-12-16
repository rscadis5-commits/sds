// Ganti URL di bawah ini dengan Web App URL hasil Deploy Google Apps Script Anda
const API_URL = "https://script.google.com/macros/s/AKfycbwC4j0pQSd7UzIhGTy3OYhzkVAlnZkI2BFEBKT8ZEIrsFnpRFztSYF33A1BAZbiVPBF/exec";

const TOKEN_KEY = "sds_token";
const USER_KEY = "sds_user";
const MASTER_CACHE_KEY = "sds_masters_cache_v1";
const MASTER_CACHE_TTL_MS = 1000 * 60 * 10; // 10 menit

function getToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

function getCurrentUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function setSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token || "");
  localStorage.setItem(USER_KEY, JSON.stringify(user || null));
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  clearCachedMasters();
}

function getCachedMasters() {
  try {
    const raw = sessionStorage.getItem(MASTER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.data || Date.now() - parsed.savedAt > MASTER_CACHE_TTL_MS) {
      return null;
    }
    return parsed.data;
  } catch (_) {
    return null;
  }
}

function setCachedMasters(masters) {
  if (!masters) return;
  try {
    sessionStorage.setItem(
      MASTER_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), data: masters })
    );
  } catch (_) {}
}

function clearCachedMasters() {
  try {
    sessionStorage.removeItem(MASTER_CACHE_KEY);
  } catch (_) {}
}

function isAdminUser(user = null) {
  const u = user || getCurrentUser();
  const role = String((u && u.role) || "").trim().toLowerCase();
  return role === "admin" || role.includes("admin");
}

function getDefaultHomePage(user = null) {
  return isAdminUser(user) ? "./index.html" : "./generate_qr.html";
}

function requireAuthOrRedirect() {
  const token = getToken();
  const user = getCurrentUser();
  if (!token || !user) {
    window.location.href = "./login.html";
    return null;
  }
  return user;
}

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function ensureFixedTopbarStyle() {
  if (document.getElementById("sds-fixed-topbar-style")) return;
  const st = document.createElement("style");
  st.id = "sds-fixed-topbar-style";
  st.textContent = `
    .topbar {
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      right: 0 !important;
      width: 100%;
      box-sizing: border-box;
      z-index: 9999;
      box-shadow: 0 2px 6px rgba(3, 105, 161, 0.08);
    }
  `;
  document.head.appendChild(st);
}

function syncFixedTopbarOffset() {
  const topbar = document.querySelector(".topbar");
  if (!topbar) return;
  document.body.style.paddingTop = topbar.offsetHeight + "px";
}

function renderTopbar(activePage) {
  ensureFixedTopbarStyle();
  requestAnimationFrame(syncFixedTopbarOffset);
  if (!window.__sdsTopbarResizeBound) {
    window.__sdsTopbarResizeBound = true;
    window.addEventListener("resize", syncFixedTopbarOffset);
  }

  const user = getCurrentUser();
  if (!user) return "";
  const isAdmin = isAdminUser(user);
  const canUsers = isAdmin || String(user.nik).trim() === "123456";
  const brandHref = getDefaultHomePage(user);

  return `
    <header class="topbar">
      <a href="${brandHref}" class="menu-brand">
        <img src="./adf.JPG" alt="Logo ADF" class="menu-logo" onerror="this.style.display='none'" />
        <span>SDS Management</span>
      </a>
      <nav class="nav-links">
        ${isAdmin ? `<a href="./index.html" class="${activePage === "index" ? "active" : ""}">Master SDS</a>` : ""}
        <a href="./generate_qr.html" class="${activePage === "generate_qr" ? "active" : ""}">Generate QR</a>
        <a href="./dashboard.html" class="${activePage === "dashboard" ? "active" : ""}">Dashboard</a>
        <a href="./report.html" class="${activePage === "report" ? "active" : ""}">Laporan</a>
        ${isAdmin ? `<a href="./master_org.html" class="${activePage === "master_org" ? "active" : ""}">Master Org &amp; Facility</a>` : ""}
        ${canUsers ? `<a href="./users.html" class="${activePage === "users" ? "active" : ""}">Manajemen User</a>` : ""}
        <a href="#" onclick="logoutApp(); return false;">Logout (${escapeHtml(user.name)} / ${escapeHtml(user.role)})</a>
      </nav>
    </header>
  `;
}

async function logoutApp() {
  try {
    await callApi("logout", {}, "POST");
  } catch (_) {}
  clearSession();
  window.location.href = "./login.html";
}

async function callApi(action, payload = {}, method = "POST") {
  const token = getToken();
  if (method === "GET") {
    const url = new URL(API_URL);
    url.searchParams.set("action", action);
    url.searchParams.set("_ts", String(Date.now()));
    if (token) url.searchParams.set("token", token);
    Object.entries(payload || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(k, String(v));
      }
    });
    const res = await fetch(url.toString(), { method: "GET", cache: "no-store" });
    return await res.json();
  }

  const body = JSON.stringify({ action, token, ...payload });
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body
  });
  return await res.json();
}

function groupByParentId(items = []) {
  const map = new Map();
  items.forEach((item) => {
    const key = String(item.parent_id ?? "");
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  });
  return map;
}

function populateCascade(parentSelect, childSelect, defaultLabel, itemsOrGroupedMap) {
  if (!childSelect) return;
  const pid = parentSelect ? String(parentSelect.value || "") : "";
  const prevVal = childSelect.value;

  let filtered = [];
  if (pid) {
    if (itemsOrGroupedMap instanceof Map) {
      filtered = itemsOrGroupedMap.get(pid) || [];
    } else {
      filtered = (itemsOrGroupedMap || []).filter((x) => String(x.parent_id) === pid);
    }
  }

  const html = [`<option value="">${escapeHtml(defaultLabel)}</option>`];
  for (let i = 0; i < filtered.length; i++) {
    const x = filtered[i];
    html.push(`<option value="${escapeHtml(x.id)}">${escapeHtml(x.label)}</option>`);
  }
  childSelect.innerHTML = html.join("");

  if (prevVal && filtered.some((x) => String(x.id) === String(prevVal))) {
    childSelect.value = prevVal;
  }
}

function bindFacilityCascade(pEl, gEl, lnEl, lEl, masters, prefix = "-- Pilih ") {
  if (!pEl || !gEl || !lnEl || !lEl) return;

  const gdgMap = groupByParentId(
    (masters.gedung || []).map((g) => ({ id: g.id, label: g.nama_gedung, parent_id: g.plant_id }))
  );
  const lnMap = groupByParentId(
    (masters.line || []).map((ln) => ({ id: ln.id, label: ln.nama_line, parent_id: ln.gedung_id }))
  );
  const locMap = groupByParentId(
    (masters.lokasi || []).map((l) => ({ id: l.id, label: l.nama_lokasi, parent_id: l.line_id }))
  );

  const plants = masters.plant || [];
  const plantOpts = [`<option value="">${escapeHtml(prefix)}Plant</option>`];
  for (let i = 0; i < plants.length; i++) {
    const p = plants[i];
    plantOpts.push(`<option value="${escapeHtml(p.id)}">${escapeHtml(p.nama_plant)}</option>`);
  }
  pEl.innerHTML = plantOpts.join("");

  pEl.onchange = () => {
    populateCascade(pEl, gEl, `${prefix}Gedung`, gdgMap);
    populateCascade(gEl, lnEl, `${prefix}Line`, lnMap);
    populateCascade(lnEl, lEl, `${prefix}Lokasi`, locMap);
  };
  gEl.onchange = () => {
    populateCascade(gEl, lnEl, `${prefix}Line`, lnMap);
    populateCascade(lnEl, lEl, `${prefix}Lokasi`, locMap);
  };
  lnEl.onchange = () => {
    populateCascade(lnEl, lEl, `${prefix}Lokasi`, locMap);
  };

  populateCascade(pEl, gEl, `${prefix}Gedung`, gdgMap);
  populateCascade(gEl, lnEl, `${prefix}Line`, lnMap);
  populateCascade(lnEl, lEl, `${prefix}Lokasi`, locMap);
}
