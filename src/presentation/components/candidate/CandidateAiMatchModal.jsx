import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { cvApi } from '../../../infrastructure/api/cvApi';
import { jobPostApi } from '../../../infrastructure/api/jobPostApi';
import { getAiScoreBadge } from '../../../domain/constants/applicationStatus';

const CONFIDENCE_LABELS = {
  high: { label: 'Độ tin cậy cao', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  medium: { label: 'Độ tin cậy trung bình', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  low: { label: 'Độ tin cậy thấp', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const parseJsonArray = (val) => {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export default function CandidateAiMatchModal({ isOpen, onClose, job }) {
  const [cvs, setCvs] = useState([]);
  const [selectedCvId, setSelectedCvId] = useState('');
  const [loadingCvs, setLoadingCvs] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [scoreData, setScoreData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const jobId = job?.id;
  const jobTitle = job?.title || 'Tin tuyển dụng';
  const companyName = job?.companyName || job?.company?.name || '';

  const loadCvs = useCallback(async () => {
    setLoadingCvs(true);
    setErrorMsg('');
    try {
      const res = await cvApi.getCvs();
      const list = Array.isArray(res) ? res : res?.data || res?.content || [];
      setCvs(list);
      if (list.length > 0) {
        setSelectedCvId(String(list[0].id));
      } else {
        setSelectedCvId('');
      }
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message || err?.message || 'Không thể tải danh sách CV của bạn.'
      );
      setCvs([]);
    } finally {
      setLoadingCvs(false);
    }
  }, []);

  // Tải kết quả đã lưu khi chọn CV
  const loadSavedResult = useCallback(
    async (cvId) => {
      if (!jobId || !cvId) {
        setScoreData(null);
        return;
      }
      setLoadingSaved(true);
      setErrorMsg('');
      setScoreData(null);
      try {
        const res = await jobPostApi.getSavedCvJobMatch(jobId, cvId);
        const data = res?.data || res;
        if (data && data.status) {
          setScoreData(data);
        }
      } catch (err) {
        // 404 là bình thường khi CV này chưa từng phân tích với job này
        const status = err?.response?.status ?? err?.status;
        if (status && status !== 404) {
          setErrorMsg(
            err?.response?.data?.message || err?.message || 'Không thể kiểm tra kết quả đã lưu.'
          );
        }
      } finally {
        setLoadingSaved(false);
      }
    },
    [jobId]
  );

  useEffect(() => {
    if (isOpen && jobId) {
      setScoreData(null);
      setErrorMsg('');
      loadCvs();
    }
  }, [isOpen, jobId, loadCvs]);

  useEffect(() => {
    if (isOpen && jobId && selectedCvId) {
      loadSavedResult(selectedCvId);
    }
  }, [isOpen, jobId, selectedCvId, loadSavedResult]);

  const handleAnalyze = async (forceRefresh = false) => {
    if (!jobId || !selectedCvId || analyzing) return;
    setAnalyzing(true);
    setErrorMsg('');
    try {
      const res = await jobPostApi.matchCvWithJob(jobId, selectedCvId, forceRefresh);
      const data = res?.data || res;
      setScoreData(data);
      if (data?.status === 'FAILED' && data?.summary) {
        setErrorMsg(data.summary);
      }
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          err?.message ||
          'Không thể phân tích độ tương thích. Vui lòng thử lại sau.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  if (!isOpen || !job) return null;

  const merged = scoreData || {};
  const aiOverallScore = merged.overallScore;
  const aiScoreStatus = merged.status;
  const scoreBadge = getAiScoreBadge(aiOverallScore, aiScoreStatus);
  const aiConfidence = merged.confidenceDetail?.level || merged.confidence;
  const confMeta = aiConfidence ? CONFIDENCE_LABELS[String(aiConfidence).toLowerCase()] : null;

  const matchedSkillsList = parseJsonArray(merged.matchedSkills);
  const missingSkillsList = parseJsonArray(merged.missingSkills);
  const evidenceList = parseJsonArray(merged.evidenceFromCv);
  const structuredStrengthsList = parseJsonArray(merged.structuredStrengths);
  const strengthsList = parseJsonArray(merged.strengths);
  const missingReqList = parseJsonArray(merged.missingRequirements);
  const gapsList = parseJsonArray(merged.gaps);
  const recommendationsList = parseJsonArray(merged.recommendations);

  const isRequiredSkill = (s) => {
    if (typeof s?.is_required === 'boolean') return s.is_required;
    const imp = (s?.importance || s?.type || 'required').toLowerCase();
    return imp === 'required';
  };

  const missingRequired = missingSkillsList.filter(isRequiredSkill);
  const missingPreferred = missingSkillsList.filter((s) => !isRequiredSkill(s));

  const criteriaItems = [
    { label: 'Kỹ năng chuyên môn', score: merged.skillScore, icon: 'code', iconColor: 'text-indigo-500', barColor: 'bg-indigo-500', emptyText: 'Không yêu cầu' },
    { label: 'Kinh nghiệm làm việc', score: merged.experienceScore, icon: 'work', iconColor: 'text-amber-500', barColor: 'bg-amber-500', emptyText: '--' },
    { label: 'Phù hợp công việc', score: merged.jobRelevanceScore, icon: 'target', iconColor: 'text-blue-500', barColor: 'bg-blue-500', emptyText: '--' },
    { label: 'Công nghệ & công cụ', score: merged.technologyScore, icon: 'build', iconColor: 'text-cyan-600', barColor: 'bg-cyan-600', emptyText: 'Không yêu cầu' },
    { label: 'Học vấn', score: merged.educationScore, icon: 'school', iconColor: 'text-teal-500', barColor: 'bg-teal-500', emptyText: 'Không yêu cầu' },
    { label: 'Kỹ năng bổ trợ', score: merged.supplementarySkillScore, icon: 'diversity_3', iconColor: 'text-purple-500', barColor: 'bg-purple-500', emptyText: 'Không yêu cầu' },
  ];

  const hasValidResult =
    scoreData &&
    ['SUCCESS', 'INSUFFICIENT_DATA', 'NO_TEXT'].includes(String(scoreData.status || '').toUpperCase());

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm font-['Plus_Jakarta_Sans',sans-serif]"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-teal-50 to-emerald-50">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#005c55] flex items-center justify-center text-white shadow-sm shrink-0">
              <span className="material-symbols-outlined text-[22px]">auto_awesome</span>
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-800 truncate">
                AI đánh giá độ phù hợp CV – Công việc
              </h3>
              <p className="text-xs text-slate-600 truncate">
                {jobTitle}
                {companyName ? ` • ${companyName}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full hover:bg-slate-200/70 text-slate-500 hover:text-slate-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 overflow-y-auto space-y-5 text-sm text-slate-700">
          {/* Chọn CV & nút phân tích */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 min-w-0">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Chọn CV của bạn để đối chiếu
                </label>
                {loadingCvs ? (
                  <div className="h-10 rounded-xl bg-slate-200/70 animate-pulse" />
                ) : cvs.length === 0 ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center justify-between gap-2 flex-wrap">
                    <span>Bạn chưa có CV nào trong hệ thống. Hãy tạo hoặc tải lên CV trước.</span>
                    <Link
                      to="/my-cvs"
                      onClick={onClose}
                      className="px-3 py-1.5 bg-[#005c55] text-white font-bold rounded-lg hover:bg-[#007952]"
                    >
                      Quản lý CV
                    </Link>
                  </div>
                ) : (
                  <select
                    value={selectedCvId}
                    onChange={(e) => setSelectedCvId(e.target.value)}
                    disabled={analyzing}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 font-medium outline-none focus:border-[#005c55] disabled:opacity-60"
                  >
                    {cvs.map((cv) => (
                      <option key={cv.id} value={String(cv.id)}>
                        {cv.title || cv.fileName || `CV #${cv.id}`}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {cvs.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleAnalyze(Boolean(hasValidResult))}
                  disabled={!selectedCvId || analyzing}
                  className="h-10 px-5 rounded-xl bg-[#005c55] hover:bg-[#007952] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${analyzing ? 'animate-spin' : ''}`}
                  >
                    {analyzing ? 'sync' : hasValidResult ? 'refresh' : 'auto_awesome'}
                  </span>
                  <span>
                    {analyzing
                      ? 'Đang phân tích...'
                      : hasValidResult
                      ? 'Phân tích lại'
                      : 'Phân tích độ phù hợp'}
                  </span>
                </button>
              )}
            </div>

            {analyzing && (
              <div className="text-xs text-[#005c55] flex items-center gap-2 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2">
                <span className="material-symbols-outlined text-[16px] animate-spin">progress_activity</span>
                <span>Hệ thống AI đang trích xuất và đối chiếu CV với yêu cầu công việc (lần đầu có thể mất vài giây)...</span>
              </div>
            )}

            {loadingSaved && !analyzing && (
              <div className="text-xs text-slate-500 flex items-center gap-2">
                <span className="material-symbols-outlined text-[15px] animate-spin">sync</span>
                <span>Đang kiểm tra kết quả đã lưu...</span>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <span className="material-symbols-outlined text-[16px] shrink-0">error</span>
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {/* Empty state trước khi phân tích */}
          {!hasValidResult && !analyzing && !loadingSaved && cvs.length > 0 && (
            <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
              <span className="material-symbols-outlined text-[42px] text-[#005c55]/70">
                psychology
              </span>
              <p className="text-sm font-bold text-slate-700">
                Sẵn sàng kiểm tra độ phù hợp giữa CV và vị trí này
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                AI sẽ phân tích kỹ năng đáp ứng, kỹ năng còn thiếu, kinh nghiệm, học vấn và đưa ra gợi ý cải thiện CV trước khi bạn ứng tuyển.
              </p>
            </div>
          )}

          {/* Kết quả phân tích */}
          {hasValidResult && (
            <>
              {/* Điểm tổng thể */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div
                    className={`w-16 h-16 rounded-xl flex flex-col items-center justify-center border shrink-0 ${
                      aiOverallScore >= 75
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : aiOverallScore >= 50
                        ? 'bg-amber-50 border-amber-200 text-amber-700'
                        : 'bg-rose-50 border-rose-200 text-rose-700'
                    }`}
                  >
                    <span className="text-2xl font-black leading-none">
                      {aiOverallScore != null ? aiOverallScore : '--'}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider mt-0.5 opacity-80">
                      Điểm tổng
                    </span>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${scoreBadge.badgeClass}`}
                      >
                        <span className="material-symbols-outlined text-[14px]">
                          {scoreBadge.icon}
                        </span>
                        {scoreBadge.label} {scoreBadge.tag ? `• ${scoreBadge.tag}` : ''}
                      </span>
                      {confMeta && (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${confMeta.cls}`}
                        >
                          {confMeta.label}
                        </span>
                      )}
                      {merged.cached && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200/80 text-slate-600">
                          Đã lưu CSDL
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5">
                      Điểm tổng hợp chuẩn hóa theo 6 nhóm tiêu chí NLP
                    </p>
                  </div>
                </div>
              </div>

              {/* 6 Thanh điểm thành phần */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Điểm thành phần chi tiết (6 tiêu chí)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {criteriaItems.map((item) => {
                    const hasScore = item.score != null;
                    return (
                      <div key={item.label} className="p-3 rounded-xl bg-white border border-slate-200">
                        <div className="flex justify-between items-center text-xs font-semibold text-slate-600 mb-1.5 gap-2">
                          <span className="flex items-center gap-1 truncate">
                            <span className={`material-symbols-outlined text-[15px] ${item.iconColor}`}>
                              {item.icon}
                            </span>
                            <span className="truncate">{item.label}</span>
                          </span>
                          <span className="font-bold text-slate-800 shrink-0">
                            {hasScore ? `${item.score}/100` : item.emptyText}
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                          <div
                            className={`${hasScore ? item.barColor : 'bg-slate-200'} h-2 rounded-full transition-all duration-500`}
                            style={{ width: `${hasScore ? Math.min(100, Math.max(0, item.score)) : 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Kỹ năng đáp ứng / chưa thấy bằng chứng */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 uppercase tracking-wider">
                    <span className="material-symbols-outlined text-[16px]">check_circle</span>
                    <span>Kỹ năng đáp ứng ({matchedSkillsList.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {matchedSkillsList.length > 0 ? (
                      matchedSkillsList.map((skill, idx) => {
                        const label = typeof skill === 'string' ? skill : skill?.name || skill?.skill || '';
                        return (
                          <span
                            key={idx}
                            className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-100/80 text-emerald-800"
                          >
                            {label}
                          </span>
                        );
                      })
                    ) : (
                      <span className="text-xs text-slate-400 italic">Chưa xác định kỹ năng khớp</span>
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-rose-50/50 border border-rose-100 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800 uppercase tracking-wider">
                    <span className="material-symbols-outlined text-[16px]">search_off</span>
                    <span>Kỹ năng nên bổ sung ({missingSkillsList.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {missingRequired.map((item, idx) => (
                      <span
                        key={`req-${idx}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                        {typeof item === 'string' ? item : item?.name || item?.skill} (Bắt buộc)
                      </span>
                    ))}
                    {missingPreferred.map((item, idx) => (
                      <span
                        key={`pref-${idx}`}
                        className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-100 text-amber-800"
                      >
                        {typeof item === 'string' ? item : item?.name || item?.skill} (Ưu tiên)
                      </span>
                    ))}
                    {missingSkillsList.length === 0 && (
                      <span className="text-xs text-slate-400 italic">CV đã thể hiện đủ các kỹ năng chính</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Bằng chứng trích xuất */}
              {evidenceList.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-teal-600">fact_check</span>
                    <span>Bằng chứng trích xuất từ CV ({evidenceList.length})</span>
                  </h4>
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {evidenceList.map((ev, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                        <span className="font-bold text-slate-800 uppercase text-[11px]">{ev.skill}</span>
                        <blockquote className="text-slate-600 italic pl-3 border-l-2 border-teal-500 bg-white py-1 pr-2 rounded-r">
                          "{ev.quote}"
                        </blockquote>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Điểm mạnh */}
              {(structuredStrengthsList.length > 0 || strengthsList.length > 0) && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px] text-teal-600">thumb_up</span>
                    <span>Điểm mạnh của CV</span>
                  </h4>
                  <ul className="space-y-2">
                    {structuredStrengthsList.length > 0
                      ? structuredStrengthsList.map((st, idx) => (
                          <li key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                            <div className="font-bold text-slate-800">{st.title}</div>
                            <p className="text-slate-600">{st.description}</p>
                          </li>
                        ))
                      : strengthsList.map((st, idx) => (
                          <li key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 flex items-start gap-2">
                            <span className="text-teal-600 font-bold">•</span>
                            <span>{typeof st === 'string' ? st : st?.point}</span>
                          </li>
                        ))}
                  </ul>
                </div>
              )}

              {/* Điểm cần cải thiện */}
              {(missingReqList.length > 0 || gapsList.length > 0) && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px] text-rose-500">info</span>
                    <span>Yêu cầu còn thiếu / Chưa rõ minh chứng</span>
                  </h4>
                  <ul className="space-y-2">
                    {missingReqList.length > 0
                      ? missingReqList.map((mr, idx) => (
                          <li key={idx} className="p-3 rounded-xl bg-rose-50/40 border border-rose-100 text-xs space-y-1">
                            <div className="font-bold text-slate-800">{mr.title}</div>
                            <p className="text-slate-700">{mr.description}</p>
                          </li>
                        ))
                      : gapsList.map((gap, idx) => (
                          <li
                            key={idx}
                            className="p-2.5 rounded-lg bg-rose-50/40 text-xs text-slate-700 flex items-start gap-2 border border-rose-100"
                          >
                            <span className="material-symbols-outlined text-[15px] text-rose-500 shrink-0 mt-0.5">
                              arrow_right
                            </span>
                            <span>{typeof gap === 'string' ? gap : JSON.stringify(gap)}</span>
                          </li>
                        ))}
                  </ul>
                </div>
              )}

              {/* Gợi ý cải thiện */}
              {recommendationsList.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px] text-indigo-600">lightbulb</span>
                    <span>Gợi ý cải thiện cho bạn</span>
                  </h4>
                  <ul className="space-y-1.5">
                    {recommendationsList.map((rec, idx) => (
                      <li
                        key={idx}
                        className="p-2.5 rounded-lg bg-indigo-50/40 text-xs text-slate-700 flex items-start gap-2 border border-indigo-100"
                      >
                        <span className="material-symbols-outlined text-[15px] text-indigo-500 shrink-0 mt-0.5">
                          chevron_right
                        </span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {merged.summary && (
                <div className="p-3.5 rounded-xl bg-teal-50/40 border border-teal-100 text-xs text-slate-700 space-y-1">
                  <span className="font-bold text-teal-800 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px]">comment</span>
                    Nhận định tổng quan:
                  </span>
                  <p className="leading-relaxed">{merged.summary}</p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs gap-3">
          <span className="text-slate-500 italic flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px] text-amber-500">info</span>
            Kết quả AI mang tính tham khảo giúp bạn tối ưu CV trước khi ứng tuyển
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl shadow-sm transition-all cursor-pointer shrink-0"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
