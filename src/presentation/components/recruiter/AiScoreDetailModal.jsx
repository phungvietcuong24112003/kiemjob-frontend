import React, { useState } from 'react';
import { getAiScoreBadge } from '../../../domain/constants/applicationStatus';

const CONFIDENCE_LABELS = {
  high: { label: 'Độ tin cậy cao', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  medium: { label: 'Độ tin cậy trung bình', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  low: { label: 'Độ tin cậy thấp', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export default function AiScoreDetailModal({
  isOpen,
  onClose,
  application,
  scoreData,
  loadingDetail = false,
  onRescore,
}) {
  const [rescoring, setRescoring] = useState(false);

  if (!isOpen || (!application && !scoreData)) return null;

  const merged = scoreData || application || {};
  const applicationId = application?.id || merged?.applicationId;
  const candidateName = application?.candidateName || merged?.candidateName;
  const jobTitle = application?.jobTitle || merged?.jobTitle;

  const aiScoreStatus = merged.status || merged.aiScoreStatus;
  const aiOverallScore =
    merged.overallScore !== undefined ? merged.overallScore : merged.aiOverallScore;
  const aiSkillScore =
    merged.skillScore !== undefined ? merged.skillScore : merged.aiSkillScore;
  const aiExperienceScore =
    merged.experienceScore !== undefined ? merged.experienceScore : merged.aiExperienceScore;
  const aiJobRelevanceScore = merged.jobRelevanceScore;
  const aiTechnologyScore = merged.technologyScore;
  const aiEducationScore =
    merged.educationScore !== undefined ? merged.educationScore : merged.aiEducationScore;
  const aiSupplementaryScore = merged.supplementarySkillScore;

  const aiStrengths = merged.strengths || merged.aiStrengths;
  const aiStructuredStrengths = merged.structuredStrengths;
  const aiMissingRequirements = merged.missingRequirements;
  const aiRecommendation = merged.recommendation;
  const aiConfidenceDetail = merged.confidenceDetail;
  const aiGaps = merged.gaps || merged.aiGaps;
  const aiMatchedSkills = merged.matchedSkills || merged.aiMatchedSkills;
  const aiMissingSkills = merged.missingSkills || merged.aiMissingSkills;
  const aiRecommendations = merged.recommendations;
  const aiEvidenceFromCv = merged.evidenceFromCv;
  const expEval = merged.experienceEvaluation;
  const eduEval = merged.educationEvaluation;
  const aiConfidence = aiConfidenceDetail?.level || merged.confidence;
  const aiSummary = merged.summary || merged.aiSummary;
  const aiModel = merged.model || merged.aiModel;
  const aiPromptVersion = merged.promptVersion || merged.aiPromptVersion;
  const aiScoredAt = merged.scoredAt || merged.aiScoredAt;
  const isCached = merged.cached || false;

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

  const strengthsList = parseJsonArray(aiStrengths);
  const structuredStrengthsList = parseJsonArray(aiStructuredStrengths);
  const missingReqList = parseJsonArray(aiMissingRequirements);
  const gapsList = parseJsonArray(aiGaps);
  const matchedSkillsList = parseJsonArray(aiMatchedSkills);
  const missingSkillsList = parseJsonArray(aiMissingSkills);
  const recommendationsList = parseJsonArray(aiRecommendations);
  const evidenceList = parseJsonArray(aiEvidenceFromCv);

  const isRequiredSkill = (s) => {
    if (typeof s?.is_required === 'boolean') return s.is_required;
    const imp = (s?.importance || s?.type || 'required').toLowerCase();
    return imp === 'required';
  };

  const missingRequired = missingSkillsList.filter(isRequiredSkill);
  const missingPreferred = missingSkillsList.filter((s) => !isRequiredSkill(s));

  const scoreBadge = getAiScoreBadge(aiOverallScore, aiScoreStatus);
  const confMeta = aiConfidence ? CONFIDENCE_LABELS[String(aiConfidence).toLowerCase()] : null;

  const criteriaItems = [
    {
      label: 'Kỹ năng chuyên môn (35%)',
      score: aiSkillScore,
      icon: 'code',
      iconColor: 'text-indigo-500',
      barColor: 'bg-indigo-500',
      emptyText: 'Không yêu cầu',
    },
    {
      label: 'Kinh nghiệm làm việc (25%)',
      score: aiExperienceScore,
      icon: 'work',
      iconColor: 'text-amber-500',
      barColor: 'bg-amber-500',
      emptyText: '--',
    },
    {
      label: 'Phù hợp công việc (15%)',
      score: aiJobRelevanceScore,
      icon: 'target',
      iconColor: 'text-blue-500',
      barColor: 'bg-blue-500',
      emptyText: '--',
    },
    {
      label: 'Công nghệ & công cụ (10%)',
      score: aiTechnologyScore,
      icon: 'build',
      iconColor: 'text-cyan-600',
      barColor: 'bg-cyan-600',
      emptyText: 'Không yêu cầu',
    },
    {
      label: 'Học vấn (10%)',
      score: aiEducationScore,
      icon: 'school',
      iconColor: 'text-teal-500',
      barColor: 'bg-teal-500',
      emptyText: 'Không yêu cầu',
    },
    {
      label: 'Kỹ năng bổ trợ (5%)',
      score: aiSupplementaryScore,
      icon: 'diversity_3',
      iconColor: 'text-purple-500',
      barColor: 'bg-purple-500',
      emptyText: 'Không yêu cầu',
    },
  ];

  const handleRescoreClick = async () => {
    if (!onRescore || rescoring) return;
    setRescoring(true);
    try {
      await onRescore(applicationId);
    } finally {
      setRescoring(false);
    }
  };

  const formatScoredAt = (dateString) => {
    if (!dateString) return 'Chưa ghi nhận';
    try {
      const d = new Date(dateString);
      return d.toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateString;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in font-['Plus_Jakarta_Sans',sans-serif]"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-sm">
              <span className="material-symbols-outlined text-[22px]">auto_awesome</span>
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-800">
                Báo cáo phân tích độ phù hợp CV – Job
              </h3>
              <p className="text-xs text-slate-500">
                {candidateName || 'Ứng viên'} • {jobTitle || 'Tin tuyển dụng'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 overflow-y-auto space-y-5 text-sm text-slate-700">
          {loadingDetail && (
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px] animate-spin">sync</span>
              <span>Đang tải chi tiết báo cáo đã lưu...</span>
            </div>
          )}

          {/* Card Điểm Tổng Thể */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className={`w-16 h-16 rounded-xl flex flex-col items-center justify-center border ${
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
                  {isCached && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200/80 text-slate-600">
                      Đã lưu CSDL
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1.5">
                  Điểm tổng hợp chuẩn hóa động theo 6 nhóm tiêu chí NLP
                </p>
                {aiConfidenceDetail?.reason && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    <strong>Lý do độ tin cậy:</strong> {aiConfidenceDetail.reason}
                  </p>
                )}
              </div>
            </div>

            {onRescore && (
              <button
                type="button"
                onClick={handleRescoreClick}
                disabled={rescoring}
                className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50 shrink-0"
              >
                <span
                  className={`material-symbols-outlined text-[16px] text-teal-600 ${
                    rescoring ? 'animate-spin' : ''
                  }`}
                >
                  refresh
                </span>
                <span>{rescoring ? 'Đang phân tích...' : 'Phân tích lại'}</span>
              </button>
            )}
          </div>

          {/* 6 Thanh Điểm Thành Phần */}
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

          {/* Kỹ năng Đáp ứng vs Chưa tìm thấy bằng chứng */}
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
                    const isUnclear = skill?.evidence_status === 'unclear_evidence';
                    return (
                      <span
                        key={idx}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium ${
                          isUnclear
                            ? 'bg-amber-100/80 text-amber-800 border border-amber-200'
                            : 'bg-emerald-100/80 text-emerald-800'
                        }`}
                        title={skill?.comment || ''}
                      >
                        {label}
                        {isUnclear && <span className="text-[10px] opacity-80">(gần đúng)</span>}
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
                <span>Chưa tìm thấy bằng chứng trong CV ({missingSkillsList.length})</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {missingRequired.map((item, idx) => (
                  <span
                    key={`req-${idx}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200"
                    title={item?.comment || 'Chưa tìm thấy bằng chứng (Bắt buộc)'}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                    {typeof item === 'string' ? item : item?.name || item?.skill} (Bắt buộc)
                  </span>
                ))}
                {missingPreferred.map((item, idx) => (
                  <span
                    key={`pref-${idx}`}
                    className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-100 text-amber-800"
                    title={item?.comment || 'Chưa tìm thấy bằng chứng (Ưu tiên)'}
                  >
                    {typeof item === 'string' ? item : item?.name || item?.skill} (Ưu tiên)
                  </span>
                ))}
                {missingSkillsList.length === 0 && (
                  <span className="text-xs text-slate-400 italic">Đã tìm thấy bằng chứng cho các kỹ năng yêu cầu</span>
                )}
              </div>
            </div>
          </div>

          {/* Đánh giá Kinh nghiệm & Học vấn */}
          {(expEval || eduEval) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {expEval && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                  <div className="font-bold text-slate-700 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-amber-600">work_history</span>
                    <span>Đánh giá kinh nghiệm</span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{expEval.assessment}</p>
                  <div className="text-[11px] text-slate-500 flex flex-wrap gap-3 pt-1">
                    <span>Trong CV: <strong>{expEval.candidate_years != null ? `${expEval.candidate_years} năm` : 'Chưa rõ'}</strong></span>
                    <span>Yêu cầu: <strong>{expEval.required_min_years != null ? `${expEval.required_min_years} năm` : 'Không yêu cầu'}</strong></span>
                  </div>
                </div>
              )}

              {eduEval && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                  <div className="font-bold text-slate-700 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-teal-600">school</span>
                    <span>Đánh giá học vấn</span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{eduEval.assessment}</p>
                  <div className="text-[11px] text-slate-500 flex flex-wrap gap-3 pt-1">
                    <span>Trong CV: <strong>{eduEval.candidate_education || 'Chưa rõ'}</strong></span>
                    <span>Yêu cầu: <strong>{eduEval.required_education || 'Không yêu cầu'}</strong></span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Bằng chứng trích xuất từ CV */}
          {evidenceList.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-teal-600">fact_check</span>
                <span>Bằng chứng trích xuất nguyên văn từ CV ({evidenceList.length})</span>
              </h4>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {evidenceList.map((ev, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800 uppercase text-[11px]">{ev.skill}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          ev.evidence_type === 'direct_quote'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {ev.evidence_type === 'direct_quote' ? 'Trích dẫn chính xác' : 'Khớp gần đúng'}
                      </span>
                    </div>
                    <blockquote className="text-slate-600 italic pl-3 border-l-2 border-teal-500 bg-white py-1 pr-2 rounded-r">
                      "{ev.quote}"
                    </blockquote>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Điểm mạnh có căn cứ */}
          {(structuredStrengthsList.length > 0 || strengthsList.length > 0) && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px] text-teal-600">thumb_up</span>
                <span>Điểm mạnh nổi bật</span>
              </h4>
              <ul className="space-y-2">
                {structuredStrengthsList.length > 0
                  ? structuredStrengthsList.map((st, idx) => (
                      <li key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                        <div className="font-bold text-slate-800">{st.title}</div>
                        <p className="text-slate-600">{st.description}</p>
                        {st.evidence && (
                          <blockquote className="text-slate-500 italic pl-3 border-l-2 border-teal-500 bg-white py-1 pr-2 rounded-r">
                            "{st.evidence}"
                          </blockquote>
                        )}
                      </li>
                    ))
                  : strengthsList.map((st, idx) => {
                      const point = typeof st === 'string' ? st : st?.point;
                      return (
                        <li key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 flex items-start gap-2">
                          <span className="text-teal-600 font-bold">•</span>
                          <span>{point}</span>
                        </li>
                      );
                    })}
              </ul>
            </div>
          )}

          {/* Yêu cầu còn thiếu / Chưa rõ minh chứng */}
          {(missingReqList.length > 0 || gapsList.length > 0) && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px] text-rose-500">info</span>
                <span>Yêu cầu còn thiếu / Chưa đủ minh chứng</span>
              </h4>
              <ul className="space-y-2">
                {missingReqList.length > 0
                  ? missingReqList.map((mr, idx) => (
                      <li key={idx} className="p-3 rounded-xl bg-rose-50/40 border border-rose-100 text-xs space-y-1">
                        <div className="font-bold text-slate-800">{mr.title}</div>
                        <p className="text-slate-700">{mr.description}</p>
                        {mr.jd_requirement && (
                          <p className="text-[11px] text-slate-500">
                            <strong>Yêu cầu JD:</strong> {mr.jd_requirement}
                          </p>
                        )}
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

          {/* Đề xuất cho Nhà tuyển dụng */}
          {(aiRecommendation || recommendationsList.length > 0) && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px] text-indigo-600">lightbulb</span>
                <span>Đề xuất cho nhà tuyển dụng</span>
              </h4>
              {aiRecommendation ? (
                <div className="p-3 rounded-xl bg-indigo-50/40 border border-indigo-100 text-xs space-y-1">
                  <div className="font-bold text-indigo-900">
                    {aiRecommendation.label || aiRecommendation.level}
                  </div>
                  <p className="text-slate-700 leading-relaxed">{aiRecommendation.description}</p>
                </div>
              ) : (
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
              )}
            </div>
          )}

          {/* Nhận xét tóm tắt */}
          {aiSummary && (
            <div className="p-3.5 rounded-xl bg-teal-50/40 border border-teal-100 text-xs text-slate-700 space-y-1">
              <span className="font-bold text-teal-800 flex items-center gap-1">
                <span className="material-symbols-outlined text-[15px]">comment</span>
                Nhận định tổng quan:
              </span>
              <p className="leading-relaxed">{aiSummary}</p>
            </div>
          )}

          {/* Footer Metadata */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <div>
              Bộ phân tích: <span className="font-mono text-slate-600">{aiModel || 'python-nlp-tfidf'}</span> • Phiên bản:{' '}
              <span className="font-mono text-slate-600">{aiPromptVersion || 'v1-nlp-tfidf'}</span>
            </div>
            <div>
              Thời điểm chấm: <span className="text-slate-600">{formatScoredAt(aiScoredAt)}</span>
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-500 italic flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px] text-amber-500">info</span>
            Điểm số chỉ mang tính gợi ý hỗ trợ, nhà tuyển dụng là người quyết định cuối cùng
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl shadow-sm transition-all"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
