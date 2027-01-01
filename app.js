const DRIVE_FOLDER_ID = '1Wkv301RBaksYWS6jo0nyuM7hT5arTQ01';

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'list';
  if (action === 'list') return listFiles();
  return jsonResponse({ status: 'error', message: 'Action tidak dikenal' });
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.action === 'upload') return uploadFile(data);
    if (data.action === 'delete') return deleteFile(data.id);
    return jsonResponse({ status: 'error', message: 'Action tidak valid' });
  } catch (err) {
    return jsonResponse({ status: 'error', message: err.toString() });
  }
}

function listFiles() {
  const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
  const files = folder.getFiles();
  const result = [];
  while (files.hasNext()) {
    const file = files.next();
    result.push({
      id: file.getId(),
      name: file.getName(),
      mimeType: file.getMimeType(),
      size: file.getSize(),
      url: file.getUrl(),
      downloadUrl: file.getDownloadUrl(),
      updated: Utilities.formatDate(file.getLastUpdated(), 'Asia/Jakarta', 'dd/MM/yyyy HH:mm'),
      divisi: file.getDescription() || 'Umum'
    });
  }
  result.sort((a, b) => b.updated.localeCompare(a.updated));
  return jsonResponse({ status: 'ok', files: result });
}

function uploadFile(data) {
  const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
  const decoded = Utilities.base64Decode(data.base64);
  const blob = Utilities.newBlob(decoded, data.mimeType || 'application/octet-stream', data.fileName);
  const file = folder.createFile(blob);
  if (data.divisi) file.setDescription(data.divisi);
  return jsonResponse({
    status: 'ok',
    id: file.getId(),
    name: file.getName(),
    url: file.getUrl(),
    downloadUrl: file.getDownloadUrl()
  });
}

function deleteFile(fileId) {
  const file = DriveApp.getFileById(fileId);
  file.setTrashed(true);
  return jsonResponse({ status: 'ok', message: 'Dokumen dipindahkan ke sampah' });
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
