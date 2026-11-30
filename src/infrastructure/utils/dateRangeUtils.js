const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';

/**
 * Lấy đối tượng { year, month, day } hiện tại theo múi giờ Asia/Ho_Chi_Minh
 */
export const getVietnamTodayParts = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: VN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = Number(p.value);
  }
  return { year: map.year, month: map.month, day: map.day };
};

const pad2 = (n) => String(n).padStart(2, '0');

export const formatIsoDate = ({ year, month, day }) => `${year}-${pad2(month)}-${pad2(day)}`;

const shiftDays = ({ year, month, day }, deltaDays) => {
  const d = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
};

export const DATE_PRESETS = [
  { id: 'today', label: 'Hôm nay' },
  { id: '7d', label: '7 ngày' },
  { id: 'this_month', label: 'Tháng này' },
  { id: 'last_month', label: 'Tháng trước' },
  { id: 'this_quarter', label: 'Quý này' },
  { id: 'this_year', label: 'Năm nay' },
  { id: 'custom', label: 'Tùy chọn' },
];

export const getPresetDateRange = (presetId) => {
  const today = getVietnamTodayParts();
  const to = formatIsoDate(today);

  switch (presetId) {
    case 'today':
      return { from: to, to };
    case '7d':
      return { from: formatIsoDate(shiftDays(today, -6)), to };
    case 'last_month': {
      const firstOfThisMonth = { year: today.year, month: today.month, day: 1 };
      const lastOfPrevMonth = shiftDays(firstOfThisMonth, -1);
      const firstOfPrevMonth = { year: lastOfPrevMonth.year, month: lastOfPrevMonth.month, day: 1 };
      return { from: formatIsoDate(firstOfPrevMonth), to: formatIsoDate(lastOfPrevMonth) };
    }
    case 'this_quarter': {
      const qStartMonth = Math.floor((today.month - 1) / 3) * 3 + 1;
      return { from: formatIsoDate({ year: today.year, month: qStartMonth, day: 1 }), to };
    }
    case 'this_year':
      return { from: formatIsoDate({ year: today.year, month: 1, day: 1 }), to };
    case 'this_month':
    default:
      return { from: formatIsoDate({ year: today.year, month: today.month, day: 1 }), to };
  }
};

export const formatVnNumber = (val) => new Intl.NumberFormat('vi-VN').format(Number(val) || 0);

export const formatVnCurrency = (val) => `${formatVnNumber(val)} ₫`;

export const formatVnTimeHHmm = (date = new Date()) =>
  new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

export const formatVnDate = (isoOrDateTime) => {
  if (!isoOrDateTime) return '—';
  const d = new Date(isoOrDateTime);
  if (Number.isNaN(d.getTime())) return String(isoOrDateTime);
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
};
