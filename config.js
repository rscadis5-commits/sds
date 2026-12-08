const SDS_CONFIG = {
  // Ganti dengan URL Web App Google Apps Script Anda (berakhiran /exec)
  API_URL: "https://script.google.com/macros/s/AKfycbxYQ8uGuG35Fv_Wwc8n9BSjtKfh2JYtOdzIQU7-gahthlxc32vA8--7Vszz5IVOji3w/exec",
  APP_NAME: "SDS Management",
  LOGO_URL: "./adf.JPG", // Ganti jika path/nama file logo Anda berbeda
  SESSION_KEY: "sds_user_session"
};

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getSessionUser() {
  try {
    const raw = localStorage.getItem(SDS_CONFIG.SESSION_KEY) || sessionStorage.getItem(SDS_CONFIG.SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function requireAuthOrRedirect(loginPage = "./login.html") {
  const user = getSessionUser();
  if (!user && typeof window.SDS_REQUIRE_AUTH !== "undefined" && window.SDS_REQUIRE_AUTH) {
    window.location.href = loginPage;
    return null;
  }
  return user || { nama: "User", nik: "-" };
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
    .menu-logo {
      height: 34px;
      width: auto;
      max-width: 96px;
      object-fit: contain;
      background: #ffffff;
      border: 1px solid #bae6fd;
      border-radius: 5px;
      padding: 2px;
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

function renderTopbar(activePage = "index") {
  ensureFixedTopbarStyle();
  setTimeout(syncTopbarOffset, 0);

  const navItems = [
    { key: "index", label: "Data & Request SDS", href: "./index.html" },
    { key: "master", label: "Master Data", href: "./master.html" },
    { key: "scan", label: "Scan QR", href: "./scan.html" },
    { key: "report", label: "Laporan", href: "./report.html" }
  ];

  const linksHtml = navItems
    .map((item) => {
      const cls = item.key === activePage ? ' class="active"' : "";
      return `<a href="${item.href}"${cls}>${escapeHtml(item.label)}</a>`;
    })
    .join("");

  const logoSrc = String(SDS_CONFIG.LOGO_URL || "").trim();
  const logoHtml = logoSrc
    ? `<img src="${escapeHtml(logoSrc)}" alt="Logo ${escapeHtml(SDS_CONFIG.APP_NAME)}" class="menu-logo" onload="syncTopbarOffset()" onerror="this.style.display='none'; syncTopbarOffset();" />`
    : "";

  return `
    <header class="topbar">
      <a href="./index.html" class="menu-brand">
        ${logoHtml}
        <span>${escapeHtml(SDS_CONFIG.APP_NAME)}</span>
      </a>
      <nav class="nav-links">
        ${linksHtml}
      </nav>
    </header>
  `;
}

function populateCascade(parentEl, childEl, placeholderText, items) {
  if (!parentEl || !childEl) return;
  const parentVal = String(parentEl.value || "");
  const prevChildVal = String(childEl.value || "");
  const filtered = (items || []).filter((it) => {
    if (!parentVal) return true;
    return String(it.parent_id ?? "") === parentVal;
  });

  childEl.innerHTML =
    `<option value="">${escapeHtml(placeholderText)}</option>` +
    filtered
      .map((it) => `<option value="${escapeHtml(it.id)}">${escapeHtml(it.label)}</option>`)
      .join("");

  if (prevChildVal && filtered.some((it) => String(it.id) === prevChildVal)) {
    childEl.value = prevChildVal;
  } else {
    childEl.value = "";
  }
}

function bindFacilityCascade(plantEl, gedungEl, lineEl, lokasiEl, masters, prefix = "-- Pilih ") {
  const m = masters || {};
  const allGedung = (m.gedung || []).map((g) => ({
    id: g.id,
    label: g.nama_gedung,
    parent_id: g.plant_id
  }));
  const allLine = (m.line || []).map((ln) => ({
    id: ln.id,
    label: ln.nama_line,
    parent_id: ln.gedung_id
  }));
  const allLokasi = (m.lokasi || []).map((lk) => ({
    id: lk.id,
    label: lk.nama_lokasi,
    parent_id: lk.line_id || lk.gedung_id
  }));

  if (plantEl) {
    plantEl.innerHTML =
      `<option value="">${escapeHtml(prefix)}Plant</option>` +
      (m.plant || [])
        .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.nama_plant)}</option>`)
        .join("");
  }

  const refreshFromPlant = () => {
    populateCascade(plantEl, gedungEl, `${prefix}Gedung`, allGedung);
    refreshFromGedung();
  };

  const refreshFromGedung = () => {
    if (gedungEl && lineEl) {
      populateCascade(gedungEl, lineEl, `${prefix}Line`, allLine);
    }
    refreshFromLineOrGedung();
  };

  const refreshFromLineOrGedung = () => {
    if (!lokasiEl) return;
    const hasLineFilter = lineEl && String(lineEl.value || "") !== "";
    if (hasLineFilter) {
      const lineMatches = allLokasi.filter((lk) => String(lk.parent_id ?? "") === String(lineEl.value));
      lokasiEl.innerHTML =
        `<option value="">${escapeHtml(prefix)}Lokasi</option>` +
        lineMatches
          .map((lk) => `<option value="${escapeHtml(lk.id)}">${escapeHtml(lk.label)}</option>`)
          .join("");
    } else {
      populateCascade(gedungEl, lokasiEl, `${prefix}Lokasi`, allLokasi);
    }
  };

  if (plantEl) plantEl.onchange = refreshFromPlant;
  if (gedungEl) gedungEl.onchange = refreshFromGedung;
  if (lineEl) lineEl.onchange = refreshFromLineOrGedung;

  refreshFromPlant();
}

async function callApi(action, payload = {}, method = "GET") {
  const endpoint = SDS_CONFIG.API_URL;
  if (!endpoint) {
    return { ok: false, message: "API_URL belum dikonfigurasi pada config.js." };
  }

  const user = getSessionUser();
  const params = Object.assign({}, payload, {
    action,
    nik: payload.nik || (user && user.nik) || ""
  });

  try {
    if (method.toUpperCase() === "GET") {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && String(v) !== "") {
          qs.append(k, String(v));
        }
      });
      const sep = endpoint.includes("?") ? "&" : "?";
      const resp = await fetch(`${endpoint}${sep}${qs.toString()}`, {
        method: "GET",
        redirect: "follow"
      });
      const text = await resp.text();
      return JSON.parse(text);
    } else {
      const resp = await fetch(endpoint, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(params)
      });
      const text = await resp.text();
      return JSON.parse(text);
    }
  } catch (err) {
    return { ok: false, message: "Kesalahan jaringan/API: " + (err && err.message ? err.message : String(err)) };
  }
}
