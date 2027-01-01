const GAS_STORAGE_KEY = 'vk_arsip_gas_url';

const DEMO_FILES = [
  { id: 'doc-1', name: 'Proposal_LDKO_2026.pdf', divisi: 'KAPM', size: 2485120, updated: '30/12/2026 14:20', url: '', downloadUrl: '' },
  { id: 'doc-2', name: 'LPJ_Keuangan_BPH_Q4.xlsx', divisi: 'BPH', size: 1320448, updated: '29/12/2026 19:05', url: '', downloadUrl: '' },
  { id: 'doc-3', name: 'Notulensi_Rapat_KAPM.docx', divisi: 'KAPM', size: 642048, updated: '28/12/2026 16:40', url: '', downloadUrl: '' },
  { id: 'doc-4', name: 'Desain_Feed_Instagram.png', divisi: 'Medinfo', size: 3812352, updated: '28/12/2026 10:15', url: '', downloadUrl: '' },
  { id: 'doc-5', name: 'Materi_Upgrading_KPSDM.pptx', divisi: 'KPSDM', size: 5242880, updated: '27/12/2026 13:50', url: '', downloadUrl: '' },
  { id: 'doc-6', name: 'Draft_Press_Release.pdf', divisi: 'Umum', size: 489472, updated: '26/12/2026 09:30', url: '', downloadUrl: '' }
];

let allFiles = [...DEMO_FILES];
let activeDivisi = 'ALL';
let pendingDeleteId = null;

function readStorage(key) {
  try {
    return (localStorage.getItem(key) || '').trim();
  } catch {
    return '';
  }
}

function writeStorage(key, value) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // Abaikan jika storage diblokir browser
  }
}

let gasUrl = readStorage(GAS_STORAGE_KEY);

function normalizeGasUrl(raw) {
  const url = String(raw || '').trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/i.test(url)) {
    throw new Error('URL harus berformat https://script.google.com/macros/s/.../exec');
  }
  return url;
}

async function fetchGasJson(url, options = {}) {
  const res = await fetch(url, {
    cache: 'no-store',
    redirect: 'follow',
    ...options
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 140) || 'Respons kosong'}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Respons bukan JSON. Cek izin akses GAS (Anyone) & halaman Incognito.');
  }
}

function refreshIcons() {
  try {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  } catch {
    // Aman jika CDN lucide gagal memuat
  }
}

function updateConnectionUI() {
  const badge = document.getElementById('connectionBadge');
  const label = document.getElementById('connectionLabel');
  const uploadHint = document.getElementById('uploadModeHint');
  if (!badge || !label) return;

  if (gasUrl) {
    badge.className = 'status-pill connected';
    label.textContent = 'Terhubung Google Drive';
    if (uploadHint) uploadHint.textContent = 'Berkas akan langsung diunggah ke folder Google Drive.';
  } else {
    badge.className = 'status-pill demo';
    label.textContent = 'Mode Demo';
    if (uploadHint) uploadHint.textContent = 'Mode Demo: berkas akan disimulasikan masuk ke daftar arsip.';
  }
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'error' : ''}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity 0.25s ease';
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

function updateClock() {
  const now = new Date();
  const timeStr = now.toLocaleTimeString('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
  const dateStr = now.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  const clockEl = document.getElementById('clock');
  const dateEl = document.getElementById('dateText');
  if (clockEl) clockEl.textContent = `${timeStr} WIB`;
  if (dateEl) dateEl.textContent = dateStr;
}

setInterval(updateClock, 1000);
updateClock();

function switchTab(tabName) {
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('hidden', panel.id !== `tab-${tabName}`);
  });
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-btn-mobile').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
}

document.querySelectorAll('.tab-btn, .tab-btn-mobile').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// Modal Hapus
const deleteModal = document.getElementById('deleteModal');
function openDeleteModal(id, name) {
  pendingDeleteId = id;
  const nameEl = document.getElementById('deleteFileName');
  if (nameEl) nameEl.textContent = `"${name}"`;
  deleteModal?.classList.add('open');
}
function closeDeleteModal() {
  pendingDeleteId = null;
  deleteModal?.classList.remove('open');
}
document.getElementById('cancelDeleteBtn')?.addEventListener('click', closeDeleteModal);
deleteModal?.addEventListener('click', (e) => {
  if (e.target === deleteModal) closeDeleteModal();
});

document.getElementById('confirmDeleteBtn')?.addEventListener('click', async () => {
  if (!pendingDeleteId) return;
  const targetId = pendingDeleteId;
  const target = allFiles.find((f) => String(f.id) === String(targetId));
  const confirmBtn = document.getElementById('confirmDeleteBtn');

  if (gasUrl) {
    if (confirmBtn) {
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Menghapus...';
    }
    try {
      const data = await fetchGasJson(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'delete', id: targetId })
      });
      if (data.status !== 'ok') throw new Error(data.message || 'Gagal menghapus dari Google Drive');
      closeDeleteModal();
      await fetchFiles();
      if (target) showToast(`"${target.name}" dipindahkan ke sampah Google Drive.`, 'success');
    } catch (err) {
      showToast(`Gagal hapus: ${err.message}`, 'error');
    } finally {
      if (confirmBtn) {
        confirmBtn.disabled = false;
        confirmBtn.textContent = 'Ya, Hapus';
      }
    }
  } else {
    allFiles = allFiles.filter((f) => String(f.id) !== String(targetId));
    closeDeleteModal();
    syncView();
    if (target) showToast(`"${target.name}" dipindahkan ke sampah (Mode Demo).`, 'success');
  }
});

// Modal GAS
const gasModal = document.getElementById('gasModal');
const gasUrlInput = document.getElementById('gasUrlInput');
const gasTestResult = document.getElementById('gasTestResult');

function setBoxStyle(el, bg, border, color, text) {
  if (!el) return;
  el.className = 'status-box';
  el.style.background = bg;
  el.style.borderColor = border;
  el.style.color = color;
  el.textContent = text;
}

function openGasModal() {
  if (gasUrlInput) gasUrlInput.value = gasUrl;
  if (gasTestResult) gasTestResult.className = 'status-box hidden';
  gasModal?.classList.add('open');
}
function closeGasModal() {
  gasModal?.classList.remove('open');
}
document.getElementById('openGasModalBtn')?.addEventListener('click', openGasModal);
document.getElementById('closeGasModalBtn')?.addEventListener('click', closeGasModal);
gasModal?.addEventListener('click', (e) => {
  if (e.target === gasModal) closeGasModal();
});

document.getElementById('saveGasBtn')?.addEventListener('click', async () => {
  const candidate = (gasUrlInput?.value || '').trim();
  if (!candidate) {
    setBoxStyle(gasTestResult, '#fef2f2', '#fecaca', '#991b1b', 'Masukkan URL Web App Google Apps Script terlebih dahulu.');
    return;
  }

  const saveBtn = document.getElementById('saveGasBtn');
  if (saveBtn) saveBtn.disabled = true;
  setBoxStyle(gasTestResult, '#fef3c7', '#fcd34d', '#78350f', 'Menguji koneksi ke Google Apps Script...');

  try {
    const validUrl = normalizeGasUrl(candidate);
    const data = await fetchGasJson(`${validUrl}?action=list&_=${Date.now()}`);
    if (data.status !== 'ok') throw new Error(data.message || 'Respons tidak valid dari GAS');
    gasUrl = validUrl;
    writeStorage(GAS_STORAGE_KEY, gasUrl);
    updateConnectionUI();
    allFiles = Array.isArray(data.files) ? data.files : [];
    syncView();
    setBoxStyle(gasTestResult, '#dcfce7', '#86efac', '#14532d', `Berhasil terhubung! Ditemukan ${allFiles.length} dokumen di Google Drive.`);
    showToast('Terhubung ke Google Drive!', 'success');
  } catch (err) {
    setBoxStyle(gasTestResult, '#fef2f2', '#fecaca', '#991b1b', `Gagal terhubung: ${err.message}`);
    showToast('Gagal terhubung ke GAS.', 'error');
  } finally {
    if (saveBtn) saveBtn.disabled = false;
  }
});

document.getElementById('disconnectGasBtn')?.addEventListener('click', () => {
  gasUrl = '';
  writeStorage(GAS_STORAGE_KEY, '');
  if (gasUrlInput) gasUrlInput.value = '';
  allFiles = [...DEMO_FILES];
  updateConnectionUI();
  syncView();
  setBoxStyle(gasTestResult, '#f5f5f4', '#d6d3d1', '#292524', 'Koneksi diputuskan. Aplikasi kembali ke Mode Demo.');
  showToast('Beralih ke Mode Demo.', 'info');
});

// Modal Code.gs
const codeModal = document.getElementById('codeModal');
document.getElementById('openCodeModalBtn')?.addEventListener('click', () => codeModal?.classList.add('open'));
document.getElementById('closeCodeModalBtn')?.addEventListener('click', () => codeModal?.classList.remove('open'));
codeModal?.addEventListener('click', (e) => {
  if (e.target === codeModal) codeModal.classList.remove('open');
});

document.getElementById('copyCodeBtn')?.addEventListener('click', async () => {
  const codeText = document.getElementById('gasCodeBlock')?.textContent || '';
  try {
    await navigator.clipboard.writeText(codeText);
    showToast('Kode Code.gs berhasil disalin!', 'success');
  } catch {
    showToast('Gagal menyalin kode.', 'error');
  }
});

document.getElementById('goUploadBtn')?.addEventListener('click', () => switchTab('unggah'));
document.getElementById('refreshBtn')?.addEventListener('click', async () => {
  await fetchFiles();
  showToast(gasUrl ? 'Arsip disinkronkan dari Google Drive.' : 'Data demo berhasil dimuat ulang.', 'info');
});

function resetFilters() {
  activeDivisi = 'ALL';
  const searchEl = document.getElementById('searchInput');
  if (searchEl) searchEl.value = '';
  document.querySelectorAll('.filter-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.divisi === 'ALL');
  });
  renderFiles();
}

async function fetchFiles() {
  const listEl = document.getElementById('fileList');
  const mobileEl = document.getElementById('mobileFileList');

  if (!gasUrl) {
    if (!allFiles.length) allFiles = [...DEMO_FILES];
    syncView();
    return;
  }

  const loadingHtml = '<strong>Menyinkronkan arsip...</strong><span>Mengambil daftar berkas dari Google Drive.</span>';
  if (listEl) listEl.innerHTML = `<tr><td colspan="5" class="empty-state">${loadingHtml}</td></tr>`;
  if (mobileEl) mobileEl.innerHTML = `<div class="empty-state">${loadingHtml}</div>`;

  try {
    const validUrl = normalizeGasUrl(gasUrl);
    const data = await fetchGasJson(`${validUrl}?action=list&_=${Date.now()}`);
    if (data.status === 'ok') {
      allFiles = Array.isArray(data.files) ? data.files : [];
      syncView();
    } else {
      throw new Error(data.message || 'Respons server tidak valid');
    }
  } catch (err) {
    const errHtml = `<strong>Gagal terhubung ke GAS</strong><span>${escapeHtml(err.message)}</span>`;
    if (listEl) listEl.innerHTML = `<tr><td colspan="5" class="empty-state">${errHtml}</td></tr>`;
    if (mobileEl) mobileEl.innerHTML = `<div class="empty-state">${errHtml}</div>`;
    showToast('Gagal sinkronisasi dengan Google Drive.', 'error');
  }
}

function syncView() {
  const totalEl = document.getElementById('totalCount');
  if (totalEl) totalEl.textContent = String(allFiles.length);
  renderFiles();
}

function getFileIcon(name) {
  const ext = (String(name || '').split('.').pop() || '').toLowerCase();
  if (ext === 'pdf') return 'file-text';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'file-spreadsheet';
  if (['doc', 'docx'].includes(ext)) return 'file-type';
  if (['ppt', 'pptx'].includes(ext)) return 'presentation';
  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) return 'image';
  return 'file';
}

function buildActionButtons(f) {
  const openBtn = f.url
    ? `<a href="${escapeHtml(f.url)}" target="_blank" rel="noopener noreferrer" class="icon-btn" title="Buka di Drive"><i data-lucide="external-link" style="width:14px;height:14px"></i></a>`
    : '';
  return `
    ${openBtn}
    <button type="button" class="icon-btn dl" data-action="download" data-id="${escapeHtml(f.id)}">
      <i data-lucide="download" style="width:13px;height:13px"></i> Unduh
    </button>
    <button type="button" class="icon-btn del" data-action="delete" data-id="${escapeHtml(f.id)}" title="Hapus Dokumen">
      <i data-lucide="trash-2" style="width:13px;height:13px"></i>
    </button>
  `;
}

function renderFiles() {
  const query = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
  const listEl = document.getElementById('fileList');
  const mobileEl = document.getElementById('mobileFileList');
  const shownEl = document.getElementById('shownCount');

  const filtered = allFiles.filter((f) => {
    const matchDiv = activeDivisi === 'ALL' || (f.divisi || 'Umum') === activeDivisi;
    const matchName = String(f.name || '').toLowerCase().includes(query);
    return matchDiv && matchName;
  });

  if (shownEl) shownEl.textContent = `${filtered.length} berkas`;

  if (filtered.length === 0) {
    const emptyHtml = `
      <strong>Tidak ada dokumen ditemukan</strong>
      <span>Coba ubah kata kunci pencarian atau pilih filter divisi lain.</span>
      <button type="button" class="btn-ghost" data-action="reset-filter">Reset Filter</button>
    `;
    if (listEl) listEl.innerHTML = `<tr><td colspan="5" class="empty-state">${emptyHtml}</td></tr>`;
    if (mobileEl) mobileEl.innerHTML = `<div class="empty-state">${emptyHtml}</div>`;
    return;
  }

  if (listEl) {
    listEl.innerHTML = filtered
      .map((f) => {
        const icon = getFileIcon(f.name);
        return `
          <tr>
            <td>
              <div class="doc-cell">
                <div class="doc-icon"><i data-lucide="${icon}" style="width:16px;height:16px"></i></div>
                <span class="doc-name" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</span>
              </div>
            </td>
            <td><span class="div-badge">${escapeHtml(f.divisi || 'Umum')}</span></td>
            <td><span class="meta-text">${escapeHtml(f.updated || '-')} WIB</span></td>
            <td><span class="meta-text">${formatSize(f.size)}</span></td>
            <td><div class="row-actions">${buildActionButtons(f)}</div></td>
          </tr>
        `;
      })
      .join('');
  }

  if (mobileEl) {
    mobileEl.innerHTML = filtered
      .map((f) => {
        const icon = getFileIcon(f.name);
        return `
          <div class="doc-card">
            <div class="doc-card-top">
              <div class="doc-icon"><i data-lucide="${icon}" style="width:16px;height:16px"></i></div>
              <span class="doc-name" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</span>
            </div>
            <div class="doc-card-meta">
              <span class="div-badge">${escapeHtml(f.divisi || 'Umum')}</span>
              <span>${escapeHtml(f.updated || '-')} WIB</span>
              <span>•</span>
              <span>${formatSize(f.size)}</span>
            </div>
            <div class="doc-card-actions">${buildActionButtons(f)}</div>
          </div>
        `;
      })
      .join('');
  }

  refreshIcons();
}

function handleActionClick(e) {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;

  if (action === 'reset-filter') {
    resetFilters();
    return;
  }

  const file = allFiles.find((f) => String(f.id) === String(btn.dataset.id));
  if (!file) return;

  if (action === 'download') {
    if (gasUrl && file.downloadUrl) {
      window.open(file.downloadUrl, '_blank', 'noopener,noreferrer');
      showToast(`Membuka unduhan "${file.name}"...`, 'success');
    } else {
      showToast(`Mengunduh "${file.name}" (Mode Demo)...`, 'success');
    }
  } else if (action === 'delete') {
    openDeleteModal(file.id, file.name);
  }
}

document.getElementById('tab-daftar')?.addEventListener('click', handleActionClick);

// Upload & Drag-Drop
const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('dropZone');

function updateFileLabel(file) {
  const title = document.getElementById('fileLabelTitle');
  const sub = document.getElementById('fileLabelSub');
  if (!title || !sub) return;
  if (file) {
    title.textContent = file.name;
    sub.textContent = `${formatSize(file.size)} • siap diunggah`;
  } else {
    title.textContent = 'Pilih file atau seret ke sini';
    sub.textContent = 'PDF, DOCX, XLSX, PPTX, JPG, PNG';
  }
}

fileInput?.addEventListener('change', () => updateFileLabel(fileInput.files?.[0]));
['dragenter', 'dragover'].forEach((evt) => {
  dropZone?.addEventListener(evt, (e) => {
    e.preventDefault();
    dropZone.classList.add('drag-active');
  });
});
['dragleave', 'drop'].forEach((evt) => {
  dropZone?.addEventListener(evt, (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-active');
  });
});
dropZone?.addEventListener('drop', (e) => {
  const file = e.dataTransfer?.files?.[0];
  if (file && fileInput) {
    const dt = new DataTransfer();
    dt.items.add(file);
    fileInput.files = dt.files;
    updateFileLabel(file);
  }
});

document.getElementById('uploadForm')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const file = fileInput?.files?.[0];
  const divisi = document.getElementById('divisiInput')?.value || 'Umum';
  const status = document.getElementById('statusMsg');
  const uploadBtn = document.getElementById('uploadBtn');

  if (!file) {
    setBoxStyle(status, '#fef2f2', '#fecaca', '#991b1b', 'Silakan pilih file terlebih dahulu sebelum mengunggah.');
    showToast('Pilih file terlebih dahulu.', 'error');
    return;
  }

  if (gasUrl) {
    if (uploadBtn) {
      uploadBtn.disabled = true;
      uploadBtn.innerHTML = '<span>Mengunggah ke Drive...</span>';
    }
    setBoxStyle(status, '#fef3c7', '#fcd34d', '#78350f', `Mengunggah "${file.name}" ke Google Drive...`);

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = String(reader.result || '').split(',')[1] || '';
      try {
        const data = await fetchGasJson(gasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'upload',
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            divisi,
            base64
          })
        });
        if (data.status !== 'ok') throw new Error(data.message || 'Gagal mengunggah ke Drive');
        document.getElementById('uploadForm')?.reset();
        updateFileLabel(null);
        setBoxStyle(status, '#dcfce7', '#86efac', '#14532d', `Berhasil mengunggah "${file.name}" ke Google Drive.`);
        await fetchFiles();
        switchTab('daftar');
        showToast(`Berhasil mengunggah "${file.name}".`, 'success');
      } catch (err) {
        setBoxStyle(status, '#fef2f2', '#fecaca', '#991b1b', `Gagal unggah: ${err.message}`);
        showToast(`Gagal unggah: ${err.message}`, 'error');
      } finally {
        if (uploadBtn) {
          uploadBtn.disabled = false;
          uploadBtn.innerHTML = '<i data-lucide="send" style="width:14px;height:14px"></i><span>Unggah ke Google Drive</span>';
          refreshIcons();
        }
      }
    };
    reader.readAsDataURL(file);
    return;
  }

  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');

  allFiles.unshift({
    id: `doc-${Date.now()}`,
    name: file.name,
    divisi,
    size: file.size || 512000,
    updated: `${dd}/${mm}/${yyyy} ${hh}:${min}`,
    url: '',
    downloadUrl: ''
  });

  document.getElementById('uploadForm')?.reset();
  updateFileLabel(null);
  setBoxStyle(status, '#dcfce7', '#86efac', '#14532d', `Berhasil menambahkan "${file.name}" ke divisi ${divisi} (Mode Demo).`);
  syncView();
  switchTab('daftar');
  showToast(`Berhasil mengunggah "${file.name}" (Mode Demo).`, 'success');
});

document.getElementById('searchInput')?.addEventListener('input', renderFiles);
document.querySelectorAll('.filter-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeDivisi = btn.dataset.divisi || 'ALL';
    document.querySelectorAll('.filter-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.divisi === activeDivisi);
    });
    renderFiles();
  });
});

function formatSize(bytes) {
  const num = Number(bytes) || 0;
  if (!num) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(num) / Math.log(k)));
  return `${(num / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[m]));
}

updateConnectionUI();
refreshIcons();
fetchFiles();
