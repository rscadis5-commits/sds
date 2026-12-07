// docs/assets/cascade.js
export function bindThreeLevelCascade({
  level1El, level2El, level3El,
  items2, parentKey2, placeholder2,
  items3, parentKey3, placeholder3,
  preset2 = '', preset3 = ''
}) {
  if (!level1El || !level2El || !level3El) return;

  function renderLevel3(selected3 = '') {
    const val2 = String(level2El.value || '');
    level3El.innerHTML = `<option value="">${placeholder3}</option>`;
    const list3 = val2
      ? items3.filter(x => String(x[parentKey3]) === val2)
      : items3;

    list3.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.nama_line || item.nama_lokasi || item.name || item.id;
      if (selected3 && String(item.id) === String(selected3)) opt.selected = true;
      level3El.appendChild(opt);
    });
  }

  function renderLevel2(selected2 = '', selected3 = '') {
    const val1 = String(level1El.value || '');
    level2El.innerHTML = `<option value="">${placeholder2}</option>`;
    const list2 = val1
      ? items2.filter(x => String(x[parentKey2]) === val1)
      : items2;

    list2.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.nama_departemen || item.nama_gedung || item.name || item.id;
      if (selected2 && String(item.id) === String(selected2)) opt.selected = true;
      level2El.appendChild(opt);
    });

    renderLevel3(selected3);
  }

  renderLevel2(preset2, preset3);

  level1El.addEventListener('change', () => renderLevel2('', ''));
  level2El.addEventListener('change', () => renderLevel3(''));
}

export function fillSelect(selectEl, items, labelKey, placeholder, preset = '') {
  if (!selectEl) return;
  selectEl.innerHTML = `<option value="">${placeholder}</option>`;
  items.forEach(item => {
    const opt = document.createElement('option');
    opt.value = item.id;
    opt.textContent = item[labelKey];
    if (preset && String(item.id) === String(preset)) opt.selected = true;
    selectEl.appendChild(opt);
  });
}