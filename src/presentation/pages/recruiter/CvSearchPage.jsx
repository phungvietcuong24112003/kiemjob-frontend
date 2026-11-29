import React, { useState, useEffect } from 'react';
import { searchCvs } from '../../../infrastructure/api/cvSearchApi';
import { useRecruiterChat } from '../../../application/context/RecruiterChatContext';
import CvDetailModal from '../../components/recruiter/CvDetailModal';

const SAMPLE_PROMPTS = [
  'Tôi cần vài người làm về kế toán ở Hà Nội',
  'Tìm Backend Developer biết Java, Spring Boot, Docker, MySQL và Redis',
  'Tìm người biết Java hoặc Kotlin, có kinh nghiệm Docker, ưu tiên Kubernetes',
  'Tìm nhân viên Marketing, ưu tiên biết Facebook Ads',
];

export default function CvSearchPage() {
  const [queryInput, setQueryInput] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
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

  const fetchCvs = async (queryText, randomMode = false) => {
    setLoading(true);
    setError(null);
    setIsRandomMode(randomMode);

    try {
      const res = await searchCvs({ query: queryText || null, page: 0, size: 10 });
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

  // Tự động tải tối đa 10 CV ngẫu nhiên khi mở trang
  useEffect(() => {
    fetchCvs(null, true);
  }, []);

  const handleSearch = async (e, overrideText = null) => {
    if (e) e.preventDefault();
    const text = (overrideText !== null ? overrideText : queryInput).trim();
    if (!text || loading) return;

    setSubmittedQuery(text);
    if (overrideText !== null) {
      setQueryInput(overrideText);
    }
    await fetchCvs(text, false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSearch(null);
    }
  };

  const handleReset = () => {
    setQueryInput('');
    setSubmittedQuery('');
    fetchCvs(null, true);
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
        label: 'Phù hợp cao',
      };
    }
    if (score >= 60) {
      return {
        bg: 'bg-amber-50 text-amber-700 border-amber-200',
        label: 'Phù hợp',
      };
    }
    return {
      bg: 'bg-slate-100 text-slate-700 border-slate-200',
      label: 'Liên quan',
    };
  };

  const parsedFilters = searchResponse?.parsedFilters;
  const results = searchResponse?.results || [];
  const totalFound = searchResponse?.totalFound || 0;
  const needsClarification = Boolean(searchResponse?.needsClarification);
  const clarificationMessage = searchResponse?.clarificationMessage;
  const noticeMessage = searchResponse?.noticeMessage;
  const parseSource = searchResponse?.parseSource;

  return (
    <div className="space-y-5">
      {/* Tiêu đề trang */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Tìm kiếm ứng viên bằng AI
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Mô tả yêu cầu tuyển dụng bằng ngôn ngữ tự nhiên — hệ thống trả về tối đa 10 ứng viên phù hợp ngẫu nhiên mỗi lượt tìm.
          </p>
        </div>
        {submittedQuery && (
          <button
            type="button"
            onClick={handleReset}
            className="self-start sm:self-auto text-xs text-slate-500 hover:text-[#005c55] flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]">refresh</span>
            <span>Xem gợi ý ngẫu nhiên</span>
          </button>
        )}
      </div>

      {/* Thanh Chat Tìm Kiếm AI */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-3">
        <form onSubmit={(e) => handleSearch(e)} className="space-y-3">
          <div className="relative">
            <textarea
              rows={3}
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={1000}
              placeholder="Bạn đang cần tìm ứng viên như thế nào?"
              className="w-full px-3.5 py-3 bg-slate-50/60 border border-slate-200 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#005c55] focus:ring-1 focus:ring-[#005c55] resize-none"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400">
              Nhấn <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-slate-600">Enter</kbd> để gửi, <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-slate-600">Shift+Enter</kbd> để xuống dòng.
            </span>

            <button
              type="submit"
              disabled={loading || !queryInput.trim()}
              className="px-5 py-2.5 bg-[#005c55] hover:bg-[#007952] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {loading ? (
                <>
                  <span className="inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Đang phân tích...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[16px]">send</span>
                  <span>Tìm ứng viên</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Gợi ý câu tìm kiếm mẫu */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500 mr-1">Gợi ý:</span>
          {SAMPLE_PROMPTS.map((sample, idx) => (
            <button
              key={idx}
              type="button"
              disabled={loading}
              onClick={() => handleSearch(null, sample)}
              className="text-[11px] px-2.5 py-1 rounded-md bg-slate-100 hover:bg-[#e6f7f5] text-slate-600 hover:text-[#005c55] border border-slate-200 hover:border-[#005c55]/30 transition-colors cursor-pointer text-left"
            >
              {sample}
            </button>
          ))}
        </div>
      </div>

      {/* Yêu cầu vừa gửi */}
      {submittedQuery && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 flex items-center gap-2 text-xs text-slate-700">
          <span className="material-symbols-outlined text-[16px] text-[#005c55]">chat</span>
          <span className="font-semibold text-slate-900">Yêu cầu của bạn:</span>
          <span className="italic">"{submittedQuery}"</span>
        </div>
      )}

      {/* Thông báo lỗi nếu có */}
      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-3">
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

      {/* Thông báo fallback hoặc ghi chú (VD: work_location, JAVA_FALLBACK_TIMEOUT) */}
      {!loading && noticeMessage && (
        <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <span className="material-symbols-outlined text-amber-600 text-[18px] shrink-0">info</span>
          <div>
            <span className="font-semibold">Lưu ý xử lý: </span>
            <span>{noticeMessage}</span>
          </div>
        </div>
      )}

      {/* Yêu cầu làm rõ khi câu chat quá mơ hồ */}
      {!loading && needsClarification && (
        <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
          <span className="material-symbols-outlined text-amber-600 text-[20px] shrink-0">help</span>
          <div>
            <p className="font-bold text-sm text-amber-950">Cần làm rõ yêu cầu tìm kiếm</p>
            <p className="mt-1 leading-relaxed">{clarificationMessage}</p>
          </div>
        </div>
      )}

      {/* Tiêu chí AI đã hiểu */}
      {!loading && !isRandomMode && parsedFilters && !needsClarification && (
        <div className="bg-white rounded-lg border border-slate-200 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[#005c55] text-[18px]">psychology</span>
              <span className="text-xs font-bold text-slate-800">
                Tiêu chí đã trích xuất {parseSource === 'AI' ? '(AI)' : parseSource ? `(${parseSource})` : ''}:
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
                Ngành: {parsedFilters.industry}
              </span>
            )}
            {parsedFilters.titles && parsedFilters.titles.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-purple-50 text-purple-700 border border-purple-200 font-medium">
                Vị trí: {parsedFilters.titles.join(', ')}
              </span>
            )}
            {parsedFilters.requiredSkillGroups && parsedFilters.requiredSkillGroups.length > 0 ? (
              parsedFilters.requiredSkillGroups.map((grp, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#e6f7f5] text-[#005c55] border border-[#005c55]/25 font-medium"
                >
                  <span className="font-bold text-[10px] uppercase px-1 py-0.2 bg-white/80 rounded">
                    {grp.operator}
                  </span>
                  <span>{(grp.skills || []).join(grp.operator === 'OR' ? ' hoặc ' : ', ')}</span>
                </span>
              ))
            ) : (
              parsedFilters.skills && parsedFilters.skills.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#e6f7f5] text-[#005c55] border border-[#005c55]/25 font-medium">
                  Kỹ năng: {parsedFilters.skills.join(', ')}
                </span>
              )
            )}
            {parsedFilters.preferredSkills && parsedFilters.preferredSkills.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium">
                Ưu tiên: {parsedFilters.preferredSkills.join(', ')}
              </span>
            )}
            {parsedFilters.minYears !== null && parsedFilters.minYears !== undefined && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                Kinh nghiệm: từ {parsedFilters.minYears} năm
              </span>
            )}
            {parsedFilters.candidateLocation && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                Nơi ở ứng viên: {parsedFilters.candidateLocation}
              </span>
            )}
            {parsedFilters.workLocation && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-medium">
                Nơi làm việc: {parsedFilters.workLocation}
              </span>
            )}
            {parsedFilters.educationLevel && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-cyan-50 text-cyan-800 border border-cyan-200 font-medium">
                Học vấn: {parsedFilters.educationLevel}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Trạng thái Loading */}
      {loading && (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-3">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#e6f7f5] text-[#005c55]">
            <span className="material-symbols-outlined text-[24px] animate-spin">sync</span>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              AI đang phân tích yêu cầu và tìm kiếm ứng viên...
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Hệ thống đang trích xuất tiêu chí, đối chiếu điều kiện bắt buộc và chọn ngẫu nhiên tối đa 10 hồ sơ phù hợp.
            </p>
          </div>
        </div>
      )}

      {/* Danh sách kết quả (tối đa 10 CV) */}
      {!loading && hasSearched && !needsClarification && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <span>{isRandomMode ? 'Ứng viên gợi ý ngẫu nhiên' : 'Ứng viên phù hợp'}</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-[#e6f7f5] text-[#005c55] border border-[#005c55]/20">
                {isRandomMode
                  ? `${results.length} CV ngẫu nhiên`
                  : `Hiển thị ${results.length}${totalFound > results.length ? ` / ${totalFound} CV phù hợp` : ' CV'}`}
              </span>
            </h2>
          </div>

          {results.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-3">
              <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <span className="material-symbols-outlined text-[26px]">search_off</span>
              </div>
              <h3 className="text-sm font-bold text-slate-800">Không tìm thấy ứng viên phù hợp</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Không có hồ sơ công khai nào đáp ứng đầy đủ các điều kiện bắt buộc. Hãy thử mô tả lại hoặc nới lỏng yêu cầu.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5">
              {results.map((item) => {
                const badge = getMatchScoreBadge(item.matchScore || 0);
                const matchedSet = new Set((item.matchedSkills || []).map((s) => s.toLowerCase()));

                return (
                  <div
                    key={item.cvId}
                    className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs hover:shadow-sm transition-shadow space-y-3.5"
                  >
                    {/* Header thẻ: Avatar, Tên, Tỉnh thành, Điểm phù hợp */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        {item.avatarUrl ? (
                          <img
                            src={item.avatarUrl}
                            alt={item.fullName}
                            className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-[#005c55] text-white flex items-center justify-center font-bold text-base shrink-0">
                            {item.fullName ? item.fullName.charAt(0).toUpperCase() : 'U'}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            {item.fullName || 'Ứng viên ẩn danh'}
                          </h3>
                          {item.headline && (
                            <p className="text-xs text-slate-600 truncate mt-0.5">{item.headline}</p>
                          )}
                          <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1 flex-wrap">
                            {item.province && (
                              <span className="flex items-center gap-0.5">
                                <span className="material-symbols-outlined text-[13px]">location_on</span>
                                {item.province}
                              </span>
                            )}
                            {item.yearsExperience !== null && item.yearsExperience !== undefined && (
                              <span>{item.yearsExperience} năm kinh nghiệm</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end shrink-0 gap-1">
                        {!isRandomMode && item.matchScore !== null && item.matchScore !== undefined && (
                          <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${badge.bg}`}>
                            {badge.label} ({item.matchScore}%)
                          </span>
                        )}
                        {item.qualityScore !== null && item.qualityScore !== undefined && (
                          <span className="text-[11px] text-slate-400">
                            Điểm CV: {item.qualityScore}/100
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Lý do phù hợp */}
                    {!isRandomMode && item.reason && (
                      <p className="text-[11px] text-[#005c55] bg-[#e6f7f5]/60 border border-[#005c55]/15 rounded-md px-2.5 py-1.5">
                        {item.reason}
                      </p>
                    )}

                    {/* Tóm tắt CV */}
                    {item.summary && (
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {item.summary}
                      </p>
                    )}

                    {/* Danh sách kỹ năng */}
                    {item.allSkills && item.allSkills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {item.allSkills.map((sk, sIdx) => {
                          const isMatched = matchedSet.has(sk.toLowerCase());
                          return (
                            <span
                              key={sIdx}
                              className={`text-[11px] px-2 py-0.5 rounded-md font-medium ${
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
