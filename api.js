const GAS_URL = 'https://script.google.com/macros/s/AKfycbwu9utpZjx-RQ2qt3-RzeL5NQLspE1h9J9KuWsGiIBEgWoiJfwe9psUrzswudP9SQ9Q/exec';
const SESSION_KEY = 'sds_session_user';

let state = { records: [], requests: [], masters: {} };

function getUser() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

function setUser(u) {
  if (u) localStorage.setItem(SESSION_KEY, JSON.stringify(u));
  else localStorage.removeItem(SESSION_KEY);
}

function flash(msg, isLogin = false) {
  const el = document.getElementById(isLogin ? 'login-flash' : 'flash-box');
  el.textContent = msg;
  el.style.display = 'block';
}

function showAuthView() {
  const u = getUser();
  const loggedIn = Boolean(u && u.nik);
  document.getElementById('page-login').style.display = loggedIn ? 'none' : 'flex';
  document.getElementById('app-header').style.display = loggedIn ? 'flex' : 'none';
  document.getElementById('app-main').style.display = loggedIn ? 'block' : 'none';
  if (loggedIn) {
    document.getElementById('user-label').textContent = `${u.name || 'User'} (${u.nik})`;
  }
}

async function apiGet() {
  const res = await fetch(GAS_URL);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Gagal memuat data dari GAS');
  return data;
}

async function apiPost(payload) {
  const res = await fetch(GAS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Gagal menyimpan data ke GAS');
  return data;
}

function fillSelect(el, list, labelKey, placeholder) {
  if (!el) return;
  el.innerHTML = `<option value="">${placeholder}</option>` + (list || []).map(item =>
    `<option value="${item.id}">${item[labelKey]}</option>`
  ).join('');
}

function bindOrgCascade(divEl, depEl, lineEl, prefix = '--') {
  const deps = state.masters.departemen || [];
  const lines = state.masters.line || [];

  function renderDep() {
    const dVal = divEl ? divEl.value : '';
    const list = dVal ? deps.filter(x => String(x.divisi_id) === dVal) : deps;
    fillSelect(depEl, list, 'nama_departemen', `${prefix} Departemen`);
    renderLine();
  }

  function renderLine() {
    const depVal = depEl ? depEl.value : '';
    const list = depVal ? lines.filter(x => String(x.departemen_id) === depVal) : lines;
    fillSelect(lineEl, list, 'nama_line', `${prefix} Line`);
  }

  if (divEl) divEl.addEventListener('change', renderDep);
  if (depEl) depEl.addEventListener('change', renderLine);
  renderDep();
}

function bindFacCascade(pltEl, gdgEl, locEl) {
  const gdgs = state.masters.gedung || [];
  const locs = state.masters.lokasi || [];

  function renderGdg() {
    const pVal = pltEl ? pltEl.value : '';
    const list = pVal ? gdgs.filter(x => String(x.plant_id) === pVal) : gdgs;
    fillSelect(gdgEl, list, 'nama_gedung', '-- Gedung --');
    renderLoc();
  }

  function renderLoc() {
    const gVal = gdgEl ? gdgEl.value : '';
    const list = gVal ? locs.filter(x => String(x.gedung_id) === gVal) : locs;
    fillSelect(locEl, list, 'nama_lokasi', '-- Lokasi --');
  }

  if (pltEl) pltEl.addEventListener('change', renderGdg);
  if (gdgEl) gdgEl.addEventListener('change', renderLoc);
  renderGdg();
}

function setupAllDropdowns() {
  const m = state.masters || {};

  ['pdf', 'imp', 'req'].forEach(p => {
    fillSelect(document.getElementById(`${p}-div`), m.divisi, 'nama_divisi', '-- Divisi --');
    bindOrgCascade(
      document.getElementById(`${p}-div`),
      document.getElementById(`${p}-dep`),
      document.getElementById(`${p}-line`),
      '--'
    );

    fillSelect(document.getElementById(`${p}-plt`), m.plant, 'nama_plant', '-- Plant --');
    bindFacCascade(
      document.getElementById(`${p}-plt`),
      document.getElementById(`${p}-gdg`),
      document.getElementById(`${p}-loc`)
    );
  });

  fillSelect(document.getElementById('l-div'), m.divisi, 'nama_divisi', '-- Filter Divisi --');
  bindOrgCascade(document.getElementById('l-div'), document.getElementById('l-dep'), null, '--');

  fillSelect(document.getElementById('d-div'), m.divisi, 'nama_divisi', 'Semua Divisi');
  bindOrgCascade(document.getElementById('d-div'), document.getElementById('d-dep'), document.getElementById('d-line'), 'Semua');

  fillSelect(document.getElementById('dash-div'), m.divisi, 'nama_divisi', 'Semua Divisi');
  bindOrgCascade(document.getElementById('dash-div'), document.getElementById('dash-dep'), document.getElementById('dash-line'), 'Semua');
  fillSelect(document.getElementById('dash-plt'), m.plant, 'nama_plant', 'Semua Plant');

  fillSelect(document.getElementById('rep-div'), m.divisi, 'nama_divisi', 'Semua Divisi');
  bindOrgCascade(document.getElementById('rep-div'), document.getElementById('rep-dep'), document.getElementById('rep-line'), 'Semua');
  fillSelect(document.getElementById('rep-plt'), m.plant, 'nama_plant', 'Semua Plant');
}

function renderLines() {
  const depMap = Object.fromEntries((state.masters.departemen || []).map(d => [String(d.id), d.nama_departemen]));
  const lines = state.masters.line || [];
  document.getElementById('line-tbody').innerHTML = lines.map(l => `
    <tr>
      <td>${l.id}</td>
      <td>${depMap[String(l.departemen_id)] || '-'}</td>
      <td><code>${l.kode_line}</code></td>
      <td><strong>${l.nama_line}</strong></td>
      <td><button type="button" class="btn btn-red" data-del-line="${l.id}">Hapus</button></td>
    </tr>
  `).join('') || '<tr><td colspan="5">Belum ada line.</td></tr>';
}

function getFilteredData(qId, divId, depId, lineId, pltId = null) {
  const q = (document.getElementById(qId)?.value || '').trim().toLowerCase();
  const dVal = document.getElementById(divId)?.value || '';
  const depVal = document.getElementById(depId)?.value || '';
  const lVal = document.getElementById(lineId)?.value || '';
  const pVal = pltId ? (document.getElementById(pltId)?.value || '') : '';

  return (state.records || []).filter(r => {
    if (dVal && String(r.divisi_id) !== dVal) return false;
    if (depVal && String(r.departemen_id) !== depVal) return false;
    if (lVal && String(r.line_id) !== lVal) return false;
    if (pVal && String(r.plant_id) !== pVal) return false;
    if (q) {
      const hay = `${r.nama_bahan} ${r.supplier} ${r.nama_divisi} ${r.nama_departemen} ${r.nama_line} ${r.nama_plant} ${r.nama_gedung} ${r.nama_lokasi}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderDatabaseTable() {
  const rows = getFilteredData('d-q', 'd-div', 'd-dep', 'd-line');
  document.getElementById('db-count').textContent = rows.length;
  document.getElementById('db-tbody').innerHTML = rows.map(r => `
    <tr>
      <td>${r.id}</td>
      <td><strong>${r.nama_bahan}</strong><br><span class="muted">${r.source_file || ''}</span></td>
      <td>${r.nama_divisi} / ${r.nama_departemen} / <strong>${r.nama_line}</strong></td>
      <td>${r.nama_plant} / ${r.nama_gedung} / ${r.nama_lokasi}</td>
      <td>${r.kata_sinyal || '-'}</td>
      <td><button type="button" class="btn btn-red" data-del-sds="${r.id}">Hapus</button></td>
    </tr>
  `).join('') || '<tr><td colspan="6">Belum ada data.</td></tr>';
}

function renderRequestSection() {
  const recs = state.records || [];
  document.getElementById('req-pick-tbody').innerHTML = recs.map(r => `
    <tr>
      <td><input type="checkbox" class="req-cb" value="${r.id}" /></td>
      <td><strong>${r.nama_bahan}</strong></td>
      <td>${r.nama_divisi} / ${r.nama_departemen} / ${r.nama_line}</td>
      <td>${r.nama_plant} / ${r.nama_gedung} / ${r.nama_lokasi}</td>
      <td><input type="number" id="qty-${r.id}" value="1" min="1" style="width:65px;" /></td>
    </tr>
  `).join('') || '<tr><td colspan="5">Belum ada data SDS.</td></tr>';

  const reqs = state.requests || [];
  document.getElementById('req-count-badge').textContent = reqs.length;
  const wrap = document.getElementById('req-list');
  wrap.innerHTML = reqs.map(rq => `
    <div class="req-box">
      <div>
        <strong>${rq.request_code}</strong> &mdash; Token: <code>${rq.qr_token}</code><br>
        <span class="muted">Catatan: ${rq.catatan || '-'}</span>
      </div>
      <div class="qr-box" data-qr="${rq.qr_token}"></div>
    </div>
  `).join('') || '<p class="muted">Belum ada request.</p>';

  wrap.querySelectorAll('.qr-box').forEach(el => {
    new QRCode(el, { text: el.dataset.qr, width: 72, height: 72 });
  });
}

function renderBars(containerId, counts) {
  const el = document.getElementById(containerId);
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10);
  if (!entries.length) {
    el.innerHTML = '<p class="muted">Belum ada data.</p>';
    return;
  }
  const maxVal = Math.max(...entries.map(x => x[1]), 1);
  el.innerHTML = entries.map(([label, cnt]) => {
    const pct = Math.round((cnt / maxVal) * 100);
    return `
      <div class="bar-row">
        <div class="bar-meta"><span><strong>${label}</strong></span><span class="bar-val">${cnt}</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%;"></div></div>
      </div>
    `;
  }).join('');
}

function renderDashboard() {
  const rows = getFilteredData(null, 'dash-div', 'dash-dep', 'dash-line', 'dash-plt');
  let danger = 0, warn = 0;
  const alerts = [];
  const itemCounts = {}, lineCounts = {}, plantCounts = {};

  rows.forEach(r => {
    const sig = String(r.kata_sinyal || '-').toLowerCase();
    if (sig.includes('danger') || sig.includes('bahaya')) danger++;
    else if (sig.includes('warn') || sig.includes('awas') || sig.includes('peringatan')) warn++;

    if (sig.includes('danger') || sig.includes('bahaya') || sig.includes('flammable') || sig.includes('korosif')) {
      alerts.push({
        nama: r.nama_bahan || '-',
        org: `${r.nama_divisi} / ${r.nama_departemen} / ${r.nama_line}`,
        fac: `${r.nama_plant} / ${r.nama_gedung} / ${r.nama_lokasi}`,
        sinyal: r.kata_sinyal || '-',
        alasan: `Kata sinyal: ${r.kata_sinyal || '-'}`
      });
    }

    if (r.nama_bahan && r.nama_bahan !== '-') itemCounts[r.nama_bahan] = (itemCounts[r.nama_bahan] || 0) + 1;
    if (r.nama_line && r.nama_line !== '-') lineCounts[r.nama_line] = (lineCounts[r.nama_line] || 0) + 1;
    if (r.nama_plant && r.nama_plant !== '-') plantCounts[r.nama_plant] = (plantCounts[r.nama_plant] || 0) + 1;
  });

  document.getElementById('st-total').textContent = rows.length;
  document.getElementById('st-req').textContent = (state.requests || []).length;
  document.getElementById('st-danger').textContent = danger;
  document.getElementById('st-warn').textContent = warn;
  document.getElementById('st-alert').textContent = alerts.length;
  document.getElementById('alert-count').textContent = alerts.length;

  renderBars('chart-item', itemCounts);
  renderBars('chart-line', lineCounts);
  renderBars('chart-plant', plantCounts);

  document.getElementById('alerts-tbody').innerHTML = alerts.map(a => `
    <tr>
      <td><strong>${a.nama}</strong></td>
      <td>${a.org}</td>
      <td>${a.fac}</td>
      <td>${a.sinyal}</td>
      <td>${a.alasan}</td>
    </tr>
  `).join('') || '<tr><td colspan="5">Tidak ada alert risiko tinggi.</td></tr>';
}

function renderReport() {
  const rows = getFilteredData('rep-q', 'rep-div', 'rep-dep', 'rep-line', 'rep-plt');
  document.getElementById('rep-count').textContent = rows.length;
  document.getElementById('rep-tbody').innerHTML = rows.map(r => `
    <tr>
      <td>${r.id}</td>
      <td>${r.nama_divisi} / ${r.nama_departemen} / <strong>${r.nama_line}</strong></td>
      <td>${r.nama_plant} / ${r.nama_gedung} / ${r.nama_lokasi}</td>
      <td><strong>${r.nama_bahan}</strong></td>
      <td>${r.supplier || '-'}</td>
      <td>${r.kata_sinyal || '-'}</td>
      <td>${r.source_file || '-'}</td>
    </tr>
  `).join('') || '<tr><td colspan="7">Tidak ada data laporan.</td></tr>';
}

async function loadAll() {
  state = await apiGet();
  setupAllDropdowns();
  renderLines();
  renderDatabaseTable();
  renderRequestSection();
  renderDashboard();
  renderReport();
}

// Login & Logout
document.getElementById('form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nik = document.getElementById('login-nik').value.trim();
  const password = document.getElementById('login-password').value;
  const btn = document.getElementById('btn-login');
  btn.disabled = true;
  btn.textContent = 'Memproses...';

  try {
    // Jika backend GAS mendukung action 'login', pakai GAS; jika belum ada di Code.gs lama, fallback NIK 123456
    try {
      const res = await apiPost({ action: 'login', nik, password });
      setUser(res.user || { nik, name: 'User' });
    } catch (err) {
      if (nik === '123456' && password === 'admin123') {
        setUser({ nik: '123456', name: 'Admin ESH', role: 'admin' });
      } else {
        throw err;
      }
    }
    showAuthView();
    await loadAll();
  } catch (err) {
    flash('Login gagal: ' + err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Login';
  }
});

document.getElementById('btn-logout').addEventListener('click', () => {
  setUser(null);
  showAuthView();
});

// Navigasi halaman utama
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const page = btn.dataset.page;
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b === btn));
    ['data', 'dashboard', 'report'].forEach(p => {
      document.getElementById(`page-${p}`).classList.toggle('active', p === page);
    });
  });
});

// Sub-tab Upload PDF / Import Excel / Request
document.querySelectorAll('.sub-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.subtab;
    document.querySelectorAll('.sub-tab').forEach(t => t.classList.toggle('active', t === tab));
    ['pdf', 'import', 'request'].forEach(s => {
      document.getElementById(`subpanel-${s}`).classList.toggle('active', s === target);
    });
  });
});

async function submitRecordForm(e, prefix, fileInputId, label) {
  e.preventDefault();
  const files = Array.from(document.getElementById(fileInputId).files || []);
  if (!files.length) return alert('Pilih minimal 1 file.');

  const customNama = document.getElementById(`${prefix}-nama`).value.trim();
  const sinyal = document.getElementById(`${prefix}-sinyal`).value.trim();

  for (const f of files) {
    await apiPost({
      action: 'add_record',
      source_file: f.name,
      nama_bahan: files.length === 1 && customNama ? customNama : '',
      kata_sinyal: sinyal,
      divisi_id: document.getElementById(`${prefix}-div`).value,
      departemen_id: document.getElementById(`${prefix}-dep`).value,
      line_id: document.getElementById(`${prefix}-line`).value,
      plant_id: document.getElementById(`${prefix}-plt`).value,
      gedung_id: document.getElementById(`${prefix}-gdg`).value,
      lokasi_id: document.getElementById(`${prefix}-loc`).value
    });
  }
  e.target.reset();
  flash(`Berhasil menyimpan ${files.length} file (${label}) ke Google Sheets.`);
  await loadAll();
}

document.getElementById('form-pdf').addEventListener('submit', e => submitRecordForm(e, 'pdf', 'pdf-file', 'PDF'));
document.getElementById('form-import').addEventListener('submit', e => submitRecordForm(e, 'imp', 'imp-file', 'Excel'));

document.getElementById('form-request').addEventListener('submit', async (e) => {
  e.preventDefault();
  const items = Array.from(document.querySelectorAll('.req-cb:checked')).map(cb => ({
    record_id: Number(cb.value),
    qty: Number(document.getElementById(`qty-${cb.value}`)?.value || 1)
  }));
  if (!items.length) return alert('Pilih minimal 1 item SDS.');
  const res = await apiPost({
    action: 'add_request',
    divisi_id: document.getElementById('req-div').value,
    departemen_id: document.getElementById('req-dep').value,
    line_id: document.getElementById('req-line').value,
    plant_id: document.getElementById('req-plt').value,
    gedung_id: document.getElementById('req-gdg').value,
    lokasi_id: document.getElementById('req-loc').value,
    catatan: document.getElementById('req-catatan').value,
    items
  });
  e.target.reset();
  flash(`Request ${res.request_code} berhasil dibuat.`);
  await loadAll();
});

document.getElementById('form-line').addEventListener('submit', async (e) => {
  e.preventDefault();
  await apiPost({
    action: 'add_line',
    departemen_id: document.getElementById('l-dep').value,
    kode_line: document.getElementById('l-kode').value,
    nama_line: document.getElementById('l-nama').value
  });
  e.target.reset();
  flash('Master Line berhasil ditambahkan.');
  await loadAll();
});

document.getElementById('d-filter').addEventListener('click', renderDatabaseTable);
document.getElementById('d-reset').addEventListener('click', () => {
  document.getElementById('d-q').value = '';
  document.getElementById('d-div').value = '';
  document.getElementById('d-dep').value = '';
  document.getElementById('d-line').value = '';
  renderDatabaseTable();
});

document.getElementById('dash-apply').addEventListener('click', renderDashboard);
document.getElementById('dash-reset').addEventListener('click', () => {
  document.getElementById('dash-div').value = '';
  document.getElementById('dash-dep').value = '';
  document.getElementById('dash-line').value = '';
  document.getElementById('dash-plt').value = '';
  renderDashboard();
});

document.getElementById('rep-filter').addEventListener('click', renderReport);
document.getElementById('rep-reset').addEventListener('click', () => {
  document.getElementById('rep-q').value = '';
  document.getElementById('rep-div').value = '';
  document.getElementById('rep-dep').value = '';
  document.getElementById('rep-line').value = '';
  document.getElementById('rep-plt').value = '';
  renderReport();
});

document.getElementById('rep-csv').addEventListener('click', () => {
  const rows = getFilteredData('rep-q', 'rep-div', 'rep-dep', 'rep-line', 'rep-plt');
  const headers = ['ID', 'Divisi', 'Departemen', 'Line', 'Plant', 'Gedung', 'Lokasi', 'Nama Bahan', 'Supplier', 'Sinyal', 'File'];
  const csv = [headers.join(',')]
    .concat(rows.map(r => [
      r.id, r.nama_divisi, r.nama_departemen, r.nama_line,
      r.nama_plant, r.nama_gedung, r.nama_lokasi, r.nama_bahan,
      r.supplier || '-', r.kata_sinyal || '-', r.source_file || '-'
    ].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')))
    .join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  a.download = 'sds_report.csv';
  a.click();
});

document.getElementById('rep-print').addEventListener('click', () => window.print());
document.getElementById('btn-refresh').addEventListener('click', () => loadAll().catch(err => flash('Error: ' + err.message)));

document.body.addEventListener('click', async (e) => {
  const sdsId = e.target.getAttribute('data-del-sds');
  const lineId = e.target.getAttribute('data-del-line');
  if (sdsId && confirm('Hapus data SDS ini?')) {
    await apiPost({ action: 'delete_record', id: sdsId });
    await loadAll();
  } else if (lineId && confirm('Hapus Line ini?')) {
    await apiPost({ action: 'delete_line', id: lineId });
    await loadAll();
  }
});

showAuthView();
if (getUser()) {
  loadAll().catch(err => flash('Gagal memuat data: ' + err.message));
}
