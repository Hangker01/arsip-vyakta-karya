const GAS_STORAGE_KEY = 'vk_arsip_gas_url';

const DEMO_FILES = [
  { id: 'doc-1', name: 'Proposal_LDKO_2026.pdf', divisi: 'KAPM', size: 2485120, updated: '30/12/2026 14:20', url: '' },
  { id: 'doc-2', name: 'LPJ_Keuangan_BPH_Q4.xlsx', divisi: 'BPH', size: 1320448, updated: '29/12/2026 19:05', url: '' },
  { id: 'doc-3', name: 'Notulensi_Rapat_KAPM.docx', divisi: 'KAPM', size: 642048, updated: '28/12/2026 16:40', url: '' },
  { id: 'doc-4', name: 'Desain_Feed_Instagram.png', divisi: 'Medinfo', size: 3812352, updated: '28/12/2026 10:15', url: '' },
  { id: 'doc-5', name: 'Materi_Upgrading_KPSDM.pptx', divisi: 'KPSDM', size: 5242880, updated: '27/12/2026 13:50', url: '' },
  { id: 'doc-6', name: 'Draft_Press_Release.pdf', divisi: 'Umum', size: 489472, updated: '26/12/2026 09:30', url: '' }
];

let allFiles = [...DEMO_FILES];
let activeDivisi = 'ALL';
let pendingDeleteId = null;
let gasUrl = (localStorage.getItem(GAS_STORAGE_KEY) || '').trim();

function normalizeGasUrl(raw) {
  const url = String(raw || '').trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/i.test(url)) {
    throw new Error('URL harus berformat https://script.google.com/macros/s/.../exec');
  }
  return url;
}

async function fetchGasJson(url, options = {}) {
  const res = await fetch(url, { cache: 'no-store', ...options });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 140)}`);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Respons bukan JSON (cek izin akses Web App "Anyone" & doGet)');
  }
}

function updateConnectionUI() {
  const badge = document.getElementById('connectionBadge');
  const dot = document.getElementById('connectionDot');
  const label = document.getElementById('connectionLabel');
  const uploadHint = document.getElementById('uploadModeHint');

  if (gasUrl) {
    badge.className = 'inline-flex items-center gap-2 text-[11px] font-semibold text-emerald-200 bg-emerald-500/20 px-3 py-1 rounded-full';
    dot.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse';
    label.textContent = 'Terhubung Google Drive';
    if (uploadHint) uploadHint.textContent = 'Berkas akan langsung diunggah ke folder Google Drive.';
  } else {
    badge.className = 'inline-flex items-center gap-2 text-[11px] font-semibold text-amber-200 bg-white/10 px-3 py-1 rounded-full';
    dot.className = 'w-2 h-2 rounded-full bg-amber-400';
    label.textContent = 'Mode Demo (Belum Terhubung)';
    if (uploadHint) uploadHint.textContent = 'Mode Demo: berkas akan disimulasikan masuk ke daftar arsip.';
  }
}

function refreshIcons() {
  if (window.lucide) lucide.createIcons();
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const styles = {
    success: 'bg-ink text-goldSoft border-gold/40',
    info: 'bg-surface text-stone-800 border-stone-200',
    error: 'bg-red-600 text-white border-red-700'
  };
  const el = document.createElement('div');
  el.className = `pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-2xl border shadow-xl text-xs font-semibold transition-opacity duration-300 ${styles[type] || styles.info}`;
  el.innerHTML = `<i data-lucide="sparkles" class="w-4 h-4 shrink-0"></i><span>${escapeHtml(message)}</span>`;
  container.appendChild(el);
  refreshIcons();
  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 300);
  }, 2800);
}

function updateClock() {
  const now = new Date();
  const timeStr = now.toLocaleTimeString('id-ID', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dateStr = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const clockEl = document.getElementById('clock');
  const dateEl = document.getElementById('dateText');
  if (clockEl) clockEl.textContent = `${timeStr} WIB`;
  if (dateEl) dateEl.textContent = dateStr;
}
setInterval(updateClock, 1000);
updateClock();

function switchTab(tabName) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
  document.getElementById(`tab-${tabName}`)?.classList.remove('hidden');

  document.querySelectorAll('.tab-btn').forEach(btn => {
    const active = btn.dataset.tab === tabName;
    btn.className = active
      ? 'tab-btn bg-ink text-goldSoft text-xs font-bold px-3.5 py-1.5 rounded-lg transition'
      : 'tab-btn text-stone-600 hover:text-ink text-xs font-semibold px-3.5 py-1.5 rounded-lg transition';
  });

  document.querySelectorAll('.tab-btn-mobile').forEach(btn => {
    const active = btn.dataset.tab === tabName;
    btn.className = active
      ? 'tab-btn-mobile py-2.5 text-xs font-bold text-ink border-b-2 border-ink'
      : 'tab-btn-mobile py-2.5 text-xs font-medium text-stone-500 border-b-2 border-transparent';
  });
}

document.querySelectorAll('.tab-btn, .tab-btn-mobile').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

const deleteModal = document.getElementById('deleteModal');
function openDeleteModal(id, name) {
  pendingDeleteId = id;
  document.getElementById('deleteFileName').textContent = `"${name}"`;
  deleteModal.classList.remove('hidden');
  deleteModal.classList.add('flex');
}
function closeDeleteModal() {
  pendingDeleteId = null;
  deleteModal.classList.add('hidden');
  deleteModal.classList.remove('flex');
}
document.getElementById('cancelDeleteBtn').addEventListener('click', closeDeleteModal);
deleteModal.addEventListener('click', (e) => { if (e.target === deleteModal) closeDeleteModal(); });

document.getElementById('confirmDeleteBtn').addEventListener('click', async () => {
  if (!pendingDeleteId) return;
  const targetId = pendingDeleteId;
  const target = allFiles.find(f => f.id === targetId);
  const confirmBtn = document.getElementById('confirmDeleteBtn');

  if (gasUrl) {
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Menghapus...';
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
      confirmBtn.disabled = false;
      confirmBtn.textContent = 'Ya, Hapus';
    }
  } else {
    allFiles = allFiles.filter(f => f.id !== targetId);
    closeDeleteModal();
    syncView();
    if (target) showToast(`"${target.name}" dipindahkan ke sampah (Mode Demo).`, 'success');
  }
});

const gasModal = document.getElementById('gasModal');
const gasUrlInput = document.getElementById('gasUrlInput');
const gasTestResult = document.getElementById('gasTestResult');

function openGasModal() {
  gasUrlInput.value = gasUrl;
  gasTestResult.className = 'hidden text-xs rounded-xl px-3.5 py-2.5 border font-medium';
  gasModal.classList.remove('hidden');
  gasModal.classList.add('flex');
}
function closeGasModal() {
  gasModal.classList.add('hidden');
  gasModal.classList.remove('flex');
}
document.getElementById('openGasModalBtn').addEventListener('click', openGasModal);
document.getElementById('closeGasModalBtn').addEventListener('click', closeGasModal);
gasModal.addEventListener('click', (e) => { if (e.target === gasModal) closeGasModal(); });

document.getElementById('saveGasBtn').addEventListener('click', async () => {
  const candidate = gasUrlInput.value.trim();
  if (!candidate) {
    gasTestResult.className = 'text-xs rounded-xl px-3.5 py-2.5 border font-medium bg-red-50 border-red-200 text-red-700';
    gasTestResult.textContent = 'Masukkan URL Web App Google Apps Script terlebih dahulu.';
    return;
  }
  const saveBtn = document.getElementById('saveGasBtn');
  saveBtn.disabled = true;
  gasTestResult.className = 'text-xs rounded-xl px-3.5 py-2.5 border font-medium bg-amber-50 border-amber-200 text-espresso';
  gasTestResult.textContent = 'Menguji koneksi ke Google Apps Script...';

  try {
    const validUrl = normalizeGasUrl(candidate);
    const data = await fetchGasJson(`${validUrl}?action=list&_=${Date.now()}`);
    if (data.status !== 'ok') throw new Error(data.message || 'Respons tidak valid dari GAS');
    gasUrl = validUrl;
    localStorage.setItem(GAS_STORAGE_KEY, gasUrl);
    updateConnectionUI();
    allFiles = data.files || [];
    syncView();
    gasTestResult.className = 'text-xs rounded-xl px-3.5 py-2.5 border font-medium bg-emerald-50 border-emerald-200 text-emerald-800';
    gasTestResult.textContent = `Berhasil terhubung! Ditemukan ${allFiles.length} dokumen di Google Drive.`;
    showToast('Terhubung ke Google Drive!', 'success');
  } catch (err) {
    gasTestResult.className = 'text-xs rounded-xl px-3.5 py-2.5 border font-medium bg-red-50 border-red-200 text-red-700';
    gasTestResult.textContent = `Gagal terhubung: ${err.message}`;
    showToast('Gagal terhubung ke GAS.', 'error');
  } finally {
    saveBtn.disabled = false;
  }
});

document.getElementById('disconnectGasBtn').addEventListener('click', () => {
  gasUrl = '';
  localStorage.removeItem(GAS_STORAGE_KEY);
  gasUrlInput.value = '';
  allFiles = [...DEMO_FILES];
  updateConnectionUI();
  syncView();
  gasTestResult.className = 'text-xs rounded-xl px-3.5 py-2.5 border font-medium bg-stone-100 border-stone-200 text-stone-700';
  gasTestResult.textContent = 'Koneksi diputuskan. Aplikasi kembali ke Mode Demo.';
  showToast('Beralih ke Mode Demo.', 'info');
});

const codeModal = document.getElementById('codeModal');
document.getElementById('openCodeModalBtn').addEventListener('click', () => {
  codeModal.classList.remove('hidden');
  codeModal.classList.add('flex');
});
document.getElementById('closeCodeModalBtn').addEventListener('click', () => {
  codeModal.classList.add('hidden');
  codeModal.classList.remove('flex');
});
codeModal.addEventListener('click', (e) => {
  if (e.target === codeModal) {
    codeModal.classList.add('hidden');
    codeModal.classList.remove('flex');
  }
});

document.getElementById('copyCodeBtn').addEventListener('click', () => {
  const codeText = document.getElementById('gasCodeBlock').textContent;
  navigator.clipboard?.writeText(codeText).then(
    () => showToast('Kode Code.gs berhasil disalin!', 'success'),
    () => showToast('Gagal menyalin kode.', 'error')
  );
});

document.getElementById('goUploadBtn').addEventListener('click', () => switchTab('unggah'));
document.getElementById('refreshBtn').addEventListener('click', async () => {
  await fetchFiles();
  showToast(gasUrl ? 'Arsip disinkronkan dari Google Drive.' : 'Data demo berhasil dimuat ulang.', 'info');
});

async function fetchFiles() {
  const listEl = document.getElementById('fileList');
  if (!gasUrl) {
    syncView();
    return;
  }

  listEl.innerHTML = `<tr><td colspan="5" class="py-10 px-4 text-center text-sm text-stone-500">Menyinkronkan arsip dari Google Drive...</td></tr>`;

  try {
    const validUrl = normalizeGasUrl(gasUrl);
    const data = await fetchGasJson(`${validUrl}?action=list&_=${Date.now()}`);
    if (data.status === 'ok') {
      allFiles = data.files || [];
      syncView();
    } else {
      throw new Error(data.message || 'Respons server tidak valid');
    }
  } catch (err) {
    listEl.innerHTML = `<tr><td colspan="5" class="py-8 px-4 text-center text-sm text-red-700 bg-red-50">Gagal terhubung ke Google Apps Script: ${escapeHtml(err.message)}</td></tr>`;
    showToast('Gagal sinkronisasi dengan Google Drive.', 'error');
  }
}

function syncView() {
  document.getElementById('totalCount').textContent = allFiles.length;
  renderFiles();
}

function getFileIcon(name) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf') return { icon: 'file-text', cls: 'bg-red-50 text-red-600 border-red-200' };
  if (['xls', 'xlsx', 'csv'].includes(ext)) return { icon: 'file-spreadsheet', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (['doc', 'docx'].includes(ext)) return { icon: 'file-type', cls: 'bg-blue-50 text-blue-700 border-blue-200' };
  if (['ppt', 'pptx'].includes(ext)) return { icon: 'presentation', cls: 'bg-orange-50 text-orange-600 border-orange-200' };
  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) return { icon: 'image', cls: 'bg-purple-50 text-purple-600 border-purple-200' };
  return { icon: 'file', cls: 'bg-amber-50 text-espresso border-amber-200' };
}

function renderFiles() {
  const query = document.getElementById('searchInput').value.trim().toLowerCase();
  const listEl = document.getElementById('fileList');

  const filtered = allFiles.filter(f => {
    const matchDiv = activeDivisi === 'ALL' || (f.divisi || 'Umum') === activeDivisi;
    const matchName = f.name.toLowerCase().includes(query);
    return matchDiv && matchName;
  });

  document.getElementById('shownCount').textContent = `${filtered.length} berkas`;

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <tr>
        <td colspan="5" class="py-10 px-4 text-center">
          <p class="text-sm font-semibold text-stone-700">Tidak ada dokumen ditemukan</p>
          <p class="text-xs text-stone-500 mt-1">Coba ubah kata kunci pencarian atau pilih filter divisi lain.</p>
        </td>
      </tr>
    `;
    return;
  }

  listEl.innerHTML = filtered.map(f => {
    const meta = getFileIcon(f.name);
    const openBtn = f.url
      ? `<a href="${escapeHtml(f.url)}" target="_blank" rel="noopener" class="inline-flex items-center justify-center p-2 rounded-lg bg-paper hover:bg-stone-200/80 text-stone-700 transition" title="Buka di Drive"><i data-lucide="external-link" class="w-3.5 h-3.5"></i></a>`
      : '';

    return `
      <tr class="hover:bg-paper/70 transition">
        <td class="py-3 px-4">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${meta.cls}">
              <i data-lucide="${meta.icon}" class="w-4 h-4"></i>
            </div>
            <span class="font-semibold text-ink truncate" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</span>
          </div>
        </td>
        <td class="py-3 px-4">
          <span class="inline-block text-[11px] font-bold bg-amber-50 text-espresso border border-amber-200 px-2 py-0.5 rounded-md">
            ${escapeHtml(f.divisi || 'Umum')}
          </span>
        </td>
        <td class="py-3 px-4 text-xs text-stone-500 hidden sm:table-cell whitespace-nowrap">
          ${escapeHtml(f.updated || '-')} WIB
        </td>
        <td class="py-3 px-4 text-xs text-stone-500 hidden md:table-cell whitespace-nowrap">
          ${formatSize(f.size)}
        </td>
        <td class="py-3 px-4 text-right whitespace-nowrap">
          <div class="inline-flex items-center gap-1.5">
            ${openBtn}
            <button type="button" onclick="handleDownload('${escapeJs(f.name)}', '${escapeJs(f.downloadUrl || '')}')" class="inline-flex items-center gap-1 text-xs font-bold bg-ink hover:bg-espresso text-goldSoft px-3 py-1.5 rounded-lg transition">
              <i data-lucide="download" class="w-3.5 h-3.5"></i> Unduh
            </button>
            <button type="button" onclick="openDeleteModal('${escapeJs(f.id)}', '${escapeJs(f.name)}')" class="inline-flex items-center justify-center p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 transition" title="Hapus Dokumen">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  refreshIcons();
}

const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('dropZone');

function updateFileLabel(file) {
  const title = document.getElementById('fileLabelTitle');
  const sub = document.getElementById('fileLabelSub');
  if (file) {
    title.textContent = file.name;
    sub.textContent = `${formatSize(file.size)} • siap diunggah`;
  } else {
    title.textContent = 'Klik untuk pilih file atau seret ke sini';
    sub.textContent = 'PDF, DOCX, XLSX, PPTX, JPG, PNG';
  }
}

fileInput.addEventListener('change', () => updateFileLabel(fileInput.files[0]));
['dragenter', 'dragover'].forEach(evt => {
  dropZone.addEventListener(evt, (e) => { e.preventDefault(); dropZone.classList.add('drop-active'); });
});
['dragleave', 'drop'].forEach(evt => {
  dropZone.addEventListener(evt, (e) => { e.preventDefault(); dropZone.classList.remove('drop-active'); });
});
dropZone.addEventListener('drop', (e) => {
  const file = e.dataTransfer?.files?.[0];
  if (file) {
    const dt = new DataTransfer();
    dt.items.add(file);
    fileInput.files = dt.files;
    updateFileLabel(file);
  }
});

function handleDownload(name, downloadUrl) {
  if (gasUrl && downloadUrl) {
    window.open(downloadUrl, '_blank', 'noopener');
    showToast(`Membuka unduhan "${name}"...`, 'success');
  } else {
    showToast(`Mengunduh "${name}" (Mode Demo)...`, 'success');
  }
}

document.getElementById('uploadForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const file = fileInput.files[0];
  const divisi = document.getElementById('divisiInput').value;
  const status = document.getElementById('statusMsg');
  const uploadBtn = document.getElementById('uploadBtn');

  if (!file) {
    status.className = 'mt-4 text-sm rounded-xl px-4 py-3 border bg-red-50 border-red-200 text-red-700 font-medium';
    status.textContent = 'Silakan pilih file terlebih dahulu sebelum mengunggah.';
    showToast('Pilih file terlebih dahulu.', 'error');
    return;
  }

  if (gasUrl) {
    uploadBtn.disabled = true;
    uploadBtn.innerHTML = '<span>Mengunggah ke Drive...</span>';
    status.className = 'mt-4 text-sm rounded-xl px-4 py-3 border bg-amber-50 border-amber-200 text-espresso font-medium';
    status.textContent = `Mengunggah "${file.name}" ke Google Drive...`;

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = String(reader.result).split(',')[1];
      try {
        const data = await fetchGasJson(gasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'upload', fileName: file.name, mimeType: file.type || 'application/octet-stream', divisi, base64 })
        });
        if (data.status !== 'ok') throw new Error(data.message || 'Gagal mengunggah ke Drive');
        document.getElementById('uploadForm').reset();
        updateFileLabel(null);
        status.className = 'mt-4 text-sm rounded-xl px-4 py-3 border bg-emerald-50 border-emerald-200 text-emerald-800 font-medium';
        status.textContent = `Berhasil mengunggah "${file.name}" ke Google Drive.`;
        await fetchFiles();
        switchTab('daftar');
        showToast(`Berhasil mengunggah "${file.name}".`, 'success');
      } catch (err) {
        status.className = 'mt-4 text-sm rounded-xl px-4 py-3 border bg-red-50 border-red-200 text-red-700 font-medium';
        status.textContent = `Gagal unggah: ${err.message}`;
        showToast(`Gagal unggah: ${err.message}`, 'error');
      } finally {
        uploadBtn.disabled = false;
        uploadBtn.innerHTML = '<i data-lucide="send" class="w-4 h-4"></i><span>Unggah ke Google Drive</span>';
        refreshIcons();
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
    url: ''
  });

  document.getElementById('uploadForm').reset();
  updateFileLabel(null);
  status.className = 'mt-4 text-sm rounded-xl px-4 py-3 border bg-emerald-50 border-emerald-200 text-emerald-800 font-medium';
  status.textContent = `Berhasil menambahkan "${file.name}" ke divisi ${divisi} (Mode Demo).`;
  syncView();
  switchTab('daftar');
  showToast(`Berhasil mengunggah "${file.name}" (Mode Demo).`, 'success');
});

document.getElementById('searchInput').addEventListener('input', renderFiles);
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    activeDivisi = btn.dataset.divisi;
    document.querySelectorAll('.filter-btn').forEach(b => {
      const isActive = b.dataset.divisi === activeDivisi;
      b.className = isActive
        ? 'filter-btn shrink-0 bg-ink text-goldSoft text-xs font-bold px-3.5 py-2 rounded-xl transition'
        : 'filter-btn shrink-0 bg-paper hover:bg-stone-200/80 text-stone-700 text-xs font-semibold px-3.5 py-2 rounded-xl transition';
    });
    renderFiles();
  });
});

function formatSize(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function escapeJs(str) {
  return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

updateConnectionUI();
refreshIcons();
fetchFiles();
