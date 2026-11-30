import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { publicStatsApi } from '../../../infrastructure/api';
import {
  getPresetDateRange,
  formatVnCurrency,
  formatVnNumber,
  formatVnTimeHHmm,
} from '../../../infrastructure/utils/dateRangeUtils';
import StatsFilterBar from '../../components/common/stats/StatsFilterBar';
import WidgetCard from '../../components/common/stats/WidgetCard';

const PIE_COLORS = ['#005c55', '#0d9488', '#4f46e5', '#d97706', '#64748b'];

const createInitialState = () => ({ data: null, loading: true, error: null });

function DeltaPill({ percent }) {
  if (percent === null || percent === undefined) return null;
  const isPositive = percent >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[11px] font-bold ${
        isPositive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
      }`}
    >
      <span className="material-symbols-outlined text-[13px]">
        {isPositive ? 'trending_up' : 'trending_down'}
      </span>
      {isPositive ? '+' : ''}
      {percent}%
    </span>
  );
}

export default function MarketStatisticsPage() {
  const [preset, setPreset] = useState('this_month');
  const [appliedRange, setAppliedRange] = useState(() => getPresetDateRange('this_month'));
  const [customRange, setCustomRange] = useState(() => getPresetDateRange('this_month'));
  const [rangeError, setRangeError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [overview, setOverview] = useState(createInitialState);
  const [trend, setTrend] = useState(createInitialState);
  const [supplyDemand, setSupplyDemand] = useState(createInitialState);
  const [medianSalary, setMedianSalary] = useState(createInitialState);
  const [provinces, setProvinces] = useState(createInitialState);
  const [workingModes, setWorkingModes] = useState(createInitialState);
  const [skills, setSkills] = useState(createInitialState);

  const runWidget = useCallback(async (setter, fetcher, range) => {
    setter((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const result = await fetcher(range);
      setter({ data: result, loading: false, error: null });
    } catch (err) {
      setter((prev) => ({
        ...prev,
        loading: false,
        error: err?.message || 'Không thể tải dữ liệu thống kê.',
      }));
    }
  }, []);

  const fetchAll = useCallback(
    async (range) => {
      setIsRefreshing(true);
      await Promise.allSettled([
        runWidget(setOverview, publicStatsApi.getPublicOverviewStats, range),
        runWidget(setTrend, publicStatsApi.getPublicHiringTrend, range),
        runWidget(
          setSupplyDemand,
          (r) => publicStatsApi.getPublicCategorySupplyDemand({ ...r, limit: 10 }),
          range
        ),
        runWidget(
          setMedianSalary,
          (r) => publicStatsApi.getPublicCategoryMedianSalary({ ...r, limit: 10 }),
          range
        ),
        runWidget(
          setProvinces,
          (r) => publicStatsApi.getPublicTopProvinces({ ...r, limit: 10 }),
          range
        ),
        runWidget(setWorkingModes, publicStatsApi.getPublicWorkingModes, range),
        runWidget(
          setSkills,
          (r) => publicStatsApi.getPublicTopSkills({ ...r, limit: 10 }),
          range
        ),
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
    const diffDays =
      Math.floor((new Date(customRange.to) - new Date(customRange.from)) / 86400000) + 1;
    if (diffDays > 366) {
      setRangeError('Khoảng thời gian thống kê tối đa là 366 ngày.');
      return;
    }
    setRangeError('');
    setAppliedRange({ ...customRange });
  };

  const trendList = Array.isArray(trend.data) ? trend.data : [];
  const supplyList = Array.isArray(supplyDemand.data) ? supplyDemand.data : [];
  const salaryList = Array.isArray(medianSalary.data) ? medianSalary.data : [];
  const provinceList = Array.isArray(provinces.data) ? provinces.data : [];
  const modeList = Array.isArray(workingModes.data) ? workingModes.data : [];
  const skillList = Array.isArray(skills.data) ? skills.data : [];

  return (
    <div className="w-full bg-[#faf8ff] min-h-screen pb-16">
      {/* Banner theo theme Candidate */}
      <div className="bg-gradient-to-r from-[#005c55] to-[#007952] text-white py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <span className="inline-block text-xs font-bold uppercase tracking-wider text-[#9cf2e8]">
              KiemJob Market Insights
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Thống Kê Thị Trường Việc Làm
            </h1>
            <p className="text-white/85 text-sm max-w-2xl">
              Số liệu tổng hợp minh bạch từ các tin tuyển dụng đã được kiểm duyệt trên hệ thống — giúp ứng viên nắm bắt nhu cầu ngành nghề, kỹ năng và mặt bằng lương thực tế.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/tools/salary-calculator"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white text-[#005c55] hover:bg-[#f2f3ff] rounded-xl text-[13px] font-bold shadow-xs transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">calculate</span>
              Tính lương Gross → Net
            </Link>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-xl text-[13px] font-bold transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">search</span>
              Tìm việc ngay
            </Link>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-5 space-y-5">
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

        {/* Hàng KPI (Phân biệt rõ Hiện tại vs Trong kỳ) */}
        {overview.error ? (
          <div className="bg-white rounded-xl border border-rose-200 p-4 flex items-center justify-between gap-3">
            <span className="text-[13px] text-[#ba1a1a] font-medium">{overview.error}</span>
            <button
              type="button"
              onClick={() => runWidget(setOverview, publicStatsApi.getPublicOverviewStats, appliedRange)}
              className="px-3 py-1 bg-[#f2f3ff] text-[#005c55] rounded-lg text-[12px] font-semibold cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : overview.loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="bg-white rounded-xl border border-[#eaedff] p-4 animate-pulse space-y-2.5">
                <div className="h-3 bg-[#f2f3ff] rounded w-2/3" />
                <div className="h-7 bg-[#f2f3ff] rounded w-1/2" />
                <div className="h-3 bg-[#f2f3ff] rounded w-1/3" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {/* 1. Snapshot: Việc làm đang tuyển */}
            <div className="bg-white rounded-xl border border-[#eaedff] p-4 shadow-xs flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 uppercase">
                  Hiện tại
                </span>
                <span className="material-symbols-outlined text-[18px] text-[#005c55]">work</span>
              </div>
              <div>
                <div className="text-[12px] font-semibold text-[#6e7977]">Việc làm đang tuyển</div>
                <div className="text-[22px] font-extrabold text-[#131b2e]">
                  {formatVnNumber(overview.data?.openJobsNow)}
                </div>
              </div>
              <div className="text-[11px] text-[#6e7977]">Tin đang mở (status = open)</div>
            </div>

            {/* 2. Snapshot: Doanh nghiệp đang tuyển */}
            <div className="bg-white rounded-xl border border-[#eaedff] p-4 shadow-xs flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 uppercase">
                  Hiện tại
                </span>
                <span className="material-symbols-outlined text-[18px] text-indigo-600">apartment</span>
              </div>
              <div>
                <div className="text-[12px] font-semibold text-[#6e7977]">Doanh nghiệp xác thực</div>
                <div className="text-[22px] font-extrabold text-[#131b2e]">
                  {formatVnNumber(overview.data?.approvedCompaniesNow)}
                </div>
              </div>
              <div className="text-[11px] text-[#6e7977]">Đã kiểm duyệt trên hệ thống</div>
            </div>

            {/* 3. Trong kỳ: Tin mới đăng */}
            <div className="bg-white rounded-xl border border-[#eaedff] p-4 shadow-xs flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#f2f3ff] text-[#005c55] uppercase">
                  Trong kỳ
                </span>
                <span className="material-symbols-outlined text-[18px] text-teal-700">post_add</span>
              </div>
              <div>
                <div className="text-[12px] font-semibold text-[#6e7977]">Tin tuyển dụng mới</div>
                <div className="text-[22px] font-extrabold text-[#131b2e]">
                  {formatVnNumber(overview.data?.newApprovedJobsInPeriod)}
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#6e7977]">
                <DeltaPill percent={overview.data?.newJobsChangePercent} />
                <span>so với kỳ trước</span>
              </div>
            </div>

            {/* 4. Trong kỳ: Lượt ứng tuyển */}
            <div className="bg-white rounded-xl border border-[#eaedff] p-4 shadow-xs flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#f2f3ff] text-[#005c55] uppercase">
                  Trong kỳ
                </span>
                <span className="material-symbols-outlined text-[18px] text-amber-600">description</span>
              </div>
              <div>
                <div className="text-[12px] font-semibold text-[#6e7977]">Lượt ứng tuyển</div>
                <div className="text-[22px] font-extrabold text-[#131b2e]">
                  {formatVnNumber(overview.data?.applicationsInPeriod)}
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#6e7977]">
                <DeltaPill percent={overview.data?.applicationsChangePercent} />
                <span>so với kỳ trước</span>
              </div>
            </div>

            {/* 5. Trong kỳ: Lương trung vị */}
            <div className="bg-white rounded-xl border border-[#eaedff] p-4 shadow-xs flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#f2f3ff] text-[#005c55] uppercase">
                  Trong kỳ
                </span>
                <span className="material-symbols-outlined text-[18px] text-emerald-700">payments</span>
              </div>
              <div>
                <div className="text-[12px] font-semibold text-[#6e7977]">Lương trung vị (Median)</div>
                <div className="text-[18px] font-extrabold text-[#005c55]">
                  {overview.data?.overallMedianSalaryVnd != null
                    ? formatVnCurrency(overview.data.overallMedianSalaryVnd)
                    : 'Chưa đủ mẫu'}
                </div>
              </div>
              <div className="text-[11px] text-[#6e7977]">
                {overview.data?.overallMedianSalaryVnd != null
                  ? `Dựa trên ${formatVnNumber(overview.data.salarySampleCount)} tin công khai lương`
                  : `Hiện có ${formatVnNumber(overview.data?.salarySampleCount ?? 0)}/10 tin tối thiểu`}
              </div>
            </div>
          </div>
        )}

        {/* Hàng 2: Xu hướng tuyển dụng & Hình thức làm việc */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <WidgetCard
              title="Xu hướng tuyển dụng theo thời gian"
              subtitle="Số tin đã duyệt đăng mới và lượt ứng tuyển phát sinh trong kỳ"
              icon="trending_up"
              loading={trend.loading}
              error={trend.error}
              empty={trendList.length === 0}
              onRetry={() => runWidget(setTrend, publicStatsApi.getPublicHiringTrend, appliedRange)}
            >
              <div className="w-full h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendList} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef0ff" />
                    <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#6e7977' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#6e7977' }} allowDecimals={false} />
                    <Tooltip formatter={(v) => formatVnNumber(v)} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Area
                      type="monotone"
                      dataKey="newJobs"
                      name="Tin mới đăng"
                      stroke="#005c55"
                      fill="#9cf2e8"
                      fillOpacity={0.45}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="applications"
                      name="Lượt ứng tuyển"
                      stroke="#4f46e5"
                      fill="#c7d2fe"
                      fillOpacity={0.35}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </WidgetCard>
          </div>

          <div>
            <WidgetCard
              title="Phân bố hình thức làm việc"
              subtitle="Tỷ lệ Onsite / Hybrid / Remote trong kỳ"
              icon="work_history"
              loading={workingModes.loading}
              error={workingModes.error}
              empty={modeList.length === 0}
              onRetry={() => runWidget(setWorkingModes, publicStatsApi.getPublicWorkingModes, appliedRange)}
            >
              <div className="w-full h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={modeList}
                      dataKey="jobCount"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={75}
                      paddingAngle={3}
                    >
                      {modeList.map((entry, idx) => (
                        <Cell key={entry.workingMode} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => `${formatVnNumber(v)} tin`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 mt-2">
                {modeList.map((m, idx) => (
                  <div key={m.workingMode} className="flex items-center justify-between text-[12px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="text-[#131b2e] truncate">{m.label}</span>
                    </div>
                    <span className="font-bold text-[#005c55] shrink-0">
                      {formatVnNumber(m.jobCount)} ({m.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </WidgetCard>
          </div>
        </div>

        {/* Hàng 3: Cung - Cầu theo ngành & Lương Median theo ngành */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <WidgetCard
            title="Cung – Cầu nhân lực theo ngành nghề"
            subtitle="Số tin tuyển dụng vs lượt ứng tuyển (tỷ lệ CV/Tin)"
            icon="balance"
            loading={supplyDemand.loading}
            error={supplyDemand.error}
            empty={supplyList.length === 0}
            onRetry={() =>
              runWidget(
                setSupplyDemand,
                (r) => publicStatsApi.getPublicCategorySupplyDemand({ ...r, limit: 10 }),
                appliedRange
              )
            }
          >
            <div className="w-full h-64 mb-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={supplyList}
                  margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef0ff" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#6e7977' }} />
                  <YAxis
                    type="category"
                    dataKey="categoryName"
                    width={120}
                    tick={{ fontSize: 11, fill: '#131b2e' }}
                  />
                  <Tooltip formatter={(v) => formatVnNumber(v)} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="jobCount" name="Số tin" fill="#005c55" radius={[0, 4, 4, 0]} />
                  <Bar dataKey="applicationCount" name="Lượt ứng tuyển" fill="#4f46e5" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="overflow-x-auto border-t border-[#f2f3ff] pt-2.5">
              <table className="w-full text-[12px] text-left">
                <thead>
                  <tr className="text-[#6e7977] text-[11px] uppercase">
                    <th className="py-1 font-semibold">Ngành nghề</th>
                    <th className="py-1 text-right font-semibold">Số tin</th>
                    <th className="py-1 text-right font-semibold">Lượt CV</th>
                    <th className="py-1 text-right font-semibold">CV / Tin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f2f3ff]">
                  {supplyList.map((row) => (
                    <tr key={row.categoryName}>
                      <td className="py-1.5 font-medium text-[#131b2e]">{row.categoryName}</td>
                      <td className="py-1.5 text-right">{formatVnNumber(row.jobCount)}</td>
                      <td className="py-1.5 text-right">{formatVnNumber(row.applicationCount)}</td>
                      <td className="py-1.5 text-right font-bold text-[#005c55]">
                        {row.applicationsPerJob}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </WidgetCard>

          <WidgetCard
            title="Lương trung vị (Median) theo ngành nghề"
            subtitle="Chỉ hiển thị ngành có tối thiểu 10 tin công khai mức lương"
            icon="paid"
            loading={medianSalary.loading}
            error={medianSalary.error}
            empty={salaryList.length === 0}
            emptyMessage="Chưa có ngành nào đạt ngưỡng tối thiểu 10 tin công khai mức lương trong kỳ này."
            onRetry={() =>
              runWidget(
                setMedianSalary,
                (r) => publicStatsApi.getPublicCategoryMedianSalary({ ...r, limit: 10 }),
                appliedRange
              )
            }
          >
            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={salaryList}
                  margin={{ top: 6, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef0ff" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: '#6e7977' }}
                    tickFormatter={(v) => `${Math.round(v / 1000000)}M`}
                  />
                  <YAxis
                    type="category"
                    dataKey="categoryName"
                    width={120}
                    tick={{ fontSize: 11, fill: '#131b2e' }}
                  />
                  <Tooltip
                    formatter={(v, _name, item) => [
                      `${formatVnCurrency(v)} (${item?.payload?.sampleCount ?? 0} mẫu)`,
                      'Lương trung vị',
                    ]}
                  />
                  <Bar dataKey="medianSalaryVnd" name="Lương trung vị" fill="#0d9488" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </WidgetCard>
        </div>

        {/* Hàng 4: Top Tỉnh/Thành & Top Kỹ năng */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <WidgetCard
            title="Top tỉnh/thành phố nhiều cơ hội việc làm"
            subtitle="Thống kê theo địa điểm làm việc của tin đã duyệt trong kỳ"
            icon="location_on"
            loading={provinces.loading}
            error={provinces.error}
            empty={provinceList.length === 0}
            onRetry={() =>
              runWidget(
                setProvinces,
                (r) => publicStatsApi.getPublicTopProvinces({ ...r, limit: 10 }),
                appliedRange
              )
            }
          >
            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={provinceList}
                  margin={{ top: 6, right: 16, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef0ff" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#6e7977' }} />
                  <YAxis
                    type="category"
                    dataKey="provinceName"
                    width={110}
                    tick={{ fontSize: 11, fill: '#131b2e' }}
                  />
                  <Tooltip formatter={(v) => [formatVnNumber(v), 'Số tin']} />
                  <Bar dataKey="jobCount" name="Số tin tuyển dụng" fill="#005c55" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </WidgetCard>

          <WidgetCard
            title="Top kỹ năng được nhà tuyển dụng săn đón"
            subtitle="Đã chuẩn hóa và gộp các biến thể tên kỹ năng phổ biến"
            icon="psychology"
            loading={skills.loading}
            error={skills.error}
            empty={skillList.length === 0}
            onRetry={() =>
              runWidget(
                setSkills,
                (r) => publicStatsApi.getPublicTopSkills({ ...r, limit: 10 }),
                appliedRange
              )
            }
          >
            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={skillList}
                  margin={{ top: 6, right: 16, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef0ff" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#6e7977' }} allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="skillName"
                    width={110}
                    tick={{ fontSize: 11, fill: '#131b2e' }}
                  />
                  <Tooltip formatter={(v) => [formatVnNumber(v), 'Số tin yêu cầu']} />
                  <Bar dataKey="jobCount" name="Số tin yêu cầu" fill="#4f46e5" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </WidgetCard>
        </div>
      </div>
    </div>
  );
}
