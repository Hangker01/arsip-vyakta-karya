const DEFAULT_FOLDER_ID = "GANTI_DENGAN_ID_FOLDER_GOOGLE_DRIVE";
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
}
