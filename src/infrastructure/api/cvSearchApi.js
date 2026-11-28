import { apiClient } from './client';

/**
 * Tìm kiếm CV ứng viên (kết hợp câu hỏi tự nhiên và bộ lọc có cấu trúc).
 * Backend: POST /api/recruiter/cv-search
 * @param {string|object} params Câu tìm kiếm tự nhiên hoặc object chứa các bộ lọc (jobTitle, skills, minYears, ...)
 * @param {number} size Số lượng kết quả mong muốn (mặc định 10)
 * @returns {Promise<CvSearchResponse>}
 */
export const searchCvs = async (params, size = 10) => {
  const payload = typeof params === 'string' ? { query: params, size } : params;
  return await apiClient.post('/recruiter/cv-search', payload);
};

/**
 * Gợi ý kỹ năng (autocomplete) từ từ điển kỹ năng chuẩn hóa của hệ thống.
 * Backend: GET /api/recruiter/cv-search/skills-suggest?q=...&limit=...
 * @param {string} q Từ khóa gõ vào
 * @param {number} limit Giới hạn số lượng gợi ý (mặc định 10)
 * @returns {Promise<string[]>}
 */
export const suggestSkills = async (q = '', limit = 10) => {
  return await apiClient.get(`/recruiter/cv-search/skills-suggest?q=${encodeURIComponent(q)}&limit=${limit}`);
};

export const cvSearchApi = {
  searchCvs,
  suggestSkills,
};

export default cvSearchApi;
