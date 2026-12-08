const GAS_URL = 'https://script.google.com/macros/s/AKfycbydxyb_ETRL0kPbiBZiZl1QpPS_uL1mPtc_VzZ1eFd6tqP9t-Ysg4fLDZfdzVsdeYHe/exec';
const SESSION_KEY = 'sds_session_user';

export function getSessionUser() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

export function setSessionUser(user) {
  if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  else localStorage.removeItem(SESSION_KEY);
}

export function requireAuth() {
  const u = getSessionUser();
  if (!u || !u.nik) {
    location.href = 'login.html';
    return null;
  }
  return u;
}

export function logoutUser() {
  setSessionUser(null);
  location.href = 'login.html';
}

export async function gasGet() {
  const res = await fetch(GAS_URL);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Gagal memuat data dari GAS');
  return data;
}

export async function gasPost(payload) {
  const res = await fetch(GAS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Gagal menyimpan data ke GAS');
  return data;
}

export function fillSelect(el, list, labelKey, placeholder) {
  if (!el) return;
  el.innerHTML = `<option value="">${placeholder}</option>` + (list || []).map(item =>
    `<option value="${item.id}">${item[labelKey]}</option>`
  ).join('');
}

export function bindOrgCascade(divEl, depEl, lineEl, deps, lines, prefix = '--') {
  function renderDep() {
    const dVal = divEl ? divEl.value : '';
    const list = dVal ? (deps || []).filter(x => String(x.divisi_id) === dVal) : (deps || []);
    fillSelect(depEl, list, 'nama_departemen', `${prefix} Departemen`);
    renderLine();
  }
  function renderLine() {
    const depVal = depEl ? depEl.value : '';
    const list = depVal ? (lines || []).filter(x => String(x.departemen_id) === depVal) : (lines || []);
    fillSelect(lineEl, list, 'nama_line', `${prefix} Line`);
  }
  if (divEl) divEl.addEventListener('change', renderDep);
  if (depEl) depEl.addEventListener('change', renderLine);
  renderDep();
}

export function bindFacCascade(pltEl, gdgEl, locEl, gdgs, locs) {
  function renderGdg() {
    const pVal = pltEl ? pltEl.value : '';
    const list = pVal ? (gdgs || []).filter(x => String(x.plant_id) === pVal) : (gdgs || []);
    fillSelect(gdgEl, list, 'nama_gedung', '-- Gedung --');
    renderLoc();
  }
  function renderLoc() {
    const gVal = gdgEl ? gdgEl.value : '';
    const list = gVal ? (locs || []).filter(x => String(x.gedung_id) === gVal) : (locs || []);
    fillSelect(locEl, list, 'nama_lokasi', '-- Lokasi --');
  }
  if (pltEl) pltEl.addEventListener('change', renderGdg);
  if (gdgEl) gdgEl.addEventListener('change', renderLoc);
  renderGdg();
}
