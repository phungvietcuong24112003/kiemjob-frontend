/**
 * Tải trực tiếp file từ URL về máy người dùng (tránh trình duyệt mở tab mới).
 */
export async function downloadFileFromUrl(url, fileName = 'document.pdf') {
  if (!url) return;
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
  } catch {
    // Fallback khi cross-origin không cho fetch blob (URL đã có Content-Disposition: attachment)
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
}
