import { apiClient } from './client';

const unwrap = (data) => (data?.data !== undefined ? data.data : data);

export const getPublicOverviewStats = async ({ from, to }) => {
  const data = await apiClient.get('/public/stats/overview', { params: { from, to } });
  return unwrap(data);
};

export const getPublicHiringTrend = async ({ from, to, granularity }) => {
  const params = { from, to };
  if (granularity) params.granularity = granularity;
  const data = await apiClient.get('/public/stats/hiring-trend', { params });
  return unwrap(data);
};

export const getPublicCategorySupplyDemand = async ({ from, to, limit = 10 }) => {
  const data = await apiClient.get('/public/stats/categories/supply-demand', {
    params: { from, to, limit },
  });
  return unwrap(data);
};

export const getPublicCategoryMedianSalary = async ({ from, to, limit = 10 }) => {
  const data = await apiClient.get('/public/stats/categories/median-salary', {
    params: { from, to, limit },
  });
  return unwrap(data);
};

export const getPublicTopProvinces = async ({ from, to, limit = 10 }) => {
  const data = await apiClient.get('/public/stats/provinces', { params: { from, to, limit } });
  return unwrap(data);
};

export const getPublicWorkingModes = async ({ from, to }) => {
  const data = await apiClient.get('/public/stats/working-modes', { params: { from, to } });
  return unwrap(data);
};

export const getPublicTopSkills = async ({ from, to, limit = 10 }) => {
  const data = await apiClient.get('/public/stats/skills', { params: { from, to, limit } });
  return unwrap(data);
};

const publicStatsApi = {
  getPublicOverviewStats,
  getPublicHiringTrend,
  getPublicCategorySupplyDemand,
  getPublicCategoryMedianSalary,
  getPublicTopProvinces,
  getPublicWorkingModes,
  getPublicTopSkills,
};

export default publicStatsApi;
