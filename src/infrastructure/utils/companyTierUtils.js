/**
 * Tiện ích hỗ trợ xếp hạng thành viên doanh nghiệp (Membership Tier) & Tổng chi tiêu (Total Spending)
 * Định mức nạp:
 * - Dưới 500.000 đ: Bronze
 * - Từ 500.000 đ đến dưới 2.000.000 đ: Silver
 * - Từ 2.000.000 đ đến dưới 5.000.000 đ: Gold
 * - Từ 5.000.000 đ đến dưới 10.000.000 đ: Platinum
 * - Từ 10.000.000 đ trở lên: Diamond
 */

export const TIER_THRESHOLDS = {
  BRONZE: 0,
  SILVER: 500000,
  GOLD: 2000000,
  PLATINUM: 5000000,
  DIAMOND: 10000000,
};

export const TIER_CONFIG = {
  bronze: {
    key: 'bronze',
    name: 'Bronze',
    label: 'Hội viên Bronze',
    color: 'amber',
    badgeClass: 'bg-amber-50 text-amber-800 border border-amber-300',
    icon: null,
    description: 'Thành viên cơ bản',
  },
  silver: {
    key: 'silver',
    name: 'Silver',
    label: 'Đối tác Silver',
    color: 'slate',
    badgeClass: 'bg-slate-100 text-slate-800 border border-slate-300 ring-1 ring-slate-400/30',
    icon: null,
    description: 'Nạp từ 500.000 đ',
  },
  gold: {
    key: 'gold',
    name: 'Gold VIP',
    label: 'Đối tác Gold VIP',
    color: 'yellow',
    badgeClass: 'bg-yellow-50 text-yellow-800 border border-yellow-400 ring-1 ring-yellow-400/50 shadow-xs',
    icon: null,
    description: 'Nạp từ 2.000.000 đ',
  },
  platinum: {
    key: 'platinum',
    name: 'Platinum VIP',
    label: 'Đối tác Platinum VIP',
    color: 'purple',
    badgeClass: 'bg-gradient-to-r from-purple-50 to-indigo-50 text-purple-900 border border-purple-300 ring-1 ring-purple-400/40 shadow-xs',
    icon: null,
    description: 'Nạp từ 5.000.000 đ',
  },
  diamond: {
    key: 'diamond',
    name: 'Diamond VIP',
    label: 'Đối tác Diamond VIP',
    color: 'sky',
    badgeClass: 'bg-gradient-to-r from-cyan-100 via-sky-100 to-blue-200 text-sky-950 border border-sky-400/80 ring-1 ring-cyan-400/60 shadow-[0_2px_10px_-2px_rgba(14,165,233,0.45)]',
    icon: null,
    description: 'Nạp từ 10.000.000 đ',
  },
};

export const getCompanyTypeLabel = (companyType = '') => {
  const normalized = String(companyType || '').trim().toLowerCase();
  if (normalized === 'small') return 'Doanh nghiệp nhỏ';
  if (normalized === 'big') return 'Doanh nghiệp lớn';
  return companyType || '';
};

export const getTierConfig = (tier = 'bronze') => {
  const normalized = (tier || '').toLowerCase().trim();
  return TIER_CONFIG[normalized] || TIER_CONFIG.bronze;
};

/**
 * Trả về màu chữ, huy hiệu và icon cho tên công ty theo hạng thành viên:
 * - Bronze (Đồng): Màu đồng
 * - Silver (Bạc): Màu bạc
 * - Gold (Vàng): Màu vàng kim
 * - Platinum (Bạch kim): Màu tím bạch kim
 * - Diamond (Kim cương): Màu xanh biển óng ánh
 */
export const getCompanyTierStyle = (tier = 'bronze') => {
  const normalized = (tier || '').toLowerCase().trim();
  switch (normalized) {
    case 'diamond':
      return {
        key: 'diamond',
        name: 'Diamond',
        label: 'Kim cương',
        textClass: 'bg-gradient-to-r from-cyan-600 via-sky-600 to-blue-700 bg-clip-text text-transparent font-extrabold hover:opacity-85',
        badgeClass: 'bg-gradient-to-r from-cyan-100 via-sky-100 to-blue-200 text-sky-950 border border-sky-400/80 ring-1 ring-cyan-400/50 shadow-[0_2px_10px_-2px_rgba(14,165,233,0.4)]',
        icon: 'diamond',
        iconColor: 'text-sky-500',
      };
    case 'platinum':
      return {
        key: 'platinum',
        name: 'Platinum',
        label: 'Bạch kim',
        textClass: 'text-[#6d28d9] hover:text-[#581c87] font-extrabold',
        badgeClass: 'bg-purple-100 text-purple-900 border border-purple-300',
        icon: 'workspace_premium',
        iconColor: 'text-[#7c3aed]',
      };
    case 'gold':
      return {
        key: 'gold',
        name: 'Gold',
        label: 'Vàng',
        textClass: 'text-[#b45309] hover:text-[#78350f] font-extrabold',
        badgeClass: 'bg-amber-100 text-amber-900 border border-amber-300',
        icon: 'award_star',
        iconColor: 'text-amber-500',
      };
    case 'silver':
      return {
        key: 'silver',
        name: 'Silver',
        label: 'Bạc',
        textClass: 'text-[#475569] hover:text-[#1e293b] font-bold',
        badgeClass: 'bg-slate-100 text-slate-800 border border-slate-300',
        icon: 'military_tech',
        iconColor: 'text-slate-400',
      };
    case 'bronze':
    default:
      return {
        key: 'bronze',
        name: 'Bronze',
        label: 'Đồng',
        textClass: 'text-[#9a3412] hover:text-[#7c2d12] font-semibold',
        badgeClass: 'bg-amber-50 text-amber-800 border border-amber-300/60',
        icon: null,
        iconColor: 'text-[#b45309]',
      };
  }
};

/**
 * Trả về class viền óng ánh cho thẻ tin nổi bật (isFeatured = true) theo hạng công ty
 */
export const getFeaturedCardBorderClass = (tier = 'bronze') => {
  const normalized = (tier || '').toLowerCase().trim();
  switch (normalized) {
    case 'diamond':
      return 'featured-tier-card featured-tier-diamond';
    case 'platinum':
      return 'featured-tier-card featured-tier-platinum';
    case 'gold':
      return 'featured-tier-card featured-tier-gold';
    case 'silver':
      return 'featured-tier-card featured-tier-silver';
    case 'bronze':
    default:
      return 'featured-tier-card featured-tier-bronze';
  }
};

export const formatCurrency = (amount = 0) => {
  return Number(amount || 0).toLocaleString('vi-VN') + ' đ';
};

export const getTierProgress = (totalSpending = 0) => {
  const spent = Number(totalSpending || 0);
  if (spent < TIER_THRESHOLDS.SILVER) {
    const diff = TIER_THRESHOLDS.SILVER - spent;
    const percent = Math.min(100, Math.max(0, Math.round((spent / TIER_THRESHOLDS.SILVER) * 100)));
    return {
      currentTier: 'bronze',
      nextTier: 'silver',
      nextTierName: 'Silver',
      currentSpending: spent,
      targetAmount: TIER_THRESHOLDS.SILVER,
      neededAmount: diff,
      percent,
      isMaxTier: false,
    };
  } else if (spent < TIER_THRESHOLDS.GOLD) {
    const currentRange = TIER_THRESHOLDS.GOLD - TIER_THRESHOLDS.SILVER;
    const currentSpent = spent - TIER_THRESHOLDS.SILVER;
    const diff = TIER_THRESHOLDS.GOLD - spent;
    const percent = Math.min(100, Math.max(0, Math.round((currentSpent / currentRange) * 100)));
    return {
      currentTier: 'silver',
      nextTier: 'gold',
      nextTierName: 'Gold',
      currentSpending: spent,
      targetAmount: TIER_THRESHOLDS.GOLD,
      neededAmount: diff,
      percent,
      isMaxTier: false,
    };
  } else if (spent < TIER_THRESHOLDS.PLATINUM) {
    const currentRange = TIER_THRESHOLDS.PLATINUM - TIER_THRESHOLDS.GOLD;
    const currentSpent = spent - TIER_THRESHOLDS.GOLD;
    const diff = TIER_THRESHOLDS.PLATINUM - spent;
    const percent = Math.min(100, Math.max(0, Math.round((currentSpent / currentRange) * 100)));
    return {
      currentTier: 'gold',
      nextTier: 'platinum',
      nextTierName: 'Platinum VIP',
      currentSpending: spent,
      targetAmount: TIER_THRESHOLDS.PLATINUM,
      neededAmount: diff,
      percent,
      isMaxTier: false,
    };
  } else if (spent < TIER_THRESHOLDS.DIAMOND) {
    const currentRange = TIER_THRESHOLDS.DIAMOND - TIER_THRESHOLDS.PLATINUM;
    const currentSpent = spent - TIER_THRESHOLDS.PLATINUM;
    const diff = TIER_THRESHOLDS.DIAMOND - spent;
    const percent = Math.min(100, Math.max(0, Math.round((currentSpent / currentRange) * 100)));
    return {
      currentTier: 'platinum',
      nextTier: 'diamond',
      nextTierName: 'Diamond VIP',
      currentSpending: spent,
      targetAmount: TIER_THRESHOLDS.DIAMOND,
      neededAmount: diff,
      percent,
      isMaxTier: false,
    };
  } else {
    return {
      currentTier: 'diamond',
      nextTier: null,
      nextTierName: 'Diamond VIP',
      currentSpending: spent,
      targetAmount: TIER_THRESHOLDS.DIAMOND,
      neededAmount: 0,
      percent: 100,
      isMaxTier: true,
    };
  }
};

