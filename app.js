/**
 * Konfigurasi Utama
 * URL GAS & Folder ID bisa diatur langsung dari modal "Pengaturan GAS" di menu garis tiga.
 */
const DEFAULT_GAS_URL = "";
let APPS_SCRIPT_URL = localStorage.getItem("vyakta_gas_url") || DEFAULT_GAS_URL;
let DRIVE_FOLDER_ID = localStorage.getItem("vyakta_folder_id") || "";

const DIVISIONS = ["Semua", "BPH", "KAPM", "KPSDM", "Medinfo", "Umum"];
const ITEMS_PER_PAGE = 6;

const CODE_GS_TEMPLATE = `const DEFAULT_FOLDER_ID = "GANTI_DENGAN_ID_FOLDER_GOOGLE_DRIVE";
const ADMIN_PIN = "";

function getFolderId(overrideId) {
  const props = PropertiesService.getScriptProperties();
  const saved = props.getProperty("FOLDER_ID");
  return (overrideId && String(overrideId).trim()) || (saved && saved.trim()) || DEFAULT_FOLDER_ID;
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || "list";

    if (action === "list") {
      const folderId = getFolderId(params.folderId);
      const folder = DriveApp.getFolderById(folderId);
      const files = folder.getFiles();
      const result = [];

      while (files.hasNext()) {
        const f = files.next();
        result.push({
          id: f.getId(),
          name: f.getName(),
          division: f.getDescription() || "Umum",
          size: f.getSize(),
          date: f.getDateCreated().toISOString(),
          url: f.getUrl(),
        });
      }

      result.sort((a, b) => new Date(b.date) - new Date(a.date));
      return jsonResponse({ status: "ok", folderId, files: result });
    }

    if (action === "getConfig") {
      return jsonResponse({ status: "ok", folderId: getFolderId("") });
    }

    return jsonResponse({ status: "error", message: "Action tidak dikenal" });
  } catch (err) {
    return jsonResponse({ status: "error", message: err.message });
  }
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    const body = JSON.parse(raw);

    if (body.action === "setFolder") {
      if (ADMIN_PIN && String(body.pin || "") !== ADMIN_PIN) {
        return jsonResponse({ status: "error", message: "PIN salah." });
      }
      const newFolderId = String(body.folderId || "").trim();
      if (!newFolderId) {
        return jsonResponse({ status: "error", message: "Folder ID tidak boleh kosong." });
      }
      DriveApp.getFolderById(newFolderId);
      PropertiesService.getScriptProperties().setProperty("FOLDER_ID", newFolderId);
      return jsonResponse({ status: "ok", folderId: newFolderId });
    }

    const folderId = getFolderId(body.folderId);
    const folder = DriveApp.getFolderById(folderId);

    if (body.action === "upload") {
      const cleanName = String(body.name || body.fileName || "").trim();
      if (!cleanName) {
        return jsonResponse({ status: "error", message: "Nama file tidak boleh kosong." });
      }
      if (!body.base64) {
        return jsonResponse({ status: "error", message: "Data base64 file kosong." });
      }

      const bytes = Utilities.base64Decode(body.base64);
      const mimeType = body.mimeType || "application/octet-stream";
      const blob = Utilities.newBlob(bytes, mimeType, cleanName);
      blob.setName(cleanName);

      const file = folder.createFile(blob);
      file.setDescription(body.division || "Umum");

      return jsonResponse({
        status: "ok",
        id: file.getId(),
        name: file.getName(),
        url: file.getUrl(),
      });
    }

    if (body.action === "delete") {
      if (!body.id) {
        return jsonResponse({ status: "error", message: "ID file tidak ditemukan." });
      }
      const file = DriveApp.getFileById(body.id);
      file.setTrashed(true);
      return jsonResponse({ status: "ok" });
    }

    return jsonResponse({ status: "error", message: "Action POST tidak dikenal" });
  } catch (err) {
    return jsonResponse({ status: "error", message: err.message });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}`;

const DEMO_DOCUMENTS = [
  {
    id: "doc-1",
    name: "Laporan Kegiatan 2026.pdf",
    division: "BPH",
    size: 2457600,
    date: "2026-12-12T14:30:00",
    url: "#",
  },
  {
    id: "doc-2",
    name: "Proposal Program Kerja.docx",
    division: "KAPM",
    size: 1126400,
    date: "2026-12-10T09:15:00",
    url: "#",
  },
  {
    id: "doc-3",
    name: "Data Anggota.xlsx",
    division: "KPSDM",
    size: 250880,
    date: "2026-12-08T16:45:00",
    url: "#",
  },
  {
    id: "doc-4",
    name: "Notulen Rapat Desember.pdf",
    division: "BPH",
    size: 1003520,
    date: "2026-12-05T20:00:00",
    url: "#",
  },
  {
    id: "doc-5",
    name: "Surat Undangan Kegiatan.docx",
    division: "Umum",
    size: 626688,
    date: "2026-12-01T10:20:00",
    url: "#",
  },
  {
    id: "doc-6",
    name: "Dokumentasi Kegiatan.jpg",
    division: "Medinfo",
    size: 1887436,
    date: "2026-11-28T13:10:00",
    url: "#",
  },
];

let state = {
  documents: [],
  activeDivision: "Semua",
  searchQuery: "",
  currentPage: 1,
  isDemo: !APPS_SCRIPT_URL.trim(),
};

const el = {
  divisionFilters: document.getElementById("divisionFilters"),
  documentGrid: document.getElementById("documentGrid"),
  emptyState: document.getElementById("emptyState"),
  pagination: document.getElementById("pagination"),
  searchInput: document.getElementById("searchInput"),
  modeBadge: document.getElementById("modeBadge"),
  modeBadgeMobile: document.getElementById("modeBadgeMobile"),
  statusDot: document.getElementById("statusDot"),
  // Modal Upload
  uploadModal: document.getElementById("uploadModal"),
  btnOpenUpload: document.getElementById("btnOpenUpload"),
  btnCloseUpload: document.getElementById("btnCloseUpload"),
  btnCancelUpload: document.getElementById("btnCancelUpload"),
  uploadForm: document.getElementById("uploadForm"),
  uploadFile: document.getElementById("uploadFile"),
  fileLabel: document.getElementById("fileLabel"),
  uploadDivision: document.getElementById("uploadDivision"),
  uploadName: document.getElementById("uploadName"),
  btnSubmitUpload: document.getElementById("btnSubmitUpload"),
  // Sync & Drawer
  btnSyncDesktop: document.getElementById("btnSyncDesktop"),
  btnSyncMobile: document.getElementById("btnSyncMobile"),
  btnUploadMobile: document.getElementById("btnUploadMobile"),
  btnOpenMenu: document.getElementById("btnOpenMenu"),
  btnOpenMenuDesktop: document.getElementById("btnOpenMenuDesktop"),
  btnCloseMenu: document.getElementById("btnCloseMenu"),
  mobileDrawer: document.getElementById("mobileDrawer"),
  drawerBackdrop: document.getElementById("drawerBackdrop"),
  // Modal GAS & Code.gs
  btnOpenGasSettings: document.getElementById("btnOpenGasSettings"),
  gasModal: document.getElementById("gasModal"),
  btnCloseGas: document.getElementById("btnCloseGas"),
  gasForm: document.getElementById("gasForm"),
  gasUrlInput: document.getElementById("gasUrlInput"),
  gasFolderIdInput: document.getElementById("gasFolderIdInput"),
  gasPinInput: document.getElementById("gasPinInput"),
  btnResetGas: document.getElementById("btnResetGas"),
  btnOpenCodeGs: document.getElementById("btnOpenCodeGs"),
  codeGsModal: document.getElementById("codeGsModal"),
  btnCloseCodeGs: document.getElementById("btnCloseCodeGs"),
  codeGsContent: document.getElementById("codeGsContent"),
  btnCopyCodeGs: document.getElementById("btnCopyCodeGs"),
  // Toast
  toast: document.getElementById("toast"),
  toastMessage: document.getElementById("toastMessage"),
};

document.addEventListener("DOMContentLoaded", () => {
  updateStatusUI();
  bindEvents();
  renderDivisionFilters();
  loadDocuments();
});

function updateStatusUI() {
  const label = state.isDemo ? "Mode Demo (Lokal)" : "Terhubung ke Google Drive";
  if (el.modeBadge) el.modeBadge.textContent = label;
  if (el.modeBadgeMobile) el.modeBadgeMobile.textContent = `Status: ${label}`;
  if (el.statusDot) {
    el.statusDot.className = state.isDemo
      ? "w-2 h-2 rounded-full bg-amber-500"
      : "w-2 h-2 rounded-full bg-emerald-500";
  }
}

function bindEvents() {
  if (el.searchInput) {
    el.searchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value.toLowerCase().trim();
      state.currentPage = 1;
      renderDocuments();
    });
  }

  if (el.btnOpenUpload) el.btnOpenUpload.addEventListener("click", openUploadModal);
  if (el.btnUploadMobile) {
    el.btnUploadMobile.addEventListener("click", () => {
      closeDrawer();
      openUploadModal();
    });
  }
  if (el.btnCloseUpload) el.btnCloseUpload.addEventListener("click", closeUploadModal);
  if (el.btnCancelUpload) el.btnCancelUpload.addEventListener("click", closeUploadModal);
  if (el.uploadFile) {
    el.uploadFile.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (el.fileLabel) {
        el.fileLabel.textContent = file
          ? `${file.name} (${formatFileSize(file.size)})`
          : "Klik untuk pilih file (PDF, DOCX, XLSX, JPG, PNG)";
      }
    });
  }
  if (el.uploadForm) el.uploadForm.addEventListener("submit", handleUpload);

  if (el.btnSyncDesktop) el.btnSyncDesktop.addEventListener("click", () => loadDocuments(true));
  if (el.btnSyncMobile) {
    el.btnSyncMobile.addEventListener("click", () => {
      closeDrawer();
      loadDocuments(true);
    });
  }

  if (el.btnOpenMenu && el.mobileDrawer) {
    el.btnOpenMenu.addEventListener("click", () => el.mobileDrawer.classList.remove("hidden"));
  }
  if (el.btnOpenMenuDesktop && el.mobileDrawer) {
    el.btnOpenMenuDesktop.addEventListener("click", () => el.mobileDrawer.classList.remove("hidden"));
  }
  if (el.btnCloseMenu) el.btnCloseMenu.addEventListener("click", closeDrawer);
  if (el.drawerBackdrop) el.drawerBackdrop.addEventListener("click", closeDrawer);

  if (el.btnOpenGasSettings && el.gasModal) {
    el.btnOpenGasSettings.addEventListener("click", () => {
      closeDrawer();
      if (el.gasUrlInput) el.gasUrlInput.value = APPS_SCRIPT_URL;
      if (el.gasFolderIdInput) el.gasFolderIdInput.value = DRIVE_FOLDER_ID;
      if (el.gasPinInput) el.gasPinInput.value = "";
      el.gasModal.classList.remove("hidden");
      el.gasModal.classList.add("flex");
    });
  }
  if (el.btnCloseGas && el.gasModal) {
    el.btnCloseGas.addEventListener("click", () => {
      el.gasModal.classList.add("hidden");
      el.gasModal.classList.remove("flex");
    });
  }
  if (el.gasForm && el.gasModal) {
    el.gasForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const newUrl = el.gasUrlInput ? el.gasUrlInput.value.trim() : "";
      const newFolderId = el.gasFolderIdInput ? el.gasFolderIdInput.value.trim() : "";
      const pin = el.gasPinInput ? el.gasPinInput.value.trim() : "";

      APPS_SCRIPT_URL = newUrl;
      DRIVE_FOLDER_ID = newFolderId;

      if (newUrl) localStorage.setItem("vyakta_gas_url", newUrl);
      else localStorage.removeItem("vyakta_gas_url");

      if (newFolderId) localStorage.setItem("vyakta_folder_id", newFolderId);
      else localStorage.removeItem("vyakta_folder_id");

      state.isDemo = !APPS_SCRIPT_URL;
      updateStatusUI();
      el.gasModal.classList.add("hidden");
      el.gasModal.classList.remove("flex");

      if (APPS_SCRIPT_URL && newFolderId) {
        try {
          const res = await fetch(APPS_SCRIPT_URL, {
            method: "POST",
            body: JSON.stringify({ action: "setFolder", folderId: newFolderId, pin }),
          });
          const data = await res.json();
          if (data.status !== "ok") {
            showToast(`Folder GAS gagal disimpan: ${data.message}`, true);
            return;
          }
          showToast("URL & Folder ID GAS tersimpan!");
        } catch (err) {
          showToast(`Gagal menyimpan Folder ID: ${err.message}`, true);
          return;
        }
      } else {
        showToast(state.isDemo ? "Beralih ke Mode Demo (Lokal)." : "URL GAS disimpan!");
      }

      loadDocuments(true);
    });
  }
  if (el.btnResetGas && el.gasModal) {
    el.btnResetGas.addEventListener("click", () => {
      if (el.gasUrlInput) el.gasUrlInput.value = "";
      if (el.gasFolderIdInput) el.gasFolderIdInput.value = "";
      if (el.gasPinInput) el.gasPinInput.value = "";
      APPS_SCRIPT_URL = "";
      DRIVE_FOLDER_ID = "";
      localStorage.removeItem("vyakta_gas_url");
      localStorage.removeItem("vyakta_folder_id");
      state.isDemo = true;
      updateStatusUI();
      el.gasModal.classList.add("hidden");
      el.gasModal.classList.remove("flex");
      showToast("Kembali ke Mode Demo (Lokal).");
      loadDocuments();
    });
  }

  if (el.btnOpenCodeGs && el.codeGsModal) {
    el.btnOpenCodeGs.addEventListener("click", () => {
      closeDrawer();
      if (el.codeGsContent) el.codeGsContent.textContent = CODE_GS_TEMPLATE;
      el.codeGsModal.classList.remove("hidden");
      el.codeGsModal.classList.add("flex");
    });
  }
  if (el.btnCloseCodeGs && el.codeGsModal) {
    el.btnCloseCodeGs.addEventListener("click", () => {
      el.codeGsModal.classList.add("hidden");
      el.codeGsModal.classList.remove("flex");
    });
  }
  if (el.btnCopyCodeGs) {
    el.btnCopyCodeGs.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(CODE_GS_TEMPLATE);
        showToast("Kode Code.gs berhasil disalin!");
      } catch {
        showToast("Gagal menyalin otomatis, silakan blok & copy manual.", true);
      }
    });
  }
}

function closeDrawer() {
  if (el.mobileDrawer) el.mobileDrawer.classList.add("hidden");
}

function openUploadModal() {
  if (!el.uploadModal) return;
  el.uploadModal.classList.remove("hidden");
  el.uploadModal.classList.add("flex");
}

function closeUploadModal() {
  if (!el.uploadModal) return;
  el.uploadModal.classList.add("hidden");
  el.uploadModal.classList.remove("flex");
  if (el.uploadForm) el.uploadForm.reset();
  if (el.fileLabel) el.fileLabel.textContent = "Klik untuk pilih file (PDF, DOCX, XLSX, JPG, PNG)";
}

function showToast(message, isError = false) {
  if (!el.toast || !el.toastMessage) return;
  el.toastMessage.textContent = message;
  el.toast.className = `fixed bottom-5 right-5 z-[60] flex items-center gap-2.5 px-4 py-3 rounded-2xl text-sm font-medium shadow-xl ${
    isError ? "bg-red-700 text-white" : "bg-brown-800 text-cream-50"
  }`;
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    el.toast.classList.add("hidden");
    el.toast.classList.remove("flex");
  }, 3000);
}

function renderDivisionFilters() {
  if (!el.divisionFilters) return;
  el.divisionFilters.innerHTML = DIVISIONS.map((div) => {
    const active = state.activeDivision === div;
    return `
      <button
        data-division="${div}"
        class="px-5 py-2 rounded-full text-sm font-semibold whitespace-nowrap border transition ${
          active
            ? "bg-brown-600 text-cream-50 border-brown-600 shadow-sm"
            : "bg-cream-100/90 text-brown-700 border-cream-200 hover:bg-cream-200"
        }"
      >
        ${div}
      </button>
    `;
  }).join("");

  el.divisionFilters.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeDivision = btn.dataset.division;
      state.currentPage = 1;
      renderDivisionFilters();
      renderDocuments();
    });
  });
}

async function loadDocuments(showNotif = false) {
  if (state.isDemo) {
    const saved = localStorage.getItem("vyakta_arsip_demo");
    state.documents = saved ? JSON.parse(saved) : [...DEMO_DOCUMENTS];
    renderDocuments();
    if (showNotif) showToast("Data demo berhasil diperbarui.");
    return;
  }

  try {
    showToast("Menyinkronkan dengan Google Drive...");
    const folderParam = DRIVE_FOLDER_ID ? `&folderId=${encodeURIComponent(DRIVE_FOLDER_ID)}` : "";
    const res = await fetch(`${APPS_SCRIPT_URL}?action=list${folderParam}`);
    const data = await res.json();
    if (data.status === "ok" && Array.isArray(data.files)) {
      state.documents = data.files;
      renderDocuments();
      if (showNotif) showToast("Sinkronisasi selesai.");
    } else {
      throw new Error(data.message || "Gagal memuat file.");
    }
  } catch (err) {
    showToast(`Gagal memuat: ${err.message}`, true);
    renderDocuments();
  }
}

function getFilteredDocuments() {
  return state.documents.filter((doc) => {
    const matchDiv =
      state.activeDivision === "Semua" ||
      (doc.division || "Umum").toLowerCase() === state.activeDivision.toLowerCase();
    const matchQuery =
      !state.searchQuery ||
      doc.name.toLowerCase().includes(state.searchQuery) ||
      (doc.division || "").toLowerCase().includes(state.searchQuery);
    return matchDiv && matchQuery;
  });
}

function renderDocuments() {
  if (!el.documentGrid || !el.emptyState || !el.pagination) return;
  const filtered = getFilteredDocuments();
  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  if (state.currentPage > totalPages) state.currentPage = totalPages;

  const start = (state.currentPage - 1) * ITEMS_PER_PAGE;
  const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);

  if (pageItems.length === 0) {
    el.documentGrid.innerHTML = "";
    el.emptyState.classList.remove("hidden");
    el.pagination.innerHTML = "";
    return;
  }

  el.emptyState.classList.add("hidden");

  el.documentGrid.innerHTML = pageItems
    .map((doc) => {
      const ext = getExtension(doc.name);
      const badge = getFileBadgeStyle(ext);
      return `
        <article class="bg-white rounded-2xl border border-cream-200 p-4 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-4">
          <div class="flex items-start gap-3.5">
            <div class="w-14 h-16 shrink-0 rounded-xl ${badge.bg} ${badge.text} flex flex-col items-center justify-center font-extrabold text-xs tracking-wider shadow-xs">
              <span>${ext}</span>
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-start justify-between gap-2">
                <h3 class="font-bold text-brown-800 text-sm leading-snug break-words line-clamp-2" title="${escapeHtml(doc.name)}">
                  ${escapeHtml(doc.name)}
                </h3>
                <button
                  onclick="handleDelete('${doc.id}', '${escapeHtml(doc.name)}')"
                  title="Hapus dokumen"
                  class="p-1.5 rounded-lg text-brown-500/70 hover:text-red-600 hover:bg-red-50 transition shrink-0"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
              <div class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-brown-600/80">
                <span class="px-2 py-0.5 rounded-full bg-cream-100 text-brown-700 font-semibold">${escapeHtml(doc.division || "Umum")}</span>
                <span>${formatDate24(doc.date)}</span>
                <span>•</span>
                <span>${formatFileSize(doc.size)}</span>
              </div>
            </div>
          </div>

          <div class="pt-1 flex gap-2">
            <button
              onclick="handleDownload('${doc.id}', '${escapeHtml(doc.url || "#")}', '${escapeHtml(doc.name)}')"
              class="w-full py-2 px-4 rounded-full bg-cream-100 hover:bg-brown-600 hover:text-cream-50 text-brown-700 font-semibold text-xs flex items-center justify-center gap-1.5 transition"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Unduh Dokumen
            </button>
          </div>
        </article>
      `;
    })
    .join("");

  renderPagination(totalPages);
}

function renderPagination(totalPages) {
  if (totalPages <= 1) {
    el.pagination.innerHTML = "";
    return;
  }

  let html = `
    <button
      onclick="changePage(${state.currentPage - 1})"
      ${state.currentPage === 1 ? "disabled" : ""}
      class="w-9 h-9 rounded-full bg-white border border-cream-200 flex items-center justify-center text-brown-700 disabled:opacity-40 hover:bg-cream-100 transition"
    >&lsaquo;</button>
  `;

  for (let i = 1; i <= totalPages; i++) {
    const active = i === state.currentPage;
    html += `
      <button
        onclick="changePage(${i})"
        class="w-9 h-9 rounded-full text-sm font-bold transition ${
          active
            ? "bg-brown-600 text-cream-50 shadow-sm"
            : "bg-white border border-cream-200 text-brown-700 hover:bg-cream-100"
        }"
      >${i}</button>
    `;
  }

  html += `
    <button
      onclick="changePage(${state.currentPage + 1})"
      ${state.currentPage === totalPages ? "disabled" : ""}
      class="w-9 h-9 rounded-full bg-white border border-cream-200 flex items-center justify-center text-brown-700 disabled:opacity-40 hover:bg-cream-100 transition"
    >&rsaquo;</button>
  `;

  el.pagination.innerHTML = html;
}

window.changePage = function (page) {
  state.currentPage = page;
  renderDocuments();
  window.scrollTo({ top: 0, behavior: "smooth" });
};

async function handleUpload(e) {
  e.preventDefault();
  const file = el.uploadFile.files[0];
  if (!file) return showToast("Pilih file terlebih dahulu.", true);

  const division = el.uploadDivision.value;
  const rawCustom = el.uploadName.value.trim();
  const originalExt = file.name.includes(".") ? file.name.split(".").pop() : "";
  const fileName = rawCustom
    ? rawCustom.includes(".") || !originalExt
      ? rawCustom
      : `${rawCustom}.${originalExt}`
    : file.name || `dokumen-${Date.now()}`;

  el.btnSubmitUpload.disabled = true;
  el.btnSubmitUpload.textContent = "Mengunggah...";

  try {
    if (state.isDemo) {
      const newDoc = {
        id: `doc-${Date.now()}`,
        name: fileName,
        division,
        size: file.size,
        date: new Date().toISOString(),
        url: "#",
      };
      state.documents.unshift(newDoc);
      localStorage.setItem("vyakta_arsip_demo", JSON.stringify(state.documents));
      closeUploadModal();
      renderDocuments();
      showToast("Dokumen berhasil ditambahkan (Mode Demo).");
    } else {
      const base64Data = await fileToBase64(file);
      const res = await fetch(APPS_SCRIPT_URL, {
        method: "POST",
        body: JSON.stringify({
          action: "upload",
          name: fileName,
          fileName,
          mimeType: file.type || "application/octet-stream",
          division,
          folderId: DRIVE_FOLDER_ID || undefined,
          base64: base64Data,
        }),
      });
      const result = await res.json();
      if (result.status !== "ok") throw new Error(result.message || "Upload gagal.");
      closeUploadModal();
      showToast("Dokumen berhasil diunggah ke Google Drive!");
      await loadDocuments();
    }
  } catch (err) {
    showToast(`Gagal unggah: ${err.message}`, true);
  } finally {
    el.btnSubmitUpload.disabled = false;
    el.btnSubmitUpload.textContent = "Simpan & Unggah";
  }
}

window.handleDownload = function (id, url, name) {
  if (state.isDemo || url === "#") {
    showToast(`Mode Demo: Simulasi mengunduh "${name}".`);
    return;
  }
  const downloadUrl = `https://drive.google.com/uc?export=download&id=${id}`;
  window.open(downloadUrl, "_blank");
};

window.handleDelete = async function (id, name) {
  if (!confirm(`Hapus dokumen "${name}"?`)) return;

  if (state.isDemo) {
    state.documents = state.documents.filter((d) => d.id !== id);
    localStorage.setItem("vyakta_arsip_demo", JSON.stringify(state.documents));
    renderDocuments();
    showToast("Dokumen dihapus (Mode Demo).");
    return;
  }

  try {
    const res = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      body: JSON.stringify({ action: "delete", id, folderId: DRIVE_FOLDER_ID || undefined }),
    });
    const result = await res.json();
    if (result.status !== "ok") throw new Error(result.message || "Gagal menghapus.");
    state.documents = state.documents.filter((d) => d.id !== id);
    renderDocuments();
    showToast("Dokumen berhasil dihapus dari Drive.");
  } catch (err) {
    showToast(`Gagal hapus: ${err.message}`, true);
  }
};

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
}

function getExtension(name) {
  const parts = (name || "").split(".");
  return parts.length > 1 ? parts.pop().toUpperCase().slice(0, 4) : "FILE";
}

function getFileBadgeStyle(ext) {
  if (ext === "PDF") return { bg: "bg-red-600", text: "text-white" };
  if (ext === "DOC" || ext === "DOCX") return { bg: "bg-blue-600", text: "text-white" };
  if (ext === "XLS" || ext === "XLSX" || ext === "CSV") return { bg: "bg-emerald-600", text: "text-white" };
  if (["JPG", "JPEG", "PNG", "WEBP"].includes(ext)) return { bg: "bg-violet-600", text: "text-white" };
  return { bg: "bg-brown-600", text: "text-cream-50" };
}

function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function formatDate24(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "-";
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const day = d.getDate();
  const month = months[d.getMonth()];
  const year = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${day} ${month} ${year} ${hh}:${mm}`;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
