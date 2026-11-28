import React, { useState, useEffect, useRef } from 'react';
import { searchCvs, suggestSkills } from '../../../infrastructure/api/cvSearchApi';
import { useRecruiterChat } from '../../../application/context/RecruiterChatContext';
import CvDetailModal from '../../components/recruiter/CvDetailModal';

const INDUSTRIES = [
  'Tất cả ngành nghề',
  'Công nghệ thông tin',
  'Kế toán / Kiểm toán',
  'Kinh doanh / Bán hàng',
  'Marketing / Truyền thông',
];

const EDUCATION_LEVELS = [
  { value: '', label: 'Tất cả trình độ' },
  { value: 'dai_hoc', label: 'Đại học trở lên' },
  { value: 'cao_dang', label: 'Cao đẳng trở lên' },
  { value: 'thac_si', label: 'Thạc sĩ' },
  { value: 'tien_si', label: 'Tiến sĩ' },
];

const EXPERIENCE_OPTIONS = [
  { value: '', label: 'Tất cả kinh nghiệm' },
  { value: '0.5', label: 'Từ 6 tháng trở lên' },
  { value: '1.0', label: 'Từ 1 năm trở lên' },
  { value: '2.0', label: 'Từ 2 năm trở lên' },
  { value: '3.0', label: 'Từ 3 năm trở lên' },
  { value: '5.0', label: 'Từ 5 năm trở lên' },
];

export default function CvSearchPage() {
  // Bộ lọc có cấu trúc
  const [jobTitle, setJobTitle] = useState('');
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [skillInput, setSkillInput] = useState('');
  const [skillSuggestions, setSkillSuggestions] = useState([]);
  const [showSkillDropdown, setShowSkillDropdown] = useState(false);
  const [minYears, setMinYears] = useState('');
  const [educationLevel, setEducationLevel] = useState('');
  const [location, setLocation] = useState('');
  const [industry, setIndustry] = useState('');

  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchResponse, setSearchResponse] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);

  // Modal xem chi tiết CV
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [contactingCandidateId, setContactingCandidateId] = useState(null);
  const [isRandomMode, setIsRandomMode] = useState(true);

  const { openChatWithCandidate } = useRecruiterChat() || {};
  const dropdownRef = useRef(null);

  // Gọi gợi ý kỹ năng khi gõ vào ô skill input
  useEffect(() => {
    if (!skillInput.trim()) {
      setSkillSuggestions([]);
      setShowSkillDropdown(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await suggestSkills(skillInput.trim(), 8);
        const list = Array.isArray(res) ? res : res?.data || [];
        setSkillSuggestions(list);
        setShowSkillDropdown(list.length > 0);
      } catch (err) {
        console.error('Lỗi lấy gợi ý kỹ năng:', err);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [skillInput]);

  // Click ra ngoài để ẩn dropdown gợi ý kỹ năng
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowSkillDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleAddSkill = (skill) => {
    const norm = skill.trim().toLowerCase();
    if (norm && !selectedSkills.includes(norm)) {
      setSelectedSkills((prev) => [...prev, norm]);
    }
    setSkillInput('');
    setShowSkillDropdown(false);
  };

  const handleRemoveSkill = (skill) => {
    setSelectedSkills((prev) => prev.filter((s) => s !== skill));
  };

  const fetchCvs = async (payload, randomMode = false) => {
    setLoading(true);
    setError(null);
    setPage(payload.page || 0);
    setIsRandomMode(randomMode);

    try {
      const res = await searchCvs(payload);
      const data = res?.data ?? res;
      setSearchResponse(data);
      setHasSearched(true);
    } catch (err) {
      console.error('Lỗi tìm kiếm CV:', err);
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Không thể kết nối đến hệ thống tìm kiếm CV. Vui lòng thử lại sau.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // Tự động tải 10 CV ngẫu nhiên khi mở trang
  useEffect(() => {
    fetchCvs({ query: null, page: 0, size: 10 }, true);
  }, []);

  const handleSearch = async (e, targetPage = 0) => {
    if (e) e.preventDefault();

    const hasFilter =
      jobTitle.trim() ||
      selectedSkills.length > 0 ||
      minYears ||
      educationLevel ||
      location.trim() ||
      (industry && industry !== 'Tất cả ngành nghề');

    const payload = {
      query: null,
      jobTitle: jobTitle.trim() || null,
      skills: selectedSkills.length > 0 ? selectedSkills : null,
      minYears: minYears ? parseFloat(minYears) : null,
      educationLevel: educationLevel || null,
      location: location.trim() || null,
      industry: industry && industry !== 'Tất cả ngành nghề' ? industry : null,
      page: targetPage,
      size,
    };

    await fetchCvs(payload, !hasFilter);
  };

  const handleResetFilters = () => {
    setJobTitle('');
    setSelectedSkills([]);
    setSkillInput('');
    setMinYears('');
    setEducationLevel('');
    setLocation('');
    setIndustry('');
    setPage(0);
    fetchCvs({ query: null, page: 0, size: 10 }, true);
  };

  const handleContact = async (item) => {
    if (!item?.candidateId || !openChatWithCandidate) return;
    setContactingCandidateId(item.candidateId);
    try {
      await openChatWithCandidate({ candidateId: item.candidateId });
    } catch (err) {
      console.error('Lỗi mở chat với ứng viên:', err);
    } finally {
      setContactingCandidateId(null);
    }
  };

  const handleOpenDetail = (result) => {
    setSelectedCandidate({
      cvId: result.cvId,
      candidateId: result.candidateId,
      fullname: result.fullName,
      headline: result.headline,
      avatarUrl: result.avatarUrl,
      title: result.headline || 'Hồ sơ ứng viên',
    });
    setIsModalOpen(true);
  };

  const getMatchScoreBadge = (score) => {
    if (score >= 80) {
      return {
        bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        bar: 'bg-emerald-500',
        label: 'Phù hợp cao',
      };
    }
    if (score >= 60) {
      return {
        bg: 'bg-amber-50 text-amber-700 border-amber-200',
        bar: 'bg-amber-500',
        label: 'Tương đối phù hợp',
      };
    }
    return {
      bg: 'bg-slate-100 text-slate-700 border-slate-200',
      bar: 'bg-slate-400',
      label: 'Cần cân nhắc',
    };
  };

  const parsedFilters = searchResponse?.parsedFilters;
  const results = searchResponse?.results || [];
  const totalFound = searchResponse?.totalFound || 0;
  const totalPages = Math.ceil(totalFound / size);

  return (
    <div className="space-y-6">
      {/* Tiêu đề trang */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Tìm kiếm ứng viên thông minh
            </h1>
          </div>
        </div>
      </div>

      {/* Khung tìm kiếm chính & Bộ lọc */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 transition-all hover:shadow-md space-y-4">
        <form onSubmit={(e) => handleSearch(e, 0)} className="space-y-4">
          {/* Bảng bộ lọc có cấu trúc (Filter Panel) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
              {/* 1. Chức danh / Vị trí */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Vị trí / Chức danh
                </label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="VD: Backend Developer, Kế toán..."
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#005c55]"
                />
              </div>

              {/* 2. Kinh nghiệm tối thiểu */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Số năm kinh nghiệm
                </label>
                <select
                  value={minYears}
                  onChange={(e) => setMinYears(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#005c55]"
                >
                  {EXPERIENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Địa điểm */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Địa điểm (Tỉnh/Thành phố)
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="VD: Hà Nội, Hồ Chí Minh..."
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#005c55]"
                />
              </div>

              {/* 4. Trình độ học vấn */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Trình độ học vấn
                </label>
                <select
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#005c55]"
                >
                  {EDUCATION_LEVELS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* 5. Ngành nghề */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ngành nghề
                </label>
                <select
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#005c55]"
                >
                  {INDUSTRIES.map((ind) => (
                    <option key={ind} value={ind}>
                      {ind}
                    </option>
                  ))}
                </select>
              </div>

              {/* 6. Kỹ năng chuyên môn (Autocomplete tag input) */}
              <div className="relative" ref={dropdownRef}>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kỹ năng yêu cầu (gõ để gợi ý)
                </label>
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onFocus={() => skillSuggestions.length > 0 && setShowSkillDropdown(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (skillInput.trim()) {
                        handleAddSkill(skillInput.trim());
                      }
                    }
                  }}
                  placeholder="Gõ kỹ năng (Java, Spring, Docker...)"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#005c55]"
                />

                {/* Dropdown gợi ý kỹ năng */}
                {showSkillDropdown && skillSuggestions.length > 0 && (
                  <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                    {skillSuggestions.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleAddSkill(s)}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-700 hover:bg-[#e6f7f5] hover:text-[#005c55] font-medium flex items-center justify-between cursor-pointer"
                      >
                        <span>{s}</span>
                        <span className="material-symbols-outlined text-[14px] text-slate-400">add</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Danh sách các tag kỹ năng đã chọn */}
              {selectedSkills.length > 0 && (
                <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap gap-1.5 items-center pt-2">
                  <span className="text-[11px] font-semibold text-slate-500 mr-1">Đã chọn:</span>
                  {selectedSkills.map((sk) => (
                    <span
                      key={sk}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#e6f7f5] text-[#005c55] border border-[#005c55]/20 text-xs font-medium"
                    >
                      <span>{sk}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSkill(sk)}
                        className="hover:text-red-500 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[14px]">close</span>
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

          {/* Nút hành động tìm kiếm & đặt lại */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 bg-[#005c55] hover:bg-[#007952] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {loading ? (
                  <>
                    <span className="inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Đang tìm...</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[16px]">travel_explore</span>
                    <span>Tìm CV</span>
                  </>
                )}
              </button>
            </div>

            {(jobTitle || selectedSkills.length > 0 || minYears || educationLevel || location || industry) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs text-slate-400 hover:text-red-500 flex items-center gap-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[14px]">refresh</span>
                <span>Đặt lại bộ lọc</span>
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Thông báo lỗi nếu có */}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-3">
          <span className="material-symbols-outlined text-red-600 text-[20px] shrink-0">error</span>
          <div className="flex-1">
            <p className="font-semibold">Tìm kiếm không thành công</p>
            <p className="mt-0.5 text-red-700">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-400 hover:text-red-600 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {/* Hiển thị tiêu chí đã nhận diện (Parsed Filters) */}
      {parsedFilters && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[#005c55] text-[18px]">verified</span>
              <span className="text-xs font-bold text-slate-800">
                Tiêu chí áp dụng tìm kiếm & xếp hạng:
              </span>
            </div>
            {searchResponse?.searchTimeMs !== undefined && (
              <span className="text-[11px] text-slate-400">
                Xử lý trong {searchResponse.searchTimeMs}ms
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            {parsedFilters.industry && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-200 font-medium">
                <span className="material-symbols-outlined text-[14px]">domain</span>
                Ngành: {parsedFilters.industry}
              </span>
            )}
            {parsedFilters.titles && parsedFilters.titles.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-purple-50 text-purple-700 border border-purple-200 font-medium">
                <span className="material-symbols-outlined text-[14px]">badge</span>
                Vị trí: {parsedFilters.titles.join(', ')}
              </span>
            )}
            {parsedFilters.minYears !== null && parsedFilters.minYears !== undefined && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                <span className="material-symbols-outlined text-[14px]">history</span>
                Kinh nghiệm: từ {parsedFilters.minYears} năm
              </span>
            )}
            {parsedFilters.location && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                <span className="material-symbols-outlined text-[14px]">location_on</span>
                Địa điểm: {parsedFilters.location}
              </span>
            )}
            {parsedFilters.educationLevel && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-cyan-50 text-cyan-800 border border-cyan-200 font-medium">
                <span className="material-symbols-outlined text-[14px]">school</span>
                Trình độ: {parsedFilters.educationLevel}
              </span>
            )}
            {parsedFilters.skills && parsedFilters.skills.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#e6f7f5] text-[#005c55] border border-[#005c55]/20 font-medium">
                <span className="material-symbols-outlined text-[14px]">star</span>
                Kỹ năng: {parsedFilters.skills.join(', ')}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Trạng thái Loading */}
      {loading && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#e6f7f5] text-[#005c55]">
            <span className="material-symbols-outlined text-[28px] animate-spin">sync</span>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800">Đang tìm kiếm & xếp hạng ứng viên phù hợp...</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Hệ thống đang truy vấn cơ sở dữ liệu CV công khai và tính toán điểm phù hợp theo thuật toán Weighted Matching.
            </p>
          </div>
        </div>
      )}

      {/* Danh sách kết quả */}
      {!loading && hasSearched && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <span>{isRandomMode ? 'Ứng viên gợi ý ngẫu nhiên' : 'Kết quả tìm kiếm'}</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-[#e6f7f5] text-[#005c55] border border-[#005c55]/20">
                {isRandomMode ? `${results.length} CV ngẫu nhiên` : `${totalFound} ứng viên tìm thấy`}
              </span>
            </h2>
          </div>

          {results.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <span className="material-symbols-outlined text-[28px]">search_off</span>
              </div>
              <h3 className="text-sm font-bold text-slate-800">Không tìm thấy ứng viên phù hợp</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Không có hồ sơ công khai nào khớp với các tiêu chí tìm kiếm. Hãy thử nới lỏng số năm kinh nghiệm, bỏ bớt kỹ năng hoặc mở rộng địa điểm.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {results.map((item) => {
                const badge = getMatchScoreBadge(item.matchScore || 0);
                const matchedSet = new Set((item.matchedSkills || []).map((s) => s.toLowerCase()));

                return (
                  <div
                    key={item.cvId}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:shadow-md transition-all space-y-4"
                  >
                    {/* Header thẻ: Avatar, Tên, Headline, Điểm phù hợp */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        {item.avatarUrl ? (
                          <img
                            src={item.avatarUrl}
                            alt={item.fullName}
                            className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-full bg-[#005c55] text-white flex items-center justify-center font-bold text-base shrink-0">
                            {item.fullName ? item.fullName.charAt(0).toUpperCase() : 'U'}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            {item.fullName || 'Ứng viên ẩn danh'}
                          </h3>
                          <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1 flex-wrap">
                            {item.province && (
                              <span className="flex items-center gap-0.5">
                                <span className="material-symbols-outlined text-[13px]">location_on</span>
                                {item.province}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Điểm số: Độ phù hợp (MatchScore) + Điểm CV (QualityScore) */}
                      <div className="flex flex-col items-end shrink-0">
                        {item.qualityScore !== null && item.qualityScore !== undefined && (
                          <span className="text-[11px] text-slate-400 mt-1">
                            Điểm CV: {item.qualityScore}/100
                          </span>
                        )}
                      </div>
                    </div>
                    {/* Tóm tắt kinh nghiệm / CV */}
                    {item.summary && (
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {item.summary}
                      </p>
                    )}

                    {/* Danh sách kỹ năng */}
                    {item.allSkills && item.allSkills.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-semibold text-slate-500 block">Kỹ năng:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {item.allSkills.map((sk, sIdx) => {
                            const isMatched = matchedSet.has(sk.toLowerCase());
                            return (
                              <span
                                key={sIdx}
                                className={`text-[11px] px-2 py-0.5 rounded-md font-medium transition-colors ${
                                  isMatched
                                    ? 'bg-[#e6f7f5] text-[#005c55] border border-[#005c55]/30 font-semibold'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {isMatched && '✓ '}
                                {sk}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Nút hành động */}
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                      {item.candidateId && openChatWithCandidate && (
                        <button
                          type="button"
                          onClick={() => handleContact(item)}
                          disabled={contactingCandidateId === item.candidateId}
                          className="px-3.5 py-1.5 bg-white hover:bg-[#e6f7f5] text-[#005c55] border border-[#005c55]/30 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <span className="material-symbols-outlined text-[16px]">chat</span>
                          <span>
                            {contactingCandidateId === item.candidateId ? 'Đang mở...' : 'Liên hệ'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(item)}
                        className="px-3.5 py-1.5 bg-[#005c55] hover:bg-[#007952] text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">visibility</span>
                        <span>Xem chi tiết hồ sơ & CV</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Phân trang */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button
                type="button"
                disabled={page <= 0 || loading}
                onClick={(e) => handleSearch(e, page - 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Trang trước
              </button>
              <span className="text-xs text-slate-500 font-medium">
                Trang {page + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages - 1 || loading}
                onClick={(e) => handleSearch(e, page + 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Trang sau
              </button>
            </div>
          )}
        </div>
      )}

      {/* Màn hình giới thiệu khi chưa tìm kiếm */}
      {!loading && !hasSearched && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#e6f7f5] text-[#005c55] flex items-center justify-center mx-auto shadow-inner">
            <span className="material-symbols-outlined text-[36px]">travel_explore</span>
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h3 className="text-base font-bold text-slate-900">
              Tìm kiếm ứng viên thông minh và minh bạch
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              1. <strong>Bộ lọc tiêu chí</strong>: Chọn vị trí, kỹ năng, kinh nghiệm, địa điểm, trình độ và ngành nghề.
              <br />
              2. <strong>Truy vấn tốc độ cao</strong>: Lọc PostgreSQL JSONB GIN index trên dữ liệu CV đã chuẩn hóa.
              <br />
              3. <strong>Xếp hạng chuẩn xác</strong>: Thuật toán Weighted Matching so khớp đa tiêu chí và giải thích lý do cụ thể.
            </p>
          </div>
        </div>
      )}

      {/* Modal chi tiết CV */}
      {selectedCandidate && (
        <CvDetailModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedCandidate(null);
          }}
          candidate={selectedCandidate}
          jobTitle={selectedCandidate.headline || selectedCandidate.title}
        />
      )}
    </div>
  );
}
