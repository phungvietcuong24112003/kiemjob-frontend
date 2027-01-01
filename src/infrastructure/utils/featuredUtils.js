/**
 * Định dạng thời gian đầy đủ gồm giờ:phút:giây ngày/tháng/năm (vi-VN).
 * @param {string|Date|null|undefined} value
 * @returns {string}
 */
export function formatDateTimeWithSeconds(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/**
 * Tính chuỗi đếm ngược chính xác đến từng giây.
 * @param {string|Date|null|undefined} targetValue
 * @param {number} nowMs
 * @returns {string}
 */
export function formatCountdownWithSeconds(targetValue, nowMs = Date.now()) {
  if (!targetValue) return '';
  const targetMs = new Date(targetValue).getTime();
  if (Number.isNaN(targetMs)) return '';
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return 'Đã hết hạn';

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');

  if (days > 0) {
    return `Còn ${days} ngày ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `Còn ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Tính thời gian còn lại của gói nổi bật từ mốc `featuredUntil`.
 * @param {string|Date|null|undefined} featuredUntil
 * @param {number|null|undefined} fallbackDays
 * @param {number} nowMs
 * @returns {{ remainingText: string, untilText: string, untilTitle: string, isExpired: boolean }}
 */
export function getFeaturedRemainingInfo(featuredUntil, fallbackDays = null, nowMs = Date.now()) {
  if (featuredUntil) {
    const targetMs = new Date(featuredUntil).getTime();
    if (!Number.isNaN(targetMs)) {
      const untilText = formatDateTimeWithSeconds(featuredUntil);
      const untilTitle = `Hết hạn nổi bật: ${untilText}`;
      const diffMs = targetMs - nowMs;
      if (diffMs > 0) {
        const remainingText = formatCountdownWithSeconds(featuredUntil, nowMs);
        return { remainingText, untilText, untilTitle, isExpired: false };
      }
      return { remainingText: 'Đã hết hạn', untilText, untilTitle, isExpired: true };
    }
  }
  if (fallbackDays) {
    return { remainingText: `Còn ${fallbackDays} ngày`, untilText: '', untilTitle: '', isExpired: false };
  }
  return { remainingText: '', untilText: '', untilTitle: '', isExpired: false };
}
