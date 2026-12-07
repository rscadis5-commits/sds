// docs/assets/api.js
const GAS_URL = 'https://script.google.com/macros/s/AKfycby-CUthitUWRdZcoen7_cDoBKW4XtqzUexMcOHsmGQ5Nvz0AyrtZ73rywVgd0VahGzR/exec';
const SESSION_KEY = 'sds_gas_user';

export function getSessionUser() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

export function setSessionUser(user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export function clearSessionUser() {
  localStorage.removeItem(SESSION_KEY);
}

export async function gasGet(params = {}) {
  const qs = new URLSearchParams(params).toString();
  const url = qs ? `${GAS_URL}?${qs}` : GAS_URL;
  const res = await fetch(url);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Gagal mengambil data dari GAS');
  return data;
}

export async function gasPost(payload) {
  const res = await fetch(GAS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Gagal mengirim data ke GAS');
  return data;
}

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve({
        filename: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
