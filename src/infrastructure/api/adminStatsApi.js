import { apiClient } from './client';

const unwrap = (data) => (data?.data !== undefined ? data.data : data);

export const getOverviewStats = async ({ from, to }) => {
  const data = await apiClient.get('/admin/stats/overview', { params: { from, to } });
  return unwrap(data);
};

export const getRevenueStats = async ({ from, to, granularity }) => {
  const params = { from, to };
  if (granularity) params.granularity = granularity;
  const data = await apiClient.get('/admin/stats/revenue', { params });
  return unwrap(data);
};

export const getTopCompanies = async ({ from, to, limit = 10 }) => {
  const data = await apiClient.get('/admin/stats/top-companies', { params: { from, to, limit } });
  return unwrap(data);
};

export const getTopPosts = async ({ from, to, limit = 10 }) => {
  const data = await apiClient.get('/admin/stats/top-posts', { params: { from, to, limit } });
  return unwrap(data);
};

export const getTopCategories = async ({ from, to, limit = 10 }) => {
  const data = await apiClient.get('/admin/stats/top-categories', { params: { from, to, limit } });
  return unwrap(data);
};

export const getTopProvinces = async ({ from, to, limit = 10 }) => {
  const data = await apiClient.get('/admin/stats/top-provinces', { params: { from, to, limit } });
  return unwrap(data);
};

export const getFunnelStats = async ({ from, to }) => {
  const data = await apiClient.get('/admin/stats/funnel', { params: { from, to } });
  return unwrap(data);
};

export const getUserGrowthStats = async ({ from, to, granularity }) => {
  const params = { from, to };
  if (granularity) params.granularity = granularity;
  const data = await apiClient.get('/admin/stats/user-growth', { params });
  return unwrap(data);
};

const adminStatsApi = {
  getOverviewStats,
  getRevenueStats,
  getTopCompanies,
  getTopPosts,
  getTopCategories,
  getTopProvinces,
  getFunnelStats,
  getUserGrowthStats,
};

export default adminStatsApi;
