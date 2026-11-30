import React, { useState, useEffect, useCallback } from 'react';
import { adminStatsApi } from '../../../infrastructure/api';
import {
  getPresetDateRange,
  formatVnTimeHHmm,
} from '../../../infrastructure/utils/dateRangeUtils';
import StatsFilterBar from '../../components/admin/stats/StatsFilterBar';
import KpiCardsRow from '../../components/admin/stats/KpiCardsRow';
import RevenueChart from '../../components/admin/stats/RevenueChart';
import TopCompaniesTable from '../../components/admin/stats/TopCompaniesTable';
import TopPostsTable from '../../components/admin/stats/TopPostsTable';
import TopCategoriesChart from '../../components/admin/stats/TopCategoriesChart';
import TopProvincesChart from '../../components/admin/stats/TopProvincesChart';
import RecruitmentFunnel from '../../components/admin/stats/RecruitmentFunnel';
import UserGrowthChart from '../../components/admin/stats/UserGrowthChart';

const createInitialWidgetState = () => ({
  data: null,
  loading: true,
  error: null,
});

export default function AdminStatisticsPage() {
  const [preset, setPreset] = useState('this_month');
  const [appliedRange, setAppliedRange] = useState(() => getPresetDateRange('this_month'));
  const [customRange, setCustomRange] = useState(() => getPresetDateRange('this_month'));
  const [rangeError, setRangeError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [overview, setOverview] = useState(createInitialWidgetState);
  const [revenue, setRevenue] = useState(createInitialWidgetState);
  const [topCompanies, setTopCompanies] = useState(createInitialWidgetState);
  const [topPosts, setTopPosts] = useState(createInitialWidgetState);
  const [topCategories, setTopCategories] = useState(createInitialWidgetState);
  const [topProvinces, setTopProvinces] = useState(createInitialWidgetState);
  const [funnel, setFunnel] = useState(createInitialWidgetState);
  const [userGrowth, setUserGrowth] = useState(createInitialWidgetState);

  const runWidget = useCallback(async (setter, fetcher, range) => {
    setter((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const result = await fetcher(range);
      setter({ data: result, loading: false, error: null });
    } catch (err) {
      const msg = err?.message || 'Không thể tải dữ liệu widget.';
      setter((prev) => ({ ...prev, loading: false, error: msg }));
    }
  }, []);

  const fetchAll = useCallback(
    async (range) => {
      setIsRefreshing(true);
      await Promise.allSettled([
        runWidget(setOverview, adminStatsApi.getOverviewStats, range),
        runWidget(setRevenue, adminStatsApi.getRevenueStats, range),
        runWidget(setTopCompanies, (r) => adminStatsApi.getTopCompanies({ ...r, limit: 10 }), range),
        runWidget(setTopPosts, (r) => adminStatsApi.getTopPosts({ ...r, limit: 10 }), range),
        runWidget(setTopCategories, (r) => adminStatsApi.getTopCategories({ ...r, limit: 10 }), range),
        runWidget(setTopProvinces, (r) => adminStatsApi.getTopProvinces({ ...r, limit: 10 }), range),
        runWidget(setFunnel, adminStatsApi.getFunnelStats, range),
        runWidget(setUserGrowth, adminStatsApi.getUserGrowthStats, range),
      ]);
      setLastUpdated(formatVnTimeHHmm(new Date()));
      setIsRefreshing(false);
    },
    [runWidget]
  );

  useEffect(() => {
    fetchAll(appliedRange);
  }, [appliedRange, fetchAll]);

  const handlePresetChange = (nextPreset) => {
    setPreset(nextPreset);
    setRangeError('');
    if (nextPreset !== 'custom') {
      const nextRange = getPresetDateRange(nextPreset);
      setCustomRange(nextRange);
      setAppliedRange(nextRange);
    }
  };

  const handleApplyCustomRange = () => {
    if (!customRange.from || !customRange.to) {
      setRangeError('Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.');
      return;
    }
    if (customRange.from > customRange.to) {
      setRangeError('Ngày bắt đầu không được lớn hơn ngày kết thúc.');
      return;
    }
    setRangeError('');
    setAppliedRange({ ...customRange });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-[19px] font-bold text-[#131b2e] tracking-tight">
            Thống Kê &amp; Báo Cáo Hệ Thống
          </h1>
          <p className="text-[12px] text-[#6e7977]">
            Khoảng thời gian đang xem:{' '}
            <strong className="text-[#131b2e]">
              {appliedRange.from} → {appliedRange.to}
            </strong>{' '}
            (Múi giờ Asia/Ho_Chi_Minh)
          </p>
        </div>
      </div>

      {/* Bộ lọc chung */}
      <StatsFilterBar
        preset={preset}
        onPresetChange={handlePresetChange}
        customRange={customRange}
        onCustomRangeChange={setCustomRange}
        onApplyCustomRange={handleApplyCustomRange}
        onRefresh={() => fetchAll(appliedRange)}
        lastUpdated={lastUpdated}
        isRefreshing={isRefreshing}
      />

      {rangeError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 text-[12px] font-medium px-3.5 py-2 rounded-lg">
          {rangeError}
        </div>
      )}

      {/* Hàng 1: 7 thẻ KPI */}
      <KpiCardsRow
        data={overview.data}
        loading={overview.loading}
        error={overview.error}
        onRetry={() => runWidget(setOverview, adminStatsApi.getOverviewStats, appliedRange)}
      />

      {/* Hàng 2: Doanh thu & Phễu tuyển dụng */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <RevenueChart
            data={revenue.data}
            loading={revenue.loading}
            error={revenue.error}
            onRetry={() => runWidget(setRevenue, adminStatsApi.getRevenueStats, appliedRange)}
          />
        </div>
        <div>
          <RecruitmentFunnel
            data={funnel.data}
            loading={funnel.loading}
            error={funnel.error}
            onRetry={() => runWidget(setFunnel, adminStatsApi.getFunnelStats, appliedRange)}
          />
        </div>
      </div>

      {/* Hàng 3: Bảng Top 10 Công ty & Top 10 Bài đăng */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <TopCompaniesTable
          data={topCompanies.data}
          loading={topCompanies.loading}
          error={topCompanies.error}
          onRetry={() =>
            runWidget(
              setTopCompanies,
              (r) => adminStatsApi.getTopCompanies({ ...r, limit: 10 }),
              appliedRange
            )
          }
        />
        <TopPostsTable
          data={topPosts.data}
          loading={topPosts.loading}
          error={topPosts.error}
          onRetry={() =>
            runWidget(
              setTopPosts,
              (r) => adminStatsApi.getTopPosts({ ...r, limit: 10 }),
              appliedRange
            )
          }
        />
      </div>

      {/* Hàng 4: Top Ngành nghề, Top Tỉnh thành & Tăng trưởng người dùng */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <TopCategoriesChart
          data={topCategories.data}
          loading={topCategories.loading}
          error={topCategories.error}
          onRetry={() =>
            runWidget(
              setTopCategories,
              (r) => adminStatsApi.getTopCategories({ ...r, limit: 10 }),
              appliedRange
            )
          }
        />
        <TopProvincesChart
          data={topProvinces.data}
          loading={topProvinces.loading}
          error={topProvinces.error}
          onRetry={() =>
            runWidget(
              setTopProvinces,
              (r) => adminStatsApi.getTopProvinces({ ...r, limit: 10 }),
              appliedRange
            )
          }
        />
      </div>

      <UserGrowthChart
        data={userGrowth.data}
        loading={userGrowth.loading}
        error={userGrowth.error}
        onRetry={() =>
          runWidget(setUserGrowth, adminStatsApi.getUserGrowthStats, appliedRange)
        }
      />
    </div>
  );
}
