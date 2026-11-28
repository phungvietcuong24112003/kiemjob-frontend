/**
 * Tính thời gian còn lại của gói nổi bật từ mốc `featuredUntil`.
 * @param {string|Date|null|undefined} featuredUntil
 * @param {number|null|undefined} fallbackDays
 * @returns {{ remainingText: string, untilTitle: string }}
 */
export function getFeaturedRemainingInfo(featuredUntil, fallbackDays = null) {
  if (featuredUntil) {
    const targetMs = new Date(featuredUntil).getTime();
    if (!Number.isNaN(targetMs)) {
      const diffMs = targetMs - Date.now();
      const untilTitle = `Hết hạn nổi bật: ${new Date(featuredUntil).toLocaleString('vi-VN')}`;
      if (diffMs > 0) {
        const dayMs = 24 * 60 * 60 * 1000;
        const remainingText =
          diffMs >= dayMs
            ? `Còn ${Math.ceil(diffMs / dayMs)} ngày`
            : `Còn ${Math.ceil(diffMs / (60 * 60 * 1000))} giờ`;
        return { remainingText, untilTitle };
      }
      return { remainingText: '', untilTitle };
    }
  }
  if (fallbackDays) {
    return { remainingText: `Còn ${fallbackDays} ngày`, untilTitle: '' };
  }
  return { remainingText: '', untilTitle: '' };
}
